/* 앱 오류 모으기 (코스로드90-B · v363) — 화면의 `error`·`unhandledrejection` 을 한 줄로 받아 Vercel 로그에 남긴다.
   ★ **Firestore 에 쓰지 않는다** — `console.error('[APP_ERR] v= kind= role= tab= ua= msg= at=')` 한 줄뿐(클로드가 Vercel 로그로 본다).
     (횟수 세기는 다른 창구와 같은 `lib/rate-limit.js` 칸 `rl` 을 쓴다 — 서버 전용 · 규칙 글자 0)
   ★ **늘 204** — 받았는지·버렸는지 화면에 알리지 않는다(화면은 답을 보지 않는다 · sendBeacon).
   ★ 받는 칸은 허용 목록뿐: v(판) · kind(업종 넷) · role(여섯) · tab · ua · msg(300자) · at(파일:줄:칸).
     **업체 id·이름·«회원»·전화·주소·토큰·주소창은 받지 않는다** — 오류 글의 전화번호 꼴 숫자·전자우편은 서버가 한 번 더 가린다.
   ★ 버림: 허용 출처 밖 · 본문 2KB 넘음 · 확장 프로그램 오류 · IP 1분 10 / 1시간 60 · 하루 전체 1,000.
   ★ env 새로 0 · 규칙 0줄. */
import { rlGuard } from '../lib/rate-limit.js';

const ALLOWED = ['https://cosroad.com', 'https://www.cosroad.com', 'https://cosroad.vercel.app'];
export const MAX_BODY = 2048;
const KINDS = ['academy', 'public', 'logistics', 'delivery'];
const ROLES = ['admin', 'driver', 'helper', 'kiosk', 'demo', 'master'];
const EXT_RE = /chrome-extension:\/\/|moz-extension:\/\/|safari-web-extension:\/\/|safari-extension:\/\/|(^|[\/\s(])(inpage|contentscript|injected)\.js/i;

export function scrub(s) {
  return String(s == null ? '' : s)
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[메일]')
    .replace(/(?:\+?82[-\s]?)?0?1[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/g, '[번호]')
    .replace(/\d{2,4}[-\s.]\d{3,4}[-\s.]\d{4}/g, '[번호]')
    .replace(/\d{9,}/g, '[번호]')
    .replace(/[\r\n\t]+/g, ' ')
    .slice(0, 300);
}

/* 받은 몸통 → 허용 칸만 · 버릴 것이면 null */
export function clean(raw) {
  let b;
  try { b = (typeof raw === 'string') ? JSON.parse(raw) : raw; } catch (e) { return null; }
  if (!b || typeof b !== 'object' || Array.isArray(b)) return null;
  const msg = scrub(b.msg);
  const atRaw = String(b.at == null ? '' : b.at);
  if (!msg) return null;
  if (EXT_RE.test(atRaw) || EXT_RE.test(msg)) return null;
  const at = /^[\w.\-]{0,60}:\d{1,7}:\d{1,7}$/.test(atRaw) ? atRaw : '?';
  if (at.indexOf(':') === 0 && /^Script error\.?$/i.test(msg.trim())) return null;
  return {
    v: /^\d{1,5}$/.test(String(b.v)) ? String(b.v) : '?',
    kind: KINDS.indexOf(b.kind) >= 0 ? b.kind : '?',
    role: ROLES.indexOf(b.role) >= 0 ? b.role : '?',
    tab: /^[\w\-]{0,30}$/.test(String(b.tab == null ? '' : b.tab)) ? String(b.tab == null ? '' : b.tab) : '?',
    ua: /^(mobile|pc) [a-z]{2,10}$/.test(String(b.ua)) ? String(b.ua) : '?',
    msg: msg,
    at: at
  };
}

export function logLine(f) {
  return '[APP_ERR] v=' + f.v + ' kind=' + f.kind + ' role=' + f.role + ' tab=' + f.tab + ' ua=' + f.ua.replace(' ', '/') + ' msg=' + JSON.stringify(f.msg) + ' at=' + f.at;
}

function rawBody(req) {
  const b = req.body;
  if (b == null) return '';
  if (typeof b === 'string') return b;
  if (Buffer.isBuffer(b)) return b.toString('utf8');
  try { return JSON.stringify(b); } catch (e) { return ''; }
}

export default async function handler(req, res) {
  const origin = req.headers.origin || '';
  res.setHeader('Access-Control-Allow-Origin', ALLOWED.includes(origin) ? origin : ALLOWED[0]);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  const done = () => res.status(204).end();
  try {
    if (req.method !== 'POST') return done();
    if (!ALLOWED.includes(origin)) return done();
    const raw = rawBody(req);
    if (!raw || Buffer.byteLength(raw, 'utf8') > MAX_BODY) return done();
    const f = clean(raw);
    if (!f) return done();
    const rl = await rlGuard(req, 'client-log');
    if (rl) return done();
    console.error(logLine(f));
  } catch (e) { /* 늘 204 */ }
  return done();
}
