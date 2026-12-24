import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { MOVE_DEAL_KEY } from "../api/queries";
import { STAGE_LABELS, STAGES, type DealRow, type MoveResult, type Pipeline, type Stage } from "../api/types";
import { api } from "../lib/api";
import { CardBody } from "./DealCard";
import { Column } from "./Column";
import { closedMessage } from "./messages";
import styles from "./Pipeline.module.css";
import { applyMoveResult, carryDeal, findDeal, moveDeal, undoMove, type Place } from "./reorder";
import { columnTotals, type Board as BoardData } from "./totals";

const COLUMN_PREFIX = "column-";

/** The column a drop target belongs to: a column itself, or the column of the card under the pointer. */
function stageOf(board: BoardData, overId: UniqueIdentifier): Stage | null {
  if (typeof overId === "string" && overId.startsWith(COLUMN_PREFIX))
    return overId.slice(COLUMN_PREFIX.length) as Stage;
  return findDeal(board, Number(overId))?.stage ?? null;
}

/** Where a card would land if dropped now. The card has already been carried into the column it's over. */
export function dropPlace(board: BoardData, id: number, overId: UniqueIdentifier | null): Place | null {
  const from = findDeal(board, id);
  if (!from) return null;
  if (overId === null) return { stage: from.stage, index: from.index };
  const stage = stageOf(board, overId);
  if (!stage) return { stage: from.stage, index: from.index };
  const overIndex = typeof overId === "number" ? board[stage].findIndex((d) => d.id === overId) : -1;
  if (stage !== from.stage) return { stage, index: overIndex === -1 ? board[stage].length : overIndex };
  return { stage, index: overIndex === -1 ? from.index : overIndex };
}

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export function Board({ board, usual, today }: { board: BoardData; usual: Record<Stage, number>; today: string }) {
  const queryClient = useQueryClient();
  const [dragging, setDragging] = useState<BoardData | null>(null);
  const [activeId, setActiveId] = useState<number | null>(null);
  // Refs as well as state: dnd-kit's announcements read them between renders.
  const dragRef = useRef<BoardData | null>(null);
  const startRef = useRef<BoardData | null>(null);
  // Set when a move fails, until the board has been refetched.
  const refetchBoard = useRef(false);
  const move = useMutation({
    mutationKey: MOVE_DEAL_KEY,
    mutationFn: ({ id, to }: { id: number; to: Place }) =>
      api<MoveResult>(`/deals/${id}/move`, { method: "POST", body: { stage: to.stage, index: to.index } }),
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      // Space picks a card up; Enter is left free to open the deal (P9).
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] },
    }),
  );

  const shown = dragging ?? board;
  // Figures come from the saved board, so they change when a card lands, not while it hovers (P4).
  const totals = useMemo(
    () =>
      Object.fromEntries(STAGES.map((s) => [s, columnTotals(board[s])])) as Record<
        Stage,
        ReturnType<typeof columnTotals>
      >,
    [board],
  );

  function carry(next: BoardData) {
    dragRef.current = next;
    setDragging(next);
  }

  function onDragStart({ active }: DragStartEvent) {
    void queryClient.cancelQueries({ queryKey: ["pipeline"] });
    startRef.current = board;
    carry(board);
    setActiveId(Number(active.id));
  }

  function onDragOver({ active, over }: DragOverEvent) {
    const current = dragRef.current;
    if (!over || !current) return;
    const id = Number(active.id);
    const from = findDeal(current, id);
    const stage = stageOf(current, over.id);
    if (!from || !stage || from.stage === stage) return;
    let index = current[stage].length;
    if (typeof over.id === "number") {
      const overIndex = current[stage].findIndex((d) => d.id === over.id);
      const rect = active.rect.current.translated;
      const below = rect !== null && rect.top + rect.height / 2 > over.rect.top + over.rect.height / 2;
      if (overIndex !== -1) index = overIndex + (below ? 1 : 0);
    }
    carry(carryDeal(current, id, { stage, index }));
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const current = dragRef.current;
    const start = startRef.current;
    setDragging(null);
    setActiveId(null);
    if (!current || !start) return;
    const id = Number(active.id);
    const from = findDeal(start, id);
    const to = over ? dropPlace(current, id, over.id) : null;
    if (!from || !to || (to.stage === from.stage && to.index === from.index)) return;
    // A board refetch already on its way would answer from before this move and undo it on screen.
    void queryClient.cancelQueries({ queryKey: ["pipeline"] });
    const base = queryClient.getQueryData<Pipeline>(["pipeline"])?.columns ?? start;
    const original = findDeal(base, id) ?? from;
    queryClient.setQueryData<Pipeline>(["pipeline"], { columns: moveDeal(base, id, to, today, usual) });
    void save(id, to, original);
  }

  async function save(id: number, to: Place, original: Place & { deal: DealRow }) {
    try {
      const result = await move.mutateAsync({ id, to });
      queryClient.setQueryData<Pipeline>(["pipeline"], (old) =>
        old ? { columns: applyMoveResult(old.columns, result) } : old,
      );
      const message = closedMessage(result.changed, today);
      if (message) toast.success(message);
    } catch {
      // Only this card goes back. Another move still being saved stays where it was dropped.
      queryClient.setQueryData<Pipeline>(["pipeline"], (old) =>
        old ? { columns: undoMove(old.columns, original) } : old,
      );
      toast.error(`Couldn't move ${original.deal.name}, so it's back where it was.`);
      refetchBoard.current = true;
    }
    // Other screens refetch now. After a failure the board refetches too, but only once no
    // other move is still being saved, so an answer from before that move can't undo it.
    const reloadBoard = refetchBoard.current && queryClient.isMutating({ mutationKey: MOVE_DEAL_KEY }) === 0;
    if (reloadBoard) refetchBoard.current = false;
    await queryClient.invalidateQueries({ predicate: (q) => reloadBoard || q.queryKey[0] !== "pipeline" });
  }

  function onDragCancel() {
    setDragging(null);
    setActiveId(null);
  }

  // P9: a screen reader hears where the card is.
  const announcements: Announcements = {
    onDragStart: ({ active }) => {
      const place = findDeal(board, Number(active.id));
      return place ? `Picked up ${place.deal.name}. It's in ${placeText(board, Number(active.id), null)}.` : undefined;
    },
    onDragOver: ({ active, over }) => {
      const current = dragRef.current ?? board;
      const name = findDeal(current, Number(active.id))?.deal.name;
      if (!name) return undefined;
      // Just picked up and still over its own place: the pick-up message says it already.
      if (over && over.id === active.id && current === startRef.current) return undefined;
      return over ? `${name} is in ${placeText(current, Number(active.id), over.id)}.` : `${name} isn't over a column.`;
    },
    onDragEnd: ({ active, over }) => {
      const current = dragRef.current ?? board;
      const name = findDeal(current, Number(active.id))?.deal.name;
      if (!name) return undefined;
      return over
        ? `${name} dropped in ${placeText(current, Number(active.id), over.id)}.`
        : `${name} is back where it was.`;
    },
    onDragCancel: ({ active }) => {
      const start = startRef.current ?? board;
      const name = findDeal(start, Number(active.id))?.deal.name;
      return name
        ? `Moving ${name} was cancelled. It's back in ${placeText(start, Number(active.id), null)}.`
        : undefined;
    },
  };

  const activeDeal = activeId === null ? null : (findDeal(shown, activeId)?.deal ?? null);

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={onDragCancel}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            "To move this deal, press Space to pick it up, use the arrow keys to move it, then press Space to drop it or Escape to cancel. Press Enter to open it.",
        },
      }}
    >
      <div className={styles.board}>
        {STAGES.map((stage) => (
          <Column key={stage} stage={stage} deals={shown[stage]} totals={totals[stage]} today={today} />
        ))}
      </div>
      <DragOverlay dropAnimation={reducedMotion() ? null : { duration: 150, easing: "ease" }}>
        {activeDeal ? (
          // The tilt sits on an inner element so the measured box stays upright for keyboard moves.
          <div>
            <div className={`${styles.card} ${styles.lifted} ${activeDeal.late ? styles.late : ""}`}>
              <CardBody deal={activeDeal} today={today} />
            </div>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

function placeText(board: BoardData, id: number, overId: UniqueIdentifier | null): string {
  const place = dropPlace(board, id, overId);
  if (!place) return "";
  const column = board[place.stage];
  const size = column.length + (column.some((d) => d.id === id) ? 0 : 1);
  return `${STAGE_LABELS[place.stage]}, position ${place.index + 1} of ${size}`;
}
