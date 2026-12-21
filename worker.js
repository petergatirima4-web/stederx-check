import { onRequestGet } from "./functions/api/scan.js";

const PAY_LINKS = {
  "149": "PASTE_149_CHECKOUT_URL_HERE",
  "350": "PASTE_350_CHECKOUT_URL_HERE",
  "130": "PASTE_130_CHECKOUT_URL_HERE"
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
.pm:has(input:checked){border-color:#DE3723;background:#FFF8F6}
.pm-left{display:flex;align-items:center;gap:10px;min-width:0}
.pm-icons{display:flex;align-items:center;gap:4px;flex-shrink:0}
.pm input{accent-color:#DE3723;width:16px;height:16px;margin:0;flex-shrink:0}
.pm span small{display:block;font-weight:400;font-size:12px;color:#525A68}
.line{display:flex;justify-content:space-between;gap:8px;font-size:14px;padding:6px 0;border-bottom:1px solid #F0F2F6}
.tot{display:flex;justify-content:space-between;font-size:18px;font-weight:800;padding:12px 0}
.note{font-size:12px;color:#525A68;margin:10px 0 0}
.warn{display:none;margin-top:10px;padding:10px 12px;border-radius:8px;background:#FEF3F2;border:1px solid #FECDCA;color:#B42318;font-size:12.5px}
.warn.on{display:block}
`;
const LOGO = `<svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true"><rect width="36" height="36" rx="9" fill="#181B20"/><path d="M24 11H14.5C12.6 11 11 12.6 11 14.5C11 16.4 12.6 18 14.5 18H21.5C23.4 18 25 19.6 25 21.5C25 23.4 23.4 25 21.5 25H12" stroke="#DE3723" stroke-width="3.2" stroke-linecap="round"/><circle cx="25" cy="11" r="2.2" fill="#FF8A3D"/></svg>`;

const ICON_CARDS = `
<svg width="38" height="24" viewBox="0 0 38 24" aria-hidden="true"><rect width="38" height="24" rx="4" fill="#1A1F71"/><text x="19" y="15.5" text-anchor="middle" fill="#fff" font-size="9.5" font-weight="800" font-family="system-ui,sans-serif">VISA</text></svg>
<svg width="38" height="24" viewBox="0 0 38 24" aria-hidden="true"><rect width="38" height="24" rx="4" fill="#F3F4F6" stroke="#D1D5DB"/><circle cx="15.5" cy="12" r="6" fill="#EB001B"/><circle cx="22.5" cy="12" r="6" fill="#F79E1B" fill-opacity=".88"/></svg>`;

const ICON_BANK = `
<svg width="38" height="24" viewBox="0 0 38 24" aria-hidden="true"><rect width="38" height="24" rx="4" fill="#EEF2FF" stroke="#C7D2FE"/><path d="M19 5L29 10H9L19 5ZM11 11.5H13.5V16.5H11V11.5ZM17.75 11.5H20.25V16.5H17.75V11.5ZM24.5 11.5H27V16.5H24.5V11.5ZM9 18H29V19.5H9V18Z" fill="#1E3A8A"/></svg>`;

const ICON_MOMO = `
<svg width="46" height="24" viewBox="0 0 46 24" aria-hidden="true"><rect width="46" height="24" rx="4" fill="#16A34A"/><text x="23" y="15" text-anchor="middle" fill="#fff" font-size="8.5" font-weight="800" font-family="system-ui,sans-serif">M-PESA</text></svg>`;

const ICON_WALLETS = `
<svg width="38" height="24" viewBox="0 0 38 24" aria-hidden="true"><rect width="38" height="24" rx="4" fill="#111827"/><text x="19" y="15" text-anchor="middle" fill="#fff" font-size="8.5" font-weight="700" font-family="system-ui,sans-serif">Apple</text></svg>
<svg width="38" height="24" viewBox="0 0 38 24" aria-hidden="true"><rect width="38" height="24" rx="4" fill="#fff" stroke="#D1D5DB"/><text x="19" y="15" text-anchor="middle" fill="#1F2937" font-size="8.5" font-weight="800" font-family="system-ui,sans-serif">G Pay</text></svg>`;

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
<p style="margin:0;color:#525A68;font-size:13px">Encrypted StederX checkout with bank 3D Secure protection.</p>
<label class="pm"><div class="pm-left"><div class="pm-icons">${ICON_CARDS}</div><span>Card<small>Visa, Mastercard, Verve, Amex</small></span></div><input type="radio" name="method" value="card" checked></label>
<label class="pm"><div class="pm-left"><div class="pm-icons">${ICON_BANK}</div><span>Bank Transfer<small>Direct bank payment (PesaLink / transfer)</small></span></div><input type="radio" name="method" value="bank"></label>
<label class="pm"><div class="pm-left"><div class="pm-icons">${ICON_MOMO}</div><span>Mobile Money<small>M-Pesa and Airtel Money</small></span></div><input type="radio" name="method" value="mobile_money"></label>
<label class="pm"><div class="pm-left"><div class="pm-icons">${ICON_WALLETS}</div><span>Apple Pay / Google Pay<small>Express wallet on supported devices</small></span></div><input type="radio" name="method" value="wallet"></label>
</div>
</div>
<aside class="card summary">
<h2 style="margin:0 0 10px;font-size:18px">Order Summary</h2>
<div class="line"><span>${p.name}</span><b>${p.price}</b></div>
<div class="line"><span style="color:#525A68">Delivery</span><span>${p.turnaround}</span></div>
<div class="tot"><span>Estimated total</span><span>${p.price}</span></div>
<button type="submit" class="btn red">Pay ${p.price}</button>
<div id="warnBox" class="warn">Live checkout URL for the ${p.price} plan is not connected yet inside PAY_LINKS in worker.js.</div>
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
    if (url.pathname === "/icon-192.png" || url.pathname === "/icon-512.png") {
      const size = url.pathname === "/icon-512.png" ? 512 : 192;
      const crcTable = new Uint32Array(256);
      for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        crcTable[n] = c >>> 0;
      }
      const crc32 = (buf) => {
        let c = 0xffffffff;
        for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
        return (c ^ 0xffffffff) >>> 0;
      };
      const u32 = (v) => new Uint8Array([(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]);
      const chunk = (type, data) => {
        const t = new TextEncoder().encode(type);
        const out = new Uint8Array(12 + data.length);
        out.set(u32(data.length), 0);
        out.set(t, 4);
        out.set(data, 8);
        const body = new Uint8Array(4 + data.length);
        body.set(t, 0);
        body.set(data, 4);
        out.set(u32(crc32(body)), 8 + data.length);
        return out;
      };
      const rowLen = 1 + size * 3;
      const raw = new Uint8Array(rowLen * size);
      const pad = Math.round(size * 0.28);
      const stroke = Math.max(8, Math.round(size * 0.09));
      const mid = Math.round(size / 2);
      for (let y = 0; y < size; y++) {
        const off = y * rowLen;
        raw[off] = 0;
        for (let x = 0; x < size; x++) {
          const inX = x >= pad && x <= size - pad;
          const topBar = inX && y >= pad && y < pad + stroke;
          const midBar = inX && y >= mid - Math.floor(stroke / 2) && y < mid + Math.ceil(stroke / 2);
          const botBar = inX && y > size - pad - stroke && y <= size - pad;
          const leftLeg = x >= pad && x < pad + stroke && y >= pad && y <= mid;
          const rightLeg = x > size - pad - stroke && x <= size - pad && y >= mid && y <= size - pad;
          const red = topBar || midBar || botBar || leftLeg || rightLeg;
          const p = off + 1 + x * 3;
          raw[p] = red ? 0xde : 0x18;
          raw[p + 1] = red ? 0x37 : 0x1b;
          raw[p + 2] = red ? 0x23 : 0x20;
        }
      }
      const cs = new CompressionStream("deflate");
      const w = cs.writable.getWriter();
      w.write(raw);
      w.close();
      const idat = new Uint8Array(await new Response(cs.readable).arrayBuffer());
      const ihdr = new Uint8Array(13);
      ihdr.set(u32(size), 0);
      ihdr.set(u32(size), 4);
      ihdr.set([8, 2, 0, 0, 0], 8);
      const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
      const parts = [sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", new Uint8Array(0))];
      const png = new Uint8Array(parts.reduce((a, b) => a + b.length, 0));
      let pos = 0;
      for (const part of parts) {
        png.set(part, pos);
        pos += part.length;
      }
      return new Response(png, {
        headers: { "content-type": "image/png", "cache-control": "public, max-age=86400" }
      });
    }
    if (url.pathname === "/manifest.webmanifest") {
      const manifest = {
        id: "/",
        name: "StederX",
        short_name: "StederX",
        start_url: "/",
        scope: "/",
        display: "standalone",
        background_color: "#F6F7F9",
        theme_color: "#181B20",
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
        ]
      };
      return new Response(JSON.stringify(manifest), {
        headers: { "content-type": "application/manifest+json; charset=utf-8" }
      });
    }
    if (url.pathname === "/sw.js") {
      const swCode = `self.addEventListener("install",()=>self.skipWaiting());self.addEventListener("activate",(e)=>e.waitUntil(self.clients.claim()));self.addEventListener("fetch",(e)=>e.respondWith(fetch(e.request)));`;
      return new Response(swCode, {
        headers: {
          "content-type": "application/javascript; charset=utf-8",
          "cache-control": "no-cache"
        }
      });
    }
    return env.ASSETS.fetch(request);
  }
};
