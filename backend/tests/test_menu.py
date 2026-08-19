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
    """Category is "what kind of item", which includes the build-your-own base.

    Whether an item is one of the kitchen's recipes is a separate question, see
    test_signature_filter_excludes_the_build_your_own_base.
    """
    r = await client.get("/api/menu/products", params={"category": "pizzas"})
    assert r.status_code == 200
    names = {p["name"] for p in r.json()}
    assert names == {"Margherita", "Pepperoni", "Build Your Own"}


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

    # Margherita is intentionally "clean", no default toppings.
    margherita = (await client.get("/api/menu/products/margherita")).json()
    assert margherita["default_topping_ids"] == []


async def test_list_toppings(client):
    r = await client.get("/api/menu/toppings")
    assert r.status_code == 200
    body = r.json()
    names = {t["name"] for t in body}
    assert {"Mushrooms", "Onions"} <= names
    assert all(t["kind"] == "veggie" for t in body)


async def test_signature_filter_excludes_the_build_your_own_base(client):
    """The home page's signature row is a curated list, not "every pizza".

    Build Your Own is a pizza and is the opposite of a signature: it is the
    blank base you pick when none of the recipes suits. It belongs on the menu
    and not in a row of the kitchen's own recipes.
    """
    everything = (await client.get("/api/menu/products?category=pizzas")).json()
    signatures = (await client.get("/api/menu/products?category=pizzas&signature=true")).json()

    all_slugs = {p["slug"] for p in everything}
    signature_slugs = {p["slug"] for p in signatures}

    # It is on the menu...
    assert "build-your-own" in all_slugs
    # ...and never in the signature row.
    assert "build-your-own" not in signature_slugs
    assert signature_slugs == {"margherita", "pepperoni"}
    assert all(p["is_signature"] for p in signatures)
