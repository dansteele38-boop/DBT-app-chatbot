const ANTHROPIC_VERSION = "2023-06-01";
const MODEL = "claude-sonnet-4-6";

function jsonResponse(body, status = 200) {
  return Response.json(body, { status });
}

function readTextContent(content) {
  if (!Array.isArray(content)) return "";
  return content
    .filter(block => block?.type === "text")
    .map(block => block.text || "")
    .join("\n")
    .trim();
}

export default async (req) => {
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const configuredAccessKey = process.env.ACCESS_KEY;
  if (configuredAccessKey) {
    const accessKey = req.headers.get("x-access-key");
    if (accessKey !== configuredAccessKey) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON" }, 400);
  }

  const { system, messages } = body || {};
  if (!system || !Array.isArray(messages)) {
    return jsonResponse({ error: "Missing system or messages" }, 400);
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  const baseUrl = process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com";
  if (!apiKey) {
    return jsonResponse({ error: "Anthropic is not configured on the server" }, 500);
  }

  try {
    const upstream = await fetch(`${baseUrl.replace(/\/$/, "")}/v1/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": ANTHROPIC_VERSION,
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 1024,
        system,
        messages,
      }),
    });

    const responseText = await upstream.text();
    let data = {};
    try {
      data = responseText ? JSON.parse(responseText) : {};
    } catch {
      data = { error: responseText || "Anthropic returned an invalid response" };
    }

    if (!upstream.ok) {
      const message = data?.error?.message || data?.error || "Anthropic request failed";
      return jsonResponse({ error: message }, upstream.status);
    }

    return jsonResponse({
      content: data.content || [],
      text: readTextContent(data.content),
      model: data.model,
    });
  } catch (err) {
    return jsonResponse({ error: err?.message || "Upstream request failed" }, 502);
  }
};

export const config = {
  path: "/api/chat",
};
