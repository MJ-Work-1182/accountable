import { useParams } from "react-router";

/** The record id from the address, or null when it couldn't be one, such as /deals/abc (N4). */
export function useRecordId(): number | null {
  const { id } = useParams();
  return id && /^[1-9]\d{0,15}$/.test(id) ? Number(id) : null;
}
