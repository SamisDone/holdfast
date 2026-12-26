from datetime import timedelta

from django.db import transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import APIException

from .models import Order, OrderItem, Product

HOLD_DURATION = timedelta(minutes=15)


class Conflict(APIException):
    status_code = status.HTTP_409_CONFLICT


def lock_products(product_ids):
    # Every caller locks in id order, so two orders sharing products cannot deadlock.
    products = Product.objects.select_for_update().filter(id__in=product_ids).order_by("id")
    return {product.id: product for product in products}


@transaction.atomic
def place_order(user, quantities):
    """Hold stock for {product_id: quantity}, or raise Conflict if any item is short."""
    products = lock_products(quantities)

    # This must be a second query. It starts after the locks are granted, so it
    # sees holds committed by whoever held the locks before us.
    available = dict(
        Product.objects.with_available()
        .filter(id__in=quantities)
        .values_list("id", "available")
    )
    short = [
        f"{products[product_id].sku} (requested {quantity}, available {available[product_id]})"
        for product_id, quantity in quantities.items()
        if quantity > available[product_id]
    ]
    if short:
        raise Conflict("Not enough stock: " + ", ".join(short))

    order = Order.objects.create(
        partner=user.partner,
        created_by=user,
        hold_expires_at=timezone.now() + HOLD_DURATION,
    )
    OrderItem.objects.bulk_create(
        OrderItem(
            order=order,
            product=products[product_id],
            quantity=quantity,
            unit_price=products[product_id].price,
        )
        for product_id, quantity in quantities.items()
    )
    return order
