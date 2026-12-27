import {
  DEFAULT_LOCALE,
  getErrorMessageForLocale,
  type Locale,
} from "@/lib/i18n";

export class ApiClientError extends Error {
  public readonly code: string;
  public readonly status: number;
  public readonly fieldErrors?: Record<string, string[] | undefined>;

  constructor(
    code: string,
    message: string,
    status: number,
    fieldErrors?: Record<string, string[] | undefined>,
  ) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export function safeMessageForCode(
  code: string,
  locale: Locale = DEFAULT_LOCALE,
): string {
  return getErrorMessageForLocale(locale, code);
}

export async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...init?.headers,
      },
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new ApiClientError(
      "INTERNAL_ERROR",
      safeMessageForCode("INTERNAL_ERROR"),
      0,
    );
  }

  const payload = (await response.json().catch(() => null)) as
    | {
        success?: boolean;
        data?: T;
        code?: string;
        error?: string;
        fieldErrors?: Record<string, string[] | undefined>;
      }
    | null;

  if (!response.ok || !payload?.success) {
    const code = payload?.code ?? "INTERNAL_ERROR";
    throw new ApiClientError(
      code,
      payload?.error ?? safeMessageForCode(code),
      response.status,
      payload?.fieldErrors,
    );
  }

  return payload.data as T;
}

export function swrFetcher<T>(url: string): Promise<T> {
  return apiFetch<T>(url);
}
