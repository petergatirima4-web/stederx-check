import { onRequestGet } from "./functions/api/scan.js";

const PAY_LINKS = {
  "149": "PASTE_149_PAYSTACK_URL_HERE",
  "350": "PASTE_350_PAYSTACK_URL_HERE",
  "130": "PASTE_130_PAYSTACK_URL_HERE"
};

const PRICING_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>StederX — Packages &amp; Pricing</title>
<style>
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#F6F7F9;color:#181B20;line-height:1.5}
header{background:#fff;border-bottom:1px solid #E5E8EE;padding:12px 20px;display:flex;align-items:center;justify-content:space-between;position:sticky;top:0;z-index:20}
.brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:#181B20;font-weight:800;font-size:21px;letter-spacing:-.02em}
.wrap{max-width:860px;margin:24px auto 40px;padding:0 16px}
.card{background:#fff;border:1px solid #E2E6EE;border-radius:14px;padding:20px;margin-bottom:18px}
.tiers{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-top:14px}
.tier{border:1px solid #E5E8EE;border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:6px}
.tier b{font-size:15px}.tier .pr{color:#DE3723;font-weight:800;font-size:20px}.tier small{color:#525A68;font-size:13px;flex:1}
.btn{border:0;border-radius:8px;padding:11px 14px;font-size:14px;font-weight:700;cursor:pointer;background:#181B20;color:#fff;text-align:center;text-decoration:none}
.btn.alt{background:#F0F2F6;color:#181B20}.btn.red{background:#DE3723;color:#fff}
</style>
</head>
<body>
<header>
<a class="brand" href="/"><svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true"><rect width="36" height="36" rx="9" fill="#181B20"/><path d="M24 11H14.5C12.6 11 11 12.6 11 14.5C11 16.4 12.6 18 14.5 18H21.5C23.4 18 25 19.6 25 21.5C25 23.4 23.4 25 21.5 25H12" stroke="#DE3723" stroke-width="3.2" stroke-linecap="round"/><circle cx="25" cy="11" r="2.2" fill="#FF8A3D"/></svg><span>StederX</span></a>
<a href="/" class="btn alt" style="padding:8px 12px;font-size:13px">&larr; Back to Scanner</a>
</header>
<main class="wrap">
<div class="card">
<h1 style="margin:0;font-size:24px">Turn findings into verified fixes</h1>
<p id="sub" style="margin:6px 0 0;color:#525A68;font-size:14px">Pay securely via Card, Bank Transfer, Mobile Money, Apple Pay, or Google Pay.</p>
<div class="tiers">
<div class="tier"><b>48-Hr Fix &amp; Security Report</b><div class="pr">$149</div><small>Copy-paste header, DNS, and cookie patches plus re-scan proof.</small><a class="btn red" href="/pay/149">Select</a></div>
<div class="tier"><b>Full Web &amp; API Audit</b><div class="pr">$350</div><small>Logged-in flow testing, role permissions, API endpoints, and report.</small><a class="btn red" href="/pay/350">Select</a></div>
<div class="tier"><b>Dedicated 10-Hr QA Pilot</b><div class="pr">$130</div><small>Manual bug hunts across checkout, mobile views, and AI outputs.</small><a class="btn red" href="/pay/130">Select</a></div>
</div>
</div>
</main>
<script>
const dom = new URLSearchParams(window.location.search).get("domain") || "";
if (dom) {
  document.getElementById("sub").textContent = "Selected domain: " + dom;
  document.querySelectorAll("a[href^='/pay/']").forEach((a) => {
    a.href = a.getAttribute("href") + "?domain=" + encodeURIComponent(dom);
  });
}
</script>
</body>
</html>`;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/scan") {
      return onRequestGet({ request });
    }
    if (url.pathname.startsWith("/pay/")) {
      const id = url.pathname.replace("/pay/", "");
      const target = PAY_LINKS[id];
      if (target && target.startsWith("https://")) {
        return Response.redirect(target, 302);
      }
      return Response.redirect(new URL("/pricing", url.origin).toString(), 302);
    }
    if (url.pathname === "/pricing" || url.pathname === "/pricing.html") {
      return new Response(PRICING_HTML, {
        headers: { "content-type": "text/html; charset=UTF-8" }
      });
    }
    return env.ASSETS.fetch(request);
  }
};
