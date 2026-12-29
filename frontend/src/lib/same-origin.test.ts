import assert from "node:assert/strict";
import { test } from "node:test";
import { isAllowedOrigin } from "./same-origin.ts";

function request(method: string, headers: Record<string, string>) {
  return { method, headers: new Headers({ host: "orders.example.com", ...headers }) };
}

test("a post from our own page is allowed", () => {
  assert.equal(isAllowedOrigin(request("POST", { origin: "https://orders.example.com" })), true);
});

for (const [name, origin] of [
  ["another site", "https://evil.example"],
  ["another subdomain", "https://shop.example.com"],
  ["another port", "https://orders.example.com:8443"],
  ["a sandboxed frame", "null"],
]) {
  test(`a post from ${name} is rejected`, () => {
    assert.equal(isAllowedOrigin(request("POST", { origin })), false);
  });
}

test("a post without an origin is rejected", () => {
  assert.equal(isAllowedOrigin(request("POST", {})), false);
});

test("every method that can change state is checked", () => {
  for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
    assert.equal(isAllowedOrigin(request(method, { origin: "https://evil.example" })), false);
  }
});

test("a link from another site can open a page", () => {
  assert.equal(isAllowedOrigin(request("GET", { origin: "https://evil.example" })), true);
});
