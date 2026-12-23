// TanStack Query hooks per record. After any write, everything is refetched: with one
// user and this little data, that's simple and hard to get wrong.
import { QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import type {
  Contact,
  ContactRow,
  Dashboard,
  DealRow,
  DeletePreview,
  Meta,
  Organization,
  OrganizationRow,
  Pipeline,
  RecordKind,
  Timeline,
} from "./types";
import { RECORD_PATHS } from "./types";

export const useMeta = () => useQuery({ queryKey: ["meta"], queryFn: () => api<Meta>("/meta"), staleTime: Infinity });

export const useOrganizations = () => useQuery({ queryKey: ["organizations"], queryFn: () => api<OrganizationRow[]>("/organizations") });
export const useOrganization = (id: number | undefined) =>
  useQuery({ queryKey: ["organization", id], queryFn: () => api<Organization>(`/organizations/${id}`), enabled: id !== undefined });
export const useIndustries = () => useQuery({ queryKey: ["industries"], queryFn: () => api<string[]>("/organizations/industries") });

export const useContacts = () => useQuery({ queryKey: ["contacts"], queryFn: () => api<ContactRow[]>("/contacts") });
export const useContact = (id: number | undefined) =>
  useQuery({ queryKey: ["contact", id], queryFn: () => api<Contact>(`/contacts/${id}`), enabled: id !== undefined });

export const useDeals = () => useQuery({ queryKey: ["deals"], queryFn: () => api<DealRow[]>("/deals") });
export const useDeal = (id: number | undefined) =>
  useQuery({ queryKey: ["deal", id], queryFn: () => api<DealRow>(`/deals/${id}`), enabled: id !== undefined });

/** Board moves share this key, so the board can tell when one is still being saved. */
export const MOVE_DEAL_KEY = ["move-deal"];

/**
 * The board doesn't refetch on focus while a move is being saved: an answer from before the
 * move would briefly put the card back where it came from (P4).
 */
export const usePipeline = () => {
  const queryClient = useQueryClient();
  const noMoveSaving = () => queryClient.isMutating({ mutationKey: MOVE_DEAL_KEY }) === 0;
  return useQuery({
    queryKey: ["pipeline"],
    queryFn: () => api<Pipeline>("/pipeline"),
    refetchOnWindowFocus: noMoveSaving,
    refetchOnReconnect: noMoveSaving,
  });
};

export const useTimeline = (kind: "contact" | "deal", id: number, limit: number) =>
  useQuery({
    queryKey: ["timeline", kind, id, limit],
    queryFn: () => api<Timeline>(`/${RECORD_PATHS[kind]}/${id}/timeline?limit=${limit}`),
    placeholderData: (previous) => previous,
  });

/** The dashboard refetches when the day changes, because `today` is in its key. */
export const useDashboard = (today: string) =>
  useQuery({ queryKey: ["dashboard", today], queryFn: () => api<Dashboard>("/dashboard"), placeholderData: (previous) => previous });

export const useDeletePreview = (kind: RecordKind, id: number | null) =>
  useQuery({
    queryKey: ["delete-preview", kind, id],
    queryFn: () => api<DeletePreview>(`/${RECORD_PATHS[kind]}/${id}/delete-preview`),
    enabled: id !== null,
    gcTime: 0,
    staleTime: 0,
  });

/**
 * Refetches everything after a write, except the queries of a record that was just
 * deleted, which would only answer "not found".
 */
export function invalidateAfter(queryClient: QueryClient, deleted?: { kind: string; id: number }) {
  return queryClient.invalidateQueries({
    predicate: (query) => {
      if (!deleted) return true;
      const key = query.queryKey;
      const about = key[0] === "timeline" || key[0] === "delete-preview" ? [key[1], key[2]] : [key[0], key[1]];
      return !(about[0] === deleted.kind && about[1] === deleted.id);
    },
  });
}

/** A write that refetches everything once it's done. */
export function useWrite<TArgs, TResult>(write: (args: TArgs) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: write,
    onSettled: () => invalidateAfter(queryClient),
  });
}
