// 手機精簡檢視：只在手機作用。每頁在 config.js 後面載入（登入頁除外），電腦和手機的「電腦版網站」不受影響。
// 設定存在使用者帳號的 user_metadata.phone_view = { on, pages }，不用另建資料表；pages = null 代表全部。
// 這是避免手機誤改、讓畫面變簡單，不是資安保護；真正的權限仍由登入和 RLS 控制。
window.Phone = (function () {
  'use strict';
  var KEY = 'ai_phone_view', MSG = '手機只能檢視，這次沒有存。要修改請用電腦。';
  var COLLECT = 'https://playcraft-lab.github.io/design-db/' + encodeURIComponent('素材收藏.html');
  // 可以選的項目；新增頁面時補在這裡。trend 是首頁的「主題變化」
  var PAGES = [['新知資料庫.html', '新知'], ['機器人.html', '機器人'], ['分析與運用.html', '分析結果'], ['trend', '首頁的「主題變化」']];
  function normalize(c) { c = c && typeof c === 'object' ? c : {}; return { on: c.on !== false, pages: Array.isArray(c.pages) ? c.pages : null }; }
  var d = navigator.userAgentData, phone = d && typeof d.mobile === 'boolean' ? d.mobile : /Android.*Mobile|iPhone|iPod/i.test(navigator.userAgent);
  var cfg = normalize(null);
  try { cfg = normalize(JSON.parse(localStorage.getItem(KEY))); } catch (e) { /* 用預設 */ }
  var on = phone && cfg.on, page = decodeURIComponent(location.pathname.split('/').pop() || '') || 'index.html';
  function shows(p) { return !cfg.pages || cfg.pages.indexOf(p) >= 0; }
  // 擋下寫入；登入、名單檢查和截圖的短期網址照常
  function guard(input, init) {
    var url = typeof input === 'string' ? input : input.url || String(input), m = String((init && init.method) || input.method || 'GET').toUpperCase();
    if (on && m !== 'GET' && m !== 'HEAD' && !/\/auth\/v1\/|\/rest\/v1\/rpc\/|\/storage\/v1\/object\/sign\//.test(url))
      return Promise.resolve(new Response(JSON.stringify({ code: 'PHONE_VIEW', message: MSG }), { status: 403, headers: { 'Content-Type': 'application/json' } }));
    return fetch(input, init);
  }
  // 登入後向雲端確認設定，和這支手機記住的不同就重新整理一次
  async function sync(client) {
    if (!phone) return;
    var r = await client.auth.getUser(); if (r.error) return;
    var next = JSON.stringify(normalize(r.data.user.user_metadata.phone_view));
    if (next === JSON.stringify(cfg)) return;
    localStorage.setItem(KEY, next); location.reload();
  }
  function share(title, text, url) {
    var u = [text, url].filter(Boolean).join(' ');
    location.replace(COLLECT + '#add=' + encodeURIComponent(JSON.stringify({ u: u || title, t: u ? title : '' })));
  }
  function lock() {
    document.querySelectorAll('dialog input, dialog textarea').forEach(function (n) { if (n.type === 'checkbox') n.disabled = true; else n.readOnly = true; });
    document.querySelectorAll('dialog select').forEach(function (n) { n.disabled = true; });
  }
  if (on) {
    document.documentElement.classList.add('phone');
    document.addEventListener('DOMContentLoaded', function () {
      document.querySelectorAll('header nav a, .pick > a.card').forEach(function (a) {
        var f = decodeURIComponent(a.getAttribute('href') || '');
        if (f !== 'index.html' && !(PAGES.some(function (p) { return p[0] === f; }) && shows(f))) a.hidden = true;
      });
      var t = document.getElementById('trend'); if (t && !shows('trend')) t.closest('section').hidden = true;
      if (page === '手機存素材.html') { document.querySelector('main').innerHTML = '<section class="card"><h2>手機存素材</h2><p>手機的素材統一存到「我的素材收藏資料庫」。</p><a class="btn">打開素材收藏</a></section>'; document.querySelector('main a').href = COLLECT; }
      lock();
      var b = document.createElement('p'); b.className = 'phone-bar'; b.textContent = '手機精簡檢視：只能看，修改請用電腦'; document.body.prepend(b);
    });
  }
  return { on: on, cfg: cfg, PAGES: PAGES, normalize: normalize, fetch: guard, sync: sync, share: share };
})();
