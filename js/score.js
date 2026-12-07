// 特攻隊積分：作答 +2、答對 +10、開一道鎖 +20、逃出廚餘場 +30（只算老師已揭曉的題目）
import { SLIDES, TF } from './content.js';
import { CLIP } from './newsclip.js';
export const PTS = { answer: 2, right: 10, lock: 20, escape: 30 };
export function scoreOf(sid, R) {
  const resp = R.resp || {}, st = R.state || {}, rv = st.reveal || {}; let s = 0;
  const add = (a, ok) => { if (a === undefined || a === null) return; s += PTS.answer; if (ok) s += PTS.right; };
  for (const sl of SLIDES) if (sl.kind === 'story' && sl.q && rv[sl.id]) { const a = (resp[sl.id] || {})[sid]; add(a, sl.a != null && a === sl.a); }
  const done = (st.clip || {}).done || {};
  CLIP.cps.forEach((c, k) => { if (done[k]) { const a = ((resp.clip || {})[k] || {})[sid]; add(a, a === c.a); } });
  const tfd = st.tfDone || {};
  TF.forEach((q, k) => { if (tfd[k]) { const a = ((resp.tf || {})[k] || {})[sid]; add(a, a === q.a); } });
  const g = (R.game || {})[sid];
  if (g) { const u = g.unlocked || {}; s += (u[1] ? PTS.lock : 0) + (u[2] ? PTS.lock : 0) + (g.escaped ? PTS.escape : 0); }
  return s;
}
// 隊伍分數＝組員平均（三人組不會比較佔便宜）＋老師在大螢幕加的分
export function groupScores(R) {
  const m = {};
  for (const [id, st] of Object.entries(R.students || {})) {
    const g = +st.group || 0; if (!g) continue;
    const e = (m[g] ||= { g, members: [] }); e.members.push({ name: st.name, sc: scoreOf(id, R) });
  }
  const bonus = R.bonus || {};
  return Object.values(m).map(e => { const auto = Math.round(e.members.reduce((a, b) => a + b.sc, 0) / e.members.length), b = +bonus[e.g] || 0; return { ...e, auto, bonus: b, total: auto + b }; }).sort((a, b) => b.total - a.total || a.g - b.g);
}

// ---------- 小怪獸 ----------
// 每組一隻像素小怪獸（依組別固定長相），分數越高等級越高：長角、長刺、戴皇冠
const PALS = [['#ff6b6b', '#c0392b'], ['#4dabf7', '#1c6fb5'], ['#69db7c', '#2b8a3e'], ['#ffd43b', '#e0a800'], ['#b197fc', '#6741d9'], ['#ff922b', '#d9480f'],
  ['#63e6be', '#0ca678'], ['#f783ac', '#c2255c'], ['#a9e34b', '#5c940d'], ['#74c0fc', '#1971c2'], ['#ffa8a8', '#e03131'], ['#ced4da', '#495057']];
function rng(seed) { let x = seed * 9301 + 49297; return () => (x = (x * 9301 + 49297) % 233280) / 233280; }
export const levelOf = total => Math.min(5, 1 + Math.floor(Math.max(0, total) / 30));
export function monsterSVG(g, total = 0, px = 120) {
  const lv = levelOf(total), [c1, c2] = PALS[(g - 1) % PALS.length], r = rng(g * 7 + 3), N = 12, cells = [];
  const on = Array.from({ length: N }, () => Array(N).fill(0));
  for (let y = 3; y < 11; y++) for (let x = 2; x < 6; x++) { const edge = (y === 3 || y === 10) ? .45 : x === 2 ? .6 : .95; if (r() < edge) on[y][x] = on[y][N - 1 - x] = 1; }
  for (let y = 4; y < 10; y++) on[y][5] = on[y][6] = 1;                     // 身體中線填滿
  const legY = 11; if (r() < .9) { on[legY][4] = on[legY][7] = 1; }       // 腳
  const eyeY = 5 + Math.floor(r() * 2), eyeX = 4;
  if (lv >= 2) { on[2][3] = on[2][8] = 1; if (lv >= 3) on[1][3] = on[1][8] = 1; }   // 角
  if (lv >= 4) { on[6][1] = on[6][10] = 1; on[8][1] = on[8][10] = 1; }            // 手刺
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (on[y][x]) {
    const shade = (x < 4 && y > 6) || y >= 10 ? c2 : c1;
    cells.push(`<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${(y <= 2 && (x === 3 || x === 8)) ? '#fff3bf' : shade}"/>`);
  }
  const eye = (x) => `<rect x="${x}" y="${eyeY}" width="1.02" height="1.02" fill="#fff"/><rect x="${x + .35}" y="${eyeY + .35}" width=".55" height=".55" fill="#111"/>`;
  const mouth = lv >= 3 ? `<rect x="5" y="${eyeY + 2}" width="2" height=".6" fill="#111"/><rect x="5.3" y="${eyeY + 2.6}" width="1.4" height=".4" fill="#ff8787"/>` : `<rect x="5.3" y="${eyeY + 2}" width="1.4" height=".5" fill="#111"/>`;
  const crown = lv >= 5 ? `<path d="M3.5 1.2 L4.6 0 L6 1 L7.4 0 L8.5 1.2 L8.5 2.4 L3.5 2.4Z" fill="#ffd43b" stroke="#111" stroke-width=".25"/>` : '';
  return `<svg class="mon" viewBox="0 0 12 12" width="${px}" height="${px}" shape-rendering="crispEdges" aria-label="第 ${g} 組的小怪獸">${cells.join('')}${eye(eyeX)}${eye(N - 1 - eyeX - 1 + 1 - 1)}${mouth}${crown}</svg>`;
}

// ---------- 救援大組：依密室逃脫後選的「時候」（st5）把小組合成 4 大組 ----------
export const BIG = [{ n: '供餐組', d: '廚房準備多少', ic: '🍳' }, { n: '盛餐組', d: '第一輪打多少', ic: '🥄' }, { n: '用餐組', d: '吃的時候', ic: '🍽️' }, { n: '添飯組', d: '第二輪', ic: '🍚' }];
// 老師有手動調整就用老師的；否則看組員在 st5 的多數票；都沒選就輪流分
export function bigOf(R, g) {
  const ov = ((R.state || {}).big || {})[g]; if (ov != null) return +ov;
  const v = [0, 0, 0, 0], a5 = (R.resp || {}).st5 || {};
  for (const [id, s] of Object.entries(R.students || {})) if (+s.group === +g && a5[id] != null) v[a5[id]]++;
  const mx = Math.max(...v); return mx ? v.indexOf(mx) : (+g - 1) % 4;
}
