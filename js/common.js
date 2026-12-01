// 老師端、學生端共用的小工具
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const nl = s => esc(s).replace(/\n/g, '<br>');
export const QS = new URLSearchParams(location.search);
export const vals = o => Object.values(o || {});
export const ents = o => Object.entries(o || {});

export function roomCode() {
  const c = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; let s = '';
  for (let i = 0; i < 5; i++) s += c[Math.floor(Math.random() * c.length)];
  return s;
}
// 本機示範模式下，每個分頁都是不同的學生（sessionStorage）；正式上課每台平板一個身分（localStorage）
export function myId(perTab) {
  let id = null, S; try { S = perTab ? sessionStorage : localStorage; id = S.getItem('fwdeck-sid'); } catch (e) {}
  if (!id) { id = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); try { S.setItem('fwdeck-sid', id); } catch (e) {} }
  return id;
}
export function debounce(fn, ms = 400) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

// 像素角色（chars.png：每個角色 3 列 × 4 方向，16px）
const ORDER = ['player', 'boy', 'hyg', 'jie', 'lin', 'girl', 'mon', 'chen', 'wang', 'tre', 'worker'];
export function sprite(name, size = 64, dir = 1, frame = 0) {
  const v = Math.max(0, ORDER.indexOf(name)), row = v * 3 + frame;
  return `<span class="sprite" style="width:${size}px;height:${size}px;background-position:${dir * 100 / 3}% ${row * 100 / 32}%"></span>`;
}
export const kidFor = i => ['player', 'boy', 'girl', 'jie', 'lin', 'mon', 'chen'][Math.abs(i) % 7];
export function hashStr(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); }

// 音效（很短，失敗就算了）
const cache = {};
let muted = false;
export function setMuted(m) { muted = m; }
export function sfx(name, vol = .5) {
  return; // 課堂上不播放提示音效
  if (muted) return;
  try { const a = (cache[name] ||= new Audio(`assets/${name}.mp3`)).cloneNode(); a.volume = vol; a.play().catch(() => {}); } catch (e) {}
}

// 分組配對：相鄰兩組（1↔2、3↔4…），落單的最後一組和前一組互看
export function partnerGroup(g, groups) {
  const list = [...new Set(groups)].map(Number).filter(n => n > 0).sort((a, b) => a - b);
  const i = list.indexOf(+g); if (i < 0 || list.length < 2) return null;
  const j = i % 2 === 0 ? i + 1 : i - 1;
  return list[j] ?? list[i - 1];
}

export function voteSummary(menu, resp) {
  // resp: {sid: {dishIndex: optIndex}}
  return menu.map((dish, i) => {
    const c = [0, 0, 0];
    for (const r of vals(resp)) { const v = r && r[i]; if (v !== undefined && v !== null && c[v] !== undefined) c[v]++; }
    return { dish, c, n: c[0] + c[1] + c[2], dump: c[1] + c[2] };
  });
}

export function csvDownload(name, rows) {
  const s = '﻿' + rows.map(r => r.map(x => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([s], { type: 'text/csv' })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function fmtTime(sec) { sec = Math.max(0, Math.round(sec)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; }

// ---------- 文字雲 ----------
export function cloudData(list) {
  const m = new Map();
  for (const raw of list) {
    const t = String(raw ?? '').trim().replace(/^[，。！？、,.!?\s]+|[，。！？、,.!?\s]+$/g, '').slice(0, 24);
    if (!t) continue;
    const k = t.toLowerCase(), e = m.get(k) || { t, n: 0 }; e.n++; m.set(k, e);
  }
  return [...m.values()].sort((a, b) => b.n - a.n || a.t.localeCompare(b.t)).slice(0, 60);
}
// 把每個人的回答（字串或 {key: 關鍵字}）攤平成清單
export const flatAnswers = obj => vals(obj).flatMap(v => v && typeof v === 'object' ? vals(v) : [v]).filter(Boolean);
export const cloudBox = (words, cls = '') => `<div class="cloud ${cls}" data-words="${esc(JSON.stringify(words))}"></div>`;
const PAL = ['#e53935', '#1e6fd9', '#2e9d4b', '#f39c12', '#8e44ad', '#00897b', '#d81b60', '#3949ab'];
export function layoutClouds(root = document) {
  for (const el of root.querySelectorAll('.cloud[data-words]')) {
    let words = []; try { words = JSON.parse(el.dataset.words || '[]'); } catch (e) {}
    el.innerHTML = '';
    if (!words.length) { el.innerHTML = '<p class="cloud-empty">等待大家的想法⋯</p>'; continue; }
    const W = el.clientWidth, H = el.clientHeight, sm = el.classList.contains('sm');
    const big = sm ? 46 : 120, small = sm ? 15 : 30, max = words[0].n, min = words[words.length - 1].n;
    const placed = [];
    words.forEach((w, i) => {
      let fs = max === min ? (sm ? 26 : 64) - Math.min(i, 10) * (sm ? 0.6 : 2) : small + (big - small) * Math.sqrt((w.n - min) / (max - min));
      const sp = document.createElement('span'); sp.textContent = w.t; sp.title = `${w.n} 人`;
      sp.style.fontSize = fs + 'px'; sp.style.color = PAL[hashStr(w.t) % PAL.length]; sp.style.animationDelay = Math.min(i * 40, 800) + 'ms';
      el.appendChild(sp);
      let bw = sp.offsetWidth, bh = sp.offsetHeight;
      while (bw > W * 0.95 && fs > small) { fs *= 0.85; sp.style.fontSize = fs + 'px'; bw = sp.offsetWidth; bh = sp.offsetHeight; }
      for (let t = 0; t < 2000; t++) {
        const a = t * 0.3, r = (sm ? 1.2 : 2.6) * a;
        const x = W / 2 + r * Math.cos(a) * 1.5 - bw / 2, y = H / 2 + r * Math.sin(a) - bh / 2;
        if (x < 0 || y < 0 || x + bw > W || y + bh > H) continue;
        if (placed.every(p => x + bw + 6 < p.x || p.x + p.w + 6 < x || y + bh < p.y || p.y + p.h < y)) {
          placed.push({ x, y, w: bw, h: bh }); sp.style.left = x + 'px'; sp.style.top = y + 'px'; return;
        }
      }
      sp.remove();
    });
  }
}

// 真實照片：載入失敗（沒網路、被擋）就換成大圖示
export const photoTag = (ph, cls = 'ph') => ph ? `<span class="${cls}"><img src="${ph.src}" data-o="${ph.orig || ''}" alt="" loading="eager" referrerpolicy="no-referrer" onerror="if(this.dataset.o&&this.src!==this.dataset.o){this.src=this.dataset.o}else{this.replaceWith(Object.assign(document.createElement('b'),{textContent:'${ph.ic}'}))}"></span>` : '';
