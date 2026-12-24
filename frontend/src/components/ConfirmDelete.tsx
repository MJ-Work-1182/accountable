import { useQueryClient } from "@tanstack/react-query";
import { Dialog } from "radix-ui";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { invalidateAfter, useDeletePreview } from "../api/queries";
import { RECORD_PATHS, type RecordKind } from "../api/types";
import { api } from "../lib/api";
import styles from "./ConfirmDelete.module.css";
import ui from "./ui.module.css";

type DeleteKind = RecordKind | "activity";

export type DeleteRequest = {
  kind: DeleteKind;
  id: number;
  /** For activities, which have no preview: "Delete this call from 12 Dec 2026? This can't be undone." */
  message?: string;
  onDeleted?: () => void;
};

const Context = createContext<{ askDelete: (request: DeleteRequest) => void } | null>(null);

export function useDelete() {
  const value = useContext(Context);
  if (!value) throw new Error("useDelete needs a DeleteProvider");
  return value;
}

const NOUNS: Record<DeleteKind, string> = {
  organization: "organization",
  contact: "contact",
  deal: "deal",
  activity: "activity",
};
const PATHS: Record<DeleteKind, string> = { ...RECORD_PATHS, activity: "activities" };

export function DeleteProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<DeleteRequest | null>(null);
  const [version, setVersion] = useState(0);
  const askDelete = useCallback((next: DeleteRequest) => {
    setRequest(next);
    setVersion((v) => v + 1);
  }, []);
  const value = useMemo(() => ({ askDelete }), [askDelete]);
  return (
    <Context.Provider value={value}>
      {children}
      {request && <ConfirmDelete key={version} request={request} onClose={() => setRequest(null)} />}
    </Context.Provider>
  );
}

/** Delete always asks first, with the real counts, and says it can't be undone (D1). */
function ConfirmDelete({ request, onClose }: { request: DeleteRequest; onClose: () => void }) {
  const queryClient = useQueryClient();
  const isRecord = request.kind !== "activity";
  const preview = useDeletePreview(request.kind as RecordKind, isRecord ? request.id : null);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const once = useRef(false);
  const noun = NOUNS[request.kind];
  const label = `Delete ${noun}`;

  let message: string | null = request.message ?? null;
  let canDelete = !isRecord;
  if (isRecord) {
    if (preview.data) {
      message = preview.data.message;
      canDelete = preview.data.can_delete !== false;
    } else if (preview.isError) {
      message = `Couldn't check what deleting this ${noun} would affect, so it can't be deleted right now. Try again in a moment.`;
    }
  }

  async function confirm() {
    if (once.current) return;
    once.current = true;
    setDeleting(true);
    setError(null);
    try {
      await api(`/${PATHS[request.kind]}/${request.id}`, { method: "DELETE" });
      toast.success(`${noun[0].toUpperCase()}${noun.slice(1)} deleted.`);
      onClose();
      request.onDeleted?.();
      await invalidateAfter(queryClient, { kind: request.kind, id: request.id });
    } catch (failure) {
      once.current = false;
      setDeleting(false);
      setError(failure instanceof Error ? failure.message : `Couldn't delete the ${noun}. Try again.`);
    }
  }

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.dialog} role="alertdialog">
          <Dialog.Title className={styles.title}>
            {canDelete || !message ? label : `This ${noun} can't be deleted`}
          </Dialog.Title>
          <Dialog.Description className={styles.message}>{message ?? "Checking what this affects…"}</Dialog.Description>
          {error && (
            <p className={ui.error} role="alert">
              {error}
            </p>
          )}
          <div className={styles.actions}>
            {canDelete && message ? (
              <>
                <Dialog.Close className={ui.button}>Cancel</Dialog.Close>
                <button type="button" className={`${ui.button} ${ui.danger}`} onClick={confirm} disabled={deleting}>
                  {label}
                </button>
              </>
            ) : (
              <Dialog.Close className={ui.button}>Close</Dialog.Close>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
