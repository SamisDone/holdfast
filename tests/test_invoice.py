from orders import tasks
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
