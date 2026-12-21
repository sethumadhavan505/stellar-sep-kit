import {
  assertSecureUrl,
  ClientTransportOptions,
  FetchLike,
  SepKitError,
  SepKitErrorCode,
} from "./types.js";

export interface HttpRequestOptions extends ClientTransportOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  jwt?: string;
  body?: unknown;
  headers?: Record<string, string>;
  errorCode?: SepKitErrorCode;
}

export function joinEndpoint(baseUrl: string, pathname: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const cleanPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return `${cleanBase}${cleanPath}`;
}

export function buildQueryString(params: Record<string, string | number | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") {
      sp.set(k, String(v));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

export async function requestJson<T>(
  rawUrl: string,
  options: HttpRequestOptions = {}
): Promise<T> {
  const allowHttp = options.allowHttp ?? false;
  assertSecureUrl(rawUrl, allowHttp);

  const fetchImpl: FetchLike = options.fetchImpl ?? fetch;
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(options.headers ?? {}),
  };

  if (options.jwt) {
    headers.Authorization = `Bearer ${options.jwt}`;
  }

  let bodyStr: string | undefined;
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    bodyStr = JSON.stringify(options.body);
  }

  const signal =
    options.timeoutMs && options.timeoutMs > 0
      ? AbortSignal.timeout(options.timeoutMs)
      : undefined;

  const response = await fetchImpl(rawUrl, {
    method: options.method ?? "GET",
    headers,
    body: bodyStr,
    signal,
  });

  const text = await response.text();
  let parsed: unknown = undefined;
  if (text.length > 0) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!response.ok) {
    const errObj =
      parsed && typeof parsed === "object" && "error" in parsed
        ? String((parsed as { error: unknown }).error)
        : `HTTP ${response.status} from ${rawUrl}`;
    throw new SepKitError(
      options.errorCode ?? "HTTP_ERROR",
      errObj,
      response.status,
      parsed
    );
  }

  return parsed as T;
}
