import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { Activity } from "../api/types";
import ui from "../components/ui.module.css";
import { activityBody, activitySchema, TypePicker, type ActivityValues } from "../forms/ActivityForm";
import { described, Field, FormError } from "../forms/shared";
import { api, ApiError } from "../lib/api";
import { toLocalInput } from "../lib/dates";
import styles from "./Timeline.module.css";

function fresh(type: ActivityValues["type"] = "note"): ActivityValues {
  return { type, description: "", occurred_at: toLocalInput(new Date()), follow_up_date: "", follow_up_done: false };
}

/** A1: the Log activity form at the top of every contact and deal timeline. */
export function LogActivity({ kind, id }: { kind: "contact" | "deal"; id: number }) {
  const queryClient = useQueryClient();
  const form = useForm<ActivityValues>({ resolver: zodResolver(activitySchema), defaultValues: fresh() });
  const { register, control, formState, reset, setError } = form;
  const errors = formState.errors;
  const busy = useRef(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const prefix = `log-${kind}`;

  async function log(values: ActivityValues) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setFormError(null);
    try {
      await api<Activity>("/activities", { method: "POST", body: { ...activityBody(values), [`${kind}_id`]: id } });
      toast.success("Activity logged.");
      reset(fresh(values.type));
      await queryClient.invalidateQueries();
    } catch (error) {
      const fields = error instanceof ApiError ? Object.entries(error.fields) : [];
      fields.forEach(([field, message]) => setError(field as keyof ActivityValues, { type: "server", message }));
      if (!fields.length)
        setFormError(`Couldn't log the activity. ${error instanceof ApiError ? error.message : "Try again."}`);
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  // Wrapped at submit time, not during render, because `log` reads a ref.
  const onSubmit = (event: FormEvent<HTMLFormElement>) => form.handleSubmit(log)(event);

  return (
    <form className={styles.log} onSubmit={onSubmit} noValidate aria-label="Log activity">
      <FormError message={formError} />
      <TypePicker control={control} idPrefix={prefix} />
      <Field id={`${prefix}-description`} label="What happened?" error={errors.description?.message}>
        <textarea
          className={ui.input}
          rows={2}
          {...described(`${prefix}-description`, errors.description?.message)}
          {...register("description")}
        />
      </Field>
      <div className={styles.logRow}>
        <Field id={`${prefix}-when`} label="When" error={errors.occurred_at?.message}>
          <input
            className={`${ui.input} mono`}
            type="datetime-local"
            {...described(`${prefix}-when`, errors.occurred_at?.message)}
            {...register("occurred_at")}
          />
        </Field>
        <Field id={`${prefix}-follow-up`} label="Follow up" hint="optional">
          <input
            className={`${ui.input} mono`}
            type="date"
            {...described(`${prefix}-follow-up`)}
            {...register("follow_up_date")}
          />
        </Field>
        <div className={styles.grow} />
        <button type="submit" className={`${ui.button} ${ui.primary}`} disabled={saving}>
          Log activity
        </button>
      </div>
    </form>
  );
}
