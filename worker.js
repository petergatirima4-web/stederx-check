import { onRequestGet } from "./functions/api/scan.js";

const PAY_LINKS = {
  "149": "PASTE_149_PAYSTACK_URL_HERE",
  "350": "PASTE_350_PAYSTACK_URL_HERE",
  "130": "PASTE_130_PAYSTACK_URL_HERE"
};

const PLANS = {
  "149": {
    name: "48-Hr Fix & Security Report",
    price: "$149",
    turnaround: "Within 48 hours",
    desc: "Copy-paste header, DNS, and cookie patches plus re-scan proof."
  },
  "350": {
    name: "Full Web & API Audit",
    price: "$350",
    turnaround: "3–5 business days",
    desc: "Logged-in flow testing, role permissions, API endpoints, and report."
  },
  "130": {
    name: "Dedicated 10-Hr QA Pilot",
    price: "$130",
    turnaround: "Scheduled 10-hour sprint",
    desc: "Manual bug hunts across checkout, mobile views, and AI outputs."
  }
};

const BASE_CSS = `
*{box-sizing:border-box}
body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#F6F7F9;color:#181B20;line-height:1.5}
header{background:#fff;border-bottom:1px solid #E5E8EE;padding:12px 20px;display:flex;align-items:center;justify-content:space-between;position:sticky;top:0;z-index:20}
.brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:#181B20;font-weight:800;font-size:21px;letter-spacing:-.02em}
.wrap{max-width:960px;margin:24px auto 44px;padding:0 16px}
.card{background:#fff;border:1px solid #E2E6EE;border-radius:14px;padding:18px;margin-bottom:14px}
.btn{display:inline-block;width:100%;border:0;border-radius:8px;padding:12px 14px;font-size:14px;font-weight:700;cursor:pointer;background:#181B20;color:#fff;text-align:center;text-decoration:none}
.btn.alt{width:auto;background:#F0F2F6;color:#181B20;padding:8px 12px;font-size:13px}
.btn.red{background:#DE3723;color:#fff}
.tiers{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;margin-top:14px}
.tier{border:1px solid #E5E8EE;border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:8px}
.tier b{font-size:15px}.tier .pr{color:#DE3723;font-weight:800;font-size:20px}.tier small{color:#525A68;font-size:13px;flex:1}
.grid{display:grid;grid-template-columns:1fr;gap:16px;align-items:start}
@media(min-width:780px){.grid{grid-template-columns:minmax(0,1.55fr) minmax(290px,1fr)}.summary{position:sticky;top:76px}}
.step{display:flex;gap:8px;align-items:center;font-size:12px;font-weight:700;color:#525A68;margin-bottom:14px;flex-wrap:wrap}
.step .on{color:#DE3723}
.lbl{display:block;font-size:13px;font-weight:700;margin:10px 0 4px}
.inp{width:100%;padding:10px 12px;border:1px solid #CFD5E0;border-radius:8px;font-size:14px;background:#fff;color:#181B20}
.pm{display:flex;align-items:center;justify-content:space-between;gap:10px;border:1px solid #DCE1EA;border-radius:10px;padding:11px 12px;margin-top:8px;cursor:pointer;font-size:14px;font-weight:600}
.pm input{accent-color:#DE3723;width:16px;height:16px;margin:0}
.pm span small{display:block;font-weight:400;font-size:12px;color:#525A68}
.line{display:flex;justify-content:space-between;gap:8px;font-size:14px;padding:6px 0;border-bottom:1px solid #F0F2F6}
.tot{display:flex;justify-content:space-between;font-size:18px;font-weight:800;padding:12px 0}
.note{font-size:12px;color:#525A68;margin:10px 0 0}
.warn{display:none;margin-top:10px;padding:10px 12px;border-radius:8px;background:#FEF3F2;border:1px solid #FECDCA;color:#B42318;font-size:12.5px}
.warn.on{display:block}
`;

const LOGO = `<svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true"><rect width="36" height="36" rx="9" fill="#181B20"/><path d="M24 11H14.5C12.6 11 11 12.6 11 14.5C11 16.4 12.6 18 14.5 18H21.5C23.4 18 25 19.6 25 21.5C25 23.4 23.4 25 21.5 25H12" stroke="#DE3723" stroke-width="3.2" stroke-linecap="round"/><circle cx="25" cy="11" r="2.2" fill="#FF8A3D"/></svg>`;

const PRICING_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>StederX — Packages &amp; Pricing</title>
<style>${BASE_CSS}</style>
</head>
<body>
<header>
<a class="brand" href="/">${LOGO}<span>StederX</span></a>
<a href="/" class="btn alt">&larr; Back to Scanner</a>
</header>
<main class="wrap">
<div class="card">
<h1 style="margin:0;font-size:24px">Turn findings into verified fixes</h1>
<p id="sub" style="margin:6px 0 0;color:#525A68;font-size:14px">Select a package to review your order and choose your payment method.</p>
<div class="tiers">
<div class="tier"><b>48-Hr Fix &amp; Security Report</b><div class="pr">$149</div><small>Copy-paste header, DNS, and cookie patches plus re-scan proof.</small><a class="btn red" href="/checkout?plan=149">Select</a></div>
<div class="tier"><b>Full Web &amp; API Audit</b><div class="pr">$350</div><small>Logged-in flow testing, role permissions, API endpoints, and report.</small><a class="btn red" href="/checkout?plan=350">Select</a></div>
<div class="tier"><b>Dedicated 10-Hr QA Pilot</b><div class="pr">$130</div><small>Manual bug hunts across checkout, mobile views, and AI outputs.</small><a class="btn red" href="/checkout?plan=130">Select</a></div>
</div>
</div>
</main>
<script>
const dom = new URLSearchParams(window.location.search).get("domain") || "";
if (dom) {
  document.getElementById("sub").textContent = "Selected domain: " + dom;
  document.querySelectorAll("a[href^='/checkout']").forEach((a) => {
    a.href = a.getAttribute("href") + "&domain=" + encodeURIComponent(dom);
  });
}
</script>
</body>
</html>`;

function renderCheckout(planId, domain) {
  const id = PLANS[planId] ? planId : "149";
  const p = PLANS[id];
  const safeDom = String(domain || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>StederX — Review &amp; Checkout</title>
<style>${BASE_CSS}</style>
</head>
<body>
<header>
<a class="brand" href="/">${LOGO}<span>StederX</span></a>
<a href="/pricing${safeDom ? "?domain=" + encodeURIComponent(domain) : ""}" class="btn alt">&larr; Change Plan</a>
</header>
<main class="wrap">
<div class="step"><span>1. Scan Website</span><span>&rsaquo;</span><span>2. Select Plan</span><span>&rsaquo;</span><span class="on">3. Review &amp; Pay</span></div>
<form id="coForm" class="grid" action="/pay/${id}" method="get">
<div>
<div class="card">
<h1 style="margin:0 0 4px;font-size:20px">Review Order Details</h1>
<p style="margin:0;color:#525A68;font-size:13px">${p.name} &middot; Delivery: ${p.turnaround}</p>
<label class="lbl" for="dom">Website domain to review</label>
<input id="dom" name="domain" class="inp" placeholder="example.com" value="${safeDom}" required>
<label class="lbl" for="em">Email for report delivery</label>
<input id="em" name="email" type="email" class="inp" placeholder="you@company.com" required>
</div>
<div class="card">
<h2 style="margin:0 0 4px;font-size:18px">Payment Method</h2>
<p style="margin:0;color:#525A68;font-size:13px">Processed on Paystack encrypted checkout with 3D Secure verification.</p>
<label class="pm"><span>Card<small>Visa, Mastercard, Verve, Amex</small></span><input type="radio" name="method" value="card" checked></label>
<label class="pm"><span>Bank Transfer<small>Direct bank payment on Paystack</small></span><input type="radio" name="method" value="bank"></label>
<label class="pm"><span>Mobile Money<small>M-Pesa and supported wallets</small></span><input type="radio" name="method" value="mobile_money"></label>
<label class="pm"><span>Apple Pay / Google Pay<small>Express wallet on supported devices</small></span><input type="radio" name="method" value="wallet"></label>
</div>
</div>
<aside class="card summary">
<h2 style="margin:0 0 10px;font-size:18px">Order Summary</h2>
<div class="line"><span>${p.name}</span><b>${p.price}</b></div>
<div class="line"><span style="color:#525A68">Delivery</span><span>${p.turnaround}</span></div>
<div class="tot"><span>Estimated total</span><span>${p.price}</span></div>
<button type="submit" class="btn red">Pay ${p.price} on Paystack</button>
<div id="warnBox" class="warn">Add your live Paystack URL for the ${p.price} plan inside PAY_LINKS in worker.js to launch checkout.</div>
<p class="note">Only submit domains you own or have written permission to review. Receipts are emailed automatically after payment.</p>
</aside>
</form>
</main>
<script>
if (new URLSearchParams(window.location.search).get("setup") === "1") {
  document.getElementById("warnBox").classList.add("on");
}
</script>
</body>
</html>`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/scan") {
      return onRequestGet({ request });
    }
    if (url.pathname === "/checkout") {
      const plan = url.searchParams.get("plan") || "149";
      const domain = url.searchParams.get("domain") || "";
      return new Response(renderCheckout(plan, domain), {
        headers: { "content-type": "text/html; charset=UTF-8" }
      });
    }
    if (url.pathname.startsWith("/pay/")) {
      const id = url.pathname.replace("/pay/", "");
      const target = PAY_LINKS[id];
      const domain = url.searchParams.get("domain") || "";
      const email = url.searchParams.get("email") || "";
      if (target && target.startsWith("https://")) {
        const dest = new URL(target);
        if (email) dest.searchParams.set("email", email);
        return Response.redirect(dest.toString(), 302);
      }
      const back = new URL("/checkout", url.origin);
      back.searchParams.set("plan", PLANS[id] ? id : "149");
      if (domain) back.searchParams.set("domain", domain);
      back.searchParams.set("setup", "1");
      return Response.redirect(back.toString(), 302);
    }
    if (url.pathname === "/pricing" || url.pathname === "/pricing.html") {
      return new Response(PRICING_HTML, {
        headers: { "content-type": "text/html; charset=UTF-8" }
      });
    }
    if (url.pathname === "/pricing" || url.pathname === "/pricing.html") {
      return new Response(PRICING_HTML, {
        headers: { "content-type": "text/html; charset=UTF-8" }
      });
    }
    return env.ASSETS.fetch(request);
  }
};
