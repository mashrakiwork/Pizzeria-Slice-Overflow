"""Tests for checkout, server-side pricing, and order retrieval."""

import pytest_asyncio


async def _auth_header(client, email="buyer@example.com"):
    r = await client.post(
        "/api/auth/register", json={"email": email, "password": "supersecret"}
    )
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


async def _topping_id(client, name):
    toppings = (await client.get("/api/menu/toppings")).json()
    return next(t["id"] for t in toppings if t["name"] == name)


@pytest_asyncio.fixture
async def mushroom_id(client):
    return await _topping_id(client, "Mushrooms")


DELIVERY = {"name": "Alex", "phone": "+972500000000", "address": "12 Basil Street"}


async def test_default_toppings_are_free_extras_are_charged(client):
    headers = await _auth_header(client)
    mushroom = await _topping_id(client, "Mushrooms")  # pepperoni's default -> free
    onions = await _topping_id(client, "Onions")  # extra -> charged 0.80
    body = {
        "items": [
            {"slug": "pepperoni", "topping_ids": [mushroom, onions], "quantity": 2},
            {"slug": "coca-cola", "quantity": 1},
        ],
        "delivery": DELIVERY,
    }
    r = await client.post("/api/orders", json=body, headers=headers)
    assert r.status_code == 201
    order = r.json()["order"]

    # pepperoni 11.90 + mushroom(included 0) + onions 0.80 = 12.70 x2 = 25.40;
    # cola 2.50; subtotal 27.90; +2.50 delivery = 30.40
    assert order["subtotal"] == 27.90
    assert order["total"] == 30.40
    item = order["items"][0]
    assert {"name": "Mushrooms", "price": 0.0, "included": True} in item["toppings"]
    assert {"name": "Onions", "price": 0.8, "included": False} in item["toppings"]
    assert r.json()["mock"] is True  # no Stripe key configured in tests


async def test_confirm_marks_order_paid(client):
    headers = await _auth_header(client)
    body = {"items": [{"slug": "margherita", "quantity": 1}], "delivery": DELIVERY}
    order_id = (await client.post("/api/orders", json=body, headers=headers)).json()["order"]["id"]

    confirm = await client.post(f"/api/orders/{order_id}/confirm", headers=headers)
    assert confirm.status_code == 200
    assert confirm.json()["payment_status"] == "paid"
    assert confirm.json()["status"] == "confirmed"


async def test_checkout_requires_auth(client):
    body = {"items": [{"slug": "margherita", "quantity": 1}], "delivery": DELIVERY}
    r = await client.post("/api/orders", json=body)
    assert r.status_code in (401, 403)


async def test_toppings_rejected_on_non_customizable(client, mushroom_id):
    headers = await _auth_header(client)
    body = {
        "items": [{"slug": "coca-cola", "topping_ids": [mushroom_id], "quantity": 1}],
        "delivery": DELIVERY,
    }
    r = await client.post("/api/orders", json=body, headers=headers)
    assert r.status_code == 422


async def test_unknown_product_rejected(client):
    headers = await _auth_header(client)
    body = {"items": [{"slug": "does-not-exist", "quantity": 1}], "delivery": DELIVERY}
    r = await client.post("/api/orders", json=body, headers=headers)
    assert r.status_code == 422


async def test_orders_are_scoped_to_user(client):
    alice = await _auth_header(client, "alice@example.com")
    bob = await _auth_header(client, "bob@example.com")
    body = {"items": [{"slug": "margherita", "quantity": 1}], "delivery": DELIVERY}
    order_id = (await client.post("/api/orders", json=body, headers=alice)).json()["order"]["id"]

    # Alice sees her order; Bob cannot.
    assert (await client.get("/api/orders", headers=alice)).json()[0]["id"] == order_id
    assert (await client.get("/api/orders", headers=bob)).json() == []
    assert (await client.get(f"/api/orders/{order_id}", headers=bob)).status_code == 404
