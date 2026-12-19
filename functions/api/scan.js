const blocked = (h) => {
  h = h.toLowerCase();
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || h === "0.0.0.0" || h === "::1") return true;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h)) {
    const [a, b] = h.split(".").map(Number);
    return a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  }
  return false;
};
const getT = async (url, opt = {}, ms = 5000) => {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try { return await fetch(url, { ...opt, signal: c.signal }); } finally { clearTimeout(t); }
};
const dnsQ = async (n, type) => {
  const endpoint = "https://" + "dns.google/resolve?name=" + encodeURIComponent(n) + "&type=" + type;
  const r = await getT(endpoint, { headers: { Accept: "application/dns-json" } });
  return r.ok ? await r.json() : null;
};
const txt = async (n) => ((await dnsQ(n, "TXT"))?.Answer || []).map((a) => String(a.data || "").replace(/^"|"$/g, ""));

export async function onRequestGet({ request }) {
  let raw = (new URL(request.url).searchParams.get("url") || "").trim();
  if (!raw) return Response.json({ error: "Enter a domain like example.com." }, { status: 400 });
  if (!/^https?:\/\//i.test(raw)) raw = "https://" + raw;
  let u; try { u = new URL(raw); } catch { return Response.json({ error: "Invalid domain format." }, { status: 400 }); }
  if (!["http:", "https:"].includes(u.protocol) || blocked(u.hostname) || !u.hostname.includes("."))
    return Response.json({ error: "Enter a valid public domain." }, { status: 400 });

  const domain = u.hostname.toLowerCase();
  const [aRec, aaaaRec] = await Promise.all([dnsQ(domain, "A").catch(() => null), dnsQ(domain, "AAAA").catch(() => null)]);
  if (aRec?.Status === 3 || !((aRec?.Answer || []).length || (aaaaRec?.Answer || []).length))
    return Response.json({ error: domain + " has no active DNS address or live website." }, { status: 404 });

  const checks = [];
  const t0 = Date.now();
  let res;
  try {
    res = await getT("https://" + domain + "/", { method: "GET", redirect: "follow" });
  } catch {
    return Response.json({ error: "Could not reach https://" + domain + " within 5 seconds." }, { status: 502 });
  }
  const ms = Date.now() - t0;
  if (res.status === 530)
    return Response.json({ error: domain + " returned HTTP 530 (no live origin behind this domain)." }, { status: 502 });

  const hd = res.headers;
  checks.push({ name: "HTTPS & speed", status: res.url.startsWith("https://") && res.status < 500 ? "pass" : "fail", detail: `HTTP ${res.status} in ${ms} ms` });

  const hsts = hd.get("strict-transport-security");
  const csp = hd.get("content-security-policy");
  const ns = hd.get("x-content-type-options");
  const xfo = hd.get("x-frame-options");
  const refp = hd.get("referrer-policy");
  const perm = hd.get("permissions-policy");
  const powered = hd.get("x-powered-by");
  const cookie = hd.get("set-cookie");

  checks.push({ name: "HSTS", status: hsts ? "pass" : "fail", detail: hsts || "Missing Strict-Transport-Security." });
  checks.push({ name: "Content-Security-Policy (CSP)", status: csp ? "pass" : "fail", detail: csp ? "Policy active." : "Missing CSP script/resource policy." });
  checks.push({ name: "X-Content-Type-Options", status: ns?.toLowerCase().includes("nosniff") ? "pass" : "fail", detail: ns || "Missing nosniff." });
  checks.push({ name: "Clickjacking header", status: xfo || (csp && csp.includes("frame-ancestors")) ? "pass" : "fail", detail: xfo || (csp?.includes("frame-ancestors") ? "Protected via CSP frame-ancestors." : "Missing X-Frame-Options or frame-ancestors.") });
  checks.push({ name: "Referrer-Policy", status: refp ? "pass" : "fail", detail: refp || "Missing Referrer-Policy." });
  checks.push({ name: "Permissions-Policy", status: perm ? "pass" : "fail", detail: perm ? "Device feature limits set." : "Missing Permissions-Policy." });
  checks.push({ name: "Server stack header", status: powered ? "fail" : "pass", detail: powered ? "Exposes X-Powered-By: " + powered : "No X-Powered-By leak detected." });
  if (cookie) {
    const safeC = /secure/i.test(cookie) && /httponly/i.test(cookie);
    checks.push({ name: "Session cookie flags", status: safeC ? "pass" : "fail", detail: safeC ? "Secure and HttpOnly flags present." : "Cookie missing Secure or HttpOnly flag." });
  }

  try {
    const [rootTxt, dmTxt, caa] = await Promise.all([txt(domain), txt("_dmarc." + domain), dnsQ(domain, "CAA").catch(() => null)]);
    const spf = rootTxt.some((x) => x.toLowerCase().startsWith("v=spf1"));
    const dm = dmTxt.some((x) => x.toLowerCase().startsWith("v=dmarc1"));
    const hasCaa = Boolean((caa?.Answer || []).length);
    checks.push({ name: "SPF record", status: spf ? "pass" : "fail", detail: spf ? "Found." : "Missing v=spf1." });
    checks.push({ name: "DMARC record", status: dm ? "pass" : "fail", detail: dm ? "Found." : "Missing v=dmarc1." });
    checks.push({ name: "DNS CAA lock", status: hasCaa ? "pass" : "fail", detail: hasCaa ? "Certificate issuers restricted." : "No CAA DNS record restricting SSL issuers." });
  } catch {
    checks.push({ name: "DNS records (SPF/DMARC/CAA)", status: "manual", detail: "DNS lookup timed out." });
  }

  const open = [];
  for (const p of ["/.env", "/.git/config", "/wp-config.php.bak"]) {
    try { if ((await getT("https://" + domain + p, { method: "HEAD", redirect: "manual" }, 2500)).status === 200) open.push(p); } catch {}
  }
  checks.push({ name: "Sensitive public files", status: open.length ? "fail" : "pass", detail: open.length ? "Returned HTTP 200: " + open.join(", ") : "Checked /.env, /.git/config, /wp-config.php.bak — none exposed." });
  checks.push({ name: "Logged-in flows & business logic", status: "manual", detail: "Requires authorized human review." });
  return Response.json({ domain, checks });
}
