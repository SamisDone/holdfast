from decimal import Decimal

import pytest
from django.db import OperationalError
from reportlab.lib.pagesizes import A4

from orders import tasks
from orders.invoices import items_table
from orders.models import Invoice, Order


def test_running_the_task_twice_creates_one_invoice(alice, make_order, tmp_path):
    order = make_order(alice, status=Order.Status.CONFIRMED)

    tasks.create_invoice(order.id)
    first = Invoice.objects.get()
    tasks.create_invoice(order.id)

    assert Invoice.objects.get() == first
    assert len(list(tmp_path.glob("invoices/*.pdf"))) == 1


def test_order_that_is_not_confirmed_gets_no_invoice(alice, make_order):
    order = make_order(alice)

    tasks.create_invoice(order.id)

    assert not Invoice.objects.exists()


def test_missing_invoice_task_queues_only_confirmed_orders_without_one(
    alice, make_order, monkeypatch
):
    missing = make_order(alice, status=Order.Status.CONFIRMED)
    invoiced = make_order(alice, status=Order.Status.CONFIRMED)
    tasks.create_invoice(invoiced.id)
    for status in [Order.Status.HELD, Order.Status.EXPIRED, Order.Status.CANCELLED]:
        make_order(alice, status=status)
    queued = []
    monkeypatch.setattr(tasks.create_invoice, "delay", queued.append)

    tasks.queue_missing_invoices()

    assert queued == [missing.id]


def test_retry_after_a_failed_save_leaves_no_unused_file(
    alice, make_order, tmp_path, monkeypatch
):
    order = make_order(alice, status=Order.Status.CONFIRMED)

    def fail(*args, **kwargs):
        raise OperationalError("connection lost")

    with monkeypatch.context() as broken_database:
        broken_database.setattr(Invoice, "save", fail)
        with pytest.raises(OperationalError):
            tasks.create_invoice(order.id)
    assert not Invoice.objects.exists()

    tasks.create_invoice(order.id)

    files = [path.relative_to(tmp_path).as_posix() for path in tmp_path.glob("invoices/*")]
    assert files == [Invoice.objects.get().pdf.name]


def test_long_product_text_wraps_inside_the_page(alice, product, make_order):
    order = make_order(alice)
    _, short_height = items_table(order).wrap(*A4)
    product.name = "Extra long ladder " * 11
    product.sku = "L" * 50
    product.price = Decimal("99999999.99")
    product.save()

    width, height = items_table(order).wrap(*A4)

    assert height > short_height
    assert width <= A4[0] - 144  # SimpleDocTemplate has 1 inch margins
