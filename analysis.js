// 分析與運用頁：挑新知給 AI、管理分析結果
DB.ready.then(async function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); }, esc = DB.esc, O = Store.OPT;
  var items = [], rows = [], on = new Set(), cur = null, start = '';
  var F = ['title', 'content', 'next_step', 'status', 'made_by'];
  var opts = function (a) { return a.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join(''); };
  function say(i, t, bad) { $(i).className = 'msg ' + (bad ? 'err' : 'ok'); $(i).textContent = t; }
  var checks = function (a, set) { return a.map(function (r) { return '<label class="row"><input type="checkbox" value="' + esc(r.id) + '"' + (set.has(r.id) ? ' checked' : '') + '><span>' + esc(r.title) + ' <span class="mut">' + esc(r.created_at.slice(0, 10) + '　' + r.trust) + '</span></span></label>'; }).join(''); };
  $('kind').innerHTML = $('akind').innerHTML = opts(O.akind); $('status').innerHTML = opts(O.astatus);

  function match() {
    var q = $('q').value.trim().toLowerCase(), d = +$('fd').value, now = Date.now();
    return Store.usable(items).filter(function (r) {
      return r.status !== '封存' && (!$('ft').value || r.topics.indexOf($('ft').value) >= 0) && (!d || now - new Date(r.created_at) < d * 864e5) &&
        (!q || [r.title, r.summary, r.content, r.my_note].concat(r.topics).join('\n').toLowerCase().indexOf(q) >= 0);
    });
  }
  // 換篩選條件時，畫面上看不到的勾選一併取消，避免帶出沒注意到的資料
  function pick() { var m = match(); on = new Set(m.map(function (r) { return r.id; }).filter(function (i) { return on.has(i); })); $('pick').innerHTML = checks(m, on) || '沒有符合的新知。'; count(); }
  function pack() { return Store.analysisPack($('kind').value, $('ask').value.trim(), items.filter(function (r) { return on.has(r.id); }), $('full').checked); }
  function count() {
    var h = items.filter(function (r) { return r.has_personal; }).length;
    $('n').textContent = '已勾選 ' + on.size + ' 筆' + (on.size ? '，約 ' + pack().length + ' 字' : '') + (h ? '。有 ' + h + ' 筆標了含個資，不會列出來' : ''); $('out').hidden = true;
  }
  function draw() {
    $('list').innerHTML = rows.map(function (r) { return '<button class="item" data-id="' + esc(r.id) + '"><b>' + esc(r.title) + '</b><span class="mut">' + esc([r.kind, r.status, r.made_by, r.created_at.slice(0, 10), '根據 ' + r.item_ids.length + ' 筆新知'].filter(Boolean).join('　')) + '</span></button>'; }).join('') || '還沒有分析結果。';
  }
  async function load() {
    var r = await Promise.all([Store.items(), Store.analyses()]); items = r[0]; rows = r[1];
    $('ft').innerHTML = '<option value="">全部</option>' + opts(Store.trend(items, Date.now()).map(function (x) { return x.topic; }));
    pick(); draw();
  }
  function read() { var r = { id: cur.id, kind: $('akind').value }; F.forEach(function (k) { r[k] = $(k).value; }); r.item_ids = [...$('src').querySelectorAll(':checked')].map(function (x) { return x.value; }); return r; }
  function open(r) {
    cur = r; F.forEach(function (k) { $(k).value = r[k] || ''; }); $('akind').value = r.kind || '趨勢分析'; $('status').value = r.status || '草稿';
    $('src').innerHTML = checks(items, new Set(r.item_ids || [])) || '還沒有新知。';
    $('dt').textContent = r.id ? (Phone.on ? '查看' : '查看與修改') : '新增分析結果'; $('del').hidden = !r.id; say('fm', ''); start = JSON.stringify(read()); $('dlg').showModal(); $('dlg').scrollTop = 0;
  }
  function shut() { if (JSON.stringify(read()) === start || confirm('有修改還沒儲存，確定要關閉嗎？')) $('dlg').close(); }

  ['q', 'ft', 'fd'].forEach(function (i) { $(i).addEventListener('input', pick); });
  ['kind', 'ask', 'full'].forEach(function (i) { $(i).addEventListener('input', count); });
  $('pick').onchange = function (e) { if (e.target.checked) on.add(e.target.value); else on.delete(e.target.value); count(); };
  $('all').onclick = function () { on = new Set(match().map(function (r) { return r.id; })); pick(); };
  $('none').onclick = function () { on.clear(); pick(); };
  $('cp').onclick = async function () {
    if (!on.size) return say('m', '請先勾選至少一筆新知。', true);
    var t = pack();
    if (await Store.copy(t)) return say('m', '已複製，貼給任何 AI 就可以。');
    $('out').value = t; $('out').hidden = false; $('out').select(); say('m', '這個瀏覽器不讓網頁複製，請自己複製下面的文字。', true);
  };
  $('new').onclick = function () { open({}); };
  $('list').onclick = function (e) { var b = e.target.closest('[data-id]'); if (b) open(rows.find(function (r) { return r.id === b.dataset.id; })); };
  $('close').onclick = shut; $('dlg').addEventListener('cancel', function (e) { e.preventDefault(); shut(); });
  $('f').onsubmit = async function (e) {
    e.preventDefault(); $('save').disabled = true; say('fm', '儲存中…');
    var r = read(); if (!r.id) r.id = cur.id = crypto.randomUUID(); // 重按一次不會多出一筆
    try { await Store.saveAna(r); $('dlg').close(); await load(); } catch (x) { if ($('dlg').open) say('fm', Store.why(x), true); else say('m', '已儲存，但清單沒有更新，請重新整理。', true); }
    $('save').disabled = false;
  };
  $('del').onclick = async function () {
    if (!confirm('確定刪除「' + cur.title + '」嗎？新知本身不會刪除。')) return;
    try { await Store.removeAna(cur.id); $('dlg').close(); await load(); } catch (x) { say('fm', Store.why(x), true); }
  };
  try {
    await load();
    // 從機器人專區過來：先選好類型和主題，要給哪幾筆仍由使用者勾
    if (new URLSearchParams(location.search).get('robot')) { $('kind').value = '機器人學習'; $('ft').value = Store.ROBOT; if (!$('ft').value) $('ft').value = ''; pick(); }
  } catch (e) { console.error(e); $('pick').textContent = $('list').textContent = ''; say('m', '讀不到資料，請重新整理。', true); }
});
