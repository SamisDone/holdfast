import logging
from datetime import timedelta

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from kombu.exceptions import OperationalError as BrokerError
from rest_framework import status
from rest_framework.exceptions import APIException

from .models import Invoice, Order, OrderItem, Product
from .tasks import create_invoice

logger = logging.getLogger(__name__)

HOLD_DURATION = timedelta(minutes=15)


class Conflict(APIException):
    status_code = status.HTTP_409_CONFLICT


def lock_products(product_ids):
    # Every caller locks in id order, so two orders sharing products cannot deadlock.
    products = Product.objects.select_for_update().filter(id__in=product_ids).order_by("id")
    return {product.id: product for product in products}


def lock_order(order_id, partner):
    return get_object_or_404(Order.objects.select_for_update(), pk=order_id, partner=partner)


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


def queue_invoice(order_id):
    # The order is already committed here, so a broker failure must not fail the
    # request. queue_missing_invoices picks the order up later, so try once instead
    # of keeping the partner waiting while Celery retries the publish.
    try:
        create_invoice.apply_async([order_id], retry=False)
    except BrokerError:
        logger.exception("Could not queue invoice for order %s", order_id)


@transaction.atomic
def confirm_order(order_id, partner):
    order = lock_order(order_id, partner)
    if order.status == Order.Status.CONFIRMED:
        if not Invoice.objects.filter(order=order).exists():
            transaction.on_commit(lambda: queue_invoice(order.id))
        return order
    if order.status != Order.Status.HELD:
        raise Conflict(f"The order is already {order.status.lower()}.")

    items = list(order.items.all())
    products = lock_products([item.product_id for item in items])

    # Check expiry only after the product locks. The hold could run out while we
    # wait for them, and another order may already have taken the stock.
    if order.hold_expires_at <= timezone.now():
        raise Conflict("The hold on this order has expired.")

    for item in items:
        product = products[item.product_id]
        # Only possible if staff lowered on_hand below what was already held.
        if product.on_hand < item.quantity:
            raise Conflict(f"Not enough stock: {product.sku}")
        product.on_hand -= item.quantity
        product.save(update_fields=["on_hand"])

    order.status = Order.Status.CONFIRMED
    order.save(update_fields=["status"])
    transaction.on_commit(lambda: queue_invoice(order.id))
    return order


@transaction.atomic
def cancel_order(order_id, partner):
    order = lock_order(order_id, partner)
    if order.status == Order.Status.CANCELLED:
        return order
    if order.status != Order.Status.HELD:
        raise Conflict(f"The order is already {order.status.lower()}.")

    order.status = Order.Status.CANCELLED
    order.save(update_fields=["status"])
    return order
