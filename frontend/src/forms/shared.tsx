// What the four forms share: a labelled field, saving once, and server errors on the same fields.
import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState, type ReactNode } from "react";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { toast } from "sonner";
import { formStyles } from "../components/FormPanel";
import ui from "../components/ui.module.css";
import { ApiError, ConnectionLost } from "../lib/api";

export function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className={ui.field}>
      <label htmlFor={id} className={ui.label}>
        {label}
        {hint && <span className={ui.hint}> {hint}</span>}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className={ui.error}>
          {error}
        </p>
      )}
    </div>
  );
}

/** Props that tie an input to its label and error message. */
export function described(id: string, error?: string) {
  return {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : undefined,
  } as const;
}

/**
 * Saves once, however quickly the button is pressed (F10). On failure the form stays
 * open with what was typed, server field errors go on the same fields, and the first
 * one gets focus (F2).
 */
export function useSave<T extends FieldValues>(noun: string, setError: UseFormSetError<T>) {
  const queryClient = useQueryClient();
  const busy = useRef(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function save<R>(write: () => Promise<R>, onSaved: (result: R) => void) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setFormError(null);
    try {
      const result = await write();
      toast.success(`${noun[0].toUpperCase()}${noun.slice(1)} saved.`);
      onSaved(result);
      void queryClient.invalidateQueries();
    } catch (error) {
      const fields = error instanceof ApiError ? Object.entries(error.fields) : [];
      fields.forEach(([field, message], index) =>
        setError(field as Path<T>, { type: "server", message }, { shouldFocus: index === 0 }),
      );
      if (fields.length === 0) {
        const reason = error instanceof ApiError && error.status !== 500 ? ` ${error.message}` : "";
        setFormError(
          error instanceof ConnectionLost
            ? `Couldn't save the ${noun}. ${error.message}`
            : `Couldn't save the ${noun}.${reason || " Try again."}`,
        );
      }
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return { save, saving, formError };
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className={formStyles.formError}>
      {message}
    </p>
  );
}
