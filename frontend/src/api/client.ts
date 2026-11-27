const KEY = "bhcare.session";
// Tab-scoped storage supports reloads without keeping a persistent login on a shared computer.
export const session = {
  get: () => sessionStorage.getItem(KEY),
  set: (token: string) => sessionStorage.setItem(KEY, token),
  clear: () => sessionStorage.removeItem(KEY),
};
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function request<T>(
  path: string,
  method = "GET",
  body?: unknown,
  authenticated = true,
): Promise<T> {
  const token = authenticated ? session.get() : null;
  let response: Response;
  try {
    response = await fetch("/api/v1" + path, {
      method,
      headers: {
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new ApiError(
      "Unable to reach BHCare. Check your connection and try again.",
      0,
    );
  }
  const text = await response.text();
  let data: any;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    data = undefined;
  }
  if (!response.ok) {
    if (response.status === 401 && authenticated && token === session.get()) {
      session.clear();
      window.dispatchEvent(new Event("bhcare:unauthorized"));
    }
    const message = Array.isArray(data?.message)
      ? data.message.join(" ")
      : data?.message;
    throw new ApiError(
      typeof message === "string"
        ? message
        : response.status === 403
          ? "You do not have access to this action."
          : "The request could not be completed. Please try again.",
      response.status,
    );
  }
  return data as T;
}
