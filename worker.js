// Cloudflare Worker for seb.how/igp*.
// 1. Serves the game's files (public/igp/...). Cloudflare serves files that exist before this code runs, so
//    fetch() only sees requests for files that don't exist (404s) and the room service below.
// 2. The room service, at wss://seb.how/igp/room/<CODE>: the short introduction ("signaling") two browsers need
//    before they can talk directly. Each room is one Durable Object, a tiny server Cloudflare starts on demand
//    near the first player and puts to sleep between messages ("hibernation"), so an idle room costs nothing.
//    The host stays in the room to let new guests in; a guest leaves as soon as its direct link is open, so the
//    game itself never goes through here. Nothing is stored. Message format: see src/net.js.
// 3. The relay passwords, at POST seb.how/igp/relay: when two browsers can't reach each other directly (a strict
//    network on one side), they can pass their messages through Cloudflare's TURN relay instead. Every browser asks
//    here for a short-lived password before connecting; the direct link is still tried first (browsers prefer it),
//    the relay is the fallback. The TURN key lives in two Worker secrets, TURN_KEY_ID and TURN_KEY_API_TOKEN, set in
//    the dashboard for production only: without them (branch previews, wrangler dev) this answers 503 and players
//    connect directly or not at all, as before.
import { DurableObject } from 'cloudflare:workers';

const ROOM_PATH = /^\/igp\/room\/([A-HJ-NP-Z2-9]{5})$/; // 5 characters, no I, O, 0 or 1 (easy to read out)
const MAX_SOCKETS = 8;      // the host plus guests still being introduced (the game itself is capped by the host)
const MAX_MSG = 16 * 1024;  // an offer with its network addresses is a few KB
const MAX_PER_MIN = 240;    // one join takes about 10-30 messages
const RELAY_TTL = 4 * 3600; // relay passwords last 4 hours: longer than a run, so a relayed game never loses its link
const TURN_API = 'https://rtc.live.cloudflare.com';

// Only pages on this site (a browser always says which page a WebSocket or a POST comes from).
function sameSite(request, url) {
  try { return new URL(request.headers.get('Origin')).host === url.host; } catch { return false; }
}
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

async function relay(request, env, url) {
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  if (!sameSite(request, url)) return json({ error: 'forbidden' }, 403);
  if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) return json({ error: 'not-configured' }, 503);
  // 20 passwords a minute per address (per Cloudflare location): a room of 4 needs 4
  if (env.RELAY_LIMIT) {
    const { success } = await env.RELAY_LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') || 'local' });
    if (!success) return json({ error: 'rate-limited' }, 429);
  }
  let r;
  try {
    r = await fetch(`${env.TURN_API || TURN_API}/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
      method: 'POST', headers: { Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: RELAY_TTL }),
    });
  } catch { return json({ error: 'upstream' }, 502); }
  if (!r.ok) return json({ error: 'upstream', status: r.status }, 502);
  const data = await r.json().catch(() => ({}));
  // Port 53 is on the browsers' list of blocked ports, so those addresses would only slow the connection down.
  const iceServers = (data.iceServers || []).map(s => ({ ...s, urls: [].concat(s.urls || []).filter(u => !/:53(\?|$)/.test(u)) })).filter(s => s.urls.length);
  return json({ iceServers, ttl: RELAY_TTL });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/igp/relay') return relay(request, env, url);
    const m = url.pathname.match(ROOM_PATH);
    if (!m) return env.ASSETS.fetch(request);
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    if (!sameSite(request, url)) return new Response('Forbidden', { status: 403 });
    return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(request);
  },
};

const info = ws => ws.deserializeAttachment(); // who this socket is: { id, role, name, win, n }; null if refused
const send = (ws, msg) => { try { ws.send(JSON.stringify(msg)); } catch {} };

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    // Keep-alive pings are answered without waking the room up.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  members(except) {
    return this.ctx.getWebSockets().filter(w => w !== except && info(w));
  }

  async fetch(request) {
    const url = new URL(request.url);
    const role = url.searchParams.get('role') === 'host' ? 'host' : 'guest';
    const name = String(url.searchParams.get('name') || '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 16) || 'Player';
    const live = this.members();
    const host = live.find(w => info(w).role === 'host');
    const refuse = role === 'host' && host ? 'taken' : role === 'guest' && !host ? 'nohost' : live.length >= MAX_SOCKETS ? 'busy' : null;
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    if (refuse) {
      send(server, { t: 'error', code: refuse });
      server.close(4000, refuse);
    } else {
      const id = crypto.randomUUID().slice(0, 8);
      server.serializeAttachment({ id, role, name, win: Date.now(), n: 0 });
      send(server, { t: 'welcome', id, host: role === 'host' ? id : info(host).id });
      if (role === 'guest') send(host, { t: 'join', id, name });
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, msg) {
    const me = info(ws);
    if (!me) return;
    const t = Date.now();
    if (t - me.win > 60000) { me.win = t; me.n = 0; }
    if (++me.n > MAX_PER_MIN || typeof msg !== 'string' || msg.length > MAX_MSG) { ws.close(4008, 'too-much'); return; }
    ws.serializeAttachment(me);
    let m;
    try { m = JSON.parse(msg); } catch { return; }
    if (!m || m.t !== 'signal' || typeof m.to !== 'string') return;
    const to = this.members(ws).find(w => info(w).id === m.to);
    if (!to) return;
    if (me.role !== 'host' && info(to).role !== 'host') return; // guests only talk to the host
    send(to, { t: 'signal', from: me.id, data: m.data });
  }

  async webSocketClose(ws) {
    try { ws.close(1000, 'bye'); } catch {}
    this.gone(ws);
  }

  async webSocketError(ws) {
    this.gone(ws);
  }

  gone(ws) {
    const me = info(ws);
    if (!me) return;
    try { ws.serializeAttachment(null); } catch {} // so it is never counted or told about again
    for (const w of this.members(ws)) {
      if (me.role === 'host') send(w, { t: 'hostgone' }); // guests still being introduced can't finish
      else if (info(w).role === 'host') send(w, { t: 'left', id: me.id });
    }
  }
}
