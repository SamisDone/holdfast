const TIMEOUT_MS = 15_000;

/** Sends a request to our own server. Returns null when no answer arrived. */
export async function send(path: string, init?: RequestInit) {
  const response = await fetch(`/api/${path}`, {
    ...init,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => null);
  if (response?.status === 401) window.location.assign("/login");
  if (response?.status === 403) window.location.assign("/login?reason=no-partner");
  return response;
}

export type Reply<T> = { ok: true; data: T } | { ok: false; status: number; detail?: string };

/** A status of 0 means the answer was lost, so the server may or may not have acted. */
export async function callApi<T>(path: string, init?: RequestInit): Promise<Reply<T>> {
  const response = await send(path, init);
  if (!response) return { ok: false, status: 0 };
  const body = await response.json().catch(() => null);
  if (response.ok && body) return { ok: true, data: body };
  return { ok: false, status: response.ok ? 0 : response.status, detail: body?.detail };
}
