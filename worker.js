import { onRequestGet } from "./functions/api/scan.js";
import { handleAiChat } from "./ai-engine.js";
import { handleHeaderScan, handleHeaderStats } from "./headers-engine.js";
const FALLBACK_PAYSTACK_PUBLIC_KEY = "pk_live_a5f685e255b7bad308f19148dbf90e899986a63c";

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

function cleanDomain(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/[^a-z0-9.-]/g, "");
}

async function sendTelegram(env, text) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return;
  const endpoint = `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`;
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
<div id="stederx-chat" style="position:fixed;bottom:18px;right:18px;z-index:9999;font-family:system-ui,sans-serif;">
  <button id="stederx-chat-btn" type="button" style="background:#0f172a;color:#fff;border:1px solid #334155;border-radius:9999px;padding:10px 16px;font-size:13px;font-weight:500;cursor:pointer;">
    Ask StederX
  </button>
</div>
`;

function renderCheckoutPage(planId, domain, paystackPublicKey) {
  const activeId = PLANS[planId] ? planId : "149";
  const plan = PLANS[activeId];
  const safeDomain = escapeHtml(domain);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>StederX Checkout — ${escapeHtml(plan.name)}</title>
  <script src="https://js.paystack.co/v1/inline.js"></script>
</head>
<body style="margin:0;background:#0b1120;color:#f8fafc;font-family:system-ui,-apple-system,sans-serif;">
  <main style="max-width:520px;margin:40px auto;padding:24px;background:#111827;border:1px solid #1f2937;border-radius:12px;">
    <p style="margin:0 0 6px;font-size:12px;color:#94a3b8;">StederX Security & QA</p>
    <h1 style="margin:0 0 16px;font-size:20px;font-weight:600;">${escapeHtml(plan.name)}</h1>
    <div style="display:flex;justify-content:space-between;padding:12px 0;border-top:1px solid #1f2937;border-bottom:1px solid #1f2937;font-size:14px;">
      <span>${escapeHtml(plan.usd)} (${escapeHtml(plan.kesLabel)})</span>
      <span style="color:#94a3b8;">${escapeHtml(plan.turnaround)}</span>
    </div>
    <form id="checkout-form" style="margin-top:18px;display:flex;flex-direction:column;gap:12px;">
      <label style="font-size:13px;color:#cbd5e1;">
        Target Domain
        <input id="domain-input" name="domain" type="text" required value="${safeDomain}" placeholder="example.com"
          style="display:block;width:100%;box-sizing:border-box;margin-top:6px;padding:10px 12px;border-radius:8px;border:1px solid #334155;background:#0f172a;color:#f8fafc;" />
      </label>
      <label style="font-size:13px;color:#cbd5e1;">
        Work Email
        <input id="email-input" name="email" type="email" required placeholder="you@company.com"
          style="display:block;width:100%;box-sizing:border-box;margin-top:6px;padding:10px 12px;border-radius:8px;border:1px solid #334155;background:#0f172a;color:#f8fafc;" />
      </label>
      <button type="submit" style="margin-top:6px;padding:12px;border:none;border-radius:8px;background:#2563eb;color:#fff;font-size:14px;font-weight:600;cursor:pointer;">
        Pay ${escapeHtml(plan.kesLabel)} via Paystack
      </button>
    </form>
  </main>
  ${CHAT_WIDGET_HTML}
  <script>
    const PAYSTACK_KEY = ${JSON.stringify(paystackPublicKey || FALLBACK_PAYSTACK_PUBLIC_KEY)};
    const PLAN_META = ${JSON.stringify({ id: activeId, ...plan })};
    document.getElementById("checkout-form").addEventListener("submit", function (e) {
      e.preventDefault();
      const email = document.getElementById("email-input").value.trim();
      const targetDomain = document.getElementById("domain-input").value.trim();
      if (!PAYSTACK_KEY || typeof PaystackPop === "undefined") {
        alert("Paystack key is not configured on this worker.");
        return;
      }
      const handler = PaystackPop.setup({
        key: PAYSTACK_KEY,
        email: email,
        amount: PLAN_META.kesAmount,
        currency: "KES",
        metadata: { plan_id: PLAN_META.id, plan_name: PLAN_META.name, domain: targetDomain },
        callback: function (response) {
          fetch("/api/order-notify", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              reference: response.reference,
              planId: PLAN_META.id,
              domain: targetDomain,
              email: email
            })
          }).finally(function () {
            window.location.href = "/checkout/success?ref=" + encodeURIComponent(response.reference);
          });
        }
      });
      handler.openIframe();
    });
  </script>
</body>
</html>`;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;
if (pathname === "/api/ai-chat") return handleAiChat(request, env);
    if (pathname === "/api/headers") return handleHeaderScan(request, env);
    if (pathname === "/api/headers/stats") return handleHeaderStats(env);
    if (pathname === "/pricing" && url.searchParams.has("domain")) return Response.redirect(url.origin + "/ai-helper" + url.search, 302);

    if (pathname === "/api/scan" && request.method === "GET") {
      return onRequestGet({ request, env, ctx });
    }

    if (pathname === "/checkout" && request.method === "GET") {
      const planId = url.searchParams.get("plan") || "149";
      const domain = cleanDomain(url.searchParams.get("domain") || "");
      const pubKey = env.PAYSTACK_PUBLIC_KEY || FALLBACK_PAYSTACK_PUBLIC_KEY;
      const html = renderCheckoutPage(planId, domain, pubKey);
      return new Response(html, {
        status: 200,
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-store"
        }
      });
    }

    if (pathname === "/api/order-notify" && request.method === "POST") {
      try {
        const data = await request.json();
        const plan = PLANS[data.planId] || PLANS["149"];
        const domain = cleanDomain(data.domain);
        const ref = String(data.reference || "unknown").slice(0, 80);
        const email = String(data.email || "unknown").slice(0, 120);
        const msg = [
          "New StederX Order Paid",
          `Plan: ${plan.name} (${plan.kesLabel})`,
          `Domain: ${domain || "n/a"}`,
          `Email: ${email}`,
          `Ref: ${ref}`
        ].join("\n");
        ctx.waitUntil(sendTelegram(env, msg));
        return Response.json({ ok: true });
      } catch (err) {
        return Response.json({ ok: false, error: "Invalid payload" }, { status: 400 });
      }
    }

    if (pathname === "/checkout/success" && request.method === "GET") {
      const ref = escapeHtml(url.searchParams.get("ref") || "");
      return new Response(
        `<!DOCTYPE html><html><body style="background:#0b1120;color:#f8fafc;font-family:system-ui;padding:40px;text-align:center;">
          <h1>Payment Confirmed</h1>
          <p>Reference: <code>${ref}</code>. Our team has been notified and will reach out shortly.</p>
        </body></html>`,
        {
          status: 200,
          headers: { "content-type": "text/html; charset=utf-8" }
        }
      );
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("Not Found", { status: 404 });
  }
};
