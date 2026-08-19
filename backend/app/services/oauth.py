"""Sign in with Google and Apple.

Both providers use OpenID Connect, so the server's job is the same either way:
take the ID token the browser got from the provider, prove it is genuine, and
read the user out of it. That proof is the entire security boundary. An ID
token is a JWT anyone can mint locally, so a backend that decodes it without
verifying the signature will happily sign in whoever asks, as whoever they
claim to be.

Verification therefore checks four things, and all four matter:

* **Signature**, against the provider's published JWKS. This is what makes the
  token unforgeable.
* **Issuer**, so a token from some other identity provider cannot be replayed.
* **Audience**, so a token minted for a *different* application cannot be
  replayed here. This is the check people most often skip.
* **Expiry**, handled by PyJWT.

With no client ID configured the module runs a clearly-labelled demo provider
instead, mirroring how payments fall back to a mock (see services/payments.py).
The demo path never verifies anything, so it refuses to run outside dev.
"""

import logging
from dataclasses import dataclass
from typing import Literal

import jwt
from jwt import PyJWKClient
from jwt.exceptions import PyJWKClientError

from app.core.config import settings

logger = logging.getLogger(__name__)

Provider = Literal["google", "apple"]
PROVIDERS: tuple[Provider, ...] = ("google", "apple")

_ISSUERS: dict[Provider, tuple[str, ...]] = {
    "google": ("https://accounts.google.com", "accounts.google.com"),
    "apple": ("https://appleid.apple.com",),
}

_JWKS_URLS: dict[Provider, str] = {
    "google": "https://www.googleapis.com/oauth2/v3/certs",
    "apple": "https://appleid.apple.com/auth/keys",
}

# PyJWKClient caches keys and refreshes on an unknown kid, so providers can
# rotate signing keys without this process needing a restart. One client per
# provider, created lazily.
_jwk_clients: dict[Provider, PyJWKClient] = {}


class OAuthError(ValueError):
    """The credential was missing, malformed, or failed verification."""


@dataclass(frozen=True)
class OAuthIdentity:
    """Who the provider says this is."""

    provider: Provider
    #: The provider's stable user id (the `sub` claim). Unique per provider,
    #: and the thing accounts are keyed on: an email address can change hands.
    subject: str
    email: str | None
    full_name: str
    #: True when this came from the demo provider rather than a real one.
    demo: bool


def client_id(provider: Provider) -> str:
    return {
        "google": settings.google_client_id,
        "apple": settings.apple_client_id,
    }[provider]


def is_configured(provider: Provider) -> bool:
    return bool(client_id(provider))


def _jwk_client(provider: Provider) -> PyJWKClient:
    if provider not in _jwk_clients:
        _jwk_clients[provider] = PyJWKClient(_JWKS_URLS[provider], cache_keys=True)
    return _jwk_clients[provider]


def _verify_real(provider: Provider, credential: str) -> OAuthIdentity:
    """Verify a genuine ID token. Raises OAuthError on anything suspicious."""
    try:
        signing_key = _jwk_client(provider).get_signing_key_from_jwt(credential)
        claims = jwt.decode(
            credential,
            signing_key.key,
            algorithms=["RS256", "ES256"],
            # Both of these are verified by PyJWT rather than by hand, because
            # a hand-rolled `claims["aud"] == ...` after an unverified decode is
            # the classic way this goes wrong.
            audience=client_id(provider),
            issuer=list(_ISSUERS[provider]),
        )
    except (jwt.PyJWTError, PyJWKClientError, OSError) as exc:
        # OSError covers the JWKS fetch failing. A provider outage must read as
        # "could not verify", never as "verified".
        raise OAuthError(f"Could not verify the {provider} credential") from exc

    subject = claims.get("sub")
    if not subject:
        raise OAuthError("Credential carried no subject")

    # Apple only sends the name on the very first authorisation, and never in
    # the token, so falling back to the local part of the email is not sloppy
    # here, it is the only thing available on subsequent sign-ins.
    email = claims.get("email")
    name = claims.get("name") or (email.split("@")[0] if email else "")

    return OAuthIdentity(
        provider=provider, subject=str(subject), email=email, full_name=name, demo=False
    )


def _verify_demo(provider: Provider, credential: str) -> OAuthIdentity:
    """Stand-in identity for a deployment with no provider credentials.

    Deliberately refuses to run outside dev. Without that guard this would be
    an unauthenticated "become any user" endpoint the moment someone deployed
    the demo with the environment variables unset.
    """
    if settings.environment == "prod":
        raise OAuthError(f"{provider} sign-in is not configured on this deployment")

    handle = (credential or "").strip().lower() or "demo"
    # Derive a stable, obviously-fake identity from whatever the client sent,
    # so repeated demo sign-ins land on the same account rather than piling up
    # new ones.
    subject = f"demo-{provider}-{handle}"
    return OAuthIdentity(
        provider=provider,
        subject=subject,
        email=f"{handle}@{provider}.demo.invalid",
        full_name=f"{handle.capitalize()} ({provider.capitalize()} demo)",
        demo=True,
    )


def verify(provider: str, credential: str) -> OAuthIdentity:
    """Resolve a provider credential to an identity, real or demo."""
    if provider not in PROVIDERS:
        raise OAuthError(f"Unknown sign-in provider: {provider}")
    provider_name: Provider = provider  # type: ignore[assignment]

    if not is_configured(provider_name):
        logger.info("%s sign-in running in demo mode (no client id configured)", provider)
        return _verify_demo(provider_name, credential)

    if not credential:
        raise OAuthError("Missing credential")
    return _verify_real(provider_name, credential)


def available() -> dict[str, dict[str, object]]:
    """What the browser needs to start a real sign-in, per provider.

    The client id is deliberately included. An OAuth client id is public by
    construction: it ships inside every web client that uses it, and Google's
    and Apple's own SDKs take it as a plain constructor argument. The secret in
    this flow is the provider's *signing key*, which stays with the provider.

    Serving it from here rather than baking a second copy into the frontend's
    own environment removes a whole class of bug. The backend has to know the
    id anyway, because verification checks the token's `aud` against it, and a
    frontend configured with a different id would mint tokens this server then
    rejects as forged. One value, one place.
    """
    return {
        provider: {"configured": is_configured(provider), "client_id": client_id(provider)}
        for provider in PROVIDERS
    }
