/* 晓枫 ERP · 系统设置 */
(function () {
  'use strict';
  const XF = window.XF, Store = XF.Store, ui = XF.ui, util = XF.util;
  XF.pages = XF.pages || {};
  const DATA_PREFIX = 'xiaofeng_erp_data_v1_';
  const state = { tab: 'company' };
  const moduleNames = {};
  (XF.MODULES || []).forEach((m) => { moduleNames[m.id] = m.name; });

  function refresh(full) { if (XF.app && XF.app.refresh) XF.app.refresh(full); }
  function searchAttrs(parts, status) { return 'data-search="' + util.esc((parts || []).join(' ').toLowerCase()) + '" data-status="' + util.esc(status || '') + '"'; }
  function roleLabel(id) { return Store.roleName(id) || '—'; }
  function userRoleOptions() { return Store.meta.roles.map((r) => ({ value: r.id, label: r.name })); }

  /* ---------- 公司 ---------- */
  function openCompanyForm() {
    const c = Store.data.company;
    ui.openForm({
      title: '编辑公司信息', size: 'md',
      fields: [
        { name: 'name', label: '公司名称', type: 'text', required: true, span: 'full' },
        { name: 'taxRate', label: '默认税率（%）', type: 'number', required: true, min: 0, max: 100, step: 0.01 },
        { name: 'phone', label: '联系电话', type: 'text' },
        { name: 'email', label: '邮箱', type: 'text' },
        { name: 'address', label: '地址', type: 'text', span: 'full' }
      ],
      values: { name: c.name, taxRate: c.taxRate, phone: c.phone || '', email: c.email || '', address: c.address || '' },
      onSubmit(v) {
        if (!String(v.name || '').trim()) throw new Error('请输入公司名称');
        c.name = v.name.trim(); c.taxRate = util.round2(Number(v.taxRate) || 0); c.phone = v.phone || ''; c.email = v.email || ''; c.address = v.address || '';
        const comp = Store.meta.companies.find((x) => x.id === c.id); if (comp) comp.name = c.name;
        Store.log('修改公司信息', c.name);
        Store.save(); ui.toast('公司信息已更新', 'success'); refresh(true);
      }
    });
  }

  /* ---------- 用户 ---------- */
  function openUserForm(existing) {
    const roles = userRoleOptions();
    const fields = [
      { name: 'name', label: '姓名', type: 'text', required: true },
      { name: 'account', label: '登录账号', type: 'text', required: true },
      existing ? { name: 'password', label: '登录密码', type: 'password', help: '留空则不修改密码' } : { name: 'password', label: '登录密码', type: 'password', required: true },
      { name: 'roleId', label: '角色', type: 'select', required: true, options: roles },
      { name: 'dept', label: '部门', type: 'text' },
      { name: 'status', label: '状态', type: 'select', required: true, options: ['启用', '停用'] }
    ];
    ui.openForm({
      title: existing ? '编辑用户' : '新增用户', size: 'md', fields,
      values: existing ? { name: existing.name, account: existing.account, password: '', roleId: existing.roleId, dept: existing.dept || '', status: existing.status } : { name: '', account: '', password: '123456', roleId: (Store.meta.roles[0] || {}).id, dept: '', status: '启用' },
      onSubmit(v) {
        const me = Store.currentUser();
        if (!String(v.name || '').trim()) throw new Error('请输入姓名');
        const account = String(v.account || '').trim();
        if (!account) throw new Error('请输入登录账号');
        if (Store.meta.users.some((u) => u.account === account && (!existing || u.id !== existing.id))) throw new Error('登录账号已存在');
        if (existing && existing.id === (me && me.id)) {
          if (v.status !== '启用') throw new Error('不能停用当前登录账号');
          if (v.roleId !== existing.roleId) throw new Error('不能修改当前登录账号自己的角色');
        }
        if (!v.password && !existing) throw new Error('请输入登录密码');
        if (existing) {
          Object.assign(existing, { name: v.name.trim(), account, roleId: v.roleId, dept: v.dept || '', status: v.status });
          if (v.password) existing.password = v.password;
          Store.log('编辑用户', existing.name + ' · ' + existing.account);
        } else {
          Store.meta.users.push({ id: util.uid('user'), name: v.name.trim(), account, password: v.password, roleId: v.roleId, dept: v.dept || '', status: v.status, createdAt: util.nowStr() });
          Store.log('新增用户', v.name.trim() + ' · ' + account);
        }
        Store.save(); ui.toast(existing ? '用户已更新' : '用户已新增', 'success'); refresh(true);
      }
    });
  }

  function resetPassword(userId) {
    ui.run(async () => {
      const u = Store.meta.users.find((x) => x.id === userId); if (!u) return;
      const ok = await ui.confirm({ title: '重置密码', message: '将用户 <b>' + util.esc(u.name) + '</b> 的登录密码重置为 <b>123456</b>，确定吗？', confirmText: '重置密码', danger: true });
      if (!ok) return;
      u.password = '123456'; Store.log('重置密码', u.name + ' · ' + u.account); Store.save(); ui.toast('密码已重置为 123456', 'success'); refresh();
    });
  }

  /* ---------- 角色 ---------- */
  function openRoleForm(existing) {
    const isAdmin = existing && existing.modules.indexOf('*') >= 0;
    const roleModules = (XF.MODULES || []).filter((m) => !m.personal);
    const moduleOptions = roleModules.map((m) => ({ value: m.id, label: m.name }));
    const displayModules = existing ? (isAdmin ? roleModules.map((m) => m.id) : existing.modules) : [];
    const fields = [
      { name: 'name', label: '角色名称', type: 'text', required: true, span: 'full' },
      { name: 'desc', label: '角色说明', type: 'text', span: 'full' },
      { name: 'modules', label: '模块权限', type: 'checkboxes', options: moduleOptions, disabled: isAdmin, help: isAdmin ? '系统管理员拥有全部模块权限，不可取消' : '勾选该角色可以访问的功能模块' }
    ];
    ui.openForm({
      title: existing ? '编辑角色' : '新增角色', size: 'lg', fields,
      extraHtml: '<div class="report-note">「考勤」按岗位规则自动开放：需考勤岗位的员工可查看本人记录；负责考勤管理的岗位可维护全员考勤。该入口不在角色模块中配置。</div>',
      values: existing ? { name: existing.name, desc: existing.desc || '', modules: displayModules } : { name: '', desc: '', modules: [] },
      onSubmit(v) {
        if (!String(v.name || '').trim()) throw new Error('请输入角色名称');
        if (Store.meta.roles.some((r) => r.name === v.name.trim() && (!existing || r.id !== existing.id))) throw new Error('角色名称已存在');
        let modules = isAdmin ? ['*'] : (v.modules || []);
        if (!isAdmin && !modules.length) throw new Error('请至少选择一个模块权限');
        if (existing) {
          existing.name = v.name.trim(); existing.desc = v.desc || ''; existing.modules = modules;
          Store.log('编辑角色', existing.name);
        } else {
          Store.meta.roles.push({ id: util.uid('role'), name: v.name.trim(), desc: v.desc || '', modules, builtin: false });
          Store.log('新增角色', v.name.trim());
        }
        Store.save(); ui.toast('角色已保存', 'success'); refresh(true);
      }
    });
  }

  /* ---------- 公司 / 账套 ---------- */
  function companyCounts(id) {
    const d = id === Store.currentCompanyId() ? Store.data : (Store.remoteMode ? Store.companyData[id] : XF.storage.get(DATA_PREFIX + id, null));
    if (!d) return '—';
    return '客户 ' + (d.customers || []).length + ' · 商品 ' + (d.products || []).length + ' · 销售单 ' + (d.salesOrders || []).length + ' · 凭证 ' + (d.journals || []).length;
  }
  function openCompanyCreate() {
    ui.openForm({
      title: '新建公司 / 账套', size: 'md', submitText: '创建账套',
      extraHtml: '<div class="alert-box alert-info">' + ui.icon('info') + '新账套默认带标准会计科目表，不含业务数据；创建后可在账套列表中切换。</div>',
      fields: [{ name: 'name', label: '公司 / 账套名称', type: 'text', required: true, span: 'full' }],
      values: { name: '' },
      onSubmit(v) {
        const comp = Store.createCompany(v.name);
        Store.log('新建账套', comp.name);
        Store.save(); ui.toast('账套「' + comp.name + '」已创建', 'success'); refresh(true);
      }
    });
  }

  /* ---------- 数据 ---------- */
  function exportBackup() {
    const payload = Store.exportAll();
    const d = new Date();
    const stamp = util.iso(d).replace(/-/g, '') + '-' + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0');
    ui.downloadText('晓枫ERP备份-' + stamp + '.json', JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
    ui.toast('备份文件已生成', 'success');
  }
  function importBackup() {
    ui.run(async () => {
      const file = await ui.pickFile('.json,application/json');
      if (!file) return;
      const text = await ui.readTextFile(file);
      let payload;
      try { payload = JSON.parse(text); } catch (e) { throw new Error('JSON 文件解析失败'); }
      const ok = await ui.confirm({ title: '恢复备份', message: '恢复备份会<strong>覆盖当前全部账套与用户数据</strong>，且恢复后需要重新登录，确定继续吗？', confirmText: '确认恢复', danger: true });
      if (!ok) return;
      Store.importAll(payload);
      ui.toast('数据已恢复，正在重新加载…', 'success');
      setTimeout(() => { location.reload(); }, 700);
    });
  }
  function resetDemo() {
    ui.run(async () => {
      const ok = await ui.confirm({ title: '重置演示数据', message: '将清空<strong>演示账套</strong>「晓枫科技有限公司」并按初始模板重新生成 6 个月演示数据，其他账套不受影响。当前登录状态保留，确定继续吗？', confirmText: '重置演示数据', danger: true });
      if (!ok) return;
      Store.resetDemo();
      ui.toast('演示数据已重置', 'success');
      refresh(true);
    });
  }

  /* ---------- 页面 ---------- */
  XF.pages.settings = {
    render(root) {
      const me = Store.currentUser();
      const dataBytes = JSON.stringify(Store.data || {}).length;
      const stats = ui.stats([
        { label: '当前账套', value: util.esc(Store.data.company.name.replace(/有限公司$/, '')), foot: '<span class="muted">' + util.esc(Store.data.company.id) + '</span>', icon: 'building', tone: 'brand' },
        { label: '用户账号', value: Store.meta.users.length + ' <small>个</small>', foot: '<span class="muted">启用 ' + Store.meta.users.filter((u) => u.status === '启用').length + ' 个</span>', icon: 'user', tone: 'blue' },
        { label: '角色', value: Store.meta.roles.length + ' <small>个</small>', foot: '<span class="muted">含 ' + Store.meta.roles.filter((r) => r.modules.indexOf('*') >= 0).length + ' 个全权限角色</span>', icon: 'shield', tone: 'purple' },
        { label: '数据体积', value: util.fmtNum(dataBytes / 1024, 1) + ' <small>KB</small>', foot: '<span class="muted">' + Store.meta.companies.length + ' 个账套 · 操作日志 ' + Store.data.logs.length + ' 条</span>', icon: 'database', tone: 'green' }
      ]);

      const headerAction = state.tab === 'company' ? '<button class="btn btn-primary" data-act="edit-company">' + ui.icon('edit') + '编辑公司信息</button>'
        : state.tab === 'users' ? '<button class="btn btn-primary" data-act="new-user">' + ui.icon('plus') + '新增用户</button>'
          : state.tab === 'roles' ? '<button class="btn btn-primary" data-act="new-role">' + ui.icon('plus') + '新增角色</button>'
            : state.tab === 'companies' ? '<button class="btn btn-primary" data-act="new-company">' + ui.icon('plus') + '新建账套</button>'
              : '';

      const tabsHtml = ui.tabs([
        { id: 'company', label: '公司信息' },
        { id: 'users', label: '用户管理', count: Store.meta.users.length },
        { id: 'roles', label: '角色权限', count: Store.meta.roles.length },
        { id: 'companies', label: '账套管理', count: Store.meta.companies.length },
        { id: 'data', label: '数据备份' },
        { id: 'logs', label: '操作日志' }
      ], state.tab);

      let content = '';
      if (state.tab === 'company') {
        const c = Store.data.company;
        content = '<div class="grid grid-2">' +
          ui.card({ title: '公司档案', body: '<div class="detail-grid two-col">' +
            '<div><span>公司名称</span><b>' + util.esc(c.name) + '</b></div><div><span>默认税率</span><b>' + util.fmtNum(c.taxRate, 2) + '%</b></div>' +
            '<div><span>联系电话</span><b>' + util.esc(c.phone || '—') + '</b></div><div><span>邮箱</span><b>' + util.esc(c.email || '—') + '</b></div>' +
            '<div class="full"><span>地址</span><b>' + util.esc(c.address || '—') + '</b></div>' +
            '<div><span>创建时间</span><b>' + util.esc(c.createdAt || '—') + '</b></div><div><span>当前登录</span><b>' + util.esc(me ? me.name + '（' + roleLabel(me.roleId) + '）' : '—') + '</b></div>' +
            '</div>' }) +
          ui.card({ title: '账套说明', body: '<div class="info-list"><div><b>会计准则</b><span>内置标准会计科目、凭证、账簿与三大报表。</span></div><div><b>业务范围</b><span>销售、采购、库存、生产、财务、人事、协同办公。</span></div><div><b>数据存储</b><span>业务数据通过后端 API 写入 MySQL 数据库；可在「数据备份」中导出 JSON 备份。</span></div><div><b>权限模型</b><span>按角色控制模块访问，可在「角色权限」中自定义。</span></div></div>' }) +
          '</div>';
      } else if (state.tab === 'users') {
        const rows = Store.meta.users.map((u) => ({ u, emp: Store.employeeForUser(u), attrs: searchAttrs([u.name, u.account, roleLabel(u.roleId), u.dept, u.status, u.lastLoginAt || '', (Store.employeeForUser(u) || {}).name || ''], u.status) }));
        const columns = [
          { label: '姓名 / 账号', render: (x) => '<div class="cell-main">' + util.esc(x.u.name) + (x.emp ? ' <span class="tag tag-blue">员工</span>' : '') + (me && x.u.id === me.id ? ' <span class="tag tag-brand">当前</span>' : '') + '</div><div class="cell-sub">' + util.esc(x.u.account) + '</div>' },
          { label: '角色', render: (x) => util.esc(roleLabel(x.u.roleId)) },
          { label: '部门', render: (x) => util.esc(x.u.dept || '—') },
          { label: '状态 / 最近登录', render: (x) => '<div>' + ui.badge(x.u.status) + '</div><div class="cell-sub">' + (x.u.lastLoginAt ? '最近登录 ' + util.esc(String(x.u.lastLoginAt).slice(0, 16)) : '尚未登录') + '</div>' },
          { label: '创建时间', render: (x) => util.esc(String(x.u.createdAt || '').slice(0, 16)) },
          { label: '操作', align: 'actions', render: (x) => '<div class="row-actions">' + ui.actionBtn('编辑', 'edit-user', { id: x.u.id }, { icon: 'edit', iconOnly: true }) + ui.actionBtn('重置密码', 'reset-password', { id: x.u.id }, { icon: 'lock', iconOnly: true }) + ui.actionBtn('删除', 'delete-user', { id: x.u.id }, { icon: 'trash', iconOnly: true, danger: true }) + '</div>' }
        ];
        content = ui.card({ body: ui.toolbar(ui.filterInput('settings-users-table', '搜索姓名、账号、部门、员工…') + ui.filterSelect('settings-users-table', ['启用', '停用'], '全部状态') + '<span class="spacer"></span><button class="btn" data-act="export-users">' + ui.icon('download') + '导出</button>') + ui.table({ id: 'settings-users-table', columns, rows, rowAttrs: (x) => x.attrs, empty: '暂无用户' }) });
      } else if (state.tab === 'roles') {
        const rows = Store.meta.roles.map((r) => ({ r, attrs: searchAttrs([r.name, r.desc], '') }));
        const columns = [
          { label: '角色名称', render: (x) => '<div class="cell-main">' + util.esc(x.r.name) + '</div>' + (x.r.desc ? '<div class="cell-sub">' + util.esc(x.r.desc) + '</div>' : '') },
          { label: '模块权限', render: (x) => x.r.modules.indexOf('*') >= 0 ? '<span class="tag tag-brand">全部模块</span>' : '<div class="tag-cell">' + x.r.modules.map((m) => '<span class="tag">' + util.esc(moduleNames[m] || m) + '</span>').join('') + '</div>' },
          { label: '用户数', align: 'num', render: (x) => Store.meta.users.filter((u) => u.roleId === x.r.id).length },
          { label: '性质', render: (x) => x.r.builtin ? '<span class="muted">系统内置</span>' : '<span class="muted">自定义</span>' },
          { label: '操作', align: 'actions', render: (x) => '<div class="row-actions">' + ui.actionBtn('编辑', 'edit-role', { id: x.r.id }, { icon: 'edit', iconOnly: true }) + ui.actionBtn('删除', 'delete-role', { id: x.r.id }, { icon: 'trash', iconOnly: true, danger: true }) + '</div>' }
        ];
        content = ui.card({ body: ui.toolbar(ui.filterInput('settings-roles-table', '搜索角色名称…') + '<span class="spacer"></span><button class="btn" data-act="export-roles">' + ui.icon('download') + '导出</button>') + ui.table({ id: 'settings-roles-table', columns, rows, rowAttrs: (x) => x.attrs, empty: '暂无角色' }) });
      } else if (state.tab === 'companies') {
        const rows = Store.meta.companies.map((c) => ({ c, current: c.id === Store.data.company.id, attrs: searchAttrs([c.name], '') }));
        const columns = [
          { label: '公司 / 账套', render: (x) => '<div class="cell-main">' + util.esc(x.c.name) + (x.current ? ' <span class="tag tag-brand">当前</span>' : '') + '</div><div class="cell-sub">' + util.esc(x.c.id) + '</div>' },
          { label: '创建时间', render: (x) => util.esc(String(x.c.createdAt || '').slice(0, 16)) },
          { label: '数据概况', render: (x) => '<div class="cell-sub">' + util.esc(companyCounts(x.c.id)) + '</div>' },
          { label: '操作', align: 'actions', render: (x) => '<div class="row-actions">' + (x.current ? '<span class="muted small">当前账套</span>' : ui.actionBtn('切换', 'switch-company', { id: x.c.id }, { icon: 'swap' })) + '</div>' }
        ];
        content = ui.card({ body: ui.toolbar(ui.filterInput('settings-companies-table', '搜索公司 / 账套名称…') + '<span class="spacer"></span><button class="btn" data-act="export-companies">' + ui.icon('download') + '导出</button>') + ui.table({ id: 'settings-companies-table', columns, rows, rowAttrs: (x) => x.attrs, empty: '暂无账套' }) + '<div class="report-note">切换账套会加载该公司的独立业务数据；用户与角色为全局共享。</div>' });
      } else if (state.tab === 'data') {
        const legacyCard = Store.remoteMode
          ? ui.card({ body: '<div class="setting-card"><div class="setting-icon tone-green">' + ui.icon('upload') + '</div><h3>导入旧版浏览器数据</h3><p>如果当前浏览器仍保留着数据库改造前的 localStorage 数据，可手动迁移到 MySQL；导入成功后旧浏览器数据会自动清除。</p><button class="btn" data-act="import-legacy">' + ui.icon('upload') + '导入旧版数据</button></div>' })
          : '';
        content = '<div class="settings-grid">' +
          ui.card({ body: '<div class="setting-card"><div class="setting-icon tone-blue">' + ui.icon('download') + '</div><h3>导出全部数据</h3><p>导出所有账套、用户、角色与业务数据的 JSON 备份，可用于迁移或存档。</p><button class="btn btn-primary" data-act="export-backup">' + ui.icon('download') + '导出备份</button></div>' }) +
          ui.card({ body: '<div class="setting-card"><div class="setting-icon tone-amber">' + ui.icon('upload') + '</div><h3>从备份恢复</h3><p>选择此前导出的 JSON 备份文件，覆盖当前全部数据。恢复后需要重新登录。</p><button class="btn" data-act="import-backup">' + ui.icon('upload') + '恢复备份</button></div>' }) +
          ui.card({ body: '<div class="setting-card"><div class="setting-icon tone-red">' + ui.icon('refresh') + '</div><h3>重置演示数据</h3><p>重新生成演示账套的 6 个月经营数据；不影响其他账套与账号。</p><button class="btn btn-danger" data-act="reset-demo">' + ui.icon('refresh') + '重置演示数据</button></div>' }) +
          legacyCard +
          '</div>' +
          '<div class="alert-box alert-info">' + ui.icon('info') + '当前业务数据保存在 MySQL 数据库，通过服务端鉴权和多用户会话访问；建议定期在「数据备份」中导出 JSON 作为业务备份。</div>';
      } else {
        const rows = Store.data.logs.map((l) => ({ l, attrs: searchAttrs([l.time, l.user, l.action, l.detail], '') }));
        const columns = [
          { label: '时间', render: (x) => util.esc(x.l.time) },
          { label: '操作人', render: (x) => util.esc(x.l.user) },
          { label: '操作', render: (x) => '<b>' + util.esc(x.l.action) + '</b>' },
          { label: '详情', render: (x) => '<div class="clamp-2" title="' + util.esc(x.l.detail) + '">' + util.esc(x.l.detail) + '</div>' }
        ];
        content = ui.card({ body: ui.toolbar(ui.filterInput('settings-logs-table', '搜索操作人、操作、详情…') + '<span class="spacer"></span><button class="btn" data-act="export-logs">' + ui.icon('download') + '导出</button>') + ui.table({ id: 'settings-logs-table', columns, rows, rowAttrs: (x) => x.attrs, empty: '暂无操作日志' }) });
      }

      root.innerHTML = '<div class="page">' + ui.pageHead('系统设置', '公司信息、用户与角色权限、账套、数据备份和操作日志，保障系统安全可控。', headerAction) + stats + tabsHtml + content + '</div>';

      const findUser = (id) => Store.meta.users.find((u) => u.id === id);
      const findRole = (id) => Store.meta.roles.find((r) => r.id === id);
      ui.bindActs(root, {
        tab: (ds) => { state.tab = ds.tab; refresh(); },
        'edit-company': openCompanyForm,
        'new-user': () => openUserForm(null),
        'edit-user': (ds) => { const u = findUser(ds.id); if (u) openUserForm(u); },
        'reset-password': (ds) => resetPassword(ds.id),
        'delete-user': (ds) => ui.run(async () => {
          const u = findUser(ds.id); if (!u) return;
          if (me && u.id === me.id) throw new Error('不能删除当前登录用户');
          if (u.account === 'admin') throw new Error('系统默认管理员账号不可删除');
          const ok = await ui.confirm({ title: '删除用户', message: '确定删除用户 <b>' + util.esc(u.name) + '</b>（' + util.esc(u.account) + '）吗？' + (u.employeeId ? '<br><span class="text-red">该账号关联员工档案，删除后员工将无法登录。</span>' : ''), confirmText: '删除', danger: true });
          if (!ok) return;
          const emp = Store.employeeForUser(u);
          if (emp) emp.userId = '';
          Store.meta.users = Store.meta.users.filter((x) => x.id !== u.id); Store.log('删除用户', u.name + ' · ' + u.account); Store.save(); ui.toast('用户已删除', 'success'); refresh(true);
        }),
        'new-role': () => openRoleForm(null),
        'edit-role': (ds) => { const r = findRole(ds.id); if (r) openRoleForm(r); },
        'delete-role': (ds) => ui.run(async () => {
          const r = findRole(ds.id); if (!r) return;
          if (r.builtin) throw new Error('系统内置角色不可删除');
          const used = Store.meta.users.filter((u) => u.roleId === r.id).length;
          if (used) throw new Error('该角色仍有 ' + used + ' 个用户使用，无法删除');
          const ok = await ui.confirm({ title: '删除角色', message: '确定删除角色「' + util.esc(r.name) + '」吗？', confirmText: '删除', danger: true });
          if (!ok) return;
          Store.meta.roles = Store.meta.roles.filter((x) => x.id !== r.id); Store.log('删除角色', r.name); Store.save(); ui.toast('角色已删除', 'success'); refresh(true);
        }),
        'new-company': openCompanyCreate,
        'switch-company': (ds) => ui.run(async () => {
          const comp = Store.meta.companies.find((c) => c.id === ds.id); if (!comp) return;
          const ok = await ui.confirm({ title: '切换账套', message: '确定切换到「<b>' + util.esc(comp.name) + '</b>」吗？将加载该账套的业务数据。', confirmText: '切换' });
          if (!ok) return;
          Store.switchCompany(comp.id); ui.toast('已切换至 ' + comp.name, 'success');
          if (XF.app && XF.app.navigate) XF.app.navigate('dashboard', true); else refresh(true);
        }),
        'export-backup': exportBackup,
        'import-backup': importBackup,
        'reset-demo': resetDemo,
        'import-legacy': () => ui.run(async () => {
          const legacy = Store.legacyLocalData();
          if (!legacy) { ui.toast('当前浏览器没有旧版 localStorage 数据', 'warn'); return; }
          const ok = await ui.confirm({
            title: '导入旧版浏览器数据',
            message: '将把当前浏览器中数据库改造前的旧账套数据导入 MySQL，并<strong>覆盖当前全部账套与用户数据</strong>。导入成功后旧浏览器数据会清除，确定继续吗？',
            confirmText: '导入旧版数据'
          });
          if (!ok) return;
          Store.importAll(legacy);
          Store.clearLegacyLocalData();
          ui.toast('旧版浏览器数据已导入 MySQL', 'success');
          refresh(true);
        }),
        'export-users': () => ui.exportCSV('用户', ['姓名', '账号', '角色', '部门', '状态', '最近登录', '创建时间'], Store.meta.users.map((u) => [u.name, u.account, roleLabel(u.roleId), u.dept, u.status, u.lastLoginAt || '', u.createdAt])),
        'export-roles': () => ui.exportCSV('角色', ['角色名称', '说明', '模块权限', '用户数'], Store.meta.roles.map((r) => [r.name, r.desc, r.modules.indexOf('*') >= 0 ? '全部模块' : r.modules.map((m) => moduleNames[m] || m).join('、'), Store.meta.users.filter((u) => u.roleId === r.id).length])),
        'export-companies': () => ui.exportCSV('账套', ['公司名称', '账套ID', '创建时间', '数据概况'], Store.meta.companies.map((c) => [c.name, c.id, c.createdAt, companyCounts(c.id)])),
        'export-logs': () => ui.exportCSV('操作日志', ['时间', '操作人', '操作', '详情'], Store.data.logs.map((l) => [l.time, l.user, l.action, l.detail]))
      });
      ui.activateFilters(root);
    }
  };
})();
