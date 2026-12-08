import { connectDB } from './db.js';
import { $, $$, esc, nl, QS, vals, ents, myId, debounce, sprite, kidFor, hashStr, sfx, partnerGroup, voteSummary, fmtTime, cloudData, flatAnswers, cloudBox, layoutClouds } from './common.js';
import { studentView, tally, topDump, foodImg, dumpList, fixMenu } from './trashgame.js';
import { studentView as newsView, CLIP } from './newsclip.js';
import { scoreOf, groupScores, monsterSVG, levelOf, BIG, bigOf } from './score.js';
import { SLIDES, DEFAULT_MENU, VOTE_OPTS, REASONS, FLOW, MOCK_NOTE, TF, PROP_FIELDS, PEER_Q, SELF, DATA_ROWS, DATA_Q, MISSIONS, GOALS, AGENDA, RULES, FILM, FILM_JOBS, FILM_TPL, RECAP, RECAP_TIMES, CHAIN, FILM_WHY, FILM_DEMO, POSTER, POSTER_DEMO, POSTER_TIPS, COSHARE, ZONES, COSHARE_STEPS, ROLE_INFO, GAME_STEPS, GAME_RULES } from './content.js';

const db = await connectDB();
const sid = myId(db.mode === 'local');
let code = (QS.get('room') || '').toUpperCase(), me = null, off = 0;
let RESP = {}, GAMES = {}, BONUS = {}, ROOM = { state: {}, meta: {}, students: {}, group: {} }, GM = null, M = {}, key = '', curId = '';
const P = () => `rooms/${code}`;
const now = () => Date.now() + off;
db.on('.info/serverTimeOffset', v => off = v || 0);

// ---------- 加入：組長建立小組 → 組員輸入小組代碼 ----------
const MAXG = 15, MAXN = 3, ROLES = ['A', 'B', 'C'];
$('#jRoom').value = code;
try { const j = JSON.parse(localStorage.getItem('fwdeck-me') || 'null'); if (j) $('#jName').value = j.name || ''; } catch (e) {}
const err = t => { $('#jErr').textContent = t; }, err2 = t => { $('#jErr2').textContent = t; };
const jShow = id => { ['jForm', 'jTeam', 'jPick', 'jConf'].forEach(x => $('#' + x).classList.toggle('hidden', x !== id)); document.activeElement?.blur(); scrollTo(0, 0); };
let pending = null;
$('#jNext').onclick = async () => {
  const r = $('#jRoom').value.trim().toUpperCase(), n = $('#jName').value.trim();
  if (!r) return err('請輸入課堂代碼'); if (!n) return err('請輸入你的名字');
  $('#jNext').disabled = true; const meta = await db.get(`rooms/${r}/meta`); $('#jNext').disabled = false;
  if (!meta) return err('找不到這個課堂代碼，請再確認一次');
  code = r; me = { name: n }; err('');
  $('#jHi').innerHTML = `嗨，<span class="hl">${esc(n)}</span>！<br>一組 2～3 人，先由<b>組長</b>建立小組。`;
  jShow('jTeam');
  const qt = QS.get('team'); if (qt && /^\d{3}$/.test(qt)) { $('#jCode').value = qt; err2('已經幫你帶入小組代碼，按「🔑 加入小組」就好！'); $('#jErr2').style.color = 'var(--green, #2b8a3e)'; }
};
$('#jBack0').onclick = () => jShow('jForm');
$('#jBack1').onclick = () => jShow('jTeam');
$('#jLead').onclick = async () => {
  const teams = await db.get(`${P()}/teams`) || {}, taken = new Set(Object.values(teams).map(t => +t.g));
  $('#jGrid').innerHTML = Array.from({ length: MAXG }, (_, i) => i + 1).map(g => `<button class="btn ${taken.has(g) ? 'alt' : ''}" data-g="${g}" ${taken.has(g) ? 'disabled' : ''}>第 ${g} 組</button>`).join('');
  $$('#jGrid [data-g]').forEach(b => b.onclick = async () => {
    const g = +b.dataset.g, now = await db.get(`${P()}/teams`) || {};
    if (Object.values(now).some(t => +t.g === g)) { b.disabled = true; b.classList.add('alt'); return; }
    let tc; do { tc = String(100 + Math.floor(Math.random() * 900)); } while (now[tc]);
    pending = { tc, g, role: 'A', leader: true, newTeam: true };
    $('#jConfText').innerHTML = `👑 你是 <span class="hl">第 ${g} 組</span> 的組長（A 同學）<br>按「確定」後會出現<b>小組代碼</b>，<br>唸給組員聽，讓他們輸入。`;
    jShow('jConf');
  });
  jShow('jPick');
};
$('#jJoin').onclick = async () => {
  const tc = $('#jCode').value.trim(); if (!/^\d{3}$/.test(tc)) return err2('小組代碼是 3 個數字');
  $('#jJoin').disabled = true; const [t, studs] = await Promise.all([db.get(`${P()}/teams/${tc}`), db.get(`${P()}/students`)]); $('#jJoin').disabled = false;
  if (!t) return err2('找不到這個小組代碼，請組長再唸一次');
  const mem = Object.entries(studs || {}).filter(([id, x]) => +x.group === +t.g && id !== sid);
  if (mem.length >= MAXN) return err2(`第 ${t.g} 組已經有 ${MAXN} 個人了，請問老師要加入哪一組`);
  const used = new Set(mem.map(([, x]) => x.role)), role = ROLES.find(r => !used.has(r)) || 'C';
  const lead = mem.find(([, x]) => x.leader);
  pending = { tc, g: +t.g, role, leader: false };
  $('#jConfText').innerHTML = `確認一下 👀<br>加入 <span class="hl">第 ${t.g} 組</span>${lead ? `（組長：${esc(lead[1].name)}）` : ''}<br>你是 <span class="hl">${role} 同學</span>`;
  jShow('jConf'); err2('');
};
$('#jBack').onclick = () => jShow('jTeam');
$('#jGo').onclick = async () => {
  const p = pending; if (!p) return;
  if (p.newTeam) await db.set(`${P()}/teams/${p.tc}`, { g: p.g, by: sid, at: Date.now() });
  me = { name: me.name, group: p.g, role: p.role, team: p.tc, leader: p.leader };
  await db.update(`${P()}/students/${sid}`, { ...me, joined: Date.now() });
  try { localStorage.setItem('fwdeck-me', JSON.stringify({ name: me.name })); (db.mode === 'local' ? sessionStorage : localStorage).setItem('fwdeck-room', code); } catch (e) {}
  sfx('confirm'); enter();
};
// 重新整理時自動回到課堂
(async () => {
  let saved = null; try { saved = (db.mode === 'local' ? sessionStorage : localStorage).getItem('fwdeck-room'); } catch (e) {}
  const c = code || saved; if (!c) return;
  const s = await db.get(`rooms/${c}/students/${sid}`);
  if (s && s.name) { code = c; me = { name: s.name, group: s.group, role: s.role, team: s.team, leader: s.leader }; enter(); }
})();

function enter() {
  $('#join').classList.add('hidden'); $('#app').classList.remove('hidden');
  db.on(P() + '/state', v => { ROOM.state = v || {}; changed(); });
  db.on(P() + '/meta', v => { ROOM.meta = v || {}; changed(); });
  db.presence(`${P()}/online/${sid}`);
  db.on(P() + '/students', v => { ROOM.students = v || {}; const m = (v || {})[sid]; if (m) me = { name: m.name, group: m.group, role: m.role, team: m.team, leader: m.leader }; else if (me) return kicked(); changed(); });
  db.on(P() + '/group', v => { ROOM.group = v || {}; changed(); });
  db.on(`${P()}/game/${sid}`, v => { GM = v; drawScore(); });
  db.on(`${P()}/resp`, v => { RESP = v || {}; drawScore(); if (slide().kind === 'film') live.film(); else if (['regroup', 'bigshow', 'clues', 'coshare'].includes(slide().kind)) { key = ''; changed(); } });
  db.on(`${P()}/game`, v => { GAMES = v || {}; drawScore(); });
  db.on(`${P()}/bonus`, v => { BONUS = v || {}; drawScore(); });
  setInterval(tick, 500);
}

// 老師把這筆名字刪掉了 → 回到加入畫面
function kicked() {
  try { localStorage.removeItem('fwdeck-room'); sessionStorage.removeItem('fwdeck-room'); } catch (e) {}
  const u = new URL(location.href); u.searchParams.set('room', code); u.searchParams.set('kicked', '1'); location.replace(u.href);
}
if (QS.get('kicked')) { $('#jErr').textContent = '老師把你移出名單了，請確認名字和組別後重新加入。'; history.replaceState(null, '', location.href.replace(/[?&]kicked=1/, '')); }

// ---------- 📱 分享 QR Code：同學掃我的平板也能加入（有小組代碼的話，直接帶入同一組）----------
const joinURL = (withTeam) => { const u = new URL('student.html', location.href); u.search = ''; u.searchParams.set('room', code); if (withTeam && me?.team) u.searchParams.set('team', me.team); return u.href; };
const qrImg = (url, px = 260) => `<span class="s-qrw" data-url="${esc(url)}"><img class="s-qr" src="https://api.qrserver.com/v1/create-qr-code/?size=${px * 2}x${px * 2}&margin=8&data=${encodeURIComponent(url)}" width="${px}" height="${px}" alt="QR Code" onerror="this.replaceWith(Object.assign(document.createElement('p'),{textContent:'（QR Code 需要網路）'}))"></span>`;
function openShare() {
  const n = teamList().length, full = n >= 3, el = $('#shareBox');
  el.innerHTML = `<div class="box s-sharebox"><button class="btn sm alt" id="shareX" style="float:right">關閉 ✕</button>
    <h2>📱 分享給同學</h2>
    <div class="s-sharegrid">
      ${me?.team && !full ? `<div><h3>👥 加入我們這組</h3>${qrImg(joinURL(true))}<p>第 ${me.group} 組・小組代碼 <b class="hl">${esc(me.team)}</b><br><span class="small">掃了會自動帶入小組代碼（還可以加 ${3 - n} 人）</span></p></div>` : ''}
      <div><h3>🏫 加入課堂</h3>${qrImg(joinURL(false))}<p>課堂代碼 <b class="hl">${esc(code)}</b><br><span class="small">${full ? '我們這組滿 3 人了，掃這個自己建立或加入別組' : '還沒有小組的同學掃這個'}</span></p></div>
    </div></div>`;
  el.classList.remove('hidden');
  $('#shareX').onclick = () => el.classList.add('hidden');
  el.onclick = e => { if (e.target === el) el.classList.add('hidden'); };
}
$('#shareBtn').onclick = openShare;

// ---------- 共用 ----------
const st = () => ROOM.state || {};
const slide = () => SLIDES[Math.min(SLIDES.length - 1, Math.max(0, st().slide || 0))];
const menu = () => fixMenu(ROOM.meta.menu) || DEFAULT_MENU;
const fillT = t => t.replace('{dump}', topDump(RESP.tg, menu()) || '青菜');
const myG = () => +me?.group || 0;
const group = g => (ROOM.group || {})[g] || {};
const allGroups = () => vals(ROOM.students).map(s => +s.group).filter(Boolean);
const mates = () => ents(ROOM.students).filter(([id, s]) => +s.group === myG() && id !== sid).map(([, s]) => s.name);
const teamList = () => ents(ROOM.students).filter(([, s]) => +s.group === myG()).map(([id, s]) => ({ id, ...s })).sort((a, b) => (a.role || 'Z').localeCompare(b.role || 'Z'));
const save = (id, v) => { M[id] = v; return db.set(`${P()}/resp/${id}/${sid}`, v); };
const savedNote = () => { const n = $('#savedNote'); if (n) { n.textContent = '✔︎ 已儲存'; clearTimeout(n._t); n._t = setTimeout(() => n.textContent = '', 1500); } };

function tick() {
  const t = st().timer, el = $('#tm');
  if (!t) { el.classList.add('hidden'); return; }
  const left = (t.end - now()) / 1000; el.classList.remove('hidden');
  el.textContent = left > 0 ? '⏱ ' + fmtTime(left) : '⏰ 時間到';
}

// 🏆 小組分數與名次：上方大徽章，點一下看全班排行榜；加分時跳出「＋N」
let rankOpen = false;
function drawScore() {
  const el = $('#sc'); if (!el || !me) return;
  const R = { resp: RESP, state: ROOM.state, game: { ...GAMES, ...(GM ? { [sid]: GM } : {}) }, students: ROOM.students, bonus: BONUS };
  const gs = groupScores(R), rankOf = t => gs.filter(x => x.total > t).length + 1;   // 同分同名次
  const g = gs.find(x => x.g === myG()), tot = g ? g.total : 0, rk = g ? rankOf(tot) : '-';
  const h = `${g ? monsterSVG(g.g, tot, 34) : ''}<span class="sc-rk">${rk === 1 ? '🥇' : rk === 2 ? '🥈' : rk === 3 ? '🥉' : '🏆'} 第 ${rk} 名</span><span class="sc-pt"><b>${tot}</b> 分</span><span class="sc-more">排行榜 ▸</span>`;
  if (el._h !== h) {
    if (el._h && el._t != null && tot > el._t) {
      el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
      const f = document.createElement('div'); f.className = 'sc-float'; f.textContent = `＋${tot - el._t}`; el.appendChild(f); setTimeout(() => f.remove(), 1200);
      if (el._r && rk < el._r) toastRank(`🎉 你們升到第 ${rk} 名！`);
    }
    el.innerHTML = h; el._h = h; el._t = tot; el._r = rk;
  }
  if (rankOpen) drawRank(gs, rankOf);
}
function toastRank(t) { const d = document.createElement('div'); d.className = 'sc-toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2200); }
function drawRank(gs, rankOf) {
  const el = $('#rankBox');
  const h = `<div class="box s-rankbox"><button class="btn sm alt" id="rankX" style="float:right">關閉 ✕</button><h2>🏆 小組排行榜</h2>
    <p class="small">小組分數＝組員平均分數＋老師加分；每 30 分小怪獸升一級</p>
    <div class="s-rank">${gs.map(x => { const r = rankOf(x.total); return `<div class="s-rrow ${x.g === myG() ? 'me' : ''}"><span class="s-rno">${r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : r}</span>${monsterSVG(x.g, x.total, 48)}<span class="s-rg">第 ${x.g} 組${x.g === myG() ? '（我們）' : ''}<small>Lv.${levelOf(x.total)}</small></span><b>${x.total}</b></div>`; }).join('') || '<p>還沒有分數</p>'}</div></div>`;
  if (el._h !== h) { el.innerHTML = h; el._h = h; $('#rankX').onclick = () => { rankOpen = false; el.classList.add('hidden'); }; }
  el.classList.remove('hidden');
}
$('#sc').onclick = () => { rankOpen = true; $('#rankBox')._h = ''; drawScore(); };
$('#rankBox').onclick = e => { if (e.target.id === 'rankBox') { rankOpen = false; e.target.classList.add('hidden'); } };
async function changed() {
  if (!me) return;
  drawScore();
  const s = slide(), r = st().reveal || {}, tf = st().tf || {};
  $('#who').textContent = `${me.name}｜第 ${me.group} 組${me.role ? `・${me.role} 同學` : ''}${me.team ? `・代碼 ${me.team}` : ''}`;
  $('#pg').textContent = `${(st().slide || 0) + 1}/${SLIDES.length}`;
  $('#mis').textContent = s.mission ? `🍙 ${MISSIONS[s.mission]}` : '';
  const k = [s.id, r[s.id] ? 1 : 0, ['regroup', 'film', 'bigshow', 'coshare', 'rep'].includes(s.kind) ? JSON.stringify([st().big, st().bs, st().rep, myBig()]) : '', s.kind === 'tf' ? `${tf.i || 0}-${tf.show ? 1 : 0}` : '', s.kind === 'peer' ? partnerGroup(myG(), allGroups()) : '', s.kind === 'trash' ? `${st().tg?.i}-${st().tg?.phase}` : '', s.kind === 'video' ? `${st().clip?.cp}-${st().clip?.phase}` : '', s.kind === 'show' ? st().show?.g : '', myG(), preTeam(s) ? teamList().length : ''].join('|');
  postToGame();
  if (k === key) { live[s.kind]?.(s); return; }
  key = k;
  if (s.kind === 'trash') { const t = st().tg || {}; if (t.i >= 0 && !(('tg' + t.i) in M)) M['tg' + t.i] = await db.get(`${P()}/resp/tg/${t.i}/${sid}`); }
  if (s.kind === 'video') for (let k = 0; k < CLIP.cps.length; k++) if (!(('clip' + k) in M)) M['clip' + k] = await db.get(`${P()}/resp/clip/${k}/${sid}`);
  if (curId !== s.id) { curId = s.id; if (!(s.id in M)) M[s.id] = await db.get(`${P()}/resp/${s.id}/${sid}`); if (s.kind === 'tf' && !('tf' in M)) M.tf = await db.get(`${P()}/resp/tf`); hideGame(); }
  const card = $('#card');
  card.innerHTML = `${s.act ? `<span class="tag">${esc(s.act)}${s.e ? '｜' + esc(s.e) : ''}</span>` : ''}<h2>${esc(s.title)}</h2>${s.sub ? `<p class="small">${esc(s.sub)}</p>` : ''}<div id="body">${(V[s.kind] || V.statement)(s)}${preTeam(s) ? teamBox() : ''}</div><p id="savedNote" class="saved" aria-live="polite"></p>`;
  bind[s.kind]?.(s); live[s.kind]?.(s);
  watchCloud(s);
  scrollTo(0, 0);
}

const waitBox = (t = '請看前面的大螢幕 👀') => `<div class="wait">${sprite(kidFor(hashStr(sid)), 96, 1, 0)}<p class="s-q" style="text-align:center">${t}</p></div>`;
const ta = (id, ph, v = '', rows = 3) => `<textarea id="${id}" rows="${rows}" placeholder="${esc(ph)}">${esc(v || '')}</textarea>`;

// ---------- 救援大組 ----------
const bigR = () => ({ resp: RESP, state: ROOM.state, students: ROOM.students });
const myBig = () => bigOf(bigR(), myG());
const bigGroups = k => [...new Set(Object.values(ROOM.students || {}).map(x => +x.group).filter(Boolean))].sort((a, b) => a - b).filter(g => bigOf(bigR(), g) === k);
const ROOM_names = g => Object.values(ROOM.students || {}).filter(x => +x.group === g).map(x => esc(x.name)).join('、');
// ---------- 每一頁的畫面 ----------
const preTeam = s => s.kind !== 'join' && SLIDES.indexOf(s) < SLIDES.findIndex(x => x.id === 'roles');
const teamBox = () => { const tl = teamList();
    return `<div class="wait">${me.leader && me.team ? `<p class="s-q" style="text-align:center">👑 把小組代碼唸給組員聽</p><div class="tcode">${esc(me.team)}</div>${tl.length < 3 ? `<div style="text-align:center;margin-top:8px">${qrImg(joinURL(true), 180)}<p class="small">或讓組員直接掃這個 QR Code</p></div>` : ''}` : ''}
      <p class="s-q" style="text-align:center">第 ${me.group} 組（${tl.length} 人）</p>
      <div class="tmem">${tl.map(x => `<span class="${x.id === sid ? 'me' : ''}"><b>${x.role || '?'}</b>${esc(x.name)}${x.leader ? ' 👑' : ''}</span>`).join('')}</div>
      ${tl.length < 2 ? '<p class="small" style="text-align:center">✔ 小組建立好了！兩人共用這台平板就可以。<br>（如果夥伴想用自己的平板，輸入上面的代碼加入）</p>' : '<p class="small" style="text-align:center">人到齊了！請看大螢幕 👀</p>'}</div>`; };
const V = {
  story: s => { const on = !!(st().reveal || {})[s.id], mine = M[s.id];
    if (!s.q) return `<div class="sts"><img class="sts-face" src="story/${s.lines[s.lines.length - 1].f}.png" alt="剩結食"><div class="sts-bubble">${s.lines.filter(l => l.f !== 'narr').map(l => esc(fillT(l.t))).join('<br>')}</div><div class="sts-mission"><small>📜 新任務</small>${esc(MISSIONS[s.m])}</div></div>`;
    if (on) return `<div class="sts"><img class="sts-face" src="story/${s.after.f}.png" alt="剩結食"><div class="sts-bubble">👀 剩結食在大螢幕上公布大家的答案了，抬頭看看！</div>
      <p class="small">你選的是：<b class="hl">${mine != null ? esc(s.opts[mine]) : '（沒有作答）'}</b></p>${s.a != null ? `<p class="s-q ${mine === s.a ? 'res-ok' : 'res-no'}" style="text-align:center">${mine === s.a ? '🎉 答對了！+12 分' : mine != null ? `正確答案是「${esc(s.opts[s.a])}」　+2 分` : '沒有作答'}</p>` : mine != null ? '<p class="small" style="text-align:center">參與作答 +2 分</p>' : ''}<div class="sts-mission"><small>${s.m === 7 ? '🎉' : '📜 新任務'}</small>${esc(MISSIONS[s.m])}</div></div>`;
    return `<div class="sts"><img class="sts-face" src="story/${s.lines[s.lines.length - 1].f}.png" alt="剩結食"><div class="sts-ask"><small>🍙 剩結食問你</small><div class="s-q">${esc(s.q)}</div></div><div class="sts-opts">${s.opts.map((o, j) => `<button class="opt ${mine === j ? 'on' : ''}" data-j="${j}">${esc(o)}</button>`).join('')}</div>
      <p class="small" style="text-align:center">老師揭曉前都可以改，答案會出現在大螢幕上</p></div>`; },
  clues: () => { const dl = dumpList(RESP.tg, menu()).slice(0, 3);
    return `<div class="peerbox"><b>線索 1｜607 最常剩下</b><br>${dl.map(x => `<img src="${foodImg(x.d)}" alt="" style="width:34px;vertical-align:middle"> ${esc(x.d)}`).join('　') || '（還沒有資料）'}</div>
      <div class="peerbox"><b>線索 2｜為什麼會剩</b><br>看大螢幕上的長條圖</div><div class="peerbox"><b>線索 3｜倒掉以後</b><br>${FLOW.map(esc).join(' → ')}</div>
      <p class="s-q" style="text-align:center">🤔 想一想：要在倒掉「以前」擋住，還是倒掉「以後」再處理？</p>`; },
  recap: () => `${RECAP.map(L => `<div class="peerbox"><b>${L.t}｜${L.food}</b><br>🔍 ${L.clues.map(esc).join('<br>🔍 ')}<br>💡 ${L.ways.map(esc).join('、')}</div>`).join('')}
      <p class="s-q" style="text-align:center">你們在遊戲裡選了哪一個方法？它在午餐的哪個時候？</p><div class="tmem">${RECAP_TIMES.map(([i, t, d]) => `<span>${i} <b>${t}</b>${esc(d)}</span>`).join('')}</div>`,
  filmintro: () => `<div class="paper">🎯 四支短影音，就是下週 607 投票的四個選項！</div>${FILM_WHY.map(([i, t, d]) => `<div class="peerbox"><b>${i} ${t}</b><br>${esc(d)}</div>`).join('')}
      <p style="font-weight:800;margin:10px 0 4px">📱 示範腳本（盛餐組）</p>${FILM_DEMO.map(([t, d]) => `<p class="small"><b>${t}</b>　${esc(d)}</p>`).join('')}`,
  poster: () => { const p = (RESP.poster || {})[sid] || {};
    return `<div class="paper">🖍️ 兩人一起畫一張救援海報！先在這裡寫好三個部分，再畫到紙上。</div>
      ${POSTER.map(x => `<div class="field"><label for="ps_${x.k}">${x.ic} ${x.t}｜<small>${esc(x.d)}</small></label><input id="ps_${x.k}" type="text" maxlength="40" placeholder="${esc(x.ph)}" value="${esc(p[x.k] || '')}"></div>`).join('')}
      <div class="tmem">${POSTER_TIPS.map(t => `<span>${esc(t)}</span>`).join('')}</div>`; },
  coshare: () => { const k = myBig(), b = BIG[k], done = !!(RESP.coshare || {})[sid], p = (RESP.poster || {})[sid] || {};
    return `<div class="s-big big${k} sm"><div class="s-bign">${b.ic} ${b.n.replace('組', '區')}</div><p>負責：${esc(ZONES[k].do)}</p></div>
      <div class="paper">❓ 這一區要一起回答：<b>${esc(ZONES[k].ask)}</b></div>
      ${COSHARE_STEPS.map(([n, t, d]) => `<div class="peerbox"><b>${n}. ${t}</b>　${esc(d)}</div>`).join('')}
      <div class="peerbox">🗣️ 分享時這樣說：<br>${esc(COSHARE.say)}</div>
      ${(p.slogan || '').trim() ? `<div class="paper">📣 你們的標語：<b>${esc(p.slogan)}</b></div>` : ''}
      <button class="btn big ${done ? 'alt' : ''}" id="csDone" style="width:100%;margin-top:10px">${done ? '✅ 我們分享完了（再按一次取消）' : '我們分享完了 ✅'}</button>`; },
  rep: () => { const rp = st().rep || {}, k = myBig();
    if (Object.values(rp).includes(sid)) return waitBox(`🎤 你們被抽中當代表！<br>兩人選一位上台，分享：<br>① 自己組的海報（標語＋方法）<br>② 這一區選出的最棒口號`);
    return waitBox(rp[k] ? `🎤 ${BIG[k].n}區的代表已經抽出來了！<br>專心聽代表分享 👂` : `🎲 老師正在抽 ${BIG[k].n}區的代表……<br>準備好你們的海報！`); },
  rules: () => `<div class="rules s-rules">${RULES.map(([i, t, d]) => `<div class="rule"><span class="rule-ic">${i}</span><div><b>${t}</b><p>${esc(d)}</p></div></div>`).join('')}</div>`,
  regroup: () => { const k = myBig(), b = BIG[k], gs = bigGroups(k);
    return `<div class="s-big big${k}"><small>你們是</small><div class="s-bign">${b.ic} ${b.n.replace('組', '區')}</div><p>負責：${esc(ZONES[k].do)}</p></div>
      <p class="s-q" style="text-align:center">🏃 帶著海報和平板，到「${b.n.replace('組', '區')}」集合！</p>
      <div class="paper">🖍️ 記得帶著你們的海報！等一下要在這一區輪流分享。</div>
      <div class="tmem">${gs.map(g => `<span class="${g === myG() ? 'me' : ''}"><b>${g}</b>${ROOM_names(g)}</span>`).join('')}</div>`; },
  film: () => { const k = myBig(), b = BIG[k], f = (RESP.film || {})[k] || {};
    return `<div class="s-big big${k} sm"><div class="s-bign">${b.ic} ${b.n}</div><p>大組共用一份腳本，誰都可以改</p></div>
      <div class="paper">📱 <b>短影音規格</b>：平板<b>直拿</b>、<b>30 秒</b>、<b>一鏡到底</b>（不用剪接）</div>
      <p style="font-weight:800;margin:10px 0 4px">① 選一種範本</p><div class="chips">${FILM_TPL.map(([i, t], j) => `<button class="chip ${f.tpl === j ? 'on' : ''}" data-tpl="${j}">${i} ${t}</button>`).join('')}</div>
      <p class="small" id="tplHint">${f.tpl != null ? esc(FILM_TPL[f.tpl][2]) : ''}</p>
      <p style="font-weight:800;margin:10px 0 4px">② 寫腳本</p>${FILM.map(x => `<div class="field"><label for="fm_${x.k}">${x.ic} ${x.t}</label><input id="fm_${x.k}" type="text" maxlength="50" placeholder="${esc(x.ph)}" value="${esc(f[x.k] || '')}"></div>`).join('')}
      <p style="font-weight:800;margin:10px 0 4px">③ 分工</p><div class="tmem">${FILM_JOBS.map(([i, t, d]) => `<span>${i} <b>${t}</b>${d}</span>`).join('')}</div>
      <div class="paper" style="margin-top:10px">✅ 開拍前檢查：聲音夠大？證據有說到？最後全組入鏡喊口號？</div>`; },
  bigshow: () => { const bs = st().bs || {}, k = myBig();
    if (bs.b == null) return waitBox('🎬 救援影片首映會！<br>準備好你們的影片，等老師點到你們這一組。');
    if ((bs.pick || []).includes(sid)) return waitBox(`🎤 你被抽到了！<br>站起來說說看：<br>「我覺得他們的方法＿＿，因為＿＿。」`);
    if (+bs.b === k) return waitBox(`🎬 輪到你們「${BIG[k].n}」了！<br>上台播放影片吧！`);
    return waitBox(`🎬 ${BIG[bs.b].n} 播放中<br>仔細看，等一下可能會抽到你回應！`); },
  cover: () => waitBox('準備好了嗎？老師要開始囉！'),
  gameguide: () => { const n = teamList().length, own = { A: '你有兩條線索，其中一條藏著<b>密碼數字</b>。', B: '你手上有<b>密碼數字的另一半</b>，一定要唸給 A 聽！', C: '你拿的是「另一個原因」，選方法時大家需要你！' }[me.role] || '';
    return `<div class="rolecard"><div class="rc-l">${me.role || 'A'}</div><div><b>你是 ${me.role || 'A'} 同學</b><p>${n >= 3 ? own : (me.role === 'B' ? '你有一半的線索，其中一條藏著<b>密碼數字</b>。' : own)}</p></div></div>
      <ol class="gg-s">${GAME_STEPS.map(([i, t, d]) => `<li><b>${i} ${t}</b>：${d}</li>`).join('')}</ol>
      <p class="small" style="text-align:center">老師說開始，才會出現「開始密室逃脫」按鈕 👀</p>`; },
  agenda: () => `<div class="s-q">🎯 今天下課前，我能夠……</div><ol class="agd-s">${GOALS.map(g => `<li>${esc(g)}</li>`).join('')}</ol>`,
  join: () => teamBox(),
  statement: s => `<div class="s-q">${esc(s.q || '')}</div>${s.note ? `<p>${esc(s.note)}</p>` : ''}`,
  end: () => `<div class="wait">${['player', 'boy', 'girl'].map((k, i) => sprite(k, 80, 1, i)).join('')}<p class="s-q" style="text-align:center">恭喜你今天成功完成任務！<br>以後也要繼續減少生活中的剩食唷！</p></div>`,
  trash: () => { const t = st().tg || { phase: 'idle', i: -1 }; return studentView(t, menu(), M['tg' + t.i]); },
  vote: s => `<p style="font-weight:800">每一道菜選一個：</p>${menu().map((d, i) => `<div class="voterow"><b>${esc(d)}</b>${VOTE_OPTS.map((o, j) => `<button class="vbtn ${M[s.id]?.[i] === j ? 'on' : ''}" data-d="${i}" data-o="${j}">${o}</button>`).join('')}</div>`).join('')}`,
  reason: s => { const r = M[s.id] || {}; return `<p style="font-weight:800">1. 你覺得哪一道最容易被倒掉？</p><div class="chips">${menu().map((d, i) => `<button class="chip ${r.dish === i ? 'on' : ''}" data-dish="${i}">${esc(d)}</button>`).join('')}</div>
    <p style="font-weight:800;margin-top:12px">2. 為什麼？（可以選很多個）</p><div class="chips">${REASONS.map(t => `<button class="chip ${(r.reasons || []).includes(t) ? 'on' : ''}" data-r="${esc(t)}">${esc(t)}</button>`).join('')}</div>
    <div class="field"><label for="other">其他原因</label><input id="other" type="text" maxlength="40" value="${esc(r.other || '')}"></div>`; },
  think: s => `<div class="s-q">${esc(s.q)}</div>${kwUI(s, '寫下 1～3 個關鍵字（例如：堆肥、焚化爐）')}${(st().reveal || {})[s.id] ? '<h3 class="cl-h">☁️ 大家的想法</h3>' + cloudBox([], 'sm') : ''}`,
  pairs: () => `<div class="s-q">你是 <span class="hl">第 ${myG()} 組</span><br>夥伴：<span id="mates">${mates().map(esc).join('、') || '還沒有人'}</span></div>
    <div class="field"><label for="chg">選錯組了？在這裡改</label><select id="chg">${Array.from({ length: 15 }, (_, i) => `<option value="${i + 1}" ${i + 1 === myG() ? 'selected' : ''}>第 ${i + 1} 組</option>`).join('')}</select></div>`,
  roles: s => { const info = ROLE_INFO[me.role] || ROLE_INFO.A, tl = teamList();
    return `<div class="rolecard"><div class="rc-l">${me.role || 'A'}</div><div><b>你是 ${me.role || 'A'} 同學・${info.name}</b><p>看影片時，把「${esc(info.q)}」記在紙本偵探筆記上。</p></div></div>
      <p class="small">你們這組的分工：</p><div class="tmem">${tl.map(x => `<span class="${x.id === sid ? 'me' : ''}"><b>${x.role || '?'}</b>${esc(x.name)}・${(ROLE_INFO[x.role] || {}).name || ''}</span>`).join('')}</div>`; },
  video: s => { const c = st().clip || { cp: -1, phase: 'intro' }; const all = CLIP.cps.map((_, k) => M['clip' + k]);
    if (c.phase === 'ask' || c.phase === 'reveal') return newsView(c, M['clip' + c.cp], all);
    if (c.phase === 'done') return newsView(c, M['clip' + (CLIP.cps.length - 1)], all);
    const ri = ROLE_INFO[me.role]; return `<div class="s-q">${ri ? `${me.role} 同學（${ri.name}）：${esc(ri.q)}` : '看到什麼都記下來'}</div>
    <div style="display:flex;gap:8px"><input id="note" type="text" maxlength="20" placeholder="一次記一個，例如：清運車"><button class="btn" id="addNote">記下</button></div>
    <div class="chips" id="notes" style="margin-top:10px"></div>
    <p class="small" style="margin-top:12px">📺 影片看完後，這裡會出現問題，答對可以得到情報徽章！</p>${newsView({ phase: 'intro', cp: -1, done: c.done }, null, all).match(/<div class="nvs-badges">[\s\S]*?<\/div>/)?.[0] || ''}`; },
  share: s => `<div class="s-q">廚餘最後去了哪裡？如何被處理？</div><p class="small">你們這組記下的線索：</p><div class="chips" id="teamNotes"></div>${(st().reveal || {})[s.id] ? '<h3 class="cl-h">☁️ 全班的線索</h3>' + cloudBox([], 'sm') : ''}`,
  sort: s => `<p>依序點選卡片，排出廚餘處理的流程：</p><div class="sortslots" id="slots"></div><div class="sortcards" id="cards"></div>
    <div style="display:flex;gap:10px;margin-top:12px"><button class="btn alt" id="undo">退一步</button><button class="btn" id="send">送出</button></div><p id="sortMsg" style="font-weight:800;margin-top:8px"></p>`,
  data: s => `<span class="tag">${MOCK_NOTE}</span><table class="tbl" style="font-size:18px;margin:8px 0">${DATA_ROWS.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('')}</table>
    <div class="s-q">${DATA_Q[0]}</div><p>和夥伴小聲討論，等一下老師會請人說說看。</p><p class="small">想一想：${DATA_Q[1]}</p>`,
  game: () => `<div class="s-q">在清運車抵達前，解開兩道鎖、逃出廚餘場！<br><span class="small">和夥伴一起讀線索、做決定。各組的方法可以不一樣，只要說得出理由。</span></div>
    <button class="btn" id="play" style="width:100%;font-size:24px;min-height:70px">${GM?.escaped ? '再看一次我的紀錄' : GM ? '繼續遊戲 ▶︎' : '開始密室逃脫 ▶︎'}</button><div id="gstat" style="margin-top:10px"></div>`,
  proposal: () => `<div class="paper">📝 這一段寫在<b>紙本提案單</b>上，平板可以放旁邊參考。</div>
    <div class="paper" style="margin-top:10px">✅ 寫之前先講好：<b>兩關選一個</b>你們最想明天就做的方法。<br>⚠️ 遊戲只給前半句，這兩處要自己想：<b>由誰來做</b>（第 2 格）、<b>如果發生，我們可以＿＿</b>（第 3 格）。</div>
    <p style="font-weight:800">提案單三格的句型：</p>${PROP_FIELDS.map(f => `<div class="peerbox"><b>${f.t}</b><br>${esc(f.ph)}</div>`).join('')}
    <h3 class="cl-h">🎮 我們在遊戲裡的紀錄（可以抄進提案單）</h3><div id="myRec" class="peerbox"></div>`,
  compare: () => { const d = GM?.draft || {};
    return `<div class="paper">📝 拿出紙本提案單，和下面的參考草稿比一比，<b>在提案單上圈出一處</b>可以補上證據、寫清楚做法或補充困難的地方。</div>
    ${PROP_FIELDS.map(f => `<div class="peerbox"><b>${f.t}</b><br>${nl(d[f.k] || '（老師公布參考草稿後才看得到）')}</div>`).join('')}`; },
  show: () => { const sh = st().show || {};
    if (!sh.g) return waitBox('🎤 救援計畫發表會！<br>平板蓋起來，拿出你們的計畫書準備發表。');
    if (+sh.g === myG()) return waitBox('🎤 輪到你們了！<br>拿著計畫書站起來，30 秒說：<br>「我們發現＿＿，所以我們要＿＿！」');
    return waitBox(`🎤 第 ${sh.g} 組發表中<br>仔細聽，等一下幫他們拍拍手 👏`); },
  decorate: () => waitBox('🎨 在紙本提案單上畫插圖、寫一句標語！<br>平板先蓋起來放桌角。'),
  peer: () => { const pg = partnerGroup(myG(), allGroups());
    return `<div class="paper">🤝 ${pg ? `和 <b class="hl">第 ${pg} 組</b>` : '和老師安排的組別'}交換紙本提案單，用<b>便利貼</b>寫下：</div>
    <div class="peerbox"><b>① 一個問題</b><br>${PEER_Q.slice(0, 2).map(esc).join('<br>')}</div><div class="peerbox"><b>② 一個建議</b><br>我覺得提案可以這樣改善⋯</div>
    <p class="small" style="text-align:center">寫好貼在對方的提案單上。平板先蓋起來放桌角。</p>`; },
  revise: () => `<div class="paper">✏️ 看看別組貼的便利貼，選一張來修改紙本提案單（用另一種顏色的筆）。<br>🎨 改好後：一人畫插圖、一人寫一句標語，等一下要上台發表！</div>
    <div class="s-q">我們把＿＿＿改成＿＿＿，因為＿＿＿。</div><p class="small" style="text-align:center">寫在提案單旁邊。平板先蓋起來放桌角。</p>`,
  exit: s => { const r = M[s.id] || {}; return `<div class="s-q">下次吃營養午餐時，我可以＿＿。這樣能減少廚餘，因為＿＿。</div>
    <div class="field"><label for="can">下次吃營養午餐時，我可以⋯</label><input id="can" type="text" maxlength="40" value="${esc(r.can || '')}" placeholder="例如：先盛半碗，不夠再添"></div>
    <div class="field"><label for="why">這樣能減少廚餘，因為⋯</label><input id="why" type="text" maxlength="60" value="${esc(r.why || '')}"></div>${(st().reveal || {})[s.id] ? '<h3 class="cl-h">☁️ 大家的任務卡</h3>' + cloudBox([], 'sm') : ''}`; },
  tf: () => { const t = st().tf || {}, i = t.i || 0, q = TF[i], a = M.tf?.[i]?.[sid];
    return `<p class="small">第 ${i + 1} / ${TF.length} 題</p><div class="s-q">${esc(q.q)}</div><div class="tfbtns"><button data-a="1" class="${a === true ? 'on' : ''}" aria-label="對">⭕</button><button data-a="0" class="${a === false ? 'on' : ''}" aria-label="錯">❌</button></div>
    ${t.show ? `<p class="s-q ${a === q.a ? 'res-ok' : 'res-no'}">${a === undefined ? '沒有作答' : a === q.a ? '答對了！+12 分' : '再想想～ +2 分'}　正確答案：${q.a ? '⭕' : '❌'}<br><span style="color:var(--ink);font-weight:600">${esc(q.why)}</span></p>` : ''}`; },
  self: s => `${SELF.map((q, i) => `<div class="peerbox"><b>${i + 1}. ${esc(q)}</b><div class="chips" style="margin-top:8px">${[[1, '我可以做到'], [2, '我還需要提示']].map(([v, t]) => `<button class="chip ${M[s.id]?.[i] === v ? 'on' : ''}" data-i="${i}" data-v="${v}">${t}</button>`).join('')}</div></div>`).join('')}`,
};

// ---------- 互動綁定 ----------
const onText = (sel, fn) => { const e = $(sel); if (!e) return; const d = debounce(() => { fn(e.value); e._dirty = false; savedNote(); }, 500); e.addEventListener('input', () => { e._dirty = true; d(); }); };
const bind = {
  poster: () => { for (const x of POSTER) onText('#ps_' + x.k, t => db.set(`${P()}/resp/poster/${sid}/${x.k}`, t)); },
  coshare: () => { const b = $('#csDone'); if (b) b.onclick = () => { const d = !!(RESP.coshare || {})[sid]; db.set(`${P()}/resp/coshare/${sid}`, d ? null : true); }; },
  film: () => { const k = myBig(), path = `${P()}/resp/film/${k}`;
    $$('[data-tpl]').forEach(b => b.onclick = () => { const j = +b.dataset.tpl; db.set(path + '/tpl', j); $$('[data-tpl]').forEach(x => x.classList.toggle('on', x === b)); $('#tplHint').textContent = FILM_TPL[j][2]; });
    for (const x of FILM) onText('#fm_' + x.k, t => db.set(`${path}/${x.k}`, t)); },
  story: s => $$('.sts-opts .opt').forEach(b => b.onclick = () => { if ((st().reveal || {})[s.id]) return; save(s.id, +b.dataset.j); $$('.sts-opts .opt').forEach(x => x.classList.toggle('on', x === b)); }),
  _clip: () => {
    const c = st().clip || {}; if (c.phase === 'ask') { sfx('select', .5); navigator.vibrate?.(80); }
    if (c.phase === 'reveal') { const cp = CLIP.cps[c.cp]; if (cp && M['clip' + c.cp] === cp.a) sfx('win', .4); }
    $$('.nvs-opts .opt').forEach(b => b.onclick = () => {
      const cc = st().clip || {}; if (cc.phase !== 'ask') return; const j = +b.dataset.j;
      M['clip' + cc.cp] = j; db.set(`${P()}/resp/clip/${cc.cp}/${sid}`, j); sfx('select', .3);
      $$('.nvs-opts .opt').forEach(x => x.classList.toggle('on', x === b));
    });
    const send = $('#nvSend');
    if (send) send.onclick = () => { const cc = st().clip || {}, t = $('#nvAns').value.trim(); if (!t) return; M['clip' + cc.cp] = t; db.set(`${P()}/resp/clip/${cc.cp}/${sid}`, t); send.textContent = '✔︎ 已送出，可以再修改'; sfx('confirm', .4); };
  },
  trash: () => {
    const t = st().tg || {}; if (t.phase === 'boom') { sfx('alarm', .4); navigator.vibrate?.([200, 80, 400]); }
    if (t.phase === 'result' && t.res?.[t.i] === 'dump') navigator.vibrate?.(120);
    $$('.tgs-btns button').forEach(b => b.onclick = () => {
      const tt = st().tg || {}; if (tt.phase !== 'vote') return; const v = +b.dataset.v;
      M['tg' + tt.i] = v; db.set(`${P()}/resp/tg/${tt.i}/${sid}`, v); sfx('select', .4);
      $$('.tgs-btns button').forEach(x => x.classList.toggle('on', x === b));
    });
  },
  vote: s => $$('.vbtn').forEach(b => b.onclick = () => { const v = { ...(M[s.id] || {}) }; v[b.dataset.d] = +b.dataset.o; save(s.id, v); sfx('select', .3); $$(`.vbtn[data-d="${b.dataset.d}"]`).forEach(x => x.classList.toggle('on', x === b)); savedNote(); }),
  reason: s => {
    const cur = () => ({ ...(M[s.id] || {}) });
    $$('[data-dish]').forEach(b => b.onclick = () => { const v = cur(); v.dish = +b.dataset.dish; save(s.id, v); $$('[data-dish]').forEach(x => x.classList.toggle('on', x === b)); savedNote(); });
    $$('[data-r]').forEach(b => b.onclick = () => { const v = cur(), set = new Set(v.reasons || []); set.has(b.dataset.r) ? set.delete(b.dataset.r) : set.add(b.dataset.r); v.reasons = [...set]; save(s.id, v); b.classList.toggle('on'); savedNote(); });
    onText('#other', t => { const v = cur(); v.other = t; save(s.id, v); });
  },
  think: s => kwBind(s),
  pairs: () => { $('#chg').onchange = e => db.update(`${P()}/students/${sid}`, { group: +e.target.value }); },
  video: s => {
    const c = st().clip || {}; if (c.phase === 'ask' || c.phase === 'reveal') return bind._clip(); if (c.phase === 'done') return;
    const add = () => { const i = $('#note'), t = i.value.trim(); if (!t) return; const v = { ...(M[s.id] || {}) }; v['n' + Date.now()] = t; save(s.id, v); i.value = ''; drawNotes(s); sfx('clue', .3); };
    $('#addNote').onclick = add; $('#note').onkeydown = e => { if (e.key === 'Enter') add(); };
    drawNotes(s);
  },
  sort: s => {
    let order = Array.isArray(M[s.id]) ? [...M[s.id]] : [];
    const deck = [...FLOW].sort((a, b) => hashStr(a + sid) - hashStr(b + sid));
    const draw = () => {
      const rv = !!(st().reveal || {})[s.id], sent = Array.isArray(M[s.id]) && M[s.id].length === FLOW.length;
      $('#slots').innerHTML = FLOW.map((f, i) => `<div class="${order[i] ? 'f' : ''} ${rv && order[i] ? (order[i] === f ? 'ok' : 'bad') : ''}">${order[i] ? `${i + 1}. ${esc(order[i])}` : i + 1}</div>`).join('');
      $('#cards').innerHTML = deck.map(f => `<button ${order.includes(f) || (rv && sent) ? 'disabled' : ''} data-f="${esc(f)}">${esc(f)}</button>`).join('');
      $$('#cards button').forEach(b => b.onclick = () => { if (order.length < FLOW.length) { order.push(b.dataset.f); sfx('select', .3); draw(); } });
      $('#send').disabled = order.length < FLOW.length || (rv && sent); $('#undo').disabled = rv && sent;
      $('#sortMsg').textContent = rv ? (sent ? `排對了 ${order.filter((x, i) => x === FLOW[i]).length} / ${FLOW.length} 個！綠色是對的位置。` : '老師公布答案囉！') : sent ? '✔︎ 已送出，等老師公布答案' : '';
    };
    $('#undo').onclick = () => { order.pop(); draw(); };
    $('#send').onclick = () => { save(s.id, order); sfx('confirm', .4); draw(); };
    draw();
  },
  game: () => { $('#play').onclick = openGame; gameStat(); },
  proposal: () => { const r = $('#myRec'); if (r) r.innerHTML = recHTML(); },
  exit: s => { const up = () => save(s.id, { can: $('#can').value, why: $('#why').value }); onText('#can', up); onText('#why', up); },
  tf: () => $$('.tfbtns button').forEach(b => b.onclick = () => {
    if ((st().tf || {}).show) return; const i = (st().tf || {}).i || 0, a = b.dataset.a === '1';
    M.tf = M.tf || {}; M.tf[i] = { ...(M.tf[i] || {}), [sid]: a }; db.set(`${P()}/resp/tf/${i}/${sid}`, a);
    $$('.tfbtns button').forEach(x => x.classList.toggle('on', x === b)); sfx('select', .3);
  }),
  self: s => $$('[data-v]').forEach(b => b.onclick = () => { const v = { ...(M[s.id] || {}) }; v[b.dataset.i] = +b.dataset.v; save(s.id, v); $$(`[data-i="${b.dataset.i}"]`).forEach(x => x.classList.toggle('on', x === b)); savedNote(); }),
};

function bindProposal() {
  for (const f of PROP_FIELDS) onText('#p_' + f.k, t => db.update(`${P()}/group/${myG()}/proposal`, { [f.k]: t, ['by_' + f.k]: me.name }));
  const r = $('#myRec'); if (r) r.innerHTML = recHTML();
}
function recHTML() {
  if (!GM || !GM.rec) return '<p>還沒有遊戲紀錄。</p>';
  return [1, 2].map(l => { const r = GM.rec[l]; return r ? `<p><b>第${l === 1 ? '一' : '二'}關</b>：我們想先${esc(r.choice)}。可能會遇到${esc(r.diff || '＿＿')}。${r.extra ? '想多吃的同學：' + esc(r.extra) : ''}</p>` : ''; }).join('');
}
function drawNotes(s) {
  const v = M[s.id] || {};
  $('#notes').innerHTML = ents(v).map(([k, t]) => `<button class="chip" data-k="${k}" aria-label="刪除 ${esc(t)}">${esc(t)} ✕</button>`).join('') || '<span class="small">還沒有筆記</span>';
  $$('#notes [data-k]').forEach(b => b.onclick = () => { const n = { ...(M[s.id] || {}) }; delete n[b.dataset.k]; save(s.id, n); drawNotes(s); });
}

// 資料更新時，只更新會變的地方（不打斷正在輸入的人）
const setIfIdle = (sel, v) => { const e = $(sel); if (e && !e._dirty && document.activeElement !== e && e.value !== (v || '')) e.value = v || ''; };
const live = {
  film: () => { const f = (RESP.film || {})[myBig()] || {}; for (const x of FILM) setIfIdle('#fm_' + x.k, f[x.k] || '');
    $$('[data-tpl]').forEach(b => b.classList.toggle('on', +b.dataset.tpl === f.tpl)); const h = $('#tplHint'); if (h && f.tpl != null) h.textContent = FILM_TPL[f.tpl][2]; },
  join: s => { const b = $('#body'); if (b) b.innerHTML = V.join(s); },
  roles: s => { const b = $('#body'); if (b) b.innerHTML = V.roles(s); },
  pairs: () => { const m = $('#mates'); if (m) m.textContent = mates().join('、') || '還沒有人'; },
  proposal: () => { const p = group(myG()).proposal || {}; for (const f of PROP_FIELDS) setIfIdle('#p_' + f.k, p[f.k]); },
  revise: () => { const p = group(myG()).proposal || {}, r = group(myG()).revise || {}; for (const f of PROP_FIELDS) setIfIdle('#p_' + f.k, p[f.k]); setIfIdle('#rFrom', r.from); setIfIdle('#rTo', r.to); setIfIdle('#rWhy', r.why); },
  decorate: () => { const p = group(myG()).proposal || {}; setIfIdle('#slogan', p.slogan);
    const cv = $('#cv'); if (cv && p.img && !cv._busy && cv._img !== p.img) { cv._img = p.img; const im = new Image(); im.onload = () => cv.getContext('2d').drawImage(im, 0, 0, 640, 400); im.src = p.img; } },
  peer: () => { const pg = partnerGroup(myG(), allGroups()); if (!pg) return; const f = group(pg).feedback?.[myG()] || {}; setIfIdle('#ask', f.ask); setIfIdle('#tip', f.tip); $$('[data-q]').forEach(x => x.classList.toggle('on', x.dataset.q === f.q)); },
  share: () => {
    const el = $('#teamNotes'); if (!el) return;
    const ids = ents(ROOM.students).filter(([, s]) => +s.group === myG()).map(([id]) => id);
    Promise.all(ids.map(id => db.get(`${P()}/resp/video/${id}`))).then(rs => { el.innerHTML = rs.flatMap(r => vals(r)).map(t => `<span class="chip">${esc(t)}</span>`).join('') || '<span class="small">你們這組還沒有筆記</span>'; });
  },
  game: () => gameStat(),
};




// ---------- 遊戲（嵌入） ----------
const frame = $('#game');
let gameOpen = false, gameLoaded = false;
async function openGame() {
  if (!gameLoaded) {
    const u = new URL('game.html', location.href); u.search = '';
    u.searchParams.set('embed', '1'); u.searchParams.set('name', me.name); u.searchParams.set('group', me.group); u.searchParams.set('min', ROOM.meta.gameMin || 12);
    const n = teamList().length; if (me.role && n >= 2) { u.searchParams.set('role', me.role); u.searchParams.set('n', n); } u.searchParams.set('room', code);
    frame.src = u.href; gameLoaded = true;
  }
  frame.classList.remove('hidden'); gameOpen = true; updGameBtn(); postToGame();
}
function hideGame() { if (!gameOpen) return; frame.classList.add('hidden'); gameOpen = false; updGameBtn(); }
function updGameBtn() {
  const b = $('#backGame'), active = gameLoaded && !(GM && (GM.escaped || GM.timeUp) && !gameOpen);
  b.classList.toggle('hidden', !gameLoaded || !active && !gameOpen);
  b.textContent = gameOpen ? '看簡報' : '回到遊戲';
}
$('#backGame').onclick = () => gameOpen ? hideGame() : openGame();
function postToGame() {
  if (!gameLoaded || !frame.contentWindow) return;
  const w = frame.contentWindow;
  db.get(`${P()}/resp/tg`).then(r => { const v = menu().map((dish, i) => { const t = tally(r || {}, i); return { dish, dump: t.dis, n: t.like + t.dis }; }).filter(d => d.n).sort((a, b) => b.dump - a.dump); w.postMessage({ src: 'fwdeck', event: 'votes', data: v }, '*'); });
  w.postMessage({ src: 'fwdeck', event: 'reveal', data: !!(st().reveal || {}).draft || slide().kind === 'compare' }, '*');
}
frame.addEventListener('load', () => setTimeout(postToGame, 500));
addEventListener('message', e => {
  const m = e.data; if (!m || m.src !== 'fwgame' || e.source !== frame.contentWindow) return;
  if (m.event === 'progress') { GM = { ...m.data, at: Date.now() }; db.set(`${P()}/game/${sid}`, GM); gameStat(); }
  if (m.event === 'record') sfx('key', .4);
  if (m.event === 'close') { hideGame(); }
  if (m.event === 'start') postToGame();
  updGameBtn();
});
function gameStat() {
  const el = $('#gstat'); if (!el) return;
  if (!GM) { el.innerHTML = ''; return; }
  const c = (GM.clues || []).filter(x => x !== 'cv').length, u = GM.unlocked || {};
  el.innerHTML = `<div class="peerbox">線索 ${c}/8　｜　第一道鎖 ${u[1] ? '✅' : '🔒'}　｜　第二道鎖 ${u[2] ? '✅' : '🔒'}　｜　${GM.escaped ? '🎉 已逃出' : GM.timeUp ? '⏰ 時間到' : '進行中'}</div>${recHTML()}`;
  const p = $('#play'); if (p) p.textContent = GM.escaped || GM.timeUp ? '再看一次我的紀錄' : '繼續遊戲 ▶︎';
}

// ---------- 關鍵字輸入（給文字雲用） ----------
function kwList(v) { return v && typeof v === 'object' ? v : (v ? { a: v } : {}); }
function kwUI(s, ph) {
  return `<div style="display:flex;gap:8px;margin-top:8px"><input id="kw" type="text" maxlength="12" placeholder="${esc(ph)}"><button class="btn" id="kwAdd">加入</button></div>
    <div class="chips" id="kwChips" style="margin-top:10px"></div><p class="small">一次寫一個詞，最多 3 個，按 ✕ 可以刪掉。</p>`;
}
function kwBind(s) {
  const draw = () => { const v = kwList(M[s.id]); $('#kwChips').innerHTML = ents(v).map(([k, t]) => `<button class="chip on" data-k="${k}">${esc(t)} ✕</button>`).join('') || '<span class="small">還沒有關鍵字</span>';
    $$('#kwChips [data-k]').forEach(b => b.onclick = () => { const n = { ...kwList(M[s.id]) }; delete n[b.dataset.k]; save(s.id, Object.keys(n).length ? n : null); draw(); }); $('#kwAdd').disabled = Object.keys(v).length >= 3; };
  const add = () => { const i = $('#kw'), t = i.value.trim(); if (!t) return; const n = { ...kwList(M[s.id]) }; if (Object.keys(n).length >= 3) return; n['k' + Date.now()] = t; save(s.id, n); i.value = ''; sfx('select', .3); draw(); };
  $('#kwAdd').onclick = add; $('#kw').onkeydown = e => { if (e.key === 'Enter') add(); };
  draw();
}
// 老師按「看文字雲」後，學生平板也看得到全班的文字雲
let cloudOff = null;
function watchCloud(s) {
  if (cloudOff) { cloudOff(); cloudOff = null; }
  const el = $('#card .cloud'); if (!el) return;
  const src = s.kind === 'share' ? 'video' : s.id;
  cloudOff = db.on(`${P()}/resp/${src}`, v => {
    const list = s.kind === 'exit' ? vals(v).map(x => x && x.can) : flatAnswers(v);
    const box = $('#card .cloud'); if (!box) return; box.dataset.words = JSON.stringify(cloudData(list)); layoutClouds($('#card'));
  });
}
