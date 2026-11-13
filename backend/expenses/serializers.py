from rest_framework import serializers

from .models import Expense


class ExpenseSerializer(serializers.ModelSerializer):

    class Meta:
        model = Expense
        fields = "__all__"
        read_only_fields = ["id", "recorded_by", "created_at"]

    def validate(self, attrs):
        instance = self.instance or Expense()

        for field, value in attrs.items():
            setattr(instance, field, value)

        instance.clean()

        return attrs