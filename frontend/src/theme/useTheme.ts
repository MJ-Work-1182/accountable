// N7, N8: light or dark mode. The inline script in index.html reads the stored choice and
// sets data-theme before the first paint; this hook starts from that attribute, so there's
// one reader of localStorage and one source of truth.
import { useCallback, useState } from "react";

export type Theme = "light" | "dark";

export const THEME_KEY = "accountable.theme";

function readTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function storeTheme(theme: Theme) {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch (error) {
    console.warn("Couldn't save the mode in localStorage, so it will open in light mode next time.", error);
  }
}

export function useTheme(): { theme: Theme; toggleTheme: () => void } {
  const [theme, setTheme] = useState(readTheme);
  const toggleTheme = useCallback(() => {
    const next: Theme = readTheme() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    storeTheme(next);
    setTheme(next);
  }, []);
  return { theme, toggleTheme };
}
