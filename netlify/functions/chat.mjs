// Netlify Function: proxies chat requests to the Anthropic API.
// Keeps the API key server-side and validates a shared access key.

function isAuthorised(req) {
  const accessKey = req.headers.get("x-access-key");
  return Boolean(accessKey && process.env.ACCESS_KEY && accessKey === process.env.ACCESS_KEY);
}

function getAnthropicApiUrl() {
  return `${(process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com").replace(/\/$/, "")}/v1/messages`;
}

export default async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  if (!isAuthorised(req)) {
    return new Response("Unauthorized", { status: 401 });
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return new Response("Server misconfigured: ANTHROPIC_API_KEY missing", { status: 500 });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }

  const { system, messages } = body || {};
  if (!system || !Array.isArray(messages)) {
    return new Response("Missing system or messages", { status: 400 });
  }

  try {
    const upstream = await fetch(getAnthropicApiUrl(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 1024,
        system,
        messages,
      }),
    });

    const text = await upstream.text();
    return new Response(text, {
      status: upstream.status,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(`Upstream error: ${err.message}`, { status: 502 });
  }
};

export const config = {
  path: "/api/chat",
};
