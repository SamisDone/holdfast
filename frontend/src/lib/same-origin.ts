const READ_METHODS = ["GET", "HEAD", "OPTIONS"];

export function isAllowedOrigin(request: { method: string; headers: Headers }) {
  if (READ_METHODS.includes(request.method)) return true;
  // Browsers send Origin with every POST, so a request without one is not from our pages.
  const origin = request.headers.get("origin");
  if (!origin || !URL.canParse(origin)) return false;
  return new URL(origin).host === request.headers.get("host");
}
