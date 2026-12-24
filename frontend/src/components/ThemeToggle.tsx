import { Moon, Sun } from "lucide-react";
import { useTheme } from "../theme/useTheme";
import styles from "./Shell.module.css";

/** N7: the Dark mode button at the foot of the rail. Its name stays the same; aria-pressed says which mode is on. */
export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const dark = theme === "dark";
  const Icon = dark ? Sun : Moon;
  return (
    <button
      type="button"
      className={styles.themeToggle}
      aria-label="Dark mode"
      aria-pressed={dark}
      title="Dark mode"
      onClick={toggleTheme}
    >
      <Icon size={20} aria-hidden="true" />
    </button>
  );
}
