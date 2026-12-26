// 主题管家 · SillyTavern 前端扩展
// 只管酒馆「用户设置 → UI 主题」：收藏、分类、筛选、搜索、多选批量删除/收藏/移到分类、点一下套用。
const MODULE = 'themeManager';
const VERSION = '1.7.0';
const NAME = '主题管家';

/* ---------------- 基础 ---------------- */
const ctx = () => SillyTavern.getContext();
function S() {
    const all = ctx().extensionSettings;
    if (!all[MODULE] || typeof all[MODULE] !== 'object') all[MODULE] = {};
    const s = all[MODULE];
    if (!Array.isArray(s.cats)) s.cats = [];          // [{ id, name }]
    if (!s.items || typeof s.items !== 'object') s.items = {}; // { 主题名: { fav: bool, cats: [id] } }
    return s;
}
const save = () => { try { ctx().saveSettingsDebounced(); } catch (e) { /* ignore */ } };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
function toast(msg, kind = 'info') {
    try { if (window.toastr) { window.toastr[kind](msg, '', { timeOut: 2400, preventDuplicates: true }); return; } } catch (e) { /* ignore */ }
    console.log('[主题管家]', msg);
}
const uid = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const ICON = {
    palette: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.7 1.7-1.7H16a5 5 0 0 0 5-5c0-4-4-7.2-9-7.2z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10.5" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg>',
    starOn: '<svg class="tm-filled" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4-4"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    sort: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M8 20V4M4 8l4-4 4 4M16 4v16M12 16l4 4 4-4"/></svg>',
    checkSq: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><path d="M8.3 12.2l2.6 2.6 4.8-5.3"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4M7.5 8.5L12 4l4.5 4.5"/><path d="M4.5 14.5v3a2.5 2.5 0 0 0 2.5 2.5h10a2.5 2.5 0 0 0 2.5-2.5v-3"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 7h15M10 11v6M14 11v6M6.5 7l1 12.5h9l1-12.5M9.5 7V4.5h5V7"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};

/* ---------------- 酒馆主题（以酒馆自己的 #themes 下拉框为准） ---------------- */
const themeSelect = () => document.getElementById('themes');
function themeNames() {
    if (memo) return memo.names || (memo.names = readNames());
    return readNames();
}
function readNames() {
    const sel = themeSelect();
    if (!sel) return [];
    return [...new Set(Array.from(sel.options).map(o => o.value).filter(Boolean))];
}
// 下拉框里同名主题只留一个（同名其实是同一个文件，多出来的只是重复的选项）
function dedupeOptions() {
    const sel = themeSelect(); if (!sel) return 0;
    const seen = new Set(); let n = 0;
    for (const o of Array.from(sel.options)) {
        if (!o.value) continue;
        if (seen.has(o.value)) { if (!o.selected) { o.remove(); n++; } } else seen.add(o.value);
    }
    return n;
}
function currentTheme() {
    try { const t = ctx().powerUserSettings?.theme; if (t) return t; } catch (e) { /* ignore */ }
    return themeSelect()?.value || '';
}
function findOption(name) { const sel = themeSelect(); return sel ? Array.from(sel.options).find(o => o.value === name) : null; }

// 套用主题：走酒馆自己的 #themes change 处理（power_user.theme = 名字; applyTheme; saveSettingsDebounced）
function applyTheme(name) {
    const sel = themeSelect();
    if (!sel || !findOption(name)) { toast('找不到这个主题：' + name, 'warning'); return; }
    if (window.jQuery) window.jQuery(sel).val(name).trigger('change');
    else { sel.value = name; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    toast('已套用：' + name, 'success');
    renderAll();
}

// 删除主题文件：POST /api/themes/delete { name }，成功后从酒馆下拉框移除
async function deleteThemeFile(name) {
    const res = await fetch('/api/themes/delete', {
        method: 'POST',
        headers: ctx().getRequestHeaders(),
        body: JSON.stringify({ name }),
    });
    // 404 = 文件本来就不在了，也当作已删除
    if (res.ok || res.status === 404) {
        findOption(name)?.remove();
        forget(name);
        return true;
    }
    return false;
}
function forget(name) {
    const s = S();
    if (s.items[name]) { delete s.items[name]; save(); }
    if (Array.isArray(s.known) && s.known.includes(name)) { s.known = s.known.filter(x => x !== name); save(); }
    ui.sel.delete(name);
}

/* ---------------- 收藏 / 分类数据 ---------------- */
function item(name, create = false) {
    const s = S();
    let it = s.items[name];
    if (!it && create) it = s.items[name] = { fav: false, cats: [] };
    return it || { fav: false, cats: [] };
}
function prune(name) { const s = S(); const it = s.items[name]; if (it && !it.fav && !it.cats.length) delete s.items[name]; }
const isFav = n => !!S().items[n]?.fav;
// 每个主题最多属于一个分类（1.4.1 起）：catOf 返回分类 id 或 null
let memo = null; // 一次渲染内的缓存：主题名列表、有效分类 id
function validCats() { if (memo) return memo.valid || (memo.valid = new Set(S().cats.map(c => c.id))); return new Set(S().cats.map(c => c.id)); }
function catOf(n) { const id = S().items[n]?.cats?.[0]; return id && validCats().has(id) ? id : null; }
// 旧数据迁移：同时在多个分类里的主题只保留第一个（有效的）分类
const IMPORT_CAT = '新导入';
const STAMP_CAT = /^新导入 \d{2}-\d{2} \d{2}:\d{2}( \(\d+\))?$/;
// 以前每次导入一个「新导入 月-日 时:分」分类：全部并进同一个「新导入」
function mergeImportCats() {
    const s = S();
    const olds = s.cats.filter(c => STAMP_CAT.test(c.name));
    if (!olds.length) return false;
    let target = s.cats.find(c => c.name === IMPORT_CAT);
    if (!target) { target = { id: uid(), name: IMPORT_CAT }; s.cats.splice(s.cats.indexOf(olds[0]), 0, target); }
    const ids = new Set(olds.map(c => c.id));
    for (const k of Object.keys(s.items)) {
        const it = s.items[k];
        if (Array.isArray(it.cats) && it.cats.some(id => ids.has(id))) it.cats = [target.id];
    }
    s.cats = s.cats.filter(c => !ids.has(c.id));
    if (ids.has(s.tab)) s.tab = target.id;
    return true;
}
function migrate() {
    const merged = mergeImportCats();
    const s = S(); const valid = new Set(s.cats.map(c => c.id)); let changed = false;
    for (const k of Object.keys(s.items)) {
        const it = s.items[k]; const before = JSON.stringify(it.cats || []);
        const first = (Array.isArray(it.cats) ? it.cats : []).find(id => valid.has(id));
        it.cats = first ? [first] : [];
        if (JSON.stringify(it.cats) !== before) changed = true;
        prune(k);
    }
    if (changed || merged) save();
}
function setFav(names, on) { for (const n of names) { item(n, true).fav = on; prune(n); } save(); }
// 移到分类 = 真正移动：替换原分类；catId 为 null 时移回「未分类」
function moveTo(names, catId) {
    for (const n of names) { const it = item(n, true); it.cats = catId ? [catId] : []; it.fav = false; prune(n); }
    save();
}

/* ---------------- 界面状态 ---------------- */
const ui = {
    tab: null,         // none（未分类，默认）| fav | 分类 id | all；记住上次选的
    q: '',
    selectMode: false,
    sel: new Set(),
    view: 'list',      // list | cats | move
    listScroll: 0,     // 从分类/移动页面回来时恢复列表滚动位置
};
const mounts = new Set();

function curTab() {
    const s = S();
    if (ui.tab == null) ui.tab = s.tab || 'none';
    if (!['all', 'fav', 'none'].includes(ui.tab) && !s.cats.some(c => c.id === ui.tab)) ui.tab = 'none';
    return ui.tab;
}
const sortMode = () => (S().sort === 'name' ? 'name' : 'fav');
const collator = (() => { try { return new Intl.Collator(['zh-Hans-CN', 'en'], { numeric: true, sensitivity: 'base' }); } catch (e) { return null; } })();
const byName = (a, b) => (collator ? collator.compare(a, b) : a.localeCompare(b));
function visibleNames() {
    const s = S();
    let list = themeNames();
    const tab = curTab();
    // 1.7.0：收藏和其他分类分开——收藏了的只在「收藏」（和「全部」）里，不再留在「新导入」/「未分类」/原分类里
    if (tab === 'fav') list = list.filter(isFav);
    else if (tab === 'none') list = list.filter(n => !isFav(n) && !catOf(n));
    else if (tab !== 'all') list = list.filter(n => !isFav(n) && catOf(n) === tab);
    const q = ui.q.trim().toLowerCase();
    if (q) list = list.filter(n => n.toLowerCase().includes(q));
    // 排序：收藏优先（默认，其余保持酒馆原顺序）/ 名称 A–Z
    if (sortMode() === 'name') return list.slice().sort(byName);
    return list.map((n, i) => ({ n, i })).sort((a, b) => (isFav(b.n) - isFav(a.n)) || (a.i - b.i)).map(x => x.n);
}

/* ---------------- 渲染 ---------------- */
function catCounts(all) {
    const c = { none: 0 };
    for (const n of all) { if (isFav(n)) continue; const id = catOf(n); if (id) c[id] = (c[id] || 0) + 1; else c.none++; }
    return c;
}
function tabsHtml() {
    const s = S();
    const all = themeNames();
    const cnt = catCounts(all);
    const tab = curTab();
    // 顺序：未分类（默认）· 收藏 · 各分类 · 全部（最后）
    const tabs = [
        ['none', '未分类', cnt.none],
        ['fav', '收藏', all.filter(isFav).length],
        ...s.cats.map(c => [c.id, c.name, cnt[c.id] || 0]),
        ['all', '全部', all.length],
    ];
    return tabs.map(([id, label, n]) => `<button type="button" class="tm-chip ${tab === id ? 'on' : ''}" data-act="tab" data-id="${esc(id)}">${id === 'fav' ? `<span class="tm-chip-star">${ICON.starOn}</span>` : ''}<span>${esc(label)}</span><span class="tm-cnt">${n}</span></button>`).join('');
}

function rowHtml(n, cur) {
    const s = S();
    const on = ui.sel.has(n);
    const cid = catOf(n);
    const cname = cid ? s.cats.find(c => c.id === cid)?.name : '';
    const meta = (n === cur ? '<span class="tm-cur">当前</span>' : '') + (cname ? `<span>${esc(cname)}</span>` : '');
    return `<div class="tm-row ${n === cur ? 'cur' : ''} ${ui.selectMode && on ? 'picked' : ''}" data-act="row" data-name="${esc(n)}" title="${esc(n)}">
      ${ui.selectMode ? '<span class="tm-ck"></span>' : ''}
      <span class="tm-txt">
        <span class="tm-nm">${esc(n)}</span>
        ${meta ? `<span class="tm-meta">${meta}</span>` : ''}
      </span>
      <button type="button" class="tm-fav ${isFav(n) ? 'on' : ''}" data-act="fav" data-name="${esc(n)}" title="收藏" aria-label="收藏">${isFav(n) ? ICON.starOn : ICON.star}</button>
    </div>`;
}

function listView() {
    const names = visibleNames();
    const cur = currentTheme();
    const total = themeNames().length;
    if (!total) return '<div class="tm-empty">主题列表还没加载出来，稍等一下</div>';
    const empty = ui.q ? '没有名字对得上的主题' : curTab() === 'none' ? '所有主题都已经分好类了' : curTab() === 'fav' ? '还没有收藏，点主题右边的星星收藏' : '这里还没有主题';
    const rows = names.map(n => rowHtml(n, cur)).join('') || `<div class="tm-empty">${empty}</div>`;
    return `<div class="tm-list">${rows}</div>`;
}

function barHtml() {
    const names = visibleNames();
    let bar = '';
    if (ui.selectMode && ui.view === 'list') {
        const picked = [...ui.sel];
        const allFav = picked.length && picked.every(isFav);
        const allOn = names.length && names.every(n => ui.sel.has(n));
        bar = `<div class="tm-dock">
          <div class="tm-dock-h"><span>已选 <span class="tm-strong">${picked.length}</span> 个</span>
            <button type="button" class="tm-txtbtn" data-act="all">${allOn ? '全不选' : '全选'}</button></div>
          <div class="tm-dock-b">
            <button type="button" class="tm-pill" data-act="bfav" ${picked.length ? '' : 'disabled'}>${allFav ? ICON.star : ICON.starOn}<span>${allFav ? '取消收藏' : '收藏'}</span></button>
            <button type="button" class="tm-pill" data-act="bmove" ${picked.length ? '' : 'disabled'}><span>移到分类</span></button>
            <button type="button" class="tm-pill danger" data-act="bdel" ${picked.length ? '' : 'disabled'}><span>删除</span></button>
          </div></div>`;
    }
    return bar;
}

function catsView() {
    const s = S();
    const all = themeNames();
    const cnt = catCounts(all);
    return `<div class="tm-pane">
      <div class="tm-pane-h"><span class="tm-txt"><span class="tm-nm">管理分类</span><span class="tm-ds">${s.cats.length} 个分类 · 每个主题只属于一个分类</span></span><button type="button" class="tm-pill dark" data-act="back">完成</button></div>
      <div class="tm-add"><input type="text" class="tm-field" data-role="newcat" placeholder="新分类名，比如 现代、古风" maxlength="30"><button type="button" class="tm-pill dark" data-act="addcat">添加</button></div>
      <div class="tm-cats">${s.cats.map((c, i) => `<div class="tm-cat">
          <span class="tm-txt"><span class="tm-nm">${esc(c.name)}</span><span class="tm-meta"><span>${cnt[c.id] || 0} 个主题</span></span></span>
          <button type="button" class="tm-mini ico" data-act="up" data-id="${c.id}" ${i ? '' : 'disabled'} aria-label="上移" title="上移">${ICON.up}</button>
          <button type="button" class="tm-mini" data-act="rename" data-id="${c.id}">改名</button>
          <button type="button" class="tm-mini danger" data-act="delcat" data-id="${c.id}">删除</button>
        </div>`).join('') || '<div class="tm-empty">还没有分类，在上面输入名字添加</div>'}</div>
      <div class="tm-tip">删除分类不会删除主题，里面的主题会回到「未分类」。</div>
    </div>`;
}

function moveView() {
    const s = S();
    const all = themeNames();
    const cnt = catCounts(all);
    return `<div class="tm-pane">
      <div class="tm-pane-h"><span class="tm-txt"><span class="tm-nm">移到分类</span><span class="tm-ds">已选 ${ui.sel.size} 个主题 · 会从原来的分类移出</span></span><button type="button" class="tm-pill" data-act="back">取消</button></div>
      <div class="tm-cats">${s.cats.map(c => `<button type="button" class="tm-pickcat" data-act="moveto" data-id="${c.id}"><span class="tm-txt"><span class="tm-nm">${esc(c.name)}</span><span class="tm-meta"><span>${cnt[c.id] || 0} 个主题</span></span></span></button>`).join('')}
        <button type="button" class="tm-pickcat ghost" data-act="moveto" data-id=""><span class="tm-txt"><span class="tm-nm">移出分类</span><span class="tm-meta"><span>回到「未分类」</span></span></span></button></div>
      <div class="tm-add"><input type="text" class="tm-field" data-role="newcat" placeholder="或新建分类并移入" maxlength="30"><button type="button" class="tm-pill dark" data-act="addmove">新建并移入</button></div>
    </div>`;
}

function render(root) {
    const s = S();
    const total = themeNames().length;
    root.querySelector('.tm-hz-row').innerHTML = `
      <span class="tm-logo" aria-hidden="true">${ICON.palette}</span>
      <span class="tm-txt"><span class="tm-nm">${NAME}</span><span class="tm-ds">${total} 个主题 · ${s.cats.length} 个分类</span></span>
      <button type="button" class="tm-round ${ui.view === 'cats' ? 'on' : ''}" data-act="cats" title="管理分类" aria-label="管理分类">${ICON.gear}</button>
      <button type="button" class="tm-round" data-act="close" title="关闭" aria-label="关闭">${ICON.close}</button>`;
    const listMode = ui.view === 'list';
    root.querySelector('.tm-tools').style.display = listMode ? '' : 'none';
    const byNameOn = sortMode() === 'name';
    root.querySelector('.tm-sbtns').innerHTML = `
      <button type="button" class="tm-sq ${byNameOn ? 'az' : ''}" data-act="sort" title="${byNameOn ? '当前：名称 A–Z（点一下改为收藏优先）' : '当前：收藏优先（点一下改为名称 A–Z）'}" aria-label="排序">${ICON.sort}${byNameOn ? '<span class="tm-az">A</span>' : ''}</button>
      <button type="button" class="tm-sq" data-act="import" title="批量导入主题" aria-label="批量导入主题">${ICON.upload}</button>
      <button type="button" class="tm-sq ${ui.selectMode ? 'on' : ''}" data-act="select" title="${ui.selectMode ? '退出多选' : '多选'}" aria-label="多选" aria-pressed="${ui.selectMode}">${ICON.checkSq}</button>`;
    root.querySelector('.tm-chips').innerHTML = tabsHtml();
    const inp = root.querySelector('.tm-find input');
    if (inp.value !== ui.q && document.activeElement !== inp) inp.value = ui.q;
    root.querySelector('.tm-find .tm-clear').style.visibility = ui.q ? 'visible' : 'hidden';
    const body = root.querySelector('.tm-scroll');
    const view = ui.view === 'cats' ? 'cats' : ui.view === 'move' ? 'move' : 'list';
    const prev = body.dataset.view;
    if (prev === 'list' && view !== 'list') ui.listScroll = body.scrollTop;
    body.querySelector('.tm-inner').innerHTML = view === 'cats' ? catsView() : view === 'move' ? moveView() : listView();
    if (prev !== view) { body.dataset.view = view; body.scrollTop = view === 'list' && prev ? (ui.listScroll || 0) : 0; }
    const foot = root.querySelector('.tm-lower');
    const bar = barHtml();
    foot.querySelector('.tm-inner').innerHTML = bar;
    foot.hidden = !bar;
    root.classList.toggle('has-foot', !!bar);
}
function renderAll() {
    memo = {};
    try { for (const r of mounts) { if (r.isConnected) render(r); else mounts.delete(r); } }
    finally { memo = null; }
}
// 搜索输入：同一帧内只渲染一次
let rafId = 0;
function renderSoon() { if (rafId) return; rafId = requestAnimationFrame(() => { rafId = 0; renderAll(); }); }

// 底部大弹层：顶部留一条缝看得到聊天，暗色遮罩；小横条 → 标题行（图标 · 标题 · 分类/关闭）→ 搜索+排序+多选 → 分类标签 → 卡片列表（内部滚动）→ 多选操作条
function makeRoot() {
    const root = el(`<div id="tm_root" class="tm-root tm-page" role="dialog" aria-modal="true" aria-label="${NAME}">
      <div class="tm-sheet">
        <div class="tm-grab" aria-hidden="true"><span></span></div>
        <div class="tm-hz"><div class="tm-hz-row tm-inner"></div></div>
        <div class="tm-tools"><div class="tm-inner">
          <div class="tm-srow">
            <div class="tm-find">${ICON.search}<input type="search" placeholder="搜索主题名" autocomplete="off" enterkeyhint="search" aria-label="搜索主题名"><button type="button" class="tm-clear" data-act="clearq" aria-label="清空">${ICON.x}</button></div>
            <span class="tm-sbtns"></span>
          </div>
          <div class="tm-chips"></div>
        </div></div>
        <div class="tm-scroll"><div class="tm-inner"></div></div>
        <div class="tm-lower" hidden><div class="tm-inner"></div></div>
      </div>
    </div>`);
    const q = root.querySelector('.tm-find input');
    q.addEventListener('input', e => { ui.q = e.target.value; root.querySelector('.tm-scroll').scrollTop = 0; renderSoon(); });
    // 点搜索框空白处也能聚焦（原来是 label，现在是 div）
    root.querySelector('.tm-find').addEventListener('click', e => { if (!e.target.closest('button')) q.focus(); });
    root.addEventListener('click', e => { if (e.target === root) { closeManager(); return; } onClick(e, root); });
    root.addEventListener('keydown', e => {
        if (e.key === 'Enter' && e.target.matches('[data-role="newcat"]')) {
            e.preventDefault();
            root.querySelector(ui.view === 'move' ? '[data-act="addmove"]' : '[data-act="addcat"]')?.click();
        }
        if (e.key === 'Enter' && e.target.matches('.tm-find input')) e.target.blur();
    });
    bindDrag(root);
    mounts.add(root);
    render(root);
    return root;
}

// 按住顶部小横条 / 标题行往下拖：超过一段距离就关闭，否则弹回
function bindDrag(root) {
    const sheet = root.querySelector('.tm-sheet');
    let y0 = null, dy = 0, pid = null;
    const zone = e => e.target.closest('.tm-grab') || (e.target.closest('.tm-hz') && !e.target.closest('button'));
    sheet.addEventListener('pointerdown', e => {
        if (!zone(e) || (e.pointerType === 'mouse' && e.button !== 0)) return;
        y0 = e.clientY; dy = 0; pid = e.pointerId;
        sheet.classList.add('tm-dragging');
    });
    sheet.addEventListener('pointermove', e => {
        if (y0 === null || e.pointerId !== pid) return;
        dy = Math.max(0, e.clientY - y0);
        sheet.style.transform = dy ? `translateY(${dy}px)` : '';
    });
    const end = () => {
        if (y0 === null) return;
        y0 = null; sheet.classList.remove('tm-dragging');
        if (dy > 110) closeManager();
        else sheet.style.transform = '';
        dy = 0;
    };
    sheet.addEventListener('pointerup', end);
    sheet.addEventListener('pointercancel', end);
}

/* ---------------- 交互 ---------------- */
async function confirmPopup(html) {
    const c = ctx();
    if (c.callGenericPopup && c.POPUP_TYPE) return !!(await c.callGenericPopup(html, c.POPUP_TYPE.CONFIRM, '', { okButton: '确定', cancelButton: '取消' }));
    return window.confirm(el(`<div>${html}</div>`).textContent);
}
async function inputPopup(title, value) {
    const c = ctx();
    if (c.callGenericPopup && c.POPUP_TYPE) {
        const r = await c.callGenericPopup(`<b>${esc(title)}</b>`, c.POPUP_TYPE.INPUT, value, { okButton: '确定', cancelButton: '取消' });
        return typeof r === 'string' ? r : null;
    }
    return window.prompt(title, value);
}
function addCat(name) {
    const s = S();
    name = String(name || '').trim();
    if (!name) { toast('先输入分类名', 'warning'); return null; }
    const ex = s.cats.find(c => c.name === name);
    if (ex) return ex;
    const c = { id: uid(), name };
    s.cats.push(c); save();
    return c;
}

async function onClick(e, root) {
    const t = e.target.closest('[data-act]');
    if (!t || !root.contains(t)) return;
    const act = t.dataset.act;
    const name = t.dataset.name;
    const s = S();
    switch (act) {
        case 'close': closeManager(); return;
        case 'tab': ui.tab = t.dataset.id; s.tab = ui.tab; save(); root.querySelector('.tm-scroll').scrollTop = 0; ui.listScroll = 0; break;
        case 'clearq': e.preventDefault(); ui.q = ''; root.querySelector('.tm-find input').value = ''; break;
        case 'sort': {
            s.sort = sortMode() === 'name' ? 'fav' : 'name'; save();
            toast(s.sort === 'name' ? '按名称 A–Z 排序' : '收藏优先排序');
            root.querySelector('.tm-scroll').scrollTop = 0; ui.listScroll = 0;
            break;
        }
        case 'select': ui.selectMode = !ui.selectMode; ui.sel.clear(); ui.view = 'list'; break;
        case 'cats': ui.view = ui.view === 'cats' ? 'list' : 'cats'; break;
        case 'back': ui.view = 'list'; break;
        case 'row':
            if (ui.selectMode) { ui.sel.has(name) ? ui.sel.delete(name) : ui.sel.add(name); }
            else if (name !== currentTheme()) { applyTheme(name); return; }
            else return;
            break;
        case 'fav': { e.stopPropagation(); const on = !isFav(name); setFav([name], on); if (curTab() !== 'all' && curTab() !== 'fav') toast(on ? '已移到「收藏」' : '已取消收藏', 'success'); else if (curTab() === 'fav' && !on) { const id = catOf(name); toast('已取消收藏，回到「' + (id ? S().cats.find(c => c.id === id)?.name : '未分类') + '」', 'success'); } break; }
        case 'all': {
            const names = visibleNames();
            if (names.length && names.every(n => ui.sel.has(n))) names.forEach(n => ui.sel.delete(n));
            else names.forEach(n => ui.sel.add(n));
            break;
        }
        case 'bfav': { const p = [...ui.sel]; const on = !p.every(isFav); setFav(p, on); toast(`${on ? '已收藏' : '已取消收藏'} ${p.length} 个`, 'success'); break; }
        case 'bmove': ui.view = 'move'; break;
        case 'moveto': case 'addmove': {
            let id = t.dataset.id || null;
            let label = '未分类';
            if (act === 'addmove') {
                const c = addCat(root.querySelector('[data-role="newcat"]')?.value);
                if (!c) return;
                id = c.id;
            }
            if (id) label = s.cats.find(c => c.id === id)?.name || label;
            const p = [...ui.sel];
            moveTo(p, id);
            toast(`${p.length} 个主题 → ${label}`, 'success');
            ui.view = 'list'; ui.selectMode = false; ui.sel.clear();
            break;
        }
        case 'bdel': await batchDelete(); break;
        case 'import': pickImport(); return;
        case 'addcat': {
            const inp = root.querySelector('[data-role="newcat"]');
            if (s.cats.some(c => c.name === inp.value.trim())) { toast('已经有这个分类了', 'warning'); return; }
            if (!addCat(inp.value)) return;
            break;
        }
        case 'rename': {
            const c = s.cats.find(x => x.id === t.dataset.id); if (!c) return;
            const v = await inputPopup('分类改名', c.name);
            if (v === null) return;
            const nv = v.trim();
            if (!nv) { toast('名字不能为空', 'warning'); return; }
            if (s.cats.some(x => x.name === nv && x.id !== c.id)) { toast('已经有这个分类了', 'warning'); return; }
            c.name = nv; save();
            break;
        }
        case 'delcat': {
            const c = s.cats.find(x => x.id === t.dataset.id); if (!c) return;
            const n = themeNames().filter(x => catOf(x) === c.id).length;
            if (!(await confirmPopup(`<b>删除分类「${esc(c.name)}」？</b><br><small>里面的 ${n} 个主题不会被删除，只是回到「未分类」。</small>`))) return;
            s.cats = s.cats.filter(x => x.id !== c.id);
            for (const k of Object.keys(s.items)) { s.items[k].cats = (s.items[k].cats || []).filter(id => id !== c.id); prune(k); }
            if (ui.tab === c.id) ui.tab = 'none';
            if (s.tab === c.id) s.tab = 'none';
            save();
            break;
        }
        case 'up': {
            const i = s.cats.findIndex(x => x.id === t.dataset.id);
            if (i > 0) { [s.cats[i - 1], s.cats[i]] = [s.cats[i], s.cats[i - 1]]; save(); }
            break;
        }
        default: return;
    }
    renderAll();
}

/* ---------------- 批量导入 ---------------- */
// 一次选多个 .json（一个文件里也可以是主题数组），逐个交给酒馆自己的「导入主题」处理，和手动导入完全一样
let importing = false;
function pickImport() {
    if (importing) { toast('正在导入，请稍等', 'warning'); return; }
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.json,application/json'; inp.multiple = true; inp.style.display = 'none';
    inp.addEventListener('change', () => { const fs = [...(inp.files || [])]; inp.remove(); if (fs.length) batchImport(fs); });
    document.body.appendChild(inp); inp.click();
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
function uniqueName(base, taken) {
    let n = String(base).trim() || '未命名主题';
    if (!taken.has(n)) return n;
    for (let i = 2; ; i++) { const c = `${n} (${i})`; if (!taken.has(c)) return c; }
}
async function importOne(theme) {
    const input = document.getElementById('ui_preset_import_file');
    if (!input) throw new Error('找不到酒馆的导入入口');
    const file = new File([JSON.stringify(theme)], theme.name + '.json', { type: 'application/json' });
    const dt = new DataTransfer(); dt.items.add(file);
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: false }));
    // 等酒馆把它加进主题下拉框（含 @import 确认弹窗时等用户点完）
    for (let t = 0; t < 600; t++) {
        await sleep(100);
        if (findOption(theme.name)) { await sleep(300); dedupeOptions(); return true; }
        if (t > 40 && !popupOpen()) break;
    }
    return !!findOption(theme.name);
}
async function batchImport(files) {
    importing = true;
    const taken = new Set(readNames());
    const themes = []; const bad = [];
    for (const f of files) {
        try {
            const j = JSON.parse(await f.text());
            const arr = Array.isArray(j) ? j : [j];
            let any = false;
            for (const t of arr) {
                if (!t || typeof t !== 'object') continue;
                const name = uniqueName(t.name || f.name.replace(/\.json$/i, ''), taken);
                taken.add(name); themes.push({ ...t, name }); any = true;
            }
            if (!any) bad.push(f.name);
        } catch (e) { bad.push(f.name); }
    }
    let done = 0; const failed = [];
    toast(`开始导入 ${themes.length} 个主题…`);
    // 导入期间先静音酒馆每个主题一条的「Theme imported」提示
    const ts = window.toastr; const origOk = ts?.success;
    if (ts && origOk) ts.success = function (msg, title, ...r) { if (title === 'Theme imported') return; return origOk.call(this, msg, title, ...r); };
    try {
        for (const t of themes) {
            try { (await importOne(t)) ? done++ : failed.push(t.name); } catch (e) { console.error('[主题管家] 导入失败', t.name, e); failed.push(t.name); }
        }
    } finally { importing = false; if (ts && origOk) ts.success = origOk; dedupeOptions(); const s0 = S(); if (Array.isArray(s0.known)) { const k = new Set(s0.known); s0.known = s0.known.concat(readNames().filter(n => !k.has(n))); } }
    // 新导入的主题都放进同一个「新导入」分类
    let catName = '';
    const ok = themes.map(t => t.name).filter(n => !failed.includes(n));
    if (ok.length) {
        const c = addCat(IMPORT_CAT);
        if (c) { catName = c.name; moveTo(ok, c.id); ui.tab = c.id; S().tab = c.id; }
    }
    save();
    const all = [...bad, ...failed];
    if (all.length) toast(`导入了 ${done} 个，${all.length} 个失败：${all.slice(0, 5).join('、')}${all.length > 5 ? '…' : ''}`, done ? 'warning' : 'error');
    else toast(`已导入 ${done} 个主题，已放进分类「${catName}」`, 'success');
    renderAll();
}

let deleting = false;
async function batchDelete() {
    if (deleting) return;
    const cur = currentTheme();
    const picked = [...ui.sel].filter(n => findOption(n));
    const skip = picked.includes(cur);
    const list = picked.filter(n => n !== cur);
    if (!list.length) {
        toast(skip ? `「${cur}」是正在用的主题，不能删除。先套用别的主题再删。` : '没有选中主题', 'warning');
        return;
    }
    const preview = list.slice(0, 8).map(n => `<li>${esc(n)}</li>`).join('') + (list.length > 8 ? `<li>…还有 ${list.length - 8} 个</li>` : '');
    const ok = await confirmPopup(`<div class="tm-confirm"><b>删除 ${list.length} 个主题？</b>
      <ul>${preview}</ul>
      ${skip ? `<small>「${esc(cur)}」是正在用的主题，已跳过不删。</small><br>` : ''}
      <small>会直接删除主题文件，无法恢复。</small></div>`);
    if (!ok) return;
    deleting = true;
    let done = 0; const failed = [];
    try {
        for (const n of list) {
            try { (await deleteThemeFile(n)) ? done++ : failed.push(n); } catch (e) { console.error('[主题管家] 删除失败', n, e); failed.push(n); }
        }
    } finally { deleting = false; }
    for (const n of list) if (!failed.includes(n)) ui.sel.delete(n);
    if (!ui.sel.size) ui.selectMode = !!failed.length;
    save();
    if (failed.length) toast(`删除了 ${done} 个，${failed.length} 个失败：${failed.join('、')}`, 'error');
    else toast(`已删除 ${done} 个主题${skip ? '（正在用的已跳过）' : ''}`, 'success');
    renderAll();
}

/* ---------------- 全屏打开 / 关闭 ---------------- */
let page = null;
let pushedState = false;
const popupOpen = () => !!document.querySelector('dialog[open]');

function openManager() {
    if (page && page.isConnected) return;
    dedupeOptions();
    ui.view = 'list'; ui.selectMode = false; ui.sel.clear();
    page = makeRoot();
    document.body.appendChild(page);
    document.documentElement.classList.add('tm-lock');
    void page.offsetHeight; // 先落地初始位置，再加 .in 才会有上滑动画
    requestAnimationFrame(() => page?.classList.add('in'));
    // 记住的分类标签可能在标签行右边看不到的位置：横向滚到它
    const chips = page.querySelector('.tm-chips'), on = chips?.querySelector('.tm-chip.on');
    if (on && on.offsetLeft + on.offsetWidth > chips.clientWidth) chips.scrollLeft = on.offsetLeft - 14;
    // 手机返回手势 / 安卓返回键 → 关闭管家，而不是离开酒馆
    try { history.pushState({ ...(history.state || {}), tmPage: true }, ''); pushedState = true; } catch (e) { pushedState = false; }
    page.querySelector('[data-act="close"]')?.focus({ preventScroll: true });
}
function closeManager(fromPop = false) {
    if (!page) return;
    const p = page; page = null;
    mounts.delete(p);
    // 下滑收起后再移除
    p.classList.remove('in'); p.classList.add('out');
    const sh = p.querySelector('.tm-sheet'); if (sh) { sh.classList.remove('tm-dragging'); sh.style.transform = ''; }
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    setTimeout(() => p.remove(), reduce ? 0 : 220);
    document.documentElement.classList.remove('tm-lock');
    ui.selectMode = false; ui.sel.clear(); ui.view = 'list';
    if (pushedState) {
        pushedState = false;
        if (!fromPop && history.state?.tmPage) { try { history.back(); } catch (e) { /* ignore */ } }
    }
}
window.addEventListener('popstate', () => { if (page && pushedState) { pushedState = false; closeManager(true); } });
// Esc：有确认/输入弹窗时交给弹窗；否则先退出子页面/多选，再关闭管家
document.addEventListener('keydown', e => {
    if (!page || e.key !== 'Escape' || popupOpen()) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (ui.view !== 'list') ui.view = 'list';
    else if (ui.selectMode) { ui.selectMode = false; ui.sel.clear(); }
    else { closeManager(); return; }
    renderAll();
}, true);

/* ---------------- 入口 ---------------- */
function addSettingsPanel() {
    if (document.getElementById('tm-settings')) return;
    const host = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
    if (!host) return;
    const wrap = el(`<div id="tm-settings" class="tm-ext">
  <div class="inline-drawer">
    <div class="inline-drawer-toggle inline-drawer-header"><b>${NAME}</b><div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div></div>
    <div class="inline-drawer-content">
      <div class="tm-launch-tip">收藏、分类、搜索、多选批量管理 UI 主题</div>
      <div id="tm-launch" class="menu_button tm-launch">${ICON.palette}<span>打开主题管家</span></div>
    </div>
  </div></div>`);
    wrap.querySelector('#tm-launch').addEventListener('click', openManager);
    host.appendChild(wrap);
}

// 「UI 主题」下拉框旁边的 🎨 小按钮：全屏打开管家
function addNearSelectButton() {
    if (document.getElementById('tm-open')) return;
    const sel = themeSelect();
    if (!sel || !sel.parentElement) return;
    const b = el(`<div id="tm-open" class="menu_button margin0" title="${NAME}">${ICON.palette}</div>`);
    b.addEventListener('click', openManager);
    sel.parentElement.insertBefore(b, sel.nextSibling);
}

// 魔棒菜单（#extensionsMenu）最底部的「主题管家」：点一下关掉魔棒菜单、打开全屏管家
// 其他扩展之后再往菜单里加东西时，用 MutationObserver 把它挪回最后；打开菜单前也再检查一次
function keepWandLast(menu) {
    const b = document.getElementById('tm_wand_btn');
    if (b && menu && menu.lastElementChild !== b) menu.appendChild(b);
}
function addWandButton() {
    const menu = document.getElementById('extensionsMenu');
    if (!menu) return;
    // 去重：万一有多个（例如重复加载），只留一个
    const all = document.querySelectorAll('#tm_wand_btn');
    for (let i = 1; i < all.length; i++) all[i].remove();
    if (!all.length) {
        const b = el(`<div id="tm_wand_btn" class="list-group-item flex-container flexGap5 interactable" tabindex="0" title="${NAME}"><div class="fa-solid fa-palette extensionsMenuExtensionButton"></div><span>${NAME}</span></div>`);
        // 不阻止冒泡：酒馆自己的 html 点击监听会顺带把魔棒菜单收起
        b.addEventListener('click', () => {
            const m = document.getElementById('extensionsMenu');
            if (window.jQuery && m) window.jQuery(m).fadeOut(ctx()?.animation_duration ?? 125);
            setTimeout(openManager, 0);
        });
        b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); b.click(); } });
        menu.appendChild(b);
    }
    keepWandLast(menu);
    if (!menu.__tmObserved) {
        menu.__tmObserved = true;
        // 只看直接子节点；挪到最后之后 lastElementChild 就是自己，不会再触发挪动 → 不会死循环
        new MutationObserver(() => keepWandLast(menu)).observe(menu, { childList: true });
        const wand = document.getElementById('extensionsMenuButton');
        if (wand && !wand.__tmHooked) {
            wand.__tmHooked = true;
            wand.addEventListener('click', () => keepWandLast(menu), true);
        }
    }
}

// 酒馆原生的保存/删除也同步过来：
// · 原生删除 → 清掉这个主题的收藏/分类记录
// · 原生「另存为」用了一个被本扩展删掉过的名字时，酒馆内部列表还留着旧项、不会补回下拉选项 → 这里补上
function hookFetch() {
    if (window.__tmFetchHooked) return;
    window.__tmFetchHooked = true;
    const orig = window.fetch;
    window.fetch = async function (input, init) {
        const res = await orig.apply(this, arguments);
        try {
            const url = typeof input === 'string' ? input : input?.url || '';
            if (res.ok && /\/api\/themes\/(save|delete)$/.test(url.split('?')[0]) && init && typeof init.body === 'string') {
                const name = JSON.parse(init.body)?.name;
                if (name && url.includes('/delete')) { forget(name); setTimeout(renderAll, 0); }
                if (name && url.includes('/save') && !importing && Date.now() < nativeImportUntil) {
                    // 导入只会保存一次：这一次算导入，之后同窗口里的「另存为」不再算
                    nativeImportUntil = 0;
                    setTimeout(() => { syncKnown(false); toImportCat([name]); renderAll(); }, 0);
                }
                if (name && url.includes('/save') && themeSelect() && !findOption(name)) {
                    const o = document.createElement('option'); o.value = name; o.innerText = name;
                    themeSelect().appendChild(o);
                    setTimeout(renderAll, 0);
                }
            }
        } catch (e) { /* ignore */ }
        return res;
    };
}

/* 1.7.0：在酒馆原生「用户设置 → UI 主题 → 导入」导入的主题也放进「新导入」
   · 点原生导入按钮选完文件后那一次保存（8 秒内，有确认弹窗时等你点完）：新出现的主题名，以及被保存的主题（同名覆盖），都移进「新导入」
   · 管家没在运行时多出来的主题（比如别的方式导进来的），下次打开酒馆时也放进「新导入」
   · 原生「另存为」新建的主题不算导入，照旧在「未分类」 */
let nativeImportUntil = 0;
function toImportCat(names) {
    names = names.filter(Boolean); if (!names.length) return;
    const c = addCat(IMPORT_CAT); if (!c) return;
    moveTo(names, c.id);
    // 导入完直接停到「新导入」，不然还停在原来的标签上，看着像没导进来
    ui.tab = c.id; S().tab = c.id; save();
}
function syncKnown(first) {
    const s = S(); const names = readNames();
    if (!names.length) return;
    if (!Array.isArray(s.known)) { s.known = names; save(); return; }
    const k = new Set(s.known);
    const fresh = names.filter(n => !k.has(n));
    if (!fresh.length) return;
    s.known = s.known.concat(fresh);
    if (!importing && (first || Date.now() < nativeImportUntil)) {
        if (!first) nativeImportUntil = 0;
        toImportCat(fresh);
        toast(`原生导入的 ${fresh.length} 个主题已放进「${IMPORT_CAT}」`, 'success');
    }
    save();
}
function watchNativeImport() {
    const inp = document.getElementById('ui_preset_import_file');
    if (!inp || inp.__tmWatched) return;
    inp.__tmWatched = true;
    // 酒馆导入失败（比如同名已存在）会弹「Failed to import UI theme」：这时马上关窗口，免得接下来的另存为被当成导入
    try { const ts = window.toastr; if (ts && ts.error && !ts.__tmErr) { const o = ts.error; ts.error = function (m, title, ...r) { if (title === 'Failed to import UI theme') nativeImportUntil = 0; return o.call(this, m, title, ...r); }; ts.__tmErr = true; } } catch (e) { /* ignore */ }
    // 只认选完文件后 8 秒内的那一次保存；酒馆弹 @import 确认框时，框开着就一直等
    inp.addEventListener('change', () => {
        if (importing || !inp.files || !inp.files.length) return;
        nativeImportUntil = Date.now() + 8000;
        let n = 0; const t = setInterval(() => { if (!nativeImportUntil || ++n > 600) return clearInterval(t); if (popupOpen()) nativeImportUntil = Date.now() + 3000; }, 200);
    }, true);
}

function watchSelect() {
    const sel = themeSelect();
    if (!sel || sel.__tmWatched) return;
    sel.__tmWatched = true;
    new MutationObserver(() => { syncKnown(false); if (!dedupeOptions()) renderAll(); }).observe(sel, { childList: true });
    sel.addEventListener('change', () => setTimeout(renderAll, 0));
}

function init() {
    S();
    migrate();
    hookFetch();
    let firstSync = false;
    const tick = () => { addSettingsPanel(); addNearSelectButton(); addWandButton(); watchSelect(); watchNativeImport(); if (!firstSync && readNames().length) { firstSync = true; syncKnown(true); } renderAll(); };
    tick();
    try { const { eventSource, eventTypes: E } = ctx(); if (eventSource && E?.APP_READY) eventSource.on(E.APP_READY, tick); } catch (e) { /* ignore */ }
    let tries = 0;
    const t = setInterval(() => { tick(); if ((document.getElementById('tm-settings') && document.getElementById('tm-open') && document.getElementById('tm_wand_btn') && themeNames().length) || ++tries > 60) clearInterval(t); }, 1000);
    window.ThemeManager = { version: VERSION, open: openManager, close: closeManager, refresh: renderAll };
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
