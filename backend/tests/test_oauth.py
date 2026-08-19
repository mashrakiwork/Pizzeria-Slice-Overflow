"""Google and Apple sign-in.

The interesting cases are the security ones. An ID token is a JWT anyone can
mint, so the tests that matter are the ones proving an unverified token cannot
sign anyone in, and that the demo path cannot be reached in production.
"""

import jwt
import pytest

from app.core.config import settings
from app.services import oauth

# --- the demo provider -----------------------------------------------------


def test_demo_identities_are_stable_for_the_same_handle():
    """Signing in twice must land on one account, not two."""
    first = oauth.verify("google", "alex")
    second = oauth.verify("google", "alex")
    assert first.subject == second.subject
    assert first.demo is True


def test_demo_identities_differ_per_provider():
    """The same handle on Google and Apple is two different people."""
    assert oauth.verify("google", "sam").subject != oauth.verify("apple", "sam").subject


def test_demo_emails_use_an_unroutable_domain():
    """`.invalid` is reserved by RFC 2606, so a demo address can never collide
    with, or accidentally send mail to, a real one."""
    assert oauth.verify("google", "sam").email.endswith(".demo.invalid")


def test_an_unknown_provider_is_refused():
    with pytest.raises(oauth.OAuthError):
        oauth.verify("facebook", "whatever")


def test_the_demo_provider_refuses_to_run_in_production(monkeypatch):
    """The guard that stops this being an unauthenticated 'become anyone'.

    An operator who deploys without setting the client ids gets an error, not
    a sign-in endpoint that accepts any string as proof of identity.
    """
    monkeypatch.setattr(settings, "environment", "prod")
    with pytest.raises(oauth.OAuthError):
        oauth.verify("google", "attacker")


# --- real verification -----------------------------------------------------


def test_a_self_signed_token_is_rejected_when_a_client_id_is_configured(monkeypatch):
    """The whole point: a token this server did not get from Google is worthless.

    Forging one is trivial, so the test forges one. It carries the right issuer
    and audience and a plausible subject, and it must still be refused, because
    it is not signed by a key in Google's JWKS.
    """
    monkeypatch.setattr(settings, "google_client_id", "test-client-id.apps.googleusercontent.com")
    forged = jwt.encode(
        {
            "iss": "https://accounts.google.com",
            "aud": "test-client-id.apps.googleusercontent.com",
            "sub": "1234567890",
            "email": "victim@example.com",
            "exp": 9999999999,
        },
        "not-googles-signing-key-padded-to-32-bytes",
        algorithm="HS256",
    )

    with pytest.raises(oauth.OAuthError):
        oauth.verify("google", forged)


def test_a_configured_provider_rejects_an_empty_credential(monkeypatch):
    monkeypatch.setattr(settings, "apple_client_id", "com.example.app")
    with pytest.raises(oauth.OAuthError):
        oauth.verify("apple", "")


def test_available_reports_which_providers_are_wired(monkeypatch):
    """The browser needs the client id to start a real sign-in, so it is served.

    That is safe: an OAuth client id is public by construction. Sourcing it
    from the backend also guarantees it matches the id verification checks the
    token's audience against.
    """
    monkeypatch.setattr(settings, "google_client_id", "abc.apps.googleusercontent.com")
    monkeypatch.setattr(settings, "apple_client_id", "")

    assert oauth.available() == {
        "google": {"configured": True, "client_id": "abc.apps.googleusercontent.com"},
        "apple": {"configured": False, "client_id": ""},
    }


# --- through the API -------------------------------------------------------


async def test_sign_in_creates_an_account_and_returns_a_token(client):
    r = await client.post("/api/auth/oauth", json={"provider": "google", "credential": "dana"})
    assert r.status_code == 200
    token = r.json()["access_token"]

    me = await client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["oauth_provider"] == "google"
    assert me.json()["is_guest"] is False


async def test_signing_in_twice_reuses_the_same_account(client):
    first = await client.post("/api/auth/oauth", json={"provider": "google", "credential": "dana"})
    second = await client.post("/api/auth/oauth", json={"provider": "google", "credential": "dana"})

    async def user_id(response):
        headers = {"Authorization": f"Bearer {response.json()['access_token']}"}
        return (await client.get("/api/auth/me", headers=headers)).json()["id"]

    assert await user_id(first) == await user_id(second)


async def test_social_sign_in_links_to_an_existing_email_account(client, monkeypatch):
    """Registering by email then signing in with Google must not fork the account.

    Safe because the provider has already verified ownership of the address,
    which is the only reason linking on email is acceptable at all.

    The identity is stubbed rather than taken from the demo provider, because
    demo addresses live on a reserved `.invalid` domain that the registration
    endpoint (correctly) will not accept.
    """
    email = "dana@example-mail.com"
    registered = await client.post(
        "/api/auth/register", json={"email": email, "password": "supersecret"}
    )

    async def me(response):
        headers = {"Authorization": f"Bearer {response.json()['access_token']}"}
        return (await client.get("/api/auth/me", headers=headers)).json()

    registered_id = (await me(registered))["id"]

    monkeypatch.setattr(
        oauth,
        "verify",
        lambda provider, credential: oauth.OAuthIdentity(
            provider="google", subject="google-sub-1", email=email, full_name="Dana", demo=False
        ),
    )
    social = await client.post(
        "/api/auth/oauth", json={"provider": "google", "credential": "irrelevant"}
    )
    social_me = await me(social)

    assert social_me["id"] == registered_id
    assert social_me["oauth_provider"] == "google"


async def test_an_unknown_provider_is_rejected_by_the_api(client):
    r = await client.post("/api/auth/oauth", json={"provider": "myspace", "credential": "x"})
    assert r.status_code == 422  # schema rejects it before the service sees it


async def test_providers_endpoint_reports_demo_mode(client):
    r = await client.get("/api/auth/providers")
    assert r.status_code == 200
    providers = r.json()["providers"]
    assert providers["google"]["configured"] is False
    assert providers["apple"]["configured"] is False
    # Nothing to hand the SDKs, which is what makes the client fall back.
    assert providers["google"]["client_id"] == ""
