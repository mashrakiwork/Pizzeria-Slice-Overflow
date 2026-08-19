"""Application configuration, loaded from environment variables / .env.

Uses pydantic-settings so every setting is validated and typed. The app runs
with zero setup out of the box (SQLite dev database) and switches to
PostgreSQL simply by setting DATABASE_URL, see .env.example.
"""

from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # --- General ---
    app_name: str = "Pizzeria API"
    environment: Literal["dev", "test", "prod"] = "dev"
    debug: bool = True

    # --- Database ---
    # Default is a zero-config async SQLite file so the project runs instantly.
    # In Docker / production this is overridden with a PostgreSQL URL, e.g.
    #   postgresql+psycopg://pizzeria:pizzeria@db:5432/pizzeria
    database_url: str = "sqlite+aiosqlite:///./dev.db"

    # --- Auth / security ---
    # NOTE: override in production via the JWT_SECRET env var (use 32+ bytes).
    jwt_secret: str = "dev-secret-change-me-in-production-not-secure-32b"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24  # 24h

    # --- CORS (frontend origin) ---
    cors_origins: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5188",
        "http://127.0.0.1:5188",
    ]

    # --- Payments (Stripe test mode) ---
    # Leave blank to run with a mock payment provider (dev). Set TEST keys to
    # enable real Stripe: https://dashboard.stripe.com/test/apikeys
    stripe_secret_key: str = ""
    stripe_publishable_key: str = ""
    currency: str = "usd"
    delivery_fee: float = 2.50
    # Surcharge for a gluten-free crust, added per pizza that opts into it.
    gluten_free_surcharge: float = 2.50

    # --- Social sign-in (OpenID Connect) ---
    # Leave blank to run a clearly-labelled demo provider instead of real
    # Google/Apple sign-in, so the flow works with zero setup in dev. The demo
    # path refuses to run when ENVIRONMENT=prod, see services/oauth.py.
    google_client_id: str = ""
    apple_client_id: str = ""

    # --- Demo affordances ---
    # This is a portfolio demo, so visitors can reroll the deal schedule and
    # fast-forward their own delivery instead of waiting half an hour. Set
    # DEMO_ACTIONS_ENABLED=false to serve it as a straight storefront.
    demo_actions_enabled: bool = True


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
