from datetime import timedelta

from orders.models import Order, Product
from orders.tasks import expire_overdue_orders

OVERDUE = timedelta(seconds=-1)


def test_overdue_hold_stops_counting_before_the_sweep(alice, make_order):
    make_order(alice, quantity=2)
    overdue = make_order(alice, quantity=3, expires_in=OVERDUE)

    assert Product.objects.with_available().get().available == 3
    assert overdue.status == Order.Status.HELD


def test_confirming_an_overdue_hold_returns_409(alice, product, make_order, client_for):
    order = make_order(alice, expires_in=OVERDUE)

    response = client_for(alice).post(f"/api/orders/{order.id}/confirm/")

    assert response.status_code == 409
    order.refresh_from_db()
    product.refresh_from_db()
    assert order.status == Order.Status.HELD
    assert product.on_hand == 5


def test_sweep_expires_only_overdue_held_orders(alice, make_order):
    overdue = make_order(alice, expires_in=OVERDUE)
    current = make_order(alice)
    confirmed = make_order(alice, status=Order.Status.CONFIRMED, expires_in=OVERDUE)

    assert expire_overdue_orders() == 1

    statuses = dict(Order.objects.values_list("id", "status"))
    assert statuses == {
        overdue.id: Order.Status.EXPIRED,
        current.id: Order.Status.HELD,
        confirmed.id: Order.Status.CONFIRMED,
    }
