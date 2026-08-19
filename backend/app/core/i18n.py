"""Language negotiation and translated content.

Menu copy lives in the database, so a Hebrew storefront that only translates
its buttons is still an English storefront: the customer reads "Ham & Tomato"
and "Spend $45 and take 20% off" in Latin script on a right-to-left page. The
part that has to be translated is the part the pizzeria wrote.

Translations are extra *columns* (`name_he` beside `name`) rather than a
separate translations table. With two languages and a menu of this size, a
side table buys nothing but a join on every read, and the column layout keeps
each translation next to the text it translates, where a missing one is
obvious. If this grew to a dozen languages the trade would flip.

Every lookup falls back to the default language, so a product added without a
Hebrew name still renders, in English, rather than as a blank card.
"""

from collections.abc import Iterable

#: The language content is authored in, and the fallback for every lookup.
DEFAULT_LANGUAGE = "en"

SUPPORTED_LANGUAGES: tuple[str, ...] = (DEFAULT_LANGUAGE, "he")

#: Languages that read right to left. The API reports this so the client does
#: not have to keep its own list in sync with this one.
RTL_LANGUAGES = frozenset({"he"})


def normalize_language(value: str | None) -> str:
    """Coerce arbitrary input to a supported language tag.

    Accepts a bare code or a full tag ("he-IL" -> "he"), and falls back to the
    default rather than erroring: an unrecognised language is a reason to serve
    English, not a reason to refuse to serve a menu.
    """
    if not value:
        return DEFAULT_LANGUAGE
    code = value.strip().lower().replace("_", "-").split("-")[0]
    return code if code in SUPPORTED_LANGUAGES else DEFAULT_LANGUAGE


def parse_accept_language(header: str | None) -> str:
    """Pick the best supported language from an Accept-Language header.

    Honours quality values, so `he;q=0.8, en;q=0.9` correctly resolves to
    English. Malformed entries are skipped rather than failing the request,
    because this header is attacker-controllable and a menu should not 500 over
    a bad one.
    """
    if not header:
        return DEFAULT_LANGUAGE

    # (-quality, position, code): sorting ascending puts the highest quality
    # first, and position breaks ties in favour of the order the client listed.
    ranked: list[tuple[float, int, str]] = []
    for index, part in enumerate(header.split(",")):
        tag, _, params = part.strip().partition(";")
        tag = tag.strip()
        # A wildcard expresses no preference, so it should not outrank English.
        if not tag or tag == "*":
            continue
        quality = 1.0
        params = params.strip()
        if params.startswith("q="):
            try:
                quality = float(params[2:])
            except ValueError:
                continue
        # normalize_language falls back to the default, which would make every
        # unknown tag look like a request for English. Match explicitly instead.
        code = tag.lower().replace("_", "-").split("-")[0]
        if code not in SUPPORTED_LANGUAGES or quality <= 0:
            continue
        ranked.append((-quality, index, code))

    if not ranked:
        return DEFAULT_LANGUAGE
    return min(ranked)[2]


def is_rtl(lang: str) -> bool:
    return normalize_language(lang) in RTL_LANGUAGES


def translated(obj: object, field: str, lang: str) -> str:
    """Read `field` on `obj` in `lang`, falling back to the default language.

    An empty translation counts as missing. That is deliberate: a blank string
    in `name_he` is far more likely to be an unfinished row than a deliberate
    choice to show nothing.
    """
    lang = normalize_language(lang)
    if lang != DEFAULT_LANGUAGE:
        value = getattr(obj, f"{field}_{lang}", None)
        if value:
            return value
    return getattr(obj, field)


def missing_translations(objs: Iterable[object], fields: Iterable[str], lang: str) -> list[str]:
    """Report rows with no translation for a field, for the menu audit tool."""
    lang = normalize_language(lang)
    if lang == DEFAULT_LANGUAGE:
        return []
    gaps = []
    fields = list(fields)
    for obj in objs:
        for field in fields:
            if not getattr(obj, f"{field}_{lang}", None):
                label = getattr(obj, "slug", None) or getattr(obj, "name", "?")
                gaps.append(f"{label}.{field}")
    return gaps
