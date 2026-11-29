// 簡報內容（依 Canva 簡報與教案）。kind 決定這一頁在老師端、學生端怎麼互動。
export const DEFAULT_MENU = ['白飯', '青椒炒肉絲', '滷雞腿', '紅燒茄子', '苦瓜炒蛋', '蛋花湯', '炒紅蘿蔔', '香菇燉雞', '洋蔥炒蛋', '花椰菜', '麻婆豆腐', '水果'];
export const VOTE_OPTS = ['會吃完', '會剩一點', '會整份倒掉'];
export const REASONS = ['不喜歡這個味道', '份量太多', '煮得太硬或太軟', '吃飯時間不夠', '先吃別的就飽了'];
export const FLOW = ['產生剩食', '廚餘桶分類', '清運車收運', '送處理場', '堆肥／處理', '資源再利用'];
export const MOCK_NOTE = '教學用模擬資料';
export const TF = [
  { q: '飯菜倒進廚餘桶之後，就會憑空消失。', a: false, why: '廚餘還要經過分類、清運、處理，每一步都要人力、油料和經費。' },
  { q: '處理廚餘，需要花費人力、油料和經費。', a: true, why: '流程中的每一個步驟都會消耗資源。' },
  { q: '只要叫大家把飯菜全部吃光，剩食問題就解決了。', a: false, why: '有人吃不完、也有人吃不夠，要從供餐、盛餐和添飯方式一起調整。' },
  { q: '在食物被倒掉以前就想辦法減少剩食，叫做「源頭減量」。', a: true, why: '從供餐、盛餐、用餐就減少浪費，讓處理流程根本不用開始。' },
  { q: '廚餘最後會變成堆肥，所以剩下來也沒關係。', a: false, why: '堆肥只是事後補救，種菜、煮飯用掉的資源在倒掉時就已經浪費了。' },
];
export const PROP_FIELDS = [
  { k: 'f1', t: '1. 我們發現的問題及證據', ph: '我們發現＿＿＿＿。從＿＿＿＿的資料中，我們看到＿＿＿＿。' },
  { k: 'f2', t: '2. 我們提出的解決方法', ph: '我們想先試＿＿＿＿。在＿＿＿＿的時候，由＿＿＿＿來做。' },
  { k: 'f3', t: '3. 可能遇到的困難與改善方式', ph: '這個方法可能會遇到＿＿＿＿。如果發生，我們可以＿＿＿＿。' },
];
export const PEER_Q = ['你們小組是根據哪筆資料決定的呢？', '如果發生＿＿＿，你們會怎麼調整？', '我覺得提案可以這樣改善⋯'];
export const SELF = ['我能找出一筆資料，說明午餐為什麼會有剩食。', '我能說明我們小組為什麼選這個方法。', '我能想到實施時可能遇到的問題，以及可以怎麼調整。'];

// act：教案活動；e：4E 階段
export const SLIDES = [
  { id: 'cover', kind: 'cover', canva: 'c01', e: '', act: '', title: 'BANG！逃出廚餘場', sub: '救救剩結食' },
  { id: 'menu', kind: 'statement', canva: 'c02', e: '投入 Engage', act: '活動一', title: '我們的營養午餐' },
  { id: 'join', kind: 'join', canva: 'c03', e: '投入 Engage', act: '活動一', title: '掃描 QR CODE', sub: '用平板掃描 QR Code，或輸入課堂代碼加入' },
  { id: 'tg', kind: 'trash', e: '投入 Engage', act: '活動一', title: '你喜歡這道菜嗎？', sub: '全班有 1/4 以上的人不喜歡，這道菜就會被丟進廚餘桶！' },
  { id: 'reason', kind: 'reason', canva: 'c04', e: '投入 Engage', act: '活動一', title: '想一想：哪一道最容易被倒掉？為什麼？', sub: '除了不喜歡吃，還有可能是份量、煮法或時間的問題嗎？' },
  { id: 'think1', kind: 'think', canva: 'c05', e: '投入 Engage', act: '活動一', title: '想一想⋯⋯', q: '每天倒掉的飯菜，離開廚餘桶後真的消失了嗎？最後去了哪裡？', tag: '廚餘不見了？！' },
  { id: 'pairs', kind: 'pairs', canva: 'c06', e: '探索 Explore', act: '活動二', title: '分組ing⋯', sub: '找到你的夥伴，兩人一組' },
  { id: 'roles', kind: 'roles', canva: 'c07', e: '探索 Explore', act: '活動二', title: '分工合作看影片找線索', sub: '兩人一組，一人記錄一件事' },
  { id: 'video', kind: 'video', canva: 'c08v', e: '探索 Explore', act: '活動二', title: '影片欣賞', sub: '邊看邊記線索，影片暫停時猜猜看！' },
  { id: 'share', kind: 'share', canva: 'c09', e: '探索 Explore', act: '活動二', title: '小組分享', sub: '廚餘最後去了哪裡？如何被處理？' },
  { id: 'aha1', kind: 'statement', canva: 'c10', e: '探索 Explore', act: '活動二', title: '啊！原來是這樣', q: '每個處理步驟都要花費人力、油料與經費。' },
  { id: 'core', kind: 'think', canva: 'c11', e: '探索 Explore', act: '活動二', title: '想一想⋯⋯', q: '如果我們每天都在浪費食物，為什麼世界上還有人吃不飽？', tag: '核心問題' },
  { id: 'sort', kind: 'sort', canva: 'c12', e: '探索 Explore', act: '活動三', title: '廚餘流程大排序', sub: '排出心目中的「廚餘處理流程」！' },
  { id: 'think2', kind: 'think', canva: 'c13', e: '探索 Explore', act: '活動三', title: '想一想⋯⋯', q: '步驟愈多，消耗愈多資源。有沒有辦法讓這條流程根本不要開始？' },
  { id: 'data', kind: 'data', e: '探索 Explore', act: '活動三', title: '五年三班的午餐紀錄', sub: '為什麼飯菜有剩，卻還有人吃不夠？' },
  { id: 'truth', kind: 'statement', canva: 'c14', e: '探索 Explore', act: '活動三', title: '啊！原來是這樣', q: '從「源頭減量」！', note: '在食物被倒掉以前，先從供餐、盛餐或用餐方式想辦法減少剩食。' },
  { id: 'think3', kind: 'think', canva: 'c15', e: '實作 Engineer', act: '活動四', title: '想一想⋯⋯', q: '該怎麼從營養午餐開始落實「源頭減量」？' },
  { id: 'gamepreview', kind: 'statement', canva: 'c16', e: '實作 Engineer', act: '活動四', title: '密室逃脫：BANG！逃出廚餘場', q: '跟著五年三班的餐桶走進廚餘場，門卻關上了！' },
  { id: 'gameintro', kind: 'statement', canva: 'c17', e: '實作 Engineer', act: '活動四', title: '遊戲任務', q: '在清運車抵達前，查出剩食原因！最終，各組提出「改善提案書」。' },
  { id: 'game', kind: 'game', canva: 'c18', e: '實作 Engineer', act: '活動四', title: '密室逃脫ing', sub: '一起逃出「廚餘場」吧！' },
  { id: 'proposal', kind: 'proposal', canva: 'c19', hl: 0, e: '實作 Engineer', act: '活動五', title: '營養午餐剩食減量行動提案', sub: '回應提案單上 3 項問題，完成初稿' },
  { id: 'compare', kind: 'compare', canva: 'c19', hl: 1, e: '實作 Engineer', act: '活動五', title: '和網頁上最終的提案有什麼不同？', sub: '圈出一處可以補上證據、寫清楚做法或補充困難的地方' },
  { id: 'decorate', kind: 'decorate', canva: 'c19', hl: 2, e: '實作 Engineer', act: '活動五', title: '畫上插圖或一句標語吧！', sub: '一人畫圖、一人寫標語' },
  { id: 'peer', kind: 'peer', canva: 'c20', e: '評估 Evaluate', act: '活動六', title: '組間互學', sub: '相鄰兩組分享提案，彼此互相提問＆建議' },
  { id: 'revise', kind: 'revise', canva: 'c21', e: '評估 Evaluate', act: '活動六', title: '修改我們的提案', sub: '選擇一個問題，補充證據、調整提案或完善方法' },
  { id: 'exit', kind: 'exit', canva: 'c22', e: '評估 Evaluate', act: '活動六', title: '我可以怎麼做⋯', sub: '個人出場券' },
  { id: 'tf', kind: 'tf', e: '評估 Evaluate', act: '活動六', title: 'TRUE OR FALSE', sub: '' },
  { id: 'end', kind: 'end', canva: 'c23', e: '', act: '', title: '恭喜大家今天成功完成任務！', sub: '以後也要繼續減少生活中的剩食唷！' },
  { id: 'self', kind: 'self', e: '評估 Evaluate', act: '課後', title: '學生自評', sub: '勾選「我可以做到」或「我還需要提示」' },
];
export const DATA_ROWS = [
  ['全班人數', '24 人'],
  ['白飯剩下', '約 6 人份（其中約 4 人份原本就沒盛出去）'],
  ['青菜剩下', '約 8 人份'],
  ['想添飯的同學', '5 位（其中 2 位排隊太久，最後沒添到）'],
];
export const DATA_Q = ['為什麼飯菜有剩，卻還有人吃不夠？', '如果只叫大家吃光，問題會解決嗎？'];
export const CLUE_NAMES = { v1: '投票結果看板', v2: '午餐後紀錄表', v3: '小美的話', v4: '值日生的話', r1: '王阿姨的話', r2: '添飯紀錄', r3: '阿哲的話', r4: '打菜桌觀察', cv: '我們班的投票' };
