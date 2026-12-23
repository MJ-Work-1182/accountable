// H7a: the follow-ups pane remembers whether it was left open or folded.
import { useCallback, useState } from "react";

export const PANE_KEY = "accountable.followUpsPane";

function readOpen(): boolean {
  try {
    return window.localStorage.getItem(PANE_KEY) !== "closed";
  } catch {
    return true;
  }
}

export function useSidePane(): [boolean, (open: boolean) => void] {
  const [open, setOpenState] = useState(readOpen);
  const setOpen = useCallback((next: boolean) => {
    setOpenState(next);
    try {
      window.localStorage.setItem(PANE_KEY, next ? "open" : "closed");
    } catch {
      // Private windows can refuse storage; the pane still works for this visit.
    }
  }, []);
  return [open, setOpen];
}
