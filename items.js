// 新知頁與機器人專區（body 有 data-zone="robot"）共用：清單、新增、修改、手機分享進來
DB.ready.then(async function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); }, esc = DB.esc, O = Store.OPT;
  var zone = document.body.dataset.zone === 'robot';
  var rows = [], cur = null, pics = [], fresh = [], start = '', touched = {};
  var TEXT = ['url', 'title', 'content', 'my_note', 'kind', 'platform', 'source_name', 'published_on', 'status', 'importance', 'trust', 'trust_note', 'summary', 'points'];
  var opts = function (a, first) { return (first ? '<option value="">' + first + '</option>' : '') + a.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join(''); };
  function say(i, t, bad) { $(i).className = 'msg ' + (bad ? 'err' : 'ok'); $(i).textContent = t; }

  $('fk').innerHTML = opts(O.kind, '全部'); $('fs').innerHTML = opts(O.status, '全部');
  $('kind').innerHTML = opts(O.kind); $('status').innerHTML = opts(O.status); $('trust').innerHTML = opts(O.trust); $('importance').innerHTML = opts([1, 2, 3, 4, 5]);
  $('uses').innerHTML = O.uses.map(function (u) { return '<label><input type="checkbox" value="' + u + '">' + u + '</label>'; }).join('');

  // 機器人專區只顯示機器人的資料；查重複連結仍用全部的 rows
  function mine() { return zone ? rows.filter(Store.inRobot) : rows; }
  function shown() {
    var q = $('q').value.trim().toLowerCase();
    return mine().filter(function (r) {
      return (!$('ft').value || r.topics.indexOf($('ft').value) >= 0) && (!$('fk').value || r.kind === $('fk').value) && (!$('fs').value || r.status === $('fs').value) &&
        (!q || [r.title, r.content, r.summary, r.points, r.my_note, r.source_name, r.platform, r.url].concat(r.topics).join('\n').toLowerCase().indexOf(q) >= 0);
    });
  }
  function draw() {
    var s = shown(), all = mine().length;
    if (zone) stages();
    $('n').textContent = all ? '共 ' + all + ' 筆，目前顯示 ' + s.length + ' 筆' : zone ? '還是空的。先按「登記零件器材」寫下家裡有什麼，再按「記錄一次實作」。' : '還是空的。看到有用的 AI 資訊，按「新增一筆新知」貼上連結或文字。';
    $('list').innerHTML = s.map(function (r) {
      var t = r.summary || r.my_note || r.content;
      return '<button class="item" data-id="' + esc(r.id) + '"><b>' + esc(r.title) + '</b><span class="mut">' + esc([r.kind, r.platform, r.source_name, r.published_on || r.created_at.slice(0, 10), r.status].filter(Boolean).join('　')) + '</span>' +
        (t ? '<br><span>' + esc(t.slice(0, 120)) + (t.length > 120 ? '…' : '') + '</span>' : '') + '<br>' + r.topics.map(function (x) { return '<span class="tag">' + esc(x) + '</span>'; }).join('') +
        (r.trust === '有疑慮' ? '<span class="tag warn">有疑慮</span>' : '') + (r.has_personal ? '<span class="tag warn">含個資</span>' : '') + '</button>';
    }).join('');
  }
  function stages() {
    $('stages').innerHTML = Store.STAGES.map(function (s) {
      var a = rows.filter(function (r) { return r.topics.indexOf(s.tag) >= 0; }), d = a.filter(function (r) { return r.kind === '實作紀錄'; }).length;
      return '<button type="button" class="stage" data-stage="' + esc(s.tag) + '" aria-pressed="' + ($('ft').value === s.tag) + '"><b>' + esc(s.tag.replace('機器人', '')) + '</b><span>' + esc(s.learn) + '</span><span>過關作品：' + esc(s.pass) + '</span><span class="mut">實作 ' + d + ' 次　其他資料 ' + (a.length - d) + ' 筆</span></button>';
    }).join('');
  }
  // 在機器人專區新增的，自動加上主題；有選階段就一起加
  function preset(r) { if (zone) r.topics = [Store.ROBOT].concat($('ft').value || []); return r; }
  async function load() {
    rows = await Store.items();
    var all = Store.trend(rows, Date.now()).map(function (x) { return x.topic; }), keep = $('ft').value;
    if (zone) all = Store.STAGES.map(function (s) { return s.tag; });
    $('ft').innerHTML = opts(all, '全部'); $('ft').value = all.indexOf(keep) >= 0 ? keep : '';
    $('tl').innerHTML = (zone ? [Store.ROBOT].concat(all) : all).map(function (x) { return '<option value="' + esc(x) + '">'; }).join('');
    draw();
  }
  function read() {
    var r = { id: cur.id };
    TEXT.forEach(function (k) { r[k] = $(k).value; });
    r.topics = Store.list($('topics').value); r.has_personal = $('has_personal').checked; r.images = pics.slice();
    r.uses = [...$('uses').querySelectorAll(':checked')].map(function (x) { return x.value; });
    return r;
  }
  function open(r) {
    cur = r; pics = (r.images || []).slice(); fresh = []; touched = r.id ? {} : { kind: !!r.kind };
    TEXT.forEach(function (k) { $(k).value = r[k] == null ? '' : r[k]; });
    if (!r.id) { $('kind').value = r.kind || '文字'; $('status').value = r.status || '待整理'; $('trust').value = '未查證'; $('importance').value = 3; }
    $('topics').value = (r.topics || []).join('、'); $('has_personal').checked = !!r.has_personal; $('pic').value = '';
    $('uses').querySelectorAll('input').forEach(function (x) { x.checked = (r.uses || []).indexOf(x.value) >= 0; });
    if (zone) $('stage').value = (r.topics || []).filter(Store.isStage)[0] || '';
    $('dt').textContent = r.id ? (Phone.on ? '查看' : '查看與修改') : !zone ? '新增一筆新知' : r.kind === '實作紀錄' ? '記錄一次實作' : r.kind === '零件器材' ? '登記零件器材' : '新增學習資料'; $('del').hidden = !r.id; $('more').open = !!r.id; say('fm', '');
    start = JSON.stringify(read()); look(); drawPics(); $('dlg').showModal(); $('dlg').scrollTop = 0;
  }
  // 貼上連結後：判斷平台與類型、提醒是否收過
  function look() {
    var u = $('url').value.trim(), g = Store.guess(u), k = Store.urlKey(u), d = k && rows.find(function (r) { return r.url_key === k && r.id !== cur.id; });
    if (!cur.id) { if (!touched.platform) $('platform').value = g ? g.platform : ''; if (!touched.kind) $('kind').value = g ? g.kind : '文字'; }
    $('dup').textContent = d ? '這個連結已經收過了：' + d.title : u && !g ? '這不是完整的網址，要以 http:// 或 https:// 開頭。' : '';
    $('open').hidden = !g; if (g) $('open').firstChild.href = Store.parseUrl(u).href;
  }
  async function drawPics() {
    var mine = pics.slice(), s = {};
    if (!mine.length) { $('pics').textContent = ''; return; }
    try { s = await Store.signed(mine); } catch (e) { console.error(e); }
    if (mine.join() !== pics.join()) return;
    $('pics').innerHTML = mine.map(function (p) { return '<figure>' + (s[p] ? '<a href="' + esc(s[p]) + '" target="_blank" rel="noopener noreferrer"><img alt="截圖" src="' + esc(s[p]) + '"></a>' : '圖片讀不到') + '<button type="button" class="plain" data-rm="' + esc(p) + '">移除</button></figure>'; }).join('');
  }
  async function shut() {
    if (JSON.stringify(read()) !== start && !confirm('有修改還沒儲存，確定要關閉嗎？')) return;
    if (fresh.length) Store.dropImages(fresh);
    fresh = []; $('dlg').close();
  }

  ['q', 'ft', 'fk', 'fs'].forEach(function (i) { $(i).addEventListener('input', draw); });
  $('url').addEventListener('input', look);
  ['platform', 'kind'].forEach(function (k) { $(k).addEventListener('input', function () { touched[k] = true; }); });
  $('new').onclick = function () { open(preset({})); };
  if (zone) {
    $('log').onclick = function () {
      var d = new Date(), t = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(function (n) { return String(n).padStart(2, '0'); }).join('-');
      open(preset({ kind: '實作紀錄', status: '已整理', published_on: t, title: '實作 ' + t, content: '今天做了什麼：\n\n遇到什麼問題：\n\n怎麼解決的：\n\n下次想試什麼：\n' }));
    };
    $('part').onclick = function () { var r = preset({ kind: '零件器材', status: '已整理' }); r.topics = [Store.ROBOT]; open(r); };
    $('stages').onclick = function (e) { var b = e.target.closest('[data-stage]'); if (!b) return; $('ft').value = $('ft').value === b.dataset.stage ? '' : b.dataset.stage; draw(); $('n').scrollIntoView({ block: 'nearest' }); };
    // 選階段就是換主題，其他主題不動
    $('stage').innerHTML = opts(Store.STAGES.map(function (s) { return s.tag; }), '還沒決定');
    $('stage').onchange = function () { $('topics').value = Store.list($('topics').value).filter(function (t) { return !Store.isStage(t); }).concat(this.value || []).join('、'); };
  }
  $('list').onclick = function (e) { var b = e.target.closest('[data-id]'); if (b) open(rows.find(function (r) { return r.id === b.dataset.id; })); };
  $('close').onclick = shut; $('dlg').addEventListener('cancel', function (e) { e.preventDefault(); shut(); });
  $('pics').onclick = function (e) { var b = e.target.closest('[data-rm]'); if (b) { pics = pics.filter(function (p) { return p !== b.dataset.rm; }); drawPics(); } };
  $('pic').onchange = async function () {
    $('save').disabled = $('close').disabled = true; say('fm', '上傳截圖中…');
    try { for (var f of this.files) { var p = await Store.addImage(f); pics.push(p); fresh.push(p); } say('fm', ''); }
    catch (e) { console.error(e); say('fm', '有圖片沒有上傳成功，請改用 JPG 或 PNG 再試一次。', true); }
    this.value = ''; $('save').disabled = $('close').disabled = false; drawPics();
  };
  $('f').onsubmit = async function (e) {
    e.preventDefault();
    var r = read();
    if (r.url.trim() && !Store.parseUrl(r.url)) return say('fm', '連結要以 http:// 或 https:// 開頭。', true);
    r.title = r.title.trim() || r.content.trim().split('\n')[0].slice(0, 80) || r.url.trim();
    if (!r.title) return say('fm', '請至少填連結、標題或內容其中一項。', true);
    $('save').disabled = true; say('fm', '儲存中…');
    try {
      await Store.saveItem(r);
      var gone = (cur.images || []).concat(fresh).filter(function (p) { return pics.indexOf(p) < 0; });
      if (gone.length) Store.dropImages(gone);
      fresh = []; $('dlg').close(); say('m', '已儲存。'); await load();
    } catch (x) { say($('dlg').open ? 'fm' : 'm', $('dlg').open ? Store.why(x) : '已儲存，但清單沒有更新，請重新整理。', true); }
    $('save').disabled = false;
  };
  $('del').onclick = async function () {
    if (!confirm('確定刪除「' + cur.title + '」嗎？刪除後無法復原。')) return;
    try { await Store.removeItem(cur); if (fresh.length) Store.dropImages(fresh); $('dlg').close(); say('m', '已刪除。'); await load(); } catch (x) { say('fm', Store.why(x), true); }
  };
  $('tidy').onclick = async function () {
    var w = mine().filter(function (r) { return r.status === '待整理'; }), s = Store.usable(w).slice(0, 20);
    if (!s.length) return say('m', w.length ? '待整理的都標了含個資，沒有複製。' : '沒有待整理的新知。');
    var ok = await Store.copy(Store.tidyPack(s));
    say('m', ok ? '已複製 ' + s.length + ' 筆。貼給任何 AI，再把回覆貼到「匯入與備份」。' + (Store.usable(w).length > 20 ? '一次最多 20 筆，匯入後可以再複製下一批。' : '') : '這個瀏覽器不讓網頁複製，請換用 Chrome 或 Edge。', !ok);
  };

  try { await load(); } catch (e) { console.error(e); $('n').textContent = ''; return say('m', '讀不到資料，請重新整理。', true); }
  // 有些 App（例如 LINE 訊息）只能複製，不能分享到別的 App
  $('paste').onclick = async function () {
    var c; try { c = (await navigator.clipboard.readText()).trim(); } catch (e) { return say('m', '手機沒有允許讀取複製的內容。請在跳出的視窗按「允許」，或按「新增一筆新知」自己貼上。', true); }
    if (!c) return say('m', '目前沒有複製任何文字。', true);
    take('', c, '');
  };
  function take(title, c, link) {
    var x = (link || (c.match(/https?:\/\/[^\s]+/) || [''])[0]).trim();
    return quick(x, title.trim(), c.replace(x, '').trim());
  }
  // 首頁按新增，或從手機「分享」進來（分享的直接存好，不用再按儲存）
  var p = new URLSearchParams(location.search), q = ['title', 'text', 'url'].map(function (k) { return (p.get(k) || '').trim(); }), shared = q.some(Boolean);
  if (shared || p.get('new')) history.replaceState(null, '', location.pathname);
  if (Phone.on) { if (shared) Phone.share(q[0], q[1], q[2]); return; } // 手機統一存到素材收藏
  MatPick.start({ rows: function () { return rows; }, preset: preset, load: load, open: open });
  if (shared) await take(q[0], q[1], q[2]);
  else if (p.get('new')) open({});

  async function quick(u, title, text) {
    if (!Store.parseUrl(u)) { text = [u, text].filter(Boolean).join('\n'); u = ''; }
    var k = Store.urlKey(u), old = k && rows.find(function (r) { return r.url_key === k; });
    if (old) return told('這個連結已經收過了', old, false);
    var g = Store.guess(u) || {}, n = { url: u, content: text === title ? '' : text, platform: g.platform || '', kind: g.kind || '文字' }; preset(n);
    say('m', '自動存檔中…');
    n.title = title || await Store.videoTitle(u) || text.split('\n')[0].slice(0, 80) || u;
    try { n.id = await Store.saveItem(n); }
    catch (e) { say('m', '沒有自動存成功，請按「儲存」再試一次。', true); delete n.id; return open(n); }
    await load().catch(function (e) { console.error(e); });
    told('已自動存好', rows.find(function (r) { return r.id === n.id; }) || n, true);
  }
  function told(msg, r, undo) {
    say('m', msg + '：' + r.title);
    $('after').hidden = false; $('undo').hidden = !undo;
    $('edit').onclick = function () { $('after').hidden = true; say('m', ''); open(rows.find(function (x) { return x.id === r.id; }) || r); };
    $('undo').onclick = async function () {
      try { await Store.removeItem(r); $('after').hidden = true; say('m', '已取消，沒有留下這一筆。'); await load(); } catch (e) { say('m', '沒有取消成功，請再按一次。', true); }
    };
  }
});
