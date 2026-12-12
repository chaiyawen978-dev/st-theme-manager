// 主题管家 · SillyTavern 前端扩展
// 只管酒馆「用户设置 → UI 主题」：收藏、分类、筛选、搜索、多选批量删除/收藏/移到分类、点一下套用。
const MODULE = 'themeManager';
const VERSION = '1.3.0';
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
    starOn: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4-4"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};

/* ---------------- 酒馆主题（以酒馆自己的 #themes 下拉框为准） ---------------- */
const themeSelect = () => document.getElementById('themes');
function themeNames() {
    const sel = themeSelect();
    if (!sel) return [];
    return Array.from(sel.options).map(o => o.value).filter(Boolean);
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
const catsOf = n => (S().items[n]?.cats || []).filter(id => S().cats.some(c => c.id === id));
function setFav(names, on) { for (const n of names) { item(n, true).fav = on; prune(n); } save(); }
function moveTo(names, catId, keep) {
    for (const n of names) {
        const it = item(n, true);
        if (catId === null) it.cats = [];
        else if (keep) { if (!it.cats.includes(catId)) it.cats.push(catId); }
        else it.cats = [catId];
        prune(n);
    }
    save();
}

/* ---------------- 界面状态 ---------------- */
const ui = {
    tab: 'all',        // all | fav | none | 分类 id
    q: '',
    selectMode: false,
    sel: new Set(),
    view: 'list',      // list | cats | move
    keep: false,       // 移到分类时保留原分类
    listScroll: 0,     // 从分类/移动页面回来时恢复列表滚动位置
};
const mounts = new Set();

function visibleNames() {
    const s = S();
    let list = themeNames();
    if (ui.tab === 'fav') list = list.filter(isFav);
    else if (ui.tab === 'none') list = list.filter(n => !catsOf(n).length);
    else if (ui.tab !== 'all') {
        if (!s.cats.some(c => c.id === ui.tab)) ui.tab = 'all';
        else list = list.filter(n => catsOf(n).includes(ui.tab));
    }
    const q = ui.q.trim().toLowerCase();
    if (q) list = list.filter(n => n.toLowerCase().includes(q));
    // 收藏置顶，其余保持酒馆原顺序
    return list.map((n, i) => ({ n, i })).sort((a, b) => (isFav(b.n) - isFav(a.n)) || (a.i - b.i)).map(x => x.n);
}

/* ---------------- 渲染 ---------------- */
function tabsHtml() {
    const s = S();
    const all = themeNames();
    const tabs = [
        ['all', '全部', all.length],
        ['fav', '收藏', all.filter(isFav).length],
        ...s.cats.map(c => [c.id, c.name, all.filter(n => catsOf(n).includes(c.id)).length]),
        ['none', '未分类', all.filter(n => !catsOf(n).length).length],
    ];
    return tabs.map(([id, label, n]) => `<button type="button" class="tm-tab ${ui.tab === id ? 'on' : ''}" data-act="tab" data-id="${esc(id)}">${id === 'fav' ? `<span class="tm-tab-star">${ICON.starOn}</span>` : ''}${esc(label)}<i>${n}</i></button>`).join('');
}

function rowHtml(n, cur) {
    const s = S();
    const on = ui.sel.has(n);
    const tags = catsOf(n).map(id => s.cats.find(c => c.id === id)?.name).filter(Boolean);
    return `<div class="tm-row ${n === cur ? 'cur' : ''} ${ui.selectMode && on ? 'picked' : ''}" data-act="row" data-name="${esc(n)}">
      ${ui.selectMode ? '<span class="tm-ck"></span>' : ''}
      <span class="tm-main">
        <b>${esc(n)}</b>
        ${tags.length || n === cur ? `<span class="tm-tags">${n === cur ? '<em class="tm-cur">当前</em>' : ''}${tags.map(t => `<span>${esc(t)}</span>`).join('')}</span>` : ''}
      </span>
      <button type="button" class="tm-fav ${isFav(n) ? 'on' : ''}" data-act="fav" data-name="${esc(n)}" title="收藏" aria-label="收藏">${isFav(n) ? ICON.starOn : ICON.star}</button>
    </div>`;
}

function listView() {
    const names = visibleNames();
    const cur = currentTheme();
    const total = themeNames().length;
    if (!total) return '<div class="tm-empty">主题列表还没加载出来，稍等一下</div>';
    const rows = names.map(n => rowHtml(n, cur)).join('') || `<div class="tm-empty">${ui.q ? '没有名字对得上的主题' : '这里还没有主题'}</div>`;
    return `<div class="tm-list">${rows}</div>`;
}

function barHtml() {
    const names = visibleNames();
    let bar = '';
    if (ui.selectMode && ui.view === 'list') {
        const picked = [...ui.sel];
        const allFav = picked.length && picked.every(isFav);
        const allOn = names.length && names.every(n => ui.sel.has(n));
        bar = `<div class="tm-bar">
          <div class="tm-bar-h"><span>已选 <b>${picked.length}</b> 个</span>
            <button type="button" class="tm-link" data-act="all">${allOn ? '全不选' : '全选'}</button></div>
          <div class="tm-bar-b">
            <button type="button" class="tm-btn" data-act="bfav" ${picked.length ? '' : 'disabled'}>${allFav ? '取消收藏' : '收藏'}</button>
            <button type="button" class="tm-btn" data-act="bmove" ${picked.length ? '' : 'disabled'}>移到分类</button>
            <button type="button" class="tm-btn danger" data-act="bdel" ${picked.length ? '' : 'disabled'}>删除</button>
          </div></div>`;
    }
    return bar;
}

function catsView() {
    const s = S();
    const all = themeNames();
    return `<div class="tm-sub">
      <div class="tm-sub-h"><b>管理分类</b><button type="button" class="tm-btn sm" data-act="back">完成</button></div>
      <div class="tm-add"><input type="text" class="tm-input" data-role="newcat" placeholder="新分类名，比如 现代、古风" maxlength="30"><button type="button" class="tm-btn pri" data-act="addcat">添加</button></div>
      <div class="tm-cats">${s.cats.map((c, i) => `<div class="tm-cat">
          <span class="tm-main"><b>${esc(c.name)}</b><small>${all.filter(n => catsOf(n).includes(c.id)).length} 个主题</small></span>
          <button type="button" class="tm-mini" data-act="up" data-id="${c.id}" ${i ? '' : 'disabled'} aria-label="上移">${ICON.up}</button>
          <button type="button" class="tm-mini" data-act="rename" data-id="${c.id}">改名</button>
          <button type="button" class="tm-mini danger" data-act="delcat" data-id="${c.id}">删除</button>
        </div>`).join('') || '<div class="tm-empty">还没有分类，在上面输入名字添加</div>'}</div>
      <div class="tm-tip">删除分类不会删除主题，里面的主题会回到「未分类」。</div>
    </div>`;
}

function moveView() {
    const s = S();
    return `<div class="tm-sub">
      <div class="tm-sub-h"><b>把 ${ui.sel.size} 个主题移到…</b><button type="button" class="tm-btn sm" data-act="back">取消</button></div>
      <div class="tm-opt ${ui.keep ? 'on' : ''}" data-act="keep"><span class="tm-ck"></span><span>保留原来的分类（同时属于多个分类）</span></div>
      <div class="tm-cats">${s.cats.map(c => `<button type="button" class="tm-pickcat" data-act="moveto" data-id="${c.id}">${esc(c.name)}</button>`).join('')}
        <button type="button" class="tm-pickcat ghost" data-act="moveto" data-id="">移出所有分类（未分类）</button></div>
      <div class="tm-add"><input type="text" class="tm-input" data-role="newcat" placeholder="或新建分类并移入" maxlength="30"><button type="button" class="tm-btn pri" data-act="addmove">新建并移入</button></div>
    </div>`;
}

function render(root) {
    const cur = currentTheme();
    const total = themeNames().length;
    const sub = ui.view === 'cats' ? '管理分类' : ui.view === 'move' ? '移到分类' : `当前：${esc(cur || '无')}`;
    root.querySelector('.tm-head').innerHTML = `
      <button type="button" class="tm-icon" data-act="close" title="返回" aria-label="返回">${ICON.back}</button>
      <span class="tm-main"><b>${NAME}<i class="tm-count">${total}</i></b><small>${sub}</small></span>
      <button type="button" class="tm-btn sm ${ui.view === 'cats' ? 'on' : ''}" data-act="cats">分类</button>
      <button type="button" class="tm-btn sm ${ui.selectMode ? 'on' : ''}" data-act="select">${ui.selectMode ? '完成' : '多选'}</button>`;
    const listMode = ui.view === 'list';
    root.querySelector('.tm-tools').style.display = listMode ? '' : 'none';
    root.querySelector('.tm-tabs').innerHTML = tabsHtml();
    const inp = root.querySelector('.tm-search input');
    if (inp.value !== ui.q && document.activeElement !== inp) inp.value = ui.q;
    root.querySelector('.tm-search .tm-clear').style.visibility = ui.q ? 'visible' : 'hidden';
    const body = root.querySelector('.tm-body');
    const view = ui.view === 'cats' ? 'cats' : ui.view === 'move' ? 'move' : 'list';
    const prev = body.dataset.view;
    if (prev === 'list' && view !== 'list') ui.listScroll = body.scrollTop;
    body.querySelector('.tm-inner').innerHTML = view === 'cats' ? catsView() : view === 'move' ? moveView() : listView();
    if (prev !== view) { body.dataset.view = view; body.scrollTop = view === 'list' && prev ? (ui.listScroll || 0) : 0; }
    const foot = root.querySelector('.tm-foot');
    const bar = barHtml();
    foot.querySelector('.tm-inner').innerHTML = bar;
    foot.hidden = !bar;
    root.classList.toggle('has-foot', !!bar);
}
function renderAll() { for (const r of mounts) { if (r.isConnected) render(r); else mounts.delete(r); } }

// 全屏页面：顶栏（返回 · 标题 · 分类/多选）→ 搜索+分类标签（固定）→ 列表（内部滚动）→ 多选操作条（固定在底部）
function makeRoot() {
    const root = el(`<div class="tm-root tm-page" role="dialog" aria-modal="true" aria-label="${NAME}">
      <div class="tm-top"><div class="tm-head tm-inner"></div></div>
      <div class="tm-tools"><div class="tm-inner">
        <label class="tm-search">${ICON.search}<input type="search" placeholder="搜索主题名" autocomplete="off" enterkeyhint="search"><button type="button" class="tm-clear" data-act="clearq" aria-label="清空">${ICON.x}</button></label>
        <div class="tm-tabs"></div>
      </div></div>
      <div class="tm-body"><div class="tm-inner"></div></div>
      <div class="tm-foot" hidden><div class="tm-inner"></div></div>
    </div>`);
    root.querySelector('.tm-search input').addEventListener('input', e => { ui.q = e.target.value; renderAll(); });
    root.addEventListener('click', e => onClick(e, root));
    root.addEventListener('keydown', e => {
        if (e.key === 'Enter' && e.target.matches('[data-role="newcat"]')) {
            e.preventDefault();
            root.querySelector(ui.view === 'move' ? '[data-act="addmove"]' : '[data-act="addcat"]')?.click();
        }
        if (e.key === 'Enter' && e.target.matches('.tm-search input')) e.target.blur();
    });
    mounts.add(root);
    render(root);
    return root;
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
        case 'tab': ui.tab = t.dataset.id; root.querySelector('.tm-body').scrollTop = 0; ui.listScroll = 0; break;
        case 'clearq': e.preventDefault(); ui.q = ''; root.querySelector('.tm-search input').value = ''; break;
        case 'select': ui.selectMode = !ui.selectMode; ui.sel.clear(); ui.view = 'list'; break;
        case 'cats': ui.view = ui.view === 'cats' ? 'list' : 'cats'; break;
        case 'back': ui.view = 'list'; break;
        case 'row':
            if (ui.selectMode) { ui.sel.has(name) ? ui.sel.delete(name) : ui.sel.add(name); }
            else if (name !== currentTheme()) { applyTheme(name); return; }
            else return;
            break;
        case 'fav': e.stopPropagation(); setFav([name], !isFav(name)); break;
        case 'all': {
            const names = visibleNames();
            if (names.length && names.every(n => ui.sel.has(n))) names.forEach(n => ui.sel.delete(n));
            else names.forEach(n => ui.sel.add(n));
            break;
        }
        case 'bfav': { const p = [...ui.sel]; const on = !p.every(isFav); setFav(p, on); toast(`${on ? '已收藏' : '已取消收藏'} ${p.length} 个`, 'success'); break; }
        case 'bmove': ui.view = 'move'; break;
        case 'keep': ui.keep = !ui.keep; break;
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
            moveTo(p, id, ui.keep && !!id);
            toast(`${p.length} 个主题 → ${label}`, 'success');
            ui.view = 'list'; ui.selectMode = false; ui.sel.clear();
            break;
        }
        case 'bdel': await batchDelete(); break;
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
            const n = themeNames().filter(x => catsOf(x).includes(c.id)).length;
            if (!(await confirmPopup(`<b>删除分类「${esc(c.name)}」？</b><br><small>里面的 ${n} 个主题不会被删除，只是回到「未分类」。</small>`))) return;
            s.cats = s.cats.filter(x => x.id !== c.id);
            for (const k of Object.keys(s.items)) { s.items[k].cats = (s.items[k].cats || []).filter(id => id !== c.id); prune(k); }
            if (ui.tab === c.id) ui.tab = 'all';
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
    ui.view = 'list'; ui.selectMode = false; ui.sel.clear();
    page = makeRoot();
    document.body.appendChild(page);
    document.documentElement.classList.add('tm-lock');
    requestAnimationFrame(() => page?.classList.add('in'));
    // 手机返回手势 / 安卓返回键 → 关闭管家，而不是离开酒馆
    try { history.pushState({ ...(history.state || {}), tmPage: true }, ''); pushedState = true; } catch (e) { pushedState = false; }
    page.querySelector('[data-act="close"]')?.focus({ preventScroll: true });
}
function closeManager(fromPop = false) {
    if (!page) return;
    const p = page; page = null;
    mounts.delete(p);
    p.remove();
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

function watchSelect() {
    const sel = themeSelect();
    if (!sel || sel.__tmWatched) return;
    sel.__tmWatched = true;
    new MutationObserver(() => renderAll()).observe(sel, { childList: true });
    sel.addEventListener('change', () => setTimeout(renderAll, 0));
}

function init() {
    S();
    hookFetch();
    const tick = () => { addSettingsPanel(); addNearSelectButton(); addWandButton(); watchSelect(); renderAll(); };
    tick();
    try { const { eventSource, eventTypes: E } = ctx(); if (eventSource && E?.APP_READY) eventSource.on(E.APP_READY, tick); } catch (e) { /* ignore */ }
    let tries = 0;
    const t = setInterval(() => { tick(); if ((document.getElementById('tm-settings') && document.getElementById('tm-open') && document.getElementById('tm_wand_btn') && themeNames().length) || ++tries > 60) clearInterval(t); }, 1000);
    window.ThemeManager = { version: VERSION, open: openManager, close: closeManager, refresh: renderAll };
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
