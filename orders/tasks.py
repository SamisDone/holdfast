from celery import shared_task
from django.core.files.base import ContentFile
from django.db import OperationalError, transaction
from django.utils import timezone

from .invoices import render_invoice
from .models import Invoice, Order


@shared_task
@transaction.atomic
def expire_overdue_orders():
    # An order locked by a confirm or cancel in progress is skipped. If it is
    # still overdue afterwards, the next run picks it up.
    overdue = Order.objects.filter(
        status=Order.Status.HELD, hold_expires_at__lte=timezone.now()
    )
    locked_ids = [order.id for order in overdue.select_for_update(skip_locked=True)]

    # Reusing the filter rechecks status and expiry now that the rows are locked.
    return overdue.filter(id__in=locked_ids).update(status=Order.Status.EXPIRED)


# OSError covers a full or unwritable disk, OperationalError a lost database connection.
@shared_task(autoretry_for=(OSError, OperationalError), retry_backoff=True, max_retries=5)
@transaction.atomic
def create_invoice(order_id):
    # The lock makes a duplicate task wait, then find the finished invoice.
    order = Order.objects.select_for_update().get(pk=order_id)
    if order.status != Order.Status.CONFIRMED:
        return
    if Invoice.objects.filter(order=order).exists():
        return

    invoice = Invoice(order=order)
    invoice.pdf.save(f"order-{order.id}.pdf", ContentFile(render_invoice(order)))


@shared_task
def queue_missing_invoices():
    # Covers confirms made while Redis was down. A duplicate is harmless
    # because create_invoice exits when the invoice exists.
    missing = Order.objects.filter(status=Order.Status.CONFIRMED, invoice__isnull=True)
    for order_id in missing.values_list("id", flat=True):
        create_invoice.delay(order_id)
