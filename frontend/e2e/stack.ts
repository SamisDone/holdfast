import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import path from "node:path";

export const PASSWORD = "e2e-only-password";
export const SKU_PREFIX = "E2E-";

const REPOSITORY = path.resolve(import.meta.dirname, "../..");
const COMPOSE_FILES = ["-f", "docker-compose.yml", "-f", "docker-compose.test.yml"];

/** Runs docker compose on the test project, never on the local development one. */
export function compose(args: string[], input = "") {
  return new Promise<string>((resolve, reject) => {
    const child = execFile(
      "docker",
      ["compose", "-p", "holdfast-e2e", ...COMPOSE_FILES, ...args],
      { cwd: REPOSITORY, maxBuffer: 20 * 1024 * 1024 },
      (error, stdout) => (error ? reject(error) : resolve(stdout)),
    );
    child.stdin?.end(input);
  });
}

/** Runs Python with the order models loaded and returns what it printed. */
export async function runDjango(code: string) {
  const script = `
from datetime import timedelta
from django.utils import timezone
from orders.models import *
${code}
`;
  const output = await compose(
    ["exec", "-T", "web", "python", "manage.py", "shell", "-v0"],
    script,
  );
  return output.trim();
}

/** Each test orders its own product, so tests can run side by side. */
export async function createProduct(stock: number) {
  const sku = SKU_PREFIX + randomUUID().slice(0, 8);
  await runDjango(
    `Product.objects.create(sku="${sku}", name="Test product", price="10.00", internal_cost="987.65", on_hand=${stock})`,
  );
  return sku;
}

export function endHoldIn(orderId: string, seconds: number) {
  return runDjango(
    `Order.objects.filter(pk=${orderId}).update(hold_expires_at=timezone.now() + timedelta(seconds=${seconds}))`,
  );
}
