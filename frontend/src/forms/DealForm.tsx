import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { useContacts, useDeal, useMeta, useOrganizations } from "../api/queries";
import { STAGE_LABELS, type ContactRow, type DealRow, type Meta, type OrganizationRow, type Stage } from "../api/types";
import { FormPanel, formStyles } from "../components/FormPanel";
import { LoadFailed, Loading } from "../components/LoadFailed";
import { RecordPicker, type PickerOption } from "../components/RecordPicker";
import ui from "../components/ui.module.css";
import { api, cents } from "../lib/api";
import { centsToDollars, dollarsToCents } from "../lib/money";
import { useToday } from "../lib/useToday";
import { AddOrganizationForm } from "./AddOrganizationForm";
import { described, Field, FormError, useSave } from "./shared";

const STAGE_KEYS = ["new", "qualified", "proposal", "negotiation", "won", "lost"] as const;
const isClosed = (stage: Stage) => stage === "won" || stage === "lost";

export function dealSchema(today: string) {
  return z
    .object({
      name: z.string().trim().min(1, "Enter a name."),
      organization_id: z
        .number()
        .nullable()
        .refine((v) => v !== null, "Choose an organization."),
      main_contact_id: z.number().nullable(),
      stage: z.enum(STAGE_KEYS, { error: "Choose a stage." }),
      value: z.string().superRefine((text, ctx) => {
        if (/^\s*\$?[\d,]+\.\d{3,}\s*$/.test(text))
          ctx.addIssue({ code: "custom", message: "Enter the value with no more than two decimal places." });
        else if (dollarsToCents(text) === null)
          ctx.addIssue({ code: "custom", message: "Enter a value of $0 or more." });
      }),
      probability: z
        .string()
        .refine((v) => /^\s*\d{1,3}\s*$/.test(v) && Number(v) <= 100, "Enter a whole number from 0 to 100."),
      close_date: z.string().min(1, "Choose a close date."),
    })
    .superRefine((values, ctx) => {
      // F6: a won or lost deal's close date can't be after today.
      if (isClosed(values.stage) && values.close_date > today) {
        ctx.addIssue({ code: "custom", path: ["close_date"], message: "A won or lost deal can't close after today." });
      }
    });
}

export type DealValues = z.input<ReturnType<typeof dealSchema>>;

type Defaults = { stage?: Stage; organization_id?: number; main_contact_id?: number };

export default function DealForm({ id, defaults, onClose }: { id?: number; defaults?: Defaults; onClose: () => void }) {
  const today = useToday();
  const meta = useMeta();
  const organizations = useOrganizations();
  const contacts = useContacts();
  const existing = useDeal(id);
  const editing = id !== undefined;
  const title = editing ? "Edit deal" : "Add deal";
  const needed = [meta, organizations, contacts, ...(editing ? [existing] : [])];

  // F11: a form that can't read the lists it needs says so, and doesn't open with an empty picker.
  if (needed.some((q) => q.isError)) {
    return (
      <FormPanel title={title} onClose={onClose}>
        <LoadFailed what="what this form needs" onRetry={() => needed.forEach((q) => q.isError && void q.refetch())} />
      </FormPanel>
    );
  }
  if (!meta.data || !organizations.data || !contacts.data || (editing && !existing.data)) {
    return (
      <FormPanel title={title} onClose={onClose}>
        <Loading />
      </FormPanel>
    );
  }

  return (
    <DealFormBody
      id={id}
      title={title}
      deal={existing.data}
      defaults={defaults}
      meta={meta.data}
      organizations={organizations.data}
      contacts={contacts.data}
      today={today}
      onClose={onClose}
    />
  );
}

function editValues(deal: DealRow): DealValues {
  return {
    name: deal.name,
    organization_id: deal.organization_id,
    main_contact_id: deal.main_contact_id,
    stage: deal.stage,
    value: centsToDollars(cents(deal.value)),
    probability: String(deal.probability),
    close_date: deal.close_date,
  };
}

/** A new deal starts with the usual probability for its stage, and today if it starts Won or Lost. */
function newValues(defaults: Defaults | undefined, usual: Record<Stage, number>, today: string): DealValues {
  const stage = defaults?.stage ?? "new";
  return {
    name: "",
    organization_id: defaults?.organization_id ?? null,
    main_contact_id: defaults?.main_contact_id ?? null,
    stage,
    value: "",
    probability: String(usual[stage]),
    close_date: isClosed(stage) ? today : "",
  };
}

function dealBody(values: DealValues) {
  return {
    name: values.name.trim(),
    organization_id: values.organization_id,
    main_contact_id: values.main_contact_id,
    stage: values.stage,
    value: centsToDollars(dollarsToCents(values.value) ?? 0),
    probability: Number(values.probability),
    close_date: values.close_date,
  };
}

export function DealFormBody({
  id,
  title,
  deal,
  defaults,
  meta,
  organizations,
  contacts,
  today,
  onClose,
}: {
  id?: number;
  title: string;
  deal?: DealRow;
  defaults?: Defaults;
  meta: Meta;
  organizations: OrganizationRow[];
  contacts: ContactRow[];
  today: string;
  onClose: () => void;
}) {
  const usual = useMemo(
    () => Object.fromEntries(meta.stages.map((s) => [s.key, s.probability])) as Record<Stage, number>,
    [meta],
  );
  const schema = useMemo(() => dealSchema(today), [today]);
  const form = useForm<DealValues>({
    resolver: zodResolver(schema),
    defaultValues: deal ? editValues(deal) : newValues(defaults, usual, today),
  });
  const { register, control, formState, setValue, getValues } = form;
  const errors = formState.errors;
  const { save, saving, formError } = useSave("deal", form.setError);
  const [creating, setCreating] = useState<string | null>(null);
  const [added, setAdded] = useState<PickerOption[]>([]);

  const organizationId = useWatch({ control, name: "organization_id" });
  const organizationOptions: PickerOption[] = [
    ...organizations.map((o) => ({ id: o.id, name: o.name, hint: o.industry })),
    ...added.filter((a) => !organizations.some((o) => o.id === a.id)),
  ];
  const chosenOrg = organizationOptions.find((o) => o.id === organizationId);

  // F4: the chosen organization's contacts come first, but anyone can be the main contact.
  const contactOptions: PickerOption[] = useMemo(() => {
    const option = (c: ContactRow, group?: string) => ({ id: c.id, name: c.name, hint: c.organization_name, group });
    if (!chosenOrg) return contacts.map((c) => option(c));
    const theirs = contacts.filter((c) => c.organization_id === chosenOrg.id);
    const others = contacts.filter((c) => c.organization_id !== chosenOrg.id);
    return [...theirs.map((c) => option(c, `At ${chosenOrg.name}`)), ...others.map((c) => option(c, "Other contacts"))];
  }, [contacts, chosenOrg]);

  const stageField = register("stage", {
    // F7: the new usual probability, and today for Won or Lost, straight away. Both can be overtyped.
    onChange: (event) => {
      const stage = event.target.value as Stage;
      setValue("probability", String(usual[stage]), { shouldValidate: formState.isSubmitted });
      if (isClosed(stage)) setValue("close_date", today, { shouldValidate: formState.isSubmitted });
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    const body = dealBody(values);
    return save(
      () =>
        id === undefined
          ? api<DealRow>("/deals", { method: "POST", body })
          : api<DealRow>(`/deals/${id}`, { method: "PATCH", body }),
      onClose,
    );
  });

  return (
    <FormPanel
      title={title}
      onClose={onClose}
      onSubmit={onSubmit}
      footer={
        <>
          <button type="submit" className={`${ui.button} ${ui.primary}`} disabled={saving}>
            Save deal
          </button>
          <button type="button" className={ui.button} onClick={onClose}>
            Cancel
          </button>
        </>
      }
    >
      <FormError message={formError} />
      <Field id="deal-name" label="Name" error={errors.name?.message}>
        <input
          className={ui.input}
          autoComplete="off"
          {...described("deal-name", errors.name?.message)}
          {...register("name")}
        />
      </Field>
      <Field id="deal-organization" label="Organization" error={errors.organization_id?.message}>
        <Controller
          control={control}
          name="organization_id"
          render={({ field }) => (
            <RecordPicker
              id="deal-organization"
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              options={organizationOptions}
              placeholder="Choose an organization"
              searchLabel="Search organizations"
              onCreate={setCreating}
              invalid={Boolean(errors.organization_id)}
              describedBy={errors.organization_id ? "deal-organization-error" : undefined}
            />
          )}
        />
      </Field>
      <Field id="deal-contact" label="Main contact" hint="optional">
        <Controller
          control={control}
          name="main_contact_id"
          render={({ field }) => (
            <RecordPicker
              id="deal-contact"
              value={field.value}
              onChange={(contactId) => {
                field.onChange(contactId);
                // F4: choosing a contact first fills in their organization if it's still blank.
                const contact = contacts.find((c) => c.id === contactId);
                if (contact?.organization_id && getValues("organization_id") === null) {
                  setValue("organization_id", contact.organization_id, { shouldValidate: formState.isSubmitted });
                }
              }}
              onBlur={field.onBlur}
              options={contactOptions}
              placeholder="No main contact"
              noneLabel="No main contact"
              searchLabel="Search contacts"
            />
          )}
        />
      </Field>
      <Field id="deal-stage" label="Stage" error={errors.stage?.message}>
        <select className={ui.input} {...described("deal-stage", errors.stage?.message)} {...stageField}>
          {meta.stages.map((s) => (
            <option key={s.key} value={s.key}>
              {STAGE_LABELS[s.key]}
            </option>
          ))}
        </select>
      </Field>
      <div className={formStyles.row}>
        <Field id="deal-value" label="Value (USD)" error={errors.value?.message}>
          <input
            className={`${ui.input} mono`}
            inputMode="decimal"
            placeholder="0"
            {...described("deal-value", errors.value?.message)}
            {...register("value")}
          />
        </Field>
        <Field id="deal-probability" label="Probability (%)" error={errors.probability?.message}>
          <input
            className={`${ui.input} mono`}
            inputMode="numeric"
            {...described("deal-probability", errors.probability?.message)}
            {...register("probability")}
          />
        </Field>
      </div>
      <Field id="deal-close" label="Close date" error={errors.close_date?.message}>
        <input
          className={`${ui.input} mono`}
          type="date"
          {...described("deal-close", errors.close_date?.message)}
          {...register("close_date")}
        />
      </Field>
      {creating !== null && (
        <AddOrganizationForm
          name={creating}
          onClose={() => setCreating(null)}
          onSaved={(org) => {
            setAdded((list) => [...list, { id: org.id, name: org.name, hint: org.industry }]);
            setValue("organization_id", org.id, { shouldValidate: true });
          }}
        />
      )}
    </FormPanel>
  );
}
