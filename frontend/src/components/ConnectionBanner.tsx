import { WifiOff } from "lucide-react";
import { useConnectionLost } from "../lib/api";
import styles from "./States.module.css";

/** N5: shown whenever the backend can't be reached. The app never goes blank. */
export function ConnectionBanner() {
  const lost = useConnectionLost();
  if (!lost) return null;
  return (
    <div className={styles.banner} role="alert">
      <WifiOff size={18} aria-hidden="true" />
      Can't reach Accountable. Check that it's still running.
    </div>
  );
}
