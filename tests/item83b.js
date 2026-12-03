/* tests/ 로 옮김(코스로드53) — 저장소 루트는 이 줄로 찾는다(절대경로 금지). */
const COS_ROOT = require('path').resolve(__dirname, '..').replace(/\\/g, '/');
/* 코스로드83-B — 정부 지원사업 「업태·종목」 우선 (api/support-info.js)
   ① 낱말 쪼개기 · 가까운 말 표 단위
   ② 기업마당 공개 목록 120건(83-A 고정 자료) + 보조금24 흉내 · 종목 견본 일곱 × 업종 넷
      → 맨 위 10건 · ① 종목 공고 수 · 살아난 수(업종 문턱에서 빠졌다가 종목+돈으로 살아남)
   ③ 거름은 더 좁히지 않는다 — 83-A 통과분(빈칸 종목)은 종목을 넣어도 **하나도 빠지지 않는다**
   ④ 50칸 자르기 전 정렬 — 종목 공고가 51번째에 있어도 남는다 · 차례 ①②③④ · 검색어는 거름 그대로 차례만
   ★ 바깥 통신 0 · 시계 2026-12-03 KST 고정 · 표는 임시 폴더 res_83b.json */
const cp = require('child_process');
const fs = require('fs');
const path = require('path');
const T = require('./thisref.js');
const LF = (x) => String(x).split(String.fromCharCode(13) + String.fromCharCode(10)).join(String.fromCharCode(10));
const OLD_REF = process.env.COS_API_OLD_REF || '6d0acff';   /* v345 = 고치기 전 */
const readOld = () => cp.execSync('git -C ' + COS_ROOT + ' show ' + OLD_REF + ':api/support-info.js', { maxBuffer: 1 << 26 }).toString();
const THIS = T.thisRef(346);
const readNew = () => LF(THIS ? cp.execSync('git -C ' + COS_ROOT + ' show ' + THIS + ':api/support-info.js', { maxBuffer: 1 << 26 }).toString() : fs.readFileSync(COS_ROOT + '/api/support-info.js', 'utf8'));
const NOW = Date.UTC(2026, 11, 3, 3, 0, 0);
class FixedDate extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
function load(src) {
  const code = src.replace(/^import [^;]*;$/mg, '').replace(/^export default async function handler[\s\S]*$/m, '')
    + '\nreturn { finalize: finalize, itemWords: typeof itemWords==="function"?itemWords:null, itemHit: typeof itemHit==="function"?itemHit:null, MAX_ITEMS: MAX_ITEMS };';
  return new Function('process', 'console', 'fetch', 'Date', code)({ env: {} }, { log: () => {}, error: () => {} }, async () => { throw new Error('no net'); }, FixedDate);
}
const OLD = load(readOld());
const NEW = load(readNew());

let pass = 0, fail = 0;
const ck = (label, got, want) => {
  const ok = String(got) === String(want);
  if (ok) pass++; else fail++;
  console.log('  ' + (ok ? '✔' : '✘') + ' ' + String(label).padEnd(60) + String(got).slice(0, 46) + (ok ? '' : '   (기대 ' + want + ')'));
};
const BIZ = ['academy', 'public', 'logistics', 'delivery'];
const NAME = { academy: '학원', public: '공공', logistics: '물류', delivery: '택배' };

console.log('════ ① 낱말 쪼개기 · 가까운 말');
{
  const W = (c, i) => NEW.itemWords(c, i).sort().join(',');
  ck('입시학원 → 입시학원·학원·교습', W('', '입시학원'), '교습,입시학원,학원');
  ck('교습소 → 교습소·학원·교습', W('', '교습소'), '교습,교습소,학원');
  ck('운수업 / 화물운송 → 운수·화물운송·화물·운송', W('운수업', '화물운송'), '운송,운수,화물,화물운송');
  ck('택배 → 택배·배송', W('', '택배'), '배송,택배');
  ck('노인요양 → 노인요양·요양·노인', W('', '노인요양'), '노인,노인요양,요양');
  ck('도소매업 → 도소매·도매·소매(유통은 넣지 않음)', W('도소매업', ''), '도매,도소매,소매');
  ck('쉼표·「·」·띄어쓰기로 쪼갬 · 넓은 말(서비스·기타·및) 뺌', W('서비스업', '기타 교육·학원 및 교습'), '교습,교육,학원');
  ck('한 글자는 버림', W('', '가 나 다'), '');
  ck('빈칸 → 없음', W('', ''), '');
}

/* 고정 자료 + 보조금24 흉내 */
const FIX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'bizinfo83a.json'), 'utf8')).jsonArray;
const parseEnd = (p) => { const m = String(p || '').match(/(\d{4})-(\d{2})-(\d{2})\s*$/); return m ? m[0].trim() : ''; };
const BZ = FIX.map((r) => ({ id: 'bz_' + r.seq, title: r.title, org: r.author || '', orgs: [r.author, r.jrsdInsttNm, r.excInsttNm].filter(Boolean).join(' · '),
  desc: r.description || '', trgt: '', pub: r.pubDate || '', period: r.reqstDt, endDate: parseEnd(r.reqstDt), field: r.lcategory || '', tags: '', url: r.link, src: 'bizinfo' }));
const G24 = [
  ['소상공인 경영안정 지원금', '중소벤처기업부', '소상공인(사업자등록 필수)', '지원금 지급'],
  ['학원 방역물품 지원', '교육부', '교습소·학원 운영자', '물품 지원'],
  ['장기요양기관 인건비 지원', '보건복지부', '장기요양기관', '인건비 지원'],
  ['화물차 유가보조금', '국토교통부', '화물운송사업자', '유가보조금'],
  ['택배 종사자 안전장비 지원', '고용노동부', '택배 운송사업자', '장비 구입비 지원'],
  ['노인요양시설 기능보강 보조금', '지방자치단체', '노인요양시설', '시설 보조금'],
  ['도소매업 온라인 판로 지원금', '지방자치단체', '도소매업 소상공인', '지원금'],
  ['아동수당', '보건복지부', '만 8세 미만 아동', '월 10만원']
].map((r, i) => ({ id: 'g24_' + i, title: r[0], org: r[1], orgs: r[1], trgt: r[2], desc: r[3], field: '현금', tags: '', period: '', endDate: '', url: '', src: 'gov24' }));
const ALL = BZ.concat(G24);
const SAMPLES = [['교육서비스업', '입시학원'], ['교육서비스업', '교습소'], ['운수업', '화물운송'], ['운수업', '택배'], ['사회복지서비스업', '노인요양'], ['도소매업', '도소매'], ['', '']];
const run = (E, b, s) => E.finalize(ALL.map((x) => Object.assign({}, x)), b, '', null, E.itemWords ? E.itemWords(s[0], s[1]) : undefined);
const RES = { top10: {}, counts: [] };

console.log('\n════ ② 종목 견본 일곱 × 업종 넷');
BIZ.forEach((b) => {
  const base = run(NEW, b, ['', '']).map((x) => x.id);
  const old = OLD.finalize(ALL.map((x) => Object.assign({}, x)), b, '', null).map((x) => x.id);
  ck(NAME[b] + ' — 빈칸 종목이면 83-A 와 같은 공고들(차례만 다를 수 있음)', base.slice().sort().join(',') === old.slice().sort().join(','), true);
  SAMPLES.forEach((s) => {
    const label = s[1] || '(빈칸)';
    const out = run(NEW, b, s);
    const mine = out.filter((x) => x.mine).length;
    const saved = out.filter((x) => x.saved).length;
    const ids = out.map((x) => x.id);
    const lost = base.filter((id) => ids.indexOf(id) < 0 && base.length <= NEW.MAX_ITEMS);
    RES.counts.push({ biz: NAME[b], item: label, total: out.length, mine: mine, saved: saved });
    RES.top10[NAME[b] + '·' + label] = out.slice(0, 10).map((x, i) => (i + 1) + '. ' + (x.mine ? '🎯 ' : '') + '[' + x.rank + '] ' + x.title.slice(0, 60) + (x.saved ? ' (살아남)' : ''));
    /* 차례 ①②③④ 지킴 */
    ck(NAME[b] + '·' + label + ' — 차례가 ①→④ 로만 내려간다', out.every((x, i) => i === 0 || out[i - 1].rank <= x.rank), true);
    ck(NAME[b] + '·' + label + ' — 🎯 는 맨 앞에 모여 있다', out.slice(0, mine).every((x) => x.mine) && out.slice(mine).every((x) => !x.mine), true);
    ck(NAME[b] + '·' + label + ' — 83-A 통과분은 하나도 안 빠졌다(거름 그대로)', lost.length, 0);
  });
});
/* ★ 「유통」 함정 — 도소매 종목에 청년어촌정착(수산업 유통업) 공고가 🎯 로 붙으면 안 된다(처음 표에서 16건이 그랬다) */
BIZ.forEach((b) => {
  const out = run(NEW, b, ['도소매업', '도소매']);
  ck(NAME[b] + '·도소매 — 청년어촌 공고에 🎯 0', out.filter((x) => x.mine && /청년어촌/.test(x.title)).length, 0);
});
/* ★ 비용 이름 함정 — 「운송료」(박람회 참가비 항목)가 화물운송 종목 🎯 이 되면 안 된다(처음 표에서 광양시 박람회가 그랬다) */
BIZ.forEach((b) => {
  const out = run(NEW, b, ['운수업', '화물운송']);
  ck(NAME[b] + '·화물운송 — 「운송료」만 있는 박람회 공고에 🎯 0', out.filter((x) => x.mine && /박람회 참가경비/.test(x.title)).length, 0);
});
{
  const H = (t) => NEW.itemHit({ title: t }, ['운송', '배송', '학원']);
  ck('itemHit — 「운송료·배송비·학원비」만 있으면 아님', H('부스 임차료, 운송료, 배송비, 학원비 지원'), false);
  ck('itemHit — 「운송료」 뒤에 「운송업」이 있으면 맞음', H('운송료 지원 — 운송업 대상'), true);
  ck('itemHit — 「화물운송 지원」은 맞음', H('화물운송 지원'), true);
  /* 대조: 고치기 전 판정(글자만)이면 「운송료」에 걸린다 */
  const old = (t) => ['운송', '배송', '학원'].some((w) => t.indexOf(w) >= 0);
  ck('  대조 — 글자만 보면 「운송료」에 걸린다', old('부스 임차료, 운송료'), true);
}
const sum = (f) => RES.counts.filter(f).reduce((a, x) => a + x.saved, 0);
ck('★ 살아난 공고가 실제로 있다(업종 넷 × 종목 여섯 합)', sum((x) => x.item !== '(빈칸)') > 0, true);
ck('  빈칸이면 살아난 것 0 · 🎯 0', RES.counts.filter((x) => x.item === '(빈칸)').every((x) => x.saved === 0 && x.mine === 0), true);
const acad = RES.counts.find((x) => x.biz === '학원' && x.item === '입시학원');
ck('학원·입시학원 — 🎯 1건 이상', acad.mine >= 1, true);
const pub = RES.counts.find((x) => x.biz === '공공' && x.item === '노인요양');
ck('공공·노인요양 — 🎯 1건 이상(보조금24 시설)', pub.mine >= 1, true);
const lg = RES.counts.find((x) => x.biz === '물류' && x.item === '화물운송');
ck('물류·화물운송 — 🎯 1건 이상', lg.mine >= 1, true);
const dv = RES.counts.find((x) => x.biz === '택배' && x.item === '택배');
ck('택배·택배 — 🎯 1건 이상', dv.mine >= 1, true);

console.log('\n════ ③ 50칸 자르기 전 정렬 · 검색어');
{
  /* 업종 공고 60건 뒤에 종목 공고 1건(61번째) */
  const filler = []; for (let i = 0; i < 60; i++) filler.push({ id: 'f' + i, title: '소상공인 지원금 ' + i, org: '소상공인시장진흥공단', orgs: '소상공인시장진흥공단', desc: '', field: '', tags: '', src: 'bizinfo' });
  const tail = { id: 'mine1', title: '입시학원 운영 지원금', org: '교육청', orgs: '교육청', desc: '', field: '', tags: '', src: 'bizinfo' };
  const out = NEW.finalize(filler.concat([tail]), 'academy', '', null, NEW.itemWords('', '입시학원'));
  ck('★ 61번째 종목 공고가 50칸 안 맨 위에', out.length === 50 && out[0].id === 'mine1', true);
  const outOld = OLD.finalize(filler.concat([tail]).map((x) => Object.assign({}, x)), 'academy', '', null);
  ck('  (대조) 고치기 전에는 잘려 나갔다', outOld.some((x) => x.id === 'mine1'), false);
  /* 살리기 — 업종 문턱 밖(학원 낱말·기관 없음)인데 종목+돈 */
  const out2 = NEW.finalize([{ id: 'r1', title: '보습학원 운영비 보조금', org: '○○시', orgs: '○○시', desc: '', field: '', tags: '', src: 'bizinfo' },
    { id: 'r2', title: '보습학원 설명회', org: '○○시', orgs: '○○시', desc: '', field: '', tags: '', src: 'bizinfo' }], 'logistics', '', null, NEW.itemWords('', '보습학원'));
  ck('★ 종목 + 돈 → 살아남(물류 업종 문턱 밖이어도)', out2.map((x) => x.id + (x.saved ? ':saved' : '')).join(','), 'r1:saved');
  ck('  종목이어도 돈 판정 못 넘으면(설명회) 안 살림', out2.some((x) => x.id === 'r2'), false);
  /* 검색어 — 거름 그대로 · 차례만 */
  const its = [{ id: 'q1', title: '물류 박람회', org: 'x', orgs: 'x', desc: '', field: '', tags: '', src: 'bizinfo' }, { id: 'q2', title: '택배 박람회', org: 'x', orgs: 'x', desc: '', field: '', tags: '', src: 'bizinfo' }];
  const q = NEW.finalize(its, 'delivery', '박람회', null, NEW.itemWords('', '택배'));
  ck('검색어 「박람회」 — 둘 다 나오고 택배가 먼저', q.map((x) => x.id).join(','), 'q2,q1');
  const lo = NEW.finalize([{ id: 'l1', title: '입시학원 정책자금 융자', org: '중소벤처기업부', orgs: '중소벤처기업부', desc: '', field: '', tags: '', src: 'bizinfo' },
    { id: 'c1', title: '소상공인 지원금', org: '소상공인시장진흥공단', orgs: '소상공인시장진흥공단', desc: '', field: '', tags: '', src: 'bizinfo' }], 'academy', '', null, NEW.itemWords('', '입시학원'));
  ck('🏦 융자는 종목이어도 맨 뒤(83-A 그대로) · 🎯 아님', lo.map((x) => x.id + ':' + x.rank + (x.mine ? 'm' : '')).join(','), 'c1:2,l1:4');
}

fs.writeFileSync(path.join(require('os').tmpdir(), 'res_83b.json'), JSON.stringify(RES, null, 1));
console.log('\n' + (fail ? '✘ 실패 ' + fail + '건 / 통과 ' + pass : '✔ ' + pass + '/' + pass + ' 전부 통과'));
console.log('※ 기업마당 공개 목록 고정 자료 + 보조금24 흉내 — 키 0 · 실제 API 0 · 표는 임시 폴더 res_83b.json');
if (fail) process.exitCode = 1;
