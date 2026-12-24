import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { ThemeToggle } from "./ThemeToggle";

const html = document.documentElement;
const button = () => screen.getByRole("button", { name: "Dark mode" });
const icon = () => button().querySelector("svg");

describe("ThemeToggle", () => {
  afterEach(() => {
    delete html.dataset.theme;
    window.localStorage.clear();
  });

  it("is named Dark mode in light mode, not pressed, with a moon", () => {
    render(<ThemeToggle />);
    expect(button()).toHaveAttribute("aria-pressed", "false");
    expect(button()).toHaveAttribute("title", "Dark mode");
    expect(icon()).toHaveClass("lucide-moon");
  });

  it("is named Dark mode in dark mode too, pressed, with a sun", () => {
    html.dataset.theme = "dark";
    render(<ThemeToggle />);
    expect(button()).toHaveAttribute("aria-pressed", "true");
    expect(icon()).toHaveClass("lucide-sun");
  });

  it("switches the mode with a click", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);

    await user.click(button());
    expect(html.dataset.theme).toBe("dark");
    expect(button()).toHaveAttribute("aria-pressed", "true");
    expect(icon()).toHaveClass("lucide-sun");

    await user.click(button());
    expect(html.dataset.theme).toBe("light");
    expect(button()).toHaveAttribute("aria-pressed", "false");
    expect(icon()).toHaveClass("lucide-moon");
  });

  it.each(["{Enter}", " "])("switches the mode from the keyboard with %j", async (key) => {
    const user = userEvent.setup();
    render(<ThemeToggle />);

    await user.tab();
    expect(button()).toHaveFocus();
    await user.keyboard(key);

    expect(html.dataset.theme).toBe("dark");
    expect(button()).toHaveAttribute("aria-pressed", "true");
  });
});
