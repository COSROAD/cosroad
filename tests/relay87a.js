/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '..').replace(/\\/g, '/');
/* 코스로드87-A — 알리고 중계 손님 둘(cosroad · roadjob) · relay/ 만
   보는 것
     ① 손님 둘이 뜬다 · 코스로드 토큰은 **종전 그대로**(허용 목록 없음 → 검사 없음 · 몸통 바이트 그대로) — 회귀 0
     ② 로드잡 토큰: 자기 아이디·발신번호·템플릿 → 200(바이트 그대로) · 코스로드 아이디·발신번호·템플릿 → **403**(알리고 호출 0)
        · 그 칸이 두 번 → 403 · 칸 없음 → 403 · 발신번호 「-」 섞임은 숫자로 견줌 · 문자 `user_id`/알림톡 `userid` 를 경로로 가림
     ③ 다른 경로·물음표 → 404 · 토큰 없음/틀림 → 401 · 코스로드 데이터로 가는 길 0(경로 둘뿐)
     ④ 횟수 제한 손님별 — 로드잡 1분 120 넘으면 429 · **그때도 코스로드는 200**
     ⑤ 기록 — 손님 이름은 있고 토큰·아이디·발신번호·템플릿·몸통 값은 0
     ⑥ 뜨는 갈래 — 코스로드 토큰만 · 로드잡 목록 없음 · 로드잡만 · 둘 다 없음 · 같은 토큰 · 짧은 토큰
     ⑦ 소스 — 경로 박힘 · 재시도 0 · 20초 · 읽는 칸은 셋뿐
   ★ 가짜 알리고(127.0.0.1) — 진짜 발송 0 · 서버 접속 0 · 토큰은 시험용 가짜 글자 */
const fs = require('fs');
const cp = require('child_process');
const http = require('http');
const path = require('path');
const os = require('os');

let pass = 0, fail = 0;
const ck = (label, got, want) => {
  const ok = String(got) === String(want);
  if (ok) pass++; else fail++;
  console.log('  ' + (ok ? '✔' : '✘') + ' ' + String(label).padEnd(58) + String(got).slice(0, 48) + (ok ? '' : '   (기대 ' + want + ')'));
};
const LF = (x) => x.replace(/\r\n/g, '\n');
const SRC = LF(fs.readFileSync(COS_ROOT + '/relay/relay.js', 'utf8'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const TOK_C = 'cccccccccccccccccccccccccccccccc';   /* 시험용 가짜 */
const TOK_R = 'rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr';
const UID_C = 'cosroaduid7', UID_R = 'roadjobuid9';
const SND_C = '0212345678', SND_R = '0319998888';
const TPL_C = 'UO_4685', TPL_R = 'RJ_0001';

(async () => {
  /* 가짜 알리고 */
  const up = { hits: [] };
  const upSrv = http.createServer((req, res) => {
    const parts = [];
    req.on('data', (c) => parts.push(c));
    req.on('end', () => {
      up.hits.push({ url: req.url, body: Buffer.concat(parts).toString('utf8'), tok: req.headers['x-relay-token'] || '' });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{"result_code":1}');
    });
  });
  await new Promise((r) => upSrv.listen(0, '127.0.0.1', r));
  const upBase = 'http://127.0.0.1:' + upSrv.address().port;
  const TMP = path.join(os.tmpdir(), 'cos-relay87a-' + process.pid + '.js');
  fs.writeFileSync(TMP, SRC
    .replace("'/a/sms':      'https://apis.aligo.in/send/'", "'/a/sms':      '" + upBase + "/send/'")
    .replace("'/a/alimtalk': 'https://kakaoapi.aligo.in/akv10/alimtalk/send/'", "'/a/alimtalk': '" + upBase + "/akv10/'"));

  const start = async (env, port) => {
    const child = cp.spawn(process.execPath, [TMP], {
      env: Object.assign({}, process.env, { RELAY_PORT: String(port) }, env), stdio: ['ignore', 'pipe', 'pipe'] });
    const box = { child, out: '', code: null };
    child.stdout.on('data', (d) => { box.out += String(d); });
    child.stderr.on('data', (d) => { box.out += String(d); });
    child.on('exit', (c) => { box.code = c; });
    for (let i = 0; i < 80 && box.out.indexOf('듣는 중') < 0 && box.code == null; i++) await wait(50);
    return box;
  };
  const stop = async (b) => { try { b.child.kill('SIGTERM'); } catch (e) {} await wait(150); try { b.child.kill('SIGKILL'); } catch (e) {} };
  const hit = (port, opt) => new Promise((resolve) => {
    const req = http.request({ host: '127.0.0.1', port, method: opt.method || 'POST', path: opt.path, headers: opt.headers || {} }, (res) => {
      const parts = []; res.on('data', (c) => parts.push(c));
      res.on('end', () => resolve({ code: res.statusCode, body: Buffer.concat(parts).toString('utf8') }));
    });
    req.on('error', (e) => resolve({ code: 0, body: String(e.message) }));
    if (opt.body != null) req.write(opt.body);
    req.end();
  });
  const FORM = { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' };
  const H = (tok, ct) => Object.assign({ 'X-Relay-Token': tok }, ct || FORM);
  const ALIM_CT = { 'Content-Type': 'application/x-www-form-urlencoded' };
  const sms = (uid, snd, extra) => 'key=K&user_id=' + uid + '&sender=' + snd + '&receiver=01011112222&msg=%EA%B0%80%ED%95%98%EC%9D%80' + (extra || '');
  const alim = (uid, snd, tpl) => 'apikey=K&userid=' + uid + '&senderkey=S&tpl_code=' + tpl + '&sender=' + snd + '&receiver_1=01011112222&message_1=hi';

  const ENV_BOTH = {
    RELAY_TOKEN: TOK_C, RELAY_TOKEN_ROADJOB: TOK_R,
    RELAY_ALLOW_USERID_ROADJOB: UID_R, RELAY_ALLOW_SENDER_ROADJOB: '031-999-8888, 0310000000', RELAY_ALLOW_TPL_ROADJOB: TPL_R + ',RJ_0002'
  };
  const P = 18187;
  const R = await start(ENV_BOTH, P);

  console.log('════ ① 손님 둘 · 코스로드 종전 그대로(회귀 0)');
  ck('★ 떴다 · 손님 둘', /듣는 중 · 경로 \/a\/sms \/a\/alimtalk \/healthz · 손님 cosroad roadjob/.test(R.out), true);
  ck('  /healthz 200', (await hit(P, { method: 'GET', path: '/healthz' })).code, 200);
  const rawC = sms(UID_C, SND_C);
  const c1 = await hit(P, { path: '/a/sms', headers: H(TOK_C), body: rawC });
  ck('★ 코스로드 문자 200 · 몸통 바이트 그대로 · 토큰 안 넘김', c1.code + '|' + (up.hits[0] && up.hits[0].body === rawC) + '|' + JSON.stringify(up.hits[0] && up.hits[0].tok), '200|true|""');
  const c2 = await hit(P, { path: '/a/alimtalk', headers: H(TOK_C, ALIM_CT), body: alim(UID_C, SND_C, TPL_C) });
  ck('★ 코스로드 알림톡 200(코스로드는 허용 목록이 비어 검사 없음)', c2.code + '|' + up.hits[1].url, '200|/akv10/');
  const c3 = await hit(P, { path: '/a/sms', headers: H(TOK_C), body: sms(UID_R, SND_R) });
  ck('  코스로드 토큰은 종전처럼 칸을 안 본다(아무 아이디도 200)', c3.code, 200);

  console.log('\n════ ② 로드잡 격리');
  let n0 = up.hits.length;
  const rawR = sms(UID_R, SND_R);
  const r1 = await hit(P, { path: '/a/sms', headers: H(TOK_R), body: rawR });
  ck('★ 로드잡 자기 아이디·발신번호 → 200 · 바이트 그대로', r1.code + '|' + (up.hits[n0] && up.hits[n0].body === rawR), '200|true');
  const r1b = await hit(P, { path: '/a/sms', headers: H(TOK_R), body: sms(UID_R, '031-999-8888') });
  ck('  발신번호 「-」 섞여도 숫자로 견준다 → 200', r1b.code, 200);
  const r2 = await hit(P, { path: '/a/alimtalk', headers: H(TOK_R, ALIM_CT), body: alim(UID_R, SND_R, TPL_R) });
  ck('★ 로드잡 알림톡(자기 템플릿) → 200', r2.code, 200);
  n0 = up.hits.length;
  const bad = [
    ['★ 코스로드 아이디(문자 user_id) → 403', '/a/sms', sms(UID_C, SND_R)],
    ['★ 코스로드 발신번호 → 403', '/a/sms', sms(UID_R, SND_C)],
    ['★ 코스로드 템플릿(알림톡) → 403', '/a/alimtalk', alim(UID_R, SND_R, TPL_C)],
    ['  코스로드 아이디(알림톡 userid) → 403', '/a/alimtalk', alim(UID_C, SND_R, TPL_R)],
    ['★ 아이디 칸이 두 번(뒤에 코스로드) → 403', '/a/sms', sms(UID_R, SND_R, '&user_id=' + UID_C)],
    ['  발신번호 칸 두 번 → 403', '/a/sms', sms(UID_R, SND_R, '&sender=' + SND_C)],
    ['  아이디 칸 없음 → 403', '/a/sms', 'key=K&sender=' + SND_R + '&msg=x'],
    ['  문자 길에 알림톡 이름(userid)만 → 403', '/a/sms', 'key=K&userid=' + UID_R + '&sender=' + SND_R],
    ['  템플릿 칸 없음(알림톡) → 403', '/a/alimtalk', 'apikey=K&userid=' + UID_R + '&sender=' + SND_R]
  ];
  for (const [label, p, body] of bad) {
    const r = await hit(P, { path: p, headers: H(TOK_R, p === '/a/alimtalk' ? ALIM_CT : FORM), body });
    ck(label, r.code + ' ' + r.body, '403 {"ok":false}');
  }
  ck('★★ 403 들에서 알리고 호출 0', up.hits.length - n0, 0);

  console.log('\n════ ③ 우회 길');
  ck('★ 로드잡 토큰 · 다른 경로 → 404', (await hit(P, { path: '/a/orgs', headers: H(TOK_R), body: 'a=1' })).code, 404);
  ck('★ 물음표 → 404', (await hit(P, { path: '/a/sms?url=http://evil', headers: H(TOK_R), body: rawR })).code, 404);
  ck('  Firestore 류 경로 → 404', (await hit(P, { method: 'GET', path: '/v1/projects/x/databases', headers: H(TOK_R) })).code, 404);
  ck('★ 토큰 없음 → 401', (await hit(P, { path: '/a/sms', headers: FORM, body: rawR })).code, 401);
  ck('★ 틀린 토큰 → 401', (await hit(P, { path: '/a/sms', headers: H('x'.repeat(32)), body: rawR })).code, 401);
  ck('  두 토큰을 붙인 글 → 401', (await hit(P, { path: '/a/sms', headers: H(TOK_C + TOK_R), body: rawR })).code, 401);
  ck('★ 경로는 둘뿐(UPSTREAM)', JSON.stringify(Object.keys((new Function(SRC.match(/const UPSTREAM = \{[\s\S]*?\};/)[0] + ' return UPSTREAM;'))())), '["/a/sms","/a/alimtalk"]');

  console.log('\n════ ④ 횟수 제한 손님별');
  /* 로드잡은 지금까지 ②·③ 에서 열몇 번 셌다 — 1분 120 까지 채운다 */
  let r429 = null, sent = 0;
  for (let i = 0; i < 130; i++) {
    const r = await hit(P, { path: '/a/sms', headers: H(TOK_R), body: rawR });
    if (r.code === 429) { r429 = r; break; }
    sent++;
  }
  ck('★ 로드잡 1분 120 을 넘으면 429', !!r429 && r429.code, 429);
  const cAfter = await hit(P, { path: '/a/sms', headers: H(TOK_C), body: rawC });
  ck('★★ 그때 코스로드는 그대로 200', cAfter.code, 200);
  ck('  로드잡 상한은 소스 한 곳(1분 120 · 1시간 1,200)', /\[60 \* 1000, 120\],\s*\[3600 \* 1000, 1200\]/.test(SRC), true);
  ck('  코스로드 상한 그대로(1분 600 · 1시간 6,000)', /\[60 \* 1000, 600\],\s*\[3600 \* 1000, 6000\]/.test(SRC), true);

  console.log('\n════ ⑤ 기록');
  await wait(150);
  ck('★ 기록에 손님 이름(cosroad · roadjob)', /\/a\/sms\s+200\s+aligo=200\s+\d+ms\s+\d+B\s+cosroad/.test(R.out) && /\/a\/sms\s+200\s+aligo=200\s+\d+ms\s+\d+B\s+roadjob/.test(R.out), true);
  ck('★ 403 줄은 「손님·403」', /\/a\/sms\s+403\s+aligo=-\s+\d+ms\s+\d+B\s+roadjob/.test(R.out), true);
  ck('  429 줄도 손님 이름', /429\s+aligo=-\s+\d+ms\s+0B\s+roadjob/.test(R.out), true);
  ck('★★ 기록에 토큰·아이디·발신번호·템플릿·몸통 값 0',
    [TOK_C, TOK_R, UID_C, UID_R, SND_C, SND_R, '999-8888', TPL_C, TPL_R, rawC, '01011112222'].filter((v) => R.out.indexOf(v) >= 0).length, 0);
  await stop(R);

  console.log('\n════ ⑥ 뜨는 갈래');
  const s1 = await start({ RELAY_TOKEN: TOK_C, RELAY_TOKEN_ROADJOB: '' }, P + 1);
  ck('★ 코스로드 토큰만 → 종전처럼 뜬다(손님 cosroad)', /손님 cosroad$/m.test(s1.out.trim().split('\n').filter((l) => /듣는 중/.test(l))[0] || ''), true);
  ck('  그때 로드잡 토큰 글은 401', (await hit(P + 1, { path: '/a/sms', headers: H(TOK_R), body: rawR })).code, 401);
  ck('  코스로드는 200', (await hit(P + 1, { path: '/a/sms', headers: H(TOK_C), body: rawC })).code, 200);
  await stop(s1);
  const s2 = await start({ RELAY_TOKEN: TOK_C, RELAY_TOKEN_ROADJOB: TOK_R }, P + 2);
  ck('★ 로드잡 허용 목록이 비면 로드잡만 닫힌다(까닭 한 줄 · 값 0)', /roadjob 손님은 허용 아이디·발신번호 목록이 비어 닫습니다/.test(s2.out) + '|' + /손님 cosroad$/m.test(s2.out) + '|' + (s2.out.indexOf(TOK_R) < 0), 'true|true|true');
  ck('  그때 로드잡 토큰 글은 401', (await hit(P + 2, { path: '/a/sms', headers: H(TOK_R), body: rawR })).code, 401);
  await stop(s2);
  const s3 = await start({ RELAY_TOKEN: '', RELAY_TOKEN_ROADJOB: TOK_R, RELAY_ALLOW_USERID_ROADJOB: UID_R }, P + 3);
  ck('  로드잡만 있으면 로드잡만 뜬다', /손님 roadjob$/m.test(s3.out) + '|' + (await hit(P + 3, { path: '/a/sms', headers: H(TOK_C), body: rawC })).code + '|' + (await hit(P + 3, { path: '/a/sms', headers: H(TOK_R), body: sms(UID_R, '0') })).code, 'true|401|200');
  await stop(s3);
  const s4 = await start({ RELAY_TOKEN: '', RELAY_TOKEN_ROADJOB: '' }, P + 4);
  await wait(300);
  ck('★ 아무 손님도 없으면 시작 안 함(나감값 1)', s4.code, 1);
  const s5 = await start({ RELAY_TOKEN: TOK_C, RELAY_TOKEN_ROADJOB: TOK_C, RELAY_ALLOW_USERID_ROADJOB: UID_R }, P + 5);
  ck('★ 같은 토큰을 두 손님에 넣으면 뒤 손님(roadjob)을 닫는다', /roadjob 손님 토큰이 다른 손님과 같아 닫습니다/.test(s5.out) + '|' + /손님 cosroad$/m.test(s5.out), 'true|true');
  ck('  그 토큰은 코스로드로만 통한다(허용 목록 검사 없음 → 200)', (await hit(P + 5, { path: '/a/sms', headers: H(TOK_C), body: sms(UID_C, SND_C) })).code, 200);
  await stop(s5);
  const s6 = await start({ RELAY_TOKEN: TOK_C, RELAY_TOKEN_ROADJOB: 'shortRJ', RELAY_ALLOW_USERID_ROADJOB: UID_R }, P + 6);
  ck('  짧은 로드잡 토큰 → 로드잡만 닫힘 · 값 안 찍힘', /RELAY_TOKEN_ROADJOB 이 너무 짧습니다/.test(s6.out) + '|' + (s6.out.indexOf('shortRJ') < 0) + '|' + /손님 cosroad$/m.test(s6.out), 'true|true|true');
  await stop(s6);

  console.log('\n════ ⑦ 소스');
  ck('★ 재시도 0(알리고 부르는 fetch 하나)', (SRC.match(/await fetch\(/g) || []).length, 1);
  ck('  20초 그대로', /const UPSTREAM_TIMEOUT_MS = 20000;/.test(SRC), true);
  ck('★ 읽는 칸 이름은 셋뿐(아이디 둘 이름 · sender · tpl_code)', JSON.stringify((SRC.match(/one\('([a-z_]+)'\)|ID_FIELD\[path\]/g) || []).sort()), '["ID_FIELD[path]","one(\'sender\')","one(\'tpl_code\')"]');
  ck('  아이디 칸: 문자 user_id · 알림톡 userid', /const ID_FIELD = \{ '\/a\/sms': 'user_id', '\/a\/alimtalk': 'userid' \};/.test(SRC), true);
  ck('★ 키·받는 번호·글 칸을 읽는 줄 0', /getAll\('(key|apikey|receiver|msg|message_1|receiver_1)'\)|one\('(key|apikey|receiver|msg)'\)/.test(SRC), false);
  ck('  console.log 에 토큰 0(74 약속 그대로)', /console\.log[^\n]*token/i.test(SRC), false);
  ck('★ 74-B 원칙 변경을 소스에 밝혔다', /74-B 「몸통을 읽지 않는다」 원칙의 변경/.test(SRC), true);
  ck('  바깥 의존 0(node: 내장만)', (SRC.match(/require\('(?!node:)[^']*'\)/g) || []).length, 0);

  upSrv.close();
  try { fs.unlinkSync(TMP); } catch (e) {}
  console.log('\n' + (fail ? '✘ 실패 ' + fail + '건 / 통과 ' + pass : '✔ ' + pass + '/' + pass + ' 전부 통과'));
  console.log('※ 가짜 알리고(127.0.0.1) — 진짜 발송 0 · 서버 접속 0 · 토큰은 가짜 글자');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
