import { RotateCw } from "lucide-react";
import ui from "./ui.module.css";
import styles from "./States.module.css";

/** A failed read says so and offers Try again. What's already showing stays (N6). */
export function LoadFailed({ onRetry, what = "this" }: { onRetry: () => void; what?: string }) {
  return (
    <div className={styles.failed} role="alert">
      <p>Couldn't load {what}. Try again.</p>
      <button type="button" className={`${ui.button} ${ui.small}`} onClick={onRetry}>
        <RotateCw size={15} aria-hidden="true" />
        Try again
      </button>
    </div>
  );
}

export function Loading() {
  return (
    <p className={styles.loading} aria-live="polite">
      Loading…
    </p>
  );
}
