const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}

export default async (request) => {
  if (request.method !== "POST") {
    return jsonResponse({ error: { message: "Method not allowed. Use POST." } }, 405);
  }

  const apiKey = globalThis.Netlify?.env?.get("GROQ_API_KEY") || process.env.GROQ_API_KEY;
  if (!apiKey) {
    console.error("Missing GROQ_API_KEY environment variable on Netlify.");
    return jsonResponse(
      { error: { message: "Netlify environment variable GROQ_API_KEY is not set.", code: "missing_api_key" } },
      500
    );
  }

  let body;
  try {
    body = await request.json();
  } catch (err) {
    console.error("Invalid JSON body in /api/chat:", err);
    return jsonResponse({ error: { message: "Invalid JSON request body." } }, 400);
  }

  const { model, messages, temperature = 0.7, max_tokens = 1500 } = body || {};
  if (!Array.isArray(messages) || messages.length === 0) {
    return jsonResponse({ error: { message: "Messages array is required." } }, 400);
  }

  try {
    const upstream = await fetch(GROQ_CHAT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: model || "openai/gpt-oss-120b",
        messages,
        temperature,
        max_tokens
      })
    });

    const data = await upstream.json().catch(() => ({
      error: { message: `Groq API returned HTTP ${upstream.status}` }
    }));

    if (!upstream.ok) {
      console.error("Groq chat API error:", upstream.status, data);
    }

    return jsonResponse(data, upstream.status);
  } catch (err) {
    console.error("Groq chat proxy failure:", err);
    return jsonResponse({ error: { message: "Failed to reach Groq API." } }, 502);
  }
};

export const config = {
  path: "/api/chat"
};
