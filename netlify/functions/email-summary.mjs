// Netlify Function: creates an editable email summary from diary card data.
// Keeps the Anthropic API key server-side and validates a shared access key.

function isAuthorised(req) {
  const accessKey = req.headers.get("x-access-key");
  return Boolean(accessKey && process.env.ACCESS_KEY && accessKey === process.env.ACCESS_KEY);
}

function getAnthropicApiUrl() {
  return `${(process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com").replace(/\/$/, "")}/v1/messages`;
}

function extractJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch {
      return null;
    }
  }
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

  const { entry, recentEntries = [] } = body || {};
  if (!entry || typeof entry !== "object") {
    return new Response("Missing diary entry", { status: 400 });
  }

  const system = `You write concise DBT diary-card email drafts in UK English.
Return JSON only with exactly two string fields: "subject" and "body".
Do not diagnose, over-interpret, or add facts not present in the diary data.
Use plain language, first person, and a practical tone.
If risk, self-harm urges, or acted-on urges are present, mention them clearly and calmly as something to discuss.`;

  const prompt = {
    task: "Create an editable email draft summarising today's diary card for a therapist or support contact.",
    today: entry,
    recentEntries: Array.isArray(recentEntries) ? recentEntries.slice(0, 14) : [],
  };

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
        max_tokens: 700,
        system,
        messages: [
          {
            role: "user",
            content: JSON.stringify(prompt),
          },
        ],
      }),
    });

    if (!upstream.ok) {
      return new Response("Model request failed", { status: upstream.status });
    }

    const data = await upstream.json();
    const text = (data.content || [])
      .filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("\n")
      .trim();
    const draft = extractJson(text);

    if (!draft || typeof draft.subject !== "string" || typeof draft.body !== "string") {
      return new Response("Invalid model response", { status: 502 });
    }

    return Response.json({
      subject: draft.subject.trim(),
      body: draft.body.trim(),
    });
  } catch (err) {
    return new Response(`Upstream error: ${err.message}`, { status: 502 });
  }
};

export const config = {
  path: "/api/email-summary",
};
