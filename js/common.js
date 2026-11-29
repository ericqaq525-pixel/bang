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
