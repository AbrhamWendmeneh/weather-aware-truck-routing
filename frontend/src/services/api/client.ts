import type { ApiErrorBody } from "./types";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  /** Field name -> messages, e.g. { load_weight_lb: ["Too heavy."] }. */
  readonly details: Record<string, string[]> | undefined;

  constructor(message: string, status: number, code: string, details?: Record<string, string[]>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== "object" || value === null) return false;
  const err = (value as { error?: unknown }).error;
  return (
    typeof err === "object" &&
    err !== null &&
    typeof (err as { message?: unknown }).message === "string"
  );
}

/** DRF's built-in `{"detail": "..."}` shape, used for 401/403/404/throttling out of the box. */
function drfDetail(value: unknown): string | null {
  if (typeof value !== "object" || value === null) return null;
  const detail = (value as { detail?: unknown }).detail;
  return typeof detail === "string" ? detail : null;
}

export interface ApiClientOptions {
  /** Origin of the API. Empty string means same origin as the frontend. */
  baseUrl: string;
  timeoutMs: number;
  fetchImpl?: typeof fetch;
}

export interface RequestOptions {
  method?: "GET" | "POST";
  body?: unknown;
  query?: Record<string, string>;
  signal?: AbortSignal | undefined;
}

export function createApiClient({ baseUrl, timeoutMs, fetchImpl }: ApiClientOptions) {
  const doFetch = fetchImpl ?? ((...args: Parameters<typeof fetch>) => fetch(...args));

  async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
    const url = new URL(baseUrl + path, window.location.origin);
    for (const [k, v] of Object.entries(opts.query ?? {})) url.searchParams.set(k, v);

    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    const onAbort = () => controller.abort();
    if (opts.signal?.aborted) controller.abort();
    opts.signal?.addEventListener("abort", onAbort);

    let res: Response;
    let text: string;
    try {
      const headers: Record<string, string> = { Accept: "application/json" };
      const init: RequestInit = {
        method: opts.method ?? "GET",
        headers,
        signal: controller.signal,
      };
      if (opts.body !== undefined) {
        headers["Content-Type"] = "application/json";
        init.body = JSON.stringify(opts.body);
      }
      res = await doFetch(url.toString(), init);
      // Read inside the try so the timeout also covers a stalled response body.
      text = await res.text();
    } catch (e) {
      if (timedOut) {
        throw new ApiError("The routing service did not respond in time.", 0, "timeout");
      }
      if (opts.signal?.aborted) throw e;
      throw new ApiError(
        "Could not reach the routing service. Check your connection and try again.",
        0,
        "network_error",
      );
    } finally {
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", onAbort);
    }

    let parsed: unknown = null;
    let unreadable = false;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        unreadable = true;
      }
    }

    if (!res.ok) {
      if (isApiErrorBody(parsed)) {
        const { message, code, details } = parsed.error;
        throw new ApiError(message, res.status, code, details);
      }
      throw new ApiError(
        drfDetail(parsed) ?? `The routing service returned an error (HTTP ${res.status}).`,
        res.status,
        "http_error",
      );
    }
    if (unreadable) {
      throw new ApiError(
        "The routing service returned an unreadable response.",
        res.status,
        "invalid_json",
      );
    }
    return parsed as T;
  }

  return { request };
}

export type ApiClient = ReturnType<typeof createApiClient>;
