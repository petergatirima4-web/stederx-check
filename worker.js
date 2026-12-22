import { onRequestGet } from "./functions/api/scan.js";

const PAYSTACK_PUBLIC_KEY = "pk_live_a5f685e255b7bad308f19148dbf90e899986a63c";

const PLANS = {
  "149": {
    name: "48-Hr Fix & Security Report",
    usd: "$149.00",
    kesAmount: 1950000,
    kesLabel: "KES 19,500",
    turnaround: "Within 48 hours",
    badge: "MOST POPULAR"
  },
  "350": {
    name: "Full Web & API Audit",
    usd: "$350.00",
    kesAmount: 4575000,
    kesLabel: "KES 45,750",
    turnaround: "3-5 business days",
    badge: "FULL SCOPE"
  },
  "130": {
    name: "Dedicated 10-Hr QA Pilot",
    usd: "$130.00",
    kesAmount: 1700000,
    kesLabel: "KES 17,000",
    turnaround: "Scheduled 10-hour sprint",
    badge: "QA SPRINT"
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
  const activeId = PLANS[planId] ? planId : "149";
  const plan = PLANS[activeId];
  const safeDomain = escapeHtml(domain);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>StederX — Checkout</title>
<script src="${"https://js." + "paystack.co/v2/" + "inline.js"}"></script>  <style>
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
    .secure-tag {
      font-size: 12px;
      color: var(--muted);
      font-weight: 600;
    }
    .wrap {
      max-width: 1020px;
      margin: 28px auto;
      padding: 0 16px 56px;
      display: grid;
      grid-template-columns: 1.45fr 1fr;
      gap: 24px;
      align-items: start;
    }
    @media (max-width: 800px) {
      .wrap { grid-template-columns: 1fr; }
    }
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
    .express-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
    }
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
    .divider {
      text-align: center;
      font-size: 12px;
      color: var(--muted);
      margin: 14px 0 4px;
    }
    .sec-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 14px;
    }
    .sec-head h2 { font-size: 16px; font-weight: 700; }
    .sec-head a { font-size: 12px; color: var(--accent); text-decoration: none; font-weight: 600; }
    label {
      display: block;
      font-size: 12px;
      font-weight: 600;
      color: #334155;
      margin-bottom: 5px;
    }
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
    .pm-item.active {
      border-color: var(--accent);
      background: #fff8f7;
    }
    .pm-left { display: flex; align-items: center; gap: 10px; }
    .tag {
      font-size: 11px;
      font-weight: 800;
      padding: 3px 7px;
      border-radius: 4px;
      background: #0f172a;
      color: #fff;
    }
    .tag.green { background: #16a34a; }
    .pm-name { font-size: 14px; font-weight: 600; }
    .pm-sub { font-size: 12px; color: var(--muted); }
    .summary-item {
      display: flex;
      gap: 12px;
      align-items: center;
      padding-bottom: 16px;
      border-bottom: 1px solid var(--border);
      margin-bottom: 14px;
    }
    .item-icon {
      width: 44px;
      height: 44px;
      border-radius: 8px;
      background: #0f172a;
      color: #fff;
      display: grid;
      place-items: center;
      font-weight: 800;
      font-size: 15px;
      flex-shrink: 0;
    }
    .item-info { flex: 1; }
    .item-title { font-size: 14px; font-weight: 700; }
    .item-meta { font-size: 12px; color: var(--muted); }
    .item-price { font-size: 15px; font-weight: 700; }
    .line {
      display: flex;
      justify-content: space-between;
      font-size: 13px;
      color: #334155;
      padding: 6px 0;
    }
    .line.total {
      border-top: 1px solid var(--border);
      margin-top: 10px;
      padding-top: 14px;
      font-size: 17px;
      font-weight: 800;
      color: var(--text);
    }
    .cta {
      width: 100%;
      margin-top: 16px;
      padding: 14px 16px;
      background: var(--accent);
      color: #fff;
      border: none;
      border-radius: 8px;
      font-size: 15px;
      font-weight: 700;
      cursor: pointer;
    }
    .cta:hover { background: var(--accent-hover); }
    .err {
      font-size: 12px;
      color: #b91c1c;
      margin-top: 10px;
      min-height: 16px;
    }
    .fine {
      font-size: 11px;
      color: var(--muted);
      margin-top: 12px;
      line-height: 1.45;
    }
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
      <p class="fine">By completing this order, you confirm you own or have written authorization to test the submitted domain.</p>
    </div>
  </div>
  <script>
    const PK = ${JSON.stringify(PAYSTACK_PUBLIC_KEY)};
    const KES_AMOUNT = ${plan.kesAmount};
    const PLAN_NAME = ${JSON.stringify(plan.name)};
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
          statusEl.textContent = "Payment received! Reference: " + tx.reference + ". Check your email for receipt.";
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

    return env.ASSETS.fetch(request);
  }
};
