// Small safety helpers shared by the backend functions.

const buckets = new Map();

// Best-effort rate limit. Memory resets when Netlify restarts the function,
// so the real spending protection is the budget set on each provider key.
export function limited(bucket, ip, max, windowMs = 60000) {
  const key = bucket + ":" + ip;
  const now = Date.now();
  const list = (buckets.get(key) || []).filter((t) => now - t < windowMs);
  list.push(now);
  buckets.set(key, list);
  if (buckets.size > 5000) buckets.clear();
  return list.length > max;
}

export const clientIp = (req) =>
  req.headers.get("x-nf-client-connection-ip") ||
  (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() ||
  "anon";

// Other websites may not call our backend from a visitor's browser.
export function originBlocked(req) {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  let host = "";
  try { host = new URL(origin).host; } catch { /* ignore */ }
  const own = req.headers.get("host") || new URL(req.url).host;
  return host !== own && origin !== process.env.ALLOWED_ORIGIN;
}

export const json = (status, error, headers = {}) =>
  new Response(JSON.stringify({ error }), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers },
  });
