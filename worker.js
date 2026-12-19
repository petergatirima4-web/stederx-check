import { onRequestGet } from "./functions/api/scan.js";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/scan") {
      return onRequestGet({ request });
    }
    return env.ASSETS.fetch(request);
  }
};
