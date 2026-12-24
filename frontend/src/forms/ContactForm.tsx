import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { useContact, useOrganizations } from "../api/queries";
import { STATUS_LABELS, STATUSES, type ContactRow, type Status } from "../api/types";
import { FormPanel } from "../components/FormPanel";
import { LoadFailed, Loading } from "../components/LoadFailed";
import { RecordPicker } from "../components/RecordPicker";
import ui from "../components/ui.module.css";
import { api } from "../lib/api";
import { AddOrganizationForm } from "./AddOrganizationForm";
import { described, Field, FormError, useSave } from "./shared";

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const schema = z.object({
  name: z.string().trim().min(1, "Enter a name."),
  status: z.enum(["lead", "qualified", "customer"], { error: "Choose a status." }),
  organization_id: z.number().nullable(),
  email: z
    .string()
    .trim()
    .refine((v) => v === "" || EMAIL.test(v), "Enter an email address such as maria@example.com."),
  phone: z.string(),
  job_title: z.string(),
});
type Values = z.infer<typeof schema>;

export default function ContactForm({
  id,
  defaults,
  onClose,
}: {
  id?: number;
  defaults?: { organization_id?: number };
  onClose: () => void;
}) {
  const existing = useContact(id);
  const organizations = useOrganizations();
  const editing = id !== undefined;
  const title = editing ? "Edit contact" : "Add contact";

  // F11: a form that can't read the lists it needs says so, and doesn't open with an empty picker.
  if ((editing && existing.isError) || organizations.isError) {
    return (
      <FormPanel title={title} onClose={onClose}>
        <LoadFailed
          what="what this form needs"
          onRetry={() => {
            void organizations.refetch();
            if (editing) void existing.refetch();
          }}
        />
      </FormPanel>
    );
  }
  if ((editing && !existing.data) || !organizations.data) {
    return (
      <FormPanel title={title} onClose={onClose}>
        <Loading />
      </FormPanel>
    );
  }

  return (
    <ContactFormBody
      id={id}
      title={title}
      start={startValues(existing.data, defaults?.organization_id)}
      organizations={organizations.data.map((o) => ({ id: o.id, name: o.name, hint: o.industry }))}
      onClose={onClose}
    />
  );
}

/** What the form opens with: the contact being edited, or a blank lead. */
function startValues(contact: ContactRow | undefined, organizationId: number | undefined): Values {
  if (!contact) {
    return { name: "", status: "lead", organization_id: organizationId ?? null, email: "", phone: "", job_title: "" };
  }
  return {
    name: contact.name,
    status: contact.status,
    organization_id: contact.organization_id,
    email: contact.email ?? "",
    phone: contact.phone ?? "",
    job_title: contact.job_title ?? "",
  };
}

function ContactFormBody({
  id,
  title,
  start,
  organizations,
  onClose,
}: {
  id?: number;
  title: string;
  start: Values;
  organizations: { id: number; name: string; hint: string | null }[];
  onClose: () => void;
}) {
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: start });
  const { register, control, formState, setValue } = form;
  const errors = formState.errors;
  const { save, saving, formError } = useSave("contact", form.setError);
  const [creating, setCreating] = useState<string | null>(null);
  const [added, setAdded] = useState<{ id: number; name: string; hint: string | null }[]>([]);

  const onSubmit = form.handleSubmit((values) => {
    const body = {
      name: values.name.trim(),
      status: values.status,
      organization_id: values.organization_id,
      email: values.email.trim() || null,
      phone: values.phone.trim() || null,
      job_title: values.job_title.trim() || null,
    };
    return save(
      () =>
        id === undefined
          ? api<ContactRow>("/contacts", { method: "POST", body })
          : api<ContactRow>(`/contacts/${id}`, { method: "PATCH", body }),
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
            Save contact
          </button>
          <button type="button" className={ui.button} onClick={onClose}>
            Cancel
          </button>
        </>
      }
    >
      <FormError message={formError} />
      <Field id="contact-name" label="Name" error={errors.name?.message}>
        <input
          className={ui.input}
          autoComplete="off"
          {...described("contact-name", errors.name?.message)}
          {...register("name")}
        />
      </Field>
      <Field id="contact-status" label="Status" error={errors.status?.message}>
        <select className={ui.input} {...described("contact-status", errors.status?.message)} {...register("status")}>
          {STATUSES.map((s: Status) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </Field>
      <Field id="contact-organization" label="Organization" hint="optional" error={errors.organization_id?.message}>
        <Controller
          control={control}
          name="organization_id"
          render={({ field }) => (
            <RecordPicker
              id="contact-organization"
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              options={[...organizations, ...added.filter((a) => !organizations.some((o) => o.id === a.id))]}
              placeholder="No organization"
              noneLabel="No organization"
              searchLabel="Search organizations"
              onCreate={setCreating}
              invalid={Boolean(errors.organization_id)}
            />
          )}
        />
      </Field>
      <Field id="contact-job" label="Job title" hint="optional">
        <input className={ui.input} {...described("contact-job")} {...register("job_title")} />
      </Field>
      <Field id="contact-email" label="Email" hint="optional" error={errors.email?.message}>
        <input
          className={ui.input}
          type="email"
          {...described("contact-email", errors.email?.message)}
          {...register("email")}
        />
      </Field>
      <Field id="contact-phone" label="Phone" hint="optional">
        <input className={ui.input} type="tel" {...described("contact-phone")} {...register("phone")} />
      </Field>
      {creating !== null && (
        <AddOrganizationForm
          name={creating}
          onClose={() => setCreating(null)}
          onSaved={(org) => {
            setAdded((list) => [...list, { id: org.id, name: org.name, hint: org.industry }]);
            setValue("organization_id", org.id, { shouldDirty: true });
          }}
        />
      )}
    </FormPanel>
  );
}
