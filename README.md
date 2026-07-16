# 🍕 Pizzeria — Full-Stack Ordering Platform

A production-style pizza ordering application built to demonstrate modern backend
engineering: an **async FastAPI** API backed by **PostgreSQL**, with JWT + phone-OTP
authentication, an auto-expiring deals engine, a saved cart, a checkout flow, and a
clean React/TypeScript storefront.

> Built as a portfolio project with a focus on backend depth: clean architecture,
> typed end to end, tested, containerized, and CI-verified.

## Tech stack

| Layer     | Technologies |
|-----------|--------------|
| Backend   | Python 3.12+, FastAPI (async), SQLAlchemy 2.0 (async), Pydantic v2, Alembic |
| Database  | PostgreSQL 17 (SQLite for zero-config local dev) |
| Auth      | JWT access tokens, Argon2 password hashing, phone-number OTP guest flow |
| Frontend  | React, TypeScript, Tailwind CSS, Vite |
| Tooling   | Docker & Docker Compose, GitHub Actions CI, pytest, Ruff |

## Quick start

### Option A — zero setup (SQLite, no Docker)

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate   |   macOS/Linux: source .venv/bin/activate
pip install -e ".[dev]"
uvicorn app.main:app --reload
```

Open http://localhost:8000/docs for the interactive API documentation.

### Option B — production-like (PostgreSQL via Docker)

```bash
docker compose up --build
```

The API comes up on http://localhost:8000 backed by PostgreSQL, with migrations
applied automatically on startup.

## Project structure

```
Pizzeria-Slice-Overflow/
├── backend/            # FastAPI application
│   └── app/
│       ├── core/       # config, database, security
│       ├── models/     # SQLAlchemy ORM models
│       ├── schemas/    # Pydantic request/response models
│       ├── api/        # route handlers
│       └── services/   # business logic (pricing, deals, auth)
├── frontend/           # React + TypeScript storefront
├── docker-compose.yml  # PostgreSQL + backend
└── README.md
```

## Status

🚧 In active development — see the commit history for progress. Roadmap:

- [x] Project scaffold, config, async DB layer, health check, Docker/CI setup
- [ ] Domain models + migrations (menu, toppings, deals, users, cart, orders)
- [ ] Menu API with category filtering
- [ ] Auto-expiring deals engine
- [ ] Auth: JWT accounts + phone-OTP guest checkout
- [ ] Cart + checkout (Stripe test mode)
- [ ] React storefront: home, menu, visual pizza builder, cart, about, support
- [ ] Live deployment
