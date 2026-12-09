// Image providers. To switch provider, set NEXA_IMAGE_PROVIDER in Netlify.
// To add a new one, add an entry to PROVIDERS with the same three members:
//   label, isConfigured(env), generate({ prompt, width, height, seed, quality, env, signal })
// generate() must return { bytes: ArrayBuffer, mime: "image/png", model: "name" }
// and throw ProviderError(kind) on failure.

export class ProviderError extends Error {
  // kind: auth | credit | busy | bad_request | timeout | upstream
  constructor(kind, detail = "") {
    super(kind);
    this.kind = kind;
    this.detail = detail;
  }
}

function fromStatus(status, detail) {
  if (status === 401 || status === 403) return new ProviderError("auth", detail);
  if (status === 402) return new ProviderError("credit", detail);
  if (status === 429 || status === 503) return new ProviderError("busy", detail);
  if (status === 400 || status === 404 || status === 422) return new ProviderError("bad_request", detail);
  return new ProviderError("upstream", detail);
}

async function call(url, init) {
  try {
    return await fetch(url, init);
  } catch (e) {
    if (e && (e.name === "TimeoutError" || e.name === "AbortError")) throw new ProviderError("timeout");
    throw new ProviderError("upstream", e && e.message);
  }
}

const pollinations = {
  label: "Pollinations",
  isConfigured: (env) => Boolean(env.POLLINATIONS_API_KEY),
  async generate({ prompt, width, height, seed, quality, env, signal }) {
    const std = env.NEXA_IMAGE_MODEL || "tongyi-mai/z-image-turbo";
    const model = quality === "hd" ? env.NEXA_IMAGE_MODEL_HD || std : std;
    const qs = new URLSearchParams({ model, width: String(width), height: String(height), seed: String(seed) });
    const url = `https://gen.pollinations.ai/image/${encodeURIComponent(prompt)}?${qs}`;
    const res = await call(url, { headers: { Authorization: `Bearer ${env.POLLINATIONS_API_KEY}` }, signal });
    if (!res.ok) throw fromStatus(res.status, (await res.text().catch(() => "")).slice(0, 200));
    const mime = res.headers.get("content-type") || "";
    if (!mime.startsWith("image/")) throw new ProviderError("upstream", "not an image: " + mime);
    return { bytes: await res.arrayBuffer(), mime: mime.split(";")[0], model };
  },
};

// Optional second provider that proves the design is swappable.
// It has only been tested with a stand-in, not with the live OpenAI service.
const openai = {
  label: "OpenAI",
  isConfigured: (env) => Boolean(env.OPENAI_API_KEY),
  async generate({ prompt, width, height, env, signal }) {
    const model = env.OPENAI_IMAGE_MODEL || "gpt-image-1";
    const size = width > height ? "1536x1024" : height > width ? "1024x1536" : "1024x1024";
    const res = await call("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { "content-type": "application/json", Authorization: `Bearer ${env.OPENAI_API_KEY}` },
      body: JSON.stringify({ model, prompt, size, n: 1 }),
      signal,
    });
    if (!res.ok) throw fromStatus(res.status, (await res.text().catch(() => "")).slice(0, 200));
    const data = await res.json();
    const b64 = data && data.data && data.data[0] && data.data[0].b64_json;
    if (!b64) throw new ProviderError("upstream", "no image in response");
    const buf = Buffer.from(b64, "base64");
    return { bytes: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), mime: "image/png", model };
  },
};

export const PROVIDERS = { pollinations, openai };
export const getProvider = (env) => PROVIDERS[env.NEXA_IMAGE_PROVIDER || "pollinations"] || null;

// Style words are added on the server so every style behaves the same way.
export const STYLE_TAGS = {
  Realistic: "photorealistic, natural lighting, 85mm lens, shallow depth of field, true-to-life textures, ultra detailed, sharp focus, high resolution",
  Cinematic: "cinematic film still, dramatic lighting, anamorphic lens, volumetric light, rich color grading, fine film grain, ultra detailed, sharp focus",
  "3D": "high-quality 3D render, soft studio lighting, subsurface scattering, ray tracing, realistic materials, ultra detailed, crisp edges",
  Anime: "anime illustration, clean line art, cel shading, vibrant colors, detailed background, studio quality, sharp details",
  "Digital art": "digital painting, concept art, rich colors, intricate details, painterly light, polished, high resolution",
  Illustration: "refined editorial illustration, confident linework, balanced composition, subtle gradients, clean modern look, high detail",
};

export const RATIOS = {
  "1:1": [1, 1],
  "16:9": [16, 9],
  "9:16": [9, 16],
  "4:3": [4, 3],
  "3:4": [3, 4],
  "3:2": [3, 2],
  "2:3": [2, 3],
};

// Sizes are always multiples of 16. HD uses a longer edge.
export function sizeFor(ratio, quality) {
  const [w, h] = RATIOS[ratio];
  const long = quality === "hd" ? 1536 : 1024;
  const snap = (n) => Math.max(256, Math.round(n / 16) * 16);
  return w >= h ? { width: long, height: snap((long * h) / w) } : { width: snap((long * w) / h), height: long };
}
