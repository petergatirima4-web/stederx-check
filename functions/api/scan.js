const isPrivate = (h) => {
  h = h.toLowerCase();
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || h === "0.0.0.0" || h === "::1") return true;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h)) {
    const [a, b] = h.split(".").map(Number);
    return a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  }
  return false;
};

const fetchTimed = async (url, opt = {}, ms = 5000) => {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    return await fetch(url, { ...opt, signal: c.signal });
  } finally {
    clearTimeout(t);
  }
};

const dnsQuery = async (name, type) => {
  const qs = new URLSearchParams({ name, type }).toString();
  const base = ["https:", "", "dns.google", "resolve"].join("/");
  const r = await fetchTimed(base + "?" + qs, {
    headers: { Accept: "application/dns-json" }
  });
  return r.ok ? await r.json() : null;
};

const txtRecords = async (name) =>
  ((await dnsQuery(name, "TXT"))?.Answer || []).map((a) => String(a.data || "").replace(/^"|"$/g, ""));

const hasAttribute = (tag, name) =>
  new RegExp("\\b" + name + "\\s*=\\s*(?:\"[^\"]*\"|'[^']*'|[^\\s>]+)", "i").test(tag);

const scanRateLimits = new Map();
const SCAN_RATE_LIMIT = 10;
const SCAN_RATE_WINDOW_MS = 60 * 1000;

function isRateLimited(ip, now = Date.now()) {
  for (const [key, entry] of scanRateLimits) {
    if (entry.resetAt <= now) scanRateLimits.delete(key);
  }

  const entry = scanRateLimits.get(ip);
  if (!entry || entry.resetAt <= now) {
    scanRateLimits.set(ip, { count: 1, resetAt: now + SCAN_RATE_WINDOW_MS });
    return false;
  }
  if (entry.count >= SCAN_RATE_LIMIT) return true;
  entry.count += 1;
  return false;
}

async function verifyTurnstile(token, ip, secret) {
  const form = new URLSearchParams({ secret, response: token, remoteip: ip });
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: form
  });
  if (!response.ok) throw new Error("Turnstile verification request failed.");
  return (await response.json()).success === true;
}

export async function onRequestGet({ request, env }) {
  const ip = request.headers.get("CF-Connecting-IP");
  if (!ip) return Response.json({ error: "Unable to identify request IP." }, { status: 400 });
  if (isRateLimited(ip)) {
    return Response.json(
      { error: "Rate limit exceeded. Try again in a minute." },
      { status: 429, headers: { "Retry-After": "60" } }
    );
  }

  const token = new URL(request.url).searchParams.get("token") || "";
  if (!token) return Response.json({ error: "Complete the Turnstile challenge." }, { status: 403 });
  if (!env?.TURNSTILE_SECRET) {
    return Response.json({ error: "Turnstile verification is not configured." }, { status: 503 });
  }
  try {
    if (!(await verifyTurnstile(token, ip, env.TURNSTILE_SECRET))) {
      return Response.json({ error: "Turnstile verification failed." }, { status: 403 });
    }
  } catch {
    return Response.json({ error: "Turnstile verification is unavailable." }, { status: 502 });
  }

  let raw = (new URL(request.url).searchParams.get("url") || "").trim();
  if (!raw) return Response.json({ error: "Enter a domain like example.com." }, { status: 400 });
  if (!/^https?:\/\//i.test(raw)) raw = "https://" + raw;

  let u;
  try { u = new URL(raw); } catch { return Response.json({ error: "Invalid domain format." }, { status: 400 }); }
  if (!["http:", "https:"].includes(u.protocol) || isPrivate(u.hostname) || !u.hostname.includes(".")) {
    return Response.json({ error: "Enter a valid public domain." }, { status: 400 });
  }

  const domain = u.hostname.toLowerCase();
  const [aRec, aaaaRec] = await Promise.all([
    dnsQuery(domain, "A").catch(() => null),
    dnsQuery(domain, "AAAA").catch(() => null)
  ]);
  const hasDns = Boolean((aRec?.Answer || []).length || (aaaaRec?.Answer || []).length);
  if (aRec?.Status === 3 || (aRec !== null && aaaaRec !== null && !hasDns)) {
    return Response.json({ error: domain + " has no active DNS address." }, { status: 404 });
  }

  const checks = [];
  const t0 = Date.now();
  let res;
  let html;
  try {
    res = await fetchTimed("https://" + domain + "/", { method: "GET", redirect: "follow" });
    html = await res.text();
  } catch {
    return Response.json({ error: "Could not reach https://" + domain + " within 5 seconds." }, { status: 502 });
  }
  const ms = Date.now() - t0;
  if (res.status === 530) {
    return Response.json({ error: domain + " returned HTTP 530 (no live origin)." }, { status: 502 });
  }

  checks.push({
    name: "HTTPS & speed",
    status: res.url.startsWith("https://") && res.status < 500 ? "pass" : "fail",
    detail: "HTTP " + res.status + " in " + ms + " ms"
  });

  try {
    const httpRes = await fetchTimed("http://" + domain + "/", { method: "HEAD", redirect: "manual" }, 3000);
    const loc = httpRes.headers.get("location") || "";
    const okH = [301, 302, 307, 308].includes(httpRes.status) && loc.toLowerCase().startsWith("https://");
    checks.push({
      name: "HTTP to HTTPS redirect",
      status: okH ? "pass" : "fail",
      detail: okH ? "Redirects (" + httpRes.status + ") to HTTPS." : "HTTP status " + httpRes.status + " did not redirect to HTTPS."
    });
  } catch {
    checks.push({ name: "HTTP to HTTPS redirect", status: "manual", detail: "Port 80 did not respond within 3 seconds." });
  }

  const hd = res.headers;
  const hsts = hd.get("strict-transport-security");
  const csp = hd.get("content-security-policy");
  const ns = hd.get("x-content-type-options");
  const xfo = hd.get("x-frame-options");
  const refp = hd.get("referrer-policy");
  const perm = hd.get("permissions-policy");
  const powered = hd.get("x-powered-by");
  const cookie = hd.get("set-cookie");

  checks.push({ name: "HSTS", status: hsts ? "pass" : "fail", detail: hsts || "Missing Strict-Transport-Security." });
  checks.push({ name: "Content-Security-Policy (CSP)", status: csp ? "pass" : "fail", detail: csp ? "Policy active." : "Missing CSP header." });
  checks.push({ name: "X-Content-Type-Options", status: ns?.toLowerCase().includes("nosniff") ? "pass" : "fail", detail: ns || "Missing nosniff." });
  checks.push({
    name: "Clickjacking header",
    status: xfo || (csp && csp.includes("frame-ancestors")) ? "pass" : "fail",
    detail: xfo || (csp?.includes("frame-ancestors") ? "Protected via CSP frame-ancestors." : "Missing X-Frame-Options or frame-ancestors.")
  });
  checks.push({ name: "Referrer-Policy", status: refp ? "pass" : "fail", detail: refp || "Missing Referrer-Policy." });
  checks.push({ name: "Permissions-Policy", status: perm ? "pass" : "fail", detail: perm ? "Device feature limits set." : "Missing Permissions-Policy." });
  checks.push({ name: "Server stack header", status: powered ? "fail" : "pass", detail: powered ? "Exposes X-Powered-By: " + powered : "No X-Powered-By leak detected." });

  if (cookie) {
    const safeC = /secure/i.test(cookie) && /httponly/i.test(cookie);
    checks.push({
      name: "Session cookie flags",
      status: safeC ? "pass" : "fail",
      detail: safeC ? "Secure and HttpOnly flags present." : "Cookie missing Secure or HttpOnly flag."
    });
  }

  try {
    const [rootTxt, dmTxt, caa] = await Promise.all([
      txtRecords(domain),
      txtRecords("_dmarc." + domain),
      dnsQuery(domain, "CAA").catch(() => null)
    ]);
    const hasSpf = rootTxt.some((x) => x.toLowerCase().startsWith("v=spf1"));
    const hasDm = dmTxt.some((x) => x.toLowerCase().startsWith("v=dmarc1"));
    const hasCaa = Boolean((caa?.Answer || []).length);
    checks.push({ name: "SPF record", status: hasSpf ? "pass" : "fail", detail: hasSpf ? "Found." : "Missing v=spf1." });
    checks.push({ name: "DMARC record", status: hasDm ? "pass" : "fail", detail: hasDm ? "Found." : "Missing v=dmarc1." });
    checks.push({ name: "DNS CAA lock", status: hasCaa ? "pass" : "fail", detail: hasCaa ? "Certificate issuers restricted." : "No CAA record restricting SSL issuers." });
  } catch {
    checks.push({ name: "DNS records (SPF/DMARC/CAA)", status: "manual", detail: "DNS lookup timed out." });
  }

  const exposed = [];
  for (const p of ["/.env", "/.git/config", "/wp-config.php.bak"]) {
    try {
      const c = await fetchTimed("https://" + domain + p, { method: "HEAD", redirect: "manual" }, 2500);
      if (c.status === 200) exposed.push(p);
    } catch {}
  }
  checks.push({
    name: "Sensitive public files",
    status: exposed.length ? "fail" : "pass",
    detail: exposed.length ? "Returned HTTP 200: " + exposed.join(", ") : "Checked /.env, /.git/config, /wp-config.php.bak — none exposed."
  });

  try {
    const s = await fetchTimed("https://" + domain + "/.well-known/security.txt", { method: "HEAD", redirect: "follow" }, 2500);
    checks.push({
      name: "security.txt disclosure file",
      status: s.status === 200 ? "pass" : "fail",
      detail: s.status === 200 ? "Found at /.well-known/security.txt." : "Missing /.well-known/security.txt contact file."
    });
  } catch {
    checks.push({ name: "security.txt disclosure file", status: "manual", detail: "Could not check /.well-known/security.txt." });
  }

  checks.push({
    name: "Logged-in flows & business logic",
    status: "manual",
    detail: "Requires written permission and human review."
  });

  const htmlTag = html.match(/<html\b[^>]*>/i)?.[0] || "";
  const metaTags = html.match(/<meta\b[^>]*>/gi) || [];
  const linkTags = html.match(/<link\b[^>]*>/gi) || [];
  const imageTags = html.match(/<img\b[^>]*>/gi) || [];
  const hasMetaName = (name) => metaTags.some((tag) =>
    hasAttribute(tag, "name") && new RegExp("\\bname\\s*=\\s*(?:\"" + name + "\"|'" + name + "'|" + name + "(?=\\s|/|>))", "i").test(tag)
  );
  const hasLinkRel = (rel) => linkTags.some((tag) =>
    hasAttribute(tag, "rel") && new RegExp("\\brel\\s*=\\s*(?:\"" + rel + "\"|'" + rel + "'|" + rel + "(?=\\s|/|>))", "i").test(tag)
  );
  const pageSignals = {
    hasLanguage: hasAttribute(htmlTag, "lang"),
    hasViewport: hasMetaName("viewport"),
    imagesHaveAlt: imageTags.every((tag) => hasAttribute(tag, "alt")),
    hasTitle: /<title\b[^>]*>[\s\S]*?<\/title\s*>/i.test(html),
    hasDescription: hasMetaName("description"),
    hasCanonical: hasLinkRel("canonical"),
    hasH1: /<h1\b[^>]*>[\s\S]*?<\/h1\s*>/i.test(html),
    hasStructuredData: /<script\b[^>]*\btype\s*=\s*(?:"application\/ld\+json"|'application\/ld\+json'|application\/ld\+json(?=\s|>))/i.test(html)
  };
  const pageResources = await Promise.all(["/robots.txt", "/llms.txt"].map(async (path) => {
    try {
      const response = await fetchTimed("https://" + domain + path, { method: "GET", redirect: "follow" }, 3000);
      const exists = response.ok;
      if (response.body) await response.body.cancel();
      return exists;
    } catch {
      return false;
    }
  }));
  const score = (passed, total) => Math.round((passed / total) * 100);
  const securityChecks = checks.filter((check) =>
    check.status !== "manual" &&
    check.name !== "HTTPS & speed" &&
    check.name !== "HTTP to HTTPS redirect"
  );
  const metrics = {
    Performance: Math.round(Math.max(0, Math.min(100, 100 * Math.exp(-Math.max(0, ms - 500) / 2500)))),
    Accessibility: score(
      Number(pageSignals.hasLanguage) +
      Number(pageSignals.hasViewport) +
      Number(pageSignals.imagesHaveAlt),
      3
    ),
    "Best Practices": securityChecks.length
      ? score(securityChecks.filter((check) => check.status === "pass").length, securityChecks.length)
      : 0,
    SEO: score(
      Number(pageSignals.hasTitle) +
      Number(pageSignals.hasDescription) +
      Number(pageSignals.hasCanonical) +
      Number(pageSignals.hasH1),
      4
    ),
    "Agentic Browsing": score(
      Number(pageResources[0]) +
      Number(pageResources[1]) +
      Number(pageSignals.hasStructuredData),
      3
    )
  };

  return Response.json({ domain, checks, metrics });
}
