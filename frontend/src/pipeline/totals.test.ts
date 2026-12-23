import { describe, expect, it } from "vitest";
import cases from "../../../shared/expected-revenue-cases.json";
import type { DealRow, Stage } from "../api/types";
import { boardTotals, columnTotals, type Board } from "./totals";

let nextId = 1;
function deal(stage: Stage, valueCents: number, probability: number): DealRow {
  const id = nextId++;
  return {
    id,
    name: `Deal ${id}`,
    organization_id: 1,
    organization_name: "Org",
    main_contact_id: null,
    main_contact_name: null,
    stage,
    value: valueCents / 100,
    probability,
    expected: null,
    close_date: "2026-12-31",
    late: false,
    position: 0,
    created_at: "2026-01-01T00:00:00Z",
  };
}

function board(parts: Partial<Board>): Board {
  return { new: [], qualified: [], proposal: [], negotiation: [], won: [], lost: [], ...parts };
}

describe("columnTotals", () => {
  it.each(cases.cases)("works out $value_cents¢ at $probability% as $expected_cents¢", (c) => {
    const totals = columnTotals([deal("new", c.value_cents, c.probability)]);
    expect(totals.expectedCents).toBe(c.expected_cents);
    expect(totals.valueCents).toBe(c.value_cents);
    expect(totals.count).toBe(1);
  });

  it.each(cases.totals)("rounds each deal before adding them up", (c) => {
    const totals = columnTotals(c.deals.map((d) => deal("proposal", d.value_cents, d.probability)));
    expect(totals.expectedCents).toBe(c.expected_cents);
  });

  it("is zero for an empty column", () => {
    expect(columnTotals([])).toEqual({ count: 0, valueCents: 0, expectedCents: 0 });
  });
});

describe("boardTotals", () => {
  it("adds up open columns and leaves Won and Lost out", () => {
    const totals = boardTotals(
      board({
        new: [deal("new", 3_100_000, 10)],
        negotiation: [deal("negotiation", 1_200_000, 75), deal("negotiation", 500_050, 75)],
        won: [deal("won", 9_900_000, 100)],
        lost: [deal("lost", 7_700_000, 0)],
      }),
    );
    expect(totals.count).toBe(3);
    expect(totals.valueCents).toBe(3_100_000 + 1_200_000 + 500_050);
    expect(totals.expectedCents).toBe(310_000 + 900_000 + 375_038);
  });

  it("is zero for an empty board", () => {
    expect(boardTotals(board({}))).toEqual({ count: 0, valueCents: 0, expectedCents: 0 });
  });
});
