// 資料同步層：有填 Firebase 設定就用 Firebase Realtime Database；
// 沒填（或網址加上 ?local=1）就用「本機示範模式」：同一台電腦、同一個瀏覽器的分頁之間同步，方便試用。
import { FIREBASE_CONFIG } from './firebase-config.js';

const FB_VER = '10.12.2';
const split = p => p.split('/').filter(Boolean);

function localAdapter() {
  const KEY = 'fwdeck-db', ch = 'BroadcastChannel' in window ? new BroadcastChannel('fwdeck') : null;
  let tree = {};
  try { tree = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { tree = {}; }
  const subs = new Set();
  const getAt = p => split(p).reduce((o, k) => (o && typeof o === 'object') ? o[k] : undefined, tree);
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(tree)); } catch (e) {} };
  const notify = () => { for (const s of subs) { const v = getAt(s.path), j = JSON.stringify(v ?? null); if (j !== s.last) { s.last = j; s.cb(v ?? null); } } };
  const reload = () => { try { tree = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {} notify(); };
  if (ch) ch.onmessage = reload;
  addEventListener('storage', e => { if (e.key === KEY) reload(); });
  const write = (p, v) => {
    const ks = split(p); if (!ks.length) { tree = v || {}; return; }
    let o = tree; for (let i = 0; i < ks.length - 1; i++) { if (typeof o[ks[i]] !== 'object' || o[ks[i]] === null) o[ks[i]] = {}; o = o[ks[i]]; }
    if (v === null || v === undefined) delete o[ks.at(-1)]; else o[ks.at(-1)] = JSON.parse(JSON.stringify(v));
  };
  const commit = () => { save(); notify(); ch && ch.postMessage(1); };
  return {
    mode: 'local',
    async set(p, v) { write(p, v); commit(); },
    async update(p, obj) { for (const k in obj) write(p + '/' + k, obj[k]); commit(); },
    async get(p) { return getAt(p) ?? null; },
    async remove(p) { write(p, null); commit(); },
    presence(p) { write(p, true); commit(); addEventListener('pagehide', () => { write(p, null); save(); ch && ch.postMessage(1); }); },
    on(p, cb) { const s = { path: p, cb, last: undefined }; subs.add(s); const v = getAt(p); s.last = JSON.stringify(v ?? null); setTimeout(() => cb(v ?? null), 0); return () => subs.delete(s); },
  };
}

async function firebaseAdapter() {
  const app = await import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-app.js`);
  const db = await import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-database.js`);
  const inst = db.getDatabase(app.initializeApp(FIREBASE_CONFIG));
  const r = p => db.ref(inst, p);
  return {
    mode: 'firebase',
    set: (p, v) => db.set(r(p), v),
    update: (p, obj) => db.update(r(p), obj),
    get: async p => (await db.get(r(p))).val(),
    remove: p => db.remove(r(p)),
    on(p, cb) { return db.onValue(r(p), s => cb(s.val())); },
    // 在線狀態：斷線（關掉分頁、平板睡著）時 Firebase 自動刪掉這個節點
    presence(p) { db.onValue(r('.info/connected'), s => { if (s.val() === true) { db.onDisconnect(r(p)).remove().then(() => db.set(r(p), true)); } }); },
  };
}

export async function connectDB() {
  const wantLocal = new URLSearchParams(location.search).get('local') === '1';
  if (!wantLocal && FIREBASE_CONFIG && FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.databaseURL) {
    try { return await firebaseAdapter(); } catch (e) { console.warn('Firebase 連線失敗，改用本機示範模式', e); }
  }
  return localAdapter();
}
