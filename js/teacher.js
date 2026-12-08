import { connectDB } from './db.js';
import { $, $$, esc, nl, QS, vals, ents, roomCode, sprite, kidFor, hashStr, sfx, partnerGroup, voteSummary, csvDownload, fmtTime, cloudData, flatAnswers, cloudBox, layoutClouds } from './common.js';
import { teacherShell, makeTeacher, tally, foodImg, topDump, dumpList, PHOTO_NOTE, fixMenu } from './trashgame.js';
import { teacherShell as newsShell, makeTeacher as makeNews, CLIP } from './newsclip.js';
import { groupScores, monsterSVG, levelOf, BIG, bigOf } from './score.js';
import { SLIDES, DEFAULT_MENU, VOTE_OPTS, REASONS, FLOW, MOCK_NOTE, TF, PROP_FIELDS, SELF, DATA_ROWS, DATA_Q, CLUE_NAMES, MISSIONS, GOALS, AGENDA, RULES, FILM, FILM_JOBS, FILM_TPL, FILM_PLAN, RECAP, RECAP_TIMES, CHAIN, FILM_WHY, FILM_DEMO, POSTER, POSTER_DEMO, POSTER_TIPS, COSHARE, ZONES, COSHARE_STEPS, ROLE_INFO, GAME_STEPS, GAME_RULES, FLOW_PHOTOS, PHOTO_CREDIT } from './content.js';
import { photoTag } from './common.js';

const db = await connectDB();
let code = QS.get('room'), R = {}, off = 0, zoomG = null;
const P = () => `rooms/${code}`;
const now = () => Date.now() + off;
db.on('.info/serverTimeOffset', v => off = v || 0);

$('#modeNote').innerHTML = db.mode === 'firebase'
  ? '✅ 已連上 Firebase：學生可以用自己的平板加入。'
  : '⚠️ 目前是「本機示範模式」（還沒填 Firebase 設定）：只能在這台電腦另開分頁當學生試玩。上課前請依 README 設定 Firebase。';

function savedRooms() { try { return JSON.parse(localStorage.getItem('fwdeck-rooms') || '[]'); } catch (e) { return []; } }
function remember(c) { const l = [c, ...savedRooms().filter(x => x !== c)].slice(0, 5); try { localStorage.setItem('fwdeck-rooms', JSON.stringify(l)); } catch (e) {} }
const old = savedRooms();
if (old.length) $('#oldRooms').innerHTML = '<p class="small">或回到之前的教室：</p><div class="chips">' + old.map(c => `<a class="chip" href="?room=${c}${db.mode === 'local' ? '&local=1' : ''}">${c}</a>`).join('') + '</div>';

$('#newBtn').onclick = async () => {
  const menu = $('#menuIn').value.split(/[、,，\s]+/).map(s => s.trim()).filter(Boolean).slice(0, 12);
  code = roomCode();
  await db.set(P(), {
    meta: { created: Date.now(), menu: menu.length ? menu : DEFAULT_MENU, gameMin: +$('#minIn').value, secs: +$('#secIn').value },
    state: { slide: 0 },
  });
  const u = new URL(location.href); u.searchParams.set('room', code); history.replaceState(null, '', u);
  start();
};
const menuPrev = () => { $('#menuPrev').innerHTML = $('#menuIn').value.split(/[、,，\s]+/).filter(Boolean).slice(0, 12).map(d => `<span><img src="${foodImg(d)}" alt="">${esc(d)}</span>`).join(''); };
$('#menuIn').addEventListener('input', menuPrev); menuPrev();
if (code) start();

function start() {
  remember(code);
  $('#setup').classList.add('hidden'); $('#app').classList.remove('hidden');
  db.on(P(), v => { R = v || {}; if (!R.meta) { R.meta = { menu: DEFAULT_MENU, gameMin: 12 }; } else if (R.meta.menu && JSON.stringify(fixMenu(R.meta.menu)) !== JSON.stringify(R.meta.menu)) { db.set(P() + '/meta/menu', fixMenu(R.meta.menu)); R.meta.menu = fixMenu(R.meta.menu); } render(); });
  fitStage(); addEventListener('resize', fitStage);
  setInterval(tick, 200);
}

function fitStage() {
  const w = $('#wrap'), s = Math.min(w.clientWidth / 1600, w.clientHeight / 900);
  $('#stage').style.transform = `translate(-50%,-50%) scale(${s})`;
}

// ---------- 控制 ----------
const st = () => R.state || {};
const idx = () => Math.min(SLIDES.length - 1, Math.max(0, st().slide || 0));
const cur = () => SLIDES[idx()];
const go = i => { i = Math.max(0, Math.min(SLIDES.length - 1, i)); if (i === idx()) return; db.update(P() + '/state', { slide: i }); };
$('#prevBtn').onclick = () => go(idx() - 1);
// 「下一步」：同一頁還有步驟（對話、揭曉、下一題）時先做完，做完才翻到下一頁
const vis = sel => { const e = $(sel); return e && !e.classList.contains('hidden') && e.offsetParent !== null ? e : null; };
function stepInPage() {
  const s = cur();
  if (s.kind === 'story') return storyCtl.next ? storyCtl.next() : false;
  if (s.kind === 'trash') { const ph = (st().tg || {}).phase || 'idle'; if (ph === 'boom') return true; const b = vis('#tgStart') || vis('#tgSettle') || vis('#tgNext'); if (b) { b.click(); return true; } return false; }
  if (s.kind === 'video') { const ph = (st().clip || {}).phase || 'intro'; if (ph === 'done') return false; if (ph === 'play') return true; const b = vis('#nvPlay') || vis('#nvGo') || vis('#nvNext'); if (b) { b.click(); return true; } return false; }
  if (s.kind === 'tf') { const t = st().tf || { i: 0, show: false }; if (!t.show) { db.update(P() + '/state/tf', { i: t.i || 0, show: true }); db.set(`${P()}/state/tfDone/${t.i || 0}`, true); return true; } if ((t.i || 0) < TF.length - 1) { db.set(P() + '/state/tf', { i: (t.i || 0) + 1, show: false }); return true; } return false; }
  if (s.kind === 'show') return showNext();
  if (s.kind === 'bigshow') return bsNext();
  if (s.kind === 'gameguide') { const n = st().gg ?? 0; if (n < GAME_STEPS.length) { db.set(P() + '/state/gg', n + 1); return true; } return false; }
  return false;
}
const next = () => { if (!stepInPage()) go(idx() + 1); };
$('#nextBtn').onclick = next;
addEventListener('keydown', e => {
  if (e.target.closest('input,textarea,select')) return;
  if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); next(); }
  if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); go(idx() - 1); }
  if (e.key === 'Escape') { zoomG = null; gbOpen = false; sbOpen = false; drawGroups(); drawScore(); render(); }
});
$('#revealBtn').onclick = () => {
  const s = cur();
  if (s.kind === 'tf') { const t = st().tf || { i: 0, show: false }; db.update(P() + '/state/tf', { i: t.i || 0, show: !t.show }); if (!t.show) db.set(`${P()}/state/tfDone/${t.i || 0}`, true); return; }
  db.set(`${P()}/state/reveal/${s.id}`, !(st().reveal || {})[s.id]);
};
let sbOpen = false, sbPrev = {};
function drawScore() {
  const el = $('#scoreBoard'); if (!sbOpen) { el.classList.add('hidden'); return; }
  const gs = groupScores(R), byG = [...gs].sort((a, b) => a.g - b.g), rank = {}; gs.forEach((g, k) => rank[g.g] = k);
  const sig = JSON.stringify(byG.map(g => [g.g, g.total, g.members.map(m => m.name)]));
  if (el._sig !== sig) {
    el._sig = sig;
    el.innerHTML = `<div class="sb-box"><div class="sb-head"><h2>🏆 午餐特攻隊・小怪獸積分</h2><button class="btn" id="sbX">關閉 ✕</button></div>
      <p class="small">點小怪獸下面的按鈕直接加分（回答得好、合作、發表都可以加）。平板答題：作答 +2、答對 +10；密室逃脫：開一道鎖 +20、逃出 +30。每 30 分升一級！</p>
      <div class="sb-grid">${byG.map(g => `<div class="sb-card ${rank[g.g] === 0 && g.total > 0 ? 'lead' : ''}" data-g="${g.g}">
        ${rank[g.g] < 3 && g.total > 0 ? `<span class="sb-medal">${['🥇', '🥈', '🥉'][rank[g.g]]}</span>` : ''}
        <div class="sb-mon">${monsterSVG(g.g, g.total, 120)}</div><div class="sb-lv">Lv.${levelOf(g.total)}</div>
        <h3>第 ${g.g} 組</h3><p class="sb-names">${g.members.map(m => esc(m.name)).join('、')}</p>
        <div class="sb-total">${g.total}</div><p class="sb-split">答題 ${g.auto}・老師加分 ${g.bonus}</p>
        <div class="sb-btns"><button data-add="-1">－1</button><button data-add="1">＋1</button><button data-add="3">＋3</button><button data-add="5">＋5</button></div></div>`).join('') || '<p>還沒有組別</p>'}</div></div>`;
    $('#sbX').onclick = () => { sbOpen = false; drawScore(); };
    $$('#scoreBoard [data-add]').forEach(b => b.onclick = e => {
      const card = b.closest('.sb-card'), g = card.dataset.g, n = +b.dataset.add, cur = +((R.bonus || {})[g]) || 0;
      const rc = card.getBoundingClientRect();
      db.set(`${P()}/bonus/${g}`, cur + n);
      const f = document.createElement('div'); f.className = 'sb-float' + (n < 0 ? ' neg' : ''); f.textContent = (n > 0 ? '+' : '') + n; f.style.left = (rc.left + rc.width / 2) + 'px'; f.style.top = (rc.top + rc.height * .35) + 'px'; document.body.appendChild(f); setTimeout(() => f.remove(), 900);
    });
    // 升級時小怪獸跳一下
    byG.forEach(g => { const lv = levelOf(g.total); if (sbPrev[g.g] && lv > sbPrev[g.g]) { const c = $(`#scoreBoard .sb-card[data-g="${g.g}"]`); c && c.classList.add('lvup'); } sbPrev[g.g] = lv; });
  }
  el.classList.remove('hidden');
}
$('#scoreBtn').onclick = () => { sbOpen = !sbOpen; if (sbOpen && gbOpen) { gbOpen = false; drawGroups(); } drawScore(); };

// 老師加分（發表會等）
const addBonus = (g, n, fromEl) => {
  if (!g) return; db.set(`${P()}/bonus/${g}`, (+((R.bonus || {})[g]) || 0) + n);
  if (fromEl) { const rc = fromEl.getBoundingClientRect(), f = document.createElement('div'); f.className = 'sb-float'; f.textContent = '+' + n; f.style.left = (rc.left + rc.width / 2) + 'px'; f.style.top = rc.top + 'px'; document.body.appendChild(f); setTimeout(() => f.remove(), 900); }
};

// ---------- 👥 分組管理：看全班分組、拖曳換組、刪除、找出還沒加入的人 ----------
let gbOpen = false, gbSel = null, gbEdit = false, gbDel = null;
const normName = t => String(t || '').replace(/^\s*\d+\s*[.、:：\-)]?\s*/, '').replace(/\s+/g, '');
const rosterOf = () => { const r = R.meta?.roster; if (Array.isArray(r) && r.length) return r; try { return JSON.parse(localStorage.getItem('fwdeck-roster') || '[]'); } catch (e) { return []; } };
const splitRoster = t => t.split(/[\n、,，;；]+/).map(x => x.trim()).filter(Boolean);
function drawGroups() {
  const el = $('#groupBoard'); if (!gbOpen) { el.classList.add('hidden'); return; }
  if (gbEdit && el.contains(document.activeElement) && document.activeElement.tagName === 'TEXTAREA') return;
  const list = students(), online = R.online || {}, roster = rosterOf();
  const inRoster = new Map(roster.map(n => [normName(n), n]));
  const cnt = {}; list.forEach(x => { const k = normName(x.name); cnt[k] = (cnt[k] || 0) + 1; });
  const joined = new Set(list.map(x => normName(x.name)));
  const missing = roster.filter(n => !joined.has(normName(n)));
  const outside = roster.length ? list.filter(x => !inRoster.has(normName(x.name))) : [];
  const gl = groupsList(), maxG = Math.max(0, ...gl), cols = [...(list.some(x => !+x.group) ? [0] : []), ...gl.filter(g => +g > 0).sort((a, b) => a - b), maxG + 1];
  const offN = list.filter(x => !online[x.id]).length;
  const chip = x => { const k = normName(x.name), warn = cnt[k] > 1 ? '<em class="gb-tag">重複</em>' : (roster.length && !inRoster.has(k) ? '<em class="gb-tag q">名單外</em>' : '');
    return `<div class="gb-chip ${online[x.id] ? 'on' : 'off'} ${gbSel === x.id ? 'sel' : ''}" draggable="true" data-id="${x.id}" title="${online[x.id] ? '在線上' : '離線（平板關掉或睡著）'}">
      <i class="gb-dot"></i><button class="gb-role" data-role="${x.id}" title="點一下換 A／B／C">${x.role || '?'}</button><span class="gb-nm">${esc(x.name)}${x.leader ? ' 👑' : ''}</span>${warn}
      <button class="gb-ren" data-ren="${x.id}" aria-label="改名">✏️</button><button class="gb-del ${gbDel === x.id ? 'ask' : ''}" data-del="${x.id}" aria-label="刪除">${gbDel === x.id ? '確定刪除？' : '✕'}</button></div>`; };
  const teams = R.teams || {}, tcOf = g => Object.keys(teams).find(k => +teams[k].g === +g);
  const sig = JSON.stringify([list.map(x => [x.id, x.name, x.group, x.role, x.leader, !!online[x.id]]), teams, roster, gbSel, gbEdit, gbDel]);
  if (el._sig === sig) { el.classList.remove('hidden'); return; }
  el._sig = sig;
  el.innerHTML = `<div class="sb-box gb-box"><div class="sb-head"><h2>👥 分組管理</h2><div style="display:flex;gap:8px"><button class="btn sm alt" id="gbRoster">📋 全班名單</button><button class="btn" id="gbX">關閉 ✕</button></div></div>
    <p class="gb-stat">已加入 <b>${list.length}</b> 人${roster.length ? `／全班 <b>${roster.length}</b> 人・<span class="${missing.length ? 'bad' : 'ok'}">還沒加入 <b>${missing.length}</b> 人</span>` : ''}・<span class="${offN ? 'bad' : 'ok'}">離線 <b>${offN}</b> 人</span></p>
    ${gbEdit ? `<div class="gb-edit"><label for="gbTa">貼上全班名單（一行一個名字，或用頓號分開；座號可以留著）</label><textarea id="gbTa" rows="6">${esc(roster.join('\n'))}</textarea>
      <div style="display:flex;gap:8px;margin-top:8px"><button class="btn sm" id="gbSave">儲存名單</button><button class="btn sm alt" id="gbCancel">取消</button></div></div>` : ''}
    ${roster.length ? `<div class="gb-miss"><b>⚠️ 還沒加入：</b>${missing.map(n => `<span>${esc(n)}</span>`).join('') || '<span class="ok">全班都到齊了 🎉</span>'}</div>` : `<p class="small">先按「📋 全班名單」貼上名單，就能自動找出誰還沒加入。</p>`}
    ${outside.length ? `<p class="small">「名單外」＝名字跟名單對不上（可能打錯字），點 ✏️ 幫他改名。</p>` : ''}
    <p class="small">換組：把名字拖到另一組；或先點名字、再點要去的組。黑底字母是偵探分工，點一下可以換 A／B／C。✕ 刪除重複或打錯的名字（學生平板會回到加入畫面）。灰點＝離線。</p>
    <div class="gb-grid">${cols.map(g => { const ms = list.filter(x => (+x.group || 0) === g), isNew = g === maxG + 1;
      return `<div class="gb-col ${isNew ? 'new' : ''} ${g && !isNew && ms.length === 1 ? 'warn' : ''}" data-g="${g}"><h3>${g === 0 ? '未分組' : isNew ? `＋ 第 ${g} 組` : `第 ${g} 組`} <small>${isNew ? '拖到這裡開新組' : ms.length + ' 人' + (g && ms.length === 1 ? '・只有 1 人' : '') + (tcOf(g) ? `・代碼 ${tcOf(g)}` : '')}</small></h3>${ms.sort((a, b) => (a.role || 'Z').localeCompare(b.role || 'Z')).map(chip).join('')}</div>`; }).join('')}</div></div>`;
  $('#gbX').onclick = () => { gbOpen = false; gbSel = null; drawGroups(); };
  $('#gbRoster').onclick = () => { gbEdit = !gbEdit; drawGroups(); gbEdit && $('#gbTa')?.focus(); };
  if (gbEdit) {
    $('#gbSave').onclick = () => { const r = splitRoster($('#gbTa').value); try { localStorage.setItem('fwdeck-roster', JSON.stringify(r)); } catch (e) {} gbEdit = false; db.set(P() + '/meta/roster', r); };
    $('#gbCancel').onclick = () => { gbEdit = false; drawGroups(); };
  }
  // 空掉的小組，把組號和代碼還回去，讓別人可以再建立
  const cleanTeams = (leaveId) => { const left = new Set(Object.entries(R.students || {}).filter(([id]) => id !== leaveId).map(([, x]) => +x.group)); for (const [k, t] of Object.entries(R.teams || {})) if (!left.has(+t.g)) db.remove(`${P()}/teams/${k}`); };
  const move = (id, g) => { gbSel = null; const cur = (R.students || {})[id] || {}; if (+cur.group === +g) return drawGroups();
    const used = new Set(list.filter(x => +x.group === +g && x.id !== id).map(x => x.role)), role = ['A', 'B', 'C'].find(r => !used.has(r)) || 'C';
    let tc = tcOf(g); if (!tc) { do { tc = String(100 + Math.floor(Math.random() * 900)); } while (teams[tc]); db.set(`${P()}/teams/${tc}`, { g: +g, by: 'teacher', at: Date.now() }); }
    db.update(`${P()}/students/${id}`, { group: +g, role, team: tc, leader: used.size === 0 }); setTimeout(() => cleanTeams(), 400); };
  $$('#groupBoard .gb-chip').forEach(c => {
    c.ondragstart = e => { e.dataTransfer.setData('text/plain', c.dataset.id); c.classList.add('drag'); };
    c.ondragend = () => c.classList.remove('drag');
    c.onclick = e => { if (e.target.closest('button')) return; e.stopPropagation(); gbSel = gbSel === c.dataset.id ? null : c.dataset.id; gbDel = null; drawGroups(); };
  });
  $$('#groupBoard .gb-col').forEach(col => {
    col.ondragover = e => { e.preventDefault(); col.classList.add('over'); };
    col.ondragleave = () => col.classList.remove('over');
    col.ondrop = e => { e.preventDefault(); col.classList.remove('over'); const id = e.dataTransfer.getData('text/plain'); if (id) move(id, col.dataset.g); };
    col.onclick = () => { if (gbSel) move(gbSel, col.dataset.g); };
  });
  $$('#groupBoard [data-del]').forEach(b => b.onclick = e => {
    e.stopPropagation(); const id = b.dataset.del;
    if (gbDel !== id) { gbDel = id; drawGroups(); clearTimeout(drawGroups._t); drawGroups._t = setTimeout(() => { gbDel = null; drawGroups(); }, 4000); return; }
    gbDel = null; gbSel = null; cleanTeams(id); db.remove(`${P()}/students/${id}`); db.remove(`${P()}/online/${id}`);
  });
  $$('#groupBoard [data-role]').forEach(b => b.onclick = e => { e.stopPropagation(); const id = b.dataset.role, r = (R.students || {})[id]?.role || 'A'; db.update(`${P()}/students/${id}`, { role: { A: 'B', B: 'C', C: 'A' }[r] || 'A' }); });
  $$('#groupBoard [data-ren]').forEach(b => b.onclick = e => {
    e.stopPropagation(); const id = b.dataset.ren, old = (R.students || {})[id]?.name || '';
    const n = (prompt('把名字改成：', old) || '').trim(); if (n && n !== old) db.update(`${P()}/students/${id}`, { name: n });
  });
  el.classList.remove('hidden');
}
$('#groupBtn').onclick = () => { gbOpen = !gbOpen; if (gbOpen) { sbOpen = false; drawScore(); } $('#groupBoard')._sig = ''; drawGroups(); };
$('#groupBoard').onclick = e => { if (e.target.id === 'groupBoard') { gbOpen = false; drawGroups(); } };

const pop = id => { for (const p of ['#slideList', '#timerPop', '#morePop']) if (p !== id) $(p).classList.add('hidden'); $(id).classList.toggle('hidden'); };
$('#listBtn').onclick = () => {
  $('#slideList').innerHTML = SLIDES.map((s, i) => `<button data-i="${i}" class="${i === idx() ? 'on' : ''}">${i + 1}. ${s.act ? `<span class="tag">${s.act}</span> ` : ''}${esc(s.title)}</button>`).join('');
  $$('#slideList button').forEach(b => b.onclick = () => { go(+b.dataset.i); pop('#slideList'); });
  pop('#slideList');
};
$('#timerBtn').onclick = () => {
  const sug = { poster: 10, coshare: 8, rep: 6, regroup: 3, film: 12, bigshow: 10, show: 5, reason: 3, sort: 4, video: 6, share: 4, game: R.meta.gameMin || 12, proposal: 8, decorate: 5, peer: 6, revise: 5, exit: 3 }[cur().kind];
  $('#timerPop').innerHTML = `<h3>倒數計時（學生平板也會顯示）</h3><div class="chips">${[1, 2, 3, 5, 8, 10, 12, 15].map(m => `<button class="chip ${m === sug ? 'on' : ''}" data-m="${m}">${m} 分</button>`).join('')}</div>
    <div style="margin-top:10px;display:flex;gap:8px"><button class="btn sm red" id="tStop">停止計時</button></div>`;
  $$('#timerPop [data-m]').forEach(b => b.onclick = () => { db.set(P() + '/state/timer', { end: now() + b.dataset.m * 60000, total: b.dataset.m * 60 }); pop('#timerPop'); });
  $('#tStop').onclick = () => { db.remove(P() + '/state/timer'); pop('#timerPop'); };
  pop('#timerPop');
};
$('#moreBtn').onclick = () => {
  $('#morePop').innerHTML = `<h3>教室 ${code}</h3>
    <p class="small">學生網址：<br><b style="word-break:break-all">${esc(studentURL())}</b></p>
    <div style="display:flex;flex-direction:column;gap:8px;margin-top:10px">
      <button class="btn sm alt" id="fsBtn">全螢幕</button>
      <button class="btn sm alt" id="csvBtn">下載全班紀錄（CSV）</button>
      <button class="btn sm alt" id="newRoom">開另一間新教室</button>
    </div>`;
  $('#fsBtn').onclick = () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); pop('#morePop'); };
  $('#csvBtn').onclick = exportCSV;
  $('#newRoom').onclick = () => { location.href = location.pathname + (db.mode === 'local' ? '?local=1' : ''); };
  pop('#morePop');
};

function studentURL() {
  const u = new URL('student.html', location.href); u.search = ''; u.searchParams.set('room', code);
  if (db.mode === 'local') u.searchParams.set('local', '1');
  return u.href;
}

// ---------- 資料整理 ----------
const students = () => ents(R.students).map(([id, s]) => ({ id, ...s })).sort((a, b) => (a.group || 99) - (b.group || 99) || String(a.name).localeCompare(b.name));
const resp = id => (R.resp || {})[id] || {};
const nameOf = id => (R.students || {})[id]?.name || '？';
const groupsList = () => [...new Set(students().map(s => +s.group).filter(Boolean))].sort((a, b) => a - b);
const G = g => ((R.group || {})[g]) || {};
const membersOf = g => students().filter(s => +s.group === +g);

function tick() {
  if (cur()?.kind === 'trash') TG.sync();
  if (cur()?.kind === 'video') NV.sync();
  const shT = $('#showT'), sh = st().show; if (shT && sh && sh.end) { const l = Math.ceil((sh.end - now()) / 1000); shT.textContent = l > 0 ? l : '時間到！'; shT.classList.toggle('low', l <= 5); }
  const t = st().timer, el = $('#tmr');
  if (!el) return;
  if (!t) { el.classList.add('hidden'); return; }
  const left = (t.end - now()) / 1000; el.classList.remove('hidden');
  el.textContent = left > 0 ? '⏱ ' + fmtTime(left) : '⏰ 時間到';
  el.classList.toggle('low', left < 30);
  if (left <= 0 && !t.rang) { sfx('alarm', .5); db.update(P() + '/state/timer', { rang: true }); }
}

// ---------- 畫面 ----------
let lastHTML = '';
function render() {
  const s = cur(), i = idx(), n = students().length, cv = !!s.canva;
  $('#pageInfo').textContent = `${i + 1} / ${SLIDES.length}　${s.mission ? `🍙 ${MISSIONS[s.mission].split('：')[0]}｜` : ''}${s.title}`;
  const stx = (STATUS[s.kind] || (() => ''))(s);
  $('#countInfo').innerHTML = `${stx ? `<span class="bar-st">${stx}</span>　` : ''}👥 ${n} 人`;
  const hasPanel = cv ? !!PANEL[s.kind] : ['think', 'sort', 'tf', 'share', 'exit', 'reason'].includes(s.kind) || (s.kind === 'story' && !!s.q);
  $('#revealBtn').classList.toggle('hidden', !hasPanel);
  const on = (st().reveal || {})[s.id];
  $('#revealBtn').textContent = s.kind === 'tf' ? ((st().tf || {}).show ? '藏答案' : '揭曉答案')
    : s.kind === 'story' ? (on ? '藏起結果' : '揭曉結果') : s.kind === 'game' ? (on ? '收起進度' : '看進度') : s.kind === 'join' ? (on ? '收起名單' : '看名單')
    : ['think', 'share', 'exit'].includes(s.kind) ? (on ? '收起文字雲' : '看文字雲') : s.kind === 'sort' ? (on ? '收起' : '揭曉') : (on ? '收起結果' : '看結果');
  const stage = $('#stage');
  stage.classList.toggle('cv', cv); stage.classList.toggle('gen', !cv);
  stage.style.backgroundImage = `${cv ? `url(assets/canva/${s.canva}.jpg)` : s.kind === 'story' ? 'url(story/bg.jpg)' : 'url(assets/canva/base.jpg)'}`;
  // 背景圖上畫死了六顆愛心：非故事頁在同一位置蓋上「目前真正的愛心數」
  const NOHEART = ['c01', 'c16', 'c19', 'c20', 'c21'];
  const hud = true ? '' : (() => {
    const met = SLIDES.slice(0, SLIDES.indexOf(s)).some(x => x.kind === 'story');
    const n = prevHearts(s);
    return `<div class="hud-cover"></div>${met ? `<div class="sty-hearts hud-hearts">${Array.from({ length: 6 }, (_, k) => `<i class="${k < n ? 'on' : ''}"></i>`).join('')}</div>` : ''}`;
  })();
  let html;
  if (cv) {
    const panel = on && PANEL[s.kind] ? `<div class="cv-panel"><div class="cv-ptitle">${esc(s.title)}</div><div class="t-body">${PANEL[s.kind](s)}</div></div>` : '';
    html = `${hud}<div class="timer hidden" id="tmr"></div><div class="cv-ov">${(OV[s.kind] || (() => ''))(s)}</div>${panel}${zoomG ? zoomView() : ''}`;
  } else {
    const head = s.kind === 'story' ? '' : `<div class="g-head"><h1>${esc(s.title)}</h1>${s.sub ? `<p>${esc(s.sub)}</p>` : ''}</div>`;
    html = `${hud}<div class="timer hidden" id="tmr"></div>${head}<div class="t-body">${(V[s.kind] || V.statement)(s)}</div>${zoomG ? zoomView() : ''}`;
  }
  stage.classList.toggle('story', s.kind === 'story');
  if (html !== lastHTML) { stopStory(); storyCtl.next = null; stage.innerHTML = html; lastHTML = html; bind(s); layoutClouds(stage); if (s.kind === 'story') runStory(s); }
  tick();
  if (s.kind === 'trash') TG.sync();
  if (s.kind === 'video') NV.sync();
  if (s.kind === 'story') storySync(s);
  if (sbOpen) drawScore();
  if (gbOpen) drawGroups();
}

const doneCount = id => Object.keys(resp(id)).length;
const ans = s => `已作答 ${doneCount(s.id)}/${students().length}`;
const ngroups = () => groupsList().length;
const HL_Y = [390, 527, 667];
const hl = s => `<div class="cv-hl" style="top:${HL_Y[s.hl]}px">▶︎</div>`;
// 即時進度顯示在下方工具列，不擋到簡報內容
const STATUS = {
  story: s => s.q ? `已作答 ${Object.keys(resp(s.id)).length}/${students().length}` : '',
  cover: s => `教室代碼 <b>${code}</b>`, join: s => `代碼 <b>${code}</b>`,
  reason: ans, think: s => `已作答 ${Object.keys(resp(s.id)).length}/${students().length}・${flatAnswers(resp(s.id)).length} 個關鍵字`, exit: ans, self: ans,
  share: s => `已記下線索 ${vals(resp('video')).flatMap(x => vals(x)).length} 筆`,
  sort: s => `已送出 ${vals(resp('sort')).filter(a => Array.isArray(a) && a.length === FLOW.length).length}/${students().length}`,
  pairs: s => `已分成 ${ngroups()} 組`,
  roles: s => `A 同學 ${roleCount('A')}・B 同學 ${roleCount('B')}・C 同學 ${roleCount('C')}`,
  game: s => { const gm = R.game || {}, l = students(); return `已逃出 ${l.filter(x => gm[x.id]?.escaped).length}/${l.length}・開始玩 ${l.filter(x => gm[x.id]).length}`; },
};
// Canva 頁面上只放必要的東西：QR Code、提示箭頭、影片
const OV = {
  join: s => {
    const qr = `https://api.qrserver.com/v1/create-qr-code/?size=600x600&margin=0&data=${encodeURIComponent(studentURL())}`;
    return `<img class="cv-qr" src="${qr}" alt="加入教室的 QR Code" onerror="this.outerHTML='<div class=&quot;cv-qr cv-qrx&quot;>QR Code 需要網路</div>'"><div class="cv-code">代碼 <b>${code}</b></div>`;
  },
  video: s => newsShell(),
  proposal: hl, compare: hl, decorate: hl,
};
// 按「看結果」後跳出的結果面板
const PANEL = {
  join: s => `<div class="roster" style="width:100%">${students().map(x => `<span>${x.group ? `<b>${x.group}</b>｜` : ''}${esc(x.name)}</span>`).join('') || '<span class="off">等待同學加入⋯</span>'}</div>`,
  reason: s => V.reason(s),
  think: s => cloudBox(cloudData(flatAnswers(resp(s.id)))),
  pairs: s => V.pairs(s),
  share: s => { const notes = resp('video'), by = { A: [], B: [], C: [] }; for (const [id, o] of ents(notes)) by[roleOf(id)].push(...vals(o));
    return `<div class="cloud2">${['A', 'B', 'C'].filter(r => r !== 'C' || by.C.length).map(r => `<div><h3>${r} 同學｜${ROLE_INFO[r].name}</h3>${cloudBox(cloudData(by[r]))}</div>`).join('')}</div>`; }, sort: s => V.sort(s), game: s => V.game(s),
  peer: s => V.peer(s),
  exit: s => cloudBox(cloudData(vals(resp(s.id)).map(v => v && v.can))),
};

function wall(items, empty = '等待同學作答⋯') {
  return items.length ? `<div class="wall">${items.map(t => `<span>${t}</span>`).join('')}</div>` : `<p class="t-card" style="color:#eaf6dc">${empty}</p>`;
}
function answered(id) { const k = Object.keys(resp(id)).length; return `<div class="t-card" style="color:#fff;font-weight:800">已作答 ${k} / ${students().length} 人</div>`; }
const revealed = s => !!(st().reveal || {})[s.id];

const TG = makeTeacher({ $, db, path: P, state: st, menu: () => R.meta.menu || DEFAULT_MENU, resp: () => resp('tg'), count: () => students().length, now, secs: () => R.meta.secs || 15 });
const NV = makeNews({ $, db, path: P, state: st, resp: () => resp('clip'), count: () => students().length });
const V = {
  story: s => `<div class="sty">
    <div class="sty-mission hidden" id="styM"><small>${s.m === 7 ? '' : SLIDES.some(x => x.kind === 'story' && x.m === s.m && SLIDES.indexOf(x) < SLIDES.indexOf(s)) ? '✔ 任務進行中' : '新任務'}</small>${esc(MISSIONS[s.m])}</div>
    <img class="sty-mascot" id="styFace" src="story/${s.lines[0].f === 'narr' ? 'normal' : s.lines[0].f}.png" alt="剩結食" style="${s.lines[0].f === 'narr' ? 'visibility:hidden' : ''}">
    <div class="sty-q hidden" id="styQ"></div>
    <div class="sty-box" id="styBox"><div class="sty-name" id="styName">剩結食</div><div class="sty-text" id="styText"></div><div class="sty-next">▼ 點一下對話框跳到下一句</div></div></div>`,
  clues: s => { const dl = dumpList(resp('tg'), R.meta.menu || DEFAULT_MENU).slice(0, 3), s1 = SLIDES.find(x => x.id === 'st1'), r1 = vals(resp('st1')), c1 = s1.opts.map((_, j) => r1.filter(v => v === j).length), t1 = Math.max(...c1);
    if (s.part === 1) return `<div class="one"><div class="one-foods">${dl.map((x, k) => `<figure style="animation-delay:${k * .2}s"><img src="${foodImg(x.d)}" alt=""><figcaption>${esc(x.d)}</figcaption><em>${x.n} 人會剩下</em></figure>`).join('') || '<p class="one-big">（還沒有投票資料）</p>'}</div></div>`;
    if (s.part === 2) return `<div class="one"><div class="one-bars">${s1.opts.map((o, j) => `<p class="cw-bar ${c1[j] === t1 && t1 ? 'top' : ''}"><span>${esc(o)}</span><i><b style="width:${t1 ? c1[j] / t1 * 100 : 0}%"></b></i><em>${c1[j]}</em></p>`).join('')}</div></div>`;
    if (s.part === 3) return `<div class="one"><div class="one-flow">${FLOW.map((x, k) => `<span style="animation-delay:${k * .15}s">${esc(x)}</span>`).join('<i>➜</i>')}</div><p class="one-big">要經過 ${FLOW.length} 站，每一站都要人力和錢</p></div>`;
    return `<div class="one"><div class="cw-q"><span class="cw-before">🛑 倒掉「以前」就擋住？</span><b>還是</b><span class="cw-after">♻️ 倒掉「以後」再處理？</span></div><p class="one-big">想一想，再看剩結食的問題 👉</p></div>`; },
  recap: s => { if (s.part < 2) { const L = RECAP[s.part]; return `<div class="one"><div class="rc-one"><div class="rc-food">${L.food}</div><div class="rc-col"><p class="rc-h">🔍 我們找到的線索</p>${L.clues.map((c, k) => `<p class="rc-c" style="animation-delay:${k * .2}s">${esc(c)}</p>`).join('')}<p class="rc-h">💡 可以怎麼做</p><div class="rc-ways">${L.ways.map(w => `<span>${esc(w)}</span>`).join('')}</div></div></div></div>`; }
    if (s.part === 2) return `<div class="one"><div class="rc-t4 zones">${BIG.map((b, k) => `<div class="big${k}" style="animation-delay:${k * .15}s"><span>${b.ic}</span><b>${b.n.replace('組', '區')}</b><p class="z-do">負責：${esc(ZONES[k].do)}</p><p class="z-eg">例如：${esc(ZONES[k].eg)}</p><p class="z-ask">❓ ${esc(ZONES[k].ask)}</p></div>`).join('')}</div></div>`;
    return `<div class="one"><div class="chain big">${CHAIN.map(([i, t, d], k) => `<div class="chain-s ${k === 0 ? 'now' : ''}" style="animation-delay:${k * .2}s"><span>${i}</span><b>${t}</b><small>${d}</small></div>`).join('<i>➜</i>')}</div></div>`; },
  filmintro: s => s.part === 1 ? `<div class="one"><p class="one-big">密室逃脫裡，你們找到了<b>證據</b>和<b>方法</b>。</p><p class="one-big">把它拍成 <b class="hl">30 秒短影音</b>，說服 607 全班！</p><p class="one-big gold">🗳️ 四支影片 ＝ 下週投票的四個選項</p></div>`
    : s.part === 2 ? `<div class="one"><div class="fi-3 big">${FILM_WHY.map(([i, t, d], k) => `<div style="animation-delay:${k * .15}s"><span>${i}</span><b>${t}</b><small>${d}</small></div>`).join('')}</div></div>`
    : `<div class="one"><div class="fi-demo big">${FILM_DEMO.map(([t, d], k) => `<p style="animation-delay:${k * .15}s"><b>${t}</b>${esc(d)}</p>`).join('')}</div></div>`,
  poster: s => { const pr = resp('poster');
    if (s.part === 1) return `<div class="one"><div class="pst">${POSTER.map((x, k) => `<div class="pst-${x.k}" style="animation-delay:${k * .2}s"><span>${x.ic} ${x.t}</span><small>${esc(x.d)}</small></div>`).join('')}</div></div>`;
    if (s.part === 2) return `<div class="one"><div class="pst demo"><div class="pst-slogan"><b>${esc(POSTER_DEMO.slogan)}</b></div><div class="pst-why"><span>🔍 我們發現</span><p>${esc(POSTER_DEMO.why)}</p></div><div class="pst-how"><span>💡 我們要</span><p>${esc(POSTER_DEMO.how)}</p></div><i class="pst-pic">🍙</i></div></div>`;
    const sl = students().map(x => ({ x, p: pr[x.id] || {} })), done = sl.filter(o => (o.p.slogan || '').trim());
    return `<div class="film-low3 two"><div class="film-box"><h3>🖍️ 畫海報小提醒</h3>${POSTER_TIPS.map(t => `<p>${esc(t)}</p>`).join('')}</div>
      <div class="film-box"><h3>📣 已寫好標語：${done.length} / ${sl.length} 組</h3><div class="pst-list">${done.slice(-8).map(o => `<p><b>第 ${o.x.group} 組</b>${esc(o.p.slogan)}</p>`).join('') || '<p>（在平板寫好標語就會出現在這裡）</p>'}</div></div></div>`; },
  coshare: s => { const cr = resp('coshare'), gl = groupsList();
    return `<div class="cs"><div class="cs-steps">${COSHARE_STEPS.map(([n, t, d]) => `<div><b>${n}</b><span>${t}</span><small>${d}</small></div>`).join('<i>➜</i>')}</div><div class="bigcols">${BIG.map((b, k) => { const mine = gl.filter(g => bigOf(R, g) === k), ms = mine.flatMap(g => membersOf(g)), dn = ms.filter(m => cr[m.id]).length;
      return `<div class="bigcol big${k}"><h3>${b.ic} ${b.n.replace('組', '區')}<small>分享完 ${dn} / ${ms.length} 組</small></h3><p class="z-ask sm">❓ ${esc(ZONES[k].ask)}</p>${ms.map(m => `<p class="cs-p ${cr[m.id] ? 'ok' : ''}">${cr[m.id] ? '✅' : '⬜'} 第 ${m.group} 組・${esc(m.name)}</p>`).join('')}</div>`; }).join('')}</div></div>`; },
  rep: s => { const rp = st().rep || {}, gl = groupsList(), pr = resp('poster');
    return `<div class="rep"><div class="cs-say"><p>🎤 代表上台說：① 自己組的海報（標語＋方法）　② 這一區選出的最棒口號</p></div><div class="bigcols">${BIG.map((b, k) => { const mine = gl.filter(g => bigOf(R, g) === k), who = rp[k] ? (R.students || {})[rp[k]] : null;
      return `<div class="bigcol big${k} rep-c"><h3>${b.ic} ${b.n.replace('組', '區')}<small>${mine.map(g => `第 ${g} 組`).join('、') || '（沒有小組）'}</small></h3>
        ${who ? `<div class="rep-who">🎤 <b>${esc(who.name)}</b><small>第 ${who.group} 組</small>${((pr[rp[k]] || {}).slogan || '').trim() ? `<p>📣 ${esc(pr[rp[k]].slogan)}</p>` : ''}</div>` : '<div class="rep-who empty">？</div>'}
        <button class="btn ${who ? 'alt' : ''}" data-rep="${k}" ${mine.length ? '' : 'disabled'}>🎲 ${who ? '重抽' : '抽代表'}</button><div class="show-btns sm"><button class="btn" data-rb="${k}" data-n="3">全區 ＋3</button><button class="btn" data-rb="${k}" data-n="5">＋5</button></div></div>`; }).join('')}</div></div>`; },
  rules: s => `<div class="rules">${RULES.map(([i, t, d]) => `<div class="rule"><span class="rule-ic">${i}</span><div><h3>${t}</h3><p>${esc(d)}</p></div></div>`).join('')}</div>`,
  regroup: s => { const gl = groupsList(), gs = groupScores(R), tot = g => (gs.find(x => x.g === +g) || {}).total || 0;
    return `<div class="bigwrap"><div class="bigcols">${BIG.map((b, k) => { const mine = gl.filter(g => bigOf(R, g) === k);
      return `<div class="bigcol big${k}"><h3>${b.ic} ${b.n.replace('組', '區')}<small>${b.d}</small></h3>${mine.map(g => `<button class="bigcard" data-bg="${g}">${monsterSVG(g, tot(g), 46)}<b>第 ${g} 組</b><span>${membersOf(g).map(m => esc(m.name)).join('、')}</span></button>`).join('') || '<p class="bigempty">（沒有小組）</p>'}
        <em>${mine.reduce((a, g) => a + membersOf(g).length, 0)} 人</em></div>`; }).join('')}</div>
      <p class="bigtip">① 帶著海報和平板到你們的區域　② 坐好等老師說開始共學（點小組卡片可以換區、平衡人數）</p></div>`; },
  film: s => { const fr = resp('film');
    if (s.part === 1) return `<div class="one"><div class="sv-bar big">${FILM.map(f => `<div class="sv-seg sv-${f.k}"><span>${f.ic}</span><b>${f.t.split('｜')[1]}</b><small>${f.t.split('｜')[0]}</small></div>`).join('')}</div><p class="one-big">📱 平板直拿・一鏡到底・不用剪接・最後全組入鏡</p></div>`;
    if (s.part === 2) return `<div class="one"><div class="fi-3 big tpl">${FILM_TPL.map(([i, t, d]) => `<div><span>${i}</span><b>${t}</b><small>${d}</small></div>`).join('')}</div></div>`;
    return `<div class="film-low3 two"><div class="film-box"><h3>⏱ 12 分鐘怎麼用</h3>${FILM_PLAN.map(([t, d]) => `<p><b class="fp-t">${t}</b>${d}</p>`).join('')}</div>
      <div class="film-box"><h3>📝 各大組腳本進度</h3>${BIG.map((b, k) => { const f = fr[k] || {}; return `<p class="big${k} fp-g"><b>${b.ic} ${b.n}</b><span>${FILM.map(x => (f[x.k] || '').trim() ? '✅' : '⬜').join('')}</span>${f.tpl != null ? `<small>${FILM_TPL[f.tpl][1]}</small>` : ''}</p>`; }).join('')}</div></div>`; },
  bigshow: s => { const bs = st().bs || {}, done = bs.done || {}, gl = groupsList();
    if (bs.b != null) { const b = BIG[bs.b], mine = gl.filter(g => bigOf(R, g) === +bs.b), pk = (bs.pick || []).map(id => (R.students || {})[id]).filter(Boolean);
      return `<div class="bs-spot big${bs.b}"><div class="bs-head"><span class="bs-now">🎬 首映中</span><h2>${b.ic} ${b.n}</h2><p>${mine.map(g => `第 ${g} 組`).join('・')}</p>${((resp('film')[bs.b] || {}).slogan || '').trim() ? `<div class="bs-slogan">📣 ${esc(resp('film')[bs.b].slogan)}</div>` : ''}</div>
        <div class="bs-pick">${pk.length ? pk.map(x => `<div class="bs-who">🎤 第 ${x.group} 組・<b>${esc(x.name)}</b></div>`).join('') + '<p class="bs-say">「我覺得他們的方法＿＿＿，因為＿＿＿。」</p>' : '<p class="bs-say">▶︎ 先播放影片，播完再抽同學回應</p>'}</div>
        <div class="show-btns"><button class="btn alt" id="bsPick">🎲 抽一位同學回應</button><button class="btn" data-bb="3">全組 ＋3</button><button class="btn" data-bb="5">全組 ＋5</button><button class="btn red" id="bsNext">下一組 ▶︎</button><button class="btn alt" id="bsBack">◀︎ 回列表</button></div></div>`; }
    return `<div class="bigcols">${BIG.map((b, k) => { const mine = gl.filter(g => bigOf(R, g) === k); return `<button class="bigcol big${k} bs-card ${done[k] ? 'done' : ''}" data-bs="${k}" ${mine.length ? '' : 'disabled'}><h3>${b.ic} ${b.n}<small>${b.d}</small></h3><p>${mine.map(g => `第 ${g} 組`).join('<br>') || '（沒有小組）'}</p>${done[k] ? '<em>✔ 播完了</em>' : '<em>點我開始</em>'}</button>`; }).join('')}</div>`; },
  trash: s => teacherShell() + `<div class="phcredit" style="position:absolute;right:16px;bottom:6px">${PHOTO_NOTE}</div>`,
  gameguide: s => { const n = (st().gg ?? 0);
    return `<div class="gg"><div class="gg-steps">${GAME_STEPS.map(([i, t, d], k) => `<div class="gg-step ${k < n ? 'on' : ''} ${k === n - 1 ? 'now' : ''}"><b>${k + 1}</b><span class="gg-ic">${i}</span><div><h3>${t}</h3><p>${d}</p></div></div>`).join('')}</div>
      <div class="gg-rule"><h3>🛡️ 特攻隊守則</h3>${GAME_RULES.map(([i, t]) => `<p><span>${i}</span>${t}</p>`).join('')}
        <div class="gg-who"><b>誰手上有什麼？</b><br>A：一個密碼數字＋一條線索<br>B：另一個密碼數字＋一條線索<br>C（三人組）：B 的那條線索改由 C 拿，是選方法時需要的「另一個原因」</div>
        ${n < GAME_STEPS.length ? `<p class="gg-hint">按 → 看下一步（${n}/${GAME_STEPS.length}）</p>` : '<p class="gg-hint go">準備好了嗎？按 → 開始密室逃脫！</p>'}</div></div>`; },
  agenda: s => s.part === 'goals' ? `<div class="one"><ol class="one-goals">${GOALS.map((g, k) => `<li style="animation-delay:${k * .15}s">${esc(g)}</li>`).join('')}</ol></div>`
    : `<div class="one"><div class="one-route">${AGENDA.map(([i, t, d], k) => `<div class="agd-step" style="animation-delay:${k * .12}s"><b>${k + 1}</b><span class="agd-ic">${i}</span><span class="agd-t">${esc(t)}</span><em>${d}</em></div>`).join('')}</div></div>`,
  cover: s => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;position:relative">
      <div class="pixtitle" style="font-size:140px">BANG！</div>
      <div class="pixtitle" style="font-size:96px">逃出廚餘場</div>
      <div class="t-big" style="color:#fff;text-shadow:4px 4px 0 #1b3d1f">救救剩結食</div>
      <div class="t-card" style="color:#eaf6dc;font-weight:700">教室代碼 <b style="color:var(--gold);font-size:40px">${code}</b>　按 ▶︎ 開始</div>
      <span class="walk" style="bottom:-20px">${sprite('player', 96, 3, 1)}</span>
    </div>`,
  join: s => {
    const qr = `https://api.qrserver.com/v1/create-qr-code/?size=600x600&margin=0&data=${encodeURIComponent(studentURL())}`;
    return `<div style="display:flex;gap:40px;width:100%">
      <div style="text-align:center"><div class="qr"><img src="${qr}" alt="加入教室的 QR Code" onerror="this.replaceWith(document.createTextNode('（QR Code 需要網路）'))"></div>
        <div class="t-card" style="color:#fff;font-weight:800;margin-top:10px">或輸入代碼</div>
        <div class="codebox pixtitle">${code}</div></div>
      <div class="box" style="flex:1;padding:16px 22px;overflow:hidden"><h2 style="font-size:32px;margin-bottom:10px">已加入：${students().length} 人</h2>
        <div class="roster">${students().map(x => `<span>${x.group ? `<b>${x.group}</b>｜` : ''}${esc(x.name)}</span>`).join('') || '<span class="off">等待同學加入⋯</span>'}</div></div>
    </div>`;
  },
  reason: s => {
    const r = vals(resp(s.id)), menu = R.meta.menu || DEFAULT_MENU;
    const dc = menu.map((d, i) => ({ d, n: r.filter(x => x && x.dish === i).length })).sort((a, b) => b.n - a.n).slice(0, 6);
    const rc = REASONS.map(t => ({ t, n: r.filter(x => x && (x.reasons || []).includes(t)).length })).sort((a, b) => b.n - a.n);
    const max = Math.max(1, ...rc.map(x => x.n)), maxd = Math.max(1, ...dc.map(x => x.n));
    const others = r.map(x => x && x.other).filter(Boolean);
    return `<div class="box" style="flex:1;padding:18px 24px"><h2 style="font-size:30px">最容易被倒掉的是⋯</h2>
        ${dc.map(x => `<div class="barrow" style="grid-template-columns:180px minmax(0,1fr) 80px"><span>${esc(x.d)}</span><div class="bar"><i style="width:${x.n / maxd * 100}%;background:#ef5350"></i></div><span>${x.n}</span></div>`).join('')}</div>
      <div class="box" style="flex:1;padding:18px 24px"><h2 style="font-size:30px">為什麼？</h2>
        ${rc.map(x => `<div class="barrow" style="grid-template-columns:260px minmax(0,1fr) 60px;font-size:24px"><span>${esc(x.t)}</span><div class="bar"><i style="width:${x.n / max * 100}%;background:#ffca28"></i></div><span>${x.n}</span></div>`).join('')}
        ${revealed(s) && others.length ? `<div class="wall" style="margin-top:10px">${others.slice(-8).map(o => `<span style="font-size:20px">${esc(o)}</span>`).join('')}</div>` : ''}</div>`;
  },
  think: s => `<div style="flex:1;display:flex;flex-direction:column;gap:24px">
      ${s.tag ? `<div><span class="tag" style="font-size:28px;background:var(--red)">${esc(s.tag)}</span></div>` : ''}
      <div class="box t-big" style="padding:30px 40px">${esc(s.q)}</div>
      ${revealed(s) ? wall(vals(resp(s.id)).filter(Boolean).map(esc)) : answered(s.id)}</div>`,
  show: s => {
    const sh = st().show || {}, done = sh.done || {}, gs = groupScores(R), sc = g => gs.find(x => x.g === +g) || { total: 0, members: [] };
    if (sh.g) { const g = sh.g, x = sc(g);
      return `<div class="show-spot"><div class="show-mon">${monsterSVG(g, x.total, 260)}</div>
        <div class="show-info"><div class="show-now">🎤 發表中</div><h2>第 ${g} 組</h2><p class="show-names">${x.members.map(m => esc(m.name)).join('、')}</p>
          <div class="show-t" id="showT">30</div>
          <div class="show-say" id="showSay">${sh.say ? `<img src="story/happy.png" alt=""><span>剩結食：${esc(sh.say)}</span>` : ''}</div>
          <div class="show-btns"><button class="btn alt" id="shSay">🍙 剩結食講評</button><button class="btn" data-sb="3">＋3</button><button class="btn" data-sb="5">＋5</button><button class="btn red" id="shNext">下一組 ▶︎</button><button class="btn alt" id="shBack">看全部組別</button></div></div></div>`; }
    const gl = groupsList();
    return `<div class="show-wrap"><div class="show-grid">${gl.map(g => { const x = sc(g); return `<button class="show-card ${done[g] ? 'done' : ''}" data-sg="${g}">${monsterSVG(g, x.total, 90)}<b>第 ${g} 組</b>${done[g] ? '<em>✔ 發表完</em>' : ''}</button>`; }).join('') || '<p class="t-card" style="color:#fff">還沒有組別</p>'}</div>
      <div class="show-tip"><button class="btn" id="shRand">🎲 抽一組</button>　點一組開始發表，每組 30 秒；剩結食當評審，講得好就加分！</div></div>`;
  },
  statement: s => `<div style="flex:1;display:flex;flex-direction:column;justify-content:center;gap:24px">
      <div class="box t-big" style="padding:40px">${esc(s.q || '')}</div>
      ${s.note ? `<div class="t-card" style="color:#fff;font-weight:700;text-align:center;text-shadow:2px 2px 0 #1b3d1f">${esc(s.note)}</div>` : ''}
      ${s.id === 'aha1' ? `<div class="flowline" style="justify-content:center">${['人力', '油料', '經費'].map(x => `<span>${x}</span>`).join('<i>＋</i>')}</div>` : ''}</div>`,
  pairs: s => {
    const gl = groupsList(), none = students().filter(x => !x.group);
    return `<div class="groups">${gl.map(g => { const m = membersOf(g); return `<div class="gcard"><h3>第 ${g} 組</h3>${m.map(x => esc(x.name)).join('、')}${m.length !== 2 ? `<div class="warn">${m.length < 2 ? '還差一位夥伴' : '超過兩人'}</div>` : ''}</div>`; }).join('')}
      ${none.length ? `<div class="gcard"><h3>還沒選組</h3>${none.map(x => esc(x.name)).join('、')}</div>` : ''}</div>`;
  },
  roles: s => {
    return `<div style="display:flex;gap:28px;flex:1">${['A', 'B', 'C'].map(r => `
      <div class="box" style="flex:1;padding:24px;text-align:center"><h2 style="font-size:44px">${r} 同學</h2><p style="font-weight:900">${ROLE_INFO[r].name}</p><p class="t-card" style="font-weight:800">${ROLE_INFO[r].q}</p><div class="stat" style="color:var(--ink);text-shadow:none">${roleCount(r)} 人</div></div>`).join('')}</div>`;
  },
  video: s => {
    const url = R.meta.video || '', m = url.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/);
    const notes = vals(resp('video')).flatMap(x => vals(x)).length;
    return m ? `<iframe style="flex:1;border:6px solid var(--ink);background:#000" src="https://www.youtube.com/embed/${m[1]}?rel=0" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe>`
      : `<div class="box t-card" style="flex:1;padding:30px;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:14px"><div style="font-size:90px">🎬</div><p>請在這裡播放影片（建立教室時可以貼上 YouTube 網址）。</p><p class="small">同學一邊看，一邊在平板上記下線索：已記下 ${notes} 筆</p></div>`;
  },
  share: s => {
    const notes = resp('video'), byRole = { 1: [], 2: [] };
    for (const [id, o] of ents(notes)) { for (const t of vals(o)) byRole[roleOf(id) === 'A' ? 1 : 2].push(t); }
    const tally = arr => { const m = {}; for (const t of arr) { const k = String(t).trim(); if (k) m[k] = (m[k] || 0) + 1; } return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 14); };
    return `${[['A 同學｜經過哪些地方', 1], ['B 同學｜誰或什麼機器在處理', 2]].map(([t, k]) => `<div class="box" style="flex:1;padding:18px 22px;overflow:hidden"><h2 style="font-size:30px;margin-bottom:10px">${t}</h2>
      <div class="wall">${tally(byRole[k]).map(([w, n]) => `<span>${esc(w)}${n > 1 ? `<b>×${n}</b>` : ''}</span>`).join('') || '<span>等待同學分享⋯</span>'}</div>
      ${revealed(s) ? `<div class="t-card" style="margin-top:12px;font-weight:800">廚餘最後去了哪裡？→ ${vals(resp('share')).filter(Boolean).slice(-4).map(esc).join('／') || '⋯'}</div>` : ''}</div>`).join('')}`;
  },
  sort: s => {
    const r = vals(resp(s.id)).filter(a => Array.isArray(a) && a.length === FLOW.length);
    const full = r.filter(a => a.every((x, i) => x === FLOW[i])).length;
    const pos = FLOW.map((f, i) => r.filter(a => a[i] === f).length);
    return `<div style="flex:1;display:flex;flex-direction:column;gap:22px">
      <div class="t-card" style="color:#fff;font-weight:800">已送出 ${r.length} / ${students().length} 人${revealed(s) ? `　全部排對：<span style="color:var(--gold)">${full} 人</span>` : ''}</div>
      ${revealed(s) ? `<div class="flowline flowph">${FLOW.map((f, i) => `<span>${photoTag(FLOW_PHOTOS[f])}${i + 1}. ${f}<br><small style="font-size:20px;color:#555">${r.length ? Math.round(pos[i] / r.length * 100) : 0}% 排對</small></span>`).join('<i>▶︎</i>')}</div><div class="phcredit">${PHOTO_CREDIT}</div>
        <div class="box t-card" style="padding:18px 24px">每一個步驟，都要花費 <b class="hl">人力、油料與經費</b>。步驟愈多，消耗愈多資源。</div>`
      : `<div class="flowline">${[...FLOW].sort(() => .5 - Math.random()).sort((a, b) => hashStr(a) - hashStr(b)).map(f => `<span>${f}</span>`).join('')}</div><div class="t-card" style="color:#eaf6dc">按「揭曉」公布正確流程</div>`}</div>`;
  },
  data: s => `<div class="box" style="flex:1;padding:20px 26px"><span class="tag">${MOCK_NOTE}</span>
      <table class="tbl" style="margin-top:12px">${DATA_ROWS.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('')}</table>
      <div class="t-card" style="margin-top:14px">${DATA_Q.map(q => `▶︎ ${q}`).join('<br>')}</div></div>`,
  game: s => {
    const list = students(), gm = R.game || {};
    const done = list.filter(x => gm[x.id]?.escaped).length, rv = !!(st().reveal || {}).draft;
    return `<div style="flex:1;display:flex;flex-direction:column;gap:12px;min-height:0">
      <div style="display:flex;gap:14px;align-items:center;color:#fff;font-size:26px;font-weight:800">
        <span>已逃出 ${done} / ${list.length} 人</span><span class="sp" style="flex:1"></span>
        <button class="btn" id="draftBtn">${rv ? '已公布參考草稿 ✔︎' : '公布參考草稿'}</button></div>
      <div class="gamegrid">${list.map(x => { const g = gm[x.id] || {}, cl = (g.clues || []).filter(c => c !== 'cv').length, u = g.unlocked || {};
        return `<div class="gs"><b>${x.group ? x.group + '｜' : ''}${esc(x.name)}</b><div class="st">
          <em class="${cl >= 4 ? 'ok' : ''}">線索 ${cl}</em><em class="${u[1] ? 'ok' : ''}">鎖1</em><em class="${u[2] ? 'ok' : ''}">鎖2</em>
          <em class="${g.escaped ? 'ok' : ''}">${g.escaped ? '逃出' : g.timeUp ? '時間到' : g.left != null ? fmtTime(g.left) : '未開始'}</em></div></div>`; }).join('')}</div></div>`;
  },
  proposal: s => gallery(g => { const p = G(g).proposal || {}; return PROP_FIELDS.map(f => `<div style="font-size:18px;margin-top:4px"><b>${f.t.slice(3, 8)}</b> ${p[f.k] ? '✅' : '⬜'} <span class="small">${esc((p[f.k] || '').slice(0, 26))}</span></div>`).join(''); }),
  compare: s => gallery(g => { const c = vals(G(g).compare || {}); return c.length ? c.map(x => `<div style="font-size:18px">▶︎ ${esc(x.field)}：${esc(x.note)}</div>`).join('') : '<span class="small">比較中⋯</span>'; }),
  decorate: s => `<div class="gallery">${groupsList().map(g => { const p = G(g).proposal || {}; return `<figure data-g="${g}">${p.img ? `<img src="${p.img}" alt="第 ${g} 組插圖">` : '<div style="aspect-ratio:8/5;display:flex;align-items:center;justify-content:center;font-size:22px;color:#999">繪製中⋯</div>'}<figcaption>第 ${g} 組：${esc(p.slogan || '')}</figcaption></figure>`; }).join('')}</div>`,
  peer: s => { const gl = groupsList(), seen = new Set(), pairs = [];
    for (const g of gl) { const q = partnerGroup(g, gl); if (q && !seen.has(g)) { pairs.push([g, q]); seen.add(g); seen.add(q); } }
    return `<div style="width:100%"><div class="groups">${pairs.map(([a, b]) => `<div class="gcard" style="text-align:center;font-size:30px"><b>第 ${a} 組 ⇄ 第 ${b} 組</b></div>`).join('') || '<p>還沒有組別</p>'}</div>
      <div class="t-card" style="margin-top:20px">交換紙本提案單，用便利貼寫：① 一個問題（你們小組是根據哪筆資料決定的呢？／如果發生＿＿，你們會怎麼調整？）② 一個建議</div></div>`; },
  revise: s => `<div class="wall" style="width:100%">${groupsList().map(g => { const r = G(g).revise; return r ? `<span style="font-size:24px">第 ${g} 組：我們把 <b>${esc(r.from)}</b> 改成 <b>${esc(r.to)}</b>，因為 ${esc(r.why)}</span>` : ''; }).join('') || '<span>等待各組修改⋯</span>'}</div>`,
  exit: s => { const r = ents(resp(s.id)).filter(([, v]) => v && v.can);
    return `<div style="flex:1;display:flex;flex-direction:column;gap:14px"><div class="box t-card" style="padding:14px 22px">下次吃營養午餐時，我可以＿＿＿。這樣能減少廚餘，因為＿＿＿。</div>
      ${answered(s.id)}${revealed(s) ? wall(r.slice(-14).map(([, v]) => `我可以 <b style="color:var(--red);margin:0">${esc(v.can)}</b>`)) : ''}</div>`; },
  tf: s => { const t = st().tf || { i: 0, show: false }, q = TF[t.i || 0], r = vals((resp('tf'))[t.i || 0] || {});
    const yes = r.filter(v => v === true).length, no = r.filter(v => v === false).length;
    return `<div style="flex:1;display:flex;flex-direction:column;gap:22px">
      <div class="t-card" style="color:#fff;font-weight:800">第 ${(t.i || 0) + 1} / ${TF.length} 題
        <button class="btn sm" id="tfPrev" ${t.i ? '' : 'disabled'}>上一題</button> <button class="btn sm" id="tfNext" ${(t.i || 0) < TF.length - 1 ? '' : 'disabled'}>下一題</button></div>
      <div class="box t-big" style="padding:30px">${esc(q.q)}</div>
      <div style="display:flex;gap:28px;justify-content:center">${[['⭕', yes, true], ['❌', no, false]].map(([m, n, a]) => `<div class="box" style="padding:14px 40px;text-align:center;font-size:60px;font-weight:900;${t.show && q.a === a ? 'outline:10px solid var(--gold)' : ''}">${m} ${t.show ? n : ''}</div>`).join('')}</div>
      ${t.show ? `<div class="box t-card" style="padding:14px 22px"><b class="hl">${q.a ? '⭕ 正確' : '❌ 錯誤'}</b>：${esc(q.why)}</div>` : ''}</div>`; },
  end: s => `<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:30px;position:relative">
      <div class="pixtitle" style="font-size:90px;text-align:center">恭喜大家<br>今天成功完成任務！</div>
      <div class="t-big" style="color:#fff;font-size:44px;text-shadow:3px 3px 0 #1b3d1f">以後也要繼續減少生活中的剩食唷！</div>
      <div>${['player', 'boy', 'girl', 'jie', 'wang', 'worker'].map((k, i) => sprite(k, 96, 1, i % 3)).join('')}</div></div>`,
  self: s => { const r = vals(resp(s.id));
    return `<div class="box" style="flex:1;padding:22px 28px">${SELF.map((q, i) => { const a = r.filter(x => x && x[i] === 1).length, b = r.filter(x => x && x[i] === 2).length, n = a + b;
      return `<div style="margin:14px 0"><div class="t-card" style="font-weight:800">${i + 1}. ${esc(q)}</div><div class="barrow" style="grid-template-columns:minmax(0,1fr) 300px"><div class="bar"><i style="width:${n ? a / n * 100 : 0}%;background:#66bb6a"></i><i style="width:${n ? b / n * 100 : 0}%;background:#ffca28"></i></div><span style="font-size:22px">做到 ${a}｜需要提示 ${b}</span></div></div>`; }).join('')}</div>`; },
};

function gallery(inner) {
  return `<div class="groups">${groupsList().map(g => `<div class="gcard" data-g="${g}" style="cursor:pointer"><h3>第 ${g} 組 <span class="small">${membersOf(g).map(m => esc(m.name)).join('、')}</span></h3>${inner(g)}</div>`).join('') || '<p class="t-card" style="color:#fff">還沒有組別</p>'}</div>`;
}
function zoomView() {
  const g = zoomG, p = G(g).proposal || {};
  return `<div id="zoom" style="position:absolute;inset:30px;z-index:9;display:flex"><div class="box" style="flex:1;padding:24px 32px;overflow:hidden;position:relative">
    <h2 style="font-size:40px">第 ${g} 組｜營養午餐剩食減量行動提案</h2><p class="small" style="font-size:22px">${membersOf(g).map(m => esc(m.name)).join('、')}</p>
    <div style="display:flex;gap:26px;margin-top:10px"><div style="flex:1.4">${PROP_FIELDS.map(f => `<h3 style="font-size:26px;margin-top:10px">${f.t}</h3><p class="t-card">${nl(p[f.k] || '（尚未填寫）')}</p>`).join('')}</div>
    <div style="flex:1">${p.img ? `<img src="${p.img}" style="width:100%;border:4px solid var(--ink)" alt="插圖">` : ''}${p.slogan ? `<div class="t-card" style="font-weight:900;font-size:34px;margin-top:10px">「${esc(p.slogan)}」</div>` : ''}</div></div>
    <button class="btn" id="zClose" style="position:absolute;right:20px;top:16px">關閉 ✕</button></div></div>`;
}

const fillT = t => t.replace('{dump}', topDump(resp('tg'), R.meta.menu || DEFAULT_MENU) || '青菜');
let storyT = [];
function stopStory() { storyT.forEach(t => { clearTimeout(t); clearInterval(t); }); storyT = []; }
let storyAsked = false, storyShown = false; const storyCtl = {};
function storySync(s) {
  const q = $('#styQ'); if (!q || !s.q) return;
  const r = vals(resp(s.id)), cnt = s.opts.map((_, j) => r.filter(v => v === j).length), mx = Math.max(1, ...cnt), on = !!(st().reveal || {})[s.id];
  if (!storyAsked && !on) { q.classList.add('hidden'); return; }
  const top = cnt.indexOf(Math.max(...cnt));
  const hi = s.a != null ? s.a : top;
  const h = `<div class="sty-qt">📱 ${esc(s.q)}</div>${s.opts.map((o, j) => `<div class="sty-opt ${on ? '' : 'hide'} ${on && j === hi && r.length ? 'top' : ''}"><span>${'ABCD'[j]}. ${esc(o)}${on && s.a === j ? ' ✔︎' : ''}</span>${on ? `<i><b style="width:${cnt[j] / mx * 100}%"></b></i><em>${cnt[j]}</em>` : ''}</div>`).join('')}<div class="sty-cnt">已作答 ${r.length} / ${students().length} 人${on ? '' : '　　老師按「揭曉結果」看剩結食怎麼說'}</div>`;
  if (q._h !== h) { q.innerHTML = h; q._h = h; } q.classList.remove('hidden'); q.classList.toggle('ask', !on); $('.sty').classList.toggle('asking', !on);
  if (on && !storyShown) {
    storyShown = true; stopStory();
    const A = s.after; $('#styFace').src = `story/${A.f}.png`; $('#styFace').className = 'sty-mascot bob';
    $('#styText').textContent = fillT(A.t).replace('{top}', r.length ? s.opts[top] : '……'); $('#styName').textContent = '剩結食'; $('#styBox').classList.remove('narr'); $('#styFace').style.visibility = ''; $('#styM').classList.remove('hidden');
    const f = prevHearts(s); if ((s.hearts ?? f) > f && !$$('#styH i.gain').length) setHearts(f, s.hearts);
  }
  if (!on && storyShown) { storyShown = false; $('#styM').classList.add('hidden'); }
}
// 愛心：每一頁劇情先顯示上一頁的愛心數，再變成這一頁的（掉愛心或回愛心）
function prevHearts(s) { let h = 3; for (const x of SLIDES) { if (x === s) break; if (x.kind === 'story' && x.hearts != null) h = x.hearts; } return h; }
function heartStep(s, li) {
  const from = prevHearts(s), to = s.hearts ?? from; if (from === to) return;
  const at = to < from ? 1 : (s.q ? 99 : 0); if (li !== at) return;  // 掉愛心配第 2 句；回愛心配第 1 句（有問題的頁，揭曉後才回）
  setHearts(from, to);
}
function setHearts(from, to) {
  const hs = $$('#styH i'); if (!hs.length) return;
  // 不放進 storyT：老師快速按 → 跳句時，愛心動畫也要跑完
  if (to < from) for (let k = from - 1, n = 0; k >= to; k--, n++) setTimeout(() => { hs[k].classList.remove('on'); hs[k].classList.add('lost'); }, n * 350);
  else { for (let k = from, n = 0; k < to; k++, n++) setTimeout(() => { hs[k].classList.add('on', 'gain'); }, n * 400);
    const p = $('#styHp'); if (p) { p.textContent = `+${to - from} ❤`; p.classList.remove('hidden'); } }
}
function runStory(s) {
  const box = $('#styText'), face = $('#styFace'); if (!box) return;
  let li = 0, typing = false, full = '';
  const show = i => {
    stopStory(); li = i; const L = s.lines[i]; full = fillT(L.t); typing = true;
    const nar = L.f === 'narr'; $('#styName').textContent = nar ? '📢 旁白' : '剩結食'; $('#styBox').classList.toggle('narr', nar); face.style.visibility = nar ? 'hidden' : '';
    if (nar) { let k = 0; box.textContent = ''; const iv = setInterval(() => { box.textContent = full.slice(0, ++k); if (k >= full.length) { clearInterval(iv); finish(); } }, 55); storyT.push(iv); return; }
    face.src = `story/${L.f}.png`; face.className = 'sty-mascot'; void face.offsetWidth; face.classList.add(['shock', 'cry'].includes(L.f) ? 'shake' : 'bob');
    let k = 0; box.textContent = '';
    const iv = setInterval(() => { box.textContent = full.slice(0, ++k); if (k >= full.length) { clearInterval(iv); finish(); } }, 55); storyT.push(iv);
  };
  const finish = () => {
    typing = false; box.textContent = full;
    heartStep(s, li);
    if (li < s.lines.length - 1) { /* 老師按下一句（不自動跳）*/ }
    else if (!s.q) storyT.push(setTimeout(() => $('#styM').classList.remove('hidden'), 600));
    else { storyAsked = true; storySync(s); }
  };
  storyCtl.next = () => {
    if (storyShown) return false;
    if (typing) { stopStory(); finish(); return true; }
    if (li < s.lines.length - 1) { show(li + 1); return true; }
    if (s.q) { if (!storyAsked) { storyAsked = true; storySync(s); } db.set(`${P()}/state/reveal/${s.id}`, true); return true; }
    if ($('#styM').classList.contains('hidden')) { stopStory(); $('#styM').classList.remove('hidden'); return true; }
    return false;
  };
  $('#styBox').onclick = () => storyCtl.next();
  storyAsked = false; storyShown = false; show(0);
}
const roleOf = id => ((R.students || {})[id] || {}).role || 'A';
const roleCount = r => students().filter(x => (x.role || 'A') === r).length;
const SAYS = ['證據講得好清楚，我好感動！', '這個方法明天就可以做到！', '你們有想到困難怎麼解決，超厲害！', '標語好好記，我要貼在餐桶上！', '分工合作的樣子好像真正的特攻隊！', '有用到午餐紀錄的資料，好有說服力！'];
function bsGo(k) { const bs = st().bs || {}; db.set(P() + '/state/bs', { done: { ...(bs.done || {}), [k]: true }, b: k, pick: [] }); }
function bsNext() { const bs = st().bs || {}, done = bs.done || {}, gl = groupsList(), left = [0, 1, 2, 3].filter(k => !done[k] && gl.some(g => bigOf(R, g) === k)); if (left.length) { bsGo(left[0]); return true; } if (bs.b != null) { db.update(P() + '/state/bs', { b: null, pick: null }); return true; } return false; }
function showGo(g) { const sh = st().show || {}; db.set(P() + '/state/show', { done: { ...(sh.done || {}), [g]: true }, g: +g, end: now() + 30000 }); }
function showNext() { const sh = st().show || {}, done = sh.done || {}, left = groupsList().filter(g => !done[g]); if (left.length) { showGo(left[0]); return true; } if (sh.g) { db.update(P() + '/state/show', { g: null }); return true; } return false; }
function bind(s) {
  $$('#stage [data-rep]').forEach(b => b.onclick = () => { const k = +b.dataset.rep, ids = groupsList().filter(g => bigOf(R, g) === k).flatMap(g => membersOf(g)).map(m => m.id), cur = (st().rep || {})[k], pool = ids.length > 1 ? ids.filter(i => i !== cur) : ids; if (!pool.length) return; db.set(`${P()}/state/rep/${k}`, pool[Math.floor(Math.random() * pool.length)]); });
  $$('#stage [data-rb]').forEach(b => b.onclick = () => { for (const g of groupsList().filter(g => bigOf(R, g) === +b.dataset.rb)) addBonus(g, +b.dataset.n); const rc = b.getBoundingClientRect(), f = document.createElement('div'); f.className = 'sb-float'; f.textContent = '+' + b.dataset.n; f.style.left = (rc.left + rc.width / 2) + 'px'; f.style.top = rc.top + 'px'; document.body.appendChild(f); setTimeout(() => f.remove(), 900); });
  $$('#stage [data-bg]').forEach(c => c.onclick = () => { const g = c.dataset.bg; db.set(`${P()}/state/big/${g}`, (bigOf(R, g) + 1) % 4); });
  $$('#stage [data-bs]').forEach(c => c.onclick = () => bsGo(+c.dataset.bs));
  const bp = $('#bsPick'); if (bp) bp.onclick = () => { const bs = st().bs || {}, mine = new Set(groupsList().filter(g => bigOf(R, g) === +bs.b).map(Number)), used = new Set(bs.pick || []);
    const pool = students().filter(x => !mine.has(+x.group) && !used.has(x.id)); if (!pool.length) return; const x = pool[Math.floor(Math.random() * pool.length)]; db.set(P() + '/state/bs/pick', [...(bs.pick || []), x.id]); };
  const bn = $('#bsNext'); if (bn) bn.onclick = bsNext;
  const bb = $('#bsBack'); if (bb) bb.onclick = () => db.update(P() + '/state/bs', { b: null, pick: null });
  $$('#stage [data-bb]').forEach(b => b.onclick = () => { const bs = st().bs || {}; for (const g of groupsList().filter(g => bigOf(R, g) === +bs.b)) addBonus(g, +b.dataset.bb); const rc = b.getBoundingClientRect(), f = document.createElement('div'); f.className = 'sb-float'; f.textContent = '+' + b.dataset.bb; f.style.left = (rc.left + rc.width / 2) + 'px'; f.style.top = rc.top + 'px'; document.body.appendChild(f); setTimeout(() => f.remove(), 900); });
  $$('#stage [data-sg]').forEach(c => c.onclick = () => showGo(c.dataset.sg));
  const sr = $('#shRand'); if (sr) sr.onclick = () => { const done = (st().show || {}).done || {}, l = groupsList().filter(g => !done[g]); if (l.length) showGo(l[Math.floor(Math.random() * l.length)]); };
  const sn = $('#shNext'); if (sn) sn.onclick = showNext;
  const sbk = $('#shBack'); if (sbk) sbk.onclick = () => db.update(P() + '/state/show', { g: null });
  const ss = $('#shSay'); if (ss) ss.onclick = () => db.update(P() + '/state/show', { say: SAYS[Math.floor(Math.random() * SAYS.length)] });
  $$('#stage [data-sb]').forEach(b => b.onclick = () => { const g = (st().show || {}).g, n = +b.dataset.sb; if (!g) return; db.set(`${P()}/bonus/${g}`, (+((R.bonus || {})[g]) || 0) + n);
    const rc = b.getBoundingClientRect(), f = document.createElement('div'); f.className = 'sb-float'; f.textContent = '+' + n; f.style.left = (rc.left + rc.width / 2) + 'px'; f.style.top = rc.top + 'px'; document.body.appendChild(f); setTimeout(() => f.remove(), 900); });
  $$('#stage [data-g]').forEach(c => c.onclick = () => { zoomG = c.dataset.g; render(); });
  const z = $('#zClose'); if (z) z.onclick = () => { zoomG = null; render(); };
  const d = $('#draftBtn'); if (d) d.onclick = () => db.set(P() + '/state/reveal/draft', !(st().reveal || {}).draft);
  const tp = $('#tfPrev'), tn = $('#tfNext');
  if (tp) tp.onclick = () => db.set(P() + '/state/tf', { i: Math.max(0, (st().tf?.i || 0) - 1), show: false });
  if (tn) tn.onclick = () => db.set(P() + '/state/tf', { i: Math.min(TF.length - 1, (st().tf?.i || 0) + 1), show: false });
}

function exportCSV() {
  const menu = R.meta.menu || DEFAULT_MENU, rows = [['組別', '姓名', ...menu.map(d => '投票-' + d), '最容易倒掉', '原因', '角色', '影片筆記', '排序', '資料題回答', ...CLIP.cps.map((c, i) => c.open ? '新聞-我們可以做什麼' : '新聞猜猜看' + (i + 1)), '遊戲-逃出', '遊戲-第一關', '遊戲-第二關', '出場券-我可以', '出場券-因為', ...TF.map((_, i) => '是非' + (i + 1)), ...SELF.map((_, i) => '自評' + (i + 1))]];
  for (const x of students()) {
    const tg = resp('tg'), rs = resp('reason')[x.id] || {}, g = (R.game || {})[x.id] || {}, ex = resp('exit')[x.id] || {}, sf = resp('self')[x.id] || {};
    const rec = l => { const r = (g.rec || {})[l]; return r ? `${r.choice}｜線索:${(r.clues || []).map(c => CLUE_NAMES[c] || c).join('、')}｜困難:${r.diff || ''}${r.extra ? '｜' + r.extra : ''}` : ''; };
    rows.push([x.group, x.name, ...menu.map((_, i) => ({ 1: '喜歡', 0: '不喜歡' })[(tg[i] || {})[x.id]] ?? ''), menu[rs.dish] || '', [...(rs.reasons || []), rs.other].filter(Boolean).join('、'),
      (x.role || '') + ' 同學', vals(resp('video')[x.id]).join('、'), (resp('sort')[x.id] || []).join('→'), resp('data')[x.id] || '',
      ...CLIP.cps.map((c, i) => { const a = (resp('clip')[i] || {})[x.id]; return c.open ? (a || '') : a === undefined ? '' : a === c.a ? '對' : '錯'; }),
      g.escaped ? '是' : g.timeUp ? '時間到' : '', rec(1), rec(2), ex.can || '', ex.why || '',
      ...TF.map((q, i) => { const a = ((resp('tf')[i]) || {})[x.id]; return a === undefined ? '' : (a === q.a ? '對' : '錯'); }),
      ...SELF.map((_, i) => ({ 1: '我可以做到', 2: '我還需要提示' })[sf[i]] || '')]);
  }
  rows.push([]); rows.push(['組別', '組員', ...PROP_FIELDS.map(f => f.t), '標語', '比較紀錄', '收到的回饋', '修改']);
  for (const g of groupsList()) {
    const p = G(g).proposal || {}, r = G(g).revise;
    rows.push([g, membersOf(g).map(m => m.name).join('、'), ...PROP_FIELDS.map(f => p[f.k] || ''), p.slogan || '',
      vals(G(g).compare).map(c => `${c.field}:${c.note}`).join('／'), ents(G(g).feedback).map(([k, f]) => `第${k}組：${f.q || ''} ${f.ask || ''}｜建議：${f.tip || ''}`).join('／'),
      r ? `我們把${r.from}改成${r.to}，因為${r.why}` : '']);
  }
  csvDownload(`剩食課堂紀錄_${code}.csv`, rows);
}
