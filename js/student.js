import { connectDB } from './db.js';
import { $, $$, esc, nl, QS, vals, ents, myId, debounce, sprite, kidFor, hashStr, sfx, partnerGroup, voteSummary, fmtTime, cloudData, flatAnswers, cloudBox, layoutClouds } from './common.js';
import { studentView, tally } from './trashgame.js';
import { studentView as newsView, CLIP } from './newsclip.js';
import { SLIDES, DEFAULT_MENU, VOTE_OPTS, REASONS, FLOW, MOCK_NOTE, TF, PROP_FIELDS, PEER_Q, SELF, DATA_ROWS, DATA_Q, MISSIONS } from './content.js';

const db = await connectDB();
const sid = myId(db.mode === 'local');
let code = (QS.get('room') || '').toUpperCase(), me = null, off = 0;
let ROOM = { state: {}, meta: {}, students: {}, group: {} }, GM = null, M = {}, key = '', curId = '';
const P = () => `rooms/${code}`;
const now = () => Date.now() + off;
db.on('.info/serverTimeOffset', v => off = v || 0);

// ---------- 加入 ----------
$('#jGroup').innerHTML = '<option value="">請選擇</option>' + Array.from({ length: 15 }, (_, i) => `<option value="${i + 1}">第 ${i + 1} 組</option>`).join('');
$('#jRoom').value = code;
try { const j = JSON.parse(localStorage.getItem('fwdeck-me') || 'null'); if (j) { $('#jName').value = j.name || ''; $('#jGroup').value = j.group || ''; } } catch (e) {}
$('#jNext').onclick = async () => {
  const r = $('#jRoom').value.trim().toUpperCase(), n = $('#jName').value.trim(), g = $('#jGroup').value;
  if (!r) return err('請輸入課堂代碼'); if (!n) return err('請輸入你的名字'); if (!g) return err('請選擇組別');
  $('#jNext').disabled = true; const meta = await db.get(`rooms/${r}/meta`); $('#jNext').disabled = false;
  if (!meta) return err('找不到這個課堂代碼，請再確認一次');
  code = r; me = { name: n, group: +g };
  document.activeElement?.blur(); scrollTo(0, 0);
  $('#jConfText').innerHTML = `確認一下 👀<br>姓名：<span class="hl">${esc(n)}</span><br>組別：<span class="hl">第 ${g} 組</span><br>課堂：${r}`;
  $('#jForm').classList.add('hidden'); $('#jConf').classList.remove('hidden');
};
const err = t => { $('#jErr').textContent = t; };
$('#jBack').onclick = () => { $('#jConf').classList.add('hidden'); $('#jForm').classList.remove('hidden'); };
$('#jGo').onclick = async () => {
  await db.update(`${P()}/students/${sid}`, { name: me.name, group: me.group, joined: Date.now() });
  try { localStorage.setItem('fwdeck-me', JSON.stringify(me)); (db.mode === 'local' ? sessionStorage : localStorage).setItem('fwdeck-room', code); } catch (e) {}
  sfx('confirm'); enter();
};
// 重新整理時自動回到課堂
(async () => {
  let saved = null; try { saved = (db.mode === 'local' ? sessionStorage : localStorage).getItem('fwdeck-room'); } catch (e) {}
  const c = code || saved; if (!c) return;
  const s = await db.get(`rooms/${c}/students/${sid}`);
  if (s && s.name) { code = c; me = { name: s.name, group: s.group }; enter(); }
})();

function enter() {
  $('#join').classList.add('hidden'); $('#app').classList.remove('hidden');
  db.on(P() + '/state', v => { ROOM.state = v || {}; changed(); });
  db.on(P() + '/meta', v => { ROOM.meta = v || {}; changed(); });
  db.on(P() + '/students', v => { ROOM.students = v || {}; const m = (v || {})[sid]; if (m) me = { name: m.name, group: m.group }; changed(); });
  db.on(P() + '/group', v => { ROOM.group = v || {}; changed(); });
  db.on(`${P()}/game/${sid}`, v => { GM = v; });
  setInterval(tick, 500);
}

// ---------- 共用 ----------
const st = () => ROOM.state || {};
const slide = () => SLIDES[Math.min(SLIDES.length - 1, Math.max(0, st().slide || 0))];
const menu = () => ROOM.meta.menu || DEFAULT_MENU;
const myG = () => +me?.group || 0;
const group = g => (ROOM.group || {})[g] || {};
const allGroups = () => vals(ROOM.students).map(s => +s.group).filter(Boolean);
const mates = () => ents(ROOM.students).filter(([id, s]) => +s.group === myG() && id !== sid).map(([, s]) => s.name);
const save = (id, v) => { M[id] = v; return db.set(`${P()}/resp/${id}/${sid}`, v); };
const savedNote = () => { const n = $('#savedNote'); if (n) { n.textContent = '✔︎ 已儲存'; clearTimeout(n._t); n._t = setTimeout(() => n.textContent = '', 1500); } };

function tick() {
  const t = st().timer, el = $('#tm');
  if (!t) { el.classList.add('hidden'); return; }
  const left = (t.end - now()) / 1000; el.classList.remove('hidden');
  el.textContent = left > 0 ? '⏱ ' + fmtTime(left) : '⏰ 時間到';
}

async function changed() {
  if (!me) return;
  const s = slide(), r = st().reveal || {}, tf = st().tf || {};
  $('#who').textContent = `${me.name}｜第 ${me.group} 組`;
  $('#pg').textContent = `${(st().slide || 0) + 1}/${SLIDES.length}`;
  $('#mis').textContent = s.mission ? `🍙 ${MISSIONS[s.mission]}` : '';
  const k = [s.id, r[s.id] ? 1 : 0, s.kind === 'tf' ? `${tf.i || 0}-${tf.show ? 1 : 0}` : '', s.kind === 'peer' ? partnerGroup(myG(), allGroups()) : '', s.kind === 'trash' ? `${st().tg?.i}-${st().tg?.phase}` : '', s.kind === 'video' ? `${st().clip?.cp}-${st().clip?.phase}` : '', myG()].join('|');
  postToGame();
  if (k === key) { live[s.kind]?.(s); return; }
  key = k;
  if (s.kind === 'trash') { const t = st().tg || {}; if (t.i >= 0 && !(('tg' + t.i) in M)) M['tg' + t.i] = await db.get(`${P()}/resp/tg/${t.i}/${sid}`); }
  if (s.kind === 'video' && !('roles' in M)) M.roles = await db.get(`${P()}/resp/roles/${sid}`);
  if (s.kind === 'video') for (let k = 0; k < CLIP.cps.length; k++) if (!(('clip' + k) in M)) M['clip' + k] = await db.get(`${P()}/resp/clip/${k}/${sid}`);
  if (curId !== s.id) { curId = s.id; if (!(s.id in M)) M[s.id] = await db.get(`${P()}/resp/${s.id}/${sid}`); if (s.kind === 'tf' && !('tf' in M)) M.tf = await db.get(`${P()}/resp/tf`); hideGame(); }
  const card = $('#card');
  card.innerHTML = `${s.act ? `<span class="tag">${esc(s.act)}${s.e ? '｜' + esc(s.e) : ''}</span>` : ''}<h2>${esc(s.title)}</h2>${s.sub ? `<p class="small">${esc(s.sub)}</p>` : ''}<div id="body">${(V[s.kind] || V.statement)(s)}</div><p id="savedNote" class="saved" aria-live="polite"></p>`;
  bind[s.kind]?.(s); live[s.kind]?.(s);
  watchCloud(s);
  scrollTo(0, 0);
}

const waitBox = (t = '請看前面的大螢幕 👀') => `<div class="wait">${sprite(kidFor(hashStr(sid)), 96, 1, 0)}<p class="s-q" style="text-align:center">${t}</p></div>`;
const ta = (id, ph, v = '', rows = 3) => `<textarea id="${id}" rows="${rows}" placeholder="${esc(ph)}">${esc(v || '')}</textarea>`;

// ---------- 每一頁的畫面 ----------
const V = {
  story: s => { const on = !!(st().reveal || {})[s.id], mine = M[s.id];
    if (!s.q) return `<div class="sts"><img class="sts-face" src="story/${s.lines[s.lines.length - 1].f}.png" alt="剩結食"><div class="sts-bubble">${s.lines.map(l => esc(l.t)).join('<br>')}</div><div class="sts-mission"><small>📜 新任務</small>${esc(MISSIONS[s.m])}</div></div>`;
    if (on) return `<div class="sts"><img class="sts-face" src="story/${s.after.f}.png" alt="剩結食"><div class="sts-bubble">👀 剩結食在大螢幕上公布大家的答案了，抬頭看看！</div>
      <p class="small">你選的是：<b class="hl">${mine != null ? esc(s.opts[mine]) : '（沒有作答）'}</b></p><div class="sts-mission"><small>${s.m === 7 ? '🎉' : '📜 新任務'}</small>${esc(MISSIONS[s.m])}</div></div>`;
    return `<div class="sts"><img class="sts-face" src="story/${s.lines[s.lines.length - 1].f}.png" alt="剩結食"><div class="sts-bubble"><b>剩結食：</b>${esc(s.lines[s.lines.length - 1].t)}</div>
      <div class="s-q">${esc(s.q)}</div><div class="sts-opts">${s.opts.map((o, j) => `<button class="opt ${mine === j ? 'on' : ''}" data-j="${j}">${esc(o)}</button>`).join('')}</div>
      <p class="small" style="text-align:center">老師揭曉前都可以改，答案會出現在大螢幕上</p></div>`; },
  cover: () => waitBox('準備好了嗎？老師要開始囉！'),
  join: () => waitBox(`你已經加入了！夥伴：${mates().map(esc).join('、') || '還沒有人選你的組'}`),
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
  roles: s => `<p>兩人一組，一人選一個任務：</p>${[[1, 'A 同學', '這些廚餘經過了哪些地方？'], [2, 'B 同學', '是誰或什麼機器在處理這些廚餘？']].map(([k, p, q]) => `<button class="opt ${M[s.id] === k ? 'on' : ''}" data-k="${k}"><b>${p}</b>｜${q}</button>`).join('')}`,
  video: s => { const c = st().clip || { cp: -1, phase: 'intro' }; const all = CLIP.cps.map((_, k) => M['clip' + k]);
    if (c.phase === 'ask' || c.phase === 'reveal') return newsView(c, M['clip' + c.cp], all);
    if (c.phase === 'done') return newsView(c, M['clip' + (CLIP.cps.length - 1)], all);
    const role = M.roles ?? null; return `<div class="s-q">${role === 2 ? 'B 同學：是誰或什麼機器在處理這些廚餘？' : role === 1 ? 'A 同學：這些廚餘經過了哪些地方？' : '（還沒選任務也沒關係，看到什麼都記下來）'}</div>
    <div style="display:flex;gap:8px"><input id="note" type="text" maxlength="20" placeholder="一次記一個，例如：清運車"><button class="btn" id="addNote">記下</button></div>
    <div class="chips" id="notes" style="margin-top:10px"></div>
    <p class="small" style="margin-top:12px">📺 影片看完後，這裡會出現問題，答對可以得到情報徽章！</p>${newsView({ phase: 'intro', cp: -1, done: c.done }, null, all).match(/<div class="nvs-badges">[\s\S]*?<\/div>/)?.[0] || ''}`; },
  share: s => `<div class="s-q">廚餘最後去了哪裡？如何被處理？</div><p class="small">你們這組記下的線索：</p><div class="chips" id="teamNotes"></div>${(st().reveal || {})[s.id] ? '<h3 class="cl-h">☁️ 全班的線索</h3>' + cloudBox([], 'sm') : ''}`,
  sort: s => `<p>依序點選卡片，排出廚餘處理的流程：</p><div class="sortslots" id="slots"></div><div class="sortcards" id="cards"></div>
    <div style="display:flex;gap:10px;margin-top:12px"><button class="btn alt" id="undo">退一步</button><button class="btn" id="send">送出</button></div><p id="sortMsg" style="font-weight:800;margin-top:8px"></p>`,
  data: s => `<span class="tag">${MOCK_NOTE}</span><table class="tbl" style="font-size:18px;margin:8px 0">${DATA_ROWS.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('')}</table>
    <div class="s-q">${DATA_Q[0]}</div><div class="field"><label for="ans">從資料中，你看到什麼？</label>${ta('ans', '我看到⋯，所以⋯', M[s.id])}</div><p class="small">想一想：${DATA_Q[1]}</p>`,
  game: () => `<div class="s-q">在清運車抵達前，解開兩道鎖、逃出廚餘場！<br><span class="small">和夥伴一起讀線索、做決定。各組的方法可以不一樣，只要說得出理由。</span></div>
    <button class="btn" id="play" style="width:100%;font-size:24px;min-height:70px">${GM?.escaped ? '再看一次我的紀錄' : GM ? '繼續遊戲 ▶︎' : '開始密室逃脫 ▶︎'}</button><div id="gstat" style="margin-top:10px"></div>`,
  proposal: () => `<p>和夥伴一起完成提案初稿（兩台平板會同步，<b>一人寫一格</b>比較不會打架）：</p>
    ${PROP_FIELDS.map(f => `<div class="pfield"><h3>${f.t}</h3>${ta('p_' + f.k, f.ph, group(myG()).proposal?.[f.k], 3)}</div>`).join('')}
    <details style="margin-top:8px"><summary style="font-weight:800;cursor:pointer">看我在遊戲裡的紀錄</summary><div id="myRec" class="small"></div></details>`,
  compare: () => { const d = GM?.draft || {}, p = group(myG()).proposal || {};
    return `<p>左邊是你們寫的初稿，右邊是網站整理的參考草稿。<b>圈出一處</b>可以補上證據、寫清楚做法或補充困難的地方。</p>
    ${PROP_FIELDS.map(f => `<div class="peerbox"><b>${f.t}</b><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:6px"><div><span class="tag">我們的初稿</span><br>${nl(p[f.k] || '（空白）')}</div><div><span class="tag" style="background:var(--blue)">參考草稿</span><br>${nl(d[f.k] || '（還沒有遊戲紀錄）')}</div></div></div>`).join('')}
    <p style="font-weight:800">我們要改進的是：</p><div class="chips">${PROP_FIELDS.map(f => `<button class="chip" data-f="${esc(f.t.slice(3))}">${esc(f.t.slice(3))}</button>`).join('')}</div>
    <div class="field"><label for="cmp">要補上什麼？</label>${ta('cmp', '我們可以補上⋯', group(myG()).compare?.[sid]?.note, 2)}</div>`; },
  decorate: () => { const p = group(myG()).proposal || {};
    return `<div class="field"><label for="slogan">一句標語</label><input id="slogan" type="text" maxlength="20" value="${esc(p.slogan || '')}" placeholder="例如：吃多少盛多少，剩食變更少"></div>
    <div class="pal" id="pal">${['#2b1d14', '#d9452f', '#3c9a4a', '#3a6fb0', '#ffb300', '#ffffff'].map((c, i) => `<button style="background:${c}" data-c="${c}" class="${i ? '' : 'on'}" aria-label="${i === 5 ? '橡皮擦' : '顏色'}"></button>`).join('')}<button class="btn sm alt" id="clr">清空</button></div>
    <div class="drawwrap"><canvas id="cv" width="640" height="400"></canvas></div><p class="small">兩台平板看的是同一張圖，建議一人畫圖、一人寫標語。</p>`; },
  peer: () => { const pg = partnerGroup(myG(), allGroups()); if (!pg) return waitBox('還沒有相鄰的組別可以互看，請等老師安排。');
    const p = group(pg).proposal || {}, f = group(pg).feedback?.[myG()] || {};
    return `<p>你們要看的是 <span class="hl">第 ${pg} 組</span> 的提案：</p><div class="peerbox">${PROP_FIELDS.map(x => `<b>${x.t}</b><p>${nl(p[x.k] || '（空白）')}</p>`).join('')}${p.slogan ? `<p class="hl">「${esc(p.slogan)}」</p>` : ''}${p.img ? `<img src="${p.img}" style="width:60%;border:3px solid var(--ink)" alt="插圖">` : ''}</div>
    <p style="font-weight:800">選一個問題問他們：</p><div class="chips">${PEER_Q.slice(0, 2).map(q => `<button class="chip ${f.q === q ? 'on' : ''}" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>
    <div class="field"><label for="ask">把問題寫完整</label>${ta('ask', '你們小組是根據⋯', f.ask, 2)}</div>
    <div class="field"><label for="tip">我覺得提案可以這樣改善⋯</label>${ta('tip', '建議你們⋯', f.tip, 2)}</div>`; },
  revise: () => { const r = group(myG()).revise || {}, fb = ents(group(myG()).feedback);
    return `<p style="font-weight:800">別組給你們的回饋：</p>${fb.length ? fb.map(([g, f]) => `<div class="peerbox"><b>第 ${g} 組</b>：${esc(f.q || '')}<br>${nl(f.ask || '')}${f.tip ? `<br>💡 ${nl(f.tip)}` : ''}</div>`).join('') : '<p class="small">還沒收到回饋，可以先口頭討論。</p>'}
    <p style="font-weight:800;margin-top:10px">選一則回饋，修改提案：</p>
    <div class="field"><label for="rFrom">我們把⋯</label><input id="rFrom" type="text" maxlength="40" value="${esc(r.from || '')}"></div>
    <div class="field"><label for="rTo">改成⋯</label><input id="rTo" type="text" maxlength="40" value="${esc(r.to || '')}"></div>
    <div class="field"><label for="rWhy">因為⋯</label><input id="rWhy" type="text" maxlength="60" value="${esc(r.why || '')}"></div>
    <details><summary style="font-weight:800;cursor:pointer">直接修改提案內容</summary>${PROP_FIELDS.map(f => `<div class="pfield"><h3>${f.t}</h3>${ta('p_' + f.k, f.ph, group(myG()).proposal?.[f.k], 3)}</div>`).join('')}</details>`; },
  exit: s => { const r = M[s.id] || {}; return `<div class="s-q">下次吃營養午餐時，我可以＿＿。這樣能減少廚餘，因為＿＿。</div>
    <div class="field"><label for="can">下次吃營養午餐時，我可以⋯</label><input id="can" type="text" maxlength="40" value="${esc(r.can || '')}" placeholder="例如：先盛半碗，不夠再添"></div>
    <div class="field"><label for="why">這樣能減少廚餘，因為⋯</label><input id="why" type="text" maxlength="60" value="${esc(r.why || '')}"></div>${(st().reveal || {})[s.id] ? '<h3 class="cl-h">☁️ 大家的任務卡</h3>' + cloudBox([], 'sm') : ''}`; },
  tf: () => { const t = st().tf || {}, i = t.i || 0, q = TF[i], a = M.tf?.[i]?.[sid];
    return `<p class="small">第 ${i + 1} / ${TF.length} 題</p><div class="s-q">${esc(q.q)}</div><div class="tfbtns"><button data-a="1" class="${a === true ? 'on' : ''}" aria-label="對">⭕</button><button data-a="0" class="${a === false ? 'on' : ''}" aria-label="錯">❌</button></div>
    ${t.show ? `<p class="s-q ${a === q.a ? 'res-ok' : 'res-no'}">${a === undefined ? '沒有作答' : a === q.a ? '答對了！' : '再想想～'}　正確答案：${q.a ? '⭕' : '❌'}<br><span style="color:var(--ink);font-weight:600">${esc(q.why)}</span></p>` : ''}`; },
  self: s => `${SELF.map((q, i) => `<div class="peerbox"><b>${i + 1}. ${esc(q)}</b><div class="chips" style="margin-top:8px">${[[1, '我可以做到'], [2, '我還需要提示']].map(([v, t]) => `<button class="chip ${M[s.id]?.[i] === v ? 'on' : ''}" data-i="${i}" data-v="${v}">${t}</button>`).join('')}</div></div>`).join('')}`,
};

// ---------- 互動綁定 ----------
const onText = (sel, fn) => { const e = $(sel); if (!e) return; const d = debounce(() => { fn(e.value); e._dirty = false; savedNote(); }, 500); e.addEventListener('input', () => { e._dirty = true; d(); }); };
const bind = {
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
  data: s => onText('#ans', t => save(s.id, t)),
  pairs: () => { $('#chg').onchange = e => db.update(`${P()}/students/${sid}`, { group: +e.target.value }); },
  roles: s => $$('.opt').forEach(b => b.onclick = () => { save(s.id, +b.dataset.k); M.roles = +b.dataset.k; $$('.opt').forEach(x => x.classList.toggle('on', x === b)); sfx('select', .3); savedNote(); }),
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
  proposal: () => bindProposal(),
  revise: () => {
    bindProposal();
    for (const [id, k] of [['#rFrom', 'from'], ['#rTo', 'to'], ['#rWhy', 'why']]) onText(id, t => db.update(`${P()}/group/${myG()}/revise`, { [k]: t, by: me.name }));
  },
  compare: () => {
    let field = group(myG()).compare?.[sid]?.field || '';
    $$('[data-f]').forEach(b => { b.classList.toggle('on', b.dataset.f === field); b.onclick = () => { field = b.dataset.f; $$('[data-f]').forEach(x => x.classList.toggle('on', x === b)); db.update(`${P()}/group/${myG()}/compare/${sid}`, { field, note: $('#cmp').value }); savedNote(); }; });
    onText('#cmp', t => db.update(`${P()}/group/${myG()}/compare/${sid}`, { field, note: t }));
  },
  decorate: () => {
    onText('#slogan', t => db.update(`${P()}/group/${myG()}/proposal`, { slogan: t }));
    const cv = $('#cv'), cx = cv.getContext('2d'); let color = '#2b1d14', drawing = false, last = null;
    cx.fillStyle = '#fff'; cx.fillRect(0, 0, 640, 400); cx.lineCap = cx.lineJoin = 'round';
    const img = group(myG()).proposal?.img; if (img) { const im = new Image(); im.onload = () => cx.drawImage(im, 0, 0, 640, 400); im.src = img; }
    const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * 640 / r.width, (e.clientY - r.top) * 400 / r.height]; };
    const push = debounce(() => { db.update(`${P()}/group/${myG()}/proposal`, { img: cv.toDataURL('image/jpeg', .6) }); savedNote(); }, 700);
    cv.onpointerdown = e => { drawing = true; cv._busy = true; cv.setPointerCapture(e.pointerId); last = pt(e); };
    cv.onpointermove = e => { if (!drawing) return; const p = pt(e); cx.strokeStyle = color; cx.lineWidth = color === '#ffffff' ? 26 : 6; cx.beginPath(); cx.moveTo(...last); cx.lineTo(...p); cx.stroke(); last = p; };
    cv.onpointerup = cv.onpointercancel = () => { if (drawing) { drawing = false; push(); setTimeout(() => cv._busy = false, 1500); } };
    $$('#pal [data-c]').forEach(b => b.onclick = () => { color = b.dataset.c; $$('#pal [data-c]').forEach(x => x.classList.toggle('on', x === b)); });
    $('#clr').onclick = () => { cx.fillStyle = '#fff'; cx.fillRect(0, 0, 640, 400); push(); };
  },
  peer: () => {
    const pg = partnerGroup(myG(), allGroups()); if (!pg) return;
    const path = `${P()}/group/${pg}/feedback/${myG()}`;
    $$('[data-q]').forEach(b => b.onclick = () => { $$('[data-q]').forEach(x => x.classList.toggle('on', x === b)); db.update(path, { q: b.dataset.q }); const a = $('#ask'); if (!a.value) a.value = b.dataset.q.replace(/＿+/, ''); savedNote(); });
    onText('#ask', t => db.update(path, { ask: t })); onText('#tip', t => db.update(path, { tip: t }));
  },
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
  join: s => { const b = $('#body'); if (b) b.innerHTML = V.join(s); },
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
  if (!('roles' in M)) M.roles = await db.get(`${P()}/resp/roles/${sid}`);
  if (!gameLoaded) {
    const u = new URL('game.html', location.href); u.search = '';
    u.searchParams.set('embed', '1'); u.searchParams.set('name', me.name); u.searchParams.set('group', me.group); u.searchParams.set('min', ROOM.meta.gameMin || 12);
    const role = { 1: 'A', 2: 'B' }[M.roles]; if (role) u.searchParams.set('role', role); u.searchParams.set('room', code);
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
