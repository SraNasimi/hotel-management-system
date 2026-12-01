import re

from django.core.exceptions import ValidationError


def validate_phone(value):
    if not re.fullmatch(r"[0-9]{11}", value or ""):
        raise ValidationError(
            "Phone number must contain exactly 11 digits."
        )


def validate_national_id(value):
    if value and not re.fullmatch(r"[0-9]{10}", value):
        raise ValidationError(
            "National ID must contain exactly 10 digits."
        )
