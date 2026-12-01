// 🙋 台上挑戰：學生在大螢幕（觸控或滑鼠）把卡片拖進格子
// 用 pointer 事件，觸控白板、觸控螢幕、滑鼠都能拖。
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function openStage(el, cfg, { groups = () => [], onBonus = () => {}, onClose = () => {}, photos = {}, credit = '' } = {}) {
  const ph = t => { const p = cfg.photos && photos[t]; return p ? `<span class="sg-ph"><img src="${p.src}" alt="" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('b'),{textContent:'${p.ic}'}))"></span>` : ''; };
  const cards = cfg.type === 'order' ? cfg.items.map((t, i) => ({ t, a: i })) : cfg.items.map(([t, a]) => ({ t, a }));
  const draw = () => {
    const targets = cfg.type === 'order'
      ? `<div class="sg-slots">${cfg.items.map((_, i) => `<div class="sg-drop sg-slot" data-drop="${i}"><em>${i + 1}</em></div>`).join('')}</div>`
      : `<div class="sg-buckets" style="grid-template-columns:repeat(${cfg.buckets.length},1fr)">${cfg.buckets.map((b, i) => { const [h, d] = b.split('｜'); return `<div class="sg-drop sg-bucket" data-drop="${i}"><h3>${esc(h)}<small>${esc(d || '')}</small></h3></div>`; }).join('')}</div>`;
    el.innerHTML = `<div class="sg-box"><div class="sb-head"><h2>🙋 台上挑戰：${esc(cfg.title)}</h2><button class="btn" id="sgX">關閉 ✕</button></div>
      <p class="sg-sub">${esc(cfg.sub)}</p>${targets}
      <div class="sg-pool sg-drop" data-drop="pool">${shuffle(cards).map(c => `<div class="sg-card ${cfg.photos ? 'hasph' : ''}" data-a="${c.a}">${ph(c.t)}<span>${esc(c.t)}</span></div>`).join('')}</div>
      <div class="sg-foot"><button class="btn red" id="sgCheck">✔ 檢查答案</button><button class="btn alt" id="sgReset">↻ 換一位同學（重新洗牌）</button><span id="sgRes" class="sg-res"></span></div>
      <div id="sgBonus" class="sg-bonus hidden"></div>${cfg.photos && credit ? `<div class="phcredit" style="color:#888">${esc(credit)}</div>` : ''}</div>`;
    el.classList.remove('hidden');
    $('#sgX', el).onclick = () => { el.classList.add('hidden'); el.innerHTML = ''; onClose(); };
    $('#sgReset', el).onclick = draw;
    $('#sgCheck', el).onclick = check;
    $$('.sg-card', el).forEach(bindDrag);
  };
  const check = () => {
    let ok = 0, total = cards.length;
    $$('.sg-card', el).forEach(c => {
      const d = c.parentElement.dataset.drop; c.classList.remove('ok', 'no');
      if (d === 'pool') return; const good = +d === +c.dataset.a; c.classList.add(good ? 'ok' : 'no'); if (good) ok++;
    });
    const all = ok === total;
    $('#sgRes', el).innerHTML = all ? '🎉 全部正確！' : `答對 ${ok} / ${total}${$$('.sg-pool .sg-card', el).length ? '（還有卡片沒放）' : '，紅色的再想想看！'}`;
    $('#sgRes', el).className = 'sg-res ' + (all ? 'good' : '');
    const gs = groups(); const b = $('#sgBonus', el);
    b.innerHTML = `幫上台同學的小組加分：${gs.map(g => `<button class="btn sm" data-g="${g}">第 ${g} 組 ＋${all ? 5 : 3}</button>`).join('')}`;
    b.classList.remove('hidden');
    $$('[data-g]', b).forEach(x => x.onclick = () => { onBonus(+x.dataset.g, all ? 5 : 3, x); b.classList.add('hidden'); });
  };
  function bindDrag(card) {
    card.onpointerdown = e => {
      e.preventDefault(); card.setPointerCapture(e.pointerId);
      const r = card.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
      const ghost = card.cloneNode(true); ghost.classList.add('sg-ghost'); ghost.style.width = r.width + 'px'; document.body.appendChild(ghost);
      card.classList.add('sg-lift'); card.classList.remove('ok', 'no');
      const at = ev => { ghost.style.left = ev.clientX - dx + 'px'; ghost.style.top = ev.clientY - dy + 'px'; };
      const over = ev => document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.sg-drop');
      let hot = null; at(e);
      card.onpointermove = ev => { at(ev); const o = over(ev); if (o !== hot) { hot?.classList.remove('hot'); hot = o; hot?.classList.add('hot'); } };
      card.onpointerup = card.onpointercancel = ev => {
        card.onpointermove = card.onpointerup = card.onpointercancel = null; ghost.remove(); card.classList.remove('sg-lift'); hot?.classList.remove('hot');
        const t = over(ev); if (!t) return;
        if (t.classList.contains('sg-slot')) { const old = t.querySelector('.sg-card'); if (old && old !== card) $('.sg-pool', el).appendChild(old); }
        t.appendChild(card); $('#sgRes', el).textContent = '';
      };
    };
  }
  draw();
}
