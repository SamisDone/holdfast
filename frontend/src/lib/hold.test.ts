import assert from "node:assert/strict";
import { test } from "node:test";
import { formatCountdown, secondsUntil, statusLabel } from "./hold.ts";

test("time left is measured from the server's own clock", () => {
  assert.equal(secondsUntil("2026-12-29T12:15:00.500Z", "Tue, 29 Dec 2026 12:00:00 GMT"), 900.5);
});

test("time left never goes below zero", () => {
  assert.equal(secondsUntil("2026-12-29T12:00:00Z", "Tue, 29 Dec 2026 12:00:01 GMT"), 0);
});

test("a response without a server time is an error, not a guess", () => {
  assert.throws(() => secondsUntil("2026-12-29T12:00:00Z", null), /Date header/);
});

test("the countdown shows minutes and seconds", () => {
  assert.equal(formatCountdown(900), "15:00");
  assert.equal(formatCountdown(65), "1:05");
  assert.equal(formatCountdown(0), "0:00");
});

test("the countdown reaches 0:00 only when no time is left", () => {
  assert.equal(formatCountdown(0.2), "0:01");
});

test("a held order with no time left is shown as expired", () => {
  assert.equal(statusLabel({ status: "HELD", secondsLeft: 0 }), "Expired");
  assert.equal(statusLabel({ status: "HELD", secondsLeft: 1 }), "Held");
});

test("a confirmed order stays confirmed after its hold time", () => {
  assert.equal(statusLabel({ status: "CONFIRMED", secondsLeft: 0 }), "Confirmed");
});
