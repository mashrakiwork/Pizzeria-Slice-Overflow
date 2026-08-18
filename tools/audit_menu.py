"""Cross-check every menu item against the toppings that actually exist.

Catches three classes of drift:
  1. a description naming a topping that was deleted;
  2. a default-topping list referencing one that no longer exists;
  3. a description naming a topping the pizza does not actually ship with,
     and the reverse, which is how "Meat Lovers" ended up promising salami it
     did not include.
It also flags pizzas left with so few defaults that they are no longer
distinguishable from a plain base.
"""

import importlib.util
import re
import sys

spec = importlib.util.spec_from_file_location("seed", "backend/app/seed.py")
seed = importlib.util.module_from_spec(spec)
sys.modules["seed"] = seed
spec.loader.exec_module(seed)

topping_names = {t[0] for t in seed.TOPPINGS}
print(f"{len(topping_names)} toppings on the menu\n")

# Words in a description that should correspond to a real topping. Keyed by the
# phrase as it appears in prose, valued by the topping it implies.
PROSE_TO_TOPPING = {
    "pepperoni": "Pepperoni",
    "salami": "Salami",
    "bacon": "Bacon",
    "ham": "Ham",
    "grilled chicken": "Grilled Chicken",
    "chicken": "Grilled Chicken",
    "mushroom": "Mushrooms",
    "onion": "Onions",
    "pepper": "Bell Peppers",
    "olive": "Black Olives",
    "cherry tomato": "Cherry Tomatoes",
    "jalape": "Jalapeños",
    "corn": "Sweet Corn",
    "basil": "Fresh Basil",
    "bbq sauce": "BBQ Sauce",
    "garlic sauce": "Garlic Sauce",
    "parmesan": "Parmesan",
    "feta": "Feta",
    "gorgonzola": "Gorgonzola",
    # Deleted ones. Any hit here is a hard error.
    "pineapple": None,
    "italian sausage": None,
    "meatball": None,
    "spinach": None,
    "roasted garlic": None,
    "hot honey": None,
    "pesto": None,
    "vegan mozzarella": None,
}

problems, notes = [], []

for cat, name, slug, desc, price, custom, vegan, gf in seed.PRODUCTS:
    low = desc.lower()
    defaults = seed.DEFAULT_TOPPINGS.get(slug, [])

    # (2) defaults must exist
    for d in defaults:
        if d not in topping_names:
            problems.append(f"{name}: default topping '{d}' does not exist")

    for phrase, topping in PROSE_TO_TOPPING.items():
        if phrase not in low:
            continue
        # (1) deleted topping named in prose
        if topping is None:
            problems.append(f"{name}: description mentions removed topping '{phrase}'")
            continue
        # (3) named but not shipped
        if cat == "pizzas" and custom and topping not in defaults:
            notes.append(f"{name}: description says '{phrase}' but it is not a default topping")

    # Reverse: shipped but never mentioned. Only worth noting for pizzas.
    if cat == "pizzas":
        for d in defaults:
            key = d.lower().rstrip("s")
            if key not in low and d.split()[-1].lower().rstrip("s") not in low:
                notes.append(f"{name}: ships '{d}' but the description never says so")

    # Bland check
    if cat == "pizzas" and custom and len(defaults) < 2 and "build" not in slug:
        notes.append(f"{name}: only {len(defaults)} default topping(s), reads as a plain base")

print("PROBLEMS")
print("\n".join("  " + p for p in problems) or "  none")
print("\nNOTES")
print("\n".join("  " + n for n in notes) or "  none")
