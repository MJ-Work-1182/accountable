import { zodResolver } from "@hookform/resolvers/zod";
import { Dialog } from "radix-ui";
import { useForm } from "react-hook-form";
import { useIndustries } from "../api/queries";
import type { OrganizationRow } from "../api/types";
import dialog from "../components/ConfirmDelete.module.css";
import ui from "../components/ui.module.css";
import { api } from "../lib/api";
import { organizationBody, OrganizationFields, organizationSchema, type OrganizationValues } from "./OrganizationForm";
import { FormError, useSave } from "./shared";

/** F3: a small form over the current one, which then selects the new organization. */
export function AddOrganizationForm({
  name,
  onSaved,
  onClose,
}: {
  name: string;
  onSaved: (org: OrganizationRow) => void;
  onClose: () => void;
}) {
  const industries = useIndustries();
  const form = useForm<OrganizationValues>({
    resolver: zodResolver(organizationSchema),
    defaultValues: { name, website: "", industry: "", notes: "" },
  });
  const { save, saving, formError } = useSave("organization", form.setError);

  const onSubmit = form.handleSubmit((values) =>
    save(
      () => api<OrganizationRow>("/organizations", { method: "POST", body: organizationBody(values) }),
      (org) => {
        onSaved(org);
        onClose();
      },
    ),
  );

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className={dialog.overlay} />
        <Dialog.Content className={dialog.dialog} aria-describedby={undefined}>
          <form
            onSubmit={(event) => {
              event.stopPropagation(); // keep the form underneath from submitting too
              void onSubmit(event);
            }}
            noValidate
            style={{ display: "grid", gap: 14 }}
          >
            <Dialog.Title className={dialog.title}>Add organization</Dialog.Title>
            <FormError message={formError} />
            <OrganizationFields form={form} prefix="add-org" industries={industries.data ?? []} short />
            <div className={dialog.actions}>
              <Dialog.Close className={ui.button} type="button">
                Cancel
              </Dialog.Close>
              <button type="submit" className={`${ui.button} ${ui.primary}`} disabled={saving}>
                Save organization
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
