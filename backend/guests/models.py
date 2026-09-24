from django.db import models


class Guest(models.Model):

    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)

    phone = models.CharField(max_length=20)

    email = models.EmailField(blank=True)

    national_id = models.CharField(
        max_length=20,
        blank=True
    )

    nationality = models.CharField(
        max_length=50,
        blank=True
    )

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    def __str__(self):
        return f"{self.first_name} {self.last_name}"