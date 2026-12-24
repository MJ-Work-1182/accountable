import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { RecordPicker, type PickerOption } from "./RecordPicker";

const options: PickerOption[] = [
  { id: 1, name: "Northwind Traders", hint: "Logistics" },
  { id: 2, name: "Cedar Valley Health", hint: null },
  { id: 3, name: "Café Olé" },
];

function Picker({
  start = null,
  onCreate,
  noneLabel,
  onBlur,
}: {
  start?: number | null;
  onCreate?: (name: string) => void;
  noneLabel?: string;
  onBlur?: () => void;
}) {
  const [value, setValue] = useState<number | null>(start);
  return (
    <>
      <label htmlFor="org">Organization</label>
      <RecordPicker
        id="org"
        value={value}
        options={options}
        onChange={setValue}
        placeholder="Choose an organization"
        searchLabel="Search organizations"
        noneLabel={noneLabel}
        onCreate={onCreate}
        onBlur={onBlur}
      />
    </>
  );
}

const picker = () => screen.getByRole("combobox", { name: "Organization" });
const optionNames = () => screen.queryAllByRole("option").map((option) => option.textContent);

describe("RecordPicker (F3)", () => {
  it("shows the placeholder until something is chosen, then the choice", async () => {
    const user = userEvent.setup();
    render(<Picker />);
    expect(picker()).toHaveTextContent("Choose an organization");
    expect(picker()).toHaveAttribute("aria-expanded", "false");

    await user.click(picker());
    expect(picker()).toHaveAttribute("aria-expanded", "true");
    expect(optionNames()).toEqual(["Northwind Traders · Logistics", "Cedar Valley Health", "Café Olé"]);
    await user.click(screen.getByRole("option", { name: /Cedar Valley Health/ }));

    expect(picker()).toHaveTextContent("Cedar Valley Health");
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
  });

  it("searches names and hints, ignoring case and accents", async () => {
    const user = userEvent.setup();
    render(<Picker />);
    await user.click(picker());
    await user.type(screen.getByLabelText("Search organizations"), "LOGISTICS");
    expect(optionNames()).toEqual(["Northwind Traders · Logistics"]);

    await user.clear(screen.getByLabelText("Search organizations"));
    await user.type(screen.getByLabelText("Search organizations"), "cafe ole");
    expect(optionNames()).toEqual(["Café Olé"]);
  });

  it("says when nothing matches and there's no way to add one", async () => {
    const user = userEvent.setup();
    render(<Picker />);
    await user.click(picker());
    await user.type(screen.getByLabelText("Search organizations"), "Zeta");
    expect(screen.getByText("Nothing matches.")).toBeInTheDocument();
    expect(optionNames()).toEqual([]);
  });

  it("offers to add what was typed, but not a name that already exists", async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn();
    render(<Picker onCreate={onCreate} />);
    await user.click(picker());
    const search = screen.getByLabelText("Search organizations");
    await user.type(search, "cedar valley health");
    expect(optionNames()).toEqual(["Cedar Valley Health"]);

    await user.clear(search);
    await user.type(search, "  Zeta Labs ");
    expect(screen.queryByText("Nothing matches.")).not.toBeInTheDocument();
    await user.click(screen.getByRole("option", { name: 'Add "Zeta Labs"' }));
    expect(onCreate).toHaveBeenCalledWith("Zeta Labs");
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
  });

  it("offers a none option for optional links, marked while nothing is chosen, and hides it while searching", async () => {
    const user = userEvent.setup();
    render(<Picker start={1} noneLabel="No organization" />);
    expect(picker()).toHaveTextContent("Northwind Traders");
    await user.click(picker());
    expect(optionNames()).toEqual([
      "No organization",
      "Northwind Traders · Logistics",
      "Cedar Valley Health",
      "Café Olé",
    ]);
    await user.click(screen.getByRole("option", { name: "No organization" }));
    expect(picker()).toHaveTextContent("Choose an organization");

    await user.click(picker());
    await user.type(screen.getByLabelText("Search organizations"), "north");
    expect(optionNames()).toEqual(["Northwind Traders · Logistics"]);
  });

  it("closes on Escape, forgets the search and reports the blur", async () => {
    const user = userEvent.setup();
    const onBlur = vi.fn();
    render(<Picker onBlur={onBlur} />);
    await user.click(picker());
    await user.type(screen.getByLabelText("Search organizations"), "north");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
    expect(onBlur).toHaveBeenCalledOnce();

    await user.click(picker());
    expect(screen.getByLabelText("Search organizations")).toHaveValue("");
    expect(optionNames()).toHaveLength(3);
  });

  it("can be chosen from with the keyboard", async () => {
    const user = userEvent.setup();
    render(<Picker />);
    await user.click(picker());
    await user.keyboard("{ArrowDown}{Enter}");
    expect(picker()).toHaveTextContent("Cedar Valley Health");
  });
});
