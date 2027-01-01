// 首頁：筆數與主題變化
DB.ready.then(async function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  try {
    var r = await Promise.all([Store.items(), Store.analyses()]), now = Date.now();
    var n = [['全部新知', r[0].length], ['最近 7 天', r[0].filter(function (x) { return now - new Date(x.created_at) < 7 * 864e5; }).length],
      ['待整理', r[0].filter(function (x) { return x.status === '待整理'; }).length], ['分析結果', r[1].length]];
    $('nums').innerHTML = n.map(function (x) { return '<div><b>' + x[1] + '</b>' + x[0] + '</div>'; }).join('');
    var t = Store.trend(r[0], now).filter(function (x) { return !Store.isStage(x.topic); }).slice(0, 20);
    $('trend').innerHTML = t.length ? '<table><tr><th>主題</th><th>最近 30 天</th><th>前 30 天</th><th>全部</th></tr>' + t.map(function (x) {
      return '<tr><td>' + DB.esc(x.topic) + '</td><td>' + x.now + '</td><td>' + x.before + '</td><td>' + x.total + '</td></tr>'; }).join('') + '</table>' : '還沒有主題。新知填了主題後，這裡會顯示變化。';
  } catch (e) { console.error(e); $('nums').textContent = ''; $('trend').textContent = ''; $('m').textContent = '讀不到資料，請重新整理。'; }
});
