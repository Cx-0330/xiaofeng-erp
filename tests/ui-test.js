/* 晓枫 ERP · 无头浏览器 UI 交互测试 */
(function () {
  'use strict';
  const results = { passed: 0, failed: 0, tests: [], consoleErrors: [] };
  const originalError = console.error;
  console.error = function () {
    results.consoleErrors.push(Array.prototype.slice.call(arguments).map((x) => (x && x.stack) ? x.stack : String(x)).join(' '));
    return originalError.apply(console, arguments);
  };
  window.addEventListener('error', (e) => results.consoleErrors.push('window.error: ' + (e.message || '')));
  window.addEventListener('unhandledrejection', (e) => results.consoleErrors.push('unhandledrejection: ' + (e.reason && e.reason.message ? e.reason.message : String(e.reason))));

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  function check(cond, msg) { if (!cond) throw new Error(msg); }
  async function waitFor(fn, label, timeout) {
    const limit = timeout || 5000;
    const start = Date.now();
    let lastErr = null;
    while (Date.now() - start < limit) {
      try { const v = fn(); if (v) return v; }
      catch (e) { lastErr = e; }
      await sleep(30);
    }
    throw new Error('等待超时：' + (label || '条件') + (lastErr ? '（' + lastErr.message + '）' : ''));
  }
  async function waitNoModal() { await waitFor(() => !document.querySelector('.modal-overlay'), '弹窗关闭', 3000); }
  function cleanup() { $$('.modal-overlay').forEach((el) => el.remove()); }
  function clickEl(el, label) { if (!el) throw new Error('找不到元素：' + (label || '')); el.click(); }
  function choose(el, value) { if (!el) throw new Error('找不到下拉框'); el.value = value; el.dispatchEvent(new Event('change', { bubbles: true })); }
  function setInput(el, value) {
    if (!el) throw new Error('找不到输入框');
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  async function go(id) {
    XF.app.navigate(id);
    await waitFor(() => {
      const view = $('#view'); if (!view) return false;
      if (view.textContent.indexOf('页面渲染出错') >= 0) return false;
      if (id === 'dashboard') return !!view.querySelector('.hero-card');
      const title = view.querySelector('.page-title');
      const m = XF.MODULES.find((x) => x.id === id);
      return title && m && title.textContent.trim() === m.name;
    }, '模块 ' + id);
  }
  async function step(name, fn) {
    cleanup();
    try { await fn(); results.passed++; results.tests.push({ name, ok: true }); }
    catch (err) {
      results.failed++; results.tests.push({ name, ok: false, error: err && err.message ? err.message : String(err) });
      cleanup();
    }
    await sleep(60);
  }
  function finish() {
    const out = document.getElementById('ui-test-output');
    const report = JSON.stringify(results, null, 2);
    if (out) out.textContent = report;
    document.title = results.failed ? 'UITEST FAIL' : 'UITEST PASS';
    document.body.setAttribute('data-test-done', '1');
    window.__UITEST__ = results;
  }
  function parsePrice(text) { return Number(String(text || '').replace(/[^\d.-]/g, '')) || 0; }

  async function run() {
    const Store = XF.Store;
    await sleep(150);
    if (!window.XF || !XF.app) throw new Error('应用未加载');
    if (!Store.currentUser()) throw new Error('自动登录失败');

    await step('初始化与登录状态', async () => {
      await waitFor(() => document.querySelector('#app-shell'), '应用外壳');
      check(Store.currentUser().account === 'admin', '应自动登录为 admin');
      check(!!document.querySelector('.sidebar .brand-name'), '侧边栏品牌');
      check(document.querySelectorAll('#sidebar-nav .nav-item').length >= 10, '侧边栏模块数量');
      check(XF.MODULES.every((m) => Store.can(m.id)), '管理员应拥有全部模块权限');
    });

    await step('全部模块路由可访问', async () => {
      for (const m of XF.MODULES) await go(m.id);
    });

    await step('销售订单：新建 → 确认 → 发货 → 收款', async () => {
      await go('sales');
      const beforeIds = new Set(Store.data.salesOrders.map((o) => o.id));
      const stockBefore = Store.stock('p_fg_x1', 'w_fg');
      clickEl(document.querySelector('[data-act="new-order"]'), '新建销售订单');
      const modal = await waitFor(() => document.querySelector('.modal-overlay .modal'), '销售订单弹窗');
      choose(modal.querySelector('select[name="customerId"]'), Store.data.customers[0].id);
      choose(modal.querySelector('select[name="warehouseId"]'), 'w_fg');
      const row = modal.querySelector('tbody tr');
      choose(row.querySelector('.line-product'), 'p_fg_x1');
      setInput(row.querySelector('.line-qty'), '1');
      modal.querySelector('button[type="submit"]').click();
      const order = await waitFor(() => {
        const o = Store.data.salesOrders.find((x) => !beforeIds.has(x.id));
        return o && !document.querySelector('.modal-overlay') ? o : null;
      }, '保存销售订单');
      check(order.status === '草稿', '新订单应为草稿状态');
      check(order.warehouseId === 'w_fg', '订单仓库应正确');
      const id = order.id;
      await waitFor(() => document.querySelector('[data-act="confirm-order"][data-id="' + id + '"]'), '确认按钮');
      document.querySelector('[data-act="confirm-order"][data-id="' + id + '"]').click();
      await waitFor(() => { const o = Store.data.salesOrders.find((x) => x.id === id); return o && o.status === '待发货'; }, '确认订单');
      await waitFor(() => document.querySelector('[data-act="ship-order"][data-id="' + id + '"]'), '发货按钮');
      document.querySelector('[data-act="ship-order"][data-id="' + id + '"]').click();
      const ok = await waitFor(() => document.querySelector('.modal-overlay [data-ok]'), '发货确认弹窗');
      ok.click();
      await waitFor(() => { const o = Store.data.salesOrders.find((x) => x.id === id); return o && o.status === '已发货'; }, '销售发货');
      await waitNoModal();
      check(Store.stock('p_fg_x1', 'w_fg') === stockBefore - 1, '发货后库存应减少 1');
      await waitFor(() => document.querySelector('[data-act="pay-order"][data-id="' + id + '"]'), '收款按钮');
      document.querySelector('[data-act="pay-order"][data-id="' + id + '"]').click();
      const payModal = await waitFor(() => document.querySelector('.modal-overlay .modal'), '收款弹窗');
      payModal.querySelector('button[type="submit"]').click();
      await waitFor(() => { const o = Store.data.salesOrders.find((x) => x.id === id); return o && o.status === '已完成' && !document.querySelector('.modal-overlay'); }, '订单收款完成');
      check(Store.paid('sales', id) === order.total, '收款金额应等于订单总额');
    });

    await step('销售列表搜索筛选', async () => {
      await go('sales');
      const input = document.querySelector('input[data-filter="#sales-orders-table"]');
      check(!!input, '销售列表筛选输入框');
      const rows = $$('#sales-orders-table tbody tr[data-search]');
      const total = rows.length;
      setInput(input, '联创');
      await sleep(30);
      const visible = $$('#sales-orders-table tbody tr[data-search]').filter((tr) => !tr.hidden).length;
      check(visible > 0 && visible < total, '筛选后应减少可见行');
      setInput(input, '');
      await sleep(20);
    });

    await step('采购订单：新建 → 确认 → 入库 → 付款', async () => {
      await go('purchase');
      const beforeIds = new Set(Store.data.purchaseOrders.map((o) => o.id));
      const stockBefore = Store.stock('p_gd_sensor', 'w_sh');
      clickEl(document.querySelector('[data-act="new-purchase"]'), '新建采购订单');
      const modal = await waitFor(() => document.querySelector('.modal-overlay .modal'), '采购订单弹窗');
      choose(modal.querySelector('select[name="supplierId"]'), Store.data.suppliers[0].id);
      choose(modal.querySelector('select[name="warehouseId"]'), 'w_sh');
      const row = modal.querySelector('tbody tr');
      choose(row.querySelector('.line-product'), 'p_gd_sensor');
      setInput(row.querySelector('.line-qty'), '2');
      modal.querySelector('button[type="submit"]').click();
      const order = await waitFor(() => {
        const o = Store.data.purchaseOrders.find((x) => !beforeIds.has(x.id));
        return o && !document.querySelector('.modal-overlay') ? o : null;
      }, '保存采购订单');
      check(order.status === '草稿', '新采购订单应为草稿');
      const id = order.id;
      await waitFor(() => document.querySelector('[data-act="confirm-purchase"][data-id="' + id + '"]'), '采购确认按钮');
      document.querySelector('[data-act="confirm-purchase"][data-id="' + id + '"]').click();
      await waitFor(() => { const o = Store.data.purchaseOrders.find((x) => x.id === id); return o && o.status === '待入库'; }, '确认采购订单');
      await waitFor(() => document.querySelector('[data-act="receive-purchase"][data-id="' + id + '"]'), '采购入库按钮');
      document.querySelector('[data-act="receive-purchase"][data-id="' + id + '"]').click();
      const ok = await waitFor(() => document.querySelector('.modal-overlay [data-ok]'), '入库确认弹窗');
      ok.click();
      await waitFor(() => { const o = Store.data.purchaseOrders.find((x) => x.id === id); return o && o.status === '已入库'; }, '采购入库');
      await waitNoModal();
      check(Store.stock('p_gd_sensor', 'w_sh') === stockBefore + 2, '采购入库应增加库存 2');
      await waitFor(() => document.querySelector('[data-act="pay-purchase"][data-id="' + id + '"]'), '采购付款按钮');
      document.querySelector('[data-act="pay-purchase"][data-id="' + id + '"]').click();
      const payModal = await waitFor(() => document.querySelector('.modal-overlay .modal'), '采购付款弹窗');
      payModal.querySelector('button[type="submit"]').click();
      await waitFor(() => { const o = Store.data.purchaseOrders.find((x) => x.id === id); return o && o.status === '已完成' && !document.querySelector('.modal-overlay'); }, '采购付款完成');
    });

    await step('库存调拨与盘点弹窗', async () => {
      await go('inventory');
      const beforeTransfers = Store.data.transfers.length;
      clickEl(document.querySelector('[data-act="new-transfer"]'), '新建调拨');
      const modal = await waitFor(() => document.querySelector('.modal-overlay .modal'), '调拨弹窗');
      choose(modal.querySelector('select[name="fromWarehouseId"]'), 'w_fg');
      choose(modal.querySelector('select[name="toWarehouseId"]'), 'w_sz');
      const row = modal.querySelector('tbody tr');
      choose(row.querySelector('.line-product'), 'p_fg_x1');
      setInput(row.querySelector('.line-qty'), '1');
      modal.querySelector('button[type="submit"]').click();
      await waitFor(() => Store.data.transfers.length === beforeTransfers + 1 && !document.querySelector('.modal-overlay'), '保存调拨单');
      clickEl(document.querySelector('[data-act="new-count"]'), '库存盘点');
      const countModal = await waitFor(() => document.querySelector('.modal-overlay .modal'), '盘点弹窗');
      check(countModal.querySelector('.modal-title').textContent.indexOf('库存盘点') >= 0, '盘点弹窗标题');
      check(countModal.querySelectorAll('tbody tr').length >= 9, '盘点应列出商品');
      countModal.querySelector('.modal-x').click();
      await waitNoModal();
    });

    await step('生产管理：新建 BOM 并出现在工单选项', async () => {
      await go('production');
      clickEl(document.querySelector('[data-act="tab"][data-tab="boms"]'), 'BOM 页签');
      await waitFor(() => document.querySelector('[data-act="new-bom"]'), '新建 BOM 按钮');
      const before = Store.data.boms.length;
      clickEl(document.querySelector('[data-act="new-bom"]'), '新建 BOM');
      const modal = await waitFor(() => document.querySelector('.modal-overlay .modal'), 'BOM 弹窗');
      const prodSel = modal.querySelector('select[name="productId"]');
      const productId = Array.from(prodSel.options).map((o) => o.value).find((v) => v);
      check(!!productId, '应存在可新建 BOM 的成品/商品');
      choose(prodSel, productId);
      choose(modal.querySelector('select.line-material'), 'p_rm_shell');
      setInput(modal.querySelector('input.line-qty'), '1');
      modal.querySelector('button[type="submit"]').click();
      await waitFor(() => Store.data.boms.length === before + 1 && !document.querySelector('.modal-overlay'), '保存 BOM');
      clickEl(document.querySelector('[data-act="tab"][data-tab="orders"]'), '生产工单页签');
      await waitFor(() => document.querySelector('[data-act="new-order"]'), '新建生产工单按钮');
      clickEl(document.querySelector('[data-act="new-order"]'), '新建生产工单');
      const orderModal = await waitFor(() => document.querySelector('.modal-overlay .modal'), '生产工单弹窗');
      const opts = Array.from(orderModal.querySelector('select[name="productId"]').options).map((o) => o.value);
      check(opts.indexOf(productId) >= 0, '新 BOM 商品应出现在生产工单选项中');
      orderModal.querySelector('.modal-x').click();
      await waitNoModal();
    });

    await step('财务手工凭证：新增与删除', async () => {
      await go('finance');
      const before = Store.data.journals.length;
      clickEl(document.querySelector('[data-act="new-voucher"]'), '新增凭证');
      const modal = await waitFor(() => document.querySelector('.modal-overlay .modal'), '凭证弹窗');
      setInput(modal.querySelector('input[name="memo"]'), 'UI测试凭证');
      const rows = modal.querySelectorAll('tbody tr');
      choose(rows[0].querySelector('.v-account'), '1002');
      setInput(rows[0].querySelector('.v-debit'), '100');
      choose(rows[1].querySelector('.v-account'), '4001');
      setInput(rows[1].querySelector('.v-credit'), '100');
      modal.querySelector('button[type="submit"]').click();
      const jr = await waitFor(() => {
        const j = Store.data.journals.find((x) => x.memo === 'UI测试凭证');
        return j && !document.querySelector('.modal-overlay') ? j : null;
      }, '保存凭证');
      check(Store.data.journals.length === before + 1, '凭证数量应增加 1');
      await waitFor(() => document.querySelector('[data-act="delete-voucher"][data-id="' + jr.id + '"]'), '删除凭证按钮');
      document.querySelector('[data-act="delete-voucher"][data-id="' + jr.id + '"]').click();
      const ok = await waitFor(() => document.querySelector('.modal-overlay [data-ok]'), '删除确认');
      ok.click();
      await waitFor(() => !Store.data.journals.some((x) => x.id === jr.id) && !document.querySelector('.modal-overlay'), '删除凭证');
    });

    await step('系统设置：新增/删除用户', async () => {
      await go('settings');
      clickEl(document.querySelector('[data-act="tab"][data-tab="users"]'), '用户管理页签');
      await waitFor(() => document.querySelector('[data-act="new-user"]'), '新增用户按钮');
      clickEl(document.querySelector('[data-act="new-user"]'), '新增用户');
      const modal = await waitFor(() => document.querySelector('.modal-overlay .modal'), '用户弹窗');
      setInput(modal.querySelector('input[name="name"]'), 'UI测试用户');
      setInput(modal.querySelector('input[name="account"]'), 'uitest');
      setInput(modal.querySelector('input[name="password"]'), '123456');
      choose(modal.querySelector('select[name="roleId"]'), 'r_sales');
      setInput(modal.querySelector('input[name="dept"]'), '测试部');
      modal.querySelector('button[type="submit"]').click();
      const user = await waitFor(() => {
        const u = Store.meta.users.find((x) => x.account === 'uitest');
        return u && !document.querySelector('.modal-overlay') ? u : null;
      }, '保存用户');
      check(user.roleId === 'r_sales', '用户角色应正确');
      await waitFor(() => document.querySelector('[data-act="delete-user"][data-id="' + user.id + '"]'), '删除用户按钮');
      document.querySelector('[data-act="delete-user"][data-id="' + user.id + '"]').click();
      const ok = await waitFor(() => document.querySelector('.modal-overlay [data-ok]'), '删除用户确认');
      ok.click();
      await waitFor(() => !Store.meta.users.some((x) => x.id === user.id) && !document.querySelector('.modal-overlay'), '删除用户');
    });

    await step('系统设置：新增/删除角色与权限勾选', async () => {
      await go('settings');
      clickEl(document.querySelector('[data-act="tab"][data-tab="roles"]'), '角色权限页签');
      await waitFor(() => document.querySelector('[data-act="new-role"]'), '新增角色按钮');
      clickEl(document.querySelector('[data-act="new-role"]'), '新增角色');
      const modal = await waitFor(() => document.querySelector('.modal-overlay .modal'), '角色弹窗');
      setInput(modal.querySelector('input[name="name"]'), 'UI测试角色');
      setInput(modal.querySelector('input[name="desc"]'), '自动化测试角色');
      const dash = modal.querySelector('input[name="modules"][value="dashboard"]');
      check(!!dash, '应存在 dashboard 权限复选框');
      dash.checked = true; dash.dispatchEvent(new Event('change', { bubbles: true }));
      modal.querySelector('button[type="submit"]').click();
      const role = await waitFor(() => {
        const r = Store.meta.roles.find((x) => x.name === 'UI测试角色');
        return r && !document.querySelector('.modal-overlay') ? r : null;
      }, '保存角色');
      check(role.modules.indexOf('dashboard') >= 0, '角色应包含 dashboard 权限');
      await waitFor(() => document.querySelector('[data-act="delete-role"][data-id="' + role.id + '"]'), '删除角色按钮');
      document.querySelector('[data-act="delete-role"][data-id="' + role.id + '"]').click();
      const ok = await waitFor(() => document.querySelector('.modal-overlay [data-ok]'), '删除角色确认');
      ok.click();
      await waitFor(() => !Store.meta.roles.some((x) => x.id === role.id) && !document.querySelector('.modal-overlay'), '删除角色');
    });

    await step('各模块页签渲染检查', async () => {
      const tabMap = {
        sales: ['orders', 'quotes', 'afterSales'],
        inventory: ['overview', 'movements', 'transfers', 'counts', 'alerts'],
        production: ['orders', 'boms', 'mrp'],
        finance: ['vouchers', 'trial', 'profit', 'balance', 'arap', 'payments', 'expenses'],
        hr: ['employees', 'attendance', 'payroll'],
        oa: ['approvals', 'announcements', 'tasks', 'events'],
        master: ['customers', 'suppliers', 'products', 'warehouses'],
        settings: ['company', 'users', 'roles', 'companies', 'data', 'logs']
      };
      for (const moduleId of Object.keys(tabMap)) {
        await go(moduleId);
        for (const tabId of tabMap[moduleId]) {
          const btn = await waitFor(() => document.querySelector('#view [data-act="tab"][data-tab="' + tabId + '"]'), '页签按钮 ' + moduleId + ':' + tabId);
          clickEl(btn, '页签 ' + moduleId + ':' + tabId);
          await waitFor(() => {
            const view = document.querySelector('#view');
            const active = document.querySelector('#view .tab.active');
            return view && active && active.dataset.tab === tabId && view.textContent.indexOf('页面渲染出错') < 0;
          }, '页签渲染 ' + moduleId + ':' + tabId);
        }
      }
    });

    await step('基础资料 CSV 导入', async () => {
      await go('master');
      clickEl(document.querySelector('[data-act="tab"][data-tab="customers"]'), '客户页签');
      await waitFor(() => document.querySelector('[data-act="import-entity"]'), '导入按钮');
      const originalPick = XF.ui.pickFile;
      XF.ui.pickFile = async function () {
        const csv = '客户编码,客户名称,联系人,电话,邮箱,地址,信用额度,账期天数,状态,备注\r\nC900,导入客户,张三,13800000000,zhang@example.com,上海市浦东新区,100000,30,启用,CSV导入\r\n';
        return new File([csv], 'customers.csv', { type: 'text/csv' });
      };
      try {
        clickEl(document.querySelector('[data-act="import-entity"]'), '导入按钮');
        const modal = await waitFor(() => document.querySelector('.modal-overlay .modal'), '导入弹窗');
        modal.querySelector('[data-choose]').click();
        const imported = await waitFor(() => {
          const c = Store.data.customers.find((x) => x.code === 'C900');
          return c && !document.querySelector('.modal-overlay') ? c : null;
        }, 'CSV 导入客户');
        check(imported && imported.name === '导入客户', '导入客户名称应正确');
        check(imported.dueDays === 30, '导入账期应正确');
      } finally {
        XF.ui.pickFile = originalPick;
      }
    });

    await step('全局搜索与通知菜单', async () => {
      cleanup();
      const input = document.querySelector('#global-search');
      setInput(input, '天成');
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      await waitFor(() => document.querySelector('.modal-overlay .search-result'), '搜索结果弹窗');
      check(document.querySelectorAll('.modal-overlay .search-result').length > 0, '应找到搜索匹配项');
      document.querySelector('.modal-overlay .modal-x').click();
      await waitNoModal();
      clickEl(document.querySelector('[data-top="notify"]'), '通知按钮');
      await waitFor(() => document.querySelector('#notify-menu.open'), '通知菜单');
      check(document.querySelectorAll('#notify-menu .notify-item').length > 0, '通知列表非空');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await waitFor(() => !document.querySelector('#notify-menu.open'), '关闭通知菜单');
    });

    await step('新建账套与切换账套', async () => {
      await go('settings');
      clickEl(document.querySelector('[data-act="tab"][data-tab="companies"]'), '账套管理页签');
      await waitFor(() => document.querySelector('[data-act="new-company"]'), '新建账套按钮');
      clickEl(document.querySelector('[data-act="new-company"]'), '新建账套');
      const modal = await waitFor(() => document.querySelector('.modal-overlay .modal'), '新建账套弹窗');
      setInput(modal.querySelector('input[name="name"]'), 'UI测试账套');
      modal.querySelector('button[type="submit"]').click();
      const comp = await waitFor(() => {
        const c = Store.meta.companies.find((x) => x.name === 'UI测试账套');
        return c && !document.querySelector('.modal-overlay') ? c : null;
      }, '创建账套');
      await waitFor(() => document.querySelector('[data-act="switch-company"][data-id="' + comp.id + '"]'), '切换账套按钮');
      document.querySelector('[data-act="switch-company"][data-id="' + comp.id + '"]').click();
      const ok = await waitFor(() => document.querySelector('.modal-overlay [data-ok]'), '切换账套确认');
      ok.click();
      await waitFor(() => Store.data.company.id === comp.id && !!document.querySelector('#company-switch-select'), '切换到新账套');
      check(Store.data.customers.length === 0, '新账套不应包含演示客户');
      choose(document.querySelector('#company-switch-select'), 'demo');
      await waitFor(() => Store.data.company.id === 'demo', '切回演示账套');
      check(Store.data.customers.length > 0, '演示账套应恢复原客户数据');
    });

    await step('退出登录、角色权限隔离与重新登录', async () => {
      clickEl(document.querySelector('[data-top="user"]'), '用户菜单');
      await waitFor(() => document.querySelector('#user-menu.open'), '用户菜单打开');
      clickEl(document.querySelector('[data-top="logout"]'), '退出登录');
      await waitFor(() => document.querySelector('#login-form'), '登录页');
      setInput(document.querySelector('#login-account'), 'sales');
      setInput(document.querySelector('#login-password'), '123456');
      document.querySelector('#login-form button[type="submit"]').click();
      await waitFor(() => document.querySelector('#app-shell') && Store.currentUser() && Store.currentUser().account === 'sales', '销售账号登录');
      check(!document.querySelector('#sidebar-nav a[href="#/settings"]'), '销售角色不应看到系统设置导航');
      XF.app.navigate('settings');
      await waitFor(() => document.querySelector('#view .forbidden'), '权限拦截页面');
      check(document.querySelector('#view').textContent.indexOf('没有访问权限') >= 0, '应显示没有访问权限');
      clickEl(document.querySelector('[data-top="user"]'), '用户菜单');
      await waitFor(() => document.querySelector('#user-menu.open'), '用户菜单打开');
      clickEl(document.querySelector('[data-top="logout"]'), '退出登录');
      await waitFor(() => document.querySelector('#login-form'), '登录页');
      setInput(document.querySelector('#login-account'), 'admin');
      setInput(document.querySelector('#login-password'), '123456');
      document.querySelector('#login-form button[type="submit"]').click();
      await waitFor(() => document.querySelector('#app-shell') && Store.currentUser() && Store.currentUser().account === 'admin', '管理员重新登录');
    });
  }

  window.addEventListener('load', async () => {
    try {
      await run();
    } catch (err) {
      results.failed++;
      results.tests.push({ name: '测试运行器异常', ok: false, error: err && err.message ? err.message : String(err) });
    }
    finish();
  });
})();
