from django.core import signing


QR_TOKEN_SALT = "rooms.qr"


def create_room_qr_token(room):
    """
    ایجاد توکن امضاشده برای QR اختصاصی اتاق
    """
    return signing.dumps(
        {
            "room_id": room.pk,
            "nonce": str(room.qr_nonce),
        },
        salt=QR_TOKEN_SALT,
        compress=True,
    )


def validate_room_qr_token(room, token):
    """
    اعتبارسنجی توکن QR و بررسی تعلق آن به اتاق موردنظر
    """
    if not token:
        return False

    try:
        payload = signing.loads(
            token,
            salt=QR_TOKEN_SALT,
        )
    except signing.BadSignature:
        return False

    return payload == {
        "room_id": room.pk,
        "nonce": str(room.qr_nonce),
    }