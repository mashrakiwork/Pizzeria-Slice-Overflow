"""Record the storefront walkthroughs that the README shows.

Runs the installed Chrome full-screen with the GPU on, drives it over the
DevTools Protocol through a scripted tour, and captures the page region off
the desktop at 60 fps with ffmpeg (Desktop Duplication -> NVENC). The take is
then cut into one clip per act and encoded with x264 for size.

The page is emulated at 1280x720 CSS pixels at 1.5x, so it draws as exactly
1920x1080 physical pixels at the top-left of the screen, whatever the monitor.
Leave the mouse and keyboard alone while it records (about two minutes).

The clips are *not committed*: upload them to GitHub as attachments and paste
the URLs into the README, so re-recording never grows the history.

Usage, with the app already running (`launch.bat`):

    backend\\.venv\\Scripts\\python.exe tools\\record_demo.py

    --url        where the storefront is         (default http://localhost:5188)
    --out-dir    where to write the clips        (default docs/)
    --fps        capture frame rate              (default 60)
    --crf        H.264 quality, lower is better  (default 24)
    --only       comma-separated act names
    --ffmpeg     path to ffmpeg                  (default: found on PATH)
    --chrome     path to chrome.exe              (default: the usual places)
    --keep-take  keep the raw full-screen take next to the clips

Writes demo-browse.mp4, demo-pizza.mp4, demo-build.mp4 and demo-order.mp4.
Windows only: the capture uses the Desktop Duplication API.
"""

from __future__ import annotations

import argparse
import asyncio
import ctypes
import json
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.request
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

try:
    import websockets
except ImportError:  # pragma: no cover - a clear message beats a traceback
    sys.exit("websockets is missing. Run setup.bat, or pip install websockets.")

ROOT = Path(__file__).resolve().parent.parent

#: CSS layout 1280x720 at 1.5x -> an exact 1920x1080 frame.
LAYOUT_SIZE = (1280, 720)
CAPTURE_SCALE = 1.5
FRAME_SIZE = (round(LAYOUT_SIZE[0] * CAPTURE_SCALE), round(LAYOUT_SIZE[1] * CAPTURE_SCALE))

CHROME_CANDIDATES = (
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
)

DEBUG_PORT = 9333


def find_chrome(explicit: str | None) -> str:
    if explicit:
        return explicit
    for candidate in CHROME_CANDIDATES:
        if Path(candidate).exists():
            return candidate
    found = shutil.which("chrome") or shutil.which("msedge")
    if found:
        return found
    sys.exit("No Chrome or Edge found. Pass one with --chrome.")


def find_ffmpeg(explicit: str | None) -> str:
    if explicit:
        return explicit
    found = shutil.which("ffmpeg")
    if found:
        return found
    sys.exit("ffmpeg is not on PATH. Install it or pass --ffmpeg PATH.")


def has_encoder(ffmpeg: str, name: str) -> bool:
    result = subprocess.run([ffmpeg, "-hide_banner", "-encoders"], capture_output=True, text=True)
    return any(line.split()[1:2] == [name] for line in result.stdout.splitlines())


def park_mouse() -> None:
    """Move the pointer off the page so nothing is hovered during the take."""
    if sys.platform == "win32":
        user32 = ctypes.windll.user32
        user32.SetCursorPos(user32.GetSystemMetrics(0) - 1, user32.GetSystemMetrics(1) - 1)


@contextmanager
def chrome(binary: str) -> Iterator[str]:
    """Run a throwaway full-screen Chrome and yield its page WebSocket endpoint."""
    profile = tempfile.mkdtemp(prefix="sliceoverflow-demo-")
    process = subprocess.Popen(
        [
            binary,
            f"--remote-debugging-port={DEBUG_PORT}",
            f"--user-data-dir={profile}",
            "--kiosk",
            "--window-position=0,0",
            f"--force-device-scale-factor={CAPTURE_SCALE}",
            "--lang=en-US",  # the storefront picks its currency from the locale
            "--hide-scrollbars",
            "--no-first-run",
            "--no-default-browser-check",
            "--disable-extensions",
            "--disable-infobars",
            "about:blank",
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        yield wait_for_page_target()
    finally:
        process.terminate()
        try:
            process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            process.kill()
        shutil.rmtree(profile, ignore_errors=True)


def wait_for_page_target(timeout: float = 25.0) -> str:
    """Poll the debugging port until Chrome offers a page to drive."""
    deadline = time.monotonic() + timeout
    last_error: Exception | None = None
    while time.monotonic() < deadline:
        try:
            with urllib.request.urlopen(
                f"http://127.0.0.1:{DEBUG_PORT}/json", timeout=2
            ) as response:
                targets = json.load(response)
            for target in targets:
                if target.get("type") == "page" and target.get("webSocketDebuggerUrl"):
                    return target["webSocketDebuggerUrl"]
        except (urllib.error.URLError, OSError, json.JSONDecodeError) as exc:
            last_error = exc
        time.sleep(0.25)
    sys.exit(f"Chrome never opened a debuggable page ({last_error}).")


class Capture:
    """One continuous screen capture of the page region, cut into acts later."""

    def __init__(self, ffmpeg: str, take: Path, fps: int) -> None:
        self.ffmpeg = ffmpeg
        self.take = take
        self.fps = fps
        self.started_at = 0.0
        self.marks: list[tuple[str, float]] = []
        grab = (
            f"ddagrab=framerate={fps}:offset_x=0:offset_y=0"
            f":video_size={FRAME_SIZE[0]}x{FRAME_SIZE[1]}:draw_mouse=0"
        )
        # Converted to BT.709 here, once, so the cut only has to re-encode.
        filters = "hwdownload,format=bgra,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p"
        if has_encoder(ffmpeg, "h264_nvenc"):
            codec = ["-c:v", "h264_nvenc", "-preset", "p4", "-tune", "hq", "-rc", "constqp", "-qp", "16"]
        else:
            codec = ["-c:v", "libx264", "-preset", "ultrafast", "-crf", "16"]
        self.process = subprocess.Popen(
            [
                ffmpeg, "-y", "-loglevel", "error", "-progress", "pipe:1",
                "-f", "lavfi", "-i", grab, "-vf", filters, "-r", str(fps),
                *codec, str(take),
            ],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )

    def wait_until_rolling(self) -> None:
        assert self.process.stdout is not None
        for raw in self.process.stdout:
            line = raw.decode(errors="replace").strip()
            if line.startswith("frame=") and int(line[6:] or 0) > 0:
                self.started_at = time.monotonic()
                # Keep draining, or ffmpeg blocks once the pipe fills.
                threading.Thread(target=self.process.stdout.read, daemon=True).start()
                return
        sys.exit(f"ffmpeg stopped before capturing:\n{self.process.stderr.read().decode(errors='replace')}")

    def mark(self, name: str) -> None:
        self.marks.append((name, time.monotonic() - self.started_at))

    def stop(self) -> float:
        """End the take; returns its length in seconds."""
        length = time.monotonic() - self.started_at
        assert self.process.stdin is not None
        self.process.stdin.write(b"q")
        self.process.stdin.close()
        assert self.process.stderr is not None
        err = self.process.stderr.read()
        if self.process.wait() != 0:
            sys.exit(f"ffmpeg capture failed:\n{err.decode(errors='replace')}")
        return length

    def cut(self, start: float, end: float, out: Path, crf: int) -> None:
        result = subprocess.run(
            [
                self.ffmpeg, "-y", "-loglevel", "error",
                "-ss", f"{start:.3f}", "-to", f"{end:.3f}", "-i", str(self.take),
                "-vf", "setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709",
                "-c:v", "libx264", "-crf", str(crf), "-preset", "slow",
                "-movflags", "+faststart", str(out),
            ],
            capture_output=True,
        )
        if result.returncode != 0:
            sys.exit(f"ffmpeg failed on {out.name}:\n{result.stderr.decode(errors='replace')}")


class Session:
    """A DevTools connection, plus the handful of verbs the tour needs."""

    def __init__(self, socket: "websockets.WebSocketClientProtocol", capture: Capture) -> None:
        self._socket = socket
        self._next_id = 0
        self.capture = capture

    async def call(self, method: str, timeout: float = 20.0, **params: object) -> dict:
        """One command, awaited by id; other messages are dropped."""
        self._next_id += 1
        message_id = self._next_id
        await self._socket.send(
            json.dumps({"id": message_id, "method": method, "params": params})
        )

        async def wait() -> dict:
            while True:
                message = json.loads(await self._socket.recv())
                if message.get("id") != message_id:
                    continue
                if "error" in message:
                    raise RuntimeError(f"{method} failed: {message['error']}")
                return message.get("result", {})

        # Bounded: an evaluation that navigates can lose its reply.
        try:
            return await asyncio.wait_for(wait(), timeout)
        except TimeoutError:
            print(f"  ! {method} did not answer in {timeout:g}s", file=sys.stderr)
            return {}

    async def start(self) -> None:
        await self.call("Page.enable")
        await self.call("Runtime.enable")
        await self.call(
            "Emulation.setDeviceMetricsOverride",
            width=LAYOUT_SIZE[0],
            height=LAYOUT_SIZE[1],
            deviceScaleFactor=CAPTURE_SCALE,
            mobile=False,
        )

    def mark(self, name: str) -> None:
        self.capture.mark(name)

    async def hold(self, seconds: float) -> None:
        await asyncio.sleep(seconds)

    async def goto(self, url: str) -> None:
        await self.call("Page.navigate", url=url)
        # Settle off camera: the content arrives from /api after load.
        await self.hold(1.9)

    async def js(self, expression: str) -> object:
        """Evaluate in the page and wait for it. Top-level await works."""
        result = await self.call(
            "Runtime.evaluate",
            timeout=10.0,
            expression=f"(async () => {{ {expression} }})()",
            awaitPromise=True,
            returnByValue=True,
        )
        return result.get("result", {}).get("value")

    async def spawn(self, expression: str) -> None:
        """Start something in the page and film it happening."""
        await self.call(
            "Runtime.evaluate",
            timeout=10.0,
            expression=f"(async () => {{ {expression} }})()",
            awaitPromise=False,
            returnByValue=False,
        )


# --------------------------------------------------------------------------- #
# The tour. Steps match on the text a customer sees, and each reports whether
# it found its target so a skipped step shows up in the output, not the clip.
# --------------------------------------------------------------------------- #

CLICK_BY_TEXT = """
const wanted = %s;
const el = [...document.querySelectorAll('a, button')]
  .find((n) => wanted.some((w) => n.textContent.includes(w)));
if (el) el.click();
return !!el;
"""

SCROLL_TO_HEADING = """
const el = [...document.querySelectorAll('h1, h2, h3')]
  .find((n) => n.textContent.includes(%s));
if (!el) return false;
el.scrollIntoView({ behavior: 'smooth', block: 'center' });
return true;
"""

#: Placement pickers are icon buttons; their `title` is the translated label.
CLICK_PLACEMENT = """
const rows = [...document.querySelectorAll('li')]
  .filter((li) => li.querySelector('button[title]'));
const row = rows[%d];
if (!row) return false;
const btn = [...row.querySelectorAll('button[title]')]
  .find((b) => (b.getAttribute('title') || '').includes(%s));
if (btn) btn.click();
return !!btn;
"""

#: React overwrites `.value`; the native setter plus an `input` event is what
#: it listens for. Typed a character at a time so the form fills on camera.
TYPE_INTO_FORM = """
const setNative = (el, value) => {
  const proto = window.HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
};
const inputs = [...document.querySelectorAll('form input, input')];
const values = %s;
for (let i = 0; i < values.length; i++) {
  const el = inputs[i];
  if (!el) continue;
  el.focus();
  for (let c = 1; c <= values[i].length; c++) {
    setNative(el, values[i].slice(0, c));
    await new Promise((r) => setTimeout(r, 38));
  }
  await new Promise((r) => setTimeout(r, 200));
}
return true;
"""

SET_LANGUAGE = """
const trigger = document.querySelector('button[aria-haspopup="menu"]');
if (!trigger) return false;
trigger.click();
await new Promise((r) => setTimeout(r, 350));
const pill = [...document.querySelectorAll('[role="menuitemradio"]')]
  .find((n) => n.textContent.includes(%s));
if (pill) pill.click();
return !!pill;
"""

SUBMIT_FORM = """
const form = document.querySelector('form');
if (!form) return false;
form.requestSubmit();
return true;
"""

#: The language picker names itself with aria-label; the account menu does not.
OPEN_ACCOUNT_MENU = """
const trigger = [...document.querySelectorAll('button[aria-haspopup="menu"]')]
  .find((b) => !b.getAttribute('aria-label'));
if (!trigger) return false;
trigger.click();
return true;
"""

#: Hebrew labels the tour may meet while the page is mirrored.
HEBREW = "\u05e2\u05d1\u05e8\u05d9\u05ea"
HE_ADD_TO_ORDER = "\u05d4\u05d5\u05e1\u05e4\u05d4 \u05dc\u05d4\u05d6\u05de\u05e0\u05d4"
HE_PAY = "\u05dc\u05ea\u05e9\u05dc\u05d5\u05dd"
HE_DELIVER_NOW = "\u05de\u05e1\u05d9\u05e8\u05d4 \u05e2\u05db\u05e9\u05d9\u05d5"


def click(*texts: str) -> str:
    """Click the first link or button containing any of these strings."""
    return CLICK_BY_TEXT % json.dumps(list(texts))


class Tour:
    """The verbs an act is written in, plus the demo customer's details."""

    def __init__(self, session: Session, url: str) -> None:
        self.session = session
        self.url = url
        self.email = f"dana.levi.{int(time.time()) % 100000}@example.com"
        self.password = "pizza-night-2026"

    async def beat(self, expression: str, seconds: float, name: str = "") -> None:
        """Do something in the page, then film the result."""
        result = await self.session.js(expression)
        if name and result is False:
            print(f"  ! {name}: nothing matched", file=sys.stderr)
        await self.session.hold(seconds)

    async def typing(self, values: list[str], seconds: float) -> None:
        """Film a form being typed into."""
        await self.session.spawn(TYPE_INTO_FORM % json.dumps(values))
        await self.session.hold(seconds)

    async def visit(self, path: str, seconds: float) -> None:
        """Go somewhere, then film it."""
        await self.session.goto(self.url + path)
        await self.session.hold(seconds)


async def act_browse(t: Tour) -> None:
    """Finding something to eat."""
    await t.visit("/", 1.2)
    await t.beat("window.scrollTo({ top: 760, behavior: 'smooth' });", 1.6)
    await t.beat(SCROLL_TO_HEADING % json.dumps("hot deals"), 2.0, "deals row")
    await t.beat(SCROLL_TO_HEADING % json.dumps("signature pizzas"), 2.0, "pizzas row")
    await t.beat(SCROLL_TO_HEADING % json.dumps("How it works"), 1.5, "how it works")

    await t.visit("/menu", 1.2)
    await t.beat(click("Drinks"), 1.8, "drinks")
    await t.beat(click("Desserts"), 1.5, "desserts")
    await t.beat(click("Sides"), 1.4, "sides")
    await t.beat(click("Pizzas"), 1.2, "pizzas")
    await t.beat(click("Vegan"), 1.6, "vegan filter")
    await t.beat(click("Vegan"), 0.9, "vegan filter off")


async def act_pizza(t: Tour) -> None:
    """Pick a pizza off the menu, top it, place each topping, order it."""
    await t.visit("/menu", 1.0)
    await t.beat(click("Customize"), 1.8, "customize")

    for topping in ("Jalape", "Mushrooms", "Feta", "Black Olives"):
        await t.beat(click(topping), 0.7, topping)

    await t.beat(SCROLL_TO_HEADING % json.dumps("Placement"), 1.3, "placement section")
    await t.beat(CLICK_PLACEMENT % (0, json.dumps("Left half")), 1.4, "left half")
    await t.beat(CLICK_PLACEMENT % (1, json.dumps("Top-right")), 1.4, "top-right quarter")
    await t.beat(CLICK_PLACEMENT % (2, json.dumps("Bottom-left")), 1.4, "bottom-left quarter")
    await t.beat(CLICK_PLACEMENT % (3, json.dumps("Right half")), 1.4, "right half")

    await t.beat(click("Add to order", HE_ADD_TO_ORDER), 2.0, "add to order")


async def act_build(t: Tour) -> None:
    """An account, then a pizza built with one, then the same page in Hebrew."""
    # `next` lands registration on the menu and sign-in in the builder.
    await t.visit("/login?next=/menu", 0.9)
    await t.beat(click("Register"), 0.8, "register tab")
    await t.typing(["Dana Levi", t.email, t.password], 3.2)
    await t.beat(SUBMIT_FORM, 2.4, "create account")

    await t.beat(OPEN_ACCOUNT_MENU, 1.1, "account menu")
    await t.beat(click("Sign out"), 1.4, "sign out")

    await t.visit("/login?next=%2Fbuilder%3Fbase%3Dbbq-chicken", 0.8)
    await t.typing([t.email, t.password], 2.4)
    await t.beat(SUBMIT_FORM, 3.0, "sign in")

    for topping in ("Jalape", "Mushrooms", "Feta"):
        await t.beat(click(topping), 0.7, topping)
    await t.beat(click("Gluten-free crust"), 1.1, "gluten-free crust")

    await t.beat(SET_LANGUAGE % json.dumps(HEBREW), 2.6, "switch to Hebrew")
    await t.beat("window.scrollTo({ top: 0, behavior: 'smooth' });", 1.4)
    await t.beat(SET_LANGUAGE % json.dumps("English"), 2.0, "switch to English")


async def act_order(t: Tour) -> None:
    """Basket, checkout, and the order tracked to the door."""
    await t.beat(click("Add to order", HE_ADD_TO_ORDER), 2.2, "add to order")
    await t.beat("window.scrollTo({ top: 200, behavior: 'smooth' });", 1.3)
    await t.beat(click("Checkout", HE_PAY), 1.8, "checkout")
    await t.typing(["Dana Levi", "0501234567", "1 Rothschild Blvd, Tel Aviv"], 3.0)
    await t.beat(click("Pay", HE_PAY), 3.2, "pay")

    href = await t.session.js(
        r"""
        const card = [...document.querySelectorAll('a')]
          .find((a) => /^\/orders\/\w+/.test(a.getAttribute('href') || ''));
        return card ? card.getAttribute('href') : null;
        """
    )
    if not href:
        print("  ! no order to track; ending there", file=sys.stderr)
        return
    await t.visit(str(href), 2.2)
    await t.beat(click("Deliver it now", HE_DELIVER_NOW), 3.0, "deliver now")


#: Filmed in order; later acts use the state earlier ones leave behind, so
#: `--only` is for iterating on one act, not for a release.
ACTS = {
    "browse": act_browse,
    "pizza": act_pizza,
    "build": act_build,
    "order": act_order,
}


async def tour(session: Session, url: str, only: set[str]) -> None:
    t = Tour(session, url)
    for name, act in ACTS.items():
        if only and name not in only:
            continue
        session.mark(name)
        await act(t)


async def record(args: argparse.Namespace) -> None:
    only = {a.strip() for a in args.only.split(",") if a.strip()} if args.only else set()
    unknown = only - set(ACTS)
    if unknown:
        sys.exit(f"unknown act(s): {', '.join(sorted(unknown))}. Pick from {', '.join(ACTS)}.")

    ffmpeg = find_ffmpeg(args.ffmpeg)
    binary = find_chrome(args.chrome)
    out_dir = Path(args.out_dir)
    if not out_dir.is_absolute():
        out_dir = ROOT / out_dir
    out_dir.mkdir(parents=True, exist_ok=True)
    take = out_dir / "demo-take.mp4"

    park_mouse()
    with chrome(binary) as endpoint:
        async with websockets.connect(endpoint, max_size=64 * 1024 * 1024) as socket:
            capture = Capture(ffmpeg, take, args.fps)
            session = Session(socket, capture)
            await session.start()
            capture.wait_until_rolling()
            try:
                await tour(session, args.url.rstrip("/"), only)
            finally:
                length = capture.stop()
    print(f"took {length:.0f}s")

    # Each act runs from its mark to the next one's; the last to the end.
    bounds = [*(at for _, at in capture.marks), length]
    for (name, start), end in zip(capture.marks, bounds[1:], strict=True):
        out = out_dir / f"demo-{name}.mp4"
        capture.cut(start, end, out, args.crf)
        print(f"wrote {out.name}: {end - start:.0f}s, {out.stat().st_size / 1_000_000:.1f} MB")
    if not args.keep_take:
        take.unlink(missing_ok=True)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://localhost:5188")
    parser.add_argument("--out-dir", default="docs")
    parser.add_argument("--only", default=None, help="comma-separated act names")
    parser.add_argument("--fps", type=int, default=60, help="capture frame rate")
    parser.add_argument("--crf", type=int, default=24, help="H.264 quality, lower is better")
    parser.add_argument("--ffmpeg", default=None, help="path to ffmpeg")
    parser.add_argument("--chrome", default=None, help="path to chrome.exe")
    parser.add_argument("--keep-take", action="store_true", help="keep the raw take")
    args = parser.parse_args()

    try:
        urllib.request.urlopen(args.url, timeout=3).read(1)
    except OSError:
        sys.exit(f"Nothing is serving {args.url}. Start the app with launch.bat first.")

    asyncio.run(record(args))


if __name__ == "__main__":
    main()
