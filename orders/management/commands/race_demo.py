import threading
import uuid
from concurrent.futures import ThreadPoolExecutor
from contextlib import nullcontext
from unittest.mock import patch

from django.core.management.base import BaseCommand
from django.db import connection, transaction
from django.db.models import Sum

from orders import services
from orders.models import Order, OrderItem, Partner, Product, User

BUYERS = 20
STOCK = 5


def read_products_without_lock(product_ids):
    return Product.objects.in_bulk(product_ids)


class Command(BaseCommand):
    help = "Place 20 orders of 1 unit at the same moment against 5 in stock."

    def add_arguments(self, parser):
        parser.add_argument(
            "--no-lock",
            action="store_true",
            help="Skip the product row lock, in this command only, to show overselling.",
        )

    def handle(self, *args, no_lock, **options):
        user, product = self.create_demo_data()
        # The patch lives in this process, so the running API keeps its lock.
        locking = (
            patch.object(services, "lock_products", read_products_without_lock)
            if no_lock
            else nullcontext()
        )
        try:
            with locking:
                accepted = self.race(user, product)
            held = OrderItem.objects.filter(product=product).aggregate(
                units=Sum("quantity", default=0)
            )["units"]
        finally:
            self.delete_demo_data(user, product)

        self.stdout.write(f"Row lock:         {'OFF' if no_lock else 'ON'}")
        self.stdout.write(f"Units in stock:   {STOCK}")
        self.stdout.write(f"Orders placed:    {BUYERS} at once, 1 unit each")
        self.stdout.write(f"Accepted:         {accepted}")
        self.stdout.write(f"Rejected (409):   {BUYERS - accepted}")
        self.stdout.write(f"Units held in DB: {held}")
        if held > STOCK:
            self.stdout.write(self.style.ERROR(f"OVERSOLD by {held - STOCK} units"))
        else:
            self.stdout.write(self.style.SUCCESS("NOT OVERSOLD"))

    @transaction.atomic
    def create_demo_data(self):
        name = f"race-demo-{uuid.uuid4().hex[:8]}"
        partner = Partner.objects.create(name=name)
        user = User.objects.create_user(name, partner=partner)
        product = Product.objects.create(
            sku=name, name="Race demo", price=1, internal_cost=1, on_hand=STOCK
        )
        return user, product

    @transaction.atomic
    def delete_demo_data(self, user, product):
        Order.objects.filter(partner=user.partner).delete()
        product.delete()
        user.delete()
        user.partner.delete()

    def race(self, user, product):
        """Return how many of the simultaneous orders were accepted."""
        start = threading.Barrier(BUYERS, timeout=30)

        def order_one_unit(_):
            try:
                connection.ensure_connection()
                start.wait()
                services.place_order(user, {product.id: 1})
                return True
            except services.Conflict:
                return False
            finally:
                connection.close()

        with ThreadPoolExecutor(BUYERS) as pool:
            return sum(pool.map(order_one_unit, range(BUYERS)))
