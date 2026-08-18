"""Convert the supplied pizza OBJ into a small, web-ready GLB.

The source is a 3ds Max export of a wooden serving board with a pizza on it:
44k triangles across six connected components. We only want the pizza, so we
isolate its component, triangulate the quads, weld the vertices and write a
glTF 2.0 binary. The board and its four feet are dropped entirely.
"""

import json
import pathlib
import struct
import sys
from collections import defaultdict

if len(sys.argv) < 3:
    raise SystemExit(
        "usage: python tools/obj_to_glb.py <source.obj> <out.glb>
"
        "The source model is a third-party asset and is not kept in this repo, "
        "only the mesh built from it."
    )
SRC = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(sys.argv[2])


def load_obj(path):
    positions, uvs, normals, faces = [], [], [], []
    for line in path.read_text(encoding="utf-8", errors="ignore").splitlines():
        if not line or line[0] == "#":
            continue
        tag, _, rest = line.partition(" ")
        if tag == "v":
            positions.append(tuple(float(x) for x in rest.split()[:3]))
        elif tag == "vt":
            uvs.append(tuple(float(x) for x in rest.split()[:2]))
        elif tag == "vn":
            normals.append(tuple(float(x) for x in rest.split()[:3]))
        elif tag == "f":
            corners = []
            for tok in rest.split():
                bits = (tok.split("/") + ["", ""])[:3]
                corners.append(
                    (
                        int(bits[0]) - 1,
                        int(bits[1]) - 1 if bits[1] else -1,
                        int(bits[2]) - 1 if bits[2] else -1,
                    )
                )
            faces.append(corners)
    return positions, uvs, normals, faces


def components(n_positions, faces):
    """Union-find over position indices -> list of face lists."""
    parent = list(range(n_positions))

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a

    for f in faces:
        r = find(f[0][0])
        for c in f[1:]:
            r2 = find(c[0])
            if r != r2:
                parent[r2] = r

    buckets = defaultdict(list)
    for f in faces:
        buckets[find(f[0][0])].append(f)
    return sorted(buckets.values(), key=len, reverse=True)


def build(faces, positions, uvs, normals):
    """De-index the OBJ's separate v/vt/vn streams into one vertex buffer."""
    lookup = {}
    out_pos, out_uv, out_nrm, indices = [], [], [], []

    for face in faces:
        # Fan-triangulate (every face here is a planar quad).
        for i in range(1, len(face) - 1):
            for corner in (face[0], face[i], face[i + 1]):
                key = corner
                idx = lookup.get(key)
                if idx is None:
                    idx = len(out_pos)
                    lookup[key] = idx
                    vi, vti, vni = corner
                    out_pos.append(positions[vi])
                    out_uv.append(uvs[vti] if 0 <= vti < len(uvs) else (0.0, 0.0))
                    out_nrm.append(normals[vni] if 0 <= vni < len(normals) else (0.0, 1.0, 0.0))
                indices.append(idx)

    return out_pos, out_uv, out_nrm, indices


def normalise(out_pos):
    """Centre on the origin and scale so the model is 1 unit across.

    Also converts Y-up millimetres to a unit-scale Y-up model, and drops the
    pizza so its underside sits on y=0, that makes it trivial to place in the
    box without magic offsets in the scene code.
    """
    xs = [p[0] for p in out_pos]
    ys = [p[1] for p in out_pos]
    zs = [p[2] for p in out_pos]
    cx = (min(xs) + max(xs)) / 2
    cz = (min(zs) + max(zs)) / 2
    span = max(max(xs) - min(xs), max(zs) - min(zs))
    s = 1.0 / span
    return [((p[0] - cx) * s, (p[1] - min(ys)) * s, (p[2] - cz) * s) for p in out_pos]


def pack(fmt, values):
    return b"".join(struct.pack(fmt, *v) if isinstance(v, tuple) else struct.pack(fmt, v)
                    for v in values)


def write_glb(path, pos, uv, nrm, indices):
    use32 = len(pos) > 65535
    idx_bytes = pack("<I", indices) if use32 else pack("<H", indices)
    if len(idx_bytes) % 4:
        idx_bytes += b"\x00" * (4 - len(idx_bytes) % 4)

    pos_bytes = pack("<3f", pos)
    nrm_bytes = pack("<3f", nrm)
    uv_bytes = pack("<2f", uv)

    blob = idx_bytes + pos_bytes + nrm_bytes + uv_bytes
    offsets = {
        "idx": 0,
        "pos": len(idx_bytes),
        "nrm": len(idx_bytes) + len(pos_bytes),
        "uv": len(idx_bytes) + len(pos_bytes) + len(nrm_bytes),
    }

    xs = [p[0] for p in pos]
    ys = [p[1] for p in pos]
    zs = [p[2] for p in pos]

    gltf = {
        "asset": {"version": "2.0", "generator": "pizzeria obj_to_glb"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0, "name": "Pizza"}],
        "meshes": [
            {
                "name": "Pizza",
                "primitives": [
                    {"attributes": {"POSITION": 1, "NORMAL": 2, "TEXCOORD_0": 3}, "indices": 0}
                ],
            }
        ],
        "buffers": [{"byteLength": len(blob)}],
        "bufferViews": [
            {"buffer": 0, "byteOffset": offsets["idx"], "byteLength": len(idx_bytes), "target": 34963},
            {"buffer": 0, "byteOffset": offsets["pos"], "byteLength": len(pos_bytes), "target": 34962},
            {"buffer": 0, "byteOffset": offsets["nrm"], "byteLength": len(nrm_bytes), "target": 34962},
            {"buffer": 0, "byteOffset": offsets["uv"], "byteLength": len(uv_bytes), "target": 34962},
        ],
        "accessors": [
            {
                "bufferView": 0, "componentType": 5125 if use32 else 5123,
                "count": len(indices), "type": "SCALAR",
            },
            {
                "bufferView": 1, "componentType": 5126, "count": len(pos), "type": "VEC3",
                "min": [min(xs), min(ys), min(zs)], "max": [max(xs), max(ys), max(zs)],
            },
            {"bufferView": 2, "componentType": 5126, "count": len(nrm), "type": "VEC3"},
            {"bufferView": 3, "componentType": 5126, "count": len(uv), "type": "VEC2"},
        ],
    }

    js = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    js += b" " * ((4 - len(js) % 4) % 4)

    total = 12 + 8 + len(js) + 8 + len(blob)
    with path.open("wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total))
        f.write(struct.pack("<II", len(js), 0x4E4F534A))
        f.write(js)
        f.write(struct.pack("<II", len(blob), 0x004E4942))
        f.write(blob)


def main():
    positions, uvs, normals, faces = load_obj(SRC)
    comps = components(len(positions), faces)

    print(f"source: {len(positions)} verts, {len(faces)} quads, {len(comps)} components")
    for i, c in enumerate(comps):
        ys = [positions[cor[0]][1] for f in c for cor in f]
        print(f"  [{i}] {len(c):6d} faces  Y {min(ys):6.1f}..{max(ys):6.1f}")

    # The pizza is the component sitting highest off the board.
    pizza = max(comps, key=lambda c: max(positions[cor[0]][1] for f in c for cor in f))
    print(f"picked component with {len(pizza)} quads as the pizza")

    pos, uv, nrm, idx = build(pizza, positions, uvs, normals)
    pos = normalise(pos)

    us = [u[0] for u in uv]
    vs = [u[1] for u in uv]
    print(f"  uv U {min(us):.3f}..{max(us):.3f}  V {min(vs):.3f}..{max(vs):.3f}")

    # glTF's UV origin is the top-left; OBJ's is the bottom-left.
    uv = [(u, 1.0 - v) for (u, v) in uv]

    write_glb(OUT, pos, uv, nrm, idx)
    print(f"wrote {OUT}: {len(pos)} verts, {len(idx)//3} tris, {OUT.stat().st_size/1024:.0f} KB")


if __name__ == "__main__":
    main()
