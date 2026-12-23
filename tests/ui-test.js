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

    async function logoutToLogin() {
      clickEl(document.querySelector('[data-top="user"]'), '用户菜单');
      await waitFor(() => document.querySelector('#user-menu.open'), '用户菜单打开');
      clickEl(document.querySelector('[data-top="logout"]'), '退出登录');
      await waitFor(() => document.querySelector('#login-form'), '登录页');
    }
    async function loginAs(account, password) {
      setInput(document.querySelector('#login-account'), account);
      setInput(document.querySelector('#login-password'), password);
      document.querySelector('#login-form button[type="submit"]').click();
      await waitFor(() => document.querySelector('#app-shell') && Store.currentUser() && Store.currentUser().account === account, '登录账号 ' + account);
    }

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

    await step('人事工资：新增员工时部门与职位从已有选项中下拉选择', async () => {
      await go('hr');
      clickEl(document.querySelector('[data-act="tab"][data-tab="employees"]'), '员工档案页签');
      await waitFor(() => document.querySelector('[data-act="new-employee"]'), '新增员工按钮');
      const before = Store.data.employees.length;
      clickEl(document.querySelector('[data-act="new-employee"]'), '新增员工');
      const modal = await waitFor(() => document.querySelector('.modal-overlay .modal'), '员工弹窗');
      const deptSel = modal.querySelector('select[name="departmentId"]');
      const posSel = modal.querySelector('select[name="positionId"]');
      check(!!deptSel && deptSel.tagName === 'SELECT', '部门必须是下拉选择框，不能是文本输入');
      check(!!posSel && posSel.tagName === 'SELECT', '职位必须是下拉选择框，不能是文本输入');
      const deptOptions = Array.from(deptSel.options).map((o) => o.value);
      check(deptOptions.indexOf('dept_sales') >= 0 && deptOptions.indexOf('dept_prod') >= 0, '部门选项应包含已有部门');
      setInput(modal.querySelector('input[name="code"]'), 'A001');
      setInput(modal.querySelector('input[name="name"]'), 'UI测试员工');
      choose(deptSel, 'dept_prod');
      await waitFor(() => posSel.querySelector('option[value="pos_prod_operator"]'), '部门变化后职位选项联动');
      const posOptions = Array.from(posSel.options).map((o) => o.value);
      check(posOptions.indexOf('pos_prod_manager') >= 0 && posOptions.indexOf('pos_prod_operator') >= 0, '职位选项应包含该部门已有岗位');
      check(posOptions.indexOf('pos_fin_accountant') < 0, '职位选项应只显示当前部门岗位');
      choose(posSel, 'pos_prod_operator');
      const employeeForm = modal.querySelector('form');
      const phoneInput = modal.querySelector('input[name="phone"]');
      const emailInput = modal.querySelector('input[name="email"]');
      check(!!phoneInput && phoneInput.type === 'tel', '手机号输入框应使用 tel 类型');
      check(phoneInput.getAttribute('minlength') === '11' && phoneInput.getAttribute('maxlength') === '11', '手机号应限定为 11 位');
      check(phoneInput.getAttribute('pattern') === XF.CONTACT_RULES.phonePattern, '手机号应应用 11 位大陆手机号格式');
      check(!!emailInput && emailInput.type === 'email', '邮箱输入框应使用 email 类型');
      check(emailInput.getAttribute('minlength') === '6' && emailInput.getAttribute('maxlength') === '100', '邮箱应限定为 6-100 位');
      check(emailInput.getAttribute('pattern') === XF.CONTACT_RULES.emailPattern, '邮箱应应用邮箱格式规则');
      setInput(phoneInput, '1380000');
      setInput(emailInput, 'bad');
      check(!employeeForm.checkValidity(), '手机号或邮箱不合法时表单校验不应通过');
      check(phoneInput.validity.tooShort || phoneInput.validity.patternMismatch, '过短的手机号应触发原生校验');
      check(emailInput.validity.typeMismatch || emailInput.validity.patternMismatch, '非法邮箱应触发原生校验');
      setInput(phoneInput, '13812345678');
      setInput(emailInput, 'chen@xiaofeng');
      check(!employeeForm.checkValidity(), '缺少顶级域名的邮箱不应通过校验');
      setInput(emailInput, 'ui.test@example.com');
      check(employeeForm.checkValidity(), '合法手机号和邮箱应通过表单校验');
      const loginToggle = modal.querySelector('input[name="loginEnabled"]');
      check(!!loginToggle && loginToggle.checked, '新员工默认应启用登录账号');
      loginToggle.checked = false; loginToggle.dispatchEvent(new Event('change', { bubbles: true }));
      await waitFor(() => modal.querySelector('input[name="loginAccount"]').closest('.field').style.display === 'none', '关闭登录后应隐藏登录字段');
      modal.querySelector('button[type="submit"]').click();
      const emp = await waitFor(() => {
        const e = Store.data.employees.find((x) => x.name === 'UI测试员工');
        return e && !document.querySelector('.modal-overlay') ? e : null;
      }, '保存员工');
      check(emp.departmentId === 'dept_prod' && emp.positionId === 'pos_prod_operator', '员工部门/职位 ID 应正确保存');
      check(emp.dept === '生产部' && emp.position === '操作工' && emp.level === '操作层', '员工部门/职位/职级应联动保存');
      check(emp.phone === '13812345678' && emp.email === 'ui.test@example.com', '合法手机号和邮箱应保存');
      check(Store.data.employees.length === before + 1, '员工数量应增加 1');
      const displayedCodes = $$('#hr-employee-table tbody tr[data-search] > td:first-child .cell-sub').map((el) => el.textContent.trim());
      check(displayedCodes[0] === 'A001', '工号首字母较小的员工应排在最前');
      check(displayedCodes.join(',') === displayedCodes.slice().sort(XF.util.compareEmployeeCode).join(','), '员工档案应按工号首字母和数字排序');
      await waitFor(() => document.querySelector('[data-act="delete-employee"][data-id="' + emp.id + '"]'), '删除员工按钮');
      document.querySelector('[data-act="delete-employee"][data-id="' + emp.id + '"]').click();
      const ok = await waitFor(() => document.querySelector('.modal-overlay [data-ok]'), '删除员工确认');
      ok.click();
      await waitFor(() => !Store.data.employees.some((x) => x.id === emp.id) && !document.querySelector('.modal-overlay'), '删除测试员工');
    });

    await step('组织架构：新增/删除部门与岗位', async () => {
      await go('hr');
      clickEl(document.querySelector('[data-act="tab"][data-tab="organization"]'), '组织架构页签');
      await waitFor(() => document.querySelector('[data-act="new-department"]'), '新增部门按钮');
      clickEl(document.querySelector('[data-act="new-department"]'), '新增部门');
      const deptModal = await waitFor(() => document.querySelector('.modal-overlay .modal'), '部门弹窗');
      setInput(deptModal.querySelector('input[name="name"]'), 'UI测试部');
      deptModal.querySelector('button[type="submit"]').click();
      const dep = await waitFor(() => {
        const x = Store.data.departments.find((d) => d.name === 'UI测试部');
        return x && !document.querySelector('.modal-overlay') ? x : null;
      }, '新增部门');
      await waitFor(() => document.querySelector('[data-act="new-position"]'), '新增岗位按钮');
      clickEl(document.querySelector('[data-act="new-position"]'), '新增岗位');
      const posModal = await waitFor(() => document.querySelector('.modal-overlay .modal'), '岗位弹窗');
      choose(posModal.querySelector('select[name="departmentId"]'), dep.id);
      setInput(posModal.querySelector('input[name="name"]'), 'UI测试岗');
      choose(posModal.querySelector('select[name="level"]'), '执行层');
      posModal.querySelector('button[type="submit"]').click();
      const pos = await waitFor(() => {
        const x = Store.data.positions.find((p) => p.name === 'UI测试岗' && p.departmentId === dep.id);
        return x && !document.querySelector('.modal-overlay') ? x : null;
      }, '新增岗位');
      check(pos.departmentId === dep.id && pos.level === '执行层', '新增岗位应归属正确部门');
      await waitFor(() => document.querySelector('[data-act="delete-position"][data-id="' + pos.id + '"]'), '删除岗位按钮');
      document.querySelector('[data-act="delete-position"][data-id="' + pos.id + '"]').click();
      let ok = await waitFor(() => document.querySelector('.modal-overlay [data-ok]'), '删除岗位确认');
      ok.click();
      await waitFor(() => !Store.data.positions.some((x) => x.id === pos.id) && !document.querySelector('.modal-overlay'), '删除岗位');
      await waitFor(() => document.querySelector('[data-act="delete-department"][data-id="' + dep.id + '"]'), '删除部门按钮');
      document.querySelector('[data-act="delete-department"][data-id="' + dep.id + '"]').click();
      ok = await waitFor(() => document.querySelector('.modal-overlay [data-ok]'), '删除部门确认');
      ok.click();
      await waitFor(() => !Store.data.departments.some((x) => x.id === dep.id) && !document.querySelector('.modal-overlay'), '删除部门');
    });

    await step('各模块页签渲染检查', async () => {
      const tabMap = {
        sales: ['orders', 'quotes', 'afterSales'],
        inventory: ['overview', 'movements', 'transfers', 'counts', 'alerts'],
        production: ['orders', 'boms', 'mrp'],
        finance: ['vouchers', 'trial', 'profit', 'balance', 'arap', 'payments', 'expenses'],
        hr: ['employees', 'organization', 'payroll'],
        attendance: ['mine', 'manage'],
        oa: ['approvals', 'matrix', 'announcements', 'tasks', 'events'],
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
      const badge = document.querySelector('#notify-badge');
      check(badge && !badge.hidden, '通知红点初始应显示');
      check(Store.notifications().some((n) => !n.read), '通知初始应包含未读项');
      clickEl(document.querySelector('[data-top="notify"]'), '通知按钮');
      await waitFor(() => document.querySelector('#notify-menu.open'), '通知菜单');
      await waitFor(() => document.querySelector('#notify-badge').hidden, '查看消息后通知红点消失');
      check(document.querySelectorAll('#notify-menu .notify-item').length > 0, '通知列表非空');
      check(Store.notifications().every((n) => n.read), '查看后全部通知应标记为已读');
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

    await step('新员工登录：账号开通、账号登录与修改密码', async () => {
      await go('hr');
      clickEl(document.querySelector('[data-act="tab"][data-tab="employees"]'), '员工档案页签');
      await waitFor(() => document.querySelector('[data-act="new-employee"]'), '新增员工按钮');
      clickEl(document.querySelector('[data-act="new-employee"]'), '新增员工');
      const modal = await waitFor(() => document.querySelector('.modal-overlay .modal'), '员工弹窗');
      setInput(modal.querySelector('input[name="code"]'), 'E900');
      setInput(modal.querySelector('input[name="name"]'), 'UI测试登录员工');
      choose(modal.querySelector('select[name="departmentId"]'), 'dept_sales');
      const posSel = modal.querySelector('select[name="positionId"]');
      await waitFor(() => posSel.querySelector('option[value="pos_sales_rep"]'), '销售部职位联动');
      choose(posSel, 'pos_sales_rep');
      check(modal.querySelector('input[name="loginEnabled"]').checked, '新员工应默认启用登录账号');
      setInput(modal.querySelector('input[name="loginAccount"]'), 'uitest_login');
      setInput(modal.querySelector('input[name="loginPassword"]'), 'uitest123');
      check(modal.querySelector('select[name="roleId"]').value === 'r_sales', '销售岗位默认角色应为销售经理');
      modal.querySelector('button[type="submit"]').click();
      const credential = await waitFor(() => document.querySelector('.modal-overlay [data-login-credential]'), '登录账号凭证弹窗');
      check(credential.textContent.indexOf('uitest_login') >= 0 && credential.textContent.indexOf('uitest123') >= 0, '凭证弹窗应显示账号和初始密码');
      const emp = await waitFor(() => Store.data.employees.find((x) => x.code === 'E900'), '员工已保存');
      const user = Store.meta.users.find((x) => x.account === 'uitest_login');
      check(!!user && user.employeeId === emp.id && emp.userId === user.id, '员工与登录账号应互相关联');
      check(user.roleId === 'r_sales' && user.status === '启用', '登录账号角色和状态应正确');
      document.querySelector('.modal-overlay .modal-x').click();
      await waitNoModal();
      clickEl(document.querySelector('[data-top="user"]'), '用户菜单');
      await waitFor(() => document.querySelector('#user-menu.open'), '用户菜单打开');
      clickEl(document.querySelector('[data-top="logout"]'), '退出登录');
      await waitFor(() => document.querySelector('#login-form'), '登录页');
      check(!!document.querySelector('.login-employee-hint'), '登录页应显示员工账号登录提示');
      setInput(document.querySelector('#login-account'), 'uitest_login');
      setInput(document.querySelector('#login-password'), 'uitest123');
      document.querySelector('#login-form button[type="submit"]').click();
      await waitFor(() => document.querySelector('#app-shell') && Store.currentUser() && Store.currentUser().account === 'uitest_login', '新员工账号登录');
      check(Store.can('sales') && !Store.can('settings'), '新员工登录后应按角色显示权限');
      check(document.querySelector('#app-shell').textContent.indexOf('UI测试登录员工') >= 0, '登录后应显示员工姓名');
      clickEl(document.querySelector('[data-top="user"]'), '用户菜单');
      await waitFor(() => document.querySelector('#user-menu.open'), '用户菜单打开');
      clickEl(document.querySelector('[data-top="change-password"]'), '修改密码');
      const pwdModal = await waitFor(() => document.querySelector('.modal-overlay .modal'), '修改密码弹窗');
      setInput(pwdModal.querySelector('input[name="oldPassword"]'), 'uitest123');
      setInput(pwdModal.querySelector('input[name="newPassword"]'), 'uitest456');
      setInput(pwdModal.querySelector('input[name="confirmPassword"]'), 'uitest456');
      pwdModal.querySelector('button[type="submit"]').click();
      await waitFor(() => !document.querySelector('.modal-overlay') && (Store.remoteMode || Store.meta.users.find((u) => u.account === 'uitest_login').password === 'uitest456'), '修改密码成功');
      clickEl(document.querySelector('[data-top="user"]'), '用户菜单');
      await waitFor(() => document.querySelector('#user-menu.open'), '用户菜单打开');
      clickEl(document.querySelector('[data-top="logout"]'), '退出登录');
      await waitFor(() => document.querySelector('#login-form'), '登录页');
      check(document.querySelector('#login-account').value === 'uitest_login', '登录页应记住上次登录账号');
      setInput(document.querySelector('#login-password'), 'uitest456');
      document.querySelector('#login-form button[type="submit"]').click();
      await waitFor(() => document.querySelector('#app-shell') && Store.currentUser() && Store.currentUser().account === 'uitest_login', '新密码登录');
      clickEl(document.querySelector('[data-top="user"]'), '用户菜单');
      await waitFor(() => document.querySelector('#user-menu.open'), '用户菜单打开');
      clickEl(document.querySelector('[data-top="logout"]'), '退出登录');
      await waitFor(() => document.querySelector('#login-form'), '登录页');
      setInput(document.querySelector('#login-account'), 'admin');
      setInput(document.querySelector('#login-password'), '123456');
      document.querySelector('#login-form button[type="submit"]').click();
      await waitFor(() => document.querySelector('#app-shell') && Store.currentUser() && Store.currentUser().account === 'admin', '管理员重新登录');
      await go('hr');
      clickEl(document.querySelector('[data-act="tab"][data-tab="employees"]'), '员工档案页签');
      await waitFor(() => document.querySelector('[data-act="delete-employee"][data-id="' + emp.id + '"]'), '删除测试员工按钮');
      document.querySelector('[data-act="delete-employee"][data-id="' + emp.id + '"]').click();
      let ok = await waitFor(() => document.querySelector('.modal-overlay [data-ok]'), '删除员工确认');
      ok.click();
      await waitFor(() => !Store.data.employees.some((x) => x.id === emp.id) && !document.querySelector('.modal-overlay'), '删除测试员工');
      check(!Store.meta.users.some((x) => x.id === user.id), '删除员工后应同时删除登录账号');
    });

    await step('考勤：本人查看与负责考勤岗位的全员修改权限', async () => {
      const currentMonth = XF.util.todayStr().slice(0, 7);
      const testDate = currentMonth + '-20';
      await go('attendance');
      check(Store.canManageAttendance(), '管理员应能管理考勤');
      check(!!document.querySelector('#view [data-act="tab"][data-tab="manage"].active'), '管理员默认应进入考勤管理');
      clickEl(document.querySelector('[data-act="new-attendance"]'), '登记考勤');
      let modal = await waitFor(() => document.querySelector('.modal-overlay .modal'), '考勤登记弹窗');
      setInput(modal.querySelector('input[name="date"]'), testDate);
      choose(modal.querySelector('select[name="employeeId"]'), 'e_lin');
      choose(modal.querySelector('select[name="status"]'), '迟到');
      setInput(modal.querySelector('input[name="overtimeHours"]'), '1');
      setInput(modal.querySelector('textarea[name="note"]'), 'UI考勤测试');
      modal.querySelector('button[type="submit"]').click();
      const record = await waitFor(() => {
        const a = Store.data.attendance.find((x) => x.employeeId === 'e_lin' && x.date === testDate);
        return a && !document.querySelector('.modal-overlay') ? a : null;
      }, '考勤记录保存');
      check(record.status === '迟到' && record.note === 'UI考勤测试', '考勤记录内容应正确');
      check(record.updatedBy === '陈晓枫' && !!record.updatedAt, '考勤记录应记录修改人和时间');
      await waitFor(() => document.querySelector('#view [data-act="edit-attendance"][data-id="' + record.id + '"]'), '编辑考勤按钮');
      document.querySelector('#view [data-act="edit-attendance"][data-id="' + record.id + '"]').click();
      modal = await waitFor(() => document.querySelector('.modal-overlay .modal'), '考勤编辑弹窗');
      choose(modal.querySelector('select[name="status"]'), '出差');
      setInput(modal.querySelector('textarea[name="note"]'), 'UI考勤测试-已修改');
      modal.querySelector('button[type="submit"]').click();
      await waitFor(() => !document.querySelector('.modal-overlay') && record.status === '出差' && record.note === 'UI考勤测试-已修改', '考勤记录修改');
      check(record.updatedBy === '陈晓枫', '修改人应为当前管理员');
      await waitFor(() => document.querySelector('#view').textContent.indexOf('UI考勤测试-已修改') >= 0, '考勤修改实时刷新到列表');
      await logoutToLogin();
      await loginAs('sales', '123456');
      await go('attendance');
      await waitFor(() => document.querySelector('#view .page-desc') && document.querySelector('#view .page-desc').textContent.indexOf('当前员工：林可') >= 0, '销售员工我的考勤');
      check(Store.canViewOwnAttendance() && !Store.canManageAttendance(), '销售员工只能查看本人考勤');
      check(!document.querySelector('#view [data-act="tab"][data-tab="manage"]'), '普通员工不应看到考勤管理页签');
      check(!document.querySelector('#view [data-act="new-attendance"]'), '普通员工不应看到登记考勤按钮');
      check(!document.querySelector('#view [data-act="edit-attendance"]'), '普通员工不应看到编辑考勤按钮');
      check(document.querySelector('#view').textContent.indexOf('UI考勤测试-已修改') >= 0, '员工端应看到最新修改记录');
      check(!!document.querySelector('#sidebar-nav a[href="#/attendance"]'), '需考勤员工应看到考勤入口');
      await logoutToLogin();
      await loginAs('hr', '123456');
      check(Store.canManageAttendance(), '行政专员岗位应拥有考勤管理权限');
      await go('attendance');
      check(!!document.querySelector('#view [data-act="tab"][data-tab="mine"]') && !!document.querySelector('#view [data-act="tab"][data-tab="manage"]'), '负责考勤岗位应同时看到我的考勤与考勤管理');
      await waitFor(() => document.querySelector('#view [data-act="edit-attendance"][data-id="' + record.id + '"]'), '负责人编辑考勤按钮');
      const hrRecord = Store.data.attendance.find((x) => x.id === record.id);
      document.querySelector('#view [data-act="edit-attendance"][data-id="' + record.id + '"]').click();
      modal = await waitFor(() => document.querySelector('.modal-overlay .modal'), '考勤编辑弹窗');
      choose(modal.querySelector('select[name="status"]'), '出勤');
      setInput(modal.querySelector('textarea[name="note"]'), 'UI考勤测试-负责人修改');
      modal.querySelector('button[type="submit"]').click();
      await waitFor(() => !document.querySelector('.modal-overlay') && hrRecord.status === '出勤' && hrRecord.note === 'UI考勤测试-负责人修改', '负责人修改考勤');
      check(hrRecord.updatedBy === '吴桐', '修改人应为行政专员吴桐');
      await waitFor(() => document.querySelector('#view').textContent.indexOf('UI考勤测试-负责人修改') >= 0, '负责人修改实时更新');
      await waitFor(() => document.querySelector('#view [data-act="delete-attendance"][data-id="' + record.id + '"]'), '删除考勤按钮');
      document.querySelector('#view [data-act="delete-attendance"][data-id="' + record.id + '"]').click();
      const ok = await waitFor(() => document.querySelector('.modal-overlay [data-ok]'), '删除考勤确认');
      ok.click();
      await waitFor(() => !Store.data.attendance.some((x) => x.id === record.id) && !document.querySelector('.modal-overlay'), '删除测试考勤');
      await logoutToLogin();
      await loginAs('admin', '123456');
    });

    await step('工作台按岗位画像与数据范围展示', async () => {
      await go('dashboard');
      let view = document.querySelector('#view');
      check(!!view.querySelector('[data-dashboard-template="executive"][data-dashboard-scope="company"]'), '管理员应看到经营总览 / 全公司');
      check(view.textContent.indexOf('经营总览') >= 0 && view.textContent.indexOf('全公司') >= 0, '管理员工作台应显示岗位画像与数据范围');
      check(view.textContent.indexOf('待我审批：') >= 0, '管理员工作台应显示待我审批');
      await logoutToLogin();
      await loginAs('sales', '123456');
      await go('dashboard');
      view = document.querySelector('#view');
      check(Store.dashboardProfile().template === 'sales' && Store.dashboardProfile().scope === 'department', '销售经理应解析为销售 / 本部门');
      check(!!view.querySelector('[data-dashboard-template="sales"][data-dashboard-scope="department"]'), '销售工作台应标识销售 / 本部门');
      check(view.textContent.indexOf('销售经理') >= 0 && view.textContent.indexOf('本部门') >= 0, '销售工作台应展示岗位与数据范围');
      check(view.textContent.indexOf('我发起的审批：') >= 0, '销售工作台应展示本人发起的审批');
      check(view.textContent.indexOf('本月净利润') < 0 && view.textContent.indexOf('应付账款') < 0, '销售工作台不应展示财务经营指标');
      check(view.textContent.indexOf('我的考勤') >= 0, '销售工作台应展示我的考勤');
      await logoutToLogin();
      await loginAs('warehouse', '123456');
      await go('dashboard');
      view = document.querySelector('#view');
      check(Store.dashboardProfile().template === 'warehouse' && Store.dashboardProfile().scope === 'company', '仓储主管应解析为仓储物流 / 全公司');
      check(!!view.querySelector('[data-dashboard-template="warehouse"][data-dashboard-scope="company"]'), '仓储工作台应标识仓储物流 / 全公司');
      check(view.textContent.indexOf('库存预警') >= 0 && view.textContent.indexOf('待入库') >= 0, '仓储工作台应展示库存预警和待入库');
      await logoutToLogin();
      await loginAs('finance', '123456');
      await go('dashboard');
      view = document.querySelector('#view');
      check(Store.dashboardProfile().template === 'finance' && Store.dashboardProfile().scope === 'company', '财务负责人应解析为财务 / 全公司');
      check(!!view.querySelector('[data-dashboard-template="finance"][data-dashboard-scope="company"]'), '财务工作台应标识财务 / 全公司');
      check(view.textContent.indexOf('应收') >= 0 && view.textContent.indexOf('应付') >= 0 && view.textContent.indexOf('本月净利润') >= 0, '财务工作台应展示应收应付与利润');
      await logoutToLogin();
      await loginAs('hr', '123456');
      await go('dashboard');
      view = document.querySelector('#view');
      check(Store.dashboardProfile().template === 'hr' && Store.dashboardProfile().scope === 'company', '行政专员应解析为人事行政 / 全公司');
      check(!!view.querySelector('[data-dashboard-template="hr"][data-dashboard-scope="company"]'), '人事工作台应标识人事行政 / 全公司');
      check(view.textContent.indexOf('今日考勤未登记') >= 0 && view.textContent.indexOf('考勤异常') >= 0, '人事工作台应展示考勤异常');
      await logoutToLogin();
      await loginAs('admin', '123456');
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
