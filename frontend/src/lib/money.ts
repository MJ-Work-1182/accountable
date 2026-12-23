// Money is whole cents everywhere, and always shown with its currency.

const wholeDollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const withCents = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 });

/** `$48,000`, and `$48,000.50` only when there are cents. */
export function formatMoney(cents: number): string {
  return cents % 100 === 0 ? wholeDollars.format(cents / 100) : withCents.format(cents / 100);
}

function trimmed(n: number, digits: number): string {
  return String(Number(n.toFixed(digits)));
}

/** Shortened money for chart axes and tight spaces: `$950`, `$40k`, `$1.2M`, `$2.96M`. */
export function formatMoneyShort(cents: number): string {
  const sign = cents < 0 ? "−" : "";
  const dollars = Math.abs(cents) / 100;
  if (dollars >= 1_000_000) return `${sign}$${trimmed(dollars / 1_000_000, 2)}M`;
  if (dollars >= 1_000) return `${sign}$${trimmed(dollars / 1_000, dollars < 10_000 ? 1 : 0)}k`;
  return `${sign}$${Math.round(dollars)}`;
}

/** Value × probability, rounded half up to the nearest cent. Matches `rules.expected_cents`. */
export function expectedCents(valueCents: number, probability: number): number {
  return Math.floor((valueCents * probability + 50) / 100);
}

/** Dollars typed in a form, such as "48,000.5", to cents. Null if it isn't a valid amount. */
export function dollarsToCents(text: string): number | null {
  const cleaned = text.replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [dollars, fraction = ""] = cleaned.split(".");
  return Number(dollars) * 100 + Number(fraction.padEnd(2, "0"));
}

/** Cents to the plain dollars shown in a form field: 4800050 → "48000.50", 4800000 → "48000". */
export function centsToDollars(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}
