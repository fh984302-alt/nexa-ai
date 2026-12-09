// POST /api/image  { prompt, style, ratio, quality, seed }  ->  image bytes
// The provider key is read from environment variables and never leaves the server.
import { limited, clientIp, originBlocked, json } from "../lib/guard.mjs";
import { getProvider, ProviderError, STYLE_TAGS, RATIOS, sizeFor } from "../lib/image-providers.mjs";

const MESSAGES = {
  auth: [503, "The image key was rejected. The site owner should check the image key in Netlify."],
  credit: [503, "The image service is out of credit. The site owner needs to add credit."],
  busy: [429, "The image service is busy. Try again in a moment."],
  bad_request: [400, "The image service could not use that prompt. Try different words."],
  timeout: [504, "The image took too long. Try again, or choose Standard quality."],
  upstream: [502, "The image service had a problem. Try again in a moment."],
};

export default async (req) => {
  if (req.method !== "POST") return json(405, "Use POST.");
  if (originBlocked(req)) return json(403, "This site is not allowed to use the image service.");

  const env = process.env;
  const provider = getProvider(env);
  if (!provider) return json(503, "Image generation is not set up. The site owner chose an unknown provider.");
  if (!provider.isConfigured(env)) return json(503, "Image generation is not switched on yet. The site owner needs to add the image key.");
  if (limited("img", clientIp(req), Number(env.NEXA_IMAGE_RPM) || 10)) return json(429, "You are making images very fast. Wait a few seconds and try again.");

  let body;
  try { body = await req.json(); } catch { return json(400, "That request could not be read."); }
  const prompt = body && typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (prompt.length < 3 || prompt.length > 1200) return json(400, "Describe the image in 3 to 1200 characters.");
  if (!STYLE_TAGS[body.style]) return json(400, "Choose one of the listed styles.");
  if (!RATIOS[body.ratio]) return json(400, "Choose one of the listed sizes.");
  const quality = body.quality === "hd" ? "hd" : "standard";
  const seed = Number.isInteger(body.seed) && body.seed >= 0 && body.seed <= 2147483647 ? body.seed : Math.floor(Math.random() * 2147483647);

  const fullPrompt = `${prompt}. ${STYLE_TAGS[body.style]}`;
  const timeout = Number(env.NEXA_IMAGE_TIMEOUT_MS) || 26000;
  const run = (q) => {
    const size = sizeFor(body.ratio, q);
    return provider
      .generate({ prompt: fullPrompt, ...size, seed, quality: q, env, signal: AbortSignal.timeout(timeout) })
      .then((r) => ({ ...r, size }));
  };

  let result;
  try {
    try {
      result = await run(quality);
    } catch (e) {
      // If the HD request is refused, quietly fall back to Standard.
      if (quality === "hd" && e instanceof ProviderError && e.kind === "bad_request") result = await run("standard");
      else throw e;
    }
  } catch (e) {
    const kind = e instanceof ProviderError ? e.kind : "upstream";
    console.error("image failed", provider.label, kind, e && e.detail);
    const [status, message] = MESSAGES[kind] || MESSAGES.upstream;
    return json(status, message);
  }

  return new Response(result.bytes, {
    headers: {
      "Content-Type": result.mime,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Nexa-Seed": String(seed),
      "X-Nexa-Model": result.model,
      "X-Nexa-Provider": provider.label,
      "X-Nexa-Size": `${result.size.width}x${result.size.height}`,
    },
  });
};

export const config = { path: "/api/image" };
