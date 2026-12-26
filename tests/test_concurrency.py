import threading
from collections import Counter
from concurrent.futures import ThreadPoolExecutor

import pytest
from django.db import connection
from django.db.models import Sum

from orders.models import OrderItem

BUYERS = 20


# transaction=True commits for real. Inside the usual test transaction the other
# threads could not see the product, and the row locks would never be contested.
@pytest.mark.django_db(transaction=True)
def test_twenty_orders_for_five_units_accept_exactly_five(alice, product, client_for):
    start = threading.Barrier(BUYERS, timeout=30)

    def order_one_unit(_):
        # Each thread gets its own connection, and Django does not close it for us.
        try:
            connection.ensure_connection()
            client = client_for(alice)
            start.wait()
            response = client.post(
                "/api/orders/",
                {"items": [{"product": product.id, "quantity": 1}]},
                format="json",
            )
            return response.status_code
        finally:
            connection.close()

    with ThreadPoolExecutor(BUYERS) as pool:
        statuses = Counter(pool.map(order_one_unit, range(BUYERS)))

    assert statuses == {201: 5, 409: 15}
    assert OrderItem.objects.aggregate(held=Sum("quantity"))["held"] == 5
