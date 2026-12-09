// Tells the page which services are ready. It never reveals any key.
import { getProvider } from "../lib/image-providers.mjs";

export default async () => {
  const env = process.env;
  const provider = getProvider(env);
  return new Response(
    JSON.stringify({
      ok: true,
      configured: Boolean(env.ANTHROPIC_API_KEY),
      image: Boolean(provider && provider.isConfigured(env)),
      imageProvider: provider ? provider.label : "",
    }),
    { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } }
  );
};

export const config = { path: "/api/health" };
