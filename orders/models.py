from django.contrib.auth.models import AbstractUser
from django.db import models
from django.db.models import F, Q, Sum
from django.db.models.functions import Coalesce, Greatest
from django.utils import timezone


class Partner(models.Model):
    name = models.CharField(max_length=200, unique=True)

    def __str__(self):
        return self.name


class User(AbstractUser):
    class Role(models.TextChoices):
        STAFF = "staff"
        PARTNER = "partner"

    role = models.CharField(max_length=10, choices=Role, default=Role.PARTNER)
    partner = models.ForeignKey(
        Partner, null=True, blank=True, on_delete=models.PROTECT, related_name="users"
    )


class ProductQuerySet(models.QuerySet):
    def with_available(self):
        # Filtering on hold_expires_at means an overdue hold stops counting
        # at once, even if the sweep has not marked it EXPIRED yet.
        active_hold = Q(
            order_items__order__status=Order.Status.HELD,
            order_items__order__hold_expires_at__gt=timezone.now(),
        )
        held = Coalesce(Sum("order_items__quantity", filter=active_hold), 0)
        return self.annotate(available=Greatest(F("on_hand") - held, 0))


class Product(models.Model):
    sku = models.CharField(max_length=50, unique=True)
    name = models.CharField(max_length=200)
    price = models.DecimalField(max_digits=10, decimal_places=2)
    internal_cost = models.DecimalField(max_digits=10, decimal_places=2)
    # Physical stock. PositiveIntegerField adds a CHECK (on_hand >= 0) in PostgreSQL.
    on_hand = models.PositiveIntegerField(default=0)

    objects = ProductQuerySet.as_manager()

    def __str__(self):
        return f"{self.sku} {self.name}"


class Order(models.Model):
    class Status(models.TextChoices):
        HELD = "HELD"
        CONFIRMED = "CONFIRMED"
        EXPIRED = "EXPIRED"
        CANCELLED = "CANCELLED"

    partner = models.ForeignKey(Partner, on_delete=models.PROTECT, related_name="orders")
    created_by = models.ForeignKey(User, on_delete=models.PROTECT, related_name="orders")
    status = models.CharField(max_length=10, choices=Status, default=Status.HELD)
    hold_expires_at = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=["status", "hold_expires_at"])]

    def __str__(self):
        return f"Order {self.pk}"


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(Product, on_delete=models.PROTECT, related_name="order_items")
    quantity = models.PositiveIntegerField()
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["order", "product"], name="one_line_per_product"),
            models.CheckConstraint(condition=Q(quantity__gt=0), name="quantity_above_zero"),
        ]


class Invoice(models.Model):
    order = models.OneToOneField(Order, on_delete=models.PROTECT, related_name="invoice")
    pdf = models.FileField(upload_to="invoices/")
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Invoice for order {self.order_id}"
