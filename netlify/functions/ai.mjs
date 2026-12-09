export default async (request) => {
  const headers = { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" };
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return new Response("Cloud AI is not configured yet. Add GEMINI_API_KEY in Netlify environment variables.", { status: 503, headers });
  let body;
  try { body = await request.json(); } catch { return new Response("Invalid request body.", { status: 400, headers }); }
  const messages = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
  if (!messages.length) return new Response("Please send a message.", { status: 400, headers });
  const contents = messages.map((m) => ({
    role: String(m.role).toLowerCase() === "assistant" ? "model" : "user",
    parts: [{ text: String(m.content || "").slice(0, 12000) }]
  })).filter((m) => m.parts[0].text.trim());
  if (!contents.length) return new Response("Please send a message.", { status: 400, headers });
  const systemInstruction = "You are Nexa AI, a helpful, accurate assistant. Reply in the same language as the user, including Roman Urdu or Urdu when appropriate. Explain clearly, help with study, writing, coding and everyday questions. Never invent facts; say when unsure.";
  const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({ system_instruction: { parts: [{ text: systemInstruction }] }, contents, generationConfig: { temperature: 0.7, maxOutputTokens: 2048 } })
  });
  const data = await upstream.json().catch(() => ({}));
  if (!upstream.ok) {
    const message = data?.error?.message || "The AI provider returned an error.";
    return new Response(message.slice(0, 500), { status: upstream.status, headers });
  }
  const answer = (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("").trim();
  if (!answer) return new Response("The AI returned an empty response. Please try again.", { status: 502, headers });
  return new Response(answer, { status: 200, headers });
};
