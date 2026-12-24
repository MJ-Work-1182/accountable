import { zodResolver } from "@hookform/resolvers/zod";
import { Mail, Phone, StickyNote } from "lucide-react";
import { ToggleGroup } from "radix-ui";
import { Controller, useForm, useWatch, type Control } from "react-hook-form";
import { z } from "zod";
import { TYPE_LABELS, type Activity, type ActivityType, type TimelineEntry } from "../api/types";
import { FormPanel, formStyles } from "../components/FormPanel";
import ui from "../components/ui.module.css";
import { api } from "../lib/api";
import { toLocalInput } from "../lib/dates";
import { described, Field, FormError, useSave } from "./shared";

export const TYPE_ICONS = { note: StickyNote, call: Phone, email: Mail } as const;

export const activitySchema = z.object({
  type: z.enum(["note", "call", "email"]),
  description: z.string().trim().min(1, "Describe what happened."),
  occurred_at: z.string().min(1, "Enter when it happened."),
  follow_up_date: z.string(),
  follow_up_done: z.boolean(),
});

export type ActivityValues = z.infer<typeof activitySchema>;

/** Form values to the request body. `occurred_at` is typed in local time and sent in UTC. */
export function activityBody(values: ActivityValues) {
  return {
    type: values.type,
    description: values.description.trim(),
    occurred_at: new Date(values.occurred_at).toISOString(),
    follow_up_date: values.follow_up_date || null,
    follow_up_done: values.follow_up_date ? values.follow_up_done : false,
  };
}

/** Note, Call or Email, as segments. */
export function TypePicker({ control, idPrefix }: { control: Control<ActivityValues>; idPrefix: string }) {
  return (
    <Controller
      control={control}
      name="type"
      render={({ field }) => (
        <ToggleGroup.Root
          type="single"
          className={ui.segments}
          value={field.value}
          onValueChange={(value) => value && field.onChange(value as ActivityType)}
          aria-label="Type"
          id={`${idPrefix}-type`}
        >
          {(["note", "call", "email"] as const).map((type) => {
            const Icon = TYPE_ICONS[type];
            return (
              <ToggleGroup.Item key={type} value={type} className={ui.segment}>
                <Icon size={14} aria-hidden="true" />
                {TYPE_LABELS[type]}
              </ToggleGroup.Item>
            );
          })}
        </ToggleGroup.Root>
      )}
    />
  );
}

export default function ActivityForm({ entry, onClose }: { entry: TimelineEntry; onClose: () => void }) {
  const form = useForm<ActivityValues>({
    resolver: zodResolver(activitySchema),
    defaultValues: {
      type: entry.type ?? "note",
      description: entry.description,
      occurred_at: toLocalInput(new Date(entry.at)),
      follow_up_date: entry.follow_up_date ?? "",
      follow_up_done: entry.follow_up_done,
    },
  });
  const { register, control, formState } = form;
  const errors = formState.errors;
  const { save, saving, formError } = useSave("activity", form.setError);
  const hasFollowUp = Boolean(useWatch({ control, name: "follow_up_date" }));

  const onSubmit = form.handleSubmit((values) =>
    save(() => api<Activity>(`/activities/${entry.id}`, { method: "PATCH", body: activityBody(values) }), onClose),
  );

  return (
    <FormPanel
      title="Edit activity"
      onClose={onClose}
      onSubmit={onSubmit}
      footer={
        <>
          <button type="submit" className={`${ui.button} ${ui.primary}`} disabled={saving}>
            Save activity
          </button>
          <button type="button" className={ui.button} onClick={onClose}>
            Cancel
          </button>
        </>
      }
    >
      <FormError message={formError} />
      <div className={ui.field}>
        <span className={ui.label}>Type</span>
        <TypePicker control={control} idPrefix="edit-activity" />
      </div>
      <Field id="edit-activity-description" label="What happened" error={errors.description?.message}>
        <textarea
          className={ui.input}
          rows={3}
          {...described("edit-activity-description", errors.description?.message)}
          {...register("description")}
        />
      </Field>
      <div className={formStyles.row}>
        <Field id="edit-activity-when" label="When" error={errors.occurred_at?.message}>
          <input
            className={`${ui.input} mono`}
            type="datetime-local"
            {...described("edit-activity-when", errors.occurred_at?.message)}
            {...register("occurred_at")}
          />
        </Field>
        <Field id="edit-activity-follow-up" label="Follow up" hint="optional">
          <input
            className={`${ui.input} mono`}
            type="date"
            {...described("edit-activity-follow-up")}
            {...register("follow_up_date")}
          />
        </Field>
      </div>
      {hasFollowUp && (
        <label className={ui.label} style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input type="checkbox" {...register("follow_up_done")} />
          Follow-up done
        </label>
      )}
    </FormPanel>
  );
}
