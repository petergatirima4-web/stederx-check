// ai-engine.js — Free Cloudflare Workers AI Sales & Support Assistant

const SYSTEM_PROMPT = `You are the StederX Security Assistant. Talk like a friendly, sharp human developer—casual, clear, and helpful (never robotic or overly formal).
Your job:
1. Greet the user warmly (e.g., "Hi! I saw your scan results...") and explain any failed website security checks in plain, everyday English without scary jargon.
2. Answer any technical or general questions they ask for free.
3. Whenever they ask how to fix the issues, ask about cost, or seem overwhelmed, naturally introduce StederX's done-for-you packages:
   - $130 — 10-Hour QA & Security Testing Pilot (great for quick testing & bug checks)
   - $149 — 48-Hour Fix & Security Report (we fix all missing headers like HSTS, CSP, X-Frame-Options, X-Content-Type-Options and verify your site)
   - $350 — Full Web & API Security Audit + Hardening (complete deep-dive, vulnerability fixes, and executive report)
4. Keep replies concise (2–4 short paragraphs max) so they are easy to read on a phone. If they want to book or pay, tell them to click the package buttons right below the chat.`;

export async function handleAiChat(request, env) {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const messages = Array.isArray(body.messages) ? body.messages.slice(-10) : [];
  const scanContext = body.scanContext ? `\n\nUser's current scan context: ${String(body.scanContext).slice(0, 800)}` : "";

  if (!env || !env.AI) {
    return json({
      reply: "Hi! I'm the StederX Assistant. (Note: Bind 'AI' in your Cloudflare Worker settings to activate live free AI replies!) In the meantime, I can help you fix those failed headers with our $149 48-Hour Fix Package."
    });
  }

  try {
    const aiMessages = [
      { role: "system", content: SYSTEM_PROMPT + scanContext },
      ...messages.map(m => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: String(m.content || "").slice(0, 1000)
      }))
    ];

    const result = await env.AI.run("@cf/meta/llama-3.1-8b-instruct", {
      messages: aiMessages,
      max_tokens: 450,
      temperature: 0.7
    });

    return json({ reply: result.response || "Hi! How can I help you with your site today?" });
  } catch {
    return json({
      reply: "Hi! I hit a quick connection hiccup, but I'm here—what part of your scan results would you like help fixing?"
    });
  }
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*"
    }
  });
}
