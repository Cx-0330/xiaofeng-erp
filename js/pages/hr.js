/* 晓枫 ERP · 人事工资 */
(function () {
  'use strict';
  const XF = window.XF, Store = XF.Store, ui = XF.ui, util = XF.util;
  XF.pages = XF.pages || {};
  const todayInit = util.todayStr();
  const state = { tab: 'employees', payrollMonth: todayInit.slice(0, 7) };

  function refresh() { if (XF.app && XF.app.refresh) XF.app.refresh(); }
  function searchAttrs(parts, status) { return 'data-search="' + util.esc((parts || []).join(' ').toLowerCase()) + '" data-status="' + util.esc(status || '') + '"'; }
  function departmentsSorted() {
    return (Store.data.departments || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0) || String(a.name).localeCompare(String(b.name), 'zh-CN'));
  }
  function positionsSorted(list) {
    return (list || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0) || String(a.name).localeCompare(String(b.name), 'zh-CN'));
  }
  function employeesSorted(list) {
    return (list || []).slice().sort((a, b) => util.compareEmployeeCode(a.code, b.code));
  }
  function positionsOfDepartment(deptId) {
    return positionsSorted((Store.data.positions || []).filter((p) => p.departmentId === deptId));
  }
  function positionOptionsHtml(deptId, selectedId) {
    return '<option value="">请选择职位</option>' + positionsOfDepartment(deptId).map((p) => '<option value="' + util.esc(p.id) + '"' + (p.id === selectedId ? ' selected' : '') + '>' + util.esc(p.name + (p.attendanceRequired === false ? '（免考勤）' : '')) + '</option>').join('');
  }
  function levelTone(level) {
    return ({ '治理层': 'purple', '经营层': 'brand', '部门负责人': 'blue', '主管': 'green', '基层管理': 'amber', '执行层': 'gray', '操作层': 'amber' })[level] || 'gray';
  }
  function deptLevelTone(level) {
    return ({ '治理层': 'purple', '经营层': 'brand', '职能部门': 'blue' })[level] || 'gray';
  }
  function resolveEmployeeDepartment(emp) {
    if (!emp) return null;
    let dept = (Store.data.departments || []).find((d) => d.id === emp.departmentId);
    if (!dept) dept = (Store.data.departments || []).find((d) => d.name === emp.dept);
    return dept || null;
  }

  function roleOptions() {
    return (Store.meta.roles || []).map((r) => ({ value: r.id, label: r.name }));
  }
  function showLoginNotice(emp, user, password) {
    const role = Store.roleName(user.roleId) || '普通员工';
    const pwd = password ? '<b>' + util.esc(password) + '</b>' : '<b>保持原密码</b>';
    ui.modal({
      title: '登录账号已开通', size: 'md',
      body: '<div class="detail-head"><div><div class="detail-no">' + util.esc(emp.name) + '</div><div class="detail-sub">已关联员工档案 · 可直接登录晓枫 ERP</div></div><div>' + ui.badge('启用') + '</div></div>' +
        '<div class="detail-grid" data-login-credential>' +
        '<div><span>登录账号</span><b>' + util.esc(user.account) + '</b></div>' +
        '<div><span>工号</span><b>' + util.esc(emp.code) + '</b></div>' +
        '<div><span>初始密码</span>' + pwd + '</div>' +
        '<div><span>系统角色</span><b>' + util.esc(role) + '</b></div>' +
        '</div>' +
        '<div class="report-note">员工可在登录页输入“账号 / 工号 + 密码”登录；登录后可在右上角用户菜单修改密码。</div>',
      footer: '<button class="btn btn-primary" data-close>知道了</button>'
    });
  }

  /* ---------- 员工 ---------- */
  function openEmployeeForm(existing) {
    const deptOptions = [{ value: '', label: '请选择部门' }].concat(departmentsSorted().map((x) => ({ value: x.id, label: x.name })));
    const currentDept = existing ? resolveEmployeeDepartment(existing) : null;
    const currentDeptId = currentDept ? currentDept.id : '';
    let currentPos = null;
    if (existing && currentDeptId) {
      currentPos = (Store.data.positions || []).find((p) => p.id === existing.positionId && p.departmentId === currentDeptId) || positionsOfDepartment(currentDeptId).find((p) => p.name === existing.position) || null;
    }
    const currentPosId = currentPos ? currentPos.id : '';
    const linkedUser = existing ? Store.userForEmployee(existing) : null;
    const generatedCode = existing ? existing.code : util.nextCode('E', Store.data.employees, 3);
    const loginEnabledDefault = existing ? !!(linkedUser && linkedUser.status === '启用' && existing.status !== '离职') : true;
    const loginAccountDefault = linkedUser ? linkedUser.account : String(generatedCode || '').trim().toLowerCase();
    const loginPasswordDefault = linkedUser ? '' : '123456';
    const roleDefault = linkedUser ? linkedUser.roleId : Store.defaultRoleForEmployee(currentDeptId, currentPosId);
    const fields = [
      { name: 'code', label: '工号', type: 'text', required: true },
      { name: 'name', label: '姓名', type: 'text', required: true },
      { name: 'departmentId', label: '部门', type: 'select', required: true, options: deptOptions, span: 'full' },
      { name: 'positionId', label: '职位', type: 'select', required: true, options: [{ value: '', label: '请选择职位' }].concat(positionsOfDepartment(currentDeptId).map((p) => ({ value: p.id, label: p.name + (p.attendanceRequired === false ? '（免考勤）' : '') }))), help: '职位随部门联动，来源为「组织架构」中维护的岗位', span: 'full' },
      { name: 'phone', label: '手机', type: 'tel', minlength: XF.CONTACT_RULES.phoneLength, maxlength: XF.CONTACT_RULES.phoneLength, pattern: XF.CONTACT_RULES.phonePattern, inputmode: 'numeric', title: '请输入 11 位中国大陆手机号', help: '选填；请输入 11 位中国大陆手机号，例如 13800138000' },
      { name: 'email', label: '邮箱', type: 'email', minlength: XF.CONTACT_RULES.emailMinLength, maxlength: XF.CONTACT_RULES.emailMaxLength, pattern: XF.CONTACT_RULES.emailPattern, inputmode: 'email', title: '请输入有效的邮箱地址', help: '选填；最多 100 个字符，例如 name@example.com' },
      { name: 'hireDate', label: '入职日期', type: 'date', required: true },
      { name: 'baseSalary', label: '基本工资', type: 'number', required: true, min: 0, step: 0.01 },
      { name: 'allowance', label: '津贴', type: 'number', min: 0, step: 0.01 },
      { name: 'status', label: '状态', type: 'select', required: true, options: ['在职', '离职'] },
      { name: 'loginEnabled', label: '启用登录账号', type: 'checkbox', help: '新员工默认启用；关闭后该员工不能登录系统。' },
      { name: 'loginAccount', label: '登录账号', type: 'text', help: linkedUser ? '登录时可用账号或工号；留空保持原账号' : '默认使用工号（小写），可修改' },
      { name: 'loginPassword', label: linkedUser ? '登录密码' : '初始密码', type: 'password', help: linkedUser ? '留空则不修改密码；至少 6 位' : '至少 6 位；员工首次登录后可在用户菜单修改' },
      { name: 'roleId', label: '系统角色', type: 'select', options: roleOptions(), help: '默认按部门/岗位匹配；角色决定登录后可访问的模块', span: 'full' },
      { name: 'note', label: '备注', type: 'textarea', rows: 2, span: 'full' }
    ];
    ui.openForm({
      title: existing ? '编辑员工' : '新增员工', size: 'lg', fields,
      values: existing ? {
        code: existing.code, name: existing.name, departmentId: currentDeptId, positionId: currentPosId, phone: existing.phone || '',
        email: existing.email || '', hireDate: existing.hireDate, baseSalary: existing.baseSalary, allowance: existing.allowance || 0,
        status: existing.status, loginEnabled: loginEnabledDefault, loginAccount: loginAccountDefault, loginPassword: loginPasswordDefault, roleId: roleDefault, note: existing.note || ''
      } : { code: generatedCode, name: '', departmentId: '', positionId: '', phone: '', email: '', hireDate: util.todayStr(), baseSalary: 6000, allowance: 0, status: '在职', loginEnabled: true, loginAccount: loginAccountDefault, loginPassword: loginPasswordDefault, roleId: roleDefault, note: '' },
      onMount(form) {
        const deptSel = form.querySelector('select[name="departmentId"]');
        const posSel = form.querySelector('select[name="positionId"]');
        if (!deptSel || !posSel) return;
        const loginToggle = form.querySelector('input[name="loginEnabled"]');
        const loginAccount = form.querySelector('input[name="loginAccount"]');
        const loginPassword = form.querySelector('input[name="loginPassword"]');
        const roleSel = form.querySelector('select[name="roleId"]');
        const codeInput = form.querySelector('input[name="code"]');
        const statusSel = form.querySelector('select[name="status"]');
        const loginWraps = [loginAccount, loginPassword, roleSel].map((el) => el ? el.closest('.field') : null).filter(Boolean);
        function syncLoginVisibility() {
          const on = !!(loginToggle && loginToggle.checked);
          loginWraps.forEach((el) => { el.style.display = on ? '' : 'none'; });
        }
        function syncStatusLogin() {
          if (!statusSel || !loginToggle) return;
          const left = statusSel.value === '离职';
          if (left) loginToggle.checked = false;
          loginToggle.disabled = left;
          syncLoginVisibility();
        }
        function refill(selected) {
          posSel.innerHTML = positionOptionsHtml(deptSel.value, selected || '');
          if (selected && posSel.value !== selected) posSel.value = '';
        }
        let roleAuto = !linkedUser;
        let accountAuto = !linkedUser;
        function updateDefaultRole() {
          if (roleAuto && roleSel) roleSel.value = Store.defaultRoleForEmployee(deptSel.value, posSel.value);
        }
        deptSel.addEventListener('change', () => { refill(''); updateDefaultRole(); });
        posSel.addEventListener('change', updateDefaultRole);
        if (loginToggle) loginToggle.addEventListener('change', syncLoginVisibility);
        if (statusSel) statusSel.addEventListener('change', syncStatusLogin);
        if (roleSel) roleSel.addEventListener('change', () => { roleAuto = false; });
        if (loginAccount) loginAccount.addEventListener('input', () => { accountAuto = false; });
        if (codeInput && loginAccount) codeInput.addEventListener('input', () => {
          if (accountAuto) loginAccount.value = codeInput.value.trim().toLowerCase();
        });
        refill(currentPosId);
        updateDefaultRole();
        syncStatusLogin();
      },
      onSubmit(v) {
        if (!v.name || !v.name.trim()) throw new Error('请输入员工姓名');
        if (!v.code || !v.code.trim()) throw new Error('请输入工号');
        if (Store.data.employees.some((e) => e.code === v.code.trim() && (!existing || e.id !== existing.id))) throw new Error('工号已存在');
        const dept = Store.data.departments.find((d) => d.id === v.departmentId);
        if (!dept) throw new Error('请选择部门');
        const pos = Store.data.positions.find((p) => p.id === v.positionId && p.departmentId === dept.id);
        if (!pos) throw new Error('请选择该部门下的职位');
        const phone = String(v.phone || '').trim();
        const email = String(v.email || '').trim();
        if (phone && !util.isMobile(phone)) throw new Error('手机号格式不正确，请输入 11 位中国大陆手机号');
        if (email && !util.isEmail(email)) throw new Error('邮箱格式不正确，请输入有效邮箱（最多 ' + XF.CONTACT_RULES.emailMaxLength + ' 个字符）');
        const me = Store.currentUser();
        const beforeUser = existing ? Store.userForEmployee(existing) : null;
        const wantsLogin = !!v.loginEnabled && v.status !== '离职';
        let loginAccount = String(v.loginAccount || '').trim();
        if (!loginAccount) loginAccount = beforeUser ? beforeUser.account : String(v.code || '').trim().toLowerCase();
        const loginPassword = String(v.loginPassword || '');
        const loginRoleId = v.roleId || (beforeUser && beforeUser.roleId) || Store.defaultRoleForEmployee(dept.id, pos.id);
        if (beforeUser && me && beforeUser.id === me.id) {
          if (v.status !== '在职') throw new Error('不能将当前登录员工设为离职');
          if (!wantsLogin) throw new Error('不能停用当前登录账号');
          if (loginRoleId !== beforeUser.roleId) throw new Error('不能修改当前登录账号自己的角色');
        }
        if (wantsLogin) {
          if (!loginAccount) throw new Error('请输入登录账号');
          if (!beforeUser && !loginPassword) throw new Error('请输入初始密码');
          if (loginPassword && loginPassword.length < 6) throw new Error('登录密码至少 6 位');
          if (Store.meta.users.some((u) => (!beforeUser || u.id !== beforeUser.id) && String(u.account).trim().toLowerCase() === loginAccount.toLowerCase())) throw new Error('登录账号已存在');
          if (!Store.meta.roles.some((r) => r.id === loginRoleId)) throw new Error('请选择有效的系统角色');
        }
        const org = { departmentId: dept.id, positionId: pos.id, dept: dept.name, position: pos.name, level: pos.level || '' };
        const emp = existing || { id: util.uid('emp'), createdAt: util.nowStr() };
        Object.assign(emp, {
          code: v.code.trim(), name: v.name.trim(), phone: phone, email: email, hireDate: v.hireDate,
          baseSalary: v.baseSalary, allowance: v.allowance || 0, status: v.status, note: v.note
        }, org);
        let user = null;
        let createdLogin = false;
        if (wantsLogin) {
          user = Store.syncEmployeeLogin(emp, { enabled: true, account: loginAccount, password: loginPassword, roleId: loginRoleId });
          createdLogin = !beforeUser && !!user;
        } else if (beforeUser) {
          user = Store.syncEmployeeLogin(emp, { enabled: false });
        }
        if (!existing) Store.data.employees.push(emp);
        if (existing) Store.log('编辑员工', emp.name + ' · ' + emp.dept + ' / ' + emp.position);
        else Store.log('新增员工', emp.name + ' · ' + emp.dept + ' / ' + emp.position);
        if (createdLogin && user) Store.log('开通员工登录', emp.name + ' · ' + user.account + ' · ' + Store.roleName(user.roleId));
        else if (wantsLogin && beforeUser && beforeUser.status !== '启用' && user) Store.log('启用员工登录', emp.name + ' · ' + user.account);
        else if (!wantsLogin && beforeUser) Store.log('停用员工登录', emp.name + ' · ' + beforeUser.account);
        else if (wantsLogin && beforeUser && user && (beforeUser.account !== loginAccount || beforeUser.roleId !== loginRoleId || !!loginPassword)) Store.log('更新员工登录', emp.name + ' · ' + user.account);
        Store.save();
        ui.toast(existing ? '员工信息已更新' : (createdLogin ? '员工已添加，登录账号已开通' : '员工已添加'), 'success');
        refresh();
        if (createdLogin && user) setTimeout(() => showLoginNotice(emp, user, loginPassword), 220);
      }
    });
  }

  function openEmployeeLoginForm(emp) {
    const beforeUser = Store.userForEmployee(emp);
    if (beforeUser) { ui.toast('该员工已有关联登录账号', 'info'); return; }
    if (emp.status === '离职') throw new Error('离职员工不能开通登录');
    ui.openForm({
      title: '开通登录 · ' + emp.name, size: 'md',
      fields: [
        { name: 'loginAccount', label: '登录账号', type: 'text', required: true, help: '登录时输入账号或工号均可' },
        { name: 'loginPassword', label: '初始密码', type: 'password', required: true, help: '至少 6 位；员工登录后可在用户菜单修改' },
        { name: 'roleId', label: '系统角色', type: 'select', required: true, options: roleOptions(), help: '角色决定登录后可见模块', span: 'full' }
      ],
      values: { loginAccount: String(emp.code || '').trim().toLowerCase(), loginPassword: '123456', roleId: Store.defaultRoleForEmployee(emp.departmentId, emp.positionId) },
      onSubmit(v) {
        const account = String(v.loginAccount || '').trim();
        if (!account) throw new Error('请输入登录账号');
        if (!v.loginPassword || String(v.loginPassword).length < 6) throw new Error('登录密码至少 6 位');
        if (!Store.meta.roles.some((r) => r.id === v.roleId)) throw new Error('请选择有效的系统角色');
        const user = Store.syncEmployeeLogin(emp, { enabled: true, account, password: v.loginPassword, roleId: v.roleId });
        Store.log('开通员工登录', emp.name + ' · ' + user.account + ' · ' + Store.roleName(user.roleId));
        Store.save(); ui.toast('登录账号已开通', 'success'); refresh();
        setTimeout(() => showLoginNotice(emp, user, v.loginPassword), 220);
      }
    });
  }

  /* ---------- 部门 / 岗位维护 ---------- */
  function openDepartmentForm(existing) {
    ui.openForm({
      title: existing ? '编辑部门' : '新增部门', size: 'md',
      fields: [
        { name: 'name', label: '部门名称', type: 'text', required: true, span: 'full' },
        { name: 'level', label: '部门层级', type: 'select', required: true, options: Store.DEPARTMENT_LEVELS },
        { name: 'note', label: '部门说明', type: 'textarea', rows: 3, span: 'full' }
      ],
      values: existing ? { name: existing.name, level: existing.level || '职能部门', note: existing.note || '' } : { name: '', level: '职能部门', note: '' },
      onSubmit(v) {
        const name = String(v.name || '').trim();
        if (!name) throw new Error('请输入部门名称');
        if ((Store.data.departments || []).some((d) => d.name === name && (!existing || d.id !== existing.id))) throw new Error('部门名称已存在');
        if (existing) {
          const oldName = existing.name;
          existing.name = name; existing.level = v.level || '职能部门'; existing.note = v.note || '';
          Store.data.employees.forEach((e) => { if (e.departmentId === existing.id) e.dept = name; });
          Store.log('编辑部门', (oldName === name ? name : oldName + ' → ' + name) + ' · ' + existing.level);
        } else {
          Store.data.departments.push({ id: util.uid('dept'), name, level: v.level || '职能部门', order: (Store.data.departments || []).length + 1, note: v.note || '' });
          Store.log('新增部门', name);
        }
        Store.save(); ui.toast('部门已保存', 'success'); refresh();
      }
    });
  }

  function openPositionForm(existing) {
    const deptOptions = [{ value: '', label: '请选择部门' }].concat(departmentsSorted().map((d) => ({ value: d.id, label: d.name })));
    ui.openForm({
      title: existing ? '编辑岗位' : '新增岗位', size: 'md',
      fields: [
        { name: 'departmentId', label: '所属部门', type: 'select', required: true, options: deptOptions, disabled: !!existing, help: existing ? '已有岗位的所属部门不可直接改动' : '' },
        { name: 'name', label: '岗位名称', type: 'text', required: true },
        { name: 'level', label: '职级', type: 'select', required: true, options: Store.POSITION_LEVELS },
        { name: 'isManager', label: '管理岗', type: 'checkbox' },
        { name: 'attendanceRequired', label: '需要考勤', type: 'checkbox', help: '免考勤岗位（如治理层）不参与考勤管理，员工也不显示「我的考勤」。' },
        { name: 'attendanceManager', label: '负责考勤管理', type: 'checkbox', help: '拥有权限后可以新增、修改、删除所有需考勤员工的考勤记录。' },
        { name: 'dashboardTemplate', label: '工作台模板', type: 'select', required: true, options: Store.DASHBOARD_TEMPLATES.map((x) => ({ value: x.id, label: x.name })), help: '决定该岗位登录后工作台展示的业务重点。' },
        { name: 'dashboardScope', label: '工作台数据范围', type: 'select', required: true, options: Store.DASHBOARD_SCOPES.map((x) => ({ value: x.id, label: x.name })), help: '默认查看全公司 / 本部门 / 本人数据；角色模块权限仍决定是否能看到对应卡片。' },
        { name: 'note', label: '岗位说明', type: 'textarea', rows: 3, span: 'full' }
      ],
      values: existing ? {
        departmentId: existing.departmentId, name: existing.name, level: existing.level || '执行层', isManager: !!existing.isManager,
        attendanceRequired: existing.attendanceRequired !== false, attendanceManager: !!existing.attendanceManager,
        dashboardTemplate: existing.dashboardTemplate || Store.defaultDashboardForPosition(existing, (Store.data.departments || []).find((d) => d.id === existing.departmentId)).template,
        dashboardScope: existing.dashboardScope || Store.defaultDashboardForPosition(existing, (Store.data.departments || []).find((d) => d.id === existing.departmentId)).scope,
        note: existing.note || ''
      } : { departmentId: '', name: '', level: '执行层', isManager: false, attendanceRequired: true, attendanceManager: false, dashboardTemplate: 'employee', dashboardScope: 'self', note: '' },
      onMount(form) {
        if (existing) return;
        const deptSel = form.querySelector('select[name="departmentId"]');
        const tplSel = form.querySelector('select[name="dashboardTemplate"]');
        const scopeSel = form.querySelector('select[name="dashboardScope"]');
        const levelSel = form.querySelector('select[name="level"]');
        const managerBox = form.querySelector('input[name="isManager"]');
        let auto = true;
        const applyDefaults = () => {
          if (!auto || !deptSel || !deptSel.value) return;
          const dept = (Store.data.departments || []).find((d) => d.id === deptSel.value);
          const def = Store.defaultDashboardForPosition({ id: '', isManager: !!(managerBox && managerBox.checked), level: levelSel ? levelSel.value : '执行层' }, dept);
          if (tplSel) tplSel.value = def.template;
          if (scopeSel) scopeSel.value = def.scope;
        };
        if (deptSel) deptSel.addEventListener('change', applyDefaults);
        if (managerBox) managerBox.addEventListener('change', applyDefaults);
        if (levelSel) levelSel.addEventListener('change', applyDefaults);
        if (tplSel) tplSel.addEventListener('change', () => { auto = false; });
        if (scopeSel) scopeSel.addEventListener('change', () => { auto = false; });
      },
      onSubmit(v) {
        const name = String(v.name || '').trim();
        if (!name) throw new Error('请输入岗位名称');
        const dept = Store.data.departments.find((d) => d.id === (existing ? existing.departmentId : v.departmentId));
        if (!dept) throw new Error('请选择所属部门');
        if ((Store.data.positions || []).some((p) => p.departmentId === dept.id && p.name === name && (!existing || p.id !== existing.id))) throw new Error('该部门下已存在同名岗位');
        const level = Store.POSITION_LEVELS.indexOf(v.level) >= 0 ? v.level : '执行层';
        const dashboardTemplate = Store.DASHBOARD_TEMPLATES.some((x) => x.id === v.dashboardTemplate) ? v.dashboardTemplate : 'employee';
        const dashboardScope = Store.DASHBOARD_SCOPES.some((x) => x.id === v.dashboardScope) ? v.dashboardScope : 'self';
        if (existing) {
          const oldName = existing.name;
          existing.name = name; existing.level = level; existing.isManager = !!v.isManager; existing.note = v.note || '';
          existing.attendanceRequired = !!v.attendanceRequired; existing.attendanceManager = !!v.attendanceManager;
          existing.dashboardTemplate = dashboardTemplate; existing.dashboardScope = dashboardScope;
          Store.data.employees.forEach((e) => { if (e.positionId === existing.id) { e.position = name; e.level = level; } });
          Store.log('编辑岗位', (oldName === name ? name : oldName + ' → ' + name) + ' · ' + dept.name + ' · ' + level + ' · ' + Store.dashboardTemplateName(dashboardTemplate) + '/' + Store.dashboardScopeName(dashboardScope));
        } else {
          Store.data.positions.push({ id: util.uid('pos'), name, departmentId: dept.id, level, isManager: !!v.isManager, attendanceRequired: !!v.attendanceRequired, attendanceManager: !!v.attendanceManager, dashboardTemplate, dashboardScope, order: positionsOfDepartment(dept.id).length + 1, note: v.note || '' });
          Store.log('新增岗位', dept.name + ' / ' + name + ' · ' + level + ' · ' + Store.dashboardTemplateName(dashboardTemplate) + '/' + Store.dashboardScopeName(dashboardScope));
        }
        Store.save(); ui.toast('岗位已保存', 'success'); refresh();
      }
    });
  }

  /* ---------- 工资 ---------- */
  function payslipHtml(rec) {
    return '<div class="print-head"><div><h1>' + util.esc(Store.data.company.name) + '</h1><div class="muted">工资条 · ' + util.esc(rec.month) + '</div></div><div class="print-meta">员工：' + util.esc(rec.employeeName) + '<br>部门：' + util.esc(rec.dept || '') + '<br>编号：' + util.esc(rec.no) + '</div></div>' +
      '<table class="print-table"><tbody>' +
      [['基本工资', rec.base], ['津贴', rec.allowance], ['加班费', rec.overtimePay], ['缺勤扣款', -rec.absenceDeduction], ['应发工资', rec.gross], ['社保（个人）', -rec.social], ['个人所得税', -rec.tax], ['实发工资', rec.net]].map((r) => '<tr><td>' + r[0] + '</td><td class="num">' + util.fmtMoney(r[1]) + '</td></tr>').join('') +
      '</tbody></table><div class="print-meta" style="margin-top:16px">说明：社保按基本工资 10.5% 估算，个人所得税按简化 3% 计算，仅用于演示。</div><div class="print-footer">本工资条由晓枫 ERP 生成 · ' + util.esc(util.nowStr()) + '</div>';
  }
  function openPayslip(rec) {
    const body = '<div class="detail-head"><div><div class="detail-no">' + util.esc(rec.month) + ' 工资</div><div class="detail-sub">' + util.esc(rec.employeeName) + ' · ' + util.esc(rec.dept || '') + '</div></div><div>' + ui.badge(rec.status) + '</div></div>' +
      '<div class="payslip-grid">' +
      [['基本工资', rec.base], ['津贴', rec.allowance], ['加班费', rec.overtimePay], ['缺勤扣款', -rec.absenceDeduction], ['社保（个人）', -rec.social], ['个人所得税', -rec.tax]].map((r) => '<div><span>' + r[0] + '</span><b class="' + (r[1] < 0 ? 'text-red' : '') + '">' + util.fmtMoney(r[1]) + '</b></div>').join('') +
      '</div><div class="payslip-total"><div><span>应发工资</span><b>' + util.fmtMoney(rec.gross) + '</b></div><div><span>实发工资</span><b class="text-green">' + util.fmtMoney(rec.net) + '</b></div></div>' +
      '<div class="report-note">社保按基本工资 10.5% 估算，个人所得税按简化 3% 计算，仅用于演示。</div>';
    ui.modal({
      title: '工资条 · ' + rec.employeeName, size: 'md', body,
      footer: '<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-print>' + ui.icon('print') + '打印工资条</button>',
      onMount(modalEl) { const b = modalEl.querySelector('[data-print]'); if (b) b.addEventListener('click', () => ui.printDoc('工资条 ' + rec.month + ' ' + rec.employeeName, payslipHtml(rec))); }
    });
  }

  /* ---------- 页面 ---------- */
  XF.pages.hr = {
    render(root) {
      const d = Store.data;
      const currentMonth = util.todayStr().slice(0, 7);
      const activeEmps = d.employees.filter((e) => e.status !== '离职');
      const curPayroll = d.payrolls.filter((p) => p.month === currentMonth);
      const curGross = curPayroll.reduce((s, p) => s + p.gross, 0);
      const curPending = curPayroll.filter((p) => p.status === '待发放').length;
      const stats = ui.stats([
        { label: '在职员工', value: activeEmps.length + ' <small>人</small>', foot: '<span class="muted">' + (d.departments || []).length + ' 个部门 · ' + (d.positions || []).length + ' 个岗位</span>', icon: 'hr', tone: 'brand' },
        { label: '本月应发工资', value: util.fmtMoney(curGross, 0), foot: '<span class="muted">已生成 ' + curPayroll.length + ' 条工资记录</span>', icon: 'wallet', tone: 'blue' },
        { label: '本月待发放', value: curPending + ' <small>人</small>', foot: '<span class="' + (curPending ? 'text-red' : 'muted') + '">' + (curPending ? '请及时发放工资' : '本月工资已全部发放') + '</span>', icon: 'clock', tone: 'amber' },
        { label: '本月考勤记录', value: d.attendance.filter((a) => a.date.slice(0, 7) === currentMonth).length + ' <small>条</small>', foot: '<span class="muted">在侧边栏「考勤」模块查看明细</span>', icon: 'calendar', tone: 'green' }
      ]);

      const headerAction = state.tab === 'employees' ? '<button class="btn btn-primary" data-act="new-employee">' + ui.icon('plus') + '新增员工</button>'
        : state.tab === 'organization' ? '<button class="btn" data-act="new-department">' + ui.icon('plus') + '新增部门</button><button class="btn btn-primary" data-act="new-position">' + ui.icon('plus') + '新增岗位</button>'
          : '<button class="btn btn-primary" data-act="generate-payroll">' + ui.icon('wallet') + '生成 ' + util.esc(state.payrollMonth) + ' 工资</button>';

      const tabsHtml = ui.tabs([
        { id: 'employees', label: '员工档案', count: d.employees.length },
        { id: 'organization', label: '组织架构', count: (d.departments || []).length },
        { id: 'payroll', label: '工资管理', count: d.payrolls.length }
      ], state.tab);

      let content = '';
      if (state.tab === 'employees') {
        const rows = employeesSorted(d.employees).map((e) => {
          const u = Store.userForEmployee(e);
          return { e, u, attrs: searchAttrs([e.code, e.name, e.dept, e.position, e.level, e.phone, e.status, u ? u.account + ' ' + (u.status === '启用' ? '已开通' : '已停用') : '未开通'], e.status) };
        });
        const columns = [
          { label: '工号 / 姓名', render: (x) => '<div class="cell-main">' + util.esc(x.e.name) + '</div><div class="cell-sub">' + util.esc(x.e.code) + '</div>' },
          { label: '部门 / 职位', render: (x) => '<div class="cell-main">' + util.esc(x.e.dept) + '</div><div class="cell-sub">' + util.esc(x.e.position || '—') + '</div>' },
          { label: '职级', render: (x) => x.e.level ? ui.tag(x.e.level, levelTone(x.e.level)) : '<span class="muted">—</span>' },
          { label: '手机', render: (x) => util.esc(x.e.phone || '—') },
          { label: '入职日期', render: (x) => util.esc(x.e.hireDate) },
          { label: '基本工资', align: 'num', render: (x) => util.fmtMoney(x.e.baseSalary) },
          { label: '状态', render: (x) => ui.badge(x.e.status) },
          { label: '登录', render: (x) => {
            if (x.u) return '<div class="cell-main">' + util.esc(x.u.account) + '</div><div class="cell-sub">' + (x.u.status === '启用' ? '已开通' : '已停用') + '</div>';
            if (x.e.status === '离职') return '<span class="muted">未开通</span>';
            return '<button class="btn btn-sm" data-act="enable-login" data-id="' + util.esc(x.e.id) + '">' + ui.icon('user') + '开通</button>';
          } },
          { label: '操作', align: 'actions', render: (x) => '<div class="row-actions">' + ui.actionBtn('编辑', 'edit-employee', { id: x.e.id }, { icon: 'edit', iconOnly: true }) + ui.actionBtn('删除', 'delete-employee', { id: x.e.id }, { icon: 'trash', iconOnly: true, danger: true }) + '</div>' }
        ];
        content = ui.card({ body: ui.toolbar(ui.filterInput('hr-employee-table', '搜索姓名、工号、部门、登录账号…') + ui.filterSelect('hr-employee-table', ['在职', '离职'], '全部状态') + '<span class="spacer"></span><button class="btn" data-act="export-employees">' + ui.icon('download') + '导出</button>') + ui.table({ id: 'hr-employee-table', columns, rows, rowAttrs: (x) => x.attrs, empty: '还没有员工' }) });
      } else if (state.tab === 'organization') {
        const departments = departmentsSorted();
        const positions = positionsSorted(d.positions || []);
        const posMap = {};
        positions.forEach((p) => { posMap[p.id] = p; });
        const deptMap = {};
        departments.forEach((dep) => { deptMap[dep.id] = dep; });
        const deptView = departments.map((dep) => {
          const emps = activeEmps.filter((e) => e.departmentId === dep.id);
          const posList = positions.filter((p) => p.departmentId === dep.id);
          const managers = emps.filter((e) => posMap[e.positionId] && posMap[e.positionId].isManager).map((e) => e.name);
          return { dep, emps, posList, managers, headcount: emps.length, posCount: posList.length };
        });
        const deptByView = {};
        deptView.forEach((v) => { deptByView[v.dep.id] = v; });
        const layers = [
          { name: '治理层', note: '股东会、执行董事、监事等治理机构' },
          { name: '经营层', note: '总经理、生产副总、财务负责人、质量负责人' },
          { name: '职能部门', note: '生产、技术、质量、采购、仓储、销售、财务、行政人事、安全环保' }
        ];
        const layerHtml = layers.map((layer) => {
          const list = deptView.filter((v) => v.dep.level === layer.name);
          if (!list.length) return '';
          return '<div class="org-layer"><div class="org-layer-head"><span class="org-layer-name">' + util.esc(layer.name) + '</span><span class="org-layer-note">' + util.esc(layer.note) + '</span></div><div class="org-dept-grid">' + list.map((v) =>
            '<div class="org-dept-card"><div class="org-dept-top"><b>' + util.esc(v.dep.name) + '</b>' + ui.tag(v.dep.level, deptLevelTone(v.dep.level)) + '</div><div class="org-dept-meta">' + v.headcount + ' 人在岗 · ' + v.posCount + ' 个岗位</div><div class="org-dept-manager">负责人：' + util.esc(v.managers.length ? v.managers.join('、') : '待定') + '</div></div>'
          ).join('') + '</div></div>';
        }).join('');
        const orgSummary = '<div class="aging-bar"><div class="aging-total"><span>组织架构</span><b>' + departments.length + ' 个部门</b></div><div class="aging-item"><span>岗位</span><b>' + positions.length + ' 个</b></div><div class="aging-item"><span>管理岗</span><b>' + positions.filter((p) => p.isManager).length + ' 个</b></div><div class="aging-item"><span>在岗员工</span><b>' + activeEmps.length + ' 人</b></div></div>';

        const deptRows = deptView.map((v) => ({ ...v, attrs: searchAttrs([v.dep.name, v.dep.level, v.managers.join(' '), v.dep.note], v.dep.level) }));
        const deptColumns = [
          { label: '部门', render: (x) => '<div class="cell-main">' + util.esc(x.dep.name) + '</div><div class="cell-sub">' + util.esc(x.dep.note || '') + '</div>' },
          { label: '层级', render: (x) => ui.tag(x.dep.level, deptLevelTone(x.dep.level)) },
          { label: '负责人', render: (x) => util.esc(x.managers.length ? x.managers.join('、') : '—') },
          { label: '在岗人数', align: 'num', render: (x) => x.headcount },
          { label: '岗位数', align: 'num', render: (x) => x.posCount },
          { label: '操作', align: 'actions', render: (x) => '<div class="row-actions">' + ui.actionBtn('编辑', 'edit-department', { id: x.dep.id }, { icon: 'edit', iconOnly: true }) + ui.actionBtn('删除', 'delete-department', { id: x.dep.id }, { icon: 'trash', iconOnly: true, danger: true }) + '</div>' }
        ];
        const deptCard = ui.card({ title: '部门管理', subtitle: '部门是新增员工时的必选项；已在岗或有岗位的部门不可删除', body: ui.toolbar(ui.filterInput('hr-department-table', '搜索部门、负责人…') + ui.filterSelect('hr-department-table', Store.DEPARTMENT_LEVELS, '全部层级')) + ui.table({ id: 'hr-department-table', columns: deptColumns, rows: deptRows, rowAttrs: (x) => x.attrs, empty: '还没有部门' }) });

        const posRows = positions.map((pos) => {
          const dep = deptMap[pos.departmentId] || { name: '—', order: 0 };
          const holders = activeEmps.filter((e) => e.positionId === pos.id).length;
          const policy = (pos.attendanceRequired === false ? '免考勤' : '需考勤') + (pos.attendanceManager ? ' 负责考勤' : '');
          const dashName = Store.dashboardTemplateName(pos.dashboardTemplate) || '员工个人';
          const scopeName = Store.dashboardScopeName(pos.dashboardScope) || '本人';
          return { pos, dep, holders, dashName, scopeName, attrs: searchAttrs([pos.name, dep.name, pos.level, pos.isManager ? '管理岗' : '普通岗', pos.note, policy, dashName, scopeName, '工作台'], pos.level) };
        }).sort((a, b) => (a.dep.order || 0) - (b.dep.order || 0) || (a.pos.order || 0) - (b.pos.order || 0) || a.pos.name.localeCompare(b.pos.name, 'zh-CN'));
        const posColumns = [
          { label: '岗位', render: (x) => '<div class="cell-main">' + util.esc(x.pos.name) + '</div>' + (x.pos.note ? '<div class="cell-sub">' + util.esc(x.pos.note) + '</div>' : '') },
          { label: '所属部门', render: (x) => util.esc(x.dep.name) },
          { label: '职级', render: (x) => ui.tag(x.pos.level || '—', levelTone(x.pos.level)) },
          { label: '管理岗', render: (x) => x.pos.isManager ? ui.tag('管理岗', 'brand') : ui.tag('普通岗', 'gray') },
          { label: '考勤', render: (x) => '<div class="tag-cell">' + (x.pos.attendanceRequired === false ? ui.tag('免考勤', 'gray') : ui.tag('需考勤', 'blue')) + (x.pos.attendanceManager ? ui.tag('负责考勤', 'green') : '') + '</div>' },
          { label: '工作台', render: (x) => '<div class="tag-cell">' + ui.tag(x.dashName, 'brand') + ui.tag(x.scopeName, 'gray') + '</div>' },
          { label: '任职人数', align: 'num', render: (x) => x.holders },
          { label: '操作', align: 'actions', render: (x) => '<div class="row-actions">' + ui.actionBtn('编辑', 'edit-position', { id: x.pos.id }, { icon: 'edit', iconOnly: true }) + ui.actionBtn('删除', 'delete-position', { id: x.pos.id }, { icon: 'trash', iconOnly: true, danger: true }) + '</div>' }
        ];
        const posCard = ui.card({ title: '岗位管理', subtitle: '岗位按部门维护；考勤标记决定考勤范围，工作台模板与数据范围决定登录后的首页', body: ui.toolbar(ui.filterInput('hr-position-table', '搜索岗位、部门、工作台…') + ui.filterSelect('hr-position-table', Store.POSITION_LEVELS, '全部职级')) + ui.table({ id: 'hr-position-table', columns: posColumns, rows: posRows, rowAttrs: (x) => x.attrs, empty: '还没有岗位' }) });

        const overview = ui.card({
          title: '组织架构总览', subtitle: '治理层 → 经营层 → 职能部门',
          body: '<div class="org-layers">' + layerHtml + '</div><div class="report-note">小企业可以合并：行政人事合并、采购与仓储部分合并但采购与验收必须分离、财务可外包但付款审批不能外包、质量可独立或至少质检员不归生产班组长直接管。</div><div class="report-note">考勤规则：治理层（执行董事/董事长、监事）默认免考勤；经营层与各职能部门需考勤。负责考勤管理默认授予行政人事主管、人事专员、行政专员，可在岗位中通过「需考勤 / 负责考勤管理」调整。</div><div class="report-note">工作台规则：岗位的「工作台模板」决定登录后的首页重点，「数据范围」决定看到全公司 / 本部门 / 本人数据；角色模块权限仍决定能否看到对应模块卡片。</div>'
        });
        content = orgSummary + overview + deptCard + posCard;
      } else {
        const m = state.payrollMonth;
        const recs = d.payrolls.filter((p) => p.month === m).slice().sort((a, b) => String(a.employeeName).localeCompare(String(b.employeeName), 'zh-CN'));
        const sumGross = recs.reduce((s, p) => s + p.gross, 0), sumNet = recs.reduce((s, p) => s + p.net, 0), pending = recs.filter((p) => p.status === '待发放').length;
        const summary = '<div class="aging-bar"><div class="aging-total"><span>' + util.esc(m) + ' 工资</span><b>' + recs.length + ' 人</b></div><div class="aging-item"><span>应发合计</span><b>' + util.fmtMoney(sumGross) + '</b></div><div class="aging-item"><span>实发合计</span><b>' + util.fmtMoney(sumNet) + '</b></div><div class="aging-item"><span>待发放</span><b class="' + (pending ? 'text-red' : 'text-green') + '">' + pending + ' 人</b></div></div>';
        const rows = recs.map((p) => ({ p, attrs: searchAttrs([p.employeeName, p.dept, p.status, p.no], p.status) }));
        const columns = [
          { label: '员工', render: (x) => '<div class="cell-main">' + util.esc(x.p.employeeName) + '</div><div class="cell-sub">' + util.esc(x.p.dept || '') + '</div>' },
          { label: '基本工资', align: 'num', render: (x) => util.fmtMoney(x.p.base) },
          { label: '津贴', align: 'num', render: (x) => util.fmtMoney(x.p.allowance) },
          { label: '加班费', align: 'num', render: (x) => util.fmtMoney(x.p.overtimePay) },
          { label: '缺勤扣款', align: 'num', render: (x) => '<span class="' + (x.p.absenceDeduction ? 'text-red' : 'muted') + '">' + util.fmtMoney(x.p.absenceDeduction) + '</span>' },
          { label: '社保', align: 'num', render: (x) => util.fmtMoney(x.p.social) },
          { label: '个税', align: 'num', render: (x) => util.fmtMoney(x.p.tax) },
          { label: '实发工资', align: 'num', render: (x) => '<b>' + util.fmtMoney(x.p.net) + '</b>' },
          { label: '状态', render: (x) => ui.badge(x.p.status) },
          { label: '操作', align: 'actions', render: (x) => '<div class="row-actions">' + ui.actionBtn('工资条', 'view-payslip', { id: x.p.id }, { icon: 'file', iconOnly: true }) + (x.p.status === '待发放' ? ui.actionBtn('发放', 'pay-payroll', { id: x.p.id }) : '') + '</div>' }
        ];
        content = ui.card({ body: ui.toolbar('<label class="inline-label">月份</label><input class="input input-date" type="month" id="payroll-month" value="' + util.esc(m) + '"><button class="btn btn-primary btn-sm" data-act="query-payroll">查询</button>' + ui.filterInput('hr-payroll-table', '搜索员工、部门…') + ui.filterSelect('hr-payroll-table', ['待发放', '已发放'], '全部状态') + '<span class="spacer"></span><button class="btn" data-act="export-payroll">' + ui.icon('download') + '导出</button>') + summary + ui.table({ id: 'hr-payroll-table', columns, rows, rowAttrs: (x) => x.attrs, empty: '该月还没有工资记录，请点击右上角生成工资' }) });
      }

      root.innerHTML = '<div class="page">' + ui.pageHead('人事工资', '组织架构、岗位工作台、员工档案（含登录账号）与工资核算一体化；考勤请在侧边栏「考勤」模块中查看与管理。', headerAction) + stats + tabsHtml + content + '</div>';

      const findEmp = (id) => d.employees.find((e) => e.id === id);
      const findPay = (id) => d.payrolls.find((p) => p.id === id);
      const findDept = (id) => (d.departments || []).find((x) => x.id === id);
      const findPos = (id) => (d.positions || []).find((x) => x.id === id);
      ui.bindActs(root, {
        tab: (ds) => { state.tab = ds.tab; refresh(); },
        'new-employee': () => openEmployeeForm(null),
        'edit-employee': (ds) => { const e = findEmp(ds.id); if (e) openEmployeeForm(e); },
        'enable-login': (ds) => { const e = findEmp(ds.id); if (e) openEmployeeLoginForm(e); },
        'new-department': () => openDepartmentForm(null),
        'edit-department': (ds) => { const dep = findDept(ds.id); if (dep) openDepartmentForm(dep); },
        'new-position': () => openPositionForm(null),
        'edit-position': (ds) => { const pos = findPos(ds.id); if (pos) openPositionForm(pos); },
        'delete-department': (ds) => ui.run(async () => {
          const dep = findDept(ds.id); if (!dep) return;
          if ((d.positions || []).some((p) => p.departmentId === dep.id)) throw new Error('该部门下还有岗位，请先删除或调整岗位');
          if ((d.employees || []).some((e) => e.departmentId === dep.id)) throw new Error('该部门下还有员工，请先调整员工部门');
          const ok = await ui.confirm({ title: '删除部门', message: '确定删除部门「' + util.esc(dep.name) + '」吗？', confirmText: '删除', danger: true });
          if (!ok) return;
          Store.data.departments = Store.data.departments.filter((x) => x.id !== dep.id); Store.log('删除部门', dep.name); Store.save(); ui.toast('部门已删除', 'success'); refresh();
        }),
        'delete-position': (ds) => ui.run(async () => {
          const pos = findPos(ds.id); if (!pos) return;
          if ((d.employees || []).some((e) => e.positionId === pos.id)) throw new Error('该岗位仍有任职员工，请先调整员工职位');
          const ok = await ui.confirm({ title: '删除岗位', message: '确定删除岗位「' + util.esc(pos.name) + '」吗？', confirmText: '删除', danger: true });
          if (!ok) return;
          Store.data.positions = Store.data.positions.filter((x) => x.id !== pos.id); Store.log('删除岗位', pos.name); Store.save(); ui.toast('岗位已删除', 'success'); refresh();
        }),
        'view-payslip': (ds) => { const p = findPay(ds.id); if (p) openPayslip(p); },
        'delete-employee': (ds) => ui.run(async () => {
          const e = findEmp(ds.id); if (!e) return;
          const linked = Store.userForEmployee(e);
          const me = Store.currentUser();
          if (linked && me && linked.id === me.id) throw new Error('不能删除当前登录账号关联的员工');
          if (Store.inUse('employee', e.id)) throw new Error('该员工已有考勤或工资记录，不能删除；可将状态改为「离职」');
          const ok = await ui.confirm({ title: '删除员工', message: '确定删除员工 ' + util.esc(e.name) + ' 吗？' + (linked ? '<br><span class="text-red">其登录账号 ' + util.esc(linked.account) + ' 将一并删除。</span>' : ''), confirmText: '删除', danger: true });
          if (!ok) return;
          if (linked) {
            Store.meta.users = Store.meta.users.filter((u) => u.id !== linked.id);
            Store.log('删除员工登录账号', e.name + ' · ' + linked.account);
          }
          Store.data.employees = Store.data.employees.filter((x) => x.id !== e.id);
          Store.log('删除员工', e.name);
          Store.save();
          ui.toast(linked ? '员工及登录账号已删除' : '员工已删除', 'success');
          refresh();
        }),
        'query-payroll': () => { const m = root.querySelector('#payroll-month'); if (m && m.value) { state.payrollMonth = m.value; refresh(); } },
        'generate-payroll': () => ui.run(async () => {
          if (state.payrollMonth > util.todayStr().slice(0, 7)) throw new Error('不能生成未来月份的工资');
          const date = state.payrollMonth === util.todayStr().slice(0, 7) ? util.todayStr() : util.endOfMonth(state.payrollMonth + '-01');
          const res = Store.generatePayroll(state.payrollMonth, { date });
          if (res.created) ui.toast('已生成 ' + res.created + ' 条工资记录，应发合计 ' + util.fmtMoney(res.totalGross), 'success');
          else ui.toast('该月工资已全部生成，无需重复生成', 'info');
          refresh();
        }),
        'pay-payroll': (ds) => ui.run(async () => {
          const p = findPay(ds.id); if (!p) return;
          const ok = await ui.confirm({ title: '发放工资', message: '确定发放 <b>' + util.esc(p.employeeName) + '</b> ' + util.esc(p.month) + ' 工资吗？实发 <b>' + util.fmtMoney(p.net) + '</b>，将同时生成银行付款凭证。', confirmText: '确认发放' });
          if (!ok) return;
          Store.payPayroll(p.id); ui.toast('工资已发放', 'success'); refresh();
        }),
        'export-employees': () => ui.exportCSV('员工档案', ['工号', '姓名', '部门', '职位', '职级', '手机', '邮箱', '入职日期', '基本工资', '津贴', '状态', '登录账号', '登录状态', '系统角色', '备注'], employeesSorted(d.employees).map((e) => {
          const u = Store.userForEmployee(e);
          return [e.code, e.name, e.dept, e.position, e.level, e.phone, e.email, e.hireDate, e.baseSalary, e.allowance, e.status, u ? u.account : '', u ? (u.status === '启用' ? '已开通' : '已停用') : '未开通', u ? Store.roleName(u.roleId) : '', e.note];
        })),
        'export-payroll': () => ui.exportCSV('工资表', ['月份', '员工', '部门', '基本工资', '津贴', '加班费', '缺勤扣款', '社保', '个税', '实发工资', '状态'], d.payrolls.filter((p) => p.month === state.payrollMonth).map((p) => [p.month, p.employeeName, p.dept, p.base, p.allowance, p.overtimePay, p.absenceDeduction, p.social, p.tax, p.net, p.status]))
      });
      ui.activateFilters(root);
    }
  };
})();
