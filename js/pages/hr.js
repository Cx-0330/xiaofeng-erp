/* 晓枫 ERP · 人事工资 */
(function () {
  'use strict';
  const XF = window.XF, Store = XF.Store, ui = XF.ui, util = XF.util;
  XF.pages = XF.pages || {};
  const todayInit = util.todayStr();
  const state = { tab: 'employees', attendanceMonth: todayInit.slice(0, 7), payrollMonth: todayInit.slice(0, 7) };

  function refresh() { if (XF.app && XF.app.refresh) XF.app.refresh(); }
  function searchAttrs(parts, status) { return 'data-search="' + util.esc((parts || []).join(' ').toLowerCase()) + '" data-status="' + util.esc(status || '') + '"'; }
  function employeeOptions(selected) {
    return Store.data.employees.map((e) => '<option value="' + util.esc(e.id) + '"' + (e.id === selected ? ' selected' : '') + '>' + util.esc(e.name) + ' · ' + util.esc(e.dept || '') + '</option>').join('');
  }

  /* ---------- 员工 ---------- */
  function openEmployeeForm(existing) {
    const fields = [
      { name: 'code', label: '工号', type: 'text', required: true },
      { name: 'name', label: '姓名', type: 'text', required: true },
      { name: 'dept', label: '部门', type: 'text', required: true },
      { name: 'position', label: '职位', type: 'text' },
      { name: 'phone', label: '手机', type: 'text' },
      { name: 'email', label: '邮箱', type: 'text' },
      { name: 'hireDate', label: '入职日期', type: 'date', required: true },
      { name: 'baseSalary', label: '基本工资', type: 'number', required: true, min: 0, step: 0.01 },
      { name: 'allowance', label: '津贴', type: 'number', min: 0, step: 0.01 },
      { name: 'status', label: '状态', type: 'select', required: true, options: ['在职', '离职'] },
      { name: 'note', label: '备注', type: 'textarea', rows: 2, span: 'full' }
    ];
    ui.openForm({
      title: existing ? '编辑员工' : '新增员工', size: 'lg', fields,
      values: existing ? {
        code: existing.code, name: existing.name, dept: existing.dept, position: existing.position || '', phone: existing.phone || '',
        email: existing.email || '', hireDate: existing.hireDate, baseSalary: existing.baseSalary, allowance: existing.allowance || 0,
        status: existing.status, note: existing.note || ''
      } : { code: util.nextCode('E', Store.data.employees, 3), name: '', dept: '', position: '', phone: '', email: '', hireDate: util.todayStr(), baseSalary: 6000, allowance: 0, status: '在职', note: '' },
      onSubmit(v) {
        if (!v.name || !v.name.trim()) throw new Error('请输入员工姓名');
        if (!v.code || !v.code.trim()) throw new Error('请输入工号');
        if (Store.data.employees.some((e) => e.code === v.code.trim() && (!existing || e.id !== existing.id))) throw new Error('工号已存在');
        if (existing) {
          Object.assign(existing, { code: v.code.trim(), name: v.name.trim(), dept: v.dept, position: v.position, phone: v.phone, email: v.email, hireDate: v.hireDate, baseSalary: v.baseSalary, allowance: v.allowance || 0, status: v.status, note: v.note });
          Store.log('编辑员工', existing.name + ' · ' + existing.dept);
        } else {
          const emp = { id: util.uid('emp'), code: v.code.trim(), name: v.name.trim(), dept: v.dept, position: v.position, phone: v.phone, email: v.email, hireDate: v.hireDate, baseSalary: v.baseSalary, allowance: v.allowance || 0, status: v.status, note: v.note, createdAt: util.nowStr() };
          Store.data.employees.push(emp);
          Store.log('新增员工', emp.name + ' · ' + emp.dept);
        }
        Store.save(); ui.toast(existing ? '员工信息已更新' : '员工已添加', 'success'); refresh();
      }
    });
  }

  /* ---------- 考勤 ---------- */
  function openAttendanceForm(existing) {
    const fields = [
      { name: 'date', label: '考勤日期', type: 'date', required: true },
      { name: 'employeeId', label: '员工', type: 'select', required: true, options: Store.data.employees.map((e) => ({ value: e.id, label: e.name + ' · ' + e.dept })) },
      { name: 'status', label: '考勤状态', type: 'select', required: true, options: XF.ATTENDANCE_STATUS },
      { name: 'overtimeHours', label: '加班小时', type: 'number', min: 0, step: 0.5 },
      { name: 'note', label: '备注', type: 'textarea', rows: 2, span: 'full' }
    ];
    ui.openForm({
      title: existing ? '编辑考勤' : '登记考勤', size: 'md', fields,
      values: existing ? { date: existing.date, employeeId: existing.employeeId, status: existing.status, overtimeHours: existing.overtimeHours || 0, note: existing.note || '' } : { date: util.todayStr(), employeeId: (Store.data.employees[0] || {}).id || '', status: '出勤', overtimeHours: 0, note: '' },
      onSubmit(v) {
        if (!v.employeeId) throw new Error('请选择员工');
        if (Store.data.attendance.some((a) => a.employeeId === v.employeeId && a.date === v.date && (!existing || a.id !== existing.id))) throw new Error('该员工当天已有考勤记录');
        if (existing) {
          Object.assign(existing, { date: v.date, employeeId: v.employeeId, status: v.status, overtimeHours: v.overtimeHours || 0, note: v.note });
          Store.log('编辑考勤', existing.date + ' · ' + Store.nameOf('employee', existing.employeeId));
        } else {
          Store.data.attendance.push({ id: util.uid('att'), date: v.date, employeeId: v.employeeId, status: v.status, overtimeHours: v.overtimeHours || 0, note: v.note, createdAt: util.nowStr() });
          Store.log('登记考勤', v.date + ' · ' + Store.nameOf('employee', v.employeeId) + ' · ' + v.status);
        }
        Store.save(); ui.toast('考勤记录已保存', 'success'); refresh();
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
      const depts = util.uniq(activeEmps.map((e) => e.dept).filter(Boolean));
      const curPayroll = d.payrolls.filter((p) => p.month === currentMonth);
      const curGross = curPayroll.reduce((s, p) => s + p.gross, 0);
      const curPending = curPayroll.filter((p) => p.status === '待发放').length;
      const stats = ui.stats([
        { label: '在职员工', value: activeEmps.length + ' <small>人</small>', foot: '<span class="muted">' + depts.length + ' 个部门</span>', icon: 'hr', tone: 'brand' },
        { label: '本月应发工资', value: util.fmtMoney(curGross, 0), foot: '<span class="muted">已生成 ' + curPayroll.length + ' 条工资记录</span>', icon: 'wallet', tone: 'blue' },
        { label: '本月待发放', value: curPending + ' <small>人</small>', foot: '<span class="' + (curPending ? 'text-red' : 'muted') + '">' + (curPending ? '请及时发放工资' : '本月工资已全部发放') + '</span>', icon: 'clock', tone: 'amber' },
        { label: '本月考勤记录', value: d.attendance.filter((a) => a.date.slice(0, 7) === currentMonth).length + ' <small>条</small>', foot: '<span class="muted">含加班、请假、缺勤</span>', icon: 'calendar', tone: 'green' }
      ]);

      const headerAction = state.tab === 'employees' ? '<button class="btn btn-primary" data-act="new-employee">' + ui.icon('plus') + '新增员工</button>'
        : state.tab === 'attendance' ? '<button class="btn btn-primary" data-act="new-attendance">' + ui.icon('plus') + '登记考勤</button>'
          : '<button class="btn btn-primary" data-act="generate-payroll">' + ui.icon('wallet') + '生成 ' + util.esc(state.payrollMonth) + ' 工资</button>';

      const tabsHtml = ui.tabs([
        { id: 'employees', label: '员工档案', count: d.employees.length },
        { id: 'attendance', label: '考勤管理' },
        { id: 'payroll', label: '工资管理', count: d.payrolls.length }
      ], state.tab);

      let content = '';
      if (state.tab === 'employees') {
        const rows = d.employees.map((e) => ({ e, attrs: searchAttrs([e.code, e.name, e.dept, e.position, e.phone, e.status], e.status) }));
        const columns = [
          { label: '工号 / 姓名', render: (x) => '<div class="cell-main">' + util.esc(x.e.name) + '</div><div class="cell-sub">' + util.esc(x.e.code) + '</div>' },
          { label: '部门 / 职位', render: (x) => '<div class="cell-main">' + util.esc(x.e.dept) + '</div><div class="cell-sub">' + util.esc(x.e.position || '—') + '</div>' },
          { label: '手机', render: (x) => util.esc(x.e.phone || '—') },
          { label: '入职日期', render: (x) => util.esc(x.e.hireDate) },
          { label: '基本工资', align: 'num', render: (x) => util.fmtMoney(x.e.baseSalary) },
          { label: '状态', render: (x) => ui.badge(x.e.status) },
          { label: '操作', align: 'actions', render: (x) => '<div class="row-actions">' + ui.actionBtn('编辑', 'edit-employee', { id: x.e.id }, { icon: 'edit', iconOnly: true }) + ui.actionBtn('删除', 'delete-employee', { id: x.e.id }, { icon: 'trash', iconOnly: true, danger: true }) + '</div>' }
        ];
        content = ui.card({ body: ui.toolbar(ui.filterInput('hr-employee-table', '搜索姓名、工号、部门…') + ui.filterSelect('hr-employee-table', ['在职', '离职'], '全部状态') + '<span class="spacer"></span><button class="btn" data-act="export-employees">' + ui.icon('download') + '导出</button>') + ui.table({ id: 'hr-employee-table', columns, rows, rowAttrs: (x) => x.attrs, empty: '还没有员工' }) });
      } else if (state.tab === 'attendance') {
        const rows = d.attendance.filter((a) => a.date.slice(0, 7) === state.attendanceMonth).slice().sort((a, b) => b.date.localeCompare(a.date)).map((a) => {
          const emp = Store.employee(a.employeeId) || {};
          return { a, emp, attrs: searchAttrs([a.date, emp.name, emp.dept, a.status, a.note], a.status) };
        });
        const columns = [
          { label: '日期', render: (x) => util.esc(x.a.date) },
          { label: '员工', render: (x) => '<div class="cell-main">' + util.esc(x.emp.name || '—') + '</div><div class="cell-sub">' + util.esc(x.emp.dept || '') + '</div>' },
          { label: '考勤状态', render: (x) => ui.badge(x.a.status) },
          { label: '加班小时', align: 'num', render: (x) => util.fmtNum(x.a.overtimeHours || 0, 1) },
          { label: '备注', render: (x) => '<div class="clamp" title="' + util.esc(x.a.note) + '">' + util.esc(x.a.note || '—') + '</div>' },
          { label: '操作', align: 'actions', render: (x) => '<div class="row-actions">' + ui.actionBtn('编辑', 'edit-attendance', { id: x.a.id }, { icon: 'edit', iconOnly: true }) + ui.actionBtn('删除', 'delete-attendance', { id: x.a.id }, { icon: 'trash', iconOnly: true, danger: true }) + '</div>' }
        ];
        content = ui.card({ body: ui.toolbar('<label class="inline-label">月份</label><input class="input input-date" type="month" id="att-month" value="' + util.esc(state.attendanceMonth) + '"><button class="btn btn-primary btn-sm" data-act="query-attendance">查询</button>' + ui.filterInput('hr-attendance-table', '搜索员工、部门、备注…') + ui.filterSelect('hr-attendance-table', XF.ATTENDANCE_STATUS, '全部状态') + '<span class="spacer"></span><button class="btn" data-act="export-attendance">' + ui.icon('download') + '导出</button>') + ui.table({ id: 'hr-attendance-table', columns, rows, rowAttrs: (x) => x.attrs, empty: '该月还没有考勤记录' }) });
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

      root.innerHTML = '<div class="page">' + ui.pageHead('人事工资', '员工档案、考勤与工资核算一体化，支持按月生成工资、代扣社保个税与发放凭证。', headerAction) + stats + tabsHtml + content + '</div>';

      const findEmp = (id) => d.employees.find((e) => e.id === id);
      const findAtt = (id) => d.attendance.find((a) => a.id === id);
      const findPay = (id) => d.payrolls.find((p) => p.id === id);
      ui.bindActs(root, {
        tab: (ds) => { state.tab = ds.tab; refresh(); },
        'new-employee': () => openEmployeeForm(null),
        'edit-employee': (ds) => { const e = findEmp(ds.id); if (e) openEmployeeForm(e); },
        'new-attendance': () => openAttendanceForm(null),
        'edit-attendance': (ds) => { const a = findAtt(ds.id); if (a) openAttendanceForm(a); },
        'view-payslip': (ds) => { const p = findPay(ds.id); if (p) openPayslip(p); },
        'delete-employee': (ds) => ui.run(async () => {
          const e = findEmp(ds.id); if (!e) return;
          if (Store.inUse('employee', e.id)) throw new Error('该员工已有考勤或工资记录，不能删除；可将状态改为「离职」');
          const ok = await ui.confirm({ title: '删除员工', message: '确定删除员工 ' + util.esc(e.name) + ' 吗？', confirmText: '删除', danger: true });
          if (!ok) return;
          Store.data.employees = Store.data.employees.filter((x) => x.id !== e.id); Store.log('删除员工', e.name); Store.save(); ui.toast('员工已删除', 'success'); refresh();
        }),
        'delete-attendance': (ds) => ui.run(async () => {
          const a = findAtt(ds.id); if (!a) return;
          const ok = await ui.confirm({ title: '删除考勤', message: '确定删除 ' + util.esc(a.date) + ' 的考勤记录吗？', confirmText: '删除', danger: true });
          if (!ok) return;
          Store.data.attendance = Store.data.attendance.filter((x) => x.id !== a.id); Store.log('删除考勤', a.date + ' · ' + Store.nameOf('employee', a.employeeId)); Store.save(); ui.toast('考勤记录已删除', 'success'); refresh();
        }),
        'query-attendance': () => { const m = root.querySelector('#att-month'); if (m && m.value) { state.attendanceMonth = m.value; refresh(); } },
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
        'export-employees': () => ui.exportCSV('员工档案', ['工号', '姓名', '部门', '职位', '手机', '邮箱', '入职日期', '基本工资', '津贴', '状态', '备注'], d.employees.map((e) => [e.code, e.name, e.dept, e.position, e.phone, e.email, e.hireDate, e.baseSalary, e.allowance, e.status, e.note])),
        'export-attendance': () => ui.exportCSV('考勤记录', ['日期', '员工', '部门', '状态', '加班小时', '备注'], d.attendance.filter((a) => a.date.slice(0, 7) === state.attendanceMonth).map((a) => { const emp = Store.employee(a.employeeId) || {}; return [a.date, emp.name || '', emp.dept || '', a.status, a.overtimeHours || 0, a.note]; })),
        'export-payroll': () => ui.exportCSV('工资表', ['月份', '员工', '部门', '基本工资', '津贴', '加班费', '缺勤扣款', '社保', '个税', '实发工资', '状态'], d.payrolls.filter((p) => p.month === state.payrollMonth).map((p) => [p.month, p.employeeName, p.dept, p.base, p.allowance, p.overtimePay, p.absenceDeduction, p.social, p.tax, p.net, p.status]))
      });
      ui.activateFilters(root);
    }
  };
})();
