import { isOpen, type DealRow, type Stage } from "../api/types";
import { cents } from "../lib/api";
import { expectedCents } from "../lib/money";

export type Board = Record<Stage, DealRow[]>;
export type Totals = { count: number; valueCents: number; expectedCents: number };

/** A column's count, total value and expected revenue, worked out in the browser so they change the moment a card lands (P4). */
export function columnTotals(deals: DealRow[]): Totals {
  let valueCents = 0;
  let expected = 0;
  for (const deal of deals) {
    const value = cents(deal.value);
    valueCents += value;
    expected += expectedCents(value, deal.probability);
  }
  return { count: deals.length, valueCents, expectedCents: expected };
}

/** The open pipeline above the board: open stages only (P3). */
export function boardTotals(board: Board): Totals {
  const total: Totals = { count: 0, valueCents: 0, expectedCents: 0 };
  for (const [stage, deals] of Object.entries(board) as [Stage, DealRow[]][]) {
    if (!isOpen(stage)) continue;
    const column = columnTotals(deals);
    total.count += column.count;
    total.valueCents += column.valueCents;
    total.expectedCents += column.expectedCents;
  }
  return total;
}
