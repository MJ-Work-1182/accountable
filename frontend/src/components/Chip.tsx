import type { ReactNode } from "react";
import { STAGE_LABELS, STATUS_LABELS, type Stage, type Status } from "../api/types";
import styles from "./Chip.module.css";

export function Chip({ tone, children, title }: { tone: keyof typeof styles; children: ReactNode; title?: string }) {
  return (
    <span className={`${styles.chip} ${styles[tone]}`} title={title}>
      {children}
    </span>
  );
}

/** A stage's name always sits beside its color. */
export function StageChip({ stage }: { stage: Stage }) {
  return <Chip tone={stage}>{STAGE_LABELS[stage]}</Chip>;
}

const STATUS_TONES: Record<Status, keyof typeof styles> = {
  lead: "lead",
  qualified: "statusQualified",
  customer: "customer",
};

export function StatusChip({ status }: { status: Status }) {
  return <Chip tone={STATUS_TONES[status]}>{STATUS_LABELS[status]}</Chip>;
}

export function LateChip() {
  return <Chip tone="late">Late</Chip>;
}
