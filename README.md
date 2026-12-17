<div align="center">

# 🍕 SliceOverflow

### A complete pizza ordering experience, from the first scroll to the doorstep.

**An async FastAPI backend and a React + TypeScript storefront, built end to end.**

![FastAPI](https://img.shields.io/badge/backend-FastAPI-2ea44f?style=for-the-badge&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/frontend-React%20%2B%20TypeScript-7c5cff?style=for-the-badge&logo=react&logoColor=white)
![English and Hebrew](https://img.shields.io/badge/languages-English%20%26%20Hebrew-e5484d?style=for-the-badge)
![License](https://img.shields.io/badge/license-all%20rights%20reserved-555?style=for-the-badge)

[**See it in action**](#see-it-in-action) &nbsp;·&nbsp; [**Features**](#features) &nbsp;·&nbsp; [**Tech stack**](#tech-stack) &nbsp;·&nbsp; [**Getting started**](#getting-started)

</div>

<br>

https://github.com/user-attachments/assets/97030391-4843-4c0a-9f6c-9f697224cae6

<sub align="center">Real capture of the running app at 1080p60: the scroll-driven hero boxes a pizza up, then today's deals, the signature pizzas and the filtered menu.</sub>

<br>

## Why SliceOverflow

A pizzeria looks simple until you build one properly. SliceOverflow covers the real ordering flow end to end: a menu, a visual pizza builder, a cart priced by the server, a deals and coupons engine, sign-in, checkout and live delivery tracking, in two languages and four currencies.

It needs no configuration to run: `setup.bat` prepares it and `launch.bat`
starts it, on SQLite by default or against PostgreSQL via Docker.

|  |  |
|---|---|
| 🍕 **A builder you can see** | Drag each topping onto the half or quarter you want. The preview redraws and the price follows. |
| 💰 **Prices the client can't fake** | The basket is priced on the server, with the best deal applied per line and coupons stacked on top. |
| 🌍 **Two languages, one layout** | Hebrew runs right to left on the same components, and switching needs no reload. |
| 🛵 **Tracking that feels alive** | The order moves from confirmed through the oven and the ride to delivered, with a countdown that ticks without a request every second. |

<br>

## See it in action

### 1 · Build your pizza

Pick one off the menu, pile on what you want, and drag each topping onto the half or quarter you want it on.

https://github.com/user-attachments/assets/fe42469f-981a-4f68-829c-66dd2c91e937

<br>

### 2 · Make an account

Register, sign out and sign back in, landing back in the builder. The last few seconds switch the page into Hebrew mid-build: the layout mirrors and the toppings retranslate with the pizza still on the bench, no reload.

https://github.com/user-attachments/assets/768345b3-11d1-4825-8c0a-3fdff394a83e

<p align="center"><sub>Email and password here. Phone-OTP guest checkout and Sign in with Google and Apple are also supported.</sub></p>

<br>

### 3 · Check out and track it

The basket with its deal applied, the delivery details, and the order tracked from confirmed to delivered.

https://github.com/user-attachments/assets/0454232c-5079-4bac-9984-0ecbb072ed58

<br>

## Features

- **Menu** with category, search, and vegan / gluten-free filtering.
- **Visual pizza builder**: add and remove toppings, choose which half or
  quarter each goes on, switch to a gluten-free crust, and watch the price and
  a live pizza preview update as you go.
- **Cart and checkout** with pricing recomputed on the server, never trusted
  from the client. A pizza can be reopened from the cart to change it.
- **Deals engine**: offers carry a condition (a daypart, a minimum basket, or a
  quantity bundle) and the best applicable one is applied per line. **Coupon
  codes** stack on top, applied to what the deals leave behind.
- **Authentication**: email/password accounts, phone-OTP guest checkout, and
  Sign in with Google and Apple (OpenID Connect).
- **Live delivery tracking** with a derived stage machine and a moving map.
- **Multi-currency** (USD, ILS, EUR, GBP) using live exchange rates.
- **Internationalised**: English and Hebrew, with full right-to-left layout.
  Switching language re-lays the page out and re-fetches the server-translated
  menu copy in place; nothing needs a reload. See [Two languages, one
  layout](#two-languages-one-layout).
- **Responsive**: a bottom tab bar on phones, and a scroll-driven 3D hero that
  falls back to a still image where WebGL or motion is unavailable.
- **Payments** via Stripe test mode, with a built-in mock provider so the full
  flow runs with no keys.

## Tech stack

| Layer     | Technologies |
|-----------|--------------|
| Backend   | Python 3.12+, FastAPI (async), SQLAlchemy 2.0 (async), Pydantic v2, Alembic |
| Database  | PostgreSQL (SQLite for zero-config local dev) |
| Auth      | JWT access tokens, Argon2 hashing, phone OTP, Google/Apple OpenID Connect |
| Payments  | Stripe (test mode), with a mock provider fallback |
| Frontend  | React 19, TypeScript, Tailwind CSS v4, Vite, i18next, three.js |
| Tooling   | Docker Compose, pytest, Ruff, oxlint |

## Two languages, one layout

The storefront is one codebase, not an English one with a Hebrew skin. In
Hebrew the page genuinely runs the other way - the header, the cards, the
delivery tracker, the arrows on the carousel - and none of it is a second set
of components. One rule is what makes that cheap.

**Layout is written in logical properties, and JavaScript never asks which side
is which.** `ps-4`, `me-2`, `start-0`, `text-start` and `border-s` all resolve
against the `dir` attribute that `applyDocumentLanguage` stamps on `<html>`, so
a component written that way mirrors for Hebrew with no code path of its own.
A physical `pl-4` or `left-0` is a bug, except inside a subtree deliberately
pinned with `dir="ltr"` - the header and the mobile tab bar, so the cart never
changes corners on a reader who switches language.

Three things CSS cannot do on its own, each with one place that handles it:

| Case | Handled by |
|------|------------|
| A position computed in JS, e.g. the delivery rider's place along the tracker | `alongTrack()` in [`lib/i18n.ts`](frontend/src/lib/i18n.ts) |
| A glyph that points somewhere - chevron, arrow, the scooter | `MIRROR_IN_RTL`, baked into [`components/Icons.tsx`](frontend/src/components/Icons.tsx) so call sites get it free |
| A gradient, which takes a physical angle | `bg-gradient-to-r rtl:bg-gradient-to-l` |

Numbers and money are left to `Intl` rather than formatted by hand, because it
already knows that a minus sign belongs in front of the digits in a
right-to-left paragraph and emits the directional marks that keep it there. An
order code or a `12×` quantity is wrapped in `<bdi>` for the same reason: `#`
and `×` are bidi-neutral, and without the isolate the browser reorders them to
the wrong end of the run.

Language is a **fetch input**, not just a render input. Menu copy, deal titles
and an order's line names are translated by the backend, so every request
carries `Accept-Language` and every query is keyed on the active language via
`useApiData` in [`lib/useFetch.ts`](frontend/src/lib/useFetch.ts). That is what
makes a switch take effect immediately instead of leaving half the screen in
the previous language until the page is reloaded.

## Getting started

### Prerequisites

- Python 3.12+
- Node.js 20.19+ or 22.12+
- Docker (optional, only for the PostgreSQL setup)

### Windows: `setup.bat`, then `launch.bat`

**Run `setup.bat` once after cloning.** It prepares everything the project
needs to run and nothing about it is specific to one machine, so it works
wherever the repository was cloned to:

- checks that Python and Node.js are installed and new enough, and says what
  to install if they are not,
- creates the Python virtualenv in `backend/.venv`,
- installs the backend and frontend dependencies,
- creates the database and fills it with the starter menu.

It needs an internet connection the first time and takes a few minutes, mostly
spent downloading packages. If a step fails it stops there and explains why
rather than leaving a half-built project behind.

Then start the app:

```
launch.bat
```

That opens the backend and the storefront in their own windows, waits for the
dev server to start listening, and then opens http://localhost:5188 in your
browser.
The interactive API docs are at http://localhost:8000/docs.

To stop them:

```
stop.bat
```

It closes the windows `launch.bat` opened, stops any backend or storefront
still running from this folder, and frees ports 8000 and 5188.

`setup.bat` is safe to run again, and it is worth running after pulling changes
that add a dependency or a database migration. It keeps the virtualenv it
already made, updates the dependencies, applies any new migrations, and leaves
a database that already has a menu untouched.

In summary:

| Script | What it is for |
|--------|----------------|
| `setup.bat` | Prepare a freshly cloned copy. Run once, then again after a pull that adds dependencies or migrations. |
| `launch.bat` | Start the backend and the storefront for local work. |
| `launch-mobile.bat` | The same, but also reachable from your phone: it exposes the storefront to your local network and the frontend window prints the address to open. Your phone has to be on the same Wi-Fi. |
| `stop.bat` | Stop both servers and free their ports. |
| `purge-data.bat` | Delete every customer account and order, keeping the menu. Asks for confirmation; cannot be undone. |

### macOS / Linux

The `.bat` files are Windows-only; the equivalent steps are:

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
alembic upgrade head          # create the database schema
python -m app.seed            # fill in the starter menu
uvicorn app.main:app --reload
```

Frontend, in a second terminal:

```bash
cd frontend
npm install
npm run dev
```

### Run it (PostgreSQL via Docker)

```bash
docker compose up --build
```

The API comes up on http://localhost:8000, backed by PostgreSQL, with
migrations applied automatically on startup.

## Testing

```bash
cd backend
python -m pytest -q
python -m ruff check .
```

```bash
cd frontend
npx tsc -b
npx oxlint src
```

## Configuration

Settings are read from environment variables, or from `backend/.env` if you
create one; see [`.env.example`](.env.example) for the full list. Everything
has a working default, so no configuration is needed to run locally.

- **Payments** — leave `STRIPE_SECRET_KEY` blank to use the mock provider. Set
  Stripe test keys to exercise real card confirmation.
- **Social sign-in** — leave `GOOGLE_CLIENT_ID` / `APPLE_CLIENT_ID` blank to use
  a clearly-labelled demo provider (which refuses to run when
  `ENVIRONMENT=prod`). Set the public client IDs to enable real sign-in.
- **Database** — defaults to a local SQLite file; set `DATABASE_URL` to point at
  PostgreSQL.

## Project structure

```
Pizzeria-Slice-Overflow/
├── backend/              # FastAPI application
│   └── app/
│       ├── core/         # config, database, security, i18n
│       ├── models/       # SQLAlchemy ORM models
│       ├── schemas/      # Pydantic request/response models
│       ├── api/routes/   # route handlers
│       └── services/     # business logic: pricing, deals, coupons, tracking, fx, auth
├── frontend/             # React + TypeScript storefront
│   └── src/
│       ├── pages/        # one component per route
│       ├── components/   # shared UI
│       ├── lib/          # cart, money, i18n, API client
│       └── locales/      # English and Hebrew catalogues
├── tools/                # asset pipeline (3D model, textures, images) + demo recorder
├── setup.bat             # one-time setup for a fresh clone
├── launch.bat            # start the backend and the storefront
├── launch-mobile.bat     # the same, reachable from your phone
├── stop.bat              # stop both servers
├── purge-data.bat        # delete all customer data
├── docker-compose.yml    # PostgreSQL + backend
└── README.md
```

## Maintenance

**Reset customer data.** `purge-data.bat` (Windows) or `python -m app.purge`
deletes every user account, all of their orders, and all one-time login codes,
while leaving the menu intact. It cannot be undone; the `.bat` asks for
confirmation first.

**Demo affordances.** Because this is a demo, two normally-automatic things are
put in the visitor's hands, both disabled by setting
`DEMO_ACTIONS_ENABLED=false`:

- *Refresh the deals* reschedules the existing offers around the present moment,
  so a demo left running for a week does not show an empty offers page.
- *Skip the wait* fast-forwards your own order instead of watching a 30-minute
  delivery timer.


## Notes

This is a portfolio project, not a real restaurant. Payments run in test mode,
delivery is simulated, and no real orders are fulfilled. Some source assets
(the 3D model, its textures, and photography) are third-party and are not
committed to the repository; only the derived web versions are, and the tools
that produce them live in [`tools/`](tools/).

## License

Source available, all rights reserved. See [LICENSE](LICENSE). Third-party assets are credited in [CREDITS.md](CREDITS.md).
