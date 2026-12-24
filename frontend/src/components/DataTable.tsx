// The tables for organizations, contacts and deals (T1 to T7): search across every text
// column and linked name, sort with blanks last, 50 rows a page, all kept in the address.
import {
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type PaginationState,
  type SortingState,
  type Updater,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, type ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { search } from "../lib/search";
import styles from "./DataTable.module.css";
import { EmptyState } from "./EmptyState";
import ui from "./ui.module.css";

export const PAGE_SIZE = 50;

export type TableColumn<T> = {
  id: string;
  header: string;
  /** What the column sorts by. Blank values (null, undefined or "") sort last either way. */
  sortValue: (row: T) => string | number | null | undefined;
  cell: (row: T) => ReactNode;
  align?: "right";
  width?: string;
};

type Props<T extends { id: number }> = {
  rows: T[];
  columns: TableColumn<T>[];
  /** Everything the row can be found by, folded with `haystack()`. */
  searchText: (row: T) => string;
  defaultSort: { id: string; desc: boolean };
  noun: { one: string; many: string };
  rowHref: (row: T) => string;
  rowLabel: (row: T) => string;
  onAdd: () => void;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
  /** Extra controls beside the search box, such as the Contacts status filter. */
  filters?: ReactNode;
  /** True when something other than the search narrows the rows. */
  filtered?: boolean;
};

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
});

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });

function isBlank(value: unknown): boolean {
  return value === null || value === undefined || value === "";
}

/** Compares two non-blank values, ascending. Table reverses it for descending. */
export function compareValues(a: string | number, b: string | number): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return collator.compare(String(a), String(b));
}

export function DataTable<T extends { id: number }>({
  rows,
  columns,
  searchText,
  defaultSort,
  noun,
  rowHref,
  rowLabel,
  onAdd,
  onEdit,
  onDelete,
  filters,
  filtered = false,
}: Props<T>) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const query = params.get("q") ?? "";
  const sortParam = params.get("sort");
  const sorting: SortingState = useMemo(() => {
    if (!sortParam) return [defaultSort];
    const desc = sortParam.startsWith("-");
    const id = desc ? sortParam.slice(1) : sortParam;
    return columns.some((c) => c.id === id) ? [{ id, desc }] : [defaultSort];
  }, [sortParam, columns, defaultSort]);
  const pageIndex = Math.max(0, Number(params.get("page") ?? "1") - 1 || 0);

  const update = (changes: Record<string, string | null>, replace = false) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(changes)) {
          if (value === null || value === "") next.delete(key);
          else next.set(key, value);
        }
        return next;
      },
      { replace },
    );
  };

  const matches = useMemo(() => search(rows, query, searchText), [rows, query, searchText]);
  const pageCount = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const page = Math.min(pageIndex, pageCount - 1);
  const pagination: PaginationState = { pageIndex: page, pageSize: PAGE_SIZE };

  const columnDefs = useMemo<ColumnDef<typeof features, T>[]>(
    () =>
      columns.map((column) => ({
        id: column.id,
        header: column.header,
        accessorFn: (row: T) => {
          const value = column.sortValue(row);
          return isBlank(value) ? undefined : value;
        },
        sortUndefined: "last",
        sortDescFirst: false,
        sortFn: (a, b, id) => compareValues(a.getValue(id) as string | number, b.getValue(id) as string | number),
      })),
    [columns],
  );

  const table = useTable({
    features,
    columns: columnDefs,
    data: matches,
    getRowId: (row) => String(row.id),
    state: { sorting, pagination },
    enableSortingRemoval: false,
    enableMultiSort: false,
    autoResetPageIndex: false,
    onSortingChange: (updater: Updater<SortingState>) => {
      const next = typeof updater === "function" ? updater(sorting) : updater;
      const first = next[0];
      const isDefault = first && first.id === defaultSort.id && first.desc === defaultSort.desc;
      update({ sort: !first || isDefault ? null : `${first.desc ? "-" : ""}${first.id}`, page: null });
    },
    onPaginationChange: (updater: Updater<PaginationState>) => {
      const next = typeof updater === "function" ? updater(pagination) : updater;
      update({ page: next.pageIndex > 0 ? String(next.pageIndex + 1) : null });
    },
  });

  const visible = table.getRowModel().rows;
  const first = matches.length === 0 ? 0 : page * PAGE_SIZE + 1;
  const last = Math.min(matches.length, (page + 1) * PAGE_SIZE);
  const countText = `${first}–${last} of ${matches.length} ${matches.length === 1 ? noun.one : noun.many}`;
  const capitalNoun = noun.many[0].toUpperCase() + noun.many.slice(1);

  return (
    <section className={`${ui.panel} ${styles.panel}`} aria-label={capitalNoun}>
      <div className={styles.toolbar}>
        <label className={styles.searchBox}>
          <Search size={16} aria-hidden="true" />
          <span className="visually-hidden">Search {noun.many}</span>
          <input
            type="search"
            value={query}
            placeholder={`Search ${noun.many}`}
            onChange={(event) => update({ q: event.target.value, page: null }, true)}
          />
        </label>
        {filters}
        {rows.length > 0 && (
          <p className={styles.count} aria-live="polite">
            {countText}
          </p>
        )}
      </div>

      {rows.length === 0 && !filtered ? (
        <EmptyState text={`No ${noun.many} yet. Add the first one.`}>
          <button type="button" className={`${ui.button} ${ui.primary}`} onClick={onAdd}>
            <Plus size={16} aria-hidden="true" />
            Add {noun.one}
          </button>
        </EmptyState>
      ) : matches.length === 0 ? (
        <EmptyState text={query ? `No ${noun.many} match "${query}".` : `No ${noun.many} match this filter.`}>
          {query && (
            <button type="button" className={ui.button} onClick={() => update({ q: null, page: null })}>
              Clear search
            </button>
          )}
        </EmptyState>
      ) : (
        <>
          <table className={styles.table}>
            <thead>
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => {
                    const column = columns.find((c) => c.id === header.column.id)!;
                    const sorted = header.column.getIsSorted();
                    return (
                      <th
                        key={header.id}
                        style={{ width: column.width }}
                        className={column.align === "right" ? styles.right : undefined}
                        aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none"}
                      >
                        <button
                          type="button"
                          className={styles.sortButton}
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          {column.header}
                          {sorted === "asc" && <ArrowUp size={14} aria-hidden="true" />}
                          {sorted === "desc" && <ArrowDown size={14} aria-hidden="true" />}
                        </button>
                      </th>
                    );
                  })}
                  <th className={styles.actionsHead}>
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              ))}
            </thead>
            <tbody>
              {visible.map((row) => {
                const record = row.original;
                return (
                  <tr key={row.id} className={styles.row} onClick={() => navigate(rowHref(record))}>
                    {columns.map((column) => (
                      <td key={column.id} className={column.align === "right" ? `${styles.right} mono` : undefined}>
                        {column.cell(record)}
                      </td>
                    ))}
                    <td className={styles.actions} onClick={(event) => event.stopPropagation()}>
                      <button
                        type="button"
                        className={ui.iconButton}
                        aria-label={`Edit ${rowLabel(record)}`}
                        onClick={() => onEdit(record)}
                      >
                        <Pencil size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={`${ui.iconButton} ${ui.dangerIcon}`}
                        aria-label={`Delete ${rowLabel(record)}`}
                        onClick={() => onDelete(record)}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {pageCount > 1 && (
            <nav className={styles.pager} aria-label="Pages">
              <button
                type="button"
                className={`${ui.button} ${ui.small}`}
                disabled={page === 0}
                onClick={() => table.previousPage()}
              >
                <ChevronLeft size={15} aria-hidden="true" />
                Previous
              </button>
              <span className={styles.pageText}>
                Page {page + 1} of {pageCount}
              </span>
              <button
                type="button"
                className={`${ui.button} ${ui.small}`}
                disabled={page >= pageCount - 1}
                onClick={() => table.nextPage()}
              >
                Next
                <ChevronRight size={15} aria-hidden="true" />
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
