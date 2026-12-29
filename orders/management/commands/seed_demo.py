import os
from datetime import timedelta

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from orders.models import Invoice, Order, Partner, Product, User

from .seed import PRODUCTS

KEEP_ORDERS_FOR = timedelta(days=1)


class Command(BaseCommand):
    help = (
        "Create the public demo account and the sample products. "
        "Run again to refill their stock and delete demo orders older than a day."
    )

    @transaction.atomic
    def handle(self, *args, **options):
        username = os.environ.get("DEMO_USERNAME")
        password = os.environ.get("DEMO_PASSWORD")
        if not username or not password:
            raise CommandError("Set DEMO_USERNAME and DEMO_PASSWORD.")

        partner, _ = Partner.objects.get_or_create(name="Demo company")
        user, _ = User.objects.get_or_create(
            username=username, defaults={"role": User.Role.PARTNER, "partner": partner}
        )
        # The password is public, so it must never be set on anyone else's account.
        if user.partner != partner or user.is_staff or user.is_superuser:
            raise CommandError(f"{username} already exists and is not the demo account.")
        user.set_password(password)
        user.save()

        self.delete_old_orders(partner)

        for sku, name, price, internal_cost, on_hand in PRODUCTS:
            Product.objects.update_or_create(
                sku=sku,
                defaults={
                    "name": name,
                    "price": price,
                    "internal_cost": internal_cost,
                    "on_hand": on_hand,
                },
            )

        self.stdout.write(f"The demo account {username} and {len(PRODUCTS)} products are ready.")

    def delete_old_orders(self, partner):
        old = Order.objects.filter(
            partner=partner, created_at__lt=timezone.now() - KEEP_ORDERS_FOR
        )
        invoices = Invoice.objects.filter(order__in=old)
        for pdf in [invoice.pdf for invoice in invoices]:
            # After the commit, so a rollback cannot leave an invoice without its file.
            transaction.on_commit(lambda pdf=pdf: pdf.storage.delete(pdf.name))
        invoices.delete()
        old.delete()
