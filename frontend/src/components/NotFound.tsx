import { Link } from "react-router";
import type { RecordKind } from "../api/types";
import { RECORD_PATHS } from "../api/types";
import styles from "./States.module.css";

const SECTION_NAMES: Record<RecordKind, string> = { organization: "Organizations", contact: "Contacts", deal: "Deals" };

/** N4: a record that no longer exists, or an address that couldn't be one. The rail stays. */
export function RecordNotFound({ kind }: { kind: RecordKind }) {
  return (
    <div className={styles.notFound}>
      <h1>This {kind} no longer exists.</h1>
      <Link to={`/${RECORD_PATHS[kind]}`}>Back to {SECTION_NAMES[kind]}</Link>
    </div>
  );
}

export function PageNotFound() {
  return (
    <div className={styles.notFound}>
      <h1>This page doesn't exist.</h1>
      <Link to="/">Go to the Dashboard</Link>
    </div>
  );
}
