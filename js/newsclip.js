// 緊急新聞快報：影片播到關鍵處自動暫停，全班用平板「猜猜看」，揭曉後影片繼續播出答案
import { esc, vals, cloudData, cloudBox, layoutClouds } from './common.js';

export const CLIP = {
  src: 'media/news.mp4',
  cps: [
    { q: '影片說，全台灣「每天」平均要清運多少公噸的廚餘？', opts: ['約 14 公噸', '約 145 公噸', '約 1459 公噸', '約 14590 公噸'], a: 2, after: '每天平均 1459 公噸！' },
    { q: '每天還有 735 公噸廚餘要找地方處理，大約和幾頭大象一樣重？', opts: ['7 頭', '47 頭', '147 頭', '1470 頭'], a: 2, after: '約 147 頭大象！也能裝滿 7 座標準游泳池。' },
    { q: '送進焚化爐的垃圾裡，大約有多少是廚餘？', opts: ['約一成', '約三成', '約五成', '約九成'], a: 1, after: '約三成！廚餘水分多，會讓焚化爐燒不完全。' },
    { q: '小朋友，我們可以做些什麼呢？', open: true },
  ],
};

// ---------- 音效 ----------
let AC = null;
const ac = () => { try { AC ||= new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) {} return AC; };
function beep(f, d, v = .2, type = 'square', at = 0) { const a = ac(); if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, a.currentTime + at); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + at + d); o.connect(g).connect(a.destination); o.start(a.currentTime + at); o.stop(a.currentTime + at + d); }
const SND = {
  siren: () => {}, _siren: () => { for (let k = 0; k < 6; k++) beep(k % 2 ? 660 : 880, .26, .16, 'square', k * .28); },
  ding: () => {}, _ding: () => { beep(1046, .15, .2); beep(1568, .3, .2, 'square', .12); },
  reveal: () => {}, _reveal: () => { [523, 659, 784].forEach((f, k) => beep(f, .18, .18, 'square', k * .09)); },
};

export function teacherShell() {
  return `<div class="nv2" id="nv">
    <video id="nvVid" preload="auto" playsinline></video>
    <div class="nv2-start" id="nvIntro"><button class="btn" id="nvPlay">▶︎ 全螢幕播放影片</button>
      <p class="nv-hint" id="nvHint">看完影片後，會用平板回答幾個問題</p>
      <label class="nv-pick">選擇其他影片檔<input type="file" id="nvFile" accept="video/*" hidden></label></div>
    <div class="nv2-ctl" id="nvCtl"><button id="nvPP" title="播放／暫停">⏸</button><button id="nvBack" title="倒退 10 秒">⟲ 10</button><button id="nvSkip">看完了，開始問答 ▶︎</button></div>
    <div class="nv-ask hidden" id="nvAsk"></div>
    <div class="nv2-qbar hidden" id="nvQbar"><button class="btn" id="nvGo">揭曉答案</button><button class="btn" id="nvNext">下一題 ▶︎</button><button class="btn alt sm" id="nvReplay">⟲ 重看影片</button></div>
  </div>`;
}

export function makeTeacher(ctx) {
  // ctx: { $, db, path(), state(), resp(), count() }
  const $ = ctx.$; let hideT = 0;
  const C = () => ctx.state().clip || { cp: -1, phase: 'intro', done: {} };
  const put = v => ctx.db.set(ctx.path() + '/state/clip', v);
  const startQuiz = () => { const c = C(); if (c.phase === 'ask' || c.phase === 'reveal' || c.phase === 'done') return; $('#nvVid').pause(); exitFs(); SND.ding(); put({ ...c, cp: 0, phase: 'ask' }); };
  const exitFs = () => { try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {} };

  function bind() {
    const v = $('#nvVid'), el = $('#nv');
    v.src = CLIP.src;
    v.onerror = () => { $('#nvHint').innerHTML = '找不到影片檔 <b>media/news.mp4</b>，請按下方「選擇其他影片檔」'; };
    $('#nvFile').onchange = e => { const f = e.target.files[0]; if (f) { v.src = URL.createObjectURL(f); $('#nvHint').textContent = '已載入：' + f.name; } };
    $('#nvPlay').onclick = () => {
      ac(); try { el.requestFullscreen?.(); } catch (e) {}
      $('#nvIntro').classList.add('hidden'); el.classList.add('playing'); v.play(); put({ ...C(), phase: 'play' });
    };
    v.onclick = () => { v.paused ? v.play() : v.pause(); };
    $('#nvPP').onclick = () => { v.paused ? v.play() : v.pause(); };
    $('#nvBack').onclick = () => { v.currentTime = Math.max(0, v.currentTime - 10); };
    $('#nvSkip').onclick = startQuiz;
    v.onended = startQuiz;
    v.onplay = () => { $('#nvPP').textContent = '⏸'; }; v.onpause = () => { $('#nvPP').textContent = '▶︎'; };
    el.onmousemove = () => { el.classList.add('ctl'); clearTimeout(hideT); hideT = setTimeout(() => el.classList.remove('ctl'), 2200); };
    $('#nvGo').onclick = () => { const c = C(); if (c.phase !== 'ask') return; ac(); SND.reveal(); put({ ...c, phase: 'reveal', done: { ...(c.done || {}), [c.cp]: true } }); };
    $('#nvNext').onclick = () => { const c = C(); const n = c.cp + 1; if (n < CLIP.cps.length) put({ ...c, cp: n, phase: 'ask', done: { ...(c.done || {}), [c.cp]: true } }); else put({ ...c, phase: 'done', done: { ...(c.done || {}), [c.cp]: true } }); };
    $('#nvReplay').onclick = () => { put({ cp: -1, phase: 'play', done: C().done || {} }); el.classList.add('playing'); $('#nvIntro').classList.add('hidden'); v.currentTime = 0; v.play(); try { el.requestFullscreen?.(); } catch (e) {} };
  }

  function sync() {
    const el = $('#nv'); if (!el) return; if (!el._bound) { el._bound = true; bind(); }
    const c = C(), n = ctx.count(), quiz = ['ask', 'reveal', 'done'].includes(c.phase);
    el.classList.toggle('quiz', quiz);
    if (quiz) { el.classList.remove('playing'); $('#nvIntro').classList.add('hidden'); }
    $('#nvQbar').classList.toggle('hidden', !quiz);
    const cp = CLIP.cps[c.cp];
    $('#nvGo').classList.toggle('hidden', !(c.phase === 'ask' && cp && !cp.open));
    $('#nvNext').classList.toggle('hidden', !(c.phase === 'reveal' || (c.phase === 'ask' && cp?.open)));
    $('#nvNext').textContent = c.cp + 1 >= CLIP.cps.length ? '完成 ✔︎' : '下一題 ▶︎';
    const ask = $('#nvAsk');
    if (quiz && c.phase !== 'done' && cp) {
      const r = ctx.resp()[c.cp] || {}, vs = vals(r);
      let h;
      if (cp.open) h = `<div class="nv-tag">最後的問題</div><div class="nv-q">${esc(cp.q)}</div>${cloudBox(cloudData(vals(r)))}<div class="nv-cnt">已回答 ${vs.filter(Boolean).length} / ${n} 人</div>`;
      else { const cnt = cp.opts.map((_, j) => vs.filter(x => x === j).length), mx = Math.max(1, ...cnt), rv = c.phase === 'reveal', ok = cnt[cp.a];
        h = `<div class="nv-tag">影片問答 ${c.cp + 1} / ${CLIP.cps.length - 1}</div><div class="nv-q">${esc(cp.q)}</div><div class="nv-opts">${cp.opts.map((o, j) => `<div class="nv-opt ${rv && j === cp.a ? 'right' : ''}"><span class="nv-l">${'ABCD'[j]}</span><span class="nv-o">${esc(o)}</span><span class="nv-b"><i style="width:${cnt[j] / mx * 100}%"></i></span><b>${cnt[j]}</b></div>`).join('')}</div>
          <div class="nv-cnt">${rv ? `<span class="nv-ans">✔︎ ${esc(cp.after)}　全班 ${ok} / ${vs.length} 人答對！</span>` : `已作答 ${vs.length} / ${n} 人`}</div>`; }
      if (ask._h !== h) { ask.innerHTML = h; ask._h = h; ask.classList.remove('hidden'); layoutClouds(ask); }
      ask.classList.remove('hidden');
    } else if (c.phase === 'done') {
      const h = `<div class="nv-q" style="text-align:center;margin:auto">影片問答完成！🎉<br><span style="font-size:30px;color:#555">可以翻到下一頁「小組分享」</span></div>`;
      if (ask._h !== h) { ask.innerHTML = h; ask._h = h; } ask.classList.remove('hidden');
    } else ask.classList.add('hidden');
  }
  return { sync };
}

// ---------- 學生端 ----------
export function studentView(c, mine, allMine) {
  const badges = CLIP.cps.filter((cp, i) => !cp.open && allMine[i] === cp.a && (c.done || {})[i]).length;
  const badgeRow = `<div class="nvs-badges">${CLIP.cps.filter(cp => !cp.open).map((_, i) => `<span class="${i < badges ? 'on' : ''}">🏅</span>`).join('')}</div>`;
  if (!c || c.phase === 'intro' || c.phase === 'play' || c.cp < 0) return `<div class="nvs"><div class="nvs-tv">📺</div><p class="s-q" style="text-align:center">看大螢幕的影片！<br>看完後會在這裡回答問題，答對可以得到情報徽章。</p>${badgeRow}</div>`;
  const cp = CLIP.cps[c.cp];
  if (c.phase === 'done') return `<div class="nvs"><p class="s-q" style="text-align:center">影片問答完成！<br>你獲得了 ${badges} 枚情報徽章</p>${badgeRow}${mine ? `<p class="peerbox">我想到的：${esc(mine)}</p>` : ''}</div>`;
  if (c.phase === 'ask' && cp.open) return `<div class="nvs"><div class="s-q">${esc(cp.q)}</div><div class="field"><label for="nvAns">寫下你的想法（會出現在大螢幕上）</label><textarea id="nvAns" rows="3" maxlength="40" placeholder="我可以⋯">${esc(mine || '')}</textarea></div><button class="btn" id="nvSend" style="width:100%">送出 ▶︎</button>${badgeRow}</div>`;
  if (c.phase === 'ask') return `<div class="nvs"><div class="nvs-tag">影片問答</div><div class="s-q">${esc(cp.q)}</div><div class="nvs-opts">${cp.opts.map((o, j) => `<button class="opt ${mine === j ? 'on' : ''}" data-j="${j}"><b>${'ABCD'[j]}</b>　${esc(o)}</button>`).join('')}</div><p class="small" style="text-align:center">答案揭曉前都可以改</p>${badgeRow}</div>`;
  // reveal
  const ok = mine === cp.a;
  return `<div class="nvs"><div class="nvs-res ${ok ? 'ok' : 'no'}">${mine === undefined || mine === null ? '😶 這題沒有作答' : ok ? '🎉 答對了！獲得情報徽章' : '😮 差一點！'}</div><p class="s-q" style="text-align:center">${esc(cp.after)}</p>${badgeRow}<p class="small" style="text-align:center">看大螢幕，等老師出下一題⋯</p></div>`;
}
