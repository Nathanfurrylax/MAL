// Relais Cloudflare Worker -> API officielle MyAnimeList v2
// Secret à définir : npx wrangler secret put MAL_CLIENT_ID  (ou Dashboard > Settings > Variables > Secret)

const MAL_API = "https://api.myanimelist.net/v2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-MAL-CLIENT-ID",
  "Access-Control-Max-Age": "86400",
};

function jsonResponse(obj, status) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" },
  });
}

export default {
  async fetch(request, env) {
    // Requêtes préliminaires CORS
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }

    if (request.method !== "GET") {
      return jsonResponse({ error: "Method Not Allowed" }, 405);
    }

    // Client ID : secret Cloudflare en priorité, sinon en-tête du navigateur
    const clientId = env.MAL_CLIENT_ID || request.headers.get("X-MAL-CLIENT-ID");
    if (!clientId) {
      return jsonResponse(
        { error: "Client ID manquant : définissez le secret MAL_CLIENT_ID ou envoyez X-MAL-CLIENT-ID." },
        401
      );
    }

    const url = new URL(request.url);
    const target = MAL_API + url.pathname + url.search;

    try {
      const upstream = await fetch(target, {
        method: "GET",
        headers: { "X-MAL-CLIENT-ID": clientId, Accept: "application/json" },
      });
      const body = await upstream.text();
      return new Response(body, {
        status: upstream.status,
        headers: {
          ...CORS,
          "Content-Type": upstream.headers.get("Content-Type") || "application/json; charset=utf-8",
        },
      });
    } catch (err) {
      return jsonResponse({ error: "Échec de la requête vers MyAnimeList", detail: String(err && err.message || err) }, 502);
    }
  },
};
