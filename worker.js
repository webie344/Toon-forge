/* =====================================================================
   Toonforge Groq proxy (optional) — a free Cloudflare Worker

   Why: it keeps your Groq key on the server (not in the browser) and adds the
   CORS headers browsers need, which fixes "network or CORS" voice errors.

   Steps
   1. dash.cloudflare.com → Workers & Pages → Create → Worker → Deploy, then Edit code.
   2. Replace the code with this whole file and Deploy.
   3. Settings → Variables and Secrets → add a SECRET named GROQ_API_KEY with your gsk_… key.
      (Optional) add a plain variable ALLOWED_ORIGIN, e.g. https://your-site.com, to lock it to your site.
   4. Copy the worker address (https://….workers.dev) into Toonforge → Settings → Proxy URL.

   Note: anyone who learns the worker address can spend your Groq quota, so set
   ALLOWED_ORIGIN once your site is live.
   ===================================================================== */
export default {
  async fetch(request, env) {
    const cors = {
      'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    const path = new URL(request.url).pathname;
    if (!['/chat/completions', '/audio/speech', '/models'].includes(path)) {
      return new Response('Not found', { status: 404, headers: cors });
    }
    if (!env.GROQ_API_KEY) return new Response('GROQ_API_KEY secret is not set on the worker.', { status: 500, headers: cors });

    const upstream = await fetch('https://api.groq.com/openai/v1' + path, {
      method: request.method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.GROQ_API_KEY}` },
      body: request.method === 'GET' ? undefined : request.body,
    });
    const headers = new Headers(upstream.headers);
    for (const [k, v] of Object.entries(cors)) headers.set(k, v);
    return new Response(upstream.body, { status: upstream.status, headers });
  },
};
