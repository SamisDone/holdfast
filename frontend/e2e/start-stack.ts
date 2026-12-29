import { setTimeout as sleep } from "node:timers/promises";
import { compose, runDjango, SKU_PREFIX } from "./stack";

async function retry(what: string, attempt: () => Promise<unknown>) {
  const deadline = Date.now() + 90_000;
  for (;;) {
    try {
      return await attempt();
    } catch (error) {
      if (Date.now() > deadline) throw new Error(`Gave up waiting for ${what}`, { cause: error });
      await sleep(1_000);
    }
  }
}

export default async function startStack() {
  await compose(["up", "-d", "--build"]);
  // Fails until the web container has finished its migrations.
  await retry("the database", () => compose(["exec", "-T", "web", "python", "manage.py", "seed"]));
  await runDjango(`
from django.core.cache import cache
cache.clear()  # Failed logins from earlier runs would block this one.
test_orders = Order.objects.filter(items__product__sku__startswith="${SKU_PREFIX}")
ids = list(test_orders.values_list("id", flat=True))
Invoice.objects.filter(order__in=ids).delete()
Order.objects.filter(id__in=ids).delete()
Product.objects.filter(sku__startswith="${SKU_PREFIX}").delete()
`);
  await retry("the partner site", async () => {
    const response = await fetch("http://localhost:3100/login");
    if (!response.ok) throw new Error(`Login page answered ${response.status}`);
  });
}
