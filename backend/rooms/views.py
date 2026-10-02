from rest_framework import viewsets
from .models import Room
from .serializers import RoomSerializer, PublicRoomSerializer
from users.permissions import IsManagerOrReception


class RoomViewSet(viewsets.ModelViewSet):
    queryset = Room.objects.all()
    serializer_class = RoomSerializer
    permission_classes = [IsManagerOrReception]

class PublicRoomViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Room.objects.all().order_by("number")
    serializer_class = PublicRoomSerializer
    permission_classes = []