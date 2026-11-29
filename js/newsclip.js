// 緊急新聞快報：影片播到關鍵處自動暫停，全班用平板「猜猜看」，揭曉後影片繼續播出答案
import { esc, vals } from './common.js';

export const CLIP = {
  src: 'media/news.mp4',
  cps: [
    { t: 3.3, q: '你猜，全台灣「每天」要清運多少公噸的廚餘？', opts: ['約 14 公噸', '約 145 公噸', '約 1459 公噸', '約 14590 公噸'], a: 2, after: '每天平均 1459 公噸！' },
    { t: 30.6, q: '每天還有 735 公噸廚餘要找地方處理，大約和幾頭大象一樣重？', opts: ['7 頭', '47 頭', '147 頭', '1470 頭'], a: 2, after: '約 147 頭大象！也能裝滿 7 座標準游泳池。' },
    { t: 109.5, q: '送進焚化爐的垃圾裡，你猜大約有多少是廚餘？', opts: ['約一成', '約三成', '約五成', '約九成'], a: 1, after: '約三成！廚餘水分多，讓焚化爐燒不完全。' },
    { t: 147, q: '小朋友，我們可以做些什麼呢？', open: true },
  ],
};

// ---------- 音效 ----------
let AC = null;
const ac = () => { try { AC ||= new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) {} return AC; };
function beep(f, d, v = .2, type = 'square', at = 0) { const a = ac(); if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, a.currentTime + at); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + at + d); o.connect(g).connect(a.destination); o.start(a.currentTime + at); o.stop(a.currentTime + at + d); }
const SND = {
  siren: () => { for (let k = 0; k < 6; k++) beep(k % 2 ? 660 : 880, .26, .16, 'square', k * .28); },
  ding: () => { beep(1046, .15, .2); beep(1568, .3, .2, 'square', .12); },
  reveal: () => { [523, 659, 784].forEach((f, k) => beep(f, .18, .18, 'square', k * .09)); },
};

export function teacherShell() {
  return `<div class="nv" id="nv">
    <div class="nv-tv"><div class="nv-screen" id="nvScreen">
      <video id="nvVid" preload="auto" playsinline></video>
      <div class="nv-live">● LIVE｜剩食新聞台</div>
      <div class="nv-ticker"><span>快訊：教室的廚餘桶剛剛爆炸了！記者帶你直擊──全台灣每天的廚餘都去了哪裡？　　快訊：教室的廚餘桶剛剛爆炸了！</span></div>
      <div class="nv-intro" id="nvIntro"><div class="nv-static"></div><div class="nv-breaking">BREAKING NEWS<br><b>緊急新聞快報</b></div><button class="btn" id="nvPlay">▶︎ 開始播放</button>
        <p class="nv-hint" id="nvHint">影片播到一半會暫停，請大家用平板「猜猜看」！</p></div>
      <div class="nv-ask hidden" id="nvAsk"></div>
      <div class="nv-toast hidden" id="nvToast"></div>
    </div><div class="nv-knobs"><i></i><i></i><span>剩食新聞台</span></div></div>
    <div class="nv-side">
      <div class="nv-cps" id="nvCps"></div>
      <div class="nv-ctrl"><button class="btn" id="nvGo">揭曉，繼續播 ▶︎</button><button class="btn alt" id="nvPP">⏸ 暫停</button><button class="btn alt sm" id="nvBack">⟲ 倒退 10 秒</button>
        <label class="btn alt sm nv-pick">選擇影片檔<input type="file" id="nvFile" accept="video/*" hidden></label></div>
    </div></div>`;
}

export function makeTeacher(ctx) {
  // ctx: { $, db, path(), state(), resp(), count(), names(sid) }
  const $ = ctx.$; let toastT = 0;
  const C = () => ctx.state().clip || { cp: -1, phase: 'intro', done: {} };
  const put = v => ctx.db.set(ctx.path() + '/state/clip', v);

  function bind() {
    const v = $('#nvVid');
    v.src = CLIP.src;
    v.onerror = () => { $('#nvHint').innerHTML = '找不到影片檔 <b>media/news.mp4</b>，請按右下「選擇影片檔」'; };
    $('#nvFile').onchange = e => { const f = e.target.files[0]; if (f) { v.src = URL.createObjectURL(f); $('#nvHint').textContent = '已載入：' + f.name; } };
    $('#nvPlay').onclick = () => { ac(); SND.siren(); $('#nvIntro').classList.add('go'); setTimeout(() => { $('#nvIntro').classList.add('hidden'); v.play(); }, 1600); const c = C(); put({ ...c, phase: 'play' }); };
    $('#nvPP').onclick = () => { if (v.paused) { if (C().phase !== 'ask') v.play(); } else v.pause(); };
    $('#nvBack').onclick = () => { v.currentTime = Math.max(0, v.currentTime - 10); };
    $('#nvGo').onclick = () => {
      const c = C(); if (c.phase !== 'ask') return; ac();
      const cp = CLIP.cps[c.cp];
      if (cp.open) { put({ ...c, phase: 'done', done: { ...(c.done || {}), [c.cp]: true } }); return; }
      SND.reveal(); put({ ...c, phase: 'reveal', done: { ...(c.done || {}), [c.cp]: true } });
      const r = vals(ctx.resp()[c.cp]), ok = r.filter(x => x === cp.a).length;
      toast(`✔︎ 正確答案：${cp.opts[cp.a]}　全班 ${ok} / ${r.length} 人猜對！`);
      $('#nvAsk').classList.add('hidden'); setTimeout(() => v.play(), 400);
    };
    v.ontimeupdate = () => {
      const c = C(); if (c.phase === 'ask') return;
      const k = CLIP.cps.findIndex((cp, i) => !(c.done || {})[i] && v.currentTime >= cp.t && v.currentTime < cp.t + 3);
      if (k >= 0) { v.pause(); SND.ding(); put({ ...c, cp: k, phase: 'ask' }); }
    };
    v.onended = () => { const c = C(); const k = CLIP.cps.length - 1; if (!(c.done || {})[k] && c.phase !== 'ask') put({ ...c, cp: k, phase: 'ask' }); };
    v.onplay = () => { $('#nvPP').textContent = '⏸ 暫停'; }; v.onpause = () => { $('#nvPP').textContent = '▶︎ 播放'; };
  }
  function toast(t) { const el = $('#nvToast'); el.textContent = t; el.classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.add('hidden'), 5500); }

  function sync() {
    const el = $('#nv'); if (!el) return; if (!el._bound) { el._bound = true; bind(); }
    const c = C(), n = ctx.count();
    $('#nvCps').innerHTML = '<h3>📺 猜猜看</h3>' + CLIP.cps.map((cp, i) => `<div class="nv-cp ${(c.done || {})[i] ? 'ok' : ''} ${c.cp === i && c.phase === 'ask' ? 'cur' : ''}"><b>${i + 1}</b>${esc(cp.open ? '最後的問題' : cp.q.slice(0, 14) + '⋯')}</div>`).join('');
    $('#nvGo').classList.toggle('hidden', c.phase !== 'ask');
    $('#nvGo').textContent = CLIP.cps[c.cp]?.open ? '完成 ✔︎' : '揭曉，繼續播 ▶︎';
    const ask = $('#nvAsk');
    if (c.phase === 'ask') {
      const cp = CLIP.cps[c.cp], r = ctx.resp()[c.cp] || {}, vs = vals(r);
      let h;
      if (cp.open) h = `<div class="nv-q">${esc(cp.q)}</div><div class="nv-wall">${Object.entries(r).filter(([, t]) => t).slice(-18).map(([, t]) => `<span>${esc(t)}</span>`).join('') || '<span class="nv-wait">寫在平板上，會出現在這裡⋯</span>'}</div><div class="nv-cnt">已回答 ${vs.filter(Boolean).length} / ${n} 人</div>`;
      else { const cnt = cp.opts.map((_, j) => vs.filter(x => x === j).length), mx = Math.max(1, ...cnt);
        h = `<div class="nv-tag">⏸ 影片暫停！快用平板猜猜看</div><div class="nv-q">${esc(cp.q)}</div><div class="nv-opts">${cp.opts.map((o, j) => `<div class="nv-opt"><span class="nv-l">${'ABCD'[j]}</span><span class="nv-o">${esc(o)}</span><span class="nv-b"><i style="width:${cnt[j] / mx * 100}%"></i></span><b>${cnt[j]}</b></div>`).join('')}</div><div class="nv-cnt">已作答 ${vs.length} / ${n} 人</div>`; }
      if (ask._h !== h) { ask.innerHTML = h; ask._h = h; }
      ask.classList.remove('hidden'); $('#nvToast').classList.add('hidden');
    } else ask.classList.add('hidden');
  }
  return { sync };
}

// ---------- 學生端 ----------
export function studentView(c, mine, allMine) {
  const badges = CLIP.cps.filter((cp, i) => !cp.open && allMine[i] === cp.a && (c.done || {})[i]).length;
  const badgeRow = `<div class="nvs-badges">${CLIP.cps.filter(cp => !cp.open).map((_, i) => `<span class="${i < badges ? 'on' : ''}">🏅</span>`).join('')}</div>`;
  if (!c || c.phase === 'intro' || c.phase === 'play' || c.cp < 0) return `<div class="nvs"><div class="nvs-tv">📺</div><p class="s-q" style="text-align:center">看大螢幕的「緊急新聞快報」！<br>影片暫停時，在這裡猜答案，猜對可以得到情報徽章。</p>${badgeRow}</div>`;
  const cp = CLIP.cps[c.cp];
  if (c.phase === 'done') return `<div class="nvs"><p class="s-q" style="text-align:center">新聞快報看完了！<br>你獲得了 ${badges} 枚情報徽章</p>${badgeRow}${mine ? `<p class="peerbox">我想到的：${esc(mine)}</p>` : ''}</div>`;
  if (c.phase === 'ask' && cp.open) return `<div class="nvs"><div class="s-q">${esc(cp.q)}</div><div class="field"><label for="nvAns">寫下你的想法（會出現在大螢幕上）</label><textarea id="nvAns" rows="3" maxlength="40" placeholder="我可以⋯">${esc(mine || '')}</textarea></div><button class="btn" id="nvSend" style="width:100%">送出 ▶︎</button>${badgeRow}</div>`;
  if (c.phase === 'ask') return `<div class="nvs"><div class="nvs-tag">⏸ 影片暫停！猜猜看</div><div class="s-q">${esc(cp.q)}</div><div class="nvs-opts">${cp.opts.map((o, j) => `<button class="opt ${mine === j ? 'on' : ''}" data-j="${j}"><b>${'ABCD'[j]}</b>　${esc(o)}</button>`).join('')}</div><p class="small" style="text-align:center">答案揭曉前都可以改</p>${badgeRow}</div>`;
  // reveal
  const ok = mine === cp.a;
  return `<div class="nvs"><div class="nvs-res ${ok ? 'ok' : 'no'}">${mine === undefined || mine === null ? '😶 這題沒有作答' : ok ? '🎉 猜對了！獲得情報徽章' : '😮 差一點！'}</div><p class="s-q" style="text-align:center">${esc(cp.after)}</p>${badgeRow}<p class="small" style="text-align:center">看大螢幕，影片繼續播⋯</p></div>`;
}
