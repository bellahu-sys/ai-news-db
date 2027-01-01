// 手機顯示設定：在電腦上勾選手機要看到什麼，存在登入帳號裡
DB.ready.then(async function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  function say(t, bad) { $('m').className = 'msg ' + (bad ? 'err' : 'ok'); $('m').textContent = t; }
  if (Phone.on) { $('f').hidden = true; return say('請用電腦打開這一頁來設定。', true); }
  $('pages').innerHTML = Phone.PAGES.map(function (p) { return '<label><input type="checkbox" value="' + DB.esc(p[0]) + '">' + DB.esc(p[1]) + '</label>'; }).join('');
  var r = await DB.client.auth.getUser();
  if (r.error) return say('讀不到設定，請重新整理。', true);
  var c = Phone.normalize(r.data.user.user_metadata.phone_view), boxes = [...$('pages').querySelectorAll('input')];
  $('on').checked = c.on; boxes.forEach(function (b) { b.checked = !c.pages || c.pages.indexOf(b.value) >= 0; }); $('save').disabled = false;
  $('f').onsubmit = async function (e) {
    e.preventDefault();
    var p = boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.value; });
    if ($('on').checked && !p.length) return say('請至少勾選一項。', true);
    $('save').disabled = true; say('儲存中…');
    var w = await DB.client.auth.updateUser({ data: { phone_view: { on: $('on').checked, pages: p.length === boxes.length ? null : p } } });
    $('save').disabled = false; say(w.error ? '沒有存成功，請再按一次。' : '已儲存。手機重新打開就會更新。', !!w.error);
  };
});
