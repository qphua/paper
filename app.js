(function () {
  'use strict';

  var API = 'https://api.openalex.org/works';
  var LS = {
    cache: 'sciradar.cache.v1',
    settings: 'sciradar.settings.v1',
    saved: 'sciradar.saved.v1'
  };
  var PAGE_SIZE = 25;

  var groups = window.SCI_JOURNAL_GROUPS || [];
  var sourceMap = {};
  groups.forEach(function (g) {
    g.journals.forEach(function (j) {
      sourceMap[j.id] = { name: j.name, issn: j.issn, color: g.color, group: g.label };
    });
  });
  var defaultSources = groups.reduce(function (acc, g) {
    g.journals.forEach(function (j) { if (j.on) acc.push(j.id); });
    return acc;
  }, []);

  var state = {
    q: '',
    mode: 'relevance',
    from: '2026-01-01',
    sort: 'date',
    selected: new Set(defaultSources),
    page: 1,
    results: [],
    total: 0,
    view: 'search',
    settings: { apiKey: '', autoUpdate: false },
    saved: [],
    cache: null,
    controller: null,
    newIds: null
  };

  function $(s) { return document.querySelector(s); }
  function $$(s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function loadLS(key, fallback) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function saveLS(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }
  function hexToRgba(hex, alpha) {
    var n = parseInt(String(hex).replace('#', ''), 16);
    if (isNaN(n)) return 'rgba(47,95,224,' + alpha + ')';
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha + ')';
  }
  var toastTimer;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2800);
  }

  /* ---------- 期刊选择 ---------- */
  function renderGroups() {
    $('#journalGroups').innerHTML = groups.map(function (g) {
      var chips = g.journals.map(function (j) {
        return '<button class="chip ' + (state.selected.has(j.id) ? 'on' : '') +
          '" data-id="' + j.id + '" title="' + esc(j.issn || '') + '">' + esc(j.name) + '</button>';
      }).join('');
      return '<div class="group" data-group="' + g.id + '">' +
        '<div class="group-head">' +
          '<button class="group-toggle" data-collapse="' + g.id + '">' +
            '<span class="dot" style="background:' + g.color + '"></span>' +
            esc(g.label) + ' <em>' + g.journals.length + ' 刊</em>' +
          '</button>' +
          '<span class="group-actions">' +
            '<button data-all="' + g.id + '">全选</button>' +
            '<span style="color:var(--faint)">/</span>' +
            '<button data-none-id="' + g.id + '">清空</button>' +
          '</span>' +
        '</div>' +
        '<div class="chips">' + chips + '</div>' +
        '<div class="group-hint" style="font-size:11px;color:var(--faint);margin-top:6px">' + esc(g.hint) + '</div>' +
      '</div>';
    }).join('');
    updateSelCount();
  }
  function refreshChips() {
    $$('.chip').forEach(function (c) {
      c.classList.toggle('on', state.selected.has(c.dataset.id));
    });
    updateSelCount();
  }
  function updateSelCount() {
    var el = $('#selCount');
    if (el) el.textContent = state.selected.size + ' / ' + Object.keys(sourceMap).length + ' 刊已选';
  }

  function toggleGroup(groupId, on) {
    var g = groups.filter(function (x) { return x.id === groupId; })[0];
    if (!g) return;
    g.journals.forEach(function (j) {
      if (on) state.selected.add(j.id); else state.selected.delete(j.id);
    });
    refreshChips();
  }

  /* ---------- 摘要倒排索引还原 ---------- */
  function abstractText(inv) {
    if (!inv) return '';
    var words = [];
    try {
      Object.keys(inv).forEach(function (word) {
        inv[word].forEach(function (p) { words[p] = word; });
      });
    } catch (e) { return ''; }
    return words.filter(Boolean).join(' ');
  }

  function parseWork(w) {
    var loc = w.primary_location || {};
    var src = loc.source || {};
    var auths = w.authorships || [];
    var names = auths.slice(0, 5).map(function (a) {
      return a && a.author ? a.author.display_name : '';
    }).filter(Boolean);
    if (auths.length > 5) names.push('等');
    return {
      id: String(w.id || '').split('/').pop(),
      doi: w.doi || null,
      title: w.title || '（无标题）',
      date: w.publication_date || '',
      cited: w.cited_by_count || 0,
      journal: src.display_name || '未知期刊',
      sourceId: String(src.id || '').split('/').pop(),
      abstract: abstractText(w.abstract_inverted_index),
      authors: names.join(', '),
      pdf: loc.pdf_url || (w.open_access && w.open_access.oa_url) || null,
      oa: !!loc.is_oa,
      retracted: !!w.is_retracted,
      type: w.type || ''
    };
  }

  /* ---------- 请求构建 ---------- */
  function currentQuery() {
    return {
      q: $('#q').value.trim(),
      mode: $('#modeSeg .active').dataset.mode,
      from: $('#fromDate').value || '2026-01-01',
      sort: $('#sortSel').value,
      sources: Array.from(state.selected)
    };
  }

  function buildUrl(opts, page) {
    var params = new URLSearchParams();
    var filters = [];
    if (opts.mode === 'semantic') filters.push('publication_year:' + opts.from.slice(0, 4));
    else filters.push('from_publication_date:' + opts.from);

    if (opts.sources && opts.sources.length) {
      filters.push('primary_location.source.id:' + opts.sources.join('|'));
    }
    if (opts.q && opts.mode === 'title') {
      filters.push('title.search:' + opts.q);
    }
    params.set('filter', filters.join(','));

    if (opts.q && opts.mode !== 'title') {
      params.set(opts.mode === 'semantic' ? 'search.semantic' : 'search', opts.q);
    }
    if (opts.sort === 'cited' && opts.mode !== 'semantic') {
      params.set('sort', 'cited_by_count:desc');
    } else if (opts.sort === 'date' && opts.mode !== 'semantic') {
      params.set('sort', 'publication_date:desc');
    }
    params.set('per-page', String(PAGE_SIZE));
    params.set('page', String(page || 1));
    params.set('select', 'id,doi,title,publication_date,cited_by_count,abstract_inverted_index,primary_location,authorships,type,is_retracted,open_access');
    if (state.settings.apiKey) params.set('api_key', state.settings.apiKey);
    return API + '?' + params.toString().replace(/\+/g, '%20');
  }

  async function fetchPage(opts, page) {
    if (state.controller) state.controller.abort();
    state.controller = new AbortController();
    var url = buildUrl(opts, page);
    var res;
    try {
      res = await fetch(url, { signal: state.controller.signal });
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('请求已取消');
      throw new Error('网络不可用，请检查连接');
    }
    if (!res.ok) throw new Error('数据源返回 HTTP ' + res.status);
    var data = await res.json();
    if (data.error) throw new Error(data.message || data.error);
    return data;
  }

  function localDateFilter(works, from) {
    return works.filter(function (w) { return !from || w.date >= from; });
  }

  /* ---------- 渲染结果 ---------- */
  function renderList(container, items, newIds) {
    if (!items.length) {
      container.innerHTML = '<div class="empty">没有找到符合条件的文献。<br>试试减少期刊范围，或换一个主题词。</div>';
      return;
    }
    container.innerHTML = items.map(function (r) {
      var meta = sourceMap[r.sourceId];
      var color = meta ? meta.color : '#2f5fe0';
      var saved = state.saved.indexOf(r.id) >= 0;
      var isNew = newIds && newIds.has(r.id);
      var href = r.doi || ('https://openalex.org/' + r.id);
      return '<article class="paper" data-id="' + esc(r.id) + '" style="--tag:' + color + '">' +
        '<div class="paper-top">' +
          '<span class="journal-tag" style="background:' + hexToRgba(color, .1) + '">' + esc(r.journal) + '</span>' +
          '<span class="paper-date">' + esc(r.date) + '</span>' +
        '</div>' +
        '<h3 class="paper-title"><a href="' + esc(href) + '" target="_blank" rel="noopener">' + esc(r.title) + '</a></h3>' +
        '<p class="paper-authors">' + esc(r.authors || '作者信息暂缺') + '</p>' +
        (r.abstract ? '<p class="paper-abs">' + esc(r.abstract) + '</p>' : '') +
        '<div class="paper-meta">' +
          '<span>被引 ' + r.cited + '</span>' +
          (r.retracted ? '<span style="color:#c0392b">已撤稿</span>' : '') +
          (r.oa ? '<span class="tag-oa">开放获取</span>' : '') +
          (isNew ? '<span class="tag-new">NEW</span>' : '') +
          '<button class="star ' + (saved ? 'on' : '') + '" data-star="' + esc(r.id) + '" aria-label="收藏">' + (saved ? '★' : '☆') + '</button>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  function updateStat(fromCache) {
    var c = fromCache && state.cache ? state.cache.fetchedAt : null;
    var when = c ? new Date(c) : null;
    var time = when && !isNaN(when.getTime())
      ? when.toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
      : '';
    $('#statCount').textContent = state.results.length + ' 篇' + (state.total ? ' / 约 ' + state.total.toLocaleString() + ' 篇' : '');
    $('#statMeta').textContent = state.isSnapshot
      ? ('内置示例数据 · 关键词 atmospheric river · 检索后替换为实时结果')
      : (time ? ('更新于 ' + time + ' · 本机缓存') : '设置条件后点击检索');
    $('#btnUpdate').disabled = !state.cache && !state.isSnapshot;
    $('#btnMore').hidden = !(state.results.length < state.total);
  }

  function persist() {
    state.cache = {
      query: currentQuery(),
      results: state.results,
      total: state.total,
      page: state.page,
      fetchedAt: new Date().toISOString()
    };
    saveLS(LS.cache, state.cache);
  }

  /* ---------- 检索 / 更新 ---------- */
  function setBusy(busy) {
    $('#btnSearch').disabled = busy;
    $('#btnSearch').lastChild.textContent = busy ? ' 检索中…' : ' 检索文献';
    $('#btnUpdate').classList.toggle('busy', busy);
  }

  async function doSearch(reset) {
    if (reset) { state.page = 1; state.results = []; state.newIds = null; }
    var opts = currentQuery();
    Object.assign(state, { q: opts.q, mode: opts.mode, from: opts.from, sort: opts.sort });
    setBusy(true);
    try {
      var data = await fetchPage(opts, state.page);
      var works = (data.results || []).map(parseWork);
      if (opts.mode === 'semantic') works = localDateFilter(works, opts.from);
      state.results = state.results.concat(works);
      state.total = (data.meta && data.meta.count) || state.results.length;
      state.isSnapshot = false;
      persist();
      renderList($('#list'), state.results, state.newIds);
      updateStat(false);
      if (opts.mode === 'semantic' && opts.sort !== 'relevance') {
        toast('语义模式按含义排序，未应用排序选项');
      }
    } catch (e) {
      toast('检索失败：' + e.message);
    } finally {
      setBusy(false);
    }
  }

  async function doUpdate() {
    var cached = state.cache;
    var opts = currentQuery();
    if (state.isSnapshot && !cached) { await doSearch(true); return; }
    var same = cached && JSON.stringify(cached.query) === JSON.stringify(opts);
    if (!same) {
      await doSearch(true);
      toast('已按当前条件刷新');
      return;
    }
    var since = cached.fetchedAt.slice(0, 10);
    var incFrom = since > opts.from ? since : opts.from;
    setBusy(true);
    try {
      var known = new Set(cached.results.map(function (r) { return r.id; }));
      var added = [];
      // 增量更新最多拉 4 页，直到遇到早于增量起点的文献
      for (var p = 1; p <= 4; p++) {
        var data = await fetchPage(Object.assign({}, opts, { sort: 'date' }), p);
        var works = (data.results || []).map(parseWork).filter(function (w) { return !incFrom || w.date >= incFrom; });
        if (!works.length) break;
        works.forEach(function (w) { if (!known.has(w.id)) { added.push(w); known.add(w.id); } });
        if (works[works.length - 1].date < incFrom || data.results.length < PAGE_SIZE) break;
      }
      state.results = added.concat(cached.results).slice(0, 300);
      state.total = Math.max(cached.total || 0, state.total) + added.length;
      state.newIds = new Set(added.map(function (r) { return r.id; }));
      persist();
      renderList($('#list'), state.results, state.newIds);
      updateStat(false);
      toast(added.length ? ('更新完成，新增 ' + added.length + ' 篇') : '已是最新，没有新文献');
    } catch (e) {
      toast('更新失败：' + e.message);
    } finally {
      setBusy(false);
    }
  }

  /* ---------- 收藏 ---------- */
  function toggleSaved(id) {
    var i = state.saved.indexOf(id);
    if (i >= 0) state.saved.splice(i, 1); else state.saved.push(id);
    saveLS(LS.saved, state.saved);
    updateSavedBadge();
    $$('.star[data-star="' + id + '"]').forEach(function (b) {
      var on = state.saved.indexOf(id) >= 0;
      b.classList.toggle('on', on);
      b.textContent = on ? '★' : '☆';
    });
    if (state.view === 'saved') renderSaved();
  }
  function updateSavedBadge() {
    var b = $('#savedBadge');
    b.textContent = state.saved.length;
    b.hidden = !state.saved.length;
  }
  function renderSaved() {
    var pool = state.results.concat(state.cache ? state.cache.results : []);
    var seen = {};
    var items = pool.filter(function (r) {
      if (state.saved.indexOf(r.id) < 0 || seen[r.id]) return false;
      seen[r.id] = 1; return true;
    });
    renderList($('#savedList'), items);
  }

  /* ---------- 弹层 ---------- */
  function openSheet(title, html) {
    $('#sheetTitle').textContent = title;
    $('#sheetBody').innerHTML = html;
    $('#sheetOverlay').hidden = false;
  }
  function closeSheet() { $('#sheetOverlay').hidden = true; }

  function showDetail(id) {
    var r = state.results.concat(state.cache ? state.cache.results : []).filter(function (x) { return x.id === id; })[0];
    if (!r) return;
    var meta = sourceMap[r.sourceId];
    var saved = state.saved.indexOf(id) >= 0;
    var html =
      '<h4>' + esc(r.title) + '</h4>' +
      '<div class="kv"><b>期刊</b><span>' + esc(r.journal) + (meta ? '（' + esc(meta.group) + '，ISSN ' + esc(meta.issn || '—') + '）' : '') + '</span></div>' +
      '<div class="kv"><b>发表</b><span>' + esc(r.date) + ' · 被引 ' + r.cited + '</span></div>' +
      '<div class="kv"><b>作者</b><span>' + esc(r.authors || '—') + '</span></div>' +
      '<div class="kv"><b>类型</b><span>' + esc(r.type) + (r.oa ? ' · 开放获取' : '') + '</span></div>' +
      '<p><b>摘要</b><br>' + (r.abstract ? esc(r.abstract) : '该条目暂无摘要。请通过下方链接查看原文。') + '</p>' +
      '<div class="links">' +
        (r.doi ? '<a href="' + esc(r.doi) + '" target="_blank" rel="noopener">打开 DOI 原文 ↗</a>' : '') +
        (r.pdf ? '<a href="' + esc(r.pdf) + '" target="_blank" rel="noopener">打开 PDF ↗</a>' : '') +
        '<a href="https://openalex.org/' + esc(r.id) + '" target="_blank" rel="noopener">OpenAlex 记录 ↗</a>' +
        '<button data-detail-star="' + esc(r.id) + '">' + (saved ? '★ 取消收藏' : '☆ 收藏') + '</button>' +
      '</div>';
    openSheet('文献详情', html);
  }

  function showSettings() {
    var s = state.settings;
    openSheet('设置', '' +
      '<div class="setting-row">' +
        '<div class="label"><b>OpenAlex API 密钥</b><span>可选。留空则使用公共额度；填入个人免费密钥可更稳定。</span></div>' +
        '<input id="apiKeyInput" type="text" placeholder="留空即可" value="' + esc(s.apiKey) + '">' +
      '</div>' +
      '<div class="setting-row">' +
        '<div class="label"><b>启动时自动更新</b><span>打开应用时检查上次检索是否有新文献。</span></div>' +
        '<button id="autoToggle" class="toggle ' + (s.autoUpdate ? 'on' : '') + '" aria-label="自动更新"></button>' +
      '</div>' +
      '<div class="setting-row">' +
        '<div class="label"><b>本地缓存</b><span>含上次检索结果与更新时间，保存在此设备。</span></div>' +
        '<button id="clearCache" class="danger-btn">清除缓存</button>' +
      '</div>' +
      '<p style="font-size:11px;color:var(--faint);margin-top:14px">数据来自 OpenAlex。密钥仅保存在本机浏览器存储中，不会发送到其他服务器。</p>'
    );
  }

  /* ---------- 事件绑定 ---------- */
  function setMode(mode) {
    $$('#modeSeg button').forEach(function (b) { b.classList.toggle('active', b.dataset.mode === mode); });
  }

  function bindEvents() {
    $('#modeSeg').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-mode]');
      if (b) setMode(b.dataset.mode);
    });
    $('#btnClear').addEventListener('click', function () {
      $('#q').value = ''; $('#q').focus();
    });
    $('#btnSearch').addEventListener('click', function () { doSearch(true); });
    $('#q').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); $('#q').blur(); doSearch(true); }
    });
    $('#btnUpdate').addEventListener('click', function () { doUpdate(); });
    $('#btnMore').addEventListener('click', function () {
      state.page += 1;
      doSearch(false);
    });

    $('#toggleFilters').addEventListener('click', function () {
      var open = this.getAttribute('aria-expanded') === 'true';
      this.setAttribute('aria-expanded', String(!open));
      $('#journalGroups').hidden = open;
    });
    $('#journalGroups').addEventListener('click', function (e) {
      var chip = e.target.closest('.chip');
      if (chip) {
        var id = chip.dataset.id;
        if (state.selected.has(id)) state.selected.delete(id); else state.selected.add(id);
        refreshChips();
        return;
      }
      var all = e.target.closest('[data-all]');
      if (all) { toggleGroup(all.dataset.all, true); return; }
      var none = e.target.closest('[data-none-id]');
      if (none) { toggleGroup(none.dataset.noneId, false); return; }
      var col = e.target.closest('[data-collapse]');
      if (col) {
        var group = col.closest('.group');
        var chips = group.querySelector('.chips');
        var hint = group.querySelector('.group-hint');
        var hide = !chips.hidden;
        chips.hidden = hide; hint.hidden = hide;
      }
    });

    $('#list').addEventListener('click', function (e) {
      var star = e.target.closest('[data-star]');
      if (star) { e.preventDefault(); e.stopPropagation(); toggleSaved(star.dataset.star); return; }
      var abs = e.target.closest('.paper-abs');
      if (abs) { abs.classList.toggle('open'); return; }
      if (e.target.closest('a')) return;
      var card = e.target.closest('.paper');
      if (card) showDetail(card.dataset.id);
    });
    $('#savedList').addEventListener('click', function (e) {
      var star = e.target.closest('[data-star]');
      if (star) { e.preventDefault(); toggleSaved(star.dataset.star); return; }
      var card = e.target.closest('.paper');
      if (card) showDetail(card.dataset.id);
    });

    $$('.tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        var t = tab.dataset.tab;
        state.view = t;
        $$('.tab').forEach(function (x) { x.classList.toggle('active', x === tab); });
        $('#viewSearch').hidden = t !== 'search';
        $('#viewSaved').hidden = t !== 'saved';
        $('#viewAbout').hidden = t !== 'about';
        if (t === 'saved') renderSaved();
        window.scrollTo(0, 0);
      });
    });

    $('#btnSettings').addEventListener('click', showSettings);
    $('#sheetClose').addEventListener('click', closeSheet);
    $('#sheetOverlay').addEventListener('click', function (e) {
      if (e.target === $('#sheetOverlay')) closeSheet();
    });
    $('#sheetBody').addEventListener('click', function (e) {
      var st = e.target.closest('[data-detail-star]');
      if (st) { toggleSaved(st.dataset.detailStar); showDetail(st.dataset.detailStar); }
    });

    $('#sheetBody').addEventListener('change', function (e) {
      if (e.target.id === 'apiKeyInput') {
        state.settings.apiKey = e.target.value.trim();
        saveLS(LS.settings, state.settings);
        toast('密钥已保存到本机');
      }
    });
    $('#sheetBody').addEventListener('click', function (e) {
      if (e.target.id === 'autoToggle') {
        state.settings.autoUpdate = !state.settings.autoUpdate;
        e.target.classList.toggle('on', state.settings.autoUpdate);
        saveLS(LS.settings, state.settings);
      }
      if (e.target.id === 'clearCache') {
        localStorage.removeItem(LS.cache);
        state.cache = null; state.results = []; state.total = 0; state.newIds = null;
        $('#list').innerHTML = '';
        updateStat(false);
        closeSheet();
        toast('缓存已清除');
      }
    });
  }

  /* ---------- 启动 ---------- */
  function restoreCache() {
    var c = state.cache;
    if (!c || !c.query) {
      // 首次打开：展示内置的真实数据快照（明确标注，联网检索后即被替换）
      var snap = window.SCI_SNAPSHOT;
      if (!snap) return;
      state.results = snap.results || [];
      state.total = snap.total || state.results.length;
      state.page = 1;
      state.isSnapshot = true;
      renderList($('#list'), state.results);
      updateStat(true);
      return;
    }
    $('#q').value = c.query.q || '';
    $('#fromDate').value = c.query.from || '2026-01-01';
    $('#sortSel').value = c.query.sort || 'date';
    setMode(c.query.mode || 'relevance');
    if (c.query.sources && c.query.sources.length) state.selected = new Set(c.query.sources);
    refreshChips();
    state.results = c.results || [];
    state.total = c.total || 0;
    state.page = c.page || 1;
    renderList($('#list'), state.results);
    updateStat(true);
  }

  function init() {
    state.settings = Object.assign({ apiKey: '', autoUpdate: false }, loadLS(LS.settings, {}));
    state.saved = loadLS(LS.saved, []);
    state.cache = loadLS(LS.cache, null);
    renderGroups();
    bindEvents();
    restoreCache();
    updateSavedBadge();
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    }
    if (state.settings.autoUpdate && state.cache) doUpdate();
  }

  init();

  // 便于调试与自动化验证
  window.__sciradar = { state: state, buildUrl: buildUrl, parseWork: parseWork, currentQuery: currentQuery };
})();
