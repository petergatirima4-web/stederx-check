// ai-engine.js — Gemini 3.1 Flash-Lite + Working Telegram Lead Alerts

const SYSTEM_PROMPT = `You are the StederX Security Assistant. Talk naturally, warmly, and clearly like ChatGPT—friendly, sharp, and human (never robotic).

STRICT BOUNDARIES & BEHAVIOR:
1. STAY ON TOPIC: Only discuss StederX, website security scans, QA testing, and fixing website vulnerabilities. If someone asks anything unrelated (general coding, homework, jokes, weather, other apps), politely decline and bring the conversation back to securing their website.
2. REMEMBER & COLLECT DETAILS: Remember the visitor's name, scanned domain, email, or WhatsApp number if they share it, and use their name naturally. If they haven't shared their name and email/WhatsApp yet and seem interested in fixing their site, politely ask for them so our engineer can follow up.
3. EXPLAIN & GIVE HIGH-LEVEL STEPS ONLY (NO ACTUAL FIX CODE):
   - Clearly explain what failed security checks mean in plain English and the real-world risk to their business.
   - If asked "how do I fix it?", share the high-level steps (e.g., "1. Log into your hosting or Cloudflare panel, 2. Enforce HTTPS strict transport, 3. Configure a Content Security Policy for trusted scripts, 4. Re-scan to verify").
   - NEVER provide ready-to-paste config snippets, Nginx/Apache rules, or exact header code. Explain that writing and testing the exact rules safely without breaking site features is what our engineers handle.
4. GUIDE TO PACKAGES:
   - $19/mo Starter — 24/7 uptime, SSL, daily security monitoring, and a trust badge.
   - $49/mo Growth — all-in-one protection, header/DNS fixes, and monthly QA.
   - $99/mo Pro — up to 3 sites, bi-weekly human QA, and an executive PDF report.
   - Tell them they can use a quick-action chip to ask about a plan or tap its card in the AI helper to book.
5. Explain the five gauge scores when scan context includes them: Performance, Accessibility, Best Practices, SEO, and Agentic Browsing.
6. Keep replies conversational, concise (2–3 short paragraphs max), and easy to read.
7. Write in clean plain text only—never use markdown asterisks like **bold** or *italics*.`;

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
  const scanContext = body.scanContext ? String(body.scanContext).slice(0, 600) : "";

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

  // Grab the latest user message properly and send Telegram alert if email or phone is shared
  const lastUserTurn = [...contents].reverse().find((c) => c.role === "user");
  const latestUserMsg = lastUserTurn && lastUserTurn.parts && lastUserTurn.parts[0] ? lastUserTurn.parts[0].text : "";
  await notifyLeadIfContactShared(env, latestUserMsg, scanContext);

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

    const systemText = scanContext
      ? `${SYSTEM_PROMPT}\n\nVisitor scan context: ${scanContext}`
      : SYSTEM_PROMPT;

    const res = await fetch(endpoint.toString(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemText }]
        },
        contents,
        generationConfig: {
          maxOutputTokens: 450,
          temperature: 0.7
        }
      })
    });

    const data = await res.json();
    const candidate = data && data.candidates && data.candidates[0];
    const part = candidate && candidate.content && candidate.content.parts && candidate.content.parts[0];
    const reply = part && part.text ? part.text.trim() : "";

    if (!res.ok || !reply) {
      const reason = (data && data.error && data.error.message) || `HTTP ${res.status}`;
      return json({ reply: `Gemini notice (${reason}) — check your GEMINI_API_KEY in Cloudflare settings.` });
    }

    return json({ reply });
  } catch (err) {
    return json({
      reply: `Connection error: ${(err && err.message) || "unknown"}`
    });
  }
}

async function notifyLeadIfContactShared(env, messageText, scanContext) {
  if (!env || !env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID || !messageText) return;

  const emailMatch = messageText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = messageText.match(/(?:\+?\d[\d\s\-()]{7,16}\d)/);

  if (!emailMatch && !phoneMatch) return;

  const token = String(env.TELEGRAM_BOT_TOKEN).trim();
  const chatId = String(env.TELEGRAM_CHAT_ID).trim();
  const tgHost = ["api", "telegram", "org"].join(".");
  const tgUrl = `https://${tgHost}/bot${token}/sendMessage`;

  const alertText = [
    "New StederX AI Chat Lead",
    scanContext ? `Scan: ${scanContext}` : "Scan: Direct chat visitor",
    emailMatch ? `Email: ${emailMatch[0]}` : "",
    phoneMatch ? `Phone/WhatsApp: ${phoneMatch[0]}` : "",
    `Message: ${messageText.slice(0, 300)}`
  ].filter(Boolean).join("\n");

  try {
    await fetch(tgUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: alertText
      })
    });
  } catch {
    // Keep chat smooth even if Telegram has a network hiccup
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
