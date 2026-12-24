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
type RequestOptions = { method?: Method; body?: unknown; signal?: AbortSignal };

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await send(path, options);
  const isJson = (response.headers.get("content-type") ?? "").includes("application/json");
  // The dev server answers for the backend when it's down, with a plain-text error. The
  // backend itself always answers in JSON, even on an unexpected error, so that reads as a
  // failed request (N6), not a lost connection.
  if (!isJson && response.status >= 500) throw lostConnection();
  setConnectionLost(false);
  return read<T>(response, isJson);
}

async function send(path: string, { method = "GET", body, signal }: RequestOptions): Promise<Response> {
  const hasBody = body !== undefined;
  try {
    return await fetch(`/api${path}`, {
      method,
      signal,
      headers: hasBody
        ? { Accept: "application/json", "Content-Type": "application/json" }
        : { Accept: "application/json" },
      body: hasBody ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw lostConnection();
  }
}

function lostConnection(): ConnectionLost {
  setConnectionLost(true);
  return new ConnectionLost();
}

async function read<T>(response: Response, isJson: boolean): Promise<T> {
  if (response.status === 204) return undefined as T;
  const data = isJson ? await response.json() : null;
  if (!response.ok) throw failure(response.status, data);
  return data as T;
}

/** The server's error in plain words, with any per-field messages for the form. */
function failure(status: number, data: { detail?: unknown; fields?: Record<string, string> } | null): ApiError {
  const detail = typeof data?.detail === "string" ? data.detail : "Something went wrong. Try again.";
  return new ApiError(status, detail, data?.fields ?? {});
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

/** Dollars from the server to whole cents. */
export function cents(dollars: number): number {
  return Math.round(dollars * 100);
}
