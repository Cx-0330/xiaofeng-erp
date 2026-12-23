/* 晓枫 ERP · 应用入口与路由 */
(function () {
  'use strict';
  const XF = window.XF, Store = XF.Store, ui = XF.ui, util = XF.util;
  const REMEMBER_KEY = 'xiaofeng_erp_remember_account';

  function $(sel, root) { return (root || document).querySelector(sel); }
  function moduleById(id) { return (XF.MODULES || []).find((m) => m.id === id); }
  function currentModuleId() {
    const raw = String(location.hash || '').replace(/^#\/?/, '').split('/')[0];
    return moduleById(raw) ? raw : 'dashboard';
  }
  function currentUser() { return Store.currentUser(); }
  function notificationsForUser() { return Store.notifications().filter((n) => Store.can(n.module)); }
  function pageTitles() { const m = moduleById(currentModuleId()); return m ? m.name : '工作台'; }

  /* ---------- 侧边栏 ---------- */
  function navBadge(id) {
    const d = Store.data;
    let n = 0;
    if (id === 'sales') n = d.salesOrders.filter((o) => o.status === '待发货').length;
    else if (id === 'purchase') n = d.purchaseOrders.filter((o) => o.status === '待入库').length;
    else if (id === 'inventory') n = Store.lowStock().length;
    else if (id === 'production') n = d.productionOrders.filter((o) => o.status === '生产中').length;
    else if (id === 'oa') n = d.approvals.filter((a) => a.status === '待审批').length;
    else if (id === 'finance') n = Store.arRows().filter((r) => r.overdueDays > 0).length;
    return n ? '<span class="nav-count">' + (n > 99 ? '99+' : n) + '</span>' : '';
  }
  function navHtml() {
    const active = currentModuleId();
    const allowed = (XF.MODULES || []).filter((m) => Store.can(m.id));
    const groups = [];
    allowed.forEach((m) => {
      let g = groups.find((x) => x.name === m.group);
      if (!g) { g = { name: m.group, items: [] }; groups.push(g); }
      g.items.push(m);
    });
    return groups.map((g) => '<div class="nav-group"><div class="nav-label">' + util.esc(g.name) + '</div>' + g.items.map((m) =>
      '<a class="nav-item' + (m.id === active ? ' active' : '') + '" href="#/' + m.id + '">' + ui.icon(m.icon) + '<span>' + util.esc(m.name) + '</span>' + navBadge(m.id) + '</a>'
    ).join('') + '</div>').join('');
  }
  function refreshNav() {
    const nav = $('#sidebar-nav');
    if (nav) nav.innerHTML = navHtml();
  }

  /* ---------- 通知 ---------- */
  function notifyMenuHtml(list) {
    if (!list.length) return '<div class="menu-empty">' + ui.icon('check') + '<span>当前没有待办提醒</span></div>';
    const items = list.slice(0, 24).map((n) =>
      '<button class="notify-item" data-goto="' + n.module + '">' +
      '<span class="notify-dot badge-' + n.tone + '">' + ui.icon(n.tone === 'red' ? 'alert' : n.tone === 'amber' ? 'clock' : n.tone === 'green' ? 'wallet' : 'bell') + '</span>' +
      '<span class="notify-main"><span class="notify-title">' + util.esc(n.title) + '</span><span class="notify-text">' + util.esc(n.text) + '</span></span>' +
      '<span class="notify-tag">' + util.esc(n.type) + '</span></button>'
    ).join('');
    return '<div class="notify-head"><b>待办提醒</b><span>' + list.length + ' 项</span></div><div class="notify-list">' + items + (list.length > 24 ? '<div class="menu-empty">还有 ' + (list.length - 24) + ' 项，请在对应模块中查看</div>' : '') + '</div>';
  }
  function refreshNotifications() {
    const list = notificationsForUser();
    Store.pruneNotificationReads(list.map((n) => n.id));
    const unreadCount = list.filter((n) => !n.read).length;
    const menu = $('#notify-menu');
    if (menu) menu.innerHTML = notifyMenuHtml(list);
    const badge = $('#notify-badge');
    if (badge) { badge.textContent = unreadCount > 99 ? '99+' : String(unreadCount); badge.hidden = !unreadCount; }
  }
  function markNotificationsRead() {
    const ids = notificationsForUser().map((n) => n.id);
    Store.pruneNotificationReads(ids);
    Store.markNotificationsRead(ids);
    refreshNotifications();
  }
  function closeMenus(except) {
    document.querySelectorAll('.dropdown-menu.open').forEach((m) => { if (m !== except) m.classList.remove('open'); });
  }
  function closeSidebar() {
    const side = $('#sidebar'); if (side) side.classList.remove('open');
    const ov = $('#sidebar-overlay'); if (ov) ov.classList.remove('show');
  }

  /* ---------- 全局搜索 ---------- */
  function searchResultGroups(q) {
    const term = String(q || '').trim().toLowerCase();
    if (!term) return [];
    const d = Store.data;
    const has = (v) => String(v || '').toLowerCase().indexOf(term) >= 0;
    const groups = [];
    const add = (title, icon, module, items, render) => { if (items.length) groups.push({ title, icon, module, items, render }); };
    if (Store.can('master')) {
      add('客户', 'building', 'master', d.customers.filter((c) => has(c.name) || has(c.code) || has(c.contact) || has(c.phone)).slice(0, 5), (c) => [c.name, c.code + (c.contact ? ' · ' + c.contact : '')]);
      add('供应商', 'truck', 'master', d.suppliers.filter((s) => has(s.name) || has(s.code) || has(s.contact)).slice(0, 5), (s) => [s.name, s.code + (s.contact ? ' · ' + s.contact : '')]);
      add('商品', 'package', 'master', d.products.filter((p) => has(p.name) || has(p.code) || has(p.spec)).slice(0, 5), (p) => [p.name, p.code + ' · 库存 ' + Store.totalStock(p.id)]);
    }
    if (Store.can('sales')) add('销售订单', 'sales', 'sales', d.salesOrders.filter((o) => has(o.no) || has(Store.nameOf('customer', o.customerId)) || has(o.note)).slice(0, 5), (o) => [o.no, Store.nameOf('customer', o.customerId) + ' · ' + o.status + ' · ' + util.fmtMoney(o.total)]);
    if (Store.can('purchase')) add('采购订单', 'purchase', 'purchase', d.purchaseOrders.filter((o) => has(o.no) || has(Store.nameOf('supplier', o.supplierId)) || has(o.note)).slice(0, 5), (o) => [o.no, Store.nameOf('supplier', o.supplierId) + ' · ' + o.status + ' · ' + util.fmtMoney(o.total)]);
    if (Store.can('hr')) add('员工', 'hr', 'hr', d.employees.filter((e) => has(e.name) || has(e.code) || has(e.dept)).slice(0, 5), (e) => [e.name, e.code + ' · ' + e.dept]);
    if (Store.can('finance')) add('记账凭证', 'receipt', 'finance', d.journals.filter((j) => has(j.no) || has(j.memo) || has(j.source)).slice(0, 5), (j) => [j.no, j.date + ' · ' + (j.memo || j.source)]);
    return groups;
  }
  function openGlobalSearch(q) {
    const term = String(q || '').trim();
    if (!term) { const input = $('#global-search'); if (input) input.focus(); return; }
    const groups = searchResultGroups(term);
    const body = groups.length ? groups.map((g) =>
      '<div class="search-group"><div class="search-group-title">' + ui.icon(g.icon) + '<span>' + util.esc(g.title) + '</span></div>' +
      g.items.map((it) => { const r = g.render(it); return '<button class="search-result" data-goto="' + g.module + '" data-close><span class="search-result-main"><b>' + util.esc(r[0]) + '</b><span>' + util.esc(r[1]) + '</span></span>' + ui.icon('chevronRight') + '</button>'; }).join('') +
      '</div>'
    ).join('') : ui.empty('没有找到与“' + term + '”匹配的记录', 'search');
    ui.modal({ title: '全局搜索', size: 'md', body: '<div class="search-term">' + ui.icon('search') + '关键词：<b>' + util.esc(term) + '</b></div>' + body });
  }

  /* ---------- 页面渲染 ---------- */
  function forbiddenView() {
    return '<div class="page"><div class="forbidden"><div class="forbidden-icon">' + ui.icon('lock') + '</div><h2>没有访问权限</h2><p>当前角色「' + util.esc(Store.currentRole() ? Store.currentRole().name : '') + '」没有访问该模块的权限，请联系管理员调整角色权限。</p><button class="btn btn-primary" data-goto="dashboard">' + ui.icon('dashboard') + '返回工作台</button></div></div>';
  }
  function renderPage() {
    const view = $('#view'); if (!view) return;
    const id = currentModuleId();
    const mod = moduleById(id);
    document.title = (mod ? mod.name + ' · ' : '') + '晓枫 ERP';
    refreshNav();
    if (!Store.can(id)) { view.innerHTML = forbiddenView(); return; }
    const page = XF.pages && XF.pages[id];
    if (!page) {
      view.innerHTML = '<div class="page"><div class="forbidden"><div class="forbidden-icon">' + ui.icon('alert') + '</div><h2>模块暂不可用</h2><p>该模块页面尚未注册。</p><button class="btn btn-primary" data-goto="dashboard">返回工作台</button></div></div>';
      return;
    }
    try { page.render(view); }
    catch (err) {
      console.error('页面渲染失败', id, err);
      view.innerHTML = '<div class="page"><div class="card"><div class="card-body"><div class="alert-box alert-error">' + ui.icon('alert') + '页面渲染出错：' + util.esc(err && err.message ? err.message : '未知错误') + '</div><button class="btn" data-goto="dashboard">返回工作台</button></div></div></div>';
    }
  }

  /* ---------- 外壳 ---------- */
  function buildShellHtml() {
    const user = currentUser();
    const role = Store.currentRole();
    const companies = Store.meta.companies;
    const companyOptions = companies.map((c) => '<option value="' + util.esc(c.id) + '"' + (c.id === Store.data.company.id ? ' selected' : '') + '>' + util.esc(c.name) + '</option>').join('');
    const userMenu = '<div class="user-menu-head"><div class="avatar">' + util.esc(util.initials(user ? user.name : '?')) + '</div><div><b>' + util.esc(user ? user.name : '') + '</b><span>' + util.esc(role ? role.name : '') + (user && user.dept ? ' · ' + util.esc(user.dept) : '') + '</span></div></div>' +
      '<div class="menu-divider"></div>' +
      '<button class="menu-item" data-top="change-password">' + ui.icon('lock') + '<span>修改密码</span></button>' +
      (Store.can('settings') ? '<button class="menu-item" data-goto="settings">' + ui.icon('settings') + '<span>系统设置</span></button>' : '') +
      '<button class="menu-item" data-top="logout">' + ui.icon('logout') + '<span>退出登录</span></button>';
    const notifyList = notificationsForUser();
    const unreadCount = notifyList.filter((n) => !n.read).length;
    return '<div class="app-shell" id="app-shell">' +
      '<aside class="sidebar" id="sidebar">' +
      '<div class="brand"><div class="brand-logo">' + ui.logo() + '</div><div class="brand-text"><div class="brand-name">晓枫</div><div class="brand-sub">XIAOFENG ERP</div></div><button class="icon-btn sidebar-close" data-top="close-menu" aria-label="关闭菜单">' + ui.icon('close') + '</button></div>' +
      '<nav class="nav" id="sidebar-nav">' + navHtml() + '</nav>' +
      '<div class="sidebar-foot"><div><b>' + util.esc(Store.data.company.name) + '</b></div><div>晓枫 ERP v' + util.esc(XF.version) + ' · MySQL 数据库版</div></div>' +
      '</aside>' +
      '<div class="sidebar-overlay" id="sidebar-overlay"></div>' +
      '<main class="main">' +
      '<header class="topbar">' +
      '<button class="icon-btn topbar-menu" data-top="menu" aria-label="打开菜单">' + ui.icon('menu') + '</button>' +
      '<div class="topbar-company"><span class="topbar-label">当前账套</span><select class="select company-select" id="company-switch-select" aria-label="切换账套">' + companyOptions + '</select></div>' +
      '<div class="topbar-search"><span class="search-icon">' + ui.icon('search') + '</span><input type="search" id="global-search" placeholder="搜索客户、商品、订单、员工…（Enter）" autocomplete="off"><span class="search-kbd">Ctrl K</span></div>' +
      '<div class="topbar-right">' +
      '<div class="dropdown"><button class="icon-btn" data-top="notify" aria-label="待办提醒">' + ui.icon('bell') + '<span class="notify-badge" id="notify-badge"' + (unreadCount ? '' : ' hidden') + '>' + (unreadCount > 99 ? '99+' : unreadCount) + '</span></button><div class="dropdown-menu notify-menu" id="notify-menu">' + notifyMenuHtml(notifyList) + '</div></div>' +
      '<div class="dropdown"><button class="user-btn" data-top="user" aria-label="用户菜单"><span class="avatar">' + util.esc(util.initials(user ? user.name : '?')) + '</span><span class="user-meta"><b>' + util.esc(user ? user.name : '') + '</b><small>' + util.esc(role ? role.name : '') + '</small></span>' + ui.icon('chevronDown') + '</button><div class="dropdown-menu user-menu" id="user-menu">' + userMenu + '</div></div>' +
      '</div>' +
      '</header>' +
      '<div class="view" id="view"></div>' +
      '</main>' +
      '</div>';
  }
  function renderShell() {
    const app = $('#app'); if (!app) return;
    app.innerHTML = buildShellHtml();
    closeMenus(); closeSidebar();
    renderPage();
    refreshNotifications();
  }
  function refresh(full) {
    if (!currentUser()) { renderLogin(); return; }
    const shell = $('#app-shell');
    if (full || !shell) { renderShell(); return; }
    refreshNav();
    refreshNotifications();
    renderPage();
  }
  function navigate(id, full) {
    if (!moduleById(id)) id = 'dashboard';
    const target = '#/' + id;
    if (full) {
      if (location.hash !== target) location.hash = target;
      refresh(true);
    } else if (location.hash === target) {
      renderPage();
    } else {
      location.hash = target;
    }
  }

  /* ---------- 登录 ---------- */
  function loginHtml() {
    const demos = [
      { account: 'admin', name: '陈晓枫', role: '系统管理员' },
      { account: 'sales', name: '林可', role: '销售经理' },
      { account: 'warehouse', name: '孙浩', role: '仓储主管' },
      { account: 'finance', name: '赵敏', role: '财务主管' },
      { account: 'hr', name: '吴桐', role: '人事行政' }
    ];
    const remembered = XF.storage.get(REMEMBER_KEY, '');
    const initialAccount = remembered || 'admin';
    const initialPassword = remembered ? '' : '123456';
    const users = Store.meta && Array.isArray(Store.meta.users) ? Store.meta.users : [];
    const employees = Store.data && Array.isArray(Store.data.employees) ? Store.data.employees : [];
    const employeeAccounts = users.filter((u) => {
      if (!u.employeeId || u.status !== '启用') return false;
      const emp = employees.find((e) => e.id === u.employeeId) || null;
      return !emp || emp.status !== '离职';
    }).length;
    const employeeCountText = employeeAccounts ? '当前已有 ' + employeeAccounts + ' 个员工账号可登录；' : '';
    return '<div class="login-page">' +
      '<section class="login-brand">' +
      '<div class="login-brand-top"><div class="brand-logo light">' + ui.logo() + '</div><div><div class="brand-name light">晓枫</div><div class="brand-sub light">XIAOFENG ERP</div></div></div>' +
      '<div class="login-brand-main"><div class="login-kicker">一体化企业资源计划</div><h1>让经营，<br>如枫叶般有序生长。</h1><p>从销售、采购、库存、生产到财务、人事、组织架构与协同审批，一套系统贯通企业全链路，让每一笔业务都有迹可循。</p>' +
      '<div class="login-features">' +
      [['sales', '销售管理'], ['purchase', '采购管理'], ['inventory', '库存管理'], ['production', '生产管理'], ['finance', '财务会计'], ['hr', '组织人事'], ['oa', '协同审批'], ['reports', '经营报表']].map((x) => '<span>' + ui.icon(x[0]) + x[1] + '</span>').join('') +
      '</div></div>' +
      '<div class="login-brand-foot">组织 · 审批 · 销售 · 采购 · 库存 · 生产 · 财务 · 人事 · 报表</div>' +
      '</section>' +
      '<section class="login-panel"><div class="login-card">' +
      '<div class="login-head"><div class="login-eyebrow"><span class="login-dot"></span>员工与管理员统一入口</div>' +
      '<div class="login-title">登录晓枫 ERP</div><div class="login-sub">管理员、演示账号和员工账号均可登录；员工可使用工号或登录账号，员工账号由管理员在员工档案中开通。</div></div>' +
      '<form id="login-form" class="login-form" autocomplete="on"><div class="login-error" id="login-error" aria-live="polite" hidden></div>' +
      '<div class="field"><label for="login-account">账号 / 工号</label><div class="login-input-wrap has-icon"><span class="login-input-icon" aria-hidden="true">' + ui.icon('user') + '</span><input class="input" id="login-account" name="account" value="' + util.esc(initialAccount) + '" placeholder="账号或工号" autocomplete="username" required></div></div>' +
      '<div class="field"><label for="login-password">密码</label><div class="login-input-wrap has-icon has-action"><span class="login-input-icon" aria-hidden="true">' + ui.icon('lock') + '</span><input class="input" id="login-password" name="password" type="password" value="' + util.esc(initialPassword) + '" placeholder="请输入登录密码" autocomplete="current-password" required><button type="button" class="login-eye" id="login-toggle-password" aria-label="显示密码">' + ui.icon('eye') + '</button></div><div class="login-caps" id="login-caps" hidden>大写锁定已开启</div></div>' +
      '<div class="login-options"><label class="login-remember"><input type="checkbox" id="login-remember" checked><span>记住账号</span></label><button type="button" class="link-btn" id="login-forgot">忘记密码？</button></div>' +
      '<button class="btn btn-primary login-submit" type="submit">' + ui.icon('arrowRight') + '<span class="login-submit-label">登录系统</span></button></form>' +
      '<div class="login-employee-hint"><span class="login-employee-icon">' + ui.icon('user') + '</span><div><b>员工账号可自助登录</b><span>' + util.esc(employeeCountText) + '新员工在「人事工资 → 员工档案」中添加时自动开通。</span></div></div>' +
      '<div class="login-demos"><div class="login-demos-title">演示账号 <span>密码均为 123456</span></div><div class="demo-grid">' + demos.map((d) => '<button type="button" class="demo-chip" data-demo-account="' + d.account + '" data-demo-password="123456"><b>' + util.esc(d.name) + '</b><span>' + util.esc(d.role) + '</span></button>').join('') + '</div></div>' +
      '<div class="login-note">' + ui.icon('lock') + '<span>MySQL 数据库存储 · 服务端会话鉴权 · 密码哈希保存</span></div>' +
      '</div></section></div>';
  }
  function openForgotPasswordHelp() {
    ui.modal({
      title: '忘记密码', size: 'sm',
      body: '<div class="info-list"><div><b>员工账号</b><span>请联系管理员在「系统设置 → 用户管理」中重置密码，重置后请及时登录修改。</span></div><div><b>演示账号</b><span>演示账号默认密码为 123456；如已修改，可由管理员重置。</span></div></div>',
      footer: '<button class="btn btn-primary" data-close>知道了</button>'
    });
  }
  function renderLogin() {
    const app = $('#app'); if (!app) return;
    document.title = '登录 · 晓枫 ERP';
    app.innerHTML = loginHtml();
    closeMenus(); closeSidebar();
    const form = $('#login-form'), error = $('#login-error');
    const account = $('#login-account'), password = $('#login-password');
    const toggle = $('#login-toggle-password'), caps = $('#login-caps');
    const remember = $('#login-remember'), forgot = $('#login-forgot');
    function hideError() { if (error) error.hidden = true; }
    document.querySelectorAll('[data-demo-account]').forEach((b) => b.addEventListener('click', () => {
      account.value = b.dataset.demoAccount; password.value = b.dataset.demoPassword; hideError();
      form.querySelector('button[type="submit"]').focus();
    }));
    if (toggle && password) toggle.addEventListener('click', () => {
      const show = password.type === 'password';
      password.type = show ? 'text' : 'password';
      toggle.innerHTML = ui.icon(show ? 'eyeOff' : 'eye');
      toggle.setAttribute('aria-label', show ? '隐藏密码' : '显示密码');
    });
    if (password && caps) {
      const updateCaps = (e) => { try { caps.hidden = !(e.getModifierState && e.getModifierState('CapsLock')); } catch (err) { /* ignore */ } };
      password.addEventListener('keyup', updateCaps);
      password.addEventListener('keydown', updateCaps);
      password.addEventListener('blur', () => { caps.hidden = true; });
    }
    [account, password].forEach((el) => { if (el) el.addEventListener('input', hideError); });
    if (forgot) forgot.addEventListener('click', openForgotPasswordHelp);
    form.addEventListener('submit', (e) => {
      e.preventDefault(); hideError();
      const submitBtn = form.querySelector('button[type="submit"]');
      const submitLabel = submitBtn ? submitBtn.querySelector('.login-submit-label') : null;
      if (submitBtn) submitBtn.disabled = true;
      if (submitLabel) submitLabel.textContent = '登录中…';
      try {
        const u = Store.login(account.value, password.value);
        if (remember && remember.checked) XF.storage.set(REMEMBER_KEY, account.value.trim()); else XF.storage.remove(REMEMBER_KEY);
        Store.log('登录系统', u.name + ' · ' + u.account); Store.save();
        if (!Store.can(currentModuleId())) location.hash = '#/dashboard';
        clearModals(); renderShell();
      } catch (err) {
        error.textContent = err && err.message ? err.message : '登录失败';
        error.hidden = false;
        if (submitBtn) submitBtn.disabled = false;
        if (submitLabel) submitLabel.textContent = '登录系统';
        if (password) { try { password.focus(); password.select(); } catch (e2) { /* ignore */ } }
      }
    });
  }
  function openChangePassword() {
    const me = Store.currentUser(); if (!me) return;
    ui.openForm({
      title: '修改密码 · ' + me.name, size: 'sm',
      fields: [
        { name: 'oldPassword', label: '当前密码', type: 'password', required: true },
        { name: 'newPassword', label: '新密码', type: 'password', required: true, help: '至少 6 位' },
        { name: 'confirmPassword', label: '确认新密码', type: 'password', required: true }
      ],
      values: { oldPassword: '', newPassword: '', confirmPassword: '' },
      onSubmit(v) {
        const old = String(v.oldPassword || '');
        const next = String(v.newPassword || '');
        if (next.length < 6) throw new Error('新密码至少 6 位');
        if (next !== String(v.confirmPassword || '')) throw new Error('两次输入的新密码不一致');
        if (next === old) throw new Error('新密码不能与当前密码相同');
        if (Store.remoteMode) {
          XF.api.changePassword(old, next);
        } else {
          if (old !== me.password) throw new Error('当前密码不正确');
          me.password = next;
        }
        Store.log('修改密码', me.name + ' · ' + me.account);
        Store.save();
        ui.toast('密码已修改，请使用新密码登录', 'success');
      }
    });
  }
  function clearModals() { const r = $('#modal-root'); if (r) r.innerHTML = ''; }

  /* ---------- 公司切换 / 退出 ---------- */
  function switchCompany(id) {
    if (!id || id === Store.currentCompanyId()) return;
    try {
      Store.switchCompany(id);
      Store.log('切换账套', Store.data.company.name); Store.save();
      ui.toast('已切换至「' + Store.data.company.name + '」', 'success');
      navigate('dashboard', true);
    } catch (err) { ui.toast(err && err.message ? err.message : '切换失败', 'error'); }
  }
  function logout() {
    Store.logout();
    clearModals(); closeMenus(); closeSidebar();
    renderLogin();
  }

  /* ---------- 全局事件 ---------- */
  function bindGlobalEvents() {
    document.addEventListener('click', (e) => {
      const topBtn = e.target.closest('[data-top]');
      if (topBtn) {
        const act = topBtn.dataset.top;
        if (act === 'notify' || act === 'user') {
          e.preventDefault(); e.stopPropagation();
          const menu = topBtn.parentElement.querySelector('.dropdown-menu');
          const open = menu.classList.contains('open');
          closeMenus(); if (!open) {
            menu.classList.add('open');
            if (act === 'notify') markNotificationsRead();
          }
          return;
        }
        if (act === 'menu') { e.preventDefault(); const s = $('#sidebar'); if (s) s.classList.add('open'); const o = $('#sidebar-overlay'); if (o) o.classList.add('show'); return; }
        if (act === 'close-menu') { e.preventDefault(); closeSidebar(); return; }
        if (act === 'change-password') { e.preventDefault(); closeMenus(); openChangePassword(); return; }
        if (act === 'logout') { e.preventDefault(); closeMenus(); logout(); return; }
      }
      const go = e.target.closest('[data-goto]');
      if (go) {
        e.preventDefault(); closeMenus(); closeSidebar();
        navigate(go.dataset.goto, false);
        return;
      }
      if (e.target.closest('#sidebar-overlay')) { closeSidebar(); return; }
      if (!e.target.closest('.dropdown')) closeMenus();
    });
    document.addEventListener('change', (e) => {
      if (e.target && e.target.id === 'company-switch-select') switchCompany(e.target.value);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { closeMenus(); closeSidebar(); return; }
      if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === 'k') { const input = $('#global-search'); if (input) { e.preventDefault(); input.focus(); input.select(); } return; }
      if (e.target && e.target.id === 'global-search' && e.key === 'Enter') { e.preventDefault(); openGlobalSearch(e.target.value); }
    });
    window.addEventListener('hashchange', () => {
      if (!currentUser()) return;
      closeMenus(); closeSidebar();
      renderPage();
      window.scrollTo({ top: 0, behavior: 'auto' });
    });
  }

  /* ---------- 初始化 ---------- */
  let syncTimer = null;
  function bindStorageSync() {
    window.addEventListener('storage', (e) => {
      if (!e.key) return;
      if (e.key !== 'xiaofeng_erp_meta_v1' && e.key.indexOf('xiaofeng_erp_data_v1_') !== 0) return;
      clearTimeout(syncTimer);
      syncTimer = setTimeout(() => {
        try {
          if (!Store.meta) return;
          if (!Store.syncFromStorage()) return;
          if (Store.currentUser()) {
            if (!Store.can(currentModuleId())) history.replaceState(null, '', location.pathname + location.search + '#/dashboard');
            renderShell();
          } else {
            renderLogin();
          }
        } catch (err) { console.warn('实时同步失败', err); }
      }, 80);
    });
  }
  function loginIfRequested() {
    if (currentUser()) return;
    const params = new URLSearchParams(location.search);
    let account = params.get('as');
    if (!account && params.get('demo') === '1') account = 'admin';
    if (!account) return;
    try { Store.login(account, '123456'); } catch (e) { /* ignore */ }
  }
  function init() {
    const localStore = window.XF_USE_LOCAL_STORAGE === true;
    let bootError = null;
    try {
      if (localStore) {
        Store.remoteMode = false;
        Store.init();
      } else {
        Store.initRemote();
      }
    } catch (e) {
      bootError = e;
      console.error('ERP 初始化失败', e);
    }
    loginIfRequested();
    bindGlobalEvents();
    if (localStore) bindStorageSync();
    if (currentUser()) {
      if (!moduleById(String(location.hash || '').replace(/^#\/?/, '').split('/')[0])) {
        if (!location.hash) history.replaceState(null, '', location.pathname + location.search + '#/dashboard');
      }
      if (!Store.can(currentModuleId())) { location.hash = '#/dashboard'; }
      renderShell();
    } else {
      renderLogin();
      if (bootError) ui.toast('无法连接数据库服务：' + (bootError.message || '请确认后端已启动'), 'error');
    }
  }

  XF.app = { refresh, navigate, logout, currentModuleId, openGlobalSearch };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
