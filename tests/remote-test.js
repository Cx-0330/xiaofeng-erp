/* 晓枫 ERP · 数据库联动测试（在真实后端上运行） */
(function () {
  'use strict';
  const results = { passed: 0, failed: 0, tests: [], consoleErrors: [] };
  window.addEventListener('error', function (e) { results.consoleErrors.push('window.error: ' + (e.message || '')); });
  window.addEventListener('unhandledrejection', function (e) {
    results.consoleErrors.push('unhandledrejection: ' + (e.reason && e.reason.message ? e.reason.message : String(e.reason)));
  });

  function check(condition, message, detail) {
    if (condition) {
      results.passed++;
      results.tests.push({ name: message, ok: true });
    } else {
      results.failed++;
      results.tests.push({ name: message, ok: false, detail: detail || '' });
    }
    return condition;
  }

  function finish() {
    const out = document.getElementById('remote-test-output');
    if (out) out.textContent = JSON.stringify(results, null, 2);
    document.title = results.failed ? 'REMOTE TEST FAIL' : 'REMOTE TEST PASS';
    document.body.setAttribute('data-test-done', '1');
    window.__REMOTE_TEST__ = results;
  }

  window.addEventListener('load', function () {
    const XF = window.XF;
    const Store = XF.Store;
    let adminBoot = null;
    let testUserId = null;
    let testAccount = null;
    let testCustomerId = null;
    try {
      check(!!XF.api, 'API 适配层已加载');
      adminBoot = XF.api.login('admin', '123456');
      check(adminBoot && adminBoot.authenticated && adminBoot.meta.currentUserId === 'u_admin', 'API 使用 admin 登录成功');
      Store.remoteMode = true;
      Store.applyBootstrap(adminBoot);
      check(Store.data && Store.data.company && Store.data.company.id === 'demo', '账套数据从 MySQL 加载成功');
      check(Store.data.employees.length > 0 && Store.data.customers.length > 0, '演示业务数据非空');

      const legacyMeta = XF.util.clone(Store.meta);
      const legacyData = XF.util.clone(Store.data);
      XF.storage.set('xiaofeng_erp_meta_v1', legacyMeta);
      XF.storage.set('xiaofeng_erp_data_v1_demo', legacyData);
      const legacy = Store.legacyLocalData();
      check(legacy && legacy.data && legacy.data.demo && legacy.data.demo.company.id === 'demo', '旧版 localStorage 数据结构可识别');
      Store.clearLegacyLocalData();
      check(!XF.storage.get('xiaofeng_erp_meta_v1', null) && !XF.storage.get('xiaofeng_erp_data_v1_demo', null), '旧版 localStorage 数据可清除');

      testCustomerId = 'c_remote_test_' + Date.now();
      Store.data.customers.push({
        id: testCustomerId, code: 'RMTEST', name: '数据库联动测试客户', contact: '测试',
        phone: '13800000000', email: 'remote@test.example', address: '', creditLimit: 0,
        dueDays: 30, status: '启用', note: 'remote test', createdAt: XF.util.nowStr()
      });
      Store.save();
      let persisted = XF.api.bootstrap();
      check(persisted.companyData.demo.customers.some(function (c) { return c.id === testCustomerId; }), '新增客户已写入 MySQL');
      Store.data.customers = Store.data.customers.filter(function (c) { return c.id !== testCustomerId; });
      Store.save();
      persisted = XF.api.bootstrap();
      check(!persisted.companyData.demo.customers.some(function (c) { return c.id === testCustomerId; }), '删除客户已同步到 MySQL');
      testCustomerId = null;

      testAccount = 'remote_test_' + Date.now();
      testUserId = 'u_remote_test_' + Date.now();
      Store.meta.users.push({
        id: testUserId, name: '数据库测试用户', account: testAccount, password: 'TestPass123',
        roleId: 'r_employee', dept: '测试部', status: '启用', createdAt: XF.util.nowStr()
      });
      Store.save();
      check(!Store.meta.users.some(function (u) { return u.id === testUserId && u.password; }), '保存后前端 Meta 不再保留明文密码');
      const userBoot = XF.api.login(testAccount, 'TestPass123');
      check(userBoot && userBoot.meta.currentUserId === testUserId, '新建用户密码已哈希且可用新密码登录');

      XF.api.changePassword('TestPass123', 'NewPass123');
      check(true, '当前用户修改密码接口成功');
      XF.api.logout();
      let oldPasswordRejected = false;
      try { XF.api.login(testAccount, 'TestPass123'); } catch (e) { oldPasswordRejected = true; }
      check(oldPasswordRejected, '修改密码后旧密码不能登录');
      const newPassBoot = XF.api.login(testAccount, 'NewPass123');
      check(newPassBoot && newPassBoot.meta.currentUserId === testUserId, '新密码可登录');
      XF.api.logout();

      const back = XF.api.login('admin', '123456');
      Store.applyBootstrap(back);
      check(Store.currentUser() && Store.currentUser().account === 'admin', '测试后切回 admin');
      Store.meta.users = Store.meta.users.filter(function (u) { return u.id !== testUserId; });
      Store.save();
      check(!XF.api.bootstrap().meta.users.some(function (u) { return u.id === testUserId; }), '测试用户已从 MySQL 删除');
      testUserId = null;

      const emp = Store.data.employees.find(function (e) { return e.code && e.userId; });
      if (check(!!emp, '存在可用于工号登录的员工')) {
        const codeBoot = XF.api.login(emp.code, '123456');
        check(codeBoot && codeBoot.authenticated && codeBoot.meta.currentUserId === emp.userId, '员工工号登录成功');
        XF.api.login('admin', '123456');
      }
    } catch (err) {
      results.failed++;
      results.tests.push({ name: '数据库联动测试异常', ok: false, error: err && err.message ? err.message : String(err) });
    } finally {
      // 清理测试可能留下的会话和数据，尽量不污染业务库
      try {
        if (testCustomerId) {
          const b = XF.api.login('admin', '123456');
          Store.applyBootstrap(b);
          Store.data.customers = Store.data.customers.filter(function (c) { return c.id !== testCustomerId; });
          Store.save();
        }
        if (testUserId) {
          const b = XF.api.login('admin', '123456');
          Store.applyBootstrap(b);
          Store.meta.users = Store.meta.users.filter(function (u) { return u.id !== testUserId; });
          Store.save();
        }
      } catch (e) {
        results.consoleErrors.push('cleanup: ' + (e.message || String(e)));
      }
      finish();
    }
  });
})();
