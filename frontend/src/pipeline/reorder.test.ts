import { describe, expect, it } from "vitest";
import type { DealRow, MoveResult, Stage } from "../api/types";
import { applyMoveResult, carryDeal, moveDeal, undoMove } from "./reorder";
import type { Board } from "./totals";

const TODAY = "2026-06-17";
const USUAL: Record<Stage, number> = { new: 10, qualified: 25, proposal: 50, negotiation: 75, won: 100, lost: 0 };

function deal(id: number, stage: Stage, position: number, extra: Partial<DealRow> = {}): DealRow {
  return {
    id,
    name: `Deal ${id}`,
    organization_id: 1,
    organization_name: "Org",
    main_contact_id: null,
    main_contact_name: null,
    stage,
    value: 1000,
    probability: USUAL[stage],
    expected: (1000 * USUAL[stage]) / 100,
    close_date: "2026-08-01",
    late: false,
    position,
    created_at: "2026-01-01T00:00:00Z",
    ...extra,
  };
}

function makeBoard(): Board {
  return {
    new: [deal(1, "new", 0), deal(2, "new", 1), deal(3, "new", 2)],
    qualified: [deal(4, "qualified", 0), deal(5, "qualified", 1)],
    proposal: [],
    negotiation: [],
    won: [deal(6, "won", 0, { close_date: "2026-05-01", expected: null })],
    lost: [],
  };
}

const ids = (deals: DealRow[]) => deals.map((d) => d.id);
const positions = (deals: DealRow[]) => deals.map((d) => d.position);

describe("moveDeal within a column", () => {
  it("moves a card down and renumbers from 0", () => {
    const next = moveDeal(makeBoard(), 1, { stage: "new", index: 2 }, TODAY, USUAL);
    expect(ids(next.new)).toEqual([2, 3, 1]);
    expect(positions(next.new)).toEqual([0, 1, 2]);
  });

  it("moves a card to the top", () => {
    const next = moveDeal(makeBoard(), 3, { stage: "new", index: 0 }, TODAY, USUAL);
    expect(ids(next.new)).toEqual([3, 1, 2]);
  });

  it("keeps probability and close date (S1, same column)", () => {
    const start = makeBoard();
    start.new[0] = { ...start.new[0], probability: 33 };
    const moved = moveDeal(start, 1, { stage: "new", index: 1 }, TODAY, USUAL).new[1];
    expect(moved.probability).toBe(33);
    expect(moved.close_date).toBe("2026-08-01");
  });
});

describe("moveDeal between columns", () => {
  it("places the card where it was dropped and renumbers both columns", () => {
    const next = moveDeal(makeBoard(), 2, { stage: "qualified", index: 1 }, TODAY, USUAL);
    expect(ids(next.new)).toEqual([1, 3]);
    expect(positions(next.new)).toEqual([0, 1]);
    expect(ids(next.qualified)).toEqual([4, 2, 5]);
    expect(positions(next.qualified)).toEqual([0, 1, 2]);
  });

  it("follows S1 for an open stage", () => {
    const moved = moveDeal(makeBoard(), 2, { stage: "proposal", index: 0 }, TODAY, USUAL).proposal[0];
    expect(moved.stage).toBe("proposal");
    expect(moved.probability).toBe(50);
    expect(moved.expected).toBe(500);
    expect(moved.close_date).toBe("2026-08-01");
  });

  it("sets 100% and today's date on Won", () => {
    const moved = moveDeal(makeBoard(), 2, { stage: "won", index: 0 }, TODAY, USUAL).won[0];
    expect(moved).toMatchObject({ stage: "won", probability: 100, close_date: TODAY, expected: null, late: false });
  });

  it("sets 0% and today's date on Lost", () => {
    const moved = moveDeal(makeBoard(), 2, { stage: "lost", index: 0 }, TODAY, USUAL).lost[0];
    expect(moved).toMatchObject({ stage: "lost", probability: 0, close_date: TODAY });
  });

  it("keeps a reopened deal's close date, so it's late", () => {
    const moved = moveDeal(makeBoard(), 6, { stage: "negotiation", index: 0 }, TODAY, USUAL).negotiation[0];
    expect(moved).toMatchObject({ probability: 75, close_date: "2026-05-01", late: true });
  });

  it("goes to the end when dropped past the last card", () => {
    const next = moveDeal(makeBoard(), 1, { stage: "qualified", index: 99 }, TODAY, USUAL);
    expect(ids(next.qualified)).toEqual([4, 5, 1]);
  });
});

describe("rollback", () => {
  it("leaves the board it was given untouched, so putting it back restores the exact order", () => {
    const start = makeBoard();
    const before = JSON.stringify(start);
    const moved = moveDeal(start, 2, { stage: "won", index: 0 }, TODAY, USUAL);
    expect(moved).not.toBe(start);
    expect(JSON.stringify(start)).toBe(before);
    expect(ids(start.new)).toEqual([1, 2, 3]);
    expect(ids(start.won)).toEqual([6]);
  });

  it("carrying a card during a drag doesn't change it", () => {
    const start = makeBoard();
    const carried = carryDeal(start, 2, { stage: "proposal", index: 0 });
    expect(carried.proposal[0]).toBe(start.new[1]);
    expect(ids(start.new)).toEqual([1, 2, 3]);
  });
});

describe("undoMove", () => {
  const placeOf = (board: Board, id: number) => {
    for (const stage of Object.keys(board) as Stage[]) {
      const index = board[stage].findIndex((d) => d.id === id);
      if (index !== -1) return { stage, index, deal: board[stage][index] };
    }
    throw new Error(`deal ${id} isn't on the board`);
  };

  it("puts a card moved to another column back exactly as it was", () => {
    const start = makeBoard();
    const moved = moveDeal(start, 2, { stage: "won", index: 0 }, TODAY, USUAL);
    const undone = undoMove(moved, placeOf(start, 2));
    expect(undone).toEqual(start);
  });

  it("puts a card moved within its column back in its old place", () => {
    const start = makeBoard();
    const moved = moveDeal(start, 1, { stage: "new", index: 2 }, TODAY, USUAL);
    const undone = undoMove(moved, placeOf(start, 1));
    expect(ids(undone.new)).toEqual([1, 2, 3]);
    expect(positions(undone.new)).toEqual([0, 1, 2]);
  });

  it("leaves another move that's still being saved where it was dropped", () => {
    const start = makeBoard();
    const first = moveDeal(start, 2, { stage: "won", index: 0 }, TODAY, USUAL);
    const second = moveDeal(first, 4, { stage: "proposal", index: 0 }, TODAY, USUAL);
    // The first move fails while the second is still being saved.
    const undone = undoMove(second, placeOf(start, 2));
    expect(ids(undone.new)).toEqual([1, 2, 3]);
    expect(undone.new[1]).toEqual(start.new[1]);
    expect(ids(undone.won)).toEqual([6]);
    expect(ids(undone.qualified)).toEqual([5]);
    expect(ids(undone.proposal)).toEqual([4]);
    expect(undone.proposal[0].probability).toBe(50);
  });
});

describe("applyMoveResult", () => {
  it("takes the server's copy of the deal and its order for each column", () => {
    const optimistic = moveDeal(makeBoard(), 2, { stage: "won", index: 0 }, TODAY, USUAL);
    const result: MoveResult = {
      deal: deal(2, "won", 1, { probability: 100, close_date: TODAY, expected: null }),
      changed: { stage: "won", probability: 100, close_date: TODAY },
      columns: { new: [1, 3], won: [6, 2] },
    };
    const next = applyMoveResult(optimistic, result);
    expect(ids(next.won)).toEqual([6, 2]);
    expect(positions(next.won)).toEqual([0, 1]);
    expect(ids(next.new)).toEqual([1, 3]);
    expect(next.won[1]).toEqual(result.deal);
  });
});
