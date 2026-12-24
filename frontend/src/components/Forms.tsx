import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { Stage, TimelineEntry } from "../api/types";
import ActivityForm from "../forms/ActivityForm";
import ContactForm from "../forms/ContactForm";
import DealForm from "../forms/DealForm";
import OrganizationForm from "../forms/OrganizationForm";

export type FormRequest =
  | { kind: "organization"; id?: number }
  | { kind: "contact"; id?: number; defaults?: { organization_id?: number } }
  | { kind: "deal"; id?: number; defaults?: { stage?: Stage; organization_id?: number; main_contact_id?: number } }
  | { kind: "activity"; entry: TimelineEntry };

type FormsContext = { openForm: (request: FormRequest) => void };
const Context = createContext<FormsContext | null>(null);

export function useForms(): FormsContext {
  const forms = useContext(Context);
  if (!forms) throw new Error("useForms needs a FormProvider");
  return forms;
}

/** Add and Edit open the same form in a side panel (F1). */
export function FormProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<FormRequest | null>(null);
  const [version, setVersion] = useState(0);
  const openForm = useCallback((next: FormRequest) => {
    setRequest(next);
    setVersion((v) => v + 1);
  }, []);
  const close = useCallback(() => setRequest(null), []);
  const value = useMemo(() => ({ openForm }), [openForm]);

  return (
    <Context.Provider value={value}>
      {children}
      {request && (
        <>
          {request.kind === "organization" && <OrganizationForm key={version} id={request.id} onClose={close} />}
          {request.kind === "contact" && (
            <ContactForm key={version} id={request.id} defaults={request.defaults} onClose={close} />
          )}
          {request.kind === "deal" && (
            <DealForm key={version} id={request.id} defaults={request.defaults} onClose={close} />
          )}
          {request.kind === "activity" && <ActivityForm key={version} entry={request.entry} onClose={close} />}
        </>
      )}
    </Context.Provider>
  );
}
