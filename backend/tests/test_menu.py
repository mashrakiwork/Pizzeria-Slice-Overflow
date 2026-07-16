"""Tests for the menu API."""


async def test_health(client):
    r = await client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


async def test_list_categories_ordered(client):
    r = await client.get("/api/menu/categories")
    assert r.status_code == 200
    slugs = [c["slug"] for c in r.json()]
    assert slugs == ["pizzas", "drinks"]


async def test_filter_by_category(client):
    r = await client.get("/api/menu/products", params={"category": "pizzas"})
    assert r.status_code == 200
    names = {p["name"] for p in r.json()}
    assert names == {"Margherita", "Pepperoni"}


async def test_available_only_hides_unavailable(client):
    r = await client.get("/api/menu/products", params={"category": "drinks"})
    names = {p["name"] for p in r.json()}
    assert "Coca-Cola" in names
    assert "Sold Out Soda" not in names

    r_all = await client.get(
        "/api/menu/products", params={"category": "drinks", "available_only": False}
    )
    assert "Sold Out Soda" in {p["name"] for p in r_all.json()}


async def test_search_is_case_insensitive(client):
    r = await client.get("/api/menu/products", params={"search": "MARGHER"})
    assert [p["name"] for p in r.json()] == ["Margherita"]


async def test_product_detail_and_404(client):
    ok = await client.get("/api/menu/products/margherita")
    assert ok.status_code == 200
    assert ok.json()["is_customizable"] is True

    missing = await client.get("/api/menu/products/nope")
    assert missing.status_code == 404


async def test_product_detail_includes_default_toppings(client):
    toppings = {t["name"]: t["id"] for t in (await client.get("/api/menu/toppings")).json()}

    pepperoni = (await client.get("/api/menu/products/pepperoni")).json()
    assert pepperoni["default_topping_ids"] == [toppings["Mushrooms"]]

    # Margherita is intentionally "clean" — no default toppings.
    margherita = (await client.get("/api/menu/products/margherita")).json()
    assert margherita["default_topping_ids"] == []


async def test_list_toppings(client):
    r = await client.get("/api/menu/toppings")
    assert r.status_code == 200
    body = r.json()
    names = {t["name"] for t in body}
    assert {"Mushrooms", "Onions"} <= names
    assert all(t["kind"] == "veggie" for t in body)
