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
const txt = async (n) => {
  const j = await dnsQ(n, "TXT");
  return (j?.Answer || []).map((a) => String(a.data || "").replace(/^"|"$/g, ""));
};
export async function onRequestGet({ request }) {
  let raw = (new URL(request.url).searchParams.get("url") || "").trim();
  if (!raw) return Response.json({ error: "Enter a domain like example.com." }, { status: 400 });
  if (!/^https?:\/\//i.test(raw)) raw = "https://" + raw;
  let u; try { u = new URL(raw); } catch { return Response.json({ error: "Invalid domain format." }, { status: 400 }); }
  if (!["http:", "https:"].includes(u.protocol) || blocked(u.hostname) || !u.hostname.includes("."))
    return Response.json({ error: "Enter a valid public domain." }, { status: 400 });
  const domain = u.hostname.toLowerCase();
  const aRec = await dnsQ(domain, "A").catch(() => null);
  const aaaaRec = await dnsQ(domain, "AAAA").catch(() => null);
  const hasIp = Boolean((aRec?.Answer || []).length || (aaaaRec?.Answer || []).length);
  if (aRec?.Status === 3 || !hasIp) {
    return Response.json({ error: domain + " has no active DNS address or live website." }, { status: 404 });
  }
  const checks = [];
  let hd = null;
  try {
    const r = await getT("https://" + domain + "/", { method: "GET", redirect: "follow" });
    if (r.status === 530) {
      return Response.json({ error: domain + " returned HTTP 530 (origin DNS error — no live site behind this domain)." }, { status: 502 });
    }
    hd = r.headers;
    checks.push({ name: "HTTPS", status: r.url.startsWith("https://") && r.status < 500 ? "pass" : "fail", detail: "Status " + r.status });
  } catch {
    return Response.json({ error: "Could not reach https://" + domain + " within 5 seconds." }, { status: 502 });
  }
  const hsts = hd.get("strict-transport-security"), ns = hd.get("x-content-type-options");
  const fr = hd.get("x-frame-options") || hd.get("content-security-policy");
  checks.push({ name: "HSTS", status: hsts ? "pass" : "fail", detail: hsts ? "Header set." : "Missing Strict-Transport-Security." });
  checks.push({ name: "X-Content-Type-Options", status: ns?.toLowerCase().includes("nosniff") ? "pass" : "fail", detail: ns || "Missing nosniff." });
  checks.push({ name: "Clickjacking header", status: fr ? "pass" : "fail", detail: fr ? "Detected." : "Missing X-Frame-Options or CSP." });
  try {
    const spf = (await txt(domain)).some((x) => x.toLowerCase().startsWith("v=spf1"));
    const dm = (await txt("_dmarc." + domain)).some((x) => x.toLowerCase().startsWith("v=dmarc1"));
    checks.push({ name: "SPF record", status: spf ? "pass" : "fail", detail: spf ? "Found." : "Missing v=spf1." });
    checks.push({ name: "DMARC record", status: dm ? "pass" : "fail", detail: dm ? "Found." : "Missing v=dmarc1." });
  } catch { checks.push({ name: "SPF / DMARC", status: "manual", detail: "Lookup timed out." }); }
  const open = [];
  for (const p of ["/.env", "/.git/config"]) {
    try { if ((await getT("https://" + domain + p, { method: "HEAD", redirect: "manual" }, 3000)).status === 200) open.push(p); } catch {}
  }
  checks.push({ name: "Config paths (/.env, /.git/config)", status: open.length ? "fail" : "pass", detail: open.length ? "Exposed: " + open.join(", ") : "None returned 200." });
  checks.push({ name: "Logged-in flows & AI replies", status: "manual", detail: "Requires paid human review." });
  return Response.json({ domain, checks });
}
