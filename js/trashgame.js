// 引起動機：菜色輪播即時投票 → 1/4 以上不喜歡就丟進廚餘桶 → 4 道菜進桶就大爆炸
// 素材：Kenney Food Kit（3D 食物，轉成像素圖）、Kenney Explosion Pack（爆炸、煙霧），皆為 CC0
import { esc, vals } from './common.js';

export const BOOM_AT = 4;
const PHOTOS = [["番茄", "https://upload.wikimedia.org/wikipedia/commons/thumb/8/89/Tomato_je.jpg/400px-Tomato_je.jpg", "https://upload.wikimedia.org/wikipedia/commons/8/89/Tomato_je.jpg"], ["魚香", "https://upload.wikimedia.org/wikipedia/commons/thumb/3/31/Fish_flavoured_sliced_pork_from_Melbourne.jpg/400px-Fish_flavoured_sliced_pork_from_Melbourne.jpg", "https://upload.wikimedia.org/wikipedia/commons/3/31/Fish_flavoured_sliced_pork_from_Melbourne.jpg"], ["苦瓜", "https://upload.wikimedia.org/wikipedia/commons/thumb/7/7c/Momordica_charantia_bd.jpg/400px-Momordica_charantia_bd.jpg", "https://upload.wikimedia.org/wikipedia/commons/7/7c/Momordica_charantia_bd.jpg"], ["青椒", "https://upload.wikimedia.org/wikipedia/commons/thumb/7/74/GreenPeppers.jpg/400px-GreenPeppers.jpg", "https://upload.wikimedia.org/wikipedia/commons/7/74/GreenPeppers.jpg"], ["茄子", "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d8/3_x_Small_eggplant_2017_B.jpg/400px-3_x_Small_eggplant_2017_B.jpg", "https://upload.wikimedia.org/wikipedia/commons/d/d8/3_x_Small_eggplant_2017_B.jpg"], ["芹", "https://upload.wikimedia.org/wikipedia/commons/thumb/e/eb/Celery_%281%29.jpg/400px-Celery_%281%29.jpg", "https://upload.wikimedia.org/wikipedia/commons/e/eb/Celery_%281%29.jpg"], ["紅娘", "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a2/Vegetable-Carrot-Bundle-wStalks.jpg/400px-Vegetable-Carrot-Bundle-wStalks.jpg", "https://upload.wikimedia.org/wikipedia/commons/a/a2/Vegetable-Carrot-Bundle-wStalks.jpg"], ["黑輪", "https://upload.wikimedia.org/wikipedia/commons/thumb/7/73/Oden_001.jpg/400px-Oden_001.jpg", "https://upload.wikimedia.org/wikipedia/commons/7/73/Oden_001.jpg"], ["酸菜", "https://upload.wikimedia.org/wikipedia/commons/thumb/1/10/Pickled_mustard_fish_filet_soup.jpg/400px-Pickled_mustard_fish_filet_soup.jpg", "https://upload.wikimedia.org/wikipedia/commons/1/10/Pickled_mustard_fish_filet_soup.jpg"], ["貢丸", "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8a/Gongwantan.JPG/400px-Gongwantan.JPG", "https://upload.wikimedia.org/wikipedia/commons/8/8a/Gongwantan.JPG"], ["時蔬", "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c8/Chinesemustardgreens.jpg/400px-Chinesemustardgreens.jpg", "https://upload.wikimedia.org/wikipedia/commons/c/c8/Chinesemustardgreens.jpg"]];
const iconOf = name => `assets/food/${foodFor(name)}.png`;
// 真實照片（Wikimedia Commons，教育用途）；載入失敗 → 原始檔 → 像素圖示
const FB = {};
export const foodImg = name => { const ic = iconOf(name), ph = PHOTOS.find(([k]) => String(name).includes(k)); if (!ph) return ic; FB[ph[1]] = ph[2]; FB[ph[2]] = new URL(ic, location.href).href; return ph[1]; };
if (typeof window !== 'undefined') window.addEventListener('error', e => { const t = e.target; if (t && t.tagName === 'IMG' && FB[t.src]) t.src = FB[t.src]; }, true);
export const PHOTO_NOTE = '菜色照片：Wikimedia Commons（依各檔案 CC 授權，教育用途）';
const KEYS = [['番茄', 'egg'], ['紅娘', 'carrot'], ['時蔬', 'salad'], ['干絲', 'tofu'], ['素肚', 'mushroom'], ['苦瓜', 'bittergourd'], ['香菇', 'mushroom'], ['青椒', 'greenpepper'], ['蛋花湯', 'bowl-broth'], ['湯', 'bowl-soup'], ['飯糰', 'rice-ball'], ['飯', 'rice'], ['雞', 'drumstick'], ['腿', 'drumstick'], ['排骨', 'meat-ribs'],
  ['魚', 'fish'], ['豆腐', 'tofu'], ['紅蘿蔔', 'carrot'], ['蘿蔔', 'carrot'], ['玉米', 'corn'], ['茄子', 'eggplant'], ['椒', 'paprika'], ['菇', 'mushroom'], ['南瓜', 'pumpkin-basic'],
  ['番茄', 'tomato'], ['洋蔥', 'onion'], ['花椰', 'broccoli'], ['高麗菜', 'cabbage'], ['白菜', 'cabbage'], ['包子', 'dim-sum'], ['餃', 'dim-sum'], ['燒賣', 'dim-sum'],
  ['香腸', 'sausage'], ['熱狗', 'sausage'], ['麵', 'chinese'], ['便當', 'styrofoam-dinner'], ['西瓜', 'watermelon'], ['香蕉', 'banana'], ['蘋果', 'apple'], ['橘', 'orange'],
  ['柳丁', 'orange'], ['水果', 'watermelon'], ['牛奶', 'carton'], ['豆漿', 'carton'], ['蛋', 'egg-cooked'], ['肉', 'meat-cooked'], ['青菜', 'salad'], ['菜', 'salad'], ['蔥', 'leek'],
  ['滷', 'pot-stew'], ['咖哩', 'pot-stew'], ['燉', 'pot-stew'], ['串', 'skewer-vegetables']];
export function foodFor(name) { for (const [k, v] of KEYS) if (String(name).includes(k)) return v; return 'plate-dinner'; }
export const threshold = n => Math.max(1, Math.ceil(n / 4));
// 投票值：2＝會吃完、1＝會剩一點、0＝會整份倒掉；會剩下來（1 或 0）的人達 1/4 就丟進廚餘桶
export function tally(resp, i) { const r = vals((resp || {})[i]); const eat = r.filter(v => v === 2).length, some = r.filter(v => v === 1).length, waste = r.filter(v => v === 0).length; return { eat, some, waste, like: eat, dis: some + waste }; }

// ---------- 音效（WebAudio 合成） ----------
let AC = null;
const ac = () => { try { AC ||= new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) {} return AC; };
addEventListener('pointerdown', ac, { once: true });
function noise(dur, f0, f1, vol) {
  const a = ac(); if (!a) return; const n = a.createBuffer(1, a.sampleRate * dur, a.sampleRate), d = n.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = n; f.type = 'lowpass';
  f.frequency.setValueAtTime(f0, a.currentTime); f.frequency.exponentialRampToValueAtTime(f1, a.currentTime + dur);
  g.gain.value = vol; s.connect(f).connect(g).connect(a.destination); s.start();
}
function tone(f0, f1, dur, vol, type = 'sine') {
  const a = ac(); if (!a) return; const o = a.createOscillator(), g = a.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, a.currentTime); o.frequency.exponentialRampToValueAtTime(f1, a.currentTime + dur);
  g.gain.setValueAtTime(vol, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + dur); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + dur);
}
export const SND = {
  thud: () => { tone(160, 45, .35, .7); noise(.25, 1800, 200, .5); },
  whoosh: () => {}, _whoosh: () => noise(.45, 600, 3000, .25),
  pop: () => {}, _pop: () => tone(500, 1100, .12, .3, 'square'),
  yay: () => {}, _yay: () => { [523, 659, 784, 1046].forEach((f, k) => setTimeout(() => tone(f, f, .16, .18, 'square'), k * 90)); },
  tick: () => {}, _tick: () => tone(1200, 1200, .05, .15, 'square'),
  rumble: () => { noise(1.6, 300, 80, .5); tone(70, 40, 1.6, .5, 'sawtooth'); },
  boom: () => { noise(2.2, 4000, 60, 1); tone(110, 28, 1.8, .9); setTimeout(() => noise(1.2, 1500, 100, .5), 180); },
};

// ---------- 老師端 ----------
const BIN = `<svg class="tg-binsvg" viewBox="0 0 64 72" shape-rendering="crispEdges" aria-hidden="true">
  <rect x="4" y="4" width="56" height="8" fill="#2b1d14"/><rect x="5" y="5" width="54" height="6" fill="#4fae5c"/><rect x="5" y="5" width="54" height="2" fill="#7fd08a"/>
  <rect x="7" y="12" width="50" height="58" fill="#2b1d14"/><rect x="8" y="12" width="48" height="57" fill="#3c9a4a"/>
  <rect x="8" y="12" width="6" height="57" fill="#58b866"/><rect x="48" y="12" width="8" height="57" fill="#2e7b3a"/>
  <rect x="20" y="16" width="2" height="48" fill="#2e7b3a"/><rect x="42" y="16" width="2" height="48" fill="#2e7b3a"/>
  <rect x="16" y="28" width="32" height="18" fill="#2b1d14"/><rect x="17" y="29" width="30" height="16" fill="#fff4dc"/>
  <text x="32" y="41" text-anchor="middle" font-size="10" font-weight="900" fill="#2b1d14" font-family="PingFang TC,Microsoft JhengHei,sans-serif">廚餘</text>
  <rect x="6" y="69" width="52" height="3" fill="#2b1d14"/></svg>`;
const PILE = [[-70, 30], [55, 25], [-5, 0], [-80, -30], [70, -35], [0, -60], [-45, -85], [45, -95]];

export function teacherShell() {
  return `<div class="tg" id="tg">
    <div class="tg-left box"><div class="tg-dish"><div class="tg-plate"></div><img id="tgImg" alt=""><div id="tgName" class="tg-name"></div><div id="tgVerdict" class="tg-verdict"></div></div>
      <div id="tgCount" class="tg-count hidden"></div>
      <div class="tg-meter"><div class="tg-lbl"><span>😋 會吃完 <b id="tgLike">0</b></span><span>😖 會剩下來 <b id="tgDis">0</b></span><span id="tgVoted"></span></div>
        <div class="tg-bar"><i id="tgDisBar"></i><em id="tgThr"><span id="tgThrTxt">1/4</span></em></div></div>
      <div class="tg-ctrl"><button class="btn" id="tgStart">開始挑戰 ▶︎</button><button class="btn alt" id="tgSettle">立刻結算</button><button class="btn alt" id="tgNext">下一道 ▶︎</button><button class="btn alt" id="tgEnd">結束投票</button><button class="btn red sm" id="tgReset">重新開始</button></div></div>
    <div class="tg-right"><div class="tg-binwrap" id="tgBin"><div class="tg-stink" id="tgStink">〰️<br>〰️</div><div class="tg-pile" id="tgPile"></div>${BIN}</div>
      <div class="tg-bincnt"><span id="tgBinCnt">0</span> / ${BOOM_AT} 道菜</div></div>
    <div class="tg-strip" id="tgStrip"></div>
    <div class="tg-fx" id="tgFx"></div><div class="tg-flash" id="tgFlash"></div><div class="tg-msg hidden" id="tgMsg"></div>
  </div>`;
}

export function makeTeacher(ctx) {
  // ctx: { $, db, path(), state(), menu(), resp(), count(), now(), secs() }
  const $ = ctx.$;
  const played = new Set(); let lastI = null, busy = '', flying = -1, booming = false;
  const T = () => ctx.state().tg || { phase: 'idle', i: -1, res: {} };
  const put = v => ctx.db.set(ctx.path() + '/state/tg', v);
  const dumps = t => Object.values(t.res || {}).filter(x => x === 'dump').length;

  function settle() {
    const t = T(); if (t.phase !== 'vote' || busy === 's' + t.i) return; busy = 's' + t.i;
    const n = ctx.count(), { like, dis } = tally(ctx.resp(), t.i), thr = threshold(n), dump = n > 0 && dis >= thr;
    put({ ...t, phase: 'result', res: { ...(t.res || {}), [t.i]: dump ? 'dump' : 'keep' }, last: { like, dis, thr, n }, next: ctx.now() + 4200 });
  }
  function advance() {
    const t = T(), key = 'a' + t.i + t.phase; if (busy === key) return; busy = key;
    if (t.phase === 'result' && dumps(t) >= BOOM_AT) return put({ ...t, phase: 'boom', next: ctx.now() + 7500 });
    if (t.phase === 'boom') return put({ ...t, phase: 'done' });
    if (t.i + 1 < ctx.menu().length) return put({ ...t, phase: 'vote', i: t.i + 1, end: ctx.now() + ctx.secs() * 1000 });
    put({ ...t, phase: 'done' });
  }
  function bind() {
    $('#tgStart').onclick = () => { ac(); put({ phase: 'vote', i: 0, res: {}, end: ctx.now() + ctx.secs() * 1000 }); };
    $('#tgSettle').onclick = () => { ac(); settle(); };
    $('#tgNext').onclick = () => { ac(); advance(); };
    $('#tgEnd').onclick = () => { const t = T(); played.add('r' + t.i); put({ ...T(), phase: dumps(T()) >= BOOM_AT ? 'boom' : 'done', next: ctx.now() + 7500 }); };
    $('#tgReset').onclick = () => { played.clear(); booming = false; busy = ''; ctx.db.remove(ctx.path() + '/resp/tg'); put({ phase: 'idle', i: -1, res: {} }); };
  }

  let lastTick = -1;
  function sync() {
    const el = $('#tg'); if (!el) return; if (!el._bound) { el._bound = true; bind(); played.clear(); lastI = null; }
    const t = T(), menu = ctx.menu(), n = ctx.count(), thr = threshold(n);
    // 控制：時間到自動結算、結果動畫後自動下一道
    if (t.phase === 'vote' && ctx.now() >= t.end) settle();
    if ((t.phase === 'result' || t.phase === 'boom') && t.next && ctx.now() >= t.next) advance();

    $('#tgStart').classList.toggle('hidden', t.phase !== 'idle');
    $('#tgSettle').classList.toggle('hidden', t.phase !== 'vote');
    $('#tgNext').classList.toggle('hidden', t.phase !== 'result');
    $('#tgReset').classList.toggle('hidden', t.phase === 'idle');
    $('#tgEnd').classList.toggle('hidden', !['vote', 'result'].includes(t.phase));
    // 菜色列
    const strip = menu.map((d, k) => k > t.i ? '' : `<div class="tg-chip ${k === t.i && ['vote', 'result'].includes(t.phase) ? 'cur' : ''} ${(t.res || {})[k] || ''}"><img src="${foodImg(d)}" alt=""><span>${esc(d)}</span></div>`).join('');
    if ($('#tgStrip')._h !== strip) { $('#tgStrip').innerHTML = strip; $('#tgStrip')._h = strip; }
    // 目前的菜
    const i = t.i, dish = menu[i];
    if (t.phase === 'idle') {
      $('#tgImg').src = 'assets/food/plate-dinner.png'; $('#tgName').textContent = '今天的菜色是⋯⋯？';
      $('#tgVerdict').textContent = ''; $('#tgImg').className = 'idle';
    } else if (dish && i !== lastI) {
      lastI = i; $('#tgImg').src = foodImg(dish); $('#tgName').textContent = dish; $('#tgVerdict').textContent = '';
      $('#tgImg').className = ''; void $('#tgImg').offsetWidth; $('#tgImg').className = 'pop'; SND.pop();
    }
    const { like, dis } = i >= 0 ? tally(ctx.resp(), i) : { like: 0, dis: 0 };
    const hide = t.phase === 'vote';   // 投票中先不公布大家的答案
    $('#tgLike').textContent = hide ? '？' : like; $('#tgDis').textContent = hide ? '？' : dis;
    $('#tgVoted').textContent = n ? `已投 ${like + dis} / ${n} 人` : '等待同學加入⋯';
    $('#tgDisBar').style.width = (hide || !n ? 0 : Math.min(100, dis / n * 100)) + '%';
    $('#tgDisBar').classList.toggle('over', !hide && n > 0 && dis >= thr);
    $('#tgThr').style.left = (n ? thr / n * 100 : 25) + '%'; $('#tgThrTxt').textContent = `${thr} 人就丟`;
    // 倒數
    const c = $('#tgCount');
    if (t.phase === 'vote') { const left = Math.max(0, Math.ceil((t.end - ctx.now()) / 1000)); c.classList.remove('hidden'); c.textContent = left; c.classList.toggle('low', left <= 3); if (left <= 3 && left !== lastTick && left > 0) SND.tick(); lastTick = left; }
    else c.classList.add('hidden');
    // 廚餘桶
    const dumped = menu.map((d, k) => ({ d, k })).filter(x => (t.res || {})[x.k] === 'dump');
    const shown = dumped.filter(x => x.k !== flying);
    $('#tgBinCnt').textContent = dumped.length;
    const pileH = shown.map((x, k) => { const [px, py] = PILE[k % PILE.length]; return `<img src="${foodImg(x.d)}" style="left:${150 + px - 55}px;top:${py - 40}px;transform:rotate(${(x.k * 37) % 50 - 25}deg)" alt="">`; }).join('');
    if ($('#tgPile')._h !== pileH) { $('#tgPile').innerHTML = pileH; $('#tgPile')._h = pileH; }
    const bin = $('#tgBin'); bin.dataset.level = Math.min(BOOM_AT, shown.length);
    $('#tgStink').style.opacity = shown.length >= 2 ? 1 : 0;
    // 結果動畫（每道菜只播一次）
    if (t.phase === 'result' && !played.has('r' + i)) {
      played.add('r' + i);
      const dump = (t.res || {})[i] === 'dump';
      $('#tgVerdict').innerHTML = dump ? `<b class="bad">🗑️ ${t.last?.dis ?? dis} 人會剩，丟進廚餘桶！</b>` : `<b class="ok">✨ 大家吃光光！</b>`;
      if (dump) flyToBin(dish, i); else { $('#tgImg').className = 'keep'; SND.yay(); }
    }
    if (t.phase === 'boom' && !played.has('boom')) { played.add('boom'); explode(dumped); }
    const msg = $('#tgMsg');
    if (t.phase === 'done') {
      const d = dumps(t);
      msg.classList.remove('hidden');
      const h = d >= BOOM_AT ? `<div class="pixtitle" style="font-size:96px">BANG！</div><p>廚餘桶裝不下 ${d} 道菜，爆炸了！</p><p class="small2">倒掉的飯菜……最後去了哪裡？</p>`
        : `<p>廚餘桶裡有 <b>${d}</b> 道菜</p><p class="small2">${d ? '還好沒有爆炸……可是這些菜最後去了哪裡？' : '全部吃光光，太厲害了！'}</p>`;
      if (msg._h !== h) { msg.innerHTML = h; msg._h = h; }
    } else msg.classList.add('hidden');
    if (t.phase !== 'boom' && t.phase !== 'done') { booming = false; el.classList.remove('shake', 'quake'); $('#tgBin').classList.remove('gone'); }
  }

  function flyToBin(dish, i) {
    flying = i; const fx = $('#tgFx'), im = document.createElement('img');
    im.src = foodImg(dish); im.className = 'tg-fly'; fx.appendChild(im);
    $('#tgImg').className = 'gone'; SND.whoosh();
    const a = im.animate([
      { transform: 'translate(337px,6px) scale(.93) rotate(0deg)' },
      { transform: 'translate(760px,-150px) scale(.85) rotate(220deg)', offset: .45 },
      { transform: 'translate(1094px,80px) scale(.55) rotate(420deg)' }], { duration: 1100, easing: 'cubic-bezier(.3,.1,.5,1)', fill: 'forwards' });
    a.onfinish = () => {
      im.remove(); flying = -1; SND.thud(); const b = $('#tgBin');
      b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); sync();
    };
  }

  function explode(dumped) {
    if (booming) return; booming = true;
    const el = $('#tg'), b = $('#tgBin'), fx = $('#tgFx');
    b.classList.add('critical'); SND.rumble();
    setTimeout(() => {
      b.classList.remove('critical'); b.classList.add('gone'); SND.boom();
      el.classList.add('quake'); const fl = $('#tgFlash'); fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on');
      const bx = 1194, by = 300;
      const big = document.createElement('div'); big.className = 'tg-boom'; big.style.left = (bx - 384) + 'px'; big.style.top = (by - 400) + 'px'; fx.appendChild(big);
      for (let k = 0; k < 6; k++) { const p = document.createElement('div'); p.className = 'tg-boom px'; p.style.left = (bx - 150 + (Math.random() * 500 - 250)) + 'px'; p.style.top = (by - 150 + (Math.random() * 360 - 220)) + 'px'; p.style.animationDelay = (k * 0.12) + 's'; fx.appendChild(p); }
      for (let k = 0; k < 7; k++) { const c = document.createElement('img'); c.src = `assets/fx_${['greyCloud1', 'greyCloud2', 'orangeCloud1', 'yellowCloud2'][k % 4]}.png`; c.className = 'tg-cloud';
        c.style.left = (bx - 90) + 'px'; c.style.top = (by - 90) + 'px'; fx.appendChild(c);
        c.animate([{ transform: 'translate(0,0) scale(.3)', opacity: 1 }, { transform: `translate(${Math.cos(k) * 380}px,${Math.sin(k) * 260 - 120}px) scale(2.4)`, opacity: 0 }], { duration: 2400, easing: 'ease-out', fill: 'forwards' }); }
      const items = [...dumped, ...dumped, ...dumped];
      items.forEach((x, k) => { const im = document.createElement('img'); im.src = foodImg(x.d); im.className = 'tg-shard'; im.style.left = (bx - 50) + 'px'; im.style.top = (by - 50) + 'px'; fx.appendChild(im);
        const ang = (k / items.length) * Math.PI * 2 + Math.random() * .5, dist = 520 + Math.random() * 420;
        im.animate([{ transform: 'translate(0,0) rotate(0) scale(.6)' }, { transform: `translate(${Math.cos(ang) * dist * .6}px,${Math.sin(ang) * dist * .5 - 260}px) rotate(${400 + k * 50}deg) scale(1.1)`, offset: .45 },
          { transform: `translate(${Math.cos(ang) * dist}px,${Math.sin(ang) * dist * .4 + 700}px) rotate(${900 + k * 80}deg) scale(1)` }], { duration: 2600 + Math.random() * 800, easing: 'cubic-bezier(.2,.6,.6,1)', fill: 'forwards' }); });
      const tx = document.createElement('div'); tx.className = 'tg-bang pixtitle'; tx.textContent = 'BANG！'; fx.appendChild(tx);
      setTimeout(() => el.classList.remove('quake'), 1400);
      setTimeout(() => { fx.innerHTML = ''; }, 6500);
    }, 1900);
  }
  return { sync };
}

// ---------- 學生端 ----------
export function studentView(t, menu, mine, last) {
  const i = t.i, dish = menu[i];
  if (!t || t.phase === 'idle' || i < 0) return `<div class="tgs"><img class="tgs-img" src="assets/food/plate-dinner.png" alt=""><p class="s-q" style="text-align:center">等一下會輪流出現今天的菜色。<br>全班有 <b class="hl">1/4 以上</b>的人會剩下來，那道菜就會被丟進廚餘桶！</p></div>`;
  if (t.phase === 'boom') return `<div class="tgs boom"><div class="tgs-boom"></div><div class="pixtitle" style="font-size:64px;text-align:center">BANG！</div><p class="s-q" style="text-align:center">廚餘桶爆炸了！</p></div>`;
  if (t.phase === 'done') { const d = menu.filter((_, k) => (t.res || {})[k] === 'dump');
    return `<div class="tgs"><p class="s-q" style="text-align:center">${d.length >= BOOM_AT ? '💥 廚餘桶爆炸了！' : '投票結束！'}<br>被丟進廚餘桶的菜：</p><div class="tgs-row">${d.map(x => `<figure><img src="${foodImg(x)}" alt=""><figcaption>${esc(x)}</figcaption></figure>`).join('') || '<p>沒有！全部吃光光 ✨</p>'}</div></div>`; }
  const res = (t.res || {})[i];
  if (t.phase === 'result') return `<div class="tgs"><img class="tgs-img ${res === 'dump' ? 'tgs-dump' : 'tgs-keep'}" src="${foodImg(dish)}" alt=""><h3 class="tgs-name">${esc(dish)}</h3>
    <p class="s-q" style="text-align:center">${res === 'dump' ? `🗑️ 有 ${t.last?.dis ?? '?'} 人會剩下來（${t.last?.thr ?? '?'} 人就丟），<br>被丟進廚餘桶了！` : '✨ 大家吃光光！'}</p></div>`;
  return `<div class="tgs"><p class="small" style="text-align:center">第 ${i + 1} 道菜</p><img class="tgs-img pop" src="${foodImg(dish)}" alt=""><h3 class="tgs-name">${esc(dish)}</h3>
    <div class="tgs-btns three"><button class="tgs-like ${mine === 2 ? 'on' : ''}" data-v="2">😋<span>會吃完</span></button><button class="tgs-some ${mine === 1 ? 'on' : ''}" data-v="1">😐<span>會剩一點</span></button><button class="tgs-dis ${mine === 0 ? 'on' : ''}" data-v="0">😖<span>整份倒掉</span></button></div>
    <p class="small" style="text-align:center">憑平常真實的習慣投票，不抓挑食；時間到之前都可以改。</p></div>`;
}

// 全班投票裡「最多人會倒掉」的菜（劇情用）
export function topDump(resp, menu) { let best = null, bn = 0; (menu || []).forEach((d, i) => { const t = tally(resp, i); const n = (t.waste || 0) + (t.some || 0); if (n > bn) { bn = n; best = d; } }); return best; }
export function dumpList(resp, menu) { return (menu || []).map((d, i) => { const t = tally(resp, i); return { d, n: (t.waste || 0) + (t.some || 0) }; }).filter(x => x.n).sort((a, b) => b.n - a.n); }

// 舊教室的菜單自動換成新菜
const SWAP = { '壽喜燒素肚': '魚香肉絲', '紅娘炒蛋': '番茄炒蛋' };
export const fixMenu = m => Array.isArray(m) ? m.map(d => SWAP[d] || d) : m;
