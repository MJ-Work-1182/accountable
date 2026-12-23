import { cents } from "../lib/api";
import { formatMoney } from "../lib/money";

/** Money from the server (dollars), shown with its currency in JetBrains Mono. */
export function Money({ dollars, className }: { dollars: number; className?: string }) {
  return <span className={`mono ${className ?? ""}`}>{formatMoney(cents(dollars))}</span>;
}
