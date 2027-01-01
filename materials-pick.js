/* 待用素材：列出「我的素材收藏資料庫」裡用途有「AI新知」（機器人頁是「機器人」）、還沒用過的素材，按「加入」變成一筆新知。
   素材留在原處，這裡帶標題、連結、筆記（放進「我的想法」）和圖片，並在素材上記錄「用在哪一筆」。做法和 TRIZ、全人的 materials-pick.js 相同。
   由 items.js 呼叫 MatPick.start()，page 提供 rows、preset、load、open。 */
window.MatPick = (() => {
  'use strict';
  const M = Cloud.MAT, zone = document.body.dataset.zone === 'robot', USE = zone ? '機器人' : 'AI新知', PRE = 'material:', BUCKET = 'game-images';
  const PAGE = 'https://playcraft-lab.github.io/design-db/' + encodeURIComponent('素材收藏.html');
  let list = [], status = 'idle', at = 0, box = null, dlg = null, redraw = null, pics = {}, page = null;
  const c = () => Cloud.client(M.url, M.key);
  const must = r => { if (r.error) throw r.error; return r.data; };
  const arr = v => Array.isArray(v) ? v : [];
  const web = u => /^https?:\/\//i.test(u || '') ? u : '';
  const yt = u => (String(u).match(/(?:youtu\.be\/|v=|shorts\/|embed\/|live\/)([\w-]{11})/) || [])[1];
  const usedHere = m => m.used.filter(x => x && x.db === USE);
  const fresh = () => list.filter(m => !usedHere(m).length);
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
  const nameOf = m => m.title || (m.url ? host(m.url) + ' 的' + m.kind : '沒有標題的' + m.kind);
  const linkOf = m => m.url || PAGE + '#m=' + m.id;
  function el(tag, props, ...kids) { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(Boolean)); return e; }

  async function load() {
    if (status === 'loading') return;
    status = 'loading';
    try {
      if (!await Cloud.signedIn(M.url, M.key)) { status = 'login'; list = []; return; }
      let rows = [];
      for (let n = 0; ; n += 1000) {
        const d = must(await c().from('app_settings').select('key,value').like('key', PRE + '%').order('key').range(n, n + 999));
        rows = rows.concat(d); if (d.length < 1000) break;
      }
      list = rows.map(r => { const v = r.value || {}; return {id: r.key.slice(PRE.length), title: String(v.title || ''), url: web(v.url), note: String(v.note || ''), kind: String(v.kind || '網頁'), at: Number(v.at) || 0,
        uses: arr(v.uses).length ? v.uses : [v.use], used: arr(v.used), images: arr(v.images).map(String)}; })
        .filter(m => m.uses.includes(USE)).sort((a, b) => b.at - a.at);
      status = 'ok'; at = Date.now();
    } catch (e) { console.warn(e); status = 'error'; }
    finally { paint(); if (redraw) redraw(); }
  }
  async function covers() {
    const need = list.map(m => m.images[0]).filter(p => p && !pics[p]);
    for (let i = 0; i < need.length; i += 200) must(await c().storage.from(BUCKET).createSignedUrls(need.slice(i, i + 200), 21600)).forEach(x => { if (x.signedUrl) pics[x.path] = x.signedUrl; });
  }
  // 讀最新的一筆再改，不蓋掉素材收藏那邊剛改的內容
  async function setUsed(m, change) {
    const key = PRE + m.id, d = must(await c().from('app_settings').select('value').eq('key', key));
    if (!d.length) throw new Error('這筆素材已經刪除');
    const used = change(arr(d[0].value.used));
    if (!must(await c().from('app_settings').update({value: Object.assign({}, d[0].value, {used})}).eq('key', key).select('key')).length) throw new Error('沒有存成功');
    m.used = used;
  }

  /* ---------- 清單上方的一行提示 ---------- */
  function paint() {
    if (!box) return;
    const n = fresh().length, btn = (t, f, ghost) => el('button', {type: 'button', className: ghost ? 'plain' : '', textContent: t, onclick: f});
    box.replaceChildren(...(status === 'login' ? [el('span', {textContent: '登入素材收藏，就能在這裡看到標了「' + USE + '」的素材。'}), btn('登入素材收藏', login)]
      : status === 'error' ? [el('span', {textContent: '讀不到素材收藏。'}), btn('再試一次', load, true)]
      : status === 'ok' ? [el('b', {textContent: '待用素材 ' + n + ' 筆'}), btn(n ? '打開來用' : '打開', open, !n)]
      : [el('span', {textContent: '讀取待用素材…'})]));
  }
  async function login() {
    if (await Cloud.ask(M.url, M.key, '登入素材收藏', '用「我的素材收藏資料庫」的帳號和密碼。在這台電腦登入一次就會記住。')) { status = 'idle'; await load(); open(); }
  }

  /* ---------- 挑選視窗 ---------- */
  function open() {
    if (dlg) return;
    let tab = 'new', q = '', busy = false;
    // 機器人頁可以順便選階段，先帶入目前篩選的階段
    const stage = zone && el('select', {}, el('option', {value: '', textContent: '還沒決定'}), ...Store.STAGES.map(x => el('option', {value: x.tag, textContent: x.tag})));
    if (stage) stage.value = page.preset({}).topics.filter(Store.isStage)[0] || '';
    const find = el('input', {type: 'search', placeholder: '找標題或筆記'}); find.setAttribute('aria-label', '找標題或筆記');
    const tabs = el('div', {className: 'mp-row'}), msg = el('p', {className: 'mp-msg'}), wrap = el('div'); msg.setAttribute('role', 'status');
    const say = (t, bad, go) => { msg.replaceChildren(t, ...(go ? [' ', el('button', {type: 'button', className: 'plain', textContent: '打開這一筆', onclick: () => show(go)})] : [])); msg.style.color = bad ? 'var(--bad)' : 'var(--ok)'; };
    function show(id) {
      const r = page.rows().find(x => x.id === id);
      if (!r) return say('找不到這一筆，可能已經刪除。', true);
      dlg.close(); page.open(r);
    }
    find.oninput = () => { q = find.value.trim().toLowerCase(); redraw(); };
    dlg = el('dialog', {className: 'mp-dlg'},
      el('div', {className: 'mp-head'}, el('h3', {textContent: '待用素材'}), el('button', {type: 'button', className: 'plain', textContent: '關閉', onclick: () => dlg.close()})),
      stage && el('div', {className: 'mp-to'}, el('label', {}, '放在哪個階段', stage)), el('div', {className: 'mp-to'}, tabs, find), msg, wrap);
    dlg.setAttribute('aria-label', '待用素材');
    dlg.addEventListener('close', () => { dlg.remove(); dlg = redraw = null; });

    async function add(m) {
      if (busy) return;
      busy = true; say('加入中…'); redraw();
      let made = null, left = '';
      const shots = [];
      try {
        const topics = zone ? [Store.ROBOT].concat(stage.value || []) : [], key = Store.urlKey(m.url);
        let r = key && page.rows().find(x => x.url_key === key), had = !!r;
        if (r) {
          // 同一個連結只能有一筆：不重複新增，只補上主題，讓它出現在這一頁
          const more = topics.filter(t => !r.topics.includes(t));
          if (more.length) await Store.saveItem(Object.assign({}, r, {topics: r.topics.concat(more)}));
        } else {
          for (const p of m.images) shots.push(await Store.addImage(must(await c().storage.from(BUCKET).download(p))));
          const g = Store.guess(m.url) || {};
          r = {title: nameOf(m), url: m.url, kind: g.kind || '其他', platform: g.platform || '', my_note: m.note, topics, images: shots};
          r.id = await Store.saveItem(r); made = r;
        }
        await setUsed(m, u => u.filter(x => !x || x.db !== USE || x.id !== r.id).concat({db: USE, id: r.id, name: r.title, kind: '新知', at: Date.now()}));
        await page.load().catch(e => console.error(e));
        say(had ? '這個連結之前就收過了，沒有重複新增，已標成用過：' + r.title : '已加入：' + r.title, false, r.id);
      } catch (e) {
        console.warn(e);
        // 沒有全部成功就退回，避免重按後出現兩份
        try { if (made) await Store.removeItem(made); else if (shots.length) await Store.dropImages(shots); } catch (x) { console.warn(x); left = '清單裡可能已經有這一筆，請重新整理確認。'; }
        say('沒有加入，請確認網路後再按一次。' + left, true);
      }
      busy = false; paint(); if (redraw) redraw();
    }
    async function back(m) {
      if (busy) return;
      busy = true; redraw();
      try { await setUsed(m, u => u.filter(x => !x || x.db !== USE)); say('已改回待用。已經加入的新知沒有刪除。'); }
      catch (e) { console.warn(e); say('沒有改成功，請確認網路後再按一次。', true); }
      busy = false; paint(); if (redraw) redraw();
    }
    redraw = () => {
      const a = fresh(), b = list.filter(m => usedHere(m).length), isUsed = tab === 'used';
      tabs.replaceChildren(...[['new', '待用 ' + a.length], ['used', '用過 ' + b.length]].map(([k, t]) => { const x = el('button', {type: 'button', className: tab === k ? '' : 'plain', textContent: t, onclick: () => { tab = k; redraw(); }}); x.setAttribute('aria-pressed', String(tab === k)); return x; }));
      const r = (isUsed ? b : a).filter(m => !q || (m.title + '\n' + m.note).toLowerCase().includes(q));
      wrap.replaceChildren(...(r.length ? r.map(m => {
        const y = yt(m.url), src = pics[m.images[0]] || (y ? 'https://i.ytimg.com/vi/' + y + '/hqdefault.jpg' : '');
        return el('div', {className: 'mp-card'}, src ? el('img', {src, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer'}) : el('div', {className: 'mp-no', textContent: m.kind}),
          el('div', {className: 'mp-body'}, el('b', {textContent: nameOf(m)}), m.note && el('p', {textContent: m.note}),
            isUsed && el('p', {textContent: '用在：' + usedHere(m).map(x => '「' + x.name + '」').join('、')}),
            el('div', {className: 'mp-row'}, el('button', {type: 'button', disabled: busy, textContent: '加入', hidden: isUsed, onclick: () => add(m)}),
              isUsed && el('button', {type: 'button', className: 'plain', textContent: '打開這一筆', onclick: () => show(usedHere(m).slice(-1)[0].id)}),
              isUsed && el('button', {type: 'button', className: 'plain', disabled: busy, textContent: '改回待用', onclick: () => back(m)}),
              el('a', {href: linkOf(m), target: '_blank', rel: 'noopener', textContent: m.url ? '看原本的內容' : '看圖片'}))));
      }) : [el('p', {textContent: q ? '沒有找到，換個字看看。' : isUsed ? '還沒有用過的素材。' : '沒有待用的素材。在素材收藏把用途選成「' + USE + '」，就會出現在這裡。'})]));
    };
    document.body.append(dlg); redraw(); dlg.showModal();
    const pull = () => covers().catch(e => console.warn(e)).then(() => { if (redraw) redraw(); });
    if (Date.now() - at > 60000) load().then(pull); else pull();
  }
  // 從素材收藏切回這個分頁時更新；一分鐘最多一次
  document.addEventListener('visibilitychange', () => { if (!document.hidden && status === 'ok' && Date.now() - at > 60000) load(); });
  return {start(p) { page = p; box = document.getElementById('matBar'); box.hidden = false; paint(); load(); }};
})();
