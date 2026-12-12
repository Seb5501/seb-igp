// ---- net.js: online play between browsers. Used by the connection test (seb.how/igp/nettest) now, the game later.
// How two browsers find each other:
//  1. Each opens a WebSocket to the room service (worker.js) at /igp/room/<CODE>. The first in is the host.
//  2. For every guest who arrives, the host makes a WebRTC "offer"; the guest answers. Both also send the network
//     addresses they can be reached at ("ICE candidates"). All of this passes through the room. Cloudflare's free
//     STUN server tells each browser its public address, which is what lets two homes reach each other.
//  3. Once the direct link is open, messages go browser to browser on two data channels:
//       'u' unreliable and unordered (inputs, snapshots, pings): a lost one is simply replaced by the next;
//       'r' reliable and ordered (events that must arrive: a shot, a kill, a roster change).
//     The guest then leaves the room, so the room goes quiet and a game never depends on it.
//  4. The relay: before connecting, each browser asks the Worker for a short-lived password to Cloudflare's TURN relay
//     (POST /igp/relay). The relay's addresses join the others; browsers always prefer a direct route, so the relay is
//     only used when no direct one works (a strict network on one side). No relay configured (branch previews, local
//     tests): players connect directly or not at all, as before. ?relay=force on the page uses only the relay, to
//     check that it works.
// Room messages (JSON over the WebSocket):
//   server -> client: welcome {id, host}, join {id, name} (to the host), left {id} (to the host), hostgone,
//                     signal {from, data}, error {code: taken | nohost | busy}
//   client -> server: signal {to, data}; 'ping' every 25 s (answered 'pong' without waking the room)
//   signal data: {sdp} | {c: candidate} | {full: true} (host to guest: no room left)
const NET = (() => {
  const ICE_SERVERS = [{ urls: 'stun:stun.cloudflare.com:3478' }];
  const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 characters: no I, O, 0 or 1
  const CODE_RE = /^[A-HJ-NP-Z2-9]{5}$/;
  const ROOM_PATH = '/igp/room/';
  const CONNECT_TIMEOUT = 20000;
  const RELAY_PATH = '/igp/relay', RELAY_WAIT = 4000;
  // The relay's servers, asked for once per page: { servers: [...], why: '' } (why says why there are none)
  let relayAsk = null;
  function relayServers() {
    if (!relayAsk) relayAsk = (async () => {
      const ac = new AbortController(), t = setTimeout(() => ac.abort(), RELAY_WAIT);
      try {
        const r = await fetch(RELAY_PATH, { method: 'POST', signal: ac.signal });
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !Array.isArray(d.iceServers) || !d.iceServers.length) return { servers: [], why: d.error || 'http ' + r.status };
        return { servers: d.iceServers, why: '' };
      } catch (e) { return { servers: [], why: ac.signal.aborted ? 'timed out' : 'unreachable' }; }
      finally { clearTimeout(t); }
    })();
    return relayAsk;
  }
  const SILENCE = 10000; // an open link with nothing heard for this long is treated as closed
  const now = () => performance.now();

  function newCode() {
    const a = new Uint8Array(5);
    crypto.getRandomValues(a);
    return Array.from(a, v => CHARS[v % 32]).join('');
  }
  const candType = s => ((s || '').match(/ typ (\w+)/) || [])[1] || '';

  // One direct link to another browser.
  class Peer {
    constructor(session, id, name) {
      this.s = session; this.id = id; this.name = name;
      this.state = 'connecting'; this.t0 = now(); this.why = '';
      this.link = null;                 // { kind: 'lan' | 'direct' | 'relay', proto, local, remote }
      this.localTypes = new Set(); this.remoteTypes = new Set();
      this.rtt = 0; this.rttAvg = 0; this.rttMin = Infinity; this.rttMax = 0; this.jitter = 0; this.rttSum = 0; this.rttN = 0;
      this.seqOut = 0; this.seqIn = -1; this.got = 0; this.lost = 0; this._g = 0; this._l = 0; this.lossWin = [];
      this.bytesOut = 0; this.bytesIn = 0; this.rateOut = 0; this.rateIn = 0; this._bo = 0; this._bi = 0;
      this.cands = [];
      const pc = this.pc = new RTCPeerConnection({ iceServers: session.ice, iceTransportPolicy: session.forceRelay ? 'relay' : 'all' });
      // Both sides create the same two channels ("negotiated"), so neither has to wait for the other's.
      this.u = pc.createDataChannel('u', { negotiated: true, id: 0, ordered: false, maxRetransmits: 0 });
      this.r = pc.createDataChannel('r', { negotiated: true, id: 1, ordered: true });
      for (const ch of [this.u, this.r]) {
        ch.onopen = () => this.checkOpen();
        ch.onclose = () => this.end(this.state === 'open' ? 'closed' : 'failed');
        ch.onmessage = e => this.recv(e.data, ch === this.r);
      }
      pc.onicecandidate = e => {
        if (!e.candidate || !e.candidate.candidate) return;
        this.localTypes.add(e.candidate.type || candType(e.candidate.candidate));
        session.signal(id, { c: e.candidate.toJSON() });
      };
      pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') this.end('failed', 'connection failed'); };
      this.timer = setTimeout(() => { if (this.state === 'connecting') this.end('failed', 'timed out'); }, CONNECT_TIMEOUT);
    }
    async offer() {
      try {
        await this.pc.setLocalDescription(await this.pc.createOffer());
        this.s.signal(this.id, { sdp: this.pc.localDescription });
      } catch (e) { this.end('failed', String(e)); }
    }
    async onSignal(d) {
      const pc = this.pc;
      try {
        if (d.sdp) {
          await pc.setRemoteDescription(d.sdp);
          for (const c of this.cands.splice(0)) await pc.addIceCandidate(c).catch(() => {});
          if (d.sdp.type === 'offer') {
            await pc.setLocalDescription(await pc.createAnswer());
            this.s.signal(this.id, { sdp: pc.localDescription });
          }
        } else if (d.c) {
          this.remoteTypes.add(candType(d.c.candidate));
          if (pc.remoteDescription) await pc.addIceCandidate(d.c).catch(() => {});
          else this.cands.push(d.c);
        }
      } catch (e) { this.end('failed', String(e)); }
    }
    checkOpen() {
      if (this.state !== 'connecting' || this.u.readyState !== 'open' || this.r.readyState !== 'open') return;
      this.state = 'open'; this.tOpen = this.lastIn = now(); clearTimeout(this.timer);
      this.refreshLink();
      this.s.emit('peer-open', this);
    }
    end(state, why) {
      if (this.state === 'closed' || this.state === 'failed') return;
      const was = this.state;
      this.state = state; this.why = why || ''; this.tEnd = now(); clearTimeout(this.timer);
      try { this.pc.close(); } catch {}
      this.s.emit(was === 'open' ? 'peer-close' : 'peer-fail', this);
    }

    // obj: any JSON value. Unreliable messages carry a sequence number so the other side can count losses.
    send(obj, reliable) {
      const ch = reliable ? this.r : this.u;
      if (this.state !== 'open' || ch.readyState !== 'open') return false;
      if (!reliable && ch.bufferedAmount > 65536) return false; // the link is backed up: drop, a fresher one follows
      const str = reliable ? JSON.stringify(obj) : (this.seqOut++) + '|' + JSON.stringify(obj);
      const sim = this.s.sim;
      if (!reliable && sim.loss && Math.random() < sim.loss) return true;
      this.bytesOut += str.length;
      if (sim.delay) setTimeout(() => { if (ch.readyState === 'open') ch.send(str); }, sim.delay / 2);
      else ch.send(str);
      return true;
    }
    recv(str, reliable) {
      const sim = this.s.sim;
      if (!reliable && sim.loss && Math.random() < sim.loss) return;
      if (sim.delay) setTimeout(() => this.handle(str, reliable), sim.delay / 2);
      else this.handle(str, reliable);
    }
    handle(str, reliable) {
      if (this.state !== 'open' || typeof str !== 'string') return;
      this.bytesIn += str.length; this.lastIn = now();
      if (!reliable) {
        const bar = str.indexOf('|'), seq = +str.slice(0, bar);
        if (seq > this.seqIn) { if (this.seqIn >= 0) this.lost += seq - this.seqIn - 1; this.seqIn = seq; }
        else if (this.lost > 0) this.lost--; // it arrived late, not lost
        this.got++;
        str = str.slice(bar + 1);
      }
      let obj;
      try { obj = JSON.parse(str); } catch { return; }
      if (obj && obj._p !== undefined) { this.send({ _q: obj._p }, false); return; }
      if (obj && obj._q !== undefined) { this.pong(now() - obj._q); return; }
      this.s.emit('message', this, obj, reliable);
    }
    pong(rtt) {
      this.rtt = rtt;
      this.jitter = this.rttN ? this.jitter + (Math.abs(rtt - this.rttAvg) - this.jitter) * .2 : 0;
      this.rttAvg = this.rttN ? this.rttAvg + (rtt - this.rttAvg) * .3 : rtt;
      this.rttMin = Math.min(this.rttMin, rtt); this.rttMax = Math.max(this.rttMax, rtt);
      this.rttSum += rtt; this.rttN++;
    }
    lossPct() { const n = this.got + this.lost; return n ? 100 * this.lost / n : 0; }   // whole session
    lossNow() { // the last 5 seconds
      let l = 0, n = 0;
      for (const [dl, dg] of this.lossWin) { l += dl; n += dl + dg; }
      return n ? 100 * l / n : 0;
    }
    // Which kind of route the link took, from the browser's own connection report.
    async refreshLink() {
      try {
        const st = await this.pc.getStats(), by = new Map();
        let pair = null;
        st.forEach(r => by.set(r.id, r));
        st.forEach(r => { if (r.type === 'transport' && r.selectedCandidatePairId) pair = by.get(r.selectedCandidatePairId); });
        if (!pair) st.forEach(r => { if (!pair && r.type === 'candidate-pair' && (r.selected || (r.nominated && r.state === 'succeeded'))) pair = r; });
        if (!pair) return;
        const l = by.get(pair.localCandidateId) || {}, rm = by.get(pair.remoteCandidateId) || {};
        const lt = l.candidateType || '', rt = rm.candidateType || '';
        const kind = lt === 'relay' || rt === 'relay' ? 'relay' : lt === 'host' && rt === 'host' ? 'lan' : 'direct';
        this.link = { kind, proto: l.protocol || 'udp', local: lt, remote: rt };
      } catch {}
    }
    tick() { // once a second
      this.rateOut = this.bytesOut - this._bo; this._bo = this.bytesOut;
      this.rateIn = this.bytesIn - this._bi; this._bi = this.bytesIn;
      this.lossWin.push([this.lost - this._l, this.got - this._g]); this._l = this.lost; this._g = this.got;
      if (this.lossWin.length > 5) this.lossWin.shift();
      if (this.state !== 'open') return;
      if (now() - this.lastIn > SILENCE) { this.end('closed', 'silent'); return; } // the other browser is gone
      this.send({ _p: now() }, false);
    }
  }

  // A seat in a room: as host (opts.role = 'host') or guest. Events: ready, code, status, peer-open,
  // peer-close, peer-fail, message (peer, obj, reliable), error (code).
  class Session {
    constructor({ role, code, name, maxGuests = 3, forceRelay = false }) {
      this.role = role; this.code = code || newCode(); this.name = name;
      this.ice = ICE_SERVERS; this.relay = { servers: [], why: 'not asked' }; this.forceRelay = forceRelay;
      this.maxGuests = maxGuests;
      this.peers = new Map(); this.myId = null; this.hostId = null;
      this.sim = { delay: 0, loss: 0 };      // pretend the network is worse (ms round trip, 0-1)
      this.handlers = {}; this.closed = false; this.tries = 0;
      this.n = 0;
      this.stopTick = ticker(() => this.tick(), 1);
    }
    on(ev, fn) { (this.handlers[ev] = this.handlers[ev] || []).push(fn); return this; }
    emit(ev, ...a) { for (const fn of this.handlers[ev] || []) fn(...a); }
    // asks for the relay first (at most RELAY_WAIT), then joins the room
    start() {
      relayServers().then(r => { this.relay = r; this.ice = ICE_SERVERS.concat(r.servers); if (!this.closed) this.connect(); });
      return this;
    }
    connect() {
      const u = new URL(ROOM_PATH + this.code, location.href);
      u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
      u.searchParams.set('role', this.role);
      u.searchParams.set('name', this.name);
      this.emit('status', 'room');
      const ws = this.ws = new WebSocket(u);
      ws.onopen = () => { this.tries = 0; this.keep = setInterval(() => ws.readyState === 1 && ws.send('ping'), 25000); };
      ws.onmessage = e => {
        if (e.data === 'pong') return;
        let m;
        try { m = JSON.parse(e.data); } catch { return; }
        this.room(m);
      };
      ws.onclose = e => {
        clearInterval(this.keep);
        if (this.ws !== ws) return;
        this.ws = null;
        if (this.closed || this.quiet) return;
        if (e.reason === 'taken' || e.reason === 'nohost' || e.reason === 'busy') { this.room({ t: 'error', code: e.reason }); return; }
        if (this.role === 'host' && this.tries++ < 5) setTimeout(() => !this.closed && this.connect(), 1000 * this.tries); // reconnect; links already open are unaffected
        else if (this.role === 'guest') this.emit('error', 'room-lost');
      };
    }
    room(m) {
      if (m.t === 'welcome') {
        this.myId = m.id; this.hostId = m.host;
        if (this.role === 'guest') { this.emit('status', 'link'); this.addPeer(m.host, 'Host'); }
        this.emit('ready');
      } else if (m.t === 'join' && this.role === 'host') {
        const busy = [...this.peers.values()].filter(p => p.state === 'open' || p.state === 'connecting').length;
        if (busy >= this.maxGuests) { this.signal(m.id, { full: true }); return; }
        this.addPeer(m.id, m.name).offer();
      } else if (m.t === 'left' && this.role === 'host') {
        const p = this.peers.get(m.id);
        if (p && p.state === 'connecting') p.end('failed', 'left');
      } else if (m.t === 'signal') {
        if (m.data && m.data.full) { this.fail('full'); return; }
        const p = this.peers.get(m.from);
        if (p && m.data) p.onSignal(m.data);
      } else if (m.t === 'hostgone' && this.role === 'guest') {
        const p = this.peers.get(this.hostId);
        if (!p || p.state !== 'open') this.fail('hostgone');
      } else if (m.t === 'error') {
        if (m.code === 'taken' && this.role === 'host' && this.tries++ < 5) { // someone has this code: pick another
          this.dropWs(); this.code = newCode(); this.emit('code', this.code); this.connect();
        } else this.fail(m.code);
      }
    }
    fail(code) {
      if (this.failed) return;
      this.failed = code; this.dropWs();
      for (const p of this.peers.values()) if (p.state === 'connecting') p.end('failed', code);
      this.emit('error', code);
    }
    dropWs() { const ws = this.ws; this.ws = null; clearInterval(this.keep); if (ws) try { ws.close(1000); } catch {} }
    addPeer(id, name) {
      const p = new Peer(this, id, name);
      this.peers.set(id, p);
      if (this.role === 'guest') this.on('peer-open', q => { if (q === p) { this.quiet = true; this.dropWs(); } });
      return p;
    }
    signal(to, data) {
      if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify({ t: 'signal', to, data }));
    }
    send(peer, obj, reliable) { return peer.send(obj, reliable); }
    broadcast(obj, reliable, except) {
      for (const p of this.peers.values()) if (p !== except && p.state === 'open') p.send(obj, reliable);
    }
    openPeers() { return [...this.peers.values()].filter(p => p.state === 'open'); }
    tick() {
      this.n++;
      for (const p of this.peers.values()) {
        p.tick();
        if (p.state === 'open' && this.n % 5 === 0) p.refreshLink();
      }
    }
    leave() {
      this.closed = true; this.stopTick(); this.dropWs();
      for (const p of this.peers.values()) p.end('closed', 'left');
    }
  }

  // A steady clock that keeps going in a background tab. Browsers slow a hidden page's timers to once a second
  // or less, but not messages from a Web Worker, so the host's game keeps running for everyone.
  function ticker(fn, hz) {
    try {
      const src = 'let t=null;onmessage=e=>{clearInterval(t);if(e.data>0)t=setInterval(()=>postMessage(0),e.data)}';
      const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      w.onmessage = fn; w.postMessage(1000 / hz);
      return () => w.terminate();
    } catch {
      const t = setInterval(fn, 1000 / hz);
      return () => clearInterval(t);
    }
  }

  const linkName = k => ({ lan: 'Direct · same network', direct: 'Direct · over the internet', relay: 'Relay' })[k] || 'Direct';
  return { Session, newCode, CODE_RE, ticker, linkName, relayServers };
})();
