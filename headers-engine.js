// headers-engine.js — Part 1 of 2

const HEADER_RULES = {
  "strict-transport-security": {
    label: "Strict-Transport-Security",
    required: true,
    info: "Enforces HTTPS connections and protects against protocol downgrade attacks and cookie hijacking."
  },
  "content-security-policy": {
    label: "Content-Security-Policy",
    required: true,
    info: "Prevents XSS and data injection attacks by whitelisting trusted sources for scripts, styles, and media."
  },
  "x-frame-options": {
    label: "X-Frame-Options",
    required: true,
    info: "Protects visitors against clickjacking by controlling whether your site can be embedded in frames."
  },
  "x-content-type-options": {
    label: "X-Content-Type-Options",
    required: true,
    info: "Stops browsers from MIME-sniffing responses away from the declared Content-Type (must be 'nosniff')."
  },
  "referrer-policy": {
    label: "Referrer-Policy",
    required: true,
    info: "Controls how much referrer information is sent when users navigate away from your site."
  },
  "permissions-policy": {
    label: "Permissions-Policy",
    required: true,
    info: "Restricts which browser features and APIs (camera, microphone, geolocation, payment) can be used."
  }
};

const UPCOMING_HEADERS = {
  "cross-origin-embedder-policy": {
    label: "Cross-Origin-Embedder-Policy",
    info: "Prevents documents from loading cross-origin resources that don't explicitly grant permission."
  },
  "cross-origin-opener-policy": {
    label: "Cross-Origin-Opener-Policy",
    info: "Isolates your browsing context from cross-origin popups to defend against side-channel attacks."
  },
  "cross-origin-resource-policy": {
    label: "Cross-Origin-Resource-Policy",
    info: "Allows resource owners to specify which origins are permitted to load their assets."
  },
  "nel": {
    label: "NEL",
    info: "Network Error Logging instructs the browser to report network or application connectivity errors."
  },
  "report-to": {
    label: "Report-To",
    info: "Configures reporting endpoints for browser security violations and deprecation warnings."
  }
};

const LEAKY_HEADERS = ["server", "x-powered-by", "x-aspnet-version", "x-aspnetmvc-version"];

export async function handleHeaderScan(request, env) {
  const url = new URL(request.url);
  let target = (url.searchParams.get("q") || "").trim();
  const hide = url.searchParams.get("hide") === "on";
  const followRedirects = url.searchParams.get("followRedirects") !== "off";

  if (!target) {
    return jsonResponse({ status: "error", message: "Missing required parameter: q" }, 400);
  }

  if (!/^https?:\/\//i.test(target)) {
    target = "https://" + target;
  }

  let parsedTarget;
  try {
    parsedTarget = new URL(target);
  } catch {
    return jsonResponse({ status: "error", message: "Invalid domain or URL provided." }, 400);
  }

  let response;
  try {
    response = await fetch(parsedTarget.toString(), {
      method: "GET",
      redirect: followRedirects ? "follow" : "manual",
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; StederX-HeaderScanner/1.0; +https://workers.dev)"
      }
    });
  } catch {
    return jsonResponse({
      status: "error",
      message: "Could not reach target host. Verify the domain is online and supports HTTPS/HTTP."
    }, 502);
  }

  const rawHeaders = [];
  const headerMap = {};

  rawHeaders.push({
    key: "HTTP",
    value: String(response.status),
    colour: "#696E76"
  });

  response.headers.forEach((val, key) => {
    const lower = key.toLowerCase();
    headerMap[lower] = val;

    let colour = "#696E76";
    let info = undefined;

    if (HEADER_RULES[lower]) {
      colour = "green";
      info = HEADER_RULES[lower].info;
    } else if (UPCOMING_HEADERS[lower]) {
      colour = "green";
      info = UPCOMING_HEADERS[lower].info;
    } else if (LEAKY_HEADERS.includes(lower)) {
      colour = "blue";
      info = `Reveals server/software stack details (${val}). Consider masking or removing this header.`;
    } else if (lower === "feature-policy") {
      colour = "yellow";
      info = "Feature-Policy has been renamed to Permissions-Policy.";
    } else if (lower === "expect-ct") {
      colour = "green";
      info = "Expect-CT is deprecated on modern browsers and can safely be removed.";
    }

    rawHeaders.push({ key, value: val, colour, ...(info ? { info } : {}) });
  });
// headers-engine.js — Part 2 of 2

  const isRedirect = response.status >= 300 && response.status < 400;
  if (isRedirect && !followRedirects) {
    const location = headerMap["location"] || "unknown";
    const result = {
      status: "good",
      summary: {
        site: parsedTarget.hostname,
        finalUrl: response.url || parsedTarget.toString(),
        grade: "R",
        gradeCap: "R",
        timestamp: new Date().toUTCString(),
        headers: {},
        redirectLocation: location
      },
      rawHeaders,
      missingHeaders: [],
      validationErrors: {
        Redirect: `Site responded with HTTP ${response.status} redirect to ${location}. Enable 'Follow redirects' to scan the destination.`
      },
      upcomingHeaders: {},
      additionalInformation: {}
    };
    await recordPublicStats(env, result.summary, hide);
    return jsonResponse(result, 200);
  }

  const summaryHeaders = {};
  const missingHeaders = [];
  const validationErrors = {};
  let score = 0;
  let gradeCap = "A+";

  const cspVal = headerMap["content-security-policy"] || "";
  const hasFrameAncestors = /frame-ancestors\s+/i.test(cspVal);

  for (const [key, rule] of Object.entries(HEADER_RULES)) {
    const val = headerMap[key];
    if (val) {
      summaryHeaders[rule.label] = "green";
      score += 1;

      if (key === "x-content-type-options" && val.toLowerCase().trim() !== "nosniff") {
        summaryHeaders[rule.label] = "yellow";
        validationErrors[rule.label] = `Invalid value '${val}'. Expected 'nosniff'.`;
        score -= 0.5;
      }
      if (key === "content-security-policy" && /'unsafe-inline'|'unsafe-eval'/i.test(val)) {
        validationErrors[rule.label] = "Policy contains 'unsafe-inline' or 'unsafe-eval', which weakens XSS protection.";
        if (gradeCap === "A+") gradeCap = "A";
      }
    } else if (key === "x-frame-options" && hasFrameAncestors) {
      summaryHeaders[rule.label] = "green";
      score += 1;
    } else {
      summaryHeaders[rule.label] = "red";
      missingHeaders.push(rule.label);
    }
  }

  const upcomingFound = {};
  for (const [key, meta] of Object.entries(UPCOMING_HEADERS)) {
    if (headerMap[key]) {
      upcomingFound[meta.label] = {
        key: meta.label,
        value: headerMap[key],
        info: meta.info
      };
    }
  }

  const additionalInformation = {};
  for (const leaky of LEAKY_HEADERS) {
    if (headerMap[leaky]) {
      additionalInformation[leaky] = {
        colour: "blue",
        value: headerMap[leaky],
        info: `Header '${leaky}' exposes server metadata (${headerMap[leaky]}).`
      };
    }
  }

  let grade = "F";
  if (score >= 6 && Object.keys(upcomingFound).length >= 1 && gradeCap === "A+") {
    grade = "A+";
  } else if (score >= 5.5) {
    grade = "A";
  } else if (score >= 4.5) {
    grade = "B";
  } else if (score >= 3.5) {
    grade = "C";
  } else if (score >= 2) {
    grade = "D";
  } else if (score >= 1) {
    grade = "E";
  } else {
    grade = "F";
  }

  const rank = ["A+", "A", "B", "C", "D", "E", "F"];
  if (rank.indexOf(grade) < rank.indexOf(gradeCap)) {
    grade = gradeCap;
  }

  const result = {
    status: "good",
    summary: {
      site: parsedTarget.hostname,
      finalUrl: response.url || parsedTarget.toString(),
      grade,
      gradeCap,
      timestamp: new Date().toUTCString(),
      headers: summaryHeaders
    },
    rawHeaders,
    missingHeaders,
    validationErrors,
    upcomingHeaders: upcomingFound,
    additionalInformation
  };

  await recordPublicStats(env, result.summary, hide);
  return jsonResponse(result, 200);
}

export async function handleHeaderStats(env) {
  const defaultStats = {
    totals: { "A+": 0, "A": 0, "B": 0, "C": 0, "D": 0, "E": 0, "F": 0, "R": 0, "Total": 0 },
    recent: [],
    hallOfFame: [],
    hallOfShame: []
  };

  if (!env || !env.STEDERX_HEADERS_KV) {
    return jsonResponse(defaultStats, 200);
  }

  try {
    const saved = await env.STEDERX_HEADERS_KV.get("global_stats", { type: "json" });
    return jsonResponse(saved || defaultStats, 200);
  } catch {
    return jsonResponse(defaultStats, 200);
  }
}

async function recordPublicStats(env, summary, hide) {
  if (hide || !env || !env.STEDERX_HEADERS_KV) return;
  try {
    const current = (await env.STEDERX_HEADERS_KV.get("global_stats", { type: "json" })) || {
      totals: { "A+": 0, "A": 0, "B": 0, "C": 0, "D": 0, "E": 0, "F": 0, "R": 0, "Total": 0 },
      recent: [],
      hallOfFame: [],
      hallOfShame: []
    };

    const g = summary.grade;
    if (current.totals[g] !== undefined) current.totals[g] += 1;
    current.totals.Total += 1;

    const entry = { site: summary.site, grade: g, timestamp: summary.timestamp };
    current.recent = [entry, ...current.recent.filter(i => i.site !== entry.site)].slice(0, 10);

    if (g === "A+" || g === "A") {
      current.hallOfFame = [entry, ...current.hallOfFame.filter(i => i.site !== entry.site)].slice(0, 10);
    }
    if (g === "F") {
      current.hallOfShame = [entry, ...current.hallOfShame.filter(i => i.site !== entry.site)].slice(0, 10);
    }

    await env.STEDERX_HEADERS_KV.put("global_stats", JSON.stringify(current));
  } catch {
    // Fail silently if KV is not bound yet
  }
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*"
    }
  });
}
