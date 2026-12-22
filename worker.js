import { onRequestGet } from "./functions/api/scan.js";

const PAY_LINKS = {
  "149": "https://paystack.shop" + "/pay/stederx-149",
  "350": "https://paystack.shop" + "/pay/6vorek9r3j",
  "130": "https://paystack.shop" + "/pay/7-x9ei9bhu"
};

const PLANS = {
  "149": {
    name: "48-Hr Fix & Security Report",
    price: "$149",
    delivery: "Within 48 hours"
  },
  "350": {
    name: "Full Web & API Audit",
    price: "$350",
    delivery: "3-5 business days"
  },
  "130": {
    name: "Dedicated 10-Hr QA Pilot",
    price: "$130",
    delivery: "Within 5 business days"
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

function renderCheckoutPage(planId, domain) {
  const plan = PLANS[planId] || PLANS["149"];
  const activeId = PLANS[planId] ? planId : "149";
  const payUrl = PAY_LINKS[activeId] || "";
  const safeDomain = escapeHtml(domain);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>StederX — Review &amp; Checkout</title>
  <style>
    :root {
      --bg: #f6f7f9;
      --card: #ffffff;
      --border: #e5e7eb;
      --text: #111827;
      --muted: #6b7280;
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
      font-weight: 700;
      font-size: 18px;
      text-decoration: none;
      color: var(--text);
    }
    .brand-badge {
      background: #111827;
      color: #fff;
      width: 28px;
      height: 28px;
      border-radius: 6px;
      display: grid;
      place-items: center;
      font-size: 14px;
      font-weight: 800;
    }
    .back-link {
      color: var(--muted);
      text-decoration: none;
      font-size: 14px;
      font-weight: 500;
    }
    .back-link:hover { color: var(--text); }
    .container {
      max-width: 980px;
      margin: 28px auto;
      padding: 0 16px 48px;
    }
    .steps {
      display: flex;
      gap: 10px;
      font-size: 13px;
      color: var(--muted);
      margin-bottom: 18px;
      flex-wrap: wrap;
    }
    .steps .active {
      color: var(--accent);
      font-weight: 600;
    }
    .grid {
      display: grid;
      grid-template-columns: 1.45fr 1fr;
      gap: 20px;
      align-items: start;
    }
    @media (max-width: 780px) {
      .grid { grid-template-columns: 1fr; }
    }
    .card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 22px;
      margin-bottom: 16px;
    }
    h2 {
      font-size: 18px;
      font-weight: 700;
      margin-bottom: 4px;
    }
    .sub {
      font-size: 13px;
      color: var(--muted);
      margin-bottom: 18px;
    }
    label {
      display: block;
      font-size: 13px;
      font-weight: 600;
      margin-bottom: 6px;
    }
    input[type="text"], input[type="email"] {
      width: 100%;
      padding: 11px 12px;
      border: 1px solid var(--border);
      border-radius: 8px;
      font-size: 14px;
      margin-bottom: 14px;
      background: #fafafa;
    }
    input:focus {
      outline: none;
      border-color: #111827;
      background: #fff;
    }
    .method {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 12px 14px;
      margin-bottom: 10px;
      cursor: pointer;
    }
    .method.selected {
      border-color: var(--accent);
      background: #fff8f7;
    }
    .method-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .pill {
      font-size: 11px;
      font-weight: 800;
      padding: 4px 8px;
      border-radius: 5px;
      background: #1e293b;
      color: #fff;
    }
    .pill.mpesa { background: #16a34a; }
    .pill.wallet { background: #111827; }
    .method-title { font-size: 14px; font-weight: 600; }
    .method-desc { font-size: 12px; color: var(--muted); }
    .row {
      display: flex;
      justify-content: space-between;
      font-size: 14px;
      padding: 8px 0;
    }
    .row.total {
      border-top: 1px solid var(--border);
      margin-top: 8px;
      padding-top: 14px;
      font-size: 17px;
      font-weight: 700;
    }
    .pay-btn {
      width: 100%;
      margin-top: 14px;
      padding: 13px 16px;
      background: var(--accent);
      color: #fff;
      border: none;
      border-radius: 8px;
      font-size: 15px;
      font-weight: 700;
      cursor: pointer;
    }
    .pay-btn:hover { background: var(--accent-hover); }
    .note {
      font-size: 12px;
      color: var(--muted);
      margin-top: 12px;
      line-height: 1.45;
    }
    .status {
      font-size: 12px;
      color: #b91c1c;
      margin-top: 10px;
      min-height: 16px;
    }
  </style>
</head>
<body>
  <header>
    <a class="brand" href="/">
      <span class="brand-badge">S</span>
      <span>StederX</span>
    </a>
    <a class="back-link" href="/pricing.html?domain=${encodeURIComponent(domain)}">&larr; Change Plan</a>
  </header>

  <main class="container">
    <div class="steps">
      <span>1. Scan Website</span>
      <span>&bull;</span>
      <span>2. Select Plan</span>
      <span>&bull;</span>
      <span class="active">3. Review &amp; Pay</span>
    </div>

    <div class="grid">
      <div>
        <div class="card">
          <h2>Review Order Details</h2>
          <p class="sub">${escapeHtml(plan.name)} &bull; Delivery: ${escapeHtml(plan.delivery)}</p>

          <label for="domainInput">Website domain to review</label>
          <input id="domainInput" type="text" value="${safeDomain}" placeholder="example.com" />

          <label for="emailInput">Email for report delivery</label>
          <input id="emailInput" type="email" placeholder="you@company.com" />
        </div>

        <div class="card">
          <h2>Payment Method</h2>
          <p class="sub">Encrypted checkout with bank 3D Secure protection.</p>

          <label class="method selected">
            <div class="method-left">
              <span class="pill">VISA</span>
              <div>
                <div class="method-title">Card</div>
                <div class="method-desc">Visa, Mastercard, Verve, Amex</div>
              </div>
            </div>
            <input type="radio" name="pm" checked />
          </label>

          <label class="method">
            <div class="method-left">
              <span class="pill">BANK</span>
              <div>
                <div class="method-title">Bank Transfer</div>
                <div class="method-desc">Direct bank payment (PesaLink / transfer)</div>
              </div>
            </div>
            <input type="radio" name="pm" />
          </label>

          <label class="method">
            <div class="method-left">
              <span class="pill mpesa">M-PESA</span>
              <div>
                <div class="method-title">Mobile Money</div>
                <div class="method-desc">M-Pesa and Airtel Money</div>
              </div>
            </div>
            <input type="radio" name="pm" />
          </label>

          <label class="method">
            <div class="method-left">
              <span class="pill wallet">Pay</span>
              <div>
                <div class="method-title">Apple Pay / Google Pay</div>
                <div class="method-desc">Express wallet on supported devices</div>
              </div>
            </div>
            <input type="radio" name="pm" />
          </label>
        </div>
      </div>

      <div>
        <div class="card">
          <h2>Order Summary</h2>
          <div class="row">
            <span>${escapeHtml(plan.name)}</span>
            <span>${escapeHtml(plan.price)}</span>
          </div>
          <div class="row">
            <span>Delivery</span>
            <span>${escapeHtml(plan.delivery)}</span>
          </div>
          <div class="row total">
            <span>Estimated total</span>
            <span>${escapeHtml(plan.price)}</span>
          </div>

          <button id="payBtn" class="pay-btn" type="button">Pay ${escapeHtml(plan.price)}</button>
          <div id="statusMsg" class="status"></div>
          <p class="note">Only submit domains you own or have written permission to review. Receipts are emailed automatically after payment.</p>
        </div>
      </div>
    </div>
  </main>

  <script>
    const PAY_URL = ${JSON.stringify(payUrl)};
    document.querySelectorAll(".method").forEach((el) => {
      el.addEventListener("click", () => {
        document.querySelectorAll(".method").forEach((m) => m.classList.remove("selected"));
        el.classList.add("selected");
        const radio = el.querySelector("input[type=radio]");
        if (radio) radio.checked = true;
      });
    });

    document.getElementById("payBtn").addEventListener("click", () => {
      const domainVal = document.getElementById("domainInput").value.trim();
      const emailVal = document.getElementById("emailInput").value.trim();
      const statusEl = document.getElementById("statusMsg");

      if (!domainVal) {
        statusEl.textContent = "Please enter the website domain to review.";
        return;
      }
      if (!PAY_URL) {
        statusEl.textContent = "Checkout link is unavailable right now.";
        return;
      }

      statusEl.style.color = "#111827";
      statusEl.textContent = "Opening secure payment...";

      const target = new URL(PAY_URL);
      if (emailVal) target.searchParams.set("email", emailVal);
      window.location.href = target.toString();
    });
  </script>
</body>
</html>`;
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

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

    if (url.pathname === "/api/scan") {
      const target = url.searchParams.get("url") || "";
      if (!target) {
        return Response.json({ error: "Missing url parameter" }, { status: 400 });
      }
      let normalized = target.trim();
      if (!/^https?:\/\//i.test(normalized)) {
        normalized = "https://" + normalized;
      }
      try {
        const parsed = new URL(normalized);
        const start = Date.now();
        const res = await fetch(parsed.toString(), {
          redirect: "follow",
          headers: { "User-Agent": "StederX-Scanner/1.0" }
        });
        const elapsedMs = Date.now() - start;
        const headersObj = {};
        res.headers.forEach((v, k) => {
          headersObj[k.toLowerCase()] = v;
        });

        const checks = [
          {
            id: "hsts",
            name: "Strict-Transport-Security",
            pass: Boolean(headersObj["strict-transport-security"]),
            value: headersObj["strict-transport-security"] || "Missing"
          },
          {
            id: "csp",
            name: "Content-Security-Policy",
            pass: Boolean(headersObj["content-security-policy"]),
            value: headersObj["content-security-policy"] ? "Present" : "Missing"
          },
          {
            id: "xfo",
            name: "X-Frame-Options",
            pass: Boolean(headersObj["x-frame-options"]),
            value: headersObj["x-frame-options"] || "Missing"
          },
          {
            id: "xcto",
            name: "X-Content-Type-Options",
            pass: (headersObj["x-content-type-options"] || "").toLowerCase() === "nosniff",
            value: headersObj["x-content-type-options"] || "Missing"
          },
          {
            id: "referrer",
            name: "Referrer-Policy",
            pass: Boolean(headersObj["referrer-policy"]),
            value: headersObj["referrer-policy"] || "Missing"
          },
          {
            id: "permissions",
            name: "Permissions-Policy",
            pass: Boolean(headersObj["permissions-policy"]),
            value: headersObj["permissions-policy"] || "Missing"
          }
        ];

        return Response.json({
          url: parsed.toString(),
          hostname: parsed.hostname,
          status: res.status,
          elapsedMs,
          checks
        });
      } catch (err) {
        return Response.json(
          { error: "Could not reach target URL", detail: String(err) },
          { status: 502 }
        );
      }
    }

    return env.ASSETS.fetch(request);
  }
};
