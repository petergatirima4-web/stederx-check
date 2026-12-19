import { onRequestGet } from "./functions/api/scan.js";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/scan") {
      return onRequestGet({ request });
    }
    if (url.pathname === "/pricing" || url.pathname === "/pricing.html") {
      const res = await env.ASSETS.fetch(new URL("/pricing.html", url.origin));
      if (res.status === 307 || res.status === 308) {
        const loc = res.headers.get("location");
        if (loc) return env.ASSETS.fetch(new URL(loc, url.origin));
      }
      return res;
    }
    return env.ASSETS.fetch(request);
  }
};
