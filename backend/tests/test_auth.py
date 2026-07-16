"""Tests for authentication: email/password accounts and phone-OTP guests."""


async def test_register_login_and_me(client):
    # Register
    r = await client.post(
        "/api/auth/register",
        json={"email": "alex@example.com", "password": "supersecret", "full_name": "Alex"},
    )
    assert r.status_code == 201
    token = r.json()["access_token"]

    # /me with the returned token
    me = await client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "alex@example.com"
    assert me.json()["is_guest"] is False

    # Login with the same credentials
    login = await client.post(
        "/api/auth/login",
        json={"email": "alex@example.com", "password": "supersecret"},
    )
    assert login.status_code == 200
    assert login.json()["access_token"]


async def test_duplicate_email_rejected(client):
    payload = {"email": "dupe@example.com", "password": "supersecret"}
    assert (await client.post("/api/auth/register", json=payload)).status_code == 201
    assert (await client.post("/api/auth/register", json=payload)).status_code == 409


async def test_login_wrong_password(client):
    await client.post(
        "/api/auth/register", json={"email": "a@example.com", "password": "rightpass1"}
    )
    bad = await client.post(
        "/api/auth/login", json={"email": "a@example.com", "password": "wrongpass1"}
    )
    assert bad.status_code == 401


async def test_me_requires_valid_token(client):
    assert (await client.get("/api/auth/me")).status_code in (401, 403)
    bad = await client.get("/api/auth/me", headers={"Authorization": "Bearer not-a-token"})
    assert bad.status_code == 401


async def test_phone_otp_guest_flow(client):
    # Request an OTP — dev mode returns the code for testing.
    req = await client.post("/api/auth/guest/request-otp", json={"phone": "+972500000000"})
    assert req.status_code == 200
    code = req.json()["dev_code"]

    # Verify it -> issues a token for a newly created guest user.
    verify = await client.post(
        "/api/auth/guest/verify-otp", json={"phone": "+972500000000", "code": code}
    )
    assert verify.status_code == 200
    token = verify.json()["access_token"]

    me = await client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.json()["is_guest"] is True
    assert me.json()["phone"] == "+972500000000"

    # The same code cannot be reused.
    reuse = await client.post(
        "/api/auth/guest/verify-otp", json={"phone": "+972500000000", "code": code}
    )
    assert reuse.status_code == 400


async def test_otp_wrong_code_rejected(client):
    await client.post("/api/auth/guest/request-otp", json={"phone": "+972511111111"})
    bad = await client.post(
        "/api/auth/guest/verify-otp", json={"phone": "+972511111111", "code": "000000"}
    )
    assert bad.status_code == 400
