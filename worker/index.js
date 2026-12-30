// Cloudflare Worker front for Kotoba Lab.
// Static files come from the Workers Assets binding. /jisho is proxied at the
// edge. /anki is forwarded to ANKI_UPSTREAM, a tunnel/preview origin that
// reaches the local AnkiConnect instance.
const HOP_HEADERS = [
  'host',
  'origin',
  'referer',
  'cf-connecting-ip',
  'cf-ipcountry',
  'cf-ray',
  'cf-visitor',
  'x-forwarded-for',
  'x-forwarded-proto',
];

function cleanHeaders(request) {
  const headers = new Headers(request.headers);
  for (const name of HOP_HEADERS) headers.delete(name);
  return headers;
}

function jsonError(message, status) {
  return new Response(JSON.stringify({ result: null, error: message }), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

async function proxyJisho(request, url) {
  const rest = url.pathname.slice('/jisho'.length) || '/';
  const target = new URL(`https://jisho.org${rest}${url.search}`);
  let upstream;
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers: cleanHeaders(request),
      body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
      redirect: 'manual',
    });
  } catch (error) {
    return jsonError(`Jisho request failed: ${error instanceof Error ? error.message : String(error)}`, 502);
  }
  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: upstream.headers,
  });
}

async function proxyAnki(request, env, url) {
  const origin = (env.ANKI_UPSTREAM || '').trim().replace(/\/+$/, '');
  if (!origin) {
    return jsonError('Anki proxy is not connected. Start "npm run tunnel" and redeploy with ANKI_UPSTREAM.', 503);
  }
  // Preview's /anki route rewrites to AnkiConnect on localhost, so keep the
  // full /anki path on the tunnel origin instead of stripping it here.
  const target = new URL(`${url.pathname}${url.search}`, origin);
  const method = request.method;
  const body = method === 'GET' || method === 'HEAD' ? undefined : await request.arrayBuffer();
  let upstream = null;
  let lastError = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const headers = cleanHeaders(request);
      // Free localtunnel endpoints show a browser reminder page unless this is set.
      headers.set('bypass-tunnel-reminder', 'true');
      upstream = await fetch(target, {
        method,
        headers,
        body,
        redirect: 'manual',
      });
      if (upstream.ok || ![502, 503, 504].includes(upstream.status)) break;
      lastError = new Error(`upstream returned ${upstream.status}`);
      await upstream.body?.cancel();
      upstream = null;
    } catch (error) {
      lastError = error;
      upstream = null;
    }
    if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
  }
  if (!upstream) {
    return jsonError(`Anki upstream unreachable: ${lastError instanceof Error ? lastError.message : String(lastError)}`, 502);
  }
  if (!upstream.ok) {
    return jsonError('Anki is not answering. Open the Anki desktop app with AnkiConnect installed, then retry.', 502);
  }
  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: upstream.headers,
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/jisho' || url.pathname.startsWith('/jisho/')) {
      return proxyJisho(request, url);
    }
    if (url.pathname === '/anki' || url.pathname.startsWith('/anki/')) {
      return proxyAnki(request, env, url);
    }
    return env.ASSETS.fetch(request);
  },
};
