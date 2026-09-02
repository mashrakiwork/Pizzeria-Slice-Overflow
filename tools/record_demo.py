"""Record the storefront walkthroughs that the README shows.

Drives a headless Chrome over the DevTools Protocol, screenshots it while a
scripted tour runs, and writes the frames out as short H.264 MP4 clips - one
per act.

MP4 rather than GIF, because a GIF is 256 colours and no interframe
compression: the same footage is a fifth of the size and genuinely sharp as
H.264. And these clips are *not committed* - they are uploaded to GitHub as
release/issue attachments and the README embeds those URLs, so the repository
never carries their weight and re-recording does not grow its history. (Pass
`--format gif` to get the old animated GIFs instead, or `both`.)

Four files rather than one, so each clip lands beside the README section it
illustrates and each is small enough that someone on a phone actually sees it.
The acts are recorded in one continuous session, so the state carries from one
to the next the way it would for a real customer.

Why this and not a screen recorder: a hand-recorded clip is stale the moment
the interface changes, and re-recording one by hand is enough work that nobody
does it. This is a build step. Change the site, run it again, re-upload.

Why the DevTools Protocol and not Playwright or Selenium: neither is installed,
both want a browser engine downloaded on top of themselves, and this needs
exactly four commands from the protocol - navigate, evaluate, set the viewport,
take a picture. `websockets` and Pillow are already in the backend virtualenv,
Chrome is already on the machine, and ffmpeg does the encoding.

Usage, with the app already running (`launch.bat`):

    backend\\.venv\\Scripts\\python.exe tools\\record_demo.py

    --url      where the storefront is           (default http://localhost:5188)
    --out-dir  where to write the clips          (default docs/)
    --format   mp4 | gif | both                  (default mp4)
    --fps      frames captured per second        (default 7)
    --mp4-fps  frame rate of the encoded MP4     (default 30)
    --crf      H.264 quality, lower is better    (default 23)
    --mp4-width  output width, 0 keeps native    (default 0 = 1920)
    --width    GIF width in pixels               (default 820)
    --colors   GIF palette size, 32-256          (default 64)
    --ffmpeg   path to ffmpeg                     (default: found on PATH)
    --keep-frames DIR  also write the raw PNGs, for debugging a bad take

Writes demo-browse, demo-pizza, demo-build and demo-order (.mp4 by default).
"""

from __future__ import annotations

import argparse
import asyncio
import base64
import io
import json
import shutil
import subprocess
import sys
import tempfile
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

try:
    from PIL import Image
except ImportError:  # pragma: no cover
    sys.exit("Pillow is missing. Run setup.bat, or pip install pillow.")

ROOT = Path(__file__).resolve().parent.parent

#: CSS layout size (the tuned desktop layout), captured at CAPTURE_SCALE times
#: it: 1280x720 -> an exact 1920x1080 frame, real pixels not upscaling. The GIF
#: path scales this back down to --width.
CAPTURE_SIZE = (1280, 720)

#: Device scale factor; 1.5 makes an exact 1920x1080 frame from the layout above.
CAPTURE_SCALE = 1.5

#: Where Chrome usually is. The first one that exists wins; --chrome overrides.
CHROME_CANDIDATES = (
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
)

DEBUG_PORT = 9333


def find_chrome(explicit: str | None) -> str:
    if explicit:
        return explicit
    for candidate in CHROME_CANDIDATES:
        if Path(candidate).exists():
            return candidate
    found = shutil.which("chrome") or shutil.which("chromium") or shutil.which("msedge")
    if found:
        return found
    sys.exit("No Chrome or Edge found. Pass one with --chrome.")


def find_ffmpeg(explicit: str | None) -> str:
    if explicit:
        return explicit
    found = shutil.which("ffmpeg")
    if found:
        return found
    sys.exit(
        "ffmpeg is not on PATH. Install it, pass --ffmpeg PATH, "
        "or record GIFs instead with --format gif."
    )


@contextmanager
def chrome(binary: str) -> Iterator[str]:
    """Run a throwaway Chrome and yield its page WebSocket endpoint."""
    profile = tempfile.mkdtemp(prefix="sliceoverflow-demo-")
    process = subprocess.Popen(
        [
            binary,
            "--headless=new",
            f"--remote-debugging-port={DEBUG_PORT}",
            f"--user-data-dir={profile}",
            f"--window-size={CAPTURE_SIZE[0]},{CAPTURE_SIZE[1]}",
            "--hide-scrollbars",
            "--force-device-scale-factor=1",
            # The hero is a three.js scene. Headless has no GPU, so without a
            # software rasteriser the page quietly falls back to its still
            # image and the most eye-catching thing on the site never appears.
            "--enable-unsafe-swiftshader",
            "--no-first-run",
            "--no-default-browser-check",
            "--disable-extensions",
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


class Session:
    """A DevTools connection, plus the handful of verbs the tour needs."""

    def __init__(self, socket: "websockets.WebSocketClientProtocol") -> None:
        self._socket = socket
        self._next_id = 0
        self.frames: list[Image.Image] = []
        self.stamps: list[float] = []
        #: (act name, index of its first frame), in order.
        self.acts: list[tuple[str, int]] = []

    def mark(self, name: str) -> None:
        """Start a new act here. Everything filmed from now on belongs to it."""
        self.acts.append((name, len(self.frames)))

    async def call(self, method: str, timeout: float = 20.0, **params: object) -> dict:
        """One command, awaited by id.

        Events and other replies arriving in between are discarded rather than
        queued: nothing here subscribes to events, so the only message worth
        keeping is the answer to the question just asked.

        Bounded by a timeout because one reply genuinely can go missing: an
        evaluation that navigates the page destroys the execution context it
        was running in, and the pending answer can die with it. Unbounded, that
        is a recorder that hangs forever holding a headless Chrome open, which
        is exactly how the first take of this ended.
        """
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
            width=CAPTURE_SIZE[0],
            height=CAPTURE_SIZE[1],
            deviceScaleFactor=CAPTURE_SCALE,
            mobile=False,
        )

    async def goto(self, url: str) -> None:
        await self.call("Page.navigate", url=url)
        # A fixed settle rather than waiting on the load event: the interesting
        # content here arrives from /api after load, so the event fires on a
        # page of spinners.
        await asyncio.sleep(1.9)

    async def js(self, expression: str) -> object:
        """Evaluate in the page. Top-level await works; the result is ignored."""
        result = await self.call(
            "Runtime.evaluate",
            timeout=10.0,
            expression=f"(async () => {{ {expression} }})()",
            awaitPromise=True,
            returnByValue=True,
        )
        return result.get("result", {}).get("value")

    async def spawn(self, expression: str) -> None:
        """Start something in the page without waiting for it to finish.

        For anything whose *happening* is the point - text being typed into a
        field, a long smooth scroll. Awaiting it would run it to completion
        between two frames, so only the finished state would ever reach the
        GIF and the demo would look like the form filled itself.
        """
        await self.call(
            "Runtime.evaluate",
            timeout=10.0,
            expression=f"(async () => {{ {expression} }})()",
            awaitPromise=False,
            returnByValue=False,
        )

    async def shoot(self) -> None:
        data = await self.call("Page.captureScreenshot", format="png")
        image = Image.open(io.BytesIO(base64.b64decode(data["data"]))).convert("RGB")
        self.frames.append(image)
        self.stamps.append(time.monotonic())

    async def hold(self, seconds: float, fps: int) -> None:
        """Film the page for a while, at roughly `fps`.

        Roughly, because a screenshot round trip costs whatever it costs. The
        real timestamps are kept and turned into per-frame delays at the end,
        so a slow capture stretches that frame rather than speeding the GIF up.
        """
        interval = 1.0 / fps
        deadline = time.monotonic() + seconds
        while time.monotonic() < deadline:
            started = time.monotonic()
            await self.shoot()
            remaining = interval - (time.monotonic() - started)
            if remaining > 0:
                await asyncio.sleep(remaining)

    async def act(self, expression: str, seconds: float, fps: int) -> None:
        """Do something, then film the result."""
        await self.js(expression)
        await self.hold(seconds, fps)


# --------------------------------------------------------------------------- #
# The tour.
#
# Steps are written against the text a customer sees rather than CSS selectors:
# the labels are the product, and they change far less often than a soup of
# utility classes. Each one reports whether it found its target, so a take that
# silently skipped half the site says so in the output instead of being
# discovered later in the finished GIF.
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

#: The placement pickers are icon buttons - a little pie chart of which part of
#: the pizza gets the topping - so there is no text to match on. Their `title`
#: is the translated label ("Left half", "Top-right quarter"), and the rows are
#: the only list items on the page containing buttons that have one.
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

#: React owns every input's value, so assigning to `.value` is overwritten on
#: the next render. The native setter plus a bubbling `input` event is what
#: React's synthetic event system actually listens for.
#:
#: Typed a character at a time, and started with `spawn` rather than awaited,
#: because a form that fills instantly between two frames reads as a glitch
#: rather than as somebody using the site.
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

#: Two things in the header open a menu. The language picker is the one that
#: names itself with aria-label; the account menu is the one that does not,
#: because its label is the customer's own name.
SUBMIT_FORM = """
const form = document.querySelector('form');
if (!form) return false;
form.requestSubmit();
return true;
"""

OPEN_ACCOUNT_MENU = """
const trigger = [...document.querySelectorAll('button[aria-haspopup="menu"]')]
  .find((b) => !b.getAttribute('aria-label'));
if (!trigger) return false;
trigger.click();
return true;
"""

#: The Hebrew label on the language pill, and the two Hebrew button labels the
#: tour may meet if a beat lands while the page is still mirrored.
HEBREW = "\u05e2\u05d1\u05e8\u05d9\u05ea"
HE_ADD_TO_ORDER = "\u05d4\u05d5\u05e1\u05e4\u05d4 \u05dc\u05d4\u05d6\u05de\u05e0\u05d4"
HE_PAY = "\u05dc\u05ea\u05e9\u05dc\u05d5\u05dd"
HE_DELIVER_NOW = "\u05de\u05e1\u05d9\u05e8\u05d4 \u05e2\u05db\u05e9\u05d9\u05d5"


def click(*texts: str) -> str:
    """Click the first link or button containing any of these strings.

    Several, because a beat that runs either side of a language switch has two
    labels and neither is wrong.
    """
    return CLICK_BY_TEXT % json.dumps(list(texts))


class Tour:
    """The verbs an act is written in, plus the demo customer's details.

    The account is registered on camera in `act_build`, with a fresh address
    each run so that registration always succeeds and the sign-in that follows
    has something real to sign in to.
    """

    def __init__(self, session: Session, url: str, fps: int) -> None:
        self.session = session
        self.url = url
        self.fps = fps
        self.email = f"dana.levi.{int(time.time()) % 100000}@example.com"
        self.password = "pizza-night-2026"

    async def beat(self, expression: str, seconds: float, name: str = "") -> None:
        """Do something in the page, then film the result."""
        result = await self.session.js(expression)
        if name and result is False:
            print(f"  ! {name}: nothing matched", file=sys.stderr)
        await self.session.hold(seconds, self.fps)

    async def typing(self, values: list[str], seconds: float) -> None:
        """Film a form being typed into."""
        await self.session.spawn(TYPE_INTO_FORM % json.dumps(values))
        await self.session.hold(seconds, self.fps)

    async def visit(self, path: str, seconds: float) -> None:
        """Go somewhere, then film it.

        Through Page.navigate rather than assigning window.location inside an
        evaluation: the assignment tears down the execution context the
        evaluation is running in, and its reply can be lost with it.
        """
        await self.session.goto(self.url + path)
        await self.session.hold(seconds, self.fps)


async def act_browse(t: Tour) -> None:
    """Finding something to eat."""
    # Home: the scroll-driven hero, then the rest of the page.
    await t.visit("/", 1.2)
    await t.beat("window.scrollTo({ top: 760, behavior: 'smooth' });", 1.6)
    await t.beat(SCROLL_TO_HEADING % json.dumps("hot deals"), 2.0, "deals row")
    await t.beat(SCROLL_TO_HEADING % json.dumps("signature pizzas"), 2.0, "pizzas row")
    await t.beat(SCROLL_TO_HEADING % json.dumps("How it works"), 1.5, "how it works")

    # The menu, and that it is not only pizza.
    await t.visit("/menu", 1.2)
    await t.beat(click("Drinks"), 1.8, "drinks")
    await t.beat(click("Desserts"), 1.5, "desserts")
    await t.beat(click("Sides"), 1.4, "sides")
    await t.beat(click("Pizzas"), 1.2, "pizzas")
    await t.beat(click("Vegan"), 1.6, "vegan filter")
    await t.beat(click("Vegan"), 0.9, "vegan filter off")


async def act_pizza(t: Tour) -> None:
    """Ordering a pizza and making it yours - what the whole site is for.

    Deliberately short and self-contained: pick one off the menu, top it, move
    each topping onto the half or the quarter you want it on, order it. No
    account, no checkout, nothing to sit through. It is the same builder that
    appears inside `act_build`, but that clip spends its first twelve seconds
    on registration, and someone who wants to see the product should not have
    to wait through a signup form to reach it.
    """
    await t.visit("/menu", 1.0)
    # The first card's own call to action, so the tour starts where a customer
    # would: at a pizza on the menu, not at a URL only the developer knows.
    await t.beat(click("Customize"), 1.8, "customize")

    for topping in ("Jalape", "Mushrooms", "Feta", "Black Olives"):
        await t.beat(click(topping), 0.7, topping)

    # Placement is the part worth filming: the preview redraws as each topping
    # is moved onto a half or a quarter, and the pizza pane is sticky, so the
    # change is visible without scrolling back up.
    await t.beat(SCROLL_TO_HEADING % json.dumps("Placement"), 1.3, "placement section")
    await t.beat(CLICK_PLACEMENT % (0, json.dumps("Left half")), 1.4, "left half")
    await t.beat(CLICK_PLACEMENT % (1, json.dumps("Top-right")), 1.4, "top-right quarter")
    await t.beat(CLICK_PLACEMENT % (2, json.dumps("Bottom-left")), 1.4, "bottom-left quarter")
    await t.beat(CLICK_PLACEMENT % (3, json.dumps("Right half")), 1.4, "right half")

    await t.beat(click("Add to order", HE_ADD_TO_ORDER), 2.0, "add to order")


async def act_build(t: Tour) -> None:
    """An account, then a pizza built with one, then the same page in Hebrew."""
    # `next` carries the destination through the form, so registering lands on
    # the menu and signing in lands in the builder. Without it both would drop
    # the tour back on the home page, and the take would spend eight seconds
    # re-showing a hero it has already been through.
    await t.visit("/login?next=/menu", 0.9)
    await t.beat(click("Register"), 0.8, "register tab")
    await t.typing(["Dana Levi", t.email, t.password], 3.2)
    await t.beat(SUBMIT_FORM, 2.4, "create account")

    # Signed in, so sign out again to show the other half of the door.
    await t.beat(OPEN_ACCOUNT_MENU, 1.1, "account menu")
    await t.beat(click("Sign out"), 1.4, "sign out")

    await t.visit("/login?next=%2Fbuilder%3Fbase%3Dbbq-chicken", 0.8)
    await t.typing([t.email, t.password], 2.4)
    await t.beat(SUBMIT_FORM, 3.0, "sign in")

    for topping in ("Jalape", "Mushrooms", "Feta"):
        await t.beat(click(topping), 0.7, topping)
    await t.beat(click("Gluten-free crust"), 1.1, "gluten-free crust")

    # Hebrew, mid-build: the page mirrors and the toppings retranslate with the
    # pizza still on the bench, and without a reload.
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

    # The order list links to each order by its public number; follow the first.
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


#: The acts, in the order they are filmed. Later ones assume the state earlier
#: ones left behind - `order` expects a basket and a signed-in customer - so
#: `--only` is for iterating on a self-contained act, not for cherry-picking a
#: release. Running the whole thing puts two pizzas in the basket, one from
#: each builder act, which is a more interesting basket for the deals engine
#: to have an opinion about anyway.
ACTS = {
    "browse": act_browse,
    "pizza": act_pizza,
    "build": act_build,
    "order": act_order,
}


async def tour(session: Session, url: str, fps: int, only: set[str]) -> None:
    t = Tour(session, url, fps)
    for name, act in ACTS.items():
        if only and name not in only:
            continue
        session.mark(name)
        await act(t)


# --------------------------------------------------------------------------- #
# Assembly.
# --------------------------------------------------------------------------- #


def build_gif(
    frames: list[Image.Image],
    stamps: list[float],
    out: Path,
    width: int,
    colors: int,
) -> None:
    """Downscale, quantise against one shared palette, and write the GIF."""
    if not frames:
        sys.exit("Nothing was captured.")

    scale = width / frames[0].width
    size = (width, round(frames[0].height * scale))
    small = [f.resize(size, Image.LANCZOS) for f in frames]

    # One palette for the whole animation, derived from a strip of sampled
    # frames. Per-frame palettes track colour better but defeat the frame
    # differencing that keeps a GIF of a mostly-static page small, and they
    # make the background shimmer between frames that should be identical.
    step = max(1, len(small) // 24)
    sample = small[::step]
    strip = Image.new("RGB", (size[0], size[1] * len(sample)))
    for index, frame in enumerate(sample):
        strip.paste(frame, (0, index * size[1]))
    palette = strip.quantize(colors=colors, method=Image.MEDIANCUT)

    # 64 rather than a fuller palette, measured rather than guessed: on this
    # interface it is indistinguishable from 128 side by side - the page is
    # near-black surfaces, cream text and one orange - while cutting each GIF
    # by about a third, because a smaller palette means more pixels land on
    # the same index frame to frame and the differencing below has more to
    # throw away. Widening it only buys shades of dark nobody can see.
    #
    # dither=NONE deliberately. Floyd-Steinberg looks better on one still
    # frame and is a disaster across an animation: the noise it adds differs
    # everywhere frame to frame, so nothing compresses and the file roughly
    # triples for a page that is mostly flat dark grey anyway.
    quantised = [f.quantize(palette=palette, dither=Image.Dither.NONE) for f in small]

    # Real elapsed time per frame, so a slow capture holds rather than the
    # playback quietly running fast. GIF stores delays in hundredths of a
    # second and most viewers clamp anything under 2 to 10, so the floor is 20ms.
    durations = [
        max(20, round((b - a) * 1000)) for a, b in zip(stamps, stamps[1:], strict=False)
    ]
    durations.append(durations[-1] if durations else 100)

    out.parent.mkdir(parents=True, exist_ok=True)
    quantised[0].save(
        out,
        save_all=True,
        append_images=quantised[1:],
        duration=durations,
        loop=0,
        optimize=True,
        disposal=2,
    )


def build_mp4(
    frames: list[Image.Image],
    stamps: list[float],
    out: Path,
    width: int,
    ffmpeg: str,
    crf: int,
    fps: int,
) -> None:
    """Encode the frames as an H.264 MP4, holding each for its real duration.

    The frames were captured at whatever rate the screenshot round trip allowed,
    which is neither constant nor high. Rather than pretend it was, each frame is
    fed to ffmpeg with the real time it was on screen (the concat demuxer's
    per-file `duration`), and ffmpeg resamples that to a constant `fps`. So a
    slow capture holds the frame instead of the playback running fast, and the
    output is a well-formed constant-rate MP4 that every player and GitHub's own
    embed can scrub - duplicated frames cost H.264 almost nothing.
    """
    if not frames:
        sys.exit("Nothing was captured.")

    if width and width != frames[0].width:
        scale = width / frames[0].width
        size = (width, round(frames[0].height * scale))
    else:
        size = frames[0].size
    # H.264 with yuv420p needs even dimensions.
    size = (size[0] - size[0] % 2, size[1] - size[1] % 2)
    if size != frames[0].size:
        frames = [f.resize(size, Image.LANCZOS) for f in frames]

    # Real seconds each frame was on screen; the last holds as long as its
    # neighbour, since there is no next timestamp to close it.
    durations = [max(0.001, b - a) for a, b in zip(stamps, stamps[1:], strict=False)]
    durations.append(durations[-1] if durations else 1.0 / fps)

    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="sliceoverflow-mp4-") as tmp:
        tmpdir = Path(tmp)
        for index, frame in enumerate(frames):
            frame.save(tmpdir / f"f{index:05d}.png")
        # The concat demuxer repeats the final file so its duration is honoured;
        # without the trailing entry ffmpeg drops the last frame's hold.
        lines: list[str] = []
        for index, seconds in enumerate(durations):
            lines.append(f"file 'f{index:05d}.png'")
            lines.append(f"duration {seconds:.4f}")
        lines.append(f"file 'f{len(durations) - 1:05d}.png'")
        (tmpdir / "list.txt").write_text("\n".join(lines), encoding="utf-8")

        result = subprocess.run(
            [
                ffmpeg,
                "-y",
                "-f", "concat",
                "-safe", "0",
                "-i", "list.txt",
                "-vf", f"fps={fps},format=yuv420p",
                "-c:v", "libx264",
                "-crf", str(crf),
                "-preset", "veryslow",
                "-movflags", "+faststart",
                out.name,
            ],
            cwd=tmpdir,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
        )
        if result.returncode != 0:
            sys.exit(f"ffmpeg failed:\n{result.stderr.decode(errors='replace')}")
        shutil.move(str(tmpdir / out.name), str(out))


async def record(args: argparse.Namespace) -> None:
    only = {a.strip() for a in args.only.split(",") if a.strip()} if args.only else set()
    unknown = only - set(ACTS)
    if unknown:
        sys.exit(f"unknown act(s): {', '.join(sorted(unknown))}. Pick from {', '.join(ACTS)}.")

    formats = {f.strip() for f in args.format.split(",") if f.strip()}
    if args.format == "both":
        formats = {"mp4", "gif"}
    bad = formats - {"mp4", "gif"}
    if bad or not formats:
        sys.exit(f"unknown format(s): {', '.join(sorted(bad)) or args.format}. Pick mp4, gif or both.")
    ffmpeg = find_ffmpeg(args.ffmpeg) if "mp4" in formats else ""

    binary = find_chrome(args.chrome)
    with chrome(binary) as endpoint:
        async with websockets.connect(endpoint, max_size=64 * 1024 * 1024) as socket:
            session = Session(socket)
            await session.start()
            await tour(session, args.url.rstrip("/"), args.fps, only)

    print(f"captured {len(session.frames)} frames")
    if args.keep_frames:
        directory = Path(args.keep_frames)
        directory.mkdir(parents=True, exist_ok=True)
        for index, frame in enumerate(session.frames):
            frame.save(directory / f"frame-{index:04d}.png")
        print(f"frames written to {directory}")

    out_dir = Path(args.out_dir)
    if not out_dir.is_absolute():
        out_dir = ROOT / out_dir

    # Each act runs to the start of the next one, the last to the end of the
    # take. Marks rather than separate recordings, so the browser is only
    # driven once and each act picks up the state the previous one left.
    bounds = [*(index for _, index in session.acts), len(session.frames)]
    for (name, start), end in zip(session.acts, bounds[1:], strict=True):
        if end - start < 2:
            print(f"  ! act {name!r} captured nothing", file=sys.stderr)
            continue
        seconds = session.stamps[end - 1] - session.stamps[start]
        for suffix, build in (
            ("mp4", lambda o: build_mp4(
                session.frames[start:end], session.stamps[start:end],
                o, args.mp4_width, ffmpeg, args.crf, args.mp4_fps,
            )),
            ("gif", lambda o: build_gif(
                session.frames[start:end], session.stamps[start:end],
                o, args.width, args.colors,
            )),
        ):
            if suffix not in formats:
                continue
            out = out_dir / f"demo-{name}.{suffix}"
            build(out)
            print(
                f"wrote {out.name}: {end - start} frames, "
                f"{seconds:.0f}s, {out.stat().st_size / 1_000_000:.1f} MB"
            )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://localhost:5188")
    parser.add_argument("--out-dir", default="docs")
    parser.add_argument("--format", default="mp4", help="mp4, gif or both")
    parser.add_argument("--only", default=None, help="comma-separated act names")
    parser.add_argument("--fps", type=int, default=7, help="frames captured per second")
    parser.add_argument("--mp4-fps", type=int, default=30, help="frame rate of the encoded MP4")
    parser.add_argument("--crf", type=int, default=23, help="H.264 quality, lower is better")
    parser.add_argument("--mp4-width", type=int, default=0, help="output width, 0 keeps native")
    parser.add_argument("--width", type=int, default=820, help="GIF width in pixels")
    parser.add_argument("--colors", type=int, default=64, help="GIF palette size, 32-256")
    parser.add_argument("--ffmpeg", default=None, help="path to ffmpeg")
    parser.add_argument("--chrome", default=None)
    parser.add_argument("--keep-frames", default=None)
    args = parser.parse_args()

    try:
        urllib.request.urlopen(args.url, timeout=3).read(1)
    except OSError:
        sys.exit(f"Nothing is serving {args.url}. Start the app with launch.bat first.")

    asyncio.run(record(args))


if __name__ == "__main__":
    main()
