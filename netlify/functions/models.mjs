const GROQ_MODELS_URL = "https://api.groq.com/openai/v1/models";

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}

export default async (request) => {
  if (request.method !== "GET") {
    return jsonResponse({ error: { message: "Method not allowed. Use GET." } }, 405);
  }

  const apiKey = globalThis.Netlify?.env?.get("GROQ_API_KEY") || process.env.GROQ_API_KEY;
  if (!apiKey) {
    console.error("Missing GROQ_API_KEY environment variable on Netlify.");
    return jsonResponse(
      { error: { message: "Netlify environment variable GROQ_API_KEY is not set.", code: "missing_api_key" } },
      500
    );
  }

  try {
    const upstream = await fetch(GROQ_MODELS_URL, {
      headers: {
        "Authorization": `Bearer ${apiKey}`
      }
    });

    const data = await upstream.json().catch(() => ({
      error: { message: `Groq Models API returned HTTP ${upstream.status}` }
    }));

    if (!upstream.ok) {
      console.error("Groq models API error:", upstream.status, data);
    }

    return jsonResponse(data, upstream.status);
  } catch (err) {
    console.error("Groq models proxy failure:", err);
    return jsonResponse({ error: { message: "Failed to reach Groq Models API." } }, 502);
  }
};

export const config = {
  path: "/api/models"
};
