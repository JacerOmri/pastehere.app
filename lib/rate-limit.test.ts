import { expect, mock, test } from "bun:test";

// The module is marked server-only, which only resolves inside Next.
mock.module("server-only", () => ({}));
const { checkAndRecord } = await import("./rate-limit");

const MIN = 60_000;
// Each test uses its own ip so counters don't leak between them.
const T0 = 1_000 * MIN;

test("allows up to the limit, then blocks", async () => {
  for (let i = 0; i < 5; i++) {
    expect(await checkAndRecord("1.1.1.1", "t", 5, T0 + i)).toBe(false);
  }
  expect(await checkAndRecord("1.1.1.1", "t", 5, T0 + 10)).toBe(true);
});

test("counts ips and actions separately", async () => {
  for (let i = 0; i < 2; i++) await checkAndRecord("2.2.2.2", "a", 2, T0);
  expect(await checkAndRecord("2.2.2.2", "a", 2, T0)).toBe(true);
  expect(await checkAndRecord("2.2.2.3", "a", 2, T0)).toBe(false);
  expect(await checkAndRecord("2.2.2.2", "b", 2, T0)).toBe(false);
});

test("a burst across a window boundary can't double the limit", async () => {
  // Fill the limit at the very end of one window…
  for (let i = 0; i < 10; i++) await checkAndRecord("3.3.3.3", "t", 10, T0 + MIN - 1);
  // …the next window opens with the previous count still fully weighted.
  expect(await checkAndRecord("3.3.3.3", "t", 10, T0 + MIN)).toBe(true);
  // Halfway through, half the previous count has aged out.
  expect(await checkAndRecord("3.3.3.3", "t", 10, T0 + MIN * 1.5)).toBe(false);
});

test("recovers fully after an idle window", async () => {
  for (let i = 0; i < 3; i++) await checkAndRecord("4.4.4.4", "t", 3, T0);
  expect(await checkAndRecord("4.4.4.4", "t", 3, T0 + 2 * MIN)).toBe(false);
});

test("blocked requests are not counted", async () => {
  for (let i = 0; i < 50; i++) await checkAndRecord("5.5.5.5", "t", 2, T0);
  // Only the 2 allowed hits carry over: at 60% through the next window their
  // weight is 0.8, leaving room for one more.
  expect(await checkAndRecord("5.5.5.5", "t", 2, T0 + MIN * 1.6)).toBe(false);
});
