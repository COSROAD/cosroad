#!/usr/bin/env node
// COSROAD — 알리고 중계 문지기 (v319 · 코스로드74-B · 87-A 손님 둘)
//
// 왜 — 알리고가 **고정 IP만** 받는다. Vercel 함수는 나가는 IP 가 바뀌므로, 알리고 호출만
//   이 서버(공인 IP 하나)를 거쳐 나가게 한다. 알리고가 보는 IP 는 **늘 같다**.
//
// ★★ **열린 프록시가 아니다** — 보낼 곳을 요청에서 받지 않는다. 경로마다 주소가 **코드에 박혀** 있고
//   (`UPSTREAM`), `?url=` 같은 칸이 없다. 물음표가 붙은 주소는 아예 **404** 로 끊는다.
//
// ★★ **넘기는 바이트는 받은 그대로다** — 다시 만들지 않는다. 알리고 키·전화번호·문자 내용이 이 서버의
//   **기록에도 변수에도 글자로 남지 않는다**(키는 부르는 쪽 Vercel 에만 있다 · 74-A 5절).
//   ★★ 87-A 에 바뀐 한 곳(74-B 「몸통을 읽지 않는다」 원칙의 변경) — 손님을 알리고 계정에 묶으려고
//     몸통에서 **세 칸만** 메모리에서 읽는다: 아이디(문자 `user_id` · 알림톡 `userid`) · 발신번호 `sender`
//     · 알림톡 `tpl_code`. 그 값은 **허용 목록과 맞대는 데만** 쓰고 **기록·바깥 변수에 남기지 않는다**
//     (함수 안 지역 값 · 맞대고 버린다). 키·받는 번호·글(`key`·`apikey`·`receiver`·`msg`·`message_1` …)은 **안 읽는다**.
//
// ★★ **손님 둘**(87-A · 로드잡 문자 복구): `cosroad`(`RELAY_TOKEN` — 종전 그대로) · `roadjob`(`RELAY_TOKEN_ROADJOB`).
//   토큰이 누구 것인지로 손님을 정하고, **횟수 제한·허용 목록이 손님마다 따로**다(한쪽이 넘쳐도 다른 쪽 영향 0).
//
// ★★ **다시 보내지 않는다(재시도 0)** — 문자는 두 번 보내면 **두 번 간다**(되돌릴 수 없다).
//   20초가 넘으면 504 로 알리고 끝낸다. 다시 보낼지는 **사람이** 화면에서 정한다.
//
// 바깥 의존 0 (Node 20 내장만) · `127.0.0.1` 만 듣는다(바깥은 Caddy 가 받는다).
// 기록에 남기는 것: 시각 · 경로 · 내 상태 · 알리고 상태 · 걸린 ms · 몸통 바이트 수 · 손님 이름. **그것만.**

'use strict';
const http = require('node:http');
const crypto = require('node:crypto');

/* ── 정해진 값 ─────────────────────────────────────────────────────────── */
const PORT = Number(process.env.RELAY_PORT || 8080);
const HOST = '127.0.0.1';                    /* 바깥에서 직접 못 닿는다 */
const MAX_BODY = 64 * 1024;                  /* 64KB — 실제 최대치는 문자 ~8KB·알림톡 ~10KB */
const UPSTREAM_TIMEOUT_MS = 20000;           /* 20초 — 앱 쪽 `aligoFetch` 와 같은 값 */
const RATE = [                               /* [창 ms, 허용 횟수] — 코스로드 손님 · 토큰이 샜을 때를 위한 둑 */
  [60 * 1000, 600],
  [3600 * 1000, 6000]
];
const RATE_ROADJOB = [                       /* 87-A: 로드잡 손님 — 따로 센다 */
  [60 * 1000, 120],
  [3600 * 1000, 1200]
];
/* 보낼 곳 — **여기에 박혀 있다.** 요청이 정하지 못한다. */
const UPSTREAM = {
  '/a/sms':      'https://apis.aligo.in/send/',
  '/a/alimtalk': 'https://kakaoapi.aligo.in/akv10/alimtalk/send/'
};
/* 경로마다 아이디 칸 이름 — 알리고 공식: 문자 `user_id` · 알림톡 `userid` */
const ID_FIELD = { '/a/sms': 'user_id', '/a/alimtalk': 'userid' };

/* ── 허용 목록 — 쉼표로 적는다 · 비면 「검사 안 함」 · 발신번호는 숫자만 견준다 ── */
function listEnv(name, digits) {
  return String(process.env[name] || '').split(',')
    .map((x) => (digits ? x.replace(/\D/g, '') : x.trim()))
    .filter((x) => x.length > 0);
}

/* ── 손님 — 토큰이 비거나 짧으면 **그 손님만** 닫는다 · 아무도 안 열리면 **시작하지 않는다** ──
   왜 — 토큰 없이 뜨면 **누구나** 우리 알리고 계정으로 넘길 수 있는 창구가 열린다.
   값은 `/etc/cosroad-relay/env`(권한 600)에만 둔다. 기록에 적지 않는다. */
const TENANT_DEFS = [
  { name: 'cosroad', tokenEnv: 'RELAY_TOKEN',         sfx: 'COSROAD', rate: RATE,         needAllow: false },
  { name: 'roadjob', tokenEnv: 'RELAY_TOKEN_ROADJOB', sfx: 'ROADJOB', rate: RATE_ROADJOB, needAllow: true }
];
const TENANTS = [];
TENANT_DEFS.forEach((d) => {
  const TOKEN = String(process.env[d.tokenEnv] || '');
  if (TOKEN.length < 16) {
    if (d.name === 'cosroad') console.error('[relay] RELAY_TOKEN 이 없거나 너무 짧습니다(16자 이상) — cosroad 손님은 닫습니다.');
    else if (TOKEN.length) console.error('[relay] ' + d.tokenEnv + ' 이 너무 짧습니다(16자 이상) — ' + d.name + ' 손님은 닫습니다.');
    return;
  }
  const t = {
    name: d.name, rate: d.rate, hits: [],
    tok: Buffer.from(TOKEN, 'utf8'),
    users:   listEnv('RELAY_ALLOW_USERID_' + d.sfx, false),
    senders: listEnv('RELAY_ALLOW_SENDER_' + d.sfx, true),
    tpls:    listEnv('RELAY_ALLOW_TPL_' + d.sfx, false)
  };
  /* ★ 새 손님은 아이디·발신번호 목록이 **둘 다 비면** 닫는다 — 묶을 계정이 없는 손님은 열지 않는다 */
  if (d.needAllow && !t.users.length && !t.senders.length) {
    console.error('[relay] ' + d.name + ' 손님은 허용 아이디·발신번호 목록이 비어 닫습니다(RELAY_ALLOW_USERID_' + d.sfx + ' 또는 RELAY_ALLOW_SENDER_' + d.sfx + ').');
    return;
  }
  TENANTS.push(t);
});
/* 같은 토큰을 두 손님에 넣으면 누구인지 못 가린다 — 뒤 손님을 닫는다 */
for (let i = TENANTS.length - 1; i > 0; i--) {
  if (TENANTS.slice(0, i).some((a) => a.tok.length === TENANTS[i].tok.length && crypto.timingSafeEqual(a.tok, TENANTS[i].tok))) {
    console.error('[relay] ' + TENANTS[i].name + ' 손님 토큰이 다른 손님과 같아 닫습니다.');
    TENANTS.splice(i, 1);
  }
}
if (!TENANTS.length) {
  console.error('[relay] 열 수 있는 손님이 없습니다(RELAY_TOKEN 16자 이상). 시작하지 않습니다.');
  process.exit(1);
}

/* ── 기록 — 본문·번호·키·토큰은 **절대** 적지 않는다 · 끝 칸 = 손님 이름 ──── */
function log(path, status, up, ms, bytes, who) {
  console.log([
    new Date().toISOString(),
    String(path || '-').padEnd(12),
    String(status).padStart(3),
    'aligo=' + String(up == null ? '-' : up),
    String(ms) + 'ms',
    String(bytes) + 'B',
    String(who || '-')
  ].join('  '));
}
function send(res, status, obj) {
  const b = Buffer.from(JSON.stringify(obj), 'utf8');
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8',
                          'Content-Length': b.length });
  res.end(b);
}

/* ── 토큰 맞추기 — 손님마다 **길이를 먼저** 보고 `timingSafeEqual` ───────────
   길이가 다른 버퍼를 `timingSafeEqual` 에 넣으면 **던진다**. 그래서 길이부터 본다.
   (길이가 새는 것은 상관없다 — 토큰 길이는 비밀이 아니다.) 맞는 손님을 돌려준다(없으면 null). */
function tenantOf(raw) {
  const got = Buffer.from(String(raw == null ? '' : raw), 'utf8');
  let hit = null;
  TENANTS.forEach((t) => {
    if (got.length !== t.tok.length) return;
    try { if (crypto.timingSafeEqual(got, t.tok)) hit = t; } catch (e) {}
  });
  return hit;
}

/* ── 횟수 제한 — 손님마다 시각을 쌓고 합으로 센다(한 프로세스라 메모리로 충분) ── */
function rateOver(t, now) {
  const hits = t.hits, RATES = t.rate;
  const keep = Math.max.apply(null, RATES.map((r) => r[0]));
  while (hits.length && now - hits[0] > keep) hits.shift();
  for (let i = 0; i < RATES.length; i++) {
    const [win, max] = RATES[i];
    let n = 0;
    for (let j = hits.length - 1; j >= 0; j--) { if (now - hits[j] > win) break; n++; }
    if (n >= max) return true;
  }
  return false;
}

/* ── 계정 묶기 — 몸통에서 **세 칸만** 읽어 그 손님 허용 목록과 맞댄다(87-A)
   · 그 칸이 **두 번** 나오면 거절(알리고가 어느 쪽을 쓸지 모르게 두지 않는다)
   · 목록이 비면 그 칸은 검사하지 않는다 · 값은 이 함수 밖으로 나가지 않는다(참·거짓만) */
function allowOk(t, path, buf) {
  if (!t.users.length && !t.senders.length && !t.tpls.length) return true;
  let q;
  try { q = new URLSearchParams(buf.toString('utf8')); } catch (e) { return false; }
  const one = (k) => { const a = q.getAll(k); return a.length === 1 ? a[0] : (a.length ? null : ''); };
  const uid = one(ID_FIELD[path]), snd = one('sender');
  if (uid === null || snd === null) return false;
  if (t.users.length && t.users.indexOf(uid) < 0) return false;
  if (t.senders.length && t.senders.indexOf(String(snd).replace(/\D/g, '')) < 0) return false;
  if (path === '/a/alimtalk' && t.tpls.length) {
    const tpl = one('tpl_code');
    if (tpl === null || t.tpls.indexOf(tpl) < 0) return false;
  }
  return true;
}

/* ── 몸통 받기 — 상한을 **읽는 중에** 본다(다 받고 재지 않는다)
   ★★ 넘쳤을 때 **소켓을 바로 끊지 않는다** — 끊으면 보낸 쪽이 **413 을 못 읽고**
     「연결이 끊겼다」로만 본다(묶음이 상태 0 으로 잡았다). 읽기만 멈추고
     413 을 **먼저 보낸 뒤** 끝에서 닫는다. */
function readBody(req) {
  return new Promise((resolve) => {
    const parts = [];
    let n = 0, done = false;
    const fin = (v) => { if (!done) { done = true; resolve(v); } };
    req.on('data', (c) => {
      if (done) return;
      n += c.length;
      if (n > MAX_BODY) { req.pause(); return fin({ tooBig: true }); }
      parts.push(c);
    });
    req.on('end', () => fin({ buf: Buffer.concat(parts) }));
    req.on('error', () => fin({ err: true }));
    req.on('aborted', () => fin({ err: true }));
  });
}

const server = http.createServer(async (req, res) => {
  const t0 = Date.now();
  const url = String(req.url || '');
  const path = url.split('?')[0];

  /* ★ 물음표가 붙은 주소는 받지 않는다 — `?url=` 류를 아예 끊는다 */
  if (url.indexOf('?') >= 0) { log(path, 404, null, Date.now() - t0, 0); return send(res, 404, { ok: false }); }

  /* 살아있음 확인 — 토큰 없이 볼 수 있다(알리고를 부르지 않는다 · 아무것도 안 한다) */
  if (path === '/healthz') {
    if (req.method !== 'GET') { log(path, 405, null, Date.now() - t0, 0); return send(res, 405, { ok: false }); }
    return send(res, 200, { ok: true });
  }

  /* 아는 경로 셋뿐 */
  const upstream = UPSTREAM[path];
  if (!upstream) { log(path, 404, null, Date.now() - t0, 0); return send(res, 404, { ok: false }); }
  if (req.method !== 'POST') { log(path, 405, null, Date.now() - t0, 0); return send(res, 405, { ok: false }); }

  /* 비밀 머리말 — 틀리면 **401**, 몸통은 `{ok:false}` 뿐(까닭을 알려 주지 않는다) */
  const t = tenantOf(req.headers['x-relay-token']);
  if (!t) {
    log(path, 401, null, Date.now() - t0, 0);
    return send(res, 401, { ok: false });
  }

  /* 모양 — 알리고는 form 만 받는다 */
  const ctype = String(req.headers['content-type'] || '');
  if (ctype.toLowerCase().indexOf('application/x-www-form-urlencoded') !== 0) {
    log(path, 415, null, Date.now() - t0, 0, t.name);
    return send(res, 415, { ok: false });
  }

  /* 횟수 — 손님마다 따로 */
  const now = Date.now();
  if (rateOver(t, now)) { log(path, 429, null, Date.now() - t0, 0, t.name); return send(res, 429, { ok: false }); }
  t.hits.push(now);

  /* 몸통 — **바이트 그대로** */
  const got = await readBody(req);
  if (!got.buf) {
    const code = got.tooBig ? 413 : 400;
    log(path, code, null, Date.now() - t0, 0, t.name);
    if (res.headersSent) return;
    /* 다 받지 않았으므로 이 연결은 **답을 보낸 뒤 닫는다**(그래야 상대가 413 을 읽는다) */
    res.setHeader('Connection', 'close');
    res.on('finish', () => { try { req.destroy(); } catch (e) {} });
    return send(res, code, { ok: false });
  }
  const body = got.buf;

  /* 계정 묶기 — 그 손님 아이디·발신번호·템플릿이 아니면 **403** (기록엔 손님·403 만) */
  if (!allowOk(t, path, body)) {
    log(path, 403, null, Date.now() - t0, body.length, t.name);
    return send(res, 403, { ok: false });
  }

  /* 알리고로 — **받은 Content-Type 그대로** · 다른 머리말은 **넘기지 않는다**
     (`Host`·`X-Relay-Token`·쿠키 따위가 알리고로 새지 않게) · **재시도 0** */
  let up = null, bytes = body.length;
  try {
    const r = await fetch(upstream, {
      method: 'POST',
      headers: { 'Content-Type': ctype },
      body: body,
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)
    });
    up = r.status;
    const buf = Buffer.from(await r.arrayBuffer());
    log(path, r.status, up, Date.now() - t0, bytes, t.name);
    res.writeHead(r.status, {
      'Content-Type': r.headers.get('content-type') || 'application/json; charset=utf-8',
      'Content-Length': buf.length
    });
    return res.end(buf);
  } catch (e) {
    const timedOut = (e && (e.name === 'TimeoutError' || e.name === 'AbortError'));
    const code = timedOut ? 504 : 502;
    log(path, code, null, Date.now() - t0, bytes, t.name);
    return send(res, code, { ok: false });
  }
});

server.listen(PORT, HOST, () => {
  console.log('[relay] ' + HOST + ':' + PORT + ' 듣는 중 · 경로 ' +
              Object.keys(UPSTREAM).concat(['/healthz']).join(' ') +
              ' · 손님 ' + TENANTS.map((t) => t.name).join(' '));
});

/* systemd 가 멈추라고 하면 깨끗이 닫는다(보내는 중인 것은 끝낸다) */
['SIGTERM', 'SIGINT'].forEach((s) => process.on(s, () => {
  console.log('[relay] ' + s + ' — 닫습니다');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 5000);
}));
