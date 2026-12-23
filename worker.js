import { onRequestGet } from "./functions/api/scan.js";
import { handleAiChat } from "./ai-engine.js";
import { handleHeaderScan, handleHeaderStats } from "./headers-engine.js";

const FALLBACK_PAYSTACK_PUBLIC_KEY = "pk_live_a5f685e255b7bad308f19148dbf90e899986a63c";

const PLANS = {
  "19": {
    name: "StederX Starter (Monthly)",
    usd: "$19.00/mo",
    kesAmount: 250000,
    kesLabel: "KES 2,500 / mo",
    turnaround: "24/7 Uptime, SSL & Daily Security Monitoring + Badge",
    planEnvKey: "PAYSTACK_PLAN_19"
  },
  "49": {
    name: "StederX Growth (Monthly)",
    usd: "$49.00/mo",
    kesAmount: 640000,
    kesLabel: "KES 6,400 / mo",
    turnaround: "All-in-One Protection + Full Header/DNS Fix & Monthly QA",
    planEnvKey: "PAYSTACK_PLAN_49"
  },
  "99": {
    name: "StederX Business (Monthly)",
    usd: "$99.00/mo",
    kesAmount: 1290000,
    kesLabel: "KES 12,900 / mo",
    turnaround: "Up to 3 Sites + Bi-Weekly Human QA & Executive PDF Report",
    planEnvKey: "PAYSTACK_PLAN_99"
  }
};

function resolvePlanId(rawId) {
  const id = String(rawId || "").trim();
  if (PLANS[id]) return id;
  if (id === "130") return "19";
  if (id === "149") return "49";
  if (id === "350") return "99";
  return "49";
}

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
  if (!env || !env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return;
  const endpoint = `https://telegram.org{String(env.TELEGRAM_BOT_TOKEN).trim()}/sendMessage`;
  await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      chat_id: String(env.TELEGRAM_CHAT_ID).trim(),
      text
    })
  });
}

function renderTrustBadgeSvg(domain) {
  const label = domain ? `StederX Verified • ${domain}` : "StederX Verified • Protected";
  const safeLabel = escapeHtml(label);
  const width = Math.max(210, Math.min(360, safeLabel.length * 7 + 44));
  const svgNs = ["http://www", "w3", "org/2000/svg"].join(".");

  return `<svg xmlns="${svgNs}" width="${width}" height="28" viewBox="0 0 ${width} 28" role="img" aria-label="${safeLabel}">
  <rect width="${width}" height="28" rx="6" fill="#0f172a"/>
  <rect x="0.5" y="0.5" width="${width - 1}" height="27" rx="5.5" fill="none" stroke="#1e293b"/>
  <circle cx="15" cy="14" r="5" fill="#22c55e"/>
  <text x="27" y="18" fill="#f8fafc" font-family="system-ui,-apple-system,sans-serif" font-size="12" font-weight="600">${safeLabel}</text>
</svg>`;
}

const CHAT_WIDGET_HTML = `
<div id="stederx-chat" style="position:fixed;bottom:18px;right:18px;z-index:9999;font-family:system-ui,sans-serif;">
  <a href="/ai-helper" style="display:inline-block;text-decoration:none;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:9999px;padding:10px 16px;font-size:13px;font-weight:500;">
    Ask StederX AI
  </a>
</div>
`;

function renderCheckoutPage(planId, domain, paystackPublicKey, paystackPlanCode) {
  const activeId = resolvePlanId(planId);
  const plan = PLANS[activeId];
  const safeDomain = escapeHtml(domain);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>StederX Subscription Checkout — ${escapeHtml(plan.name)}</title>
  <script src="https://paystack.co"></script>
</head>
<body style="margin:0;background:#0b1120;color:#f8fafc;font-family:system-ui,-apple-system,sans-serif;">
  <main style="max-width:520px;margin:40px auto;padding:24px;background:#111827;border:1px solid #1f2937;border-radius:12px;">
    <p style="margin:0 0 6px;font-size:12px;color:#38bdf8;font-weight:600;">StederX All-in-One Security, Uptime &amp; QA</p>
    <h1 style="margin:0 0 12px;font-size:20px;font-weight:600;">${escapeHtml(plan.name)}</h1>
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 0;border-top:1px solid #1f2937;border-bottom:1px solid #1f2937;font-size:14px;">
      <span style="font-weight:600;white-space:nowrap;">${escapeHtml(plan.usd)} (${escapeHtml(plan.kesLabel)})</span>
      <span style="color:#94a3b8;font-size:12px;text-align:right;">${escapeHtml(plan.turnaround)}</span>
    </div>
    <div style="display:flex;gap:8px;margin-top:14px;font-size:12px;">
      <a href="/checkout?plan=19&domain=${encodeURIComponent(domain)}" style="flex:1;text-align:center;padding:8px;border-radius:8px;text-decoration:none;border:1px solid ${activeId === "19" ? "#2563eb" : "#334155"};background:${activeId === "19" ? "#1e3a8a" : "#0f172a"};color:#f8fafc;">Starter $19/mo</a>
      <a href="/checkout?plan=49&domain=${encodeURIComponent(domain)}" style="flex:1;text-align:center;padding:8px;border-radius:8px;text-decoration:none;border:1px solid ${activeId === "49" ? "#2563eb" : "#334155"};background:${activeId === "49" ? "#1e3a8a" : "#0f172a"};color:#f8fafc;">Growth $49/mo</a>
      <a href="/checkout?plan=99&domain=${encodeURIComponent(domain)}" style="flex:1;text-align:center;padding:8px;border-radius:8px;text-decoration:none;border:1px solid ${activeId === "99" ? "#2563eb" : "#334155"};background:${activeId === "99" ? "#1e3a8a" : "#0f172a"};color:#f8fafc;">Business $99/mo</a>
    </div>
    <form id="checkout-form" style="margin-top:18px;display:flex;flex-direction:column;gap:12px;">
      <label style="font-size:13px;color:#cbd5e1;">
        Website Domain to Protect
        <input id="domain-input" name="domain" type="text" required value="${safeDomain}" placeholder="example.com"
          style="display:block;width:100%;box-sizing:border-box;margin-top:6px;padding:10px 12px;border-radius:8px;border:1px solid #334155;background:#0f172a;color:#f8fafc;" />
      </label>
      <label style="font-size:13px;color:#cbd5e1;">
        Work Email (for alerts &amp; reports)
        <input id="email-input" name="email" type="email" required placeholder="you@company.com"
          style="display:block;width:100%;box-sizing:border-box;margin-top:6px;padding:10px 12px;border-radius:8px;border:1px solid #334155;background:#0f172a;color:#f8fafc;" />
      </label>
      <button type="submit" style="margin-top:6px;padding:12px;border:none;border-radius:8px;background:#2563eb;color:#fff;font-size:14px;font-weight:600;cursor:pointer;">
        Activate Subscription — ${escapeHtml(plan.kesLabel)}
      </button>
      <p style="margin:0;font-size:12px;color:#94a3b8;text-align:center;">Cancel anytime. Includes live StederX Verified trust badge.</p>
    </form>
  </main>
  ${CHAT_WIDGET_HTML}
  <script>
    const PAYSTACK_KEY = ${JSON.stringify(paystackPublicKey || FALLBACK_PAYSTACK_PUBLIC_KEY)};
    const PAYSTACK_PLAN_CODE = ${JSON.stringify(paystackPlanCode || "")};
    const PLAN_META = ${JSON.stringify({ id: activeId, ...plan })};
    document.getElementById("checkout-form").addEventListener("submit", function (e) {
      e.preventDefault();
      const email = document.getElementById("email-input").value.trim();
      const targetDomain = document.getElementById("domain-input").value.trim();
      if (!PAYSTACK_KEY || typeof PaystackPop === "undefined") {
        alert("Payment key is not configured on this worker.");
        return;
      }
      const txConfig = {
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
            window.location.href = "/checkout/success?ref=" + encodeURIComponent(response.reference) + "&domain=" + encodeURIComponent(targetDomain);
          });
        }
      };
      if (PAYSTACK_PLAN_CODE) {
        txConfig.plan = PAYSTACK_PLAN_CODE;
      }
      const handler = PaystackPop.setup(txConfig);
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

    if (pathname === "/pricing" && url.searchParams.has("domain")) {
      return Response.redirect(url.origin + "/ai-helper" + url.search, 302);
    }

    if (pathname === "/api/scan" && request.method === "GET") {
      return onRequestGet({ request, env, ctx });
    }

    if (pathname === "/badge" && request.method === "GET") {
      const domain = cleanDomain(url.searchParams.get("domain") || "");
      const svg = renderTrustBadgeSvg(domain);
      return new Response(svg, {
        status: 200,
        headers: {
          "content-type": "image/svg+xml; charset=utf-8",
          "cache-control": "public, max-age=300"
        }
      });
    }

    if (pathname === "/checkout" && request.method === "GET") {
      const planId = resolvePlanId(url.searchParams.get("plan"));
      const plan = PLANS[planId];
      const domain = cleanDomain(url.searchParams.get("domain") || "");
      const pubKey = env.PAYSTACK_PUBLIC_KEY || FALLBACK_PAYSTACK_PUBLIC_KEY;
      const paystackPlanCode = (plan && env[plan.planEnvKey]) || "";
      const html = renderCheckoutPage(planId, domain, pubKey, paystackPlanCode);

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
        const planId = resolvePlanId(data.planId);
        const plan = PLANS[planId];
        const domain = cleanDomain(data.domain);
        const ref = String(data.reference || "unknown").slice(0, 80);
        const email = String(data.email || "unknown").slice(0, 120);
        const msg = [
          "New StederX Monthly Subscriber!",
          `Plan: ${plan.name} (${plan.usd} / ${plan.kesLabel})`,
          `Domain: ${domain || "n/a"}`,
          `Email: ${email}`,
          `Ref: ${ref}`
        ].join("\n");
        ctx.waitUntil(sendTelegram(env, msg));
        return Response.json({ ok: true });
      } catch {
        return Response.json({ ok: false, error: "Invalid payload" }, { status: 400 });
      }
    }

    if (pathname === "/checkout/success" && request.method === "GET") {
      const ref = escapeHtml(url.searchParams.get("ref") || "");
      const domain = cleanDomain(url.searchParams.get("domain") || "yourdomain.com");
      const badgeUrl = `${url.origin}/badge?domain=${encodeURIComponent(domain)}`;
      const embedSnippet = escapeHtml(`<a href="${url.origin}" target="_blank" rel="noopener"><img src="${badgeUrl}" alt="StederX Verified" /></a>`);

      return new Response(
        `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>Subscription Active</title></head>
<body style="margin:0;background:#0b1120;color:#f8fafc;font-family:system-ui,-apple-system,sans-serif;padding:40px 20px;">
  <main style="max-width:520px;margin:0 auto;padding:24px;background:#111827;border:1px solid #1f2937;border-radius:12px;text-align:center;">
    <h1 style="margin:0 0 10px;font-size:22px;color:#22c55e;">Subscription Activated</h1>
    <p style="margin:0 0 16px;font-size:14px;color:#cbd5e1;">Reference: <code>${ref}</code>. Our team has been alerted on Telegram and is starting onboarding for <strong>${escapeHtml(domain)}</strong>.</p>
    <p style="margin:0 0 8px;font-size:13px;color:#94a3b8;">Your Live StederX Verified Trust Badge:</p>
    <div style="margin:12px 0;"><img src="${badgeUrl}" alt="StederX Verified" /></div>
    <pre style="text-align:left;background:#0f172a;border:1px solid #334155;border-radius:8px;padding:12px;font-size:12px;overflow-x:auto;color:#38bdf8;">${embedSnippet}</pre>
  </main>
</body>
</html>`,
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
  },

  async scheduled(event, env, ctx) {
    if (env && env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
      ctx.waitUntil(sendTelegram(env, "StederX Daily Monitor check completed."));
    }
  }
};
