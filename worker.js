// Cloudflare Worker for seb.how/igp*.
// 1. Serves the game's files (public/igp/...). Cloudflare serves files that exist before this code runs, so
//    fetch() only sees requests for files that don't exist (404s) and the room service below.
// 2. The room service, at wss://seb.how/igp/room/<CODE>: the short introduction ("signaling") two browsers need
//    before they can talk directly. Each room is one Durable Object, a tiny server Cloudflare starts on demand
//    near the first player and puts to sleep between messages ("hibernation"), so an idle room costs nothing.
//    The host stays in the room to let new guests in; a guest leaves as soon as its direct link is open, so the
//    game itself never goes through here. Nothing is stored. Message format: see src/net.js.
import { DurableObject } from 'cloudflare:workers';

const ROOM_PATH = /^\/igp\/room\/([A-HJ-NP-Z2-9]{5})$/; // 5 characters, no I, O, 0 or 1 (easy to read out)
const MAX_SOCKETS = 8;      // the host plus guests still being introduced (the game itself is capped by the host)
const MAX_MSG = 16 * 1024;  // an offer with its network addresses is a few KB
const MAX_PER_MIN = 240;    // one join takes about 10-30 messages

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const m = url.pathname.match(ROOM_PATH);
    if (!m) return env.ASSETS.fetch(request);
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    // Only pages on this site may use the rooms (a browser always says which page a WebSocket comes from).
    let sameSite = false;
    try { sameSite = new URL(request.headers.get('Origin')).host === url.host; } catch {}
    if (!sameSite) return new Response('Forbidden', { status: 403 });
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
