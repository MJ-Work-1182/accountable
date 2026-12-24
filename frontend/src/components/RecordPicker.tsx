import { Command } from "cmdk";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { Popover } from "radix-ui";
import { useState } from "react";
import { fold } from "../lib/search";
import styles from "./RecordPicker.module.css";
import ui from "./ui.module.css";

export type PickerOption = { id: number; name: string; hint?: string | null; group?: string };

type Props = {
  id: string;
  value: number | null;
  options: PickerOption[];
  onChange: (id: number | null) => void;
  placeholder: string;
  searchLabel: string;
  /** Offered as the first item, for optional links, such as "No organization". */
  noneLabel?: string;
  /** F3: offer `Add "Northwind"` when nothing matches. */
  onCreate?: (name: string) => void;
  createNoun?: string;
  invalid?: boolean;
  describedBy?: string;
  onBlur?: () => void;
};

/** A searchable picker: cmdk inside a Radix Popover, because Radix has no combobox. */
export function RecordPicker({
  id,
  value,
  options,
  onChange,
  placeholder,
  searchLabel,
  noneLabel,
  onCreate,
  invalid,
  describedBy,
  onBlur,
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = options.find((o) => o.id === value);
  const folded = fold(query);
  const matches = folded ? options.filter((o) => fold(`${o.name} ${o.hint ?? ""}`).includes(folded)) : options;
  const groups = [...new Set(matches.map((o) => o.group ?? ""))];
  const exact = options.some((o) => fold(o.name) === folded);
  const popupId = `${id}-popup`;

  function choose(next: number | null) {
    onChange(next);
    setOpen(false);
    setQuery("");
  }

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setQuery("");
          onBlur?.();
        }
      }}
    >
      <Popover.Trigger asChild>
        <button
          id={id}
          type="button"
          className={`${ui.input} ${styles.trigger}`}
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? popupId : undefined}
          aria-haspopup="dialog"
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
        >
          <span className={selected ? undefined : styles.placeholder}>{selected?.name ?? placeholder}</span>
          <ChevronsUpDown size={15} aria-hidden="true" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content id={popupId} className={styles.content} align="start" sideOffset={4}>
          <Command shouldFilter={false} label={searchLabel}>
            <Command.Input
              className={styles.search}
              value={query}
              onValueChange={setQuery}
              placeholder="Type to search"
              aria-label={searchLabel}
            />
            <Command.List className={styles.list}>
              {noneLabel && !folded && (
                <Command.Item className={styles.item} value="none" onSelect={() => choose(null)}>
                  <span className={ui.muted}>{noneLabel}</span>
                  {value === null && <Check size={15} aria-hidden="true" />}
                </Command.Item>
              )}
              {groups.map((group) => (
                <Command.Group key={group} heading={group || undefined} className={styles.group}>
                  {matches
                    .filter((o) => (o.group ?? "") === group)
                    .map((option) => (
                      <Command.Item
                        key={option.id}
                        value={String(option.id)}
                        className={styles.item}
                        onSelect={() => choose(option.id)}
                      >
                        <span>
                          {option.name}
                          {option.hint && <span className={styles.hint}> · {option.hint}</span>}
                        </span>
                        {option.id === value && <Check size={15} aria-hidden="true" />}
                      </Command.Item>
                    ))}
                </Command.Group>
              ))}
              {onCreate && folded && !exact && (
                <Command.Item
                  className={`${styles.item} ${styles.create}`}
                  value="create"
                  onSelect={() => {
                    const name = query.trim();
                    setOpen(false);
                    setQuery("");
                    onCreate(name);
                  }}
                >
                  <span>
                    <Plus size={14} aria-hidden="true" /> Add "{query.trim()}"
                  </span>
                </Command.Item>
              )}
              {matches.length === 0 && !onCreate && <div className={styles.empty}>Nothing matches.</div>}
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
