import { Check } from "lucide-react";
import { Chip } from "../components/Chip";
import { formatShortDate } from "../lib/dates";

/** A6: grey when upcoming, Raspberry with "Overdue" when overdue, and ticked when done. */
export function FollowUpChip({ date, done, today }: { date: string; done: boolean; today: string }) {
  const label = `Follow up ${formatShortDate(date, today)}`;
  if (done) {
    return (
      <Chip tone="done">
        <Check size={12} aria-hidden="true" />
        {label}
        <span className="visually-hidden">, done</span>
      </Chip>
    );
  }
  if (date < today) return <Chip tone="overdue">{label} · Overdue</Chip>;
  return <Chip tone="grey">{label}</Chip>;
}
