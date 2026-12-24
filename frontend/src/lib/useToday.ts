// The page can stay open for days, so anything that depends on the date uses this hook.
// It checks the clock every minute and whenever the window is used again.
import { useEffect, useState } from "react";
import { toPlainDate } from "./dates";

export function readToday(): string {
  return toPlainDate(new Date());
}

export function useToday(): string {
  const [today, setToday] = useState(readToday);

  useEffect(() => {
    const check = () =>
      setToday((current) => {
        const now = readToday();
        return now === current ? current : now;
      });
    const timer = window.setInterval(check, 60_000);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);

  return today;
}
