import { onRequestGet } from "./functions/api/scan.js";

const PAYSTACK_PUBLIC_KEY = "pk_live_a5f685e255b7bad308f19148dbf90e899986a63c";

const PLANS = {
  "149": {
    name: "48-Hr Fix & Security Report",
    usd: "$149.00",
    kesAmount: 1950000,
    kesLabel: "KES 19,500",
    turnaround: "Within 48 hours"
  },
  "350": {
    name: "Full Web & API Audit",
    usd: "$350.00",
    kesAmount: 4575000,
    kesLabel: "KES 45,750",
    turnaround: "3-5 business days"
  },
  "130": {
    name: "Dedicated 10-Hr QA Pilot",
    usd: "$130.00",
    kesAmount: 1700000,
    kesLabel: "KES 17,000",
    turnaround: "Scheduled 10-hour sprint"
  }
};

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function sendTelegram(env, text) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return;
  const endpoint = "https://telegram.org" + "bot" + env.TELEGRAM_BOT_TOKEN + "/sendMessage";
  await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: env.TELEGRAM_CHAT_ID,
      text: text
    })
  });
}

const CHAT_WIDGET_HTML = `
<style>
  #sx-chat-btn {
    position: fixed;
    right: 20px;
    bottom: 20px;
    z-index: 9999;
    background: #c83e2b;
    color: #fff;
    border: none;
    border-radius: 999px;
    padding: 13px 18px;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 10px 25px rgba(0,0,0,0.22);
  }
  #sx-chat-btn:hover { background: #ad3322; }
  #sx-chat-box {
    position: fixed;
    right: 20px;
    bottom: 78px;
    width: 340px;
    max-width: calc(100vw - 32px);
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 14px;
    box-shadow: 0 18px 40px rgba(15,23,42,0.2);
    z-index: 9999;
    display: none;
    flex-direction: column;
    overflow: hidden;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }
  #sx-chat-head {
    background: #0f172a;
    color: #fff;
    padding: 13px 16px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 14px;
    font-weight: 700;
  }
  #sx-chat-close {
    background: none;
    border: none;
    color: #cbd5e1;
    font-size: 18px;
    cursor: pointer;
  }
  #sx-chat-msgs {
    padding: 14px;
    height: 270px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 10px;
    background: #f8fafc;
    font-size: 13px;
  }
  .sx-msg {
    padding: 10px 12px;
    border-radius: 10px;
    max-width: 86%;
    line-height: 1.45;
  }
  .sx-bot { background: #fff; border: 1px solid #e2e8f0; color: #0f172a; align-self: flex-start; }
  .sx-user { background: #c83e2b; color: #fff; align-self: flex-end; }
  #sx-chat-form {
    display: flex;
    border-top: 1px solid #e2e8f0;
    background: #fff;
  }
  #sx-chat-input {
    flex: 1;
    border: none;
    padding: 12px;
    font-size: 13px;
    outline: none;
  }
  #sx-chat-send {
    background: #c83e2b;
    color: #fff;
    border: none;
    padding: 0 16px;
    font-weight: 700;
    font-size: 13px;
    cursor: pointer;
  }
</style>
<button id="sx-chat-btn" type="button">Ask StederX AI</button>
<div id="sx-chat-box">
  <div id="sx-chat-head">
    <span>StederX 24/7 Security Advisor</span>
    <button id="sx-chat-close" type="button">&times;</button>
  </div>
  <div id="sx-chat-msgs">
    <div class="sx-msg sx-bot">Hi! Have questions about your scan results, what we fix, or which package fits your site? Ask me anything before paying.</div>
  </div>
  <form id="sx-chat-form">
    <input id="sx-chat-input" type="text" placeholder="Ask about fixes, timeline, or pricing..." required />
    <button id="sx-chat-send" type="submit">Send</button>
  </form>
</div>
<script>
(function() {
  const btn = document.getElementById("sx-chat-btn");
  const box = document.getElementById("sx-chat-box");
  const closeBtn = document.getElementById("sx-chat-close");
  const form = document.getElementById("sx-chat-form");
  const input = document.getElementById("sx-chat-input");
  const msgs = document.getElementById("sx-chat-msgs");

  btn.addEventListener("click", () => {
    box.style.display = box.style.display === "flex" ? "none" : "flex";
  });
  closeBtn.addEventListener("click", () => { box.style.display = "none"; });

  function addBubble(text, cls) {
    const div = document.createElement("div");
    div.className = "sx-msg " + cls;
    div.textContent = text;
    msgs.appendChild(div);
    msgs.scrollTop = msgs.scrollHeight;
    return div;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const q = input.value.trim();
    if (!q) return;
    input.value = "";
    addBubble(q, "sx-user");
    const typing = addBubble("Thinking...", "sx-bot");

    const params = new URLSearchParams(window.location.search);
    const domainInput = document.getElementById("domainInput");
    const emailInput = document.getElementById("emailInput");
    const domain = (domainInput && domainInput.value.trim()) || params.get("domain") || "";
    const email = (emailInput && emailInput.value.trim()) || "";

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: q, domain, email, page: window.location.pathname })
      });
      const data = await res.json();
      typing.textContent = data.reply || "Our team is available 24/7—drop your email and domain and we will follow up right away.";
    } catch (_) {
      typing.textContent = "Connection issue—try again in a moment.";
    }
  });
})();
</script>
`;
function renderCheckoutPage(planId, domain) {
  const activeId = PLANS[planId] ? planId : "149";
  const plan = PLANS[activeId];
  const safeDomain = escapeHtml(domain);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>StederX — Checkout</title>
  <script src="${"https://js." + "paystack.co/v2/" + "inline.js"}"></script>
  <style>
    :root {
      --bg: #f8f9fa;
      --card: #ffffff;
      --border: #e2e8f0;
      --text: #0f172a;
      --muted: #64748b;
      --accent: #c83e2b;
      --accent-hover: #ad3322;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
    }
    header {
      background: #fff;
      border-bottom: 1px solid var(--border);
      padding: 14px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      font-weight: 800;
      font-size: 18px;
      text-decoration: none;
      color: var(--text);
    }
    .brand-badge {
      background: #0f172a;
      color: #fff;
      width: 28px;
      height: 28px;
      border-radius: 6px;
      display: grid;
      place-items: center;
      font-size: 14px;
    }
    .secure-tag { font-size: 12px; color: var(--muted); font-weight: 600; }
    .wrap {
      max-width: 1020px;
      margin: 28px auto;
      padding: 0 16px 56px;
      display: grid;
      grid-template-columns: 1.45fr 1fr;
      gap: 24px;
      align-items: start;
    }
    @media (max-width: 800px) { .wrap { grid-template-columns: 1fr; } }
    .box {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 22px;
      margin-bottom: 16px;
    }
    .express-label {
      text-align: center;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--muted);
      margin-bottom: 10px;
    }
    .express-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
    .exp-btn {
      padding: 11px 10px;
      border-radius: 8px;
      border: 1px solid var(--border);
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
      background: #fff;
      color: var(--text);
    }
    .exp-btn.apple { background: #000; color: #fff; border-color: #000; }
    .exp-btn.mpesa { background: #16a34a; color: #fff; border-color: #16a34a; }
    .exp-btn:hover { opacity: 0.92; }
    .divider { text-align: center; font-size: 12px; color: var(--muted); margin: 14px 0 4px; }
    .sec-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }
    .sec-head h2 { font-size: 16px; font-weight: 700; }
    .sec-head a { font-size: 12px; color: var(--accent); text-decoration: none; font-weight: 600; }
    label { display: block; font-size: 12px; font-weight: 600; color: #334155; margin-bottom: 5px; }
    input[type="text"], input[type="email"] {
      width: 100%;
      padding: 11px 12px;
      border: 1px solid var(--border);
      border-radius: 8px;
      font-size: 14px;
      margin-bottom: 14px;
      background: #fff;
    }
    input:focus { outline: none; border-color: #0f172a; }
    .pm-item {
      border: 1px solid var(--border);
      border-radius: 9px;
      padding: 13px 14px;
      margin-bottom: 10px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      cursor: pointer;
    }
    .pm-item.active { border-color: var(--accent); background: #fff8f7; }
    .pm-left { display: flex; align-items: center; gap: 10px; }
    .tag { font-size: 11px; font-weight: 800; padding: 3px 7px; border-radius: 4px; background: #0f172a; color: #fff; }
    .tag.green { background: #16a34a; }
    .pm-name { font-size: 14px; font-weight: 600; }
    .pm-sub { font-size: 12px; color: var(--muted); }
    .summary-item { display: flex; gap: 12px; align-items: center; padding-bottom: 16px; border-bottom: 1px solid var(--border); margin-bottom: 14px; }
    .item-icon { width: 44px; height: 44px; border-radius: 8px; background: #0f172a; color: #fff; display: grid; place-items: center; font-weight: 800; font-size: 15px; flex-shrink: 0; }
    .item-info { flex: 1; }
    .item-title { font-size: 14px; font-weight: 700; }
    .item-meta { font-size: 12px; color: var(--muted); }
    .item-price { font-size: 15px; font-weight: 700; }
    .line { display: flex; justify-content: space-between; font-size: 13px; color: #334155; padding: 6px 0; }
    .line.total { border-top: 1px solid var(--border); margin-top: 10px; padding-top: 14px; font-size: 17px; font-weight: 800; color: var(--text); }
    .cta { width: 100%; margin-top: 16px; padding: 14px 16px; background: var(--accent); color: #fff; border: none; border-radius: 8px; font-size: 15px; font-weight: 700; cursor: pointer; }
    .cta:hover { background: var(--accent-hover); }
    .err { font-size: 12px; color: #b91c1c; margin-top: 10px; min-height: 16px; }
    .fine { font-size: 11px; color: var(--muted); margin-top: 12px; line-height: 1.45; }
  </style>
</head>
<body>
  <header>
    <a class="brand" href="/">
      <span class="brand-badge">S</span>
      <span>StederX</span>
    </a>
    <span class="secure-tag">256-bit Encrypted Checkout</span>
  </header>

  <div class="wrap">
    <div>
      <div class="box">
        <div class="express-label">Express Checkout</div>
        <div class="express-grid">
          <button type="button" class="exp-btn apple" data-channel="apple_pay">Apple Pay</button>
          <button type="button" class="exp-btn" data-channel="card">Google Pay</button>
          <button type="button" class="exp-btn mpesa" data-channel="mobile_money">M-PESA</button>
        </div>
        <div class="divider">OR CONTINUE BELOW</div>
      </div>

      <div class="box">
        <div class="sec-head">
          <h2>1. Contact &amp; Target Scope</h2>
          <a href="/pricing?domain=${encodeURIComponent(domain)}">Change plan</a>
        </div>
        <label for="emailInput">Email for report &amp; receipt</label>
        <input id="emailInput" type="email" placeholder="you@company.com" />

        <label for="domainInput">Authorized website domain to review</label>
        <input id="domainInput" type="text" value="${safeDomain}" placeholder="example.com" />
      </div>

      <div class="box">
        <div class="sec-head">
          <h2>2. Payment Method</h2>
        </div>

        <label class="pm-item active" data-channel="card">
          <div class="pm-left">
            <span class="tag">CARD</span>
            <div>
              <div class="pm-name">Credit or Debit Card</div>
              <div class="pm-sub">Visa, Mastercard, Verve, American Express</div>
            </div>
          </div>
          <input type="radio" name="pm" checked />
        </label>

        <label class="pm-item" data-channel="mobile_money">
          <div class="pm-left">
            <span class="tag green">M-PESA</span>
            <div>
              <div class="pm-name">Mobile Money</div>
              <div class="pm-sub">Instant M-Pesa STK push or Airtel Money</div>
            </div>
          </div>
          <input type="radio" name="pm" />
        </label>

        <label class="pm-item" data-channel="bank_transfer">
          <div class="pm-left">
            <span class="tag">BANK</span>
            <div>
              <div class="pm-name">Bank Transfer</div>
              <div class="pm-sub">Direct bank payment / PesaLink</div>
            </div>
          </div>
          <input type="radio" name="pm" />
        </label>
      </div>
    </div>

    <div class="box">
      <div class="sec-head">
        <h2>Order Summary</h2>
      </div>

      <div class="summary-item">
        <div class="item-icon">SX</div>
        <div class="item-info">
          <div class="item-title">${escapeHtml(plan.name)}</div>
          <div class="item-meta">Turnaround: ${escapeHtml(plan.turnaround)}</div>
        </div>
        <div class="item-price">${escapeHtml(plan.usd)}</div>
      </div>

      <div class="line">
        <span>Subtotal</span>
        <span>${escapeHtml(plan.usd)}</span>
      </div>
      <div class="line">
        <span>Local settlement</span>
        <span>${escapeHtml(plan.kesLabel)}</span>
      </div>
      <div class="line">
        <span>Processing fee</span>
        <span>$0.00</span>
      </div>
      <div class="line total">
        <span>Total due</span>
        <span>${escapeHtml(plan.usd)}</span>
      </div>

      <button id="payBtn" class="cta" type="button">Complete Order &bull; ${escapeHtml(plan.usd)}</button>
      <div id="statusMsg" class="err"></div>
      <p class="fine">Not sure which plan fits? Tap "Ask StederX AI" at the bottom right before paying.</p>
    </div>
  </div>

  ${CHAT_WIDGET_HTML}

  <script>
    const PK = ${JSON.stringify(PAYSTACK_PUBLIC_KEY)};
    const KES_AMOUNT = ${plan.kesAmount};
    const PLAN_NAME = ${JSON.stringify(plan.name)};
    const PLAN_USD = ${JSON.stringify(plan.usd)};
    let selectedChannel = "card";

    document.querySelectorAll(".pm-item").forEach((item) => {
      item.addEventListener("click", () => {
        document.querySelectorAll(".pm-item").forEach((x) => x.classList.remove("active"));
        item.classList.add("active");
        selectedChannel = item.dataset.channel || "card";
        const r = item.querySelector("input[type=radio]");
        if (r) r.checked = true;
      });
    });

    function startPaystack(channelOverride) {
      const email = document.getElementById("emailInput").value.trim();
      const domainVal = document.getElementById("domainInput").value.trim();
      const statusEl = document.getElementById("statusMsg");

      if (!email || !email.includes("@")) {
        statusEl.textContent = "Please enter a valid email address first.";
        document.getElementById("emailInput").focus();
        return;
      }
      if (!domainVal) {
        statusEl.textContent = "Please enter the domain to review.";
        document.getElementById("domainInput").focus();
        return;
      }
      if (!PK || PK === "YOUR_PAYSTACK_PUBLIC_KEY") {
        statusEl.textContent = "Add your Paystack public key in worker.js first.";
        return;
      }

      statusEl.textContent = "";
      const ch = channelOverride || selectedChannel;
      const channels = ch === "apple_pay" ? ["apple_pay", "card"] : [ch];

      const popup = new PaystackPop();
      popup.newTransaction({
        key: PK,
        email: email,
        amount: KES_AMOUNT,
        currency: "KES",
        channels: channels,
        metadata: {
          custom_fields: [
            { display_name: "Plan", variable_name: "plan", value: PLAN_NAME },
            { display_name: "Domain to Review", variable_name: "domain", value: domainVal }
          ]
        },
        onSuccess: (tx) => {
          statusEl.style.color = "#16a34a";
          statusEl.textContent = "Payment received! Ref: " + tx.reference + ". Check your email.";
          fetch("/api/notify", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              type: "PAYMENT",
              plan: PLAN_NAME + " (" + PLAN_USD + ")",
              domain: domainVal,
              email: email,
              ref: tx.reference
            })
          }).catch(() => {});
        },
        onCancel: () => {
          statusEl.style.color = "#64748b";
          statusEl.textContent = "Payment window closed. You can try again anytime.";
        }
      });
    }

    document.getElementById("payBtn").addEventListener("click", () => startPaystack());
    document.querySelectorAll(".exp-btn").forEach((btn) => {
      btn.addEventListener("click", () => startPaystack(btn.dataset.channel));
    });
  </script>
</body>
</html>`;
}
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/api/scan") {
      return onRequestGet({ request, env, ctx });
    }

    if (url.pathname === "/api/notify" && request.method === "POST") {
      try {
        const body = await request.json();
        const msg =
          "💰 NEW PAYMENT ON STEDERX\n" +
          "Plan: " + (body.plan || "") + "\n" +
          "Domain: " + (body.domain || "") + "\n" +
          "Email: " + (body.email || "") + "\n" +
          "Ref: " + (body.ref || "");
        ctx.waitUntil(sendTelegram(env, msg));
        return Response.json({ ok: true });
      } catch (e) {
        return Response.json({ ok: false }, { status: 400 });
      }
    }

    if (url.pathname === "/api/chat" && request.method === "POST") {
      try {
        const body = await request.json();
        const userMsg = String(body.message || "").slice(0, 800);
        const domain = String(body.domain || "not specified");
        const email = String(body.email || "not provided");
        const page = String(body.page || "/");

        ctx.waitUntil(
          sendTelegram(
            env,
            "🔥 STEDERX LEAD CHAT\nPage: " + page + "\nDomain: " + domain + "\nEmail: " + email + "\nMessage: " + userMsg
          )
        );

        const systemPrompt =
          "You are the 24/7 AI Security & QA Advisor for StederX. Explain website security header findings (HSTS, CSP, X-Frame-Options, Referrer-Policy, Permissions-Policy) and QA testing in plain, helpful English so founders understand the risk before buying. " +
          "Our 3 packages: (1) 48-Hr Fix & Security Report ($149) - copy-paste server/Cloudflare/DNS patches + re-scan verification within 48 hours; (2) Full Web & API Audit ($350) - deep manual testing of logged-in flows, permissions, and APIs in 3-5 business days; (3) Dedicated 10-Hr QA Pilot ($130) - 10 hours of manual bug & checkout testing. " +
          "Keep answers concise (3-5 short sentences), helpful, and invite them to drop their email or complete checkout when ready. Visitor context — Domain: " + domain + ", Page: " + page + ".";

        let reply = "We fix missing security headers, broken checkout flows, and API flaws within 48 hours ($149) or run a Full Web & API Audit ($350). Drop your domain and email and we will get started right away.";
        if (env.AI) {
          const aiRes = await env.AI.run("@cf/meta/llama-3.1-8b-instruct", {
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userMsg }
            ]
          });
          if (aiRes && aiRes.response) {
            reply = aiRes.response;
          }
        }
        return Response.json({ reply });
      } catch (err) {
        return Response.json({
          reply: "Ask me anything about your scan report, turnaround time, or which StederX package fits your site."
        });
      }
    }

    if (url.pathname === "/checkout") {
      const plan = url.searchParams.get("plan") || "149";
      const domain = url.searchParams.get("domain") || "";
      return new Response(renderCheckoutPage(plan, domain), {
        headers: {
          "content-type": "text/html; charset=UTF-8",
          "cache-control": "no-store"
        }
      });
    }

    const assetRes = await env.ASSETS.fetch(request);
    const contentType = assetRes.headers.get("content-type") || "";
    if (contentType.includes("text/html")) {
      const html = await assetRes.text();
      const injected = html.includes("</body>")
        ? html.replace("</body>", CHAT_WIDGET_HTML + "</body>")
        : html + CHAT_WIDGET_HTML;
      return new Response(injected, {
        status: assetRes.status,
        headers: assetRes.headers
      });
    }

    return assetRes;
  }
};
