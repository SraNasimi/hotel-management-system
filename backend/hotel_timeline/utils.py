from .models import TimelineEvent


def create_timeline_event(
    title,
    description="",
    event_type=TimelineEvent.EventType.GENERAL,
    room_number="",
    actor=None,
):
    return TimelineEvent.objects.create(
        title=title,
        description=description,
        event_type=event_type,
        room_number=room_number,
        actor=actor,
    )