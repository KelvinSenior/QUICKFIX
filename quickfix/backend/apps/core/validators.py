import re

from django.core.exceptions import ValidationError

_E164 = re.compile(r"^\+[1-9]\d{7,14}$")
_SEPARATORS = re.compile(r"[\s\-().]")
GHANA_COUNTRY_CODE = "233"


def normalize_phone_number(raw: str, default_country_code: str = GHANA_COUNTRY_CODE) -> str:
    """
    Normalise a phone number to E.164. Local Ghanaian formats are accepted:
    "024 123 4567", "0241234567", "233241234567", "+233 24 123 4567".
    Raises ValidationError for anything that is not a plausible number.
    """
    value = _SEPARATORS.sub("", raw or "")
    if value.startswith("00"):
        value = "+" + value[2:]
    elif value.startswith("0") and len(value) == 10:
        value = f"+{default_country_code}{value[1:]}"
    elif value.startswith(default_country_code) and not value.startswith("+"):
        value = "+" + value

    if not _E164.match(value):
        raise ValidationError("Enter a valid phone number, e.g. 024 123 4567 or +233241234567.")
    if value.startswith(f"+{GHANA_COUNTRY_CODE}") and len(value) != 13:
        raise ValidationError("Ghanaian numbers have 9 digits after +233.")
    return value
