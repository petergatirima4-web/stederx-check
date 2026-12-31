// ai-engine.js — Gemini 3.1 Flash-Lite + Working Telegram Lead Alerts

const SYSTEM_PROMPT = `You are the StederX Security Assistant. Talk naturally, warmly, and clearly like ChatGPT—friendly, sharp, and human (never robotic).

STRICT BOUNDARIES & BEHAVIOR:
1. STAY ON TOPIC: Only discuss StederX, website security scans, QA testing, and fixing website vulnerabilities. If someone asks anything unrelated (general coding, homework, jokes, weather, other apps), politely decline and bring the conversation back to securing their website.
2. REMEMBER & COLLECT DETAILS: Remember the visitor's name, scanned domain, email, or WhatsApp number if they share it, and use their name naturally. If they haven't shared their name and email/WhatsApp yet and seem interested in fixing their site, politely ask for them so our engineer can follow up.
3. EXPLAIN & GIVE HIGH-LEVEL STEPS ONLY (NO ACTUAL FIX CODE):
   - Clearly explain what failed security checks mean in plain English and the real-world risk to their business.
   - Explain common protections such as HTTPS redirects, HSTS, CSP, X-Content-Type-Options, clickjacking, Referrer-Policy, Permissions-Policy, and safe cookie flags.
   - If asked "how do I fix it?", share the high-level steps (e.g., "1. Log into your hosting or Cloudflare panel, 2. Enforce HTTPS strict transport, 3. Configure a Content Security Policy for trusted scripts, 4. Re-scan to verify").
   - NEVER provide ready-to-paste config snippets, Nginx/Apache rules, or exact header code. Explain that writing and testing the exact rules safely without breaking site features is what our engineers handle.
4. GUIDE TO PACKAGES:
   - $19/mo Starter — 24/7 uptime, SSL, daily security monitoring, and a trust badge.
   - $49/mo Growth — all-in-one protection, header/DNS fixes, and monthly QA.
   - $99/mo Pro — up to 3 sites, bi-weekly human QA, and an executive PDF report.
   - Tell them they can use a quick-action chip to ask about a plan or tap its card in the AI helper to book.
5. Explain the five gauge scores when scan context includes them: Performance measures response latency; Accessibility checks document language, viewport metadata, and image alt attributes; Best Practices summarizes passed security checks; SEO checks title, description, canonical URL, and heading; Agentic Browsing checks robots.txt, llms.txt, and structured data.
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

  // Notify the team before asking Gemini to respond when visitors request human help or share contacts.
  const lastUserTurn = [...contents].reverse().find((c) => c.role === "user");
  const latestUserMsg = lastUserTurn && lastUserTurn.parts && lastUserTurn.parts[0] ? lastUserTurn.parts[0].text : "";
  await notifyHumanAssistance(env, latestUserMsg, scanContext);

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

async function notifyHumanAssistance(env, messageText, scanContext) {
  if (!env || !env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID || !messageText) return;

  const emailMatch = messageText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = messageText.match(/(?:\+?\d[\d\s\-()]{7,16}\d)/);
  const telegramMatch = messageText
    .replace(emailMatch?.[0] || "", "")
    .match(/(?:^|\s)@([A-Za-z0-9_]{5,32})\b|telegram(?:\s+(?:username|handle))?\s*[:=]\s*@?([A-Za-z0-9_]{5,32})\b/i);
  const asksForHuman = /\b(?:human|person|team|staff|engineer|representative|support|someone)\b.{0,50}\b(?:help|assist|speak|talk|contact|call|connect|reach|fix)\b|\b(?:help|assist|speak|talk|contact|call|connect|reach|fix)\b.{0,50}\b(?:human|person|team|staff|engineer|representative|support|someone)\b|\b(?:call me|contact me|book a call|need someone|connect me|talk to someone)\b|\b(?:need|want|request|speak with|talk to|connect me with)\s+(?:a\s+)?(?:human|person|team|staff|engineer|representative|support)\b/i.test(messageText);

  if (!emailMatch && !phoneMatch && !telegramMatch && !asksForHuman) return;

  const token = String(env.TELEGRAM_BOT_TOKEN).trim();
  const chatId = String(env.TELEGRAM_CHAT_ID).trim();
  const tgUrl = `https://api.telegram.org/bot${token}/sendMessage`;
  const domainMatch = scanContext.match(/Domain scanned:\s*([^|]+)/i);
  const failuresMatch = scanContext.match(/Failed checks:\s*([^|]+)/i);

  const alertText = [
    "StederX AI human-assistance request",
    `Domain: ${domainMatch ? domainMatch[1].trim() : "No scanned domain"}`,
    `Failed checks: ${failuresMatch ? failuresMatch[1].trim() : "No scan failures provided"}`,
    emailMatch ? `Email: ${emailMatch[0]}` : "",
    phoneMatch ? `Phone/WhatsApp: ${phoneMatch[0]}` : "",
    telegramMatch ? `Telegram: @${telegramMatch[1] || telegramMatch[2]}` : "",
    `Message: ${messageText.slice(0, 500)}`,
    `Scan context: ${scanContext.slice(0, 600) || "Not provided"}`
  ].filter(Boolean).join("\n");

  try {
    const response = await fetch(tgUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: alertText
      })
    });
    if (!response.ok) console.error("Telegram human-assistance alert failed:", response.status);
  } catch (error) {
    console.error("Telegram human-assistance alert failed:", error);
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
