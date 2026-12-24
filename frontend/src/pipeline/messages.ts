import { STAGE_LABELS, type MoveResult } from "../api/types";

/** P8: what else changed after a deal lands on Won or Lost. Null for other moves. */
export function closedMessage(changed: MoveResult["changed"], today: string): string | null {
  if (changed.stage !== "won" && changed.stage !== "lost") return null;
  const parts: string[] = [];
  if (changed.close_date)
    parts.push(changed.close_date === today ? "close date set to today" : `close date set to ${changed.close_date}`);
  if (changed.probability !== undefined) parts.push(`probability ${changed.probability}%`);
  const detail = parts.join(", ");
  const sentence = detail ? ` ${detail.charAt(0).toUpperCase()}${detail.slice(1)}.` : "";
  return `Marked as ${STAGE_LABELS[changed.stage]}.${sentence}`;
}
