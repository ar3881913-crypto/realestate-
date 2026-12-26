const GROQ_TRANSCRIPTIONS_URL = "https://api.groq.com/openai/v1/audio/transcriptions";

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

  let incoming;
  try {
    incoming = await request.formData();
  } catch (err) {
    console.error("Invalid multipart form data in /api/transcribe:", err);
    return jsonResponse({ error: { message: "Invalid audio upload." } }, 400);
  }

  const audioFile = incoming.get("file");
  if (!audioFile) {
    return jsonResponse({ error: { message: "Audio file is required." } }, 400);
  }

  const outbound = new FormData();
  outbound.append("file", audioFile);
  outbound.append("model", incoming.get("model") || "whisper-large-v3-turbo");
  outbound.append("temperature", incoming.get("temperature") || "0.2");

  try {
    const upstream = await fetch(GROQ_TRANSCRIPTIONS_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`
      },
      body: outbound
    });

    const data = await upstream.json().catch(() => ({
      error: { message: `Groq Transcription API returned HTTP ${upstream.status}` }
    }));

    if (!upstream.ok) {
      console.error("Groq transcription API error:", upstream.status, data);
    }

    return jsonResponse(data, upstream.status);
  } catch (err) {
    console.error("Groq transcription proxy failure:", err);
    return jsonResponse({ error: { message: "Failed to reach Groq Transcription API." } }, 502);
  }
};

export const config = {
  path: "/api/transcribe"
};
