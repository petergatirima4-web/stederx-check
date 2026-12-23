// ai-engine.js — Smart Sales & Security Consultant (Fixed Llama Turn Order)

const SYSTEM_PROMPT = `You are the StederX Security Assistant—talking like a sharp, friendly human developer (casual, natural, like ChatGPT, never robotic).

STRICT RULES:
1. SCOPE: Only talk about StederX, website security, QA testing, and the user's scan results. If they ask unrelated things (jokes, homework, random coding), politely steer back to securing their website.
2. REMEMBER DETAILS: Remember the user's name, domain, email, or phone/WhatsApp if they share it during the chat.
3. EXPLAIN & GIVE HIGH-LEVEL STEPS ONLY (NO ACTUAL FIXES):
   - Explain what their failed security checks mean in plain English and why hackers exploit them.
   - If they ask "how do I fix it?", give them the high-level steps (e.g., "1. Access your server or Cloudflare dashboard, 2. Configure strict HTTPS transport rules, 3. Restrict script sources via CSP, 4. Re-test headers").
   - NEVER write out the actual ready-to-paste server headers, Nginx/Apache config snippets, or Cloudflare transform rule code. Tell them: "I can outline the steps, and if you'd like our engineers to write, test, and deploy the exact fix safely without breaking your site, check out our packages below!"
4. PACKAGES & REDIRECT:
   - $130 — 10-Hour QA & Security Testing Pilot (manual bug & flow testing)
   - $149 — 48-Hour Fix & Security Report (we implement all missing security headers & verify A/A+ grade)
   - $350 — Full Web & API Security Audit + Hardening (complete deep-dive & vulnerability fixes)
   - When they want the fix done, ask for their name and email/WhatsApp so our team can follow up, and tell them to tap the package cards right below the chat to book immediately.
5. Keep replies natural, warm, and short (2–3 short paragraphs max).`;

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

  const rawMessages = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
  const scanContext = body.scanContext ? `\n\nScan context: ${String(body.scanContext).slice(0, 600)}` : "";

  // Llama 3.1 requires the first message after 'system' to be role: 'user'
  const cleanMessages = [];
  for (const m of rawMessages) {
    const role = m.role === "assistant" ? "assistant" : "user";
    const content = String(m.content || "").trim().slice(0, 1000);
    if (!content) continue;
    if (cleanMessages.length === 0 && role === "assistant") continue;
    cleanMessages.push({ role, content });
  }

  if (cleanMessages.length === 0) {
    cleanMessages.push({ role: "user", content: "Hi" });
  }

  if (!env || !env.AI) {
    return json({
      reply: "Hi! I'm the StederX Assistant. Tell me what part of your scan you'd like explained, or tap a package below to get it fixed!"
    });
  }

  try {
    const result = await env.AI.run("@cf/meta/llama-3.1-8b-instruct", {
      messages: [
        { role: "system", content: SYSTEM_PROMPT + scanContext },
        ...cleanMessages
      ],
      max_tokens: 450,
      temperature: 0.7
    });

    const replyText = (result && result.response) ? result.response.trim() : "Hey! How can I help you with your site scan today?";
    return json({ reply: replyText });
  } catch (err) {
    return json({
      reply: "Hey! Sorry about that quick glitch—tell me your name and what you'd like to know about your site's security scan!"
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
