from celery import shared_task
from django.db import transaction
from django.utils import timezone

from .models import Order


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
