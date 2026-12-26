import os
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction

from orders.models import Partner, Product, User

PRODUCTS = [
    ("BOLT-M8", "M8 steel bolt, box of 100", "12.50", "7.10", 200),
    ("DRILL-18V", "18V cordless drill", "149.00", "92.00", 15),
    ("GLOVE-L", "Work gloves, large", "8.90", "3.40", 80),
    ("LADDER-3M", "3 m aluminium ladder", "119.00", "71.50", 5),
    ("TAPE-5M", "5 m tape measure", "6.75", "2.60", 120),
]


class Command(BaseCommand):
    help = "Create 2 partners, 5 products, one user per partner and one staff user."

    @transaction.atomic
    def handle(self, *args, **options):
        password = os.environ["SEED_PASSWORD"]

        for username, partner_name in [("alice", "Acme Supplies"), ("bob", "Borealis Trade")]:
            partner, _ = Partner.objects.get_or_create(name=partner_name)
            if not User.objects.filter(username=username).exists():
                User.objects.create_user(
                    username, password=password, role=User.Role.PARTNER, partner=partner
                )

        if not User.objects.filter(username="staff").exists():
            User.objects.create_superuser("staff", password=password, role=User.Role.STAFF)

        for sku, name, price, internal_cost, on_hand in PRODUCTS:
            Product.objects.get_or_create(
                sku=sku,
                defaults={
                    "name": name,
                    "price": Decimal(price),
                    "internal_cost": Decimal(internal_cost),
                    "on_hand": on_hand,
                },
            )

        self.stdout.write(
            f"{Partner.objects.count()} partners, {Product.objects.count()} products, "
            f"{User.objects.count()} users"
        )
