# 🍕 SliceOverflow. Full-Stack Pizza Ordering Platform

A production-style pizza ordering application built to demonstrate modern backend
engineering: an **async FastAPI** API backed by **PostgreSQL**, with JWT + phone-OTP
authentication, a conditional deals engine, live delivery tracking, a visual pizza
builder, and a React/TypeScript storefront.

> Built as a portfolio project with a focus on backend depth: clean architecture,
> typed end to end, tested, containerized, and CI-verified.

## Tech stack

| Layer     | Technologies |
|-----------|--------------|
| Backend   | Python 3.12+, FastAPI (async), SQLAlchemy 2.0 (async), Pydantic v2, Alembic |
| Database  | PostgreSQL 17 (SQLite for zero-config local dev) |
| Auth      | JWT access tokens, Argon2 password hashing, phone-number OTP guest flow |
| Frontend  | React 19, TypeScript, Tailwind CSS v4, Vite |
| Tooling   | Docker & Docker Compose, GitHub Actions CI, pytest, Ruff, oxlint |

## What's interesting in here

**Time is derived, never scheduled.** Neither the deals engine nor delivery
tracking runs a background job. A deal's `is_active` and an order's current stage
are both pure functions of stored values and the current clock, evaluated at read
time. There is no worker to fall behind, no row that can go stale, and every test
moves `now` instead of sleeping.

**Deals have conditions, because a discount that always applies is just a lower
price.** Every offer asks for something in return, a minimum basket, or a
daypart window, and the checkout applies them in two passes: price every line
first, then judge the minimum-spend offers against the finished subtotal. The cart
mirrors the same rule client-side and tells you how much more would unlock the
next one.

**Prices are recomputed server-side, always.** The cart is treated as a request,
never as a source of truth for money. The same pass re-validates dietary rules, so
a tampered payload can't put bacon on a vegan pizza.

**Delivery is simulated, but honestly.** Each order draws its prep and ride times
once, when payment settles. Roughly one in five overshoots the 30-minute promise.
`is_late` is then a fact about those numbers rather than a second coin flip. The
storefront ticks the tracker locally off the timestamps it was already sent, so a
live delivery costs zero polling.

**The 3D hero is real, and it degrades rather than disappearing.** The home page
renders an actual 11k-triangle pizza model with its own albedo, normal and
roughness maps, lowering itself into a branded box as you scroll, on a phone as
well as a desktop, laid out for the screen it is on. three.js and the assets
live behind a dynamic import, so the main bundle is unchanged at ~99 kB gzipped. Phones take half-resolution textures. The still and the scene cross-fade only
once every asset is loaded *and* a first frame is drawn, so nothing is ever seen
popping into place. The quality tier is picked from device hints and then
corrected by a frame-time probe, dropping to a 46 kB still under
`prefers-reduced-motion`, when WebGL is unavailable, or when the device measures
too slow. Scroll drives one number. The render loop eases towards it, so a wheel
notch, a large jump on a short track, reads as continuous motion. See
[`tools/`](tools/) for the asset pipeline.

**Dark pages band, so this one has no gradients.** Every large soft ramp here
ran between two near-black colours, which 8-bit output cannot resolve, it
quantises into stripes however gentle the ramp is. Rather than chase it, the
alternating section tints and background washes were removed outright and
replaced with a seamless tile of hand-drawn pizza doodles whose *alpha* is
masked toward the middle of the viewport. Fading a texture's opacity has no
large flat field of nearly-equal values to quantise, so there is nothing left to
band. A couple of percent of grain over the top finishes it. The drawings are
black ink on white; `tools/make_pattern.py` turns their luminance into alpha so
they become light strokes on nothing, which is what a dark page needs.

## Quick start

### Option A, zero setup (SQLite, no Docker)

```bash
cd backend && python -m venv .venv && .venv/Scripts/activate && pip install -e ".[dev]" && python -m app.seed && uvicorn app.main:app --reload
```

Then, in a second terminal:

```bash
cd frontend && npm install && npm run dev
```

The storefront comes up on http://localhost:5188 and the interactive API docs on
http://localhost:8000/docs. On Windows, `launch.bat` starts both at once.

### Option B, production-like (PostgreSQL via Docker)

```bash
docker compose up --build
```

The API comes up on http://localhost:8000 backed by PostgreSQL, with migrations
applied automatically on startup.

### Tests and linting

```bash
cd backend && python -m pytest -q && python -m ruff check .
```

## Project structure

```
Pizzeria-Slice-Overflow/
├── backend/            # FastAPI application
│   └── app/
│       ├── core/       # config, database, security
│       ├── models/     # SQLAlchemy ORM models
│       ├── schemas/    # Pydantic request/response models
│       ├── api/        # route handlers
│       └── services/   # business logic (pricing, deals, tracking, auth)
├── frontend/           # React + TypeScript storefront
├── tools/              # asset pipeline (OBJ -> GLB, textures, background tile)
├── docker-compose.yml  # PostgreSQL + backend
└── README.md
```

## Demo affordances

This is a demo, so two things are deliberately in the visitor's hands. Both are
switched off by setting `DEMO_ACTIONS_ENABLED=false`.

- **Refresh the deals** (`POST /api/deals/refresh`) reschedules the existing
  offers around the present moment. Offers expiring on their own is the point of
  the engine, and the reason a demo left running for a week shows an empty page.
  It never creates, edits or deletes an offer, and still leaves one upcoming and
  one just expired.
- **Skip the wait** (`POST /api/orders/{number}/rush`) fast-forwards your own
  order, by rewinding its start so it has genuinely been travelling long enough
  to reach the next stage. Nobody reviews a portfolio project by watching a
  30-minute timer.

## Features

- [x] Project scaffold, config, async DB layer, health check, Docker/CI setup
- [x] Domain models + migrations (menu, toppings, deals, users, orders)
- [x] Menu API with category, search and dietary filtering
- [x] Deals engine: validity windows, dayparts, minimum-spend conditions
- [x] Auth: JWT accounts + phone-OTP guest checkout
- [x] Cart + checkout with authoritative server-side pricing (Stripe test mode)
- [x] Live delivery tracking with a derived stage machine
- [x] React storefront: home, menu, visual pizza builder, cart, orders, about, support
- [x] Responsive design, a bottom tab bar on mobile, inline navigation on desktop
- [ ] Live deployment
