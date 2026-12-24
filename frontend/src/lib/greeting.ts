// The dashboard's one-line summary (H1).

export function greeting(hour: number): string {
  if (hour < 12) return "Good morning.";
  if (hour < 18) return "Good afternoon.";
  return "Good evening.";
}

export type SummaryPart = { text: string; alert: boolean };

/** "6 follow-ups overdue and 4 deals running late." or "Nothing overdue. Here's where sales stand." */
export function summaryParts(overdue: number, late: number): SummaryPart[] {
  const parts: SummaryPart[] = [];
  if (overdue > 0)
    parts.push({ text: `${overdue} ${overdue === 1 ? "follow-up" : "follow-ups"} overdue`, alert: true });
  if (late > 0) parts.push({ text: `${late} ${late === 1 ? "deal" : "deals"} running late`, alert: true });
  if (parts.length === 0) return [{ text: "Nothing overdue. Here's where sales stand.", alert: false }];
  if (parts.length === 2)
    return [parts[0], { text: " and ", alert: false }, { ...parts[1], text: `${parts[1].text}.` }];
  return [{ ...parts[0], text: `${parts[0].text}.` }];
}

export function summaryText(overdue: number, late: number): string {
  return summaryParts(overdue, late)
    .map((p) => p.text)
    .join("");
}
