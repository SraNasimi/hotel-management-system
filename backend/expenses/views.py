from rest_framework import viewsets
from .models import Expense
from .serializers import ExpenseSerializer
from users.permissions import IsManager
from rest_framework.exceptions import PermissionDenied


class ExpenseViewSet(viewsets.ModelViewSet):
    queryset = Expense.objects.all().order_by(
        "-expense_date", "-created_at", "-id"
    )
    serializer_class = ExpenseSerializer
    permission_classes = [IsManager]

    def perform_create(self, serializer):
        serializer.save(recorded_by=self.request.user)

    def perform_destroy(self, instance):
        raise PermissionDenied(
            "Expense records cannot be deleted. "
            "All financial records must be preserved."
        )