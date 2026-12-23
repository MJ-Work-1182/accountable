// The one way the app talks to the backend. Errors carry a `detail` in plain words
// from the server, and per-field messages for forms. A request that can't reach the
// backend at all flags the connection as lost, which shows the banner (N5).
import { useSyncExternalStore } from "react";

export class ApiError extends Error {
  status: number;
  fields: Record<string, string>;

  constructor(status: number, detail: string, fields: Record<string, string> = {}) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.fields = fields;
  }
}

/** The backend couldn't be reached at all. */
export class ConnectionLost extends Error {
  constructor() {
    super("Can't reach Accountable. Check that it's still running.");
    this.name = "ConnectionLost";
  }
}

// Connection state, shared by every request and read by the banner.
let connectionLost = false;
const listeners = new Set<() => void>();

function setConnectionLost(lost: boolean) {
  if (lost === connectionLost) return;
  connectionLost = lost;
  listeners.forEach((listener) => listener());
}

export function useConnectionLost(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => connectionLost,
  );
}

type Method = "GET" | "POST" | "PATCH" | "DELETE";

export async function api<T>(path: string, options: { method?: Method; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  const { method = "GET", body, signal } = options;
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      signal,
      headers: body === undefined ? { Accept: "application/json" } : { Accept: "application/json", "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    setConnectionLost(true);
    throw new ConnectionLost();
  }

  const isJson = (response.headers.get("content-type") ?? "").includes("application/json");
  // The dev server answers for the backend when it's down, with a plain-text error. The
  // backend itself always answers in JSON, even on an unexpected error, so that reads as a
  // failed request (N6), not a lost connection.
  if (!isJson && response.status >= 500) {
    setConnectionLost(true);
    throw new ConnectionLost();
  }
  setConnectionLost(false);

  if (response.status === 204) return undefined as T;
  const data = isJson ? await response.json() : null;
  if (!response.ok) {
    const detail = typeof data?.detail === "string" ? data.detail : "Something went wrong. Try again.";
    throw new ApiError(response.status, detail, data?.fields ?? {});
  }
  return data as T;
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

/** Dollars from the server to whole cents. */
export function cents(dollars: number): number {
  return Math.round(dollars * 100);
}
