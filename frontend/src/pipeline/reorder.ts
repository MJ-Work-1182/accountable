import { isOpen, STAGES, type DealRow, type MoveResult, type Stage } from "../api/types";
import { cents } from "../lib/api";
import { expectedCents } from "../lib/money";
import type { Board } from "./totals";

export type Place = { stage: Stage; index: number };

/** Where a deal sits on the board, or null if it isn't there. */
export function findDeal(board: Board, id: number): (Place & { deal: DealRow }) | null {
  for (const stage of STAGES) {
    const index = board[stage].findIndex((d) => d.id === id);
    if (index !== -1) return { stage, index, deal: board[stage][index] };
  }
  return null;
}

/**
 * The board after a drop, before the server replies (P4). A change of column follows S1:
 * the usual probability, today's close date on Won or Lost, and late worked out again.
 * Returns a new board; the one passed in is left as it was, so it can be put back on failure.
 */
export function moveDeal(board: Board, id: number, to: Place, today: string, usual: Record<Stage, number>): Board {
  const from = findDeal(board, id);
  if (!from) return board;
  let deal = from.deal;
  if (from.stage !== to.stage) {
    const closed = !isOpen(to.stage);
    const probability = usual[to.stage];
    const close_date = closed ? today : deal.close_date;
    deal = {
      ...deal,
      stage: to.stage,
      probability,
      close_date,
      expected: closed ? null : expectedCents(cents(deal.value), probability) / 100,
      late: !closed && close_date < today,
    };
  }
  const next: Board = { ...board };
  const source = board[from.stage].filter((d) => d.id !== id);
  next[from.stage] = source;
  const target = from.stage === to.stage ? source : [...board[to.stage]];
  const index = Math.max(0, Math.min(to.index, target.length));
  next[to.stage] = [...target.slice(0, index), deal, ...target.slice(index)];
  next[from.stage] = renumber(next[from.stage]);
  next[to.stage] = renumber(next[to.stage]);
  return next;
}

/** Moves a card to another column while it's being dragged, without changing anything else about it yet. */
export function carryDeal(board: Board, id: number, to: Place): Board {
  const from = findDeal(board, id);
  if (!from) return board;
  const next: Board = { ...board };
  const source = board[from.stage].filter((d) => d.id !== id);
  next[from.stage] = source;
  const target = from.stage === to.stage ? source : board[to.stage];
  const index = Math.max(0, Math.min(to.index, target.length));
  next[to.stage] = [...target.slice(0, index), from.deal, ...target.slice(index)];
  return next;
}

/**
 * Puts one card back where it was before its move failed (P4), leaving every other card as
 * it is now, so a move still being saved isn't undone with it.
 */
export function undoMove(board: Board, original: Place & { deal: DealRow }): Board {
  const id = original.deal.id;
  const now = findDeal(board, id);
  const next: Board = { ...board };
  if (now) next[now.stage] = board[now.stage].filter((d) => d.id !== id);
  const column = next[original.stage].filter((d) => d.id !== id);
  const index = Math.max(0, Math.min(original.index, column.length));
  next[original.stage] = renumber([...column.slice(0, index), original.deal, ...column.slice(index)]);
  if (now && now.stage !== original.stage) next[now.stage] = renumber(next[now.stage]);
  return next;
}

function renumber(deals: DealRow[]): DealRow[] {
  return deals.map((d, position) => (d.position === position ? d : { ...d, position }));
}

/** Takes in the server's reply: its copy of the deal, and the new order of each column it touched. */
export function applyMoveResult(board: Board, result: MoveResult): Board {
  const byId = new Map<number, DealRow>();
  for (const stage of STAGES) for (const deal of board[stage]) byId.set(deal.id, deal);
  byId.set(result.deal.id, result.deal);
  const next: Board = { ...board };
  const placed = new Set<number>();
  for (const stage of STAGES) {
    const order = result.columns[stage];
    if (!order) continue;
    next[stage] = order.flatMap((id, position) => {
      const deal = byId.get(id);
      placed.add(id);
      return deal ? [{ ...deal, stage, position }] : [];
    });
  }
  // Columns the reply didn't list lose any card it placed elsewhere.
  for (const stage of STAGES) {
    if (result.columns[stage]) continue;
    if (next[stage].some((d) => placed.has(d.id))) next[stage] = renumber(next[stage].filter((d) => !placed.has(d.id)));
  }
  return next;
}
