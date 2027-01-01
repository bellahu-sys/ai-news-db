// 匯入與備份頁
DB.ready.then(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); }, esc = DB.esc, plan = null, file = null;
  function say(i, t, bad) { $(i).className = 'msg ' + (bad ? 'err' : 'ok'); $(i).textContent = t; }
  $('t').oninput = function () { plan = null; $('go').disabled = true; $('pv').textContent = ''; say('m1', ''); };
  $('look').onclick = async function () {
    $('t').oninput();
    var d; try { d = Store.parseReply($('t').value); } catch (e) { return say('m1', e.message, true); }
    try { plan = await Store.planReply(d); } catch (e) { return say('m1', Store.why(e), true); }
    var n = plan.add.length + plan.fill.length + plan.analyses.length, lost = plan.analyses.reduce(function (s, a) { return s + a.lost; }, 0);
    say('m1', '新增 ' + plan.add.length + ' 筆新知、補上 ' + plan.fill.length + ' 筆、新增 ' + plan.analyses.length + ' 筆分析結果。' + (plan.skip ? '有 ' + plan.skip + ' 筆沒有新內容或沒有標題，略過。' : '') + (lost ? 'AI 寫了 ' + lost + ' 個不存在的編號，不會連結。' : ''));
    $('pv').innerHTML = '<ul>' + [['新增', plan.add], ['補上', plan.fill], ['分析', plan.analyses]].map(function (g) { return g[1].map(function (r) { return '<li>' + g[0] + '：' + esc(r.title) + '</li>'; }).join(''); }).join('') + '</ul>';
    $('go').disabled = !n;
  };
  $('go').onclick = async function () {
    if (!plan) return; $('go').disabled = true; say('m1', '匯入中…');
    try { await Store.applyReply(plan); $('t').value = ''; $('pv').textContent = ''; plan = null; say('m1', '匯入完成。'); } catch (e) { say('m1', Store.why(e), true); $('go').disabled = false; }
  };
  $('dl').onclick = async function () {
    $('dl').disabled = true; say('m2', '整理中…');
    try {
      var b = await Store.backup(), a = document.createElement('a'), d = new Date();
      a.href = URL.createObjectURL(new Blob([JSON.stringify(b.file)], { type: 'application/json' }));
      a.download = 'AI新知資料庫備份_' + [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(function (n) { return String(n).padStart(2, '0'); }).join('-') + '.json';
      a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
      say('m2', b.missing ? '已下載，但有 ' + b.missing + ' 張截圖讀不到，沒有包含在備份裡。' : '已下載。', !!b.missing);
    } catch (e) { console.error(e); say('m2', '備份沒有成功，請再試一次。', true); }
    $('dl').disabled = false;
  };
  $('file').onchange = async function () {
    file = null; $('up').disabled = true; say('m3', ''); var f = this.files[0]; if (!f) return;
    try { file = Store.parseBackup(await f.text()); say('m3', '這個檔案有 ' + file.items.length + ' 筆新知、' + file.analyses.length + ' 筆分析結果。'); $('up').disabled = false; } catch (e) { say('m3', e.message, true); }
  };
  $('up').onclick = async function () {
    if (!file || !confirm('編號相同的資料會換成備份檔的內容，確定還原嗎？')) return;
    $('up').disabled = true; say('m3', '還原中…');
    try { await Store.restore(file); say('m3', '還原完成。'); } catch (e) { console.error(e); say('m3', '還原到一半中斷了，請再按一次，已還原的不會重複。', true); $('up').disabled = false; }
  };
});
