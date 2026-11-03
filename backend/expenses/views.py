from rest_framework import viewsets
from .models import Expense
from .serializers import ExpenseSerializer
from users.permissions import IsManager


class ExpenseViewSet(viewsets.ModelViewSet):
    queryset = Expense.objects.all().order_by(
        "-expense_date", "-created_at", "-id"
    )
    serializer_class = ExpenseSerializer
    permission_classes = [IsManager]

    def perform_create(self, serializer):
        serializer.save(recorded_by=self.request.user)