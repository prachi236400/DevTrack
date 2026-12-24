export class ApiClientError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
    readonly code: string,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function responseData(payload: unknown): unknown {
  if (isRecord(payload) && "data" in payload) {
    return payload.data;
  }

  throw new ApiClientError("The server returned an invalid response", 502, "INVALID_RESPONSE");
}

function parseError(payload: unknown, statusCode: number): ApiClientError {
  if (isRecord(payload) && isRecord(payload.error)) {
    const message =
      typeof payload.error.message === "string"
        ? payload.error.message
        : "The request could not be completed";
    const code = typeof payload.error.code === "string" ? payload.error.code : "API_ERROR";
    return new ApiClientError(message, statusCode, code);
  }

  return new ApiClientError("The request could not be completed", statusCode, "API_ERROR");
}

export async function apiRequest(path: string, options: RequestInit = {}): Promise<unknown> {
  const headers = new Headers(options.headers);
  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`/api/v1${path}`, {
    ...options,
    credentials: "include",
    headers,
  });

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ApiClientError("The server returned an invalid response", 502, "INVALID_RESPONSE");
  }

  if (!response.ok) {
    throw parseError(payload, response.status);
  }

  return responseData(payload);
}
