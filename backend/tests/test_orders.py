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


DELIVERY = {"name": "Test Customer", "phone": "+10000000000", "address": "12 Basil Street"}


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

    # pepperoni 11.90 + mushroom(included 0) + onions 0.80 = 12.70 x2 = 25.40,
    # cola 2.50, so the subtotal is 27.90.
    assert order["subtotal"] == 27.90
    # Two pizzas also unlock the Pizza Pair bundle, which takes 10% off the
    # pizza line only. The cola is not a pizza, so it is untouched.
    assert order["discount"] == 2.54
    assert order["total"] == 27.90 - 2.54 + 2.50
    item = order["items"][0]
    assert {"name": "Mushrooms", "price": 0.0, "included": True} in item["toppings"]
    assert {"name": "Onions", "price": 0.8, "included": False} in item["toppings"]
    assert r.json()["mock"] is True  # no Stripe key configured in tests


async def test_active_deal_is_applied_at_checkout(client):
    headers = await _auth_header(client)
    # Margherita ($9.90) has an active 20%-off deal in the test fixtures.
    body = {"items": [{"slug": "margherita", "quantity": 2}], "delivery": DELIVERY}
    r = await client.post("/api/orders", json=body, headers=headers)
    assert r.status_code == 201
    order = r.json()["order"]

    # 9.90 x2 = 19.80 subtotal; 20% off = 3.96 discount; +2.50 delivery = 18.34.
    assert order["subtotal"] == 19.80
    assert order["discount"] == 3.96
    assert order["total"] == 18.34
    item = order["items"][0]
    assert item["discount"] == 3.96
    assert item["deal_label"] == "Active Deal"
    assert item["deal_percent"] == 20


async def test_gluten_free_crust_adds_surcharge(client):
    headers = await _auth_header(client)
    # Pepperoni ($11.90) is gluten-free-capable and has no active deal.
    body = {
        "items": [{"slug": "pepperoni", "quantity": 1, "gluten_free": True}],
        "delivery": DELIVERY,
    }
    r = await client.post("/api/orders", json=body, headers=headers)
    assert r.status_code == 201
    order = r.json()["order"]

    # 11.90 + 2.50 GF surcharge = 14.40. No deal; +2.50 delivery = 16.90.
    assert order["items"][0]["gluten_free"] is True
    assert order["items"][0]["unit_price"] == 14.40
    assert order["subtotal"] == 14.40
    assert order["total"] == 16.90


async def test_non_vegan_topping_rejected_on_vegan_pizza(client):
    headers = await _auth_header(client)
    onions = await _topping_id(client, "Onions")  # not vegan in the fixtures
    body = {
        "items": [{"slug": "margherita", "topping_ids": [onions], "quantity": 1}],
        "delivery": DELIVERY,
    }
    r = await client.post("/api/orders", json=body, headers=headers)
    assert r.status_code == 422


async def test_gluten_free_rejected_on_incapable_item(client):
    headers = await _auth_header(client)
    body = {
        "items": [{"slug": "coca-cola", "quantity": 1, "gluten_free": True}],
        "delivery": DELIVERY,
    }
    r = await client.post("/api/orders", json=body, headers=headers)
    assert r.status_code == 422


async def test_confirm_marks_order_paid(client):
    headers = await _auth_header(client)
    body = {"items": [{"slug": "margherita", "quantity": 1}], "delivery": DELIVERY}
    placed = await client.post("/api/orders", json=body, headers=headers)
    number = placed.json()["order"]["number"]

    confirm = await client.post(f"/api/orders/{number}/confirm", headers=headers)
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
    number = (await client.post("/api/orders", json=body, headers=alice)).json()["order"]["number"]

    # Alice sees her order; Bob cannot.
    assert (await client.get("/api/orders", headers=alice)).json()[0]["number"] == number
    assert (await client.get("/api/orders", headers=bob)).json() == []
    assert (await client.get(f"/api/orders/{number}", headers=bob)).status_code == 404
