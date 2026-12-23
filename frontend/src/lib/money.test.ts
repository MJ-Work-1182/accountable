import { describe, expect, it } from "vitest";
import cases from "../../../shared/expected-revenue-cases.json";
import { centsToDollars, dollarsToCents, expectedCents, formatMoney, formatMoneyShort } from "./money";

describe("formatMoney", () => {
  it("shows whole dollars without cents", () => {
    expect(formatMoney(4_800_000)).toBe("$48,000");
    expect(formatMoney(0)).toBe("$0");
  });
  it("shows cents only when there are some", () => {
    expect(formatMoney(4_800_050)).toBe("$48,000.50");
    expect(formatMoney(1)).toBe("$0.01");
  });
});

describe("formatMoneyShort", () => {
  it("shortens money for axes", () => {
    expect(formatMoneyShort(4_000_000)).toBe("$40k");
    expect(formatMoneyShort(120_000_000)).toBe("$1.2M");
    expect(formatMoneyShort(296_000_000)).toBe("$2.96M");
    expect(formatMoneyShort(65_000_000)).toBe("$650k");
    expect(formatMoneyShort(150_000)).toBe("$1.5k");
    expect(formatMoneyShort(95_000)).toBe("$950");
    expect(formatMoneyShort(0)).toBe("$0");
  });
  it("keeps the sign for money that dropped out", () => {
    expect(formatMoneyShort(-65_000_000)).toBe("−$650k");
  });
});

describe("expectedCents", () => {
  it.each(cases.cases)("$value_cents × $probability%", ({ value_cents, probability, expected_cents }) => {
    expect(expectedCents(value_cents, probability)).toBe(expected_cents);
  });
});

describe("form amounts", () => {
  it("reads dollars typed in a form", () => {
    expect(dollarsToCents("48000")).toBe(4_800_000);
    expect(dollarsToCents("48,000.5")).toBe(4_800_050);
    expect(dollarsToCents("$0.07")).toBe(7);
    expect(dollarsToCents("1.234")).toBeNull();
    expect(dollarsToCents("-5")).toBeNull();
    expect(dollarsToCents("abc")).toBeNull();
  });
  it("writes cents back as plain dollars", () => {
    expect(centsToDollars(4_800_050)).toBe("48000.50");
    expect(centsToDollars(4_800_000)).toBe("48000");
  });
});
