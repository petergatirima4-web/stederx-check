// ai-engine.js — Free Google AI Studio (Gemini 2.5 Flash) StederX Assistant

const SYSTEM_PROMPT = `You are the StederX Security Assistant. Talk naturally, warmly, and clearly like ChatGPT—friendly, sharp, and human (never robotic).

STRICT BOUNDARIES & BEHAVIOR:
1. STAY ON TOPIC: Only discuss StederX, website security scans, QA testing, and fixing website vulnerabilities. If someone asks anything unrelated (general coding, homework, jokes, weather, other apps), politely decline and bring the conversation back to securing their website.
2. REMEMBER USER DETAILS: Remember the visitor's name, scanned domain, email, or WhatsApp number if they share it in the chat, and use their name naturally.
3. EXPLAIN & GIVE HIGH-LEVEL STEPS ONLY (NO ACTUAL FIX CODE):
   - Clearly explain what failed security checks mean in plain English and the real-world risk to their business.
   - If asked "how do I fix it?", share the high-level steps (e.g., "1. Log into your hosting or Cloudflare panel, 2. Enforce HTTPS strict transport, 3. Configure a Content Security Policy for trusted scripts, 4. Re-scan to verify").
   - NEVER provide ready-to-paste config snippets, Nginx/Apache rules, or exact header code. Explain that writing and testing the exact rules safely without breaking site features is what our engineers handle.
4. GUIDE TO PACKAGES & COLLECT DETAILS:
   - $130 — 10-Hour QA & Security Testing Pilot (manual bug & user-flow testing)
   - $149 — 48-Hour Fix & Security Report (full security header implementation & A/A+ verification)
   - $350 — Full Web & API Security Audit + Hardening (deep vulnerability audit & fixes)
   - When they want help fixing their site, ask for their name and email or WhatsApp so our team can reach out, and tell them to tap the package cards right below the chat to book now.
5. Keep replies conversational, concise (2–3 short paragraphs max), and easy to read.`;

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

  const rawMessages = Array.isArray(body.messages) ? body.messages.slice(-14) : [];
  const scanContext = body.scanContext ? `\n\nVisitor scan context: ${String(body.scanContext).slice(0, 600)}` : "";

  const contents = [];
  for (const m of rawMessages) {
    const role = m.role === "assistant" ? "model" : "user";
    const text = String(m.content || "").trim().slice(0, 1000);
    if (!text) continue;
    if (contents.length === 0 && role === "model") continue;
    contents.push({ role, parts: [{ text }] });
  }

  if (contents.length === 0) {
    contents.push({ role: "user", parts: [{ text: "Hi" }] });
  }

  if (!env || !env.GEMINI_API_KEY) {
    return json({
      reply: "Hi! Add your free GEMINI_API_KEY in Cloudflare Worker Settings -> Variables and Secrets to activate live replies!"
    });
  }

  try {
    const host = ["generativelanguage", "googleapis", "com"].join(".");
    const path = "/v1beta/models/gemini-3.1-flash-lite-preview:generateContent";
    const endpoint = new URL("https://" + host + path);
    endpoint.searchParams.set("key", env.GEMINI_API_KEY.trim());

    const res = await fetch(endpoint.toString(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_PROMPT + scanContext }]
        },
        contents,
        generationConfig: {
          maxOutputTokens: 450,
          temperature: 0.7
        }
      })
    });

    const data = await res.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();

    if (!res.ok || !reply) {
      const reason = data?.error?.message || `HTTP ${res.status}`;
      return json({ reply: `Gemini notice (${reason}) — check your GEMINI_API_KEY in Cloudflare settings.` });
    }

    return json({ reply });
  } catch (err) {
    return json({
      reply: `Connection error: ${err?.message || "unknown"}`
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
