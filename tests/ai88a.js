/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '..').replace(/\\/g, '/');
/* 코스로드88-A(v356) — 코스 AI 실패를 조용히 삼키지 않기 (api/helper-chat.js)
   ① 여덟 경우 + 키 없음 — 성공 · 크레딧 0 · 401 · 429 · 529 · JSON 아님 · 빈 답 · 시간 초과 · nokey
      → 응답 reason(= kind) · **사용자 글(message) 그대로** · 기록 한 줄 꼴(`[AI_OK]`·`[AI_FAIL] kind=`)
   ② 기록에 키·질문·답 글 0 · Anthropic 오류 글은 200자까지
   ③ sysHealth/ai — credit·auth·nokey 실패만 · 성공은 lastOkAt · **한 시간 한 번** · 쓰기 실패는 답을 안 막음
   ④ 앱 — 마스터 화면 줄(마지막 실패 > 마지막 성공일 때만) · 업체 관리자 화면 0 · fallback 글 그대로
   ★ 가짜 Anthropic(가짜 fetch) — 진짜 호출 0 · 키는 가짜 글자 */
const fs = require('fs');
let pass = 0, fail = 0;
const ck = (label, got, want) => {
  const ok = String(got) === String(want);
  if (ok) pass++; else fail++;
  console.log('  ' + (ok ? '✔' : '✘') + ' ' + String(label).padEnd(58) + String(got).slice(0, 60) + (ok ? '' : '   (기대 ' + want + ')'));
};
const NL = String.fromCharCode(10);
const LF = (x) => String(x).split(String.fromCharCode(13) + NL).join(NL);
const SRC = LF(fs.readFileSync(COS_ROOT + '/api/helper-chat.js', 'utf8'));
const APP = LF(fs.readFileSync(COS_ROOT + '/index.html', 'utf8'));
const RULES = LF(fs.readFileSync(COS_ROOT + '/firestore.rules', 'utf8'));

/* ★ 89-B: 서버 지식 사본(lib/helper-kb.js · ESM) — 글로 떠서 KB 로 넘긴다 */
const KB = (() => { const p = COS_ROOT + '/lib/helper-kb.js'; if (!fs.existsSync(p)) return {}; return new Function(LF(fs.readFileSync(p, 'utf8')).replace('export const KB =', 'return'))(); })();
const KEY = 'sk-ant-FAKE-KEY-0000';
const QUESTION = '우리 학원 비밀 질문 내용';
const ANSWER = '이것은 코스의 답 글입니다';

/* 가짜 Firestore(sysHealth 한 문서) */
function fakeDb(st) {
  return {
    collection: (c) => ({ doc: (id) => ({ _p: c + '/' + id }) }),
    runTransaction: async (fn) => {
      if (st.throwTx) throw new Error('tx fail');
      const tx = {
        get: async (r) => { st.reads++; const has = Object.prototype.hasOwnProperty.call(st.docs, r._p); return { exists: has, data: () => (has ? JSON.parse(JSON.stringify(st.docs[r._p])) : undefined) }; },
        set: (r, d, o) => { st.writes++; st.docs[r._p] = (o && o.merge) ? Object.assign({}, st.docs[r._p] || {}, d) : d; }
      };
      return fn(tx);
    }
  };
}
function mkHandler(env, fetchImpl, st, clock) {
  const body = SRC
    .replace(/import \{ rlGuard, rlDb(, dayCapped)? \} from '\.\.\/lib\/rate-limit\.js';/, '')   /* ★ 89-A: dayCapped(홈 몫)도 받는다 */
    .replace("import { KB } from '../lib/helper-kb.js';", '')   /* ★ 89-B: 지식 사본은 KB 로 넘긴다 */
    .replace(/^export function /mg, 'function ').replace(/^export async function /mg, 'async function ')
    .replace('export default async function handler', 'return async function handler');
  const logs = [];
  const D = class extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } };
  const con = { log: (...a) => logs.push(a.join(' ')), error: (...a) => logs.push(a.join(' ')) };
  const AS = { timeout: (ms) => ({ __ms: ms }) };
  const fn = new Function('rlGuard', 'rlDb', 'dayCapped', 'KB', 'fetch', 'process', 'console', 'Date', 'AbortSignal', body);
  const h = fn(async () => null, async () => (st.noDb ? null : fakeDb(st)), async () => null, KB, fetchImpl, { env }, con, D, AS);
  h.logs = logs;
  return h;
}
const req = () => ({ method: 'POST', headers: { origin: 'https://cosroad.com' }, body: { q: QUESTION, knowledge: '지식 문서', role: 'admin', app: 'COSROAD', name: '코스' } });
const resOf = () => { const r = { code: 0, body: null }; r.setHeader = () => {}; r.status = (c) => { r.code = c; return r; }; r.json = (b) => { r.body = b; return r; }; r.end = () => r; return r; };
const reply = (status, obj) => async () => ({ status: status, ok: status >= 200 && status < 300, text: async () => (typeof obj === 'string' ? obj : JSON.stringify(obj)) });
const errBody = (type, message) => ({ type: 'error', error: { type: type, message: message }, request_id: 'req_x' });

const CASES = [
  ['성공', reply(200, { type: 'message', content: [{ type: 'text', text: ANSWER }], usage: { input_tokens: 24000, output_tokens: 120 } }), true, '', ''],
  ['크레딧 0(400 credit balance)', reply(400, errBody('invalid_request_error', 'Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.')), false, 'credit', 'AI 응답을 받지 못했어요'],
  ['401 키', reply(401, errBody('authentication_error', 'invalid x-api-key')), false, 'auth', 'AI 응답을 받지 못했어요'],
  ['429 빈도', reply(429, errBody('rate_limit_error', 'Number of request tokens has exceeded your per-minute rate limit')), false, 'rate', 'AI 응답을 받지 못했어요'],
  ['529 과부하', reply(529, errBody('overloaded_error', 'Overloaded')), false, 'overload', 'AI 응답을 받지 못했어요'],
  ['JSON 아님', reply(502, '<html>Bad Gateway</html>'), false, 'parse', 'AI 응답 형식 오류'],
  ['빈 답', reply(200, { type: 'message', content: [], stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 0 } }), false, 'empty', 'AI 응답이 비어 있어요'],
  ['시간 초과', async () => { const e = new Error('timeout'); e.name = 'TimeoutError'; throw e; }, false, 'timeout', 'AI 응답을 받지 못했어요']
];

(async () => {
  console.log('════ ① 여덟 경우 — reason · 사용자 글 그대로 · 기록 꼴');
  const allLogs = [];
  for (const [label, f, ok, kind, msg] of CASES) {
    const st = { docs: {}, reads: 0, writes: 0 };
    const h = mkHandler({ ANTHROPIC_API_KEY: KEY, FIREBASE_SERVICE_ACCOUNT: 'x' }, f, st, { t: Date.UTC(2026, 11, 6, 12) });
    const r = resOf(); await h(req(), r);
    allLogs.push(h.logs.join(NL));
    if (ok) {
      ck('★ ' + label + ' → ok · 답 · reason 없음', r.body.ok + '|' + (r.body.answer === ANSWER) + '|' + (r.body.reason === undefined), 'true|true|true');
      ck('  기록 `[AI_OK] ms= in=24000tok out=120tok`', h.logs.filter((x) => /^\[AI_OK\] ms=\d+ in=24000tok out=120tok( cache_read=\d+tok cache_write=\d+tok src=(app|home))?$/.test(x)).length, 1);   /* ★ 89-A 가 뒤에 캐시 숫자·src 를 더했다 */
    } else {
      ck('★ ' + label + ' → reason ' + kind + ' · 글 그대로', r.code + '|' + r.body.ok + '|' + r.body.reason + '|' + r.body.message, '200|false|' + kind + '|' + msg);
      ck('  기록 `[AI_FAIL] kind=' + kind + '`', h.logs.filter((x) => x.indexOf('[AI_FAIL] kind=' + kind + ' status=') === 0).length, 1);
    }
  }
  {
    const st = { docs: {}, reads: 0, writes: 0 };
    const calls = [];
    const h = mkHandler({ FIREBASE_SERVICE_ACCOUNT: 'x' }, async () => { calls.push(1); }, st, { t: Date.UTC(2026, 11, 6, 12) });
    const r = resOf(); await h(req(), r);
    allLogs.push(h.logs.join(NL));
    ck('★ 키 없음 → reason nokey · 글 「AI 준비 중」 그대로 · 호출 0', r.body.reason + '|' + r.body.message + '|' + calls.length, 'nokey|AI 준비 중|0');
    ck('  기록 `[AI_FAIL] kind=nokey status=-`', h.logs.join('|').replace(/ src=(app|home)$/, ''), '[AI_FAIL] kind=nokey status=-');   /* ★ 89-A: 뒤에 src= */
  }

  console.log(NL + '════ ② 기록에 키·질문·답 0 · 오류 글 200자');
  const L = allLogs.join(NL);
  ck('★ 키·질문·답 글이 기록에 0', [KEY, QUESTION, ANSWER, '지식 문서'].filter((v) => L.indexOf(v) >= 0).length, 0);
  ck('  크레딧 오류 글은 남는다(까닭을 알게)', /\[AI_FAIL\] kind=credit status=400( src=(app|home))? msg=invalid_request_error: Your credit balance is too low/.test(L), true);
  {
    const long = 'x'.repeat(500);
    const h = mkHandler({ ANTHROPIC_API_KEY: KEY }, reply(400, errBody('invalid_request_error', long)), { docs: {}, reads: 0, writes: 0, noDb: true }, { t: 0 });
    await h(req(), resOf());
    const m = (/msg=(.*)$/.exec(h.logs[0]) || [])[1] || '';
    ck('  오류 글 200자에서 자름', m.length, 200);
  }
  ck('  응답 꼴 — 시간 초과 걸림(12초 AbortSignal · 89-B2 · vercel 15초 안)', /signal: AbortSignal\.timeout\(AI_TIMEOUT_MS\)/.test(SRC) && /const AI_TIMEOUT_MS = 12000;/.test(SRC), true);

  console.log(NL + '════ ③ sysHealth/ai — 한 시간 한 번');
  {
    const st = { docs: {}, reads: 0, writes: 0 };
    const clock = { t: Date.UTC(2026, 11, 6, 10, 50) };
    const credit = CASES[1][1];
    const h = mkHandler({ ANTHROPIC_API_KEY: KEY, FIREBASE_SERVICE_ACCOUNT: 'x' }, credit, st, clock);
    await h(req(), resOf());
    const d1 = JSON.parse(JSON.stringify(st.docs['sysHealth/ai'] || {}));
    ck('★ 크레딧 실패 → lastFailAt·kind·count24h', [d1.lastFailAt === clock.t, d1.kind, d1.count24h].join(','), 'true,credit,1');
    clock.t += 10 * 60 * 1000; await h(req(), resOf());
    clock.t += 10 * 60 * 1000; await h(req(), resOf());
    ck('★ 한 시간 안 두 번 더 → 쓰기 0(읽기도 0 — 인스턴스 기억)', st.writes + '/' + st.reads, '1/1');
    clock.t += 45 * 60 * 1000; await h(req(), resOf());
    ck('  한 시간 지나면 한 번 더 · 그사이 실패 수 합침(count24h 3+1)', st.writes + '/' + st.docs['sysHealth/ai'].count24h, '2/4');
    const st2 = { docs: {}, reads: 0, writes: 0 };
    const h2 = mkHandler({ ANTHROPIC_API_KEY: KEY, FIREBASE_SERVICE_ACCOUNT: 'x' }, CASES[3][1], st2, { t: 0 });
    await h2(req(), resOf());
    ck('★ 429·529·JSON 아님 등(일시 실패)은 sysHealth 안 씀', st2.writes, 0);
    const st3 = { docs: { 'sysHealth/ai': { lastFailAt: 5, kind: 'credit' } }, reads: 0, writes: 0 };
    const clk3 = { t: Date.UTC(2026, 11, 6, 13) };
    const h3 = mkHandler({ ANTHROPIC_API_KEY: KEY, FIREBASE_SERVICE_ACCOUNT: 'x' }, CASES[0][1], st3, clk3);
    await h3(req(), resOf()); clk3.t += 60000; await h3(req(), resOf());
    ck('★ 성공 → lastOkAt(한 시간 한 번) · 실패 칸은 그대로', st3.writes + '/' + (st3.docs['sysHealth/ai'].lastOkAt === Date.UTC(2026, 11, 6, 13)) + '/' + st3.docs['sysHealth/ai'].kind, '1/true/credit');
    const st4 = { docs: {}, reads: 0, writes: 0, throwTx: true };
    const h4 = mkHandler({ ANTHROPIC_API_KEY: KEY, FIREBASE_SERVICE_ACCOUNT: 'x' }, CASES[0][1], st4, { t: 0 });
    const r4 = resOf(); await h4(req(), r4);
    ck('  쓰기가 깨져도 답은 나간다', r4.body.ok + '|' + (r4.body.answer === ANSWER), 'true|true');
    const st5 = { docs: {}, reads: 0, writes: 0 };
    const h5 = mkHandler({ FIREBASE_SERVICE_ACCOUNT: 'x' }, async () => {}, st5, { t: 1e12 });
    await h5(req(), resOf());
    ck('  키 없음도 운영 상태에 적는다(kind nokey)', st5.docs['sysHealth/ai'] && st5.docs['sysHealth/ai'].kind, 'nokey');
  }

  console.log(NL + '════ ④ 규칙 · 앱');
  ck('★ 규칙 sysHealth — 마스터만 읽기 · 쓰기 0', /match \/sysHealth\/\{id\} \{\n      allow read: if isAdmin\(\);\n      allow write: if false;/.test(RULES), true);
  /* 앱 줄 — aiHealthHtml 를 돌려 본다 */
  const fnSrc = APP.slice(APP.indexOf('var AI_KIND_WORD'), APP.indexOf("function drawMasterPanel(){"));
  const run = new Function('escapeMasterHtml', 'fmtNum', 'var _aiHealth = null;' + fnSrc + '; return function(h){ _aiHealth = h; return aiHealthHtml(); };')((x) => String(x), (n) => String(n));
  ck('★ 마지막 실패 > 마지막 성공 → 빨간 줄', /⚠ 코스 AI 답변이 멈췄어요 — Anthropic 크레딧\(잔액\) 확인/.test(run({ lastFailAt: 2e12, lastOkAt: 1e12, kind: 'credit', count24h: 3 })), true);
  ck('  성공이 더 뒤면(고쳤다) 줄 0', run({ lastFailAt: 1e12, lastOkAt: 2e12, kind: 'credit' }), '');
  ck('  문서 없음 → 줄 0', run(null), '');
  ck('★ 줄은 마스터 화면(drawMasterPanel 맨 위)에만 · 업체 관리자 화면 0', (APP.match(/\+= aiHealthHtml\(\)/g) || []).length + '|' + /h \+= aiHealthHtml\(\);/.test(APP.slice(APP.indexOf('function drawMasterPanel(){'), APP.indexOf('function drawMasterPanel(){') + 200)), '1|true');
  ck('  앱 fallback 글 그대로(앱은 ok:false 면 종전 길)', /helper-chat/.test(APP) && !/reason/.test(APP.slice(APP.indexOf("fetch('https://cosroad.vercel.app/api/helper-chat'"), APP.indexOf("fetch('https://cosroad.vercel.app/api/helper-chat'") + 900)), true);
  ck('  문자 알림 0(기본 끔 · 서버에 발송 길 없음)', /postSms\(|aligoFetch\(|apis\.aligo\.in/.test(SRC), false);
  ck('★ CLAUDE.md 작업 규칙 10 — 외부 유료 API 실제 1건은 사장님 · 배포 점검 [AI_OK]', /^10\. \*\*외부 유료 API\(Anthropic·티맵·알리고·기상청\) 의존/m.test(LF(fs.readFileSync(COS_ROOT + '/CLAUDE.md', 'utf8'))) && /`\[AI_OK\]`\*\* 확인/.test(LF(fs.readFileSync(COS_ROOT + '/CLAUDE.md', 'utf8'))), true);

  console.log(NL + (fail ? '✘ 실패 ' + fail + '건 / 통과 ' + pass : '✔ ' + pass + '/' + pass + ' 전부 통과'));
  console.log('※ 가짜 Anthropic — 진짜 호출 0 · 키는 가짜 글자');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
