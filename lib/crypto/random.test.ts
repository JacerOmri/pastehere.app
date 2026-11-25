import { describe, expect, test } from "bun:test";
import { pairingCodeFromLink, pairingLink, splitPairingCode } from "./random";

describe("pairing link", () => {
  test("carries the code in the fragment, never in the path or query", () => {
    const url = new URL(pairingLink("https://example.com", "123456789"));
    expect(url.pathname + url.search).toBe("/");
    expect(url.hash).toBe("#pair=123456789");
  });

  test("round-trips through a full link and a bare fragment", () => {
    const link = pairingLink("https://example.com", "000456789");
    expect(pairingCodeFromLink(link)).toBe("000456789");
    expect(pairingCodeFromLink("#pair=000456789")).toBe("000456789");
  });

  test("rejects malformed codes and links without a fragment", () => {
    expect(pairingCodeFromLink("https://example.com/#pair=12345")).toBeNull();
    expect(pairingCodeFromLink("https://example.com/#pair=12345678a")).toBeNull();
    expect(pairingCodeFromLink("https://example.com/?pair=123456789")).toBeNull();
    expect(pairingCodeFromLink("https://example.com/")).toBeNull();
    expect(pairingCodeFromLink("")).toBeNull();
  });

  test("splits a code into locator and secret", () => {
    expect(splitPairingCode("123456789")).toEqual({ locator: "123", secret: "456789" });
  });
});
