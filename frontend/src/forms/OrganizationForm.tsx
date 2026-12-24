import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useIndustries, useOrganization } from "../api/queries";
import type { OrganizationRow } from "../api/types";
import { FormPanel } from "../components/FormPanel";
import { LoadFailed, Loading } from "../components/LoadFailed";
import ui from "../components/ui.module.css";
import { api } from "../lib/api";
import { described, Field, FormError, useSave } from "./shared";

/** http or https only, with https:// added if it's left off (F5). Matches the backend's check. */
export function normalizeWebsite(text: string): string | null {
  const value = text.trim();
  if (!value) return "";
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(value)
    ? value
    : /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(value)
      ? null
      : `https://${value}`;
  if (!withScheme || /\s/.test(withScheme)) return null;
  try {
    const url = new URL(withScheme);
    return (url.protocol === "http:" || url.protocol === "https:") && url.host ? withScheme : null;
  } catch {
    return null;
  }
}

export const organizationSchema = z.object({
  name: z.string().trim().min(1, "Enter a name."),
  website: z
    .string()
    .refine((v) => normalizeWebsite(v) !== null, "Enter a web address starting with http:// or https://."),
  industry: z.string(),
  notes: z.string(),
});

export type OrganizationValues = z.infer<typeof organizationSchema>;

export function organizationBody(values: OrganizationValues) {
  return {
    name: values.name.trim(),
    website: normalizeWebsite(values.website) || null,
    industry: values.industry.trim() || null,
    notes: values.notes.trim() || null,
  };
}

/** The fields, shared by the full form and the small "Add organization" form. */
export function OrganizationFields({
  form,
  prefix,
  industries,
  short = false,
}: {
  form: ReturnType<typeof useForm<OrganizationValues>>;
  prefix: string;
  industries: string[];
  short?: boolean;
}) {
  const { register, formState } = form;
  const errors = formState.errors;
  return (
    <>
      <Field id={`${prefix}-name`} label="Name" error={errors.name?.message}>
        <input
          className={ui.input}
          autoComplete="off"
          {...described(`${prefix}-name`, errors.name?.message)}
          {...register("name")}
        />
      </Field>
      <Field id={`${prefix}-website`} label="Website" hint="optional" error={errors.website?.message}>
        <input
          className={ui.input}
          inputMode="url"
          placeholder="northwind.example"
          {...described(`${prefix}-website`, errors.website?.message)}
          {...register("website")}
        />
      </Field>
      <Field id={`${prefix}-industry`} label="Industry" hint="optional" error={errors.industry?.message}>
        <input
          className={ui.input}
          list={`${prefix}-industries`}
          autoComplete="off"
          {...described(`${prefix}-industry`)}
          {...register("industry")}
        />
        <datalist id={`${prefix}-industries`}>
          {industries.map((industry) => (
            <option key={industry} value={industry} />
          ))}
        </datalist>
      </Field>
      {!short && (
        <Field id={`${prefix}-notes`} label="Notes" hint="optional">
          <textarea className={ui.input} rows={4} {...described(`${prefix}-notes`)} {...register("notes")} />
        </Field>
      )}
    </>
  );
}

export default function OrganizationForm({ id, onClose }: { id?: number; onClose: () => void }) {
  const existing = useOrganization(id);
  const industries = useIndustries();
  const editing = id !== undefined;
  const title = editing ? "Edit organization" : "Add organization";

  if (editing && existing.isError) {
    return (
      <FormPanel title={title} onClose={onClose}>
        <LoadFailed what="this organization" onRetry={() => existing.refetch()} />
      </FormPanel>
    );
  }
  if (editing && !existing.data) {
    return (
      <FormPanel title={title} onClose={onClose}>
        <Loading />
      </FormPanel>
    );
  }
  const start: OrganizationValues = {
    name: existing.data?.name ?? "",
    website: existing.data?.website ?? "",
    industry: existing.data?.industry ?? "",
    notes: existing.data?.notes ?? "",
  };
  return (
    <OrganizationFormBody id={id} title={title} start={start} industries={industries.data ?? []} onClose={onClose} />
  );
}

function OrganizationFormBody({
  id,
  title,
  start,
  industries,
  onClose,
}: {
  id?: number;
  title: string;
  start: OrganizationValues;
  industries: string[];
  onClose: () => void;
}) {
  const form = useForm<OrganizationValues>({ resolver: zodResolver(organizationSchema), defaultValues: start });
  const { save, saving, formError } = useSave("organization", form.setError);

  const onSubmit = form.handleSubmit((values) =>
    save(
      () =>
        id === undefined
          ? api<OrganizationRow>("/organizations", { method: "POST", body: organizationBody(values) })
          : api<OrganizationRow>(`/organizations/${id}`, { method: "PATCH", body: organizationBody(values) }),
      onClose,
    ),
  );

  return (
    <FormPanel
      title={title}
      onClose={onClose}
      onSubmit={onSubmit}
      footer={
        <>
          <button type="submit" className={`${ui.button} ${ui.primary}`} disabled={saving}>
            Save organization
          </button>
          <button type="button" className={ui.button} onClick={onClose}>
            Cancel
          </button>
        </>
      }
    >
      <FormError message={formError} />
      <OrganizationFields form={form} prefix="org" industries={industries} />
    </FormPanel>
  );
}
