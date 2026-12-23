/* 晓枫 ERP · 考勤（员工自助 + 考勤管理） */
(function () {
  'use strict';
  const XF = window.XF, Store = XF.Store, ui = XF.ui, util = XF.util;
  XF.pages = XF.pages || {};
  const todayInit = util.todayStr();
  const state = { tab: '', month: todayInit.slice(0, 7), userId: '' };

  function refresh() { if (XF.app && XF.app.refresh) XF.app.refresh(); }
  function searchAttrs(parts, status) { return 'data-search="' + util.esc((parts || []).join(' ').toLowerCase()) + '" data-status="' + util.esc(status || '') + '"'; }
  function recordsFor(month, employeeId) {
    return (Store.data.attendance || []).filter((a) => a.date.slice(0, 7) === month && (!employeeId || a.employeeId === employeeId)).slice().sort((a, b) => b.date.localeCompare(a.date));
  }
  function presentCount(records) { return records.filter((a) => ['出勤', '迟到', '加班', '出差'].indexOf(a.status) >= 0).length; }
  function abnormalCount(records) { return records.filter((a) => ['迟到', '缺勤'].indexOf(a.status) >= 0).length; }
  function overtimeSum(records) { return records.reduce((s, a) => s + (Number(a.overtimeHours) || 0), 0); }
  function updateCell(rec) {
    const time = rec.updatedAt || rec.createdAt || '';
    const by = rec.updatedBy || rec.createdBy || '';
    return '<div class="cell-main">' + util.esc(String(time).slice(0, 16) || '—') + '</div>' + (by ? '<div class="cell-sub">' + util.esc(by) + '</div>' : '');
  }
  function requireManager() {
    if (!Store.canManageAttendance()) throw new Error('当前岗位没有考勤管理权限');
  }

  function openAttendanceForm(existing) {
    requireManager();
    const all = Store.data.employees || [];
    const eligible = all.filter((e) => (existing && e.id === existing.employeeId) || (e.status !== '离职' && Store.attendanceRequiredForEmployee(e)));
    if (!eligible.length) throw new Error('没有需要考勤的在职员工');
    const employeeOptions = eligible.map((e) => ({ value: e.id, label: e.name + ' · ' + (e.dept || '') + (e.status === '离职' ? ' · 离职' : '') }));
    const currentMonth = util.todayStr().slice(0, 7);
    const defaultDate = state.month === currentMonth ? util.todayStr() : (state.month + '-01');
    const fields = [
      { name: 'date', label: '考勤日期', type: 'date', required: true },
      { name: 'employeeId', label: '员工', type: 'select', required: true, options: employeeOptions },
      { name: 'status', label: '考勤状态', type: 'select', required: true, options: XF.ATTENDANCE_STATUS },
      { name: 'overtimeHours', label: '加班小时', type: 'number', min: 0, step: 0.5 },
      { name: 'note', label: '备注', type: 'textarea', rows: 2, span: 'full' }
    ];
    ui.openForm({
      title: existing ? '编辑考勤' : '登记考勤', size: 'md', fields,
      values: existing ? { date: existing.date, employeeId: existing.employeeId, status: existing.status, overtimeHours: existing.overtimeHours || 0, note: existing.note || '' } : { date: defaultDate, employeeId: eligible[0].id, status: '出勤', overtimeHours: 0, note: '' },
      onSubmit(v) {
        const saved = Store.saveAttendance(v, existing && existing.id);
        state.month = String(saved.date).slice(0, 7);
        ui.toast(existing ? '考勤记录已更新' : '考勤记录已保存', 'success');
        refresh();
      },
      extraHtml: '<div class="report-note">保存后数据会立即写入 MySQL 数据库；员工端刷新页面即可看到最新记录。</div>'
    });
  }

  XF.pages.attendance = {
    render(root) {
      const allowSelf = Store.canViewOwnAttendance();
      const allowManage = Store.canManageAttendance();
      if (!allowSelf && !allowManage) {
        root.innerHTML = '<div class="page"><div class="forbidden"><div class="forbidden-icon">' + ui.icon('lock') + '</div><h2>没有考勤权限</h2><p>当前账号未关联需考勤的员工档案，也不在负责考勤管理的岗位上。</p><button class="btn btn-primary" data-goto="dashboard">返回工作台</button></div></div>';
        return;
      }
      const me = Store.currentUser();
      const uid = me ? me.id : '';
      if (state.userId !== uid) { state.userId = uid; state.tab = allowManage ? 'manage' : 'mine'; }
      if (state.tab === 'mine' && !allowSelf) state.tab = 'manage';
      if (state.tab === 'manage' && !allowManage) state.tab = 'mine';
      if (!state.tab) state.tab = allowManage ? 'manage' : 'mine';

      const emp = Store.currentEmployee();
      const pos = emp ? Store.employeePosition(emp) : null;
      const monthRecords = recordsFor(state.month);
      const myRecords = emp ? recordsFor(state.month, emp.id) : [];
      const requiredEmployees = Store.employeesRequiringAttendance();
      const isSelf = state.tab === 'mine';
      const tabActions = '<span class="tag tag-green" title="保存后立即写入 MySQL 数据库">服务端保存</span>' + (state.tab === 'manage' ? '<button class="btn btn-primary" data-act="new-attendance">' + ui.icon('plus') + '登记考勤</button>' : '');
      const desc = isSelf
        ? (emp ? '当前员工：' + emp.name + ' · ' + (emp.dept || '') + ' / ' + (emp.position || '') + ' · 当前岗位需考勤；本人只能查看自己的记录，数据保存后即时刷新。' : '当前账号未关联员工档案。')
        : '当前岗位：' + (pos ? pos.name : (Store.currentRole() ? Store.currentRole().name : '管理员')) + ' · 可维护所有需考勤员工的考勤记录，保存后立即生效并实时刷新。';

      const stats = isSelf
        ? ui.stats([
          { label: '本月记录', value: myRecords.length + ' <small>条</small>', foot: '<span class="muted">' + util.esc(state.month) + '</span>', icon: 'calendar', tone: 'brand' },
          { label: '实到', value: presentCount(myRecords) + ' <small>天</small>', foot: '<span class="muted">含迟到、加班、出差</span>', icon: 'check', tone: 'green' },
          { label: '异常', value: abnormalCount(myRecords) + ' <small>次</small>', foot: '<span class="' + (abnormalCount(myRecords) ? 'text-red' : 'muted') + '">' + (abnormalCount(myRecords) ? '迟到或缺勤，请核实' : '无迟到和缺勤') + '</span>', icon: 'alert', tone: 'amber' },
          { label: '加班小时', value: util.fmtNum(overtimeSum(myRecords), 1) + ' <small>小时</small>', foot: '<span class="muted">按登记工时汇总</span>', icon: 'clock', tone: 'purple' }
        ])
        : ui.stats([
          { label: '需考勤员工', value: requiredEmployees.length + ' <small>人</small>', foot: '<span class="muted">按岗位「需考勤」规则</span>', icon: 'user', tone: 'brand' },
          { label: '本月记录', value: monthRecords.length + ' <small>条</small>', foot: '<span class="muted">' + util.esc(state.month) + '</span>', icon: 'calendar', tone: 'blue' },
          { label: '异常记录', value: abnormalCount(monthRecords) + ' <small>条</small>', foot: '<span class="' + (abnormalCount(monthRecords) ? 'text-red' : 'muted') + '">' + (abnormalCount(monthRecords) ? '含迟到、缺勤' : '无迟到、缺勤') + '</span>', icon: 'alert', tone: 'amber' },
          { label: '加班小时', value: util.fmtNum(overtimeSum(monthRecords), 1) + ' <small>小时</small>', foot: '<span class="muted">所有记录合计</span>', icon: 'clock', tone: 'green' }
        ]);

      const tabsHtml = (allowSelf && allowManage)
        ? ui.tabs([
          { id: 'mine', label: '我的考勤', count: myRecords.length },
          { id: 'manage', label: '考勤管理', count: monthRecords.length }
        ], state.tab)
        : '';

      let content = '';
      if (isSelf) {
        const rows = myRecords.map((a) => ({ a }));
        const columns = [
          { label: '日期', render: (x) => util.esc(x.a.date) },
          { label: '考勤状态', render: (x) => ui.badge(x.a.status) },
          { label: '加班小时', align: 'num', render: (x) => util.fmtNum(x.a.overtimeHours || 0, 1) },
          { label: '备注', render: (x) => '<div class="clamp" title="' + util.esc(x.a.note || '') + '">' + util.esc(x.a.note || '—') + '</div>' },
          { label: '最后更新', render: (x) => updateCell(x.a) }
        ];
        const toolbar = '<label class="inline-label">月份</label><input class="input input-date" type="month" id="attendance-month" value="' + util.esc(state.month) + '"><button class="btn btn-primary btn-sm" data-act="query-attendance">查询</button><span class="spacer"></span><span class="muted small">仅本人可见</span>';
        content = '<div class="report-note">以下为本人考勤记录，由负责考勤的岗位维护；管理员修改后即时同步。</div>' +
          ui.card({ body: toolbar + ui.table({ id: 'attendance-mine-table', columns, rows, empty: '该月还没有我的考勤记录' }) });
      } else {
        const rows = monthRecords.map((a) => {
          const emp2 = Store.employee(a.employeeId) || {};
          return { a, emp: emp2, attrs: searchAttrs([a.date, emp2.name, emp2.dept, a.status, a.note, a.updatedBy, a.createdBy], a.status) };
        });
        const columns = [
          { label: '日期', render: (x) => util.esc(x.a.date) },
          { label: '员工', render: (x) => '<div class="cell-main">' + util.esc(x.emp.name || '—') + '</div><div class="cell-sub">' + util.esc(x.emp.dept || '') + '</div>' },
          { label: '考勤状态', render: (x) => ui.badge(x.a.status) },
          { label: '加班小时', align: 'num', render: (x) => util.fmtNum(x.a.overtimeHours || 0, 1) },
          { label: '备注', render: (x) => '<div class="clamp" title="' + util.esc(x.a.note || '') + '">' + util.esc(x.a.note || '—') + '</div>' },
          { label: '最后更新', render: (x) => updateCell(x.a) },
          { label: '操作', align: 'actions', render: (x) => '<div class="row-actions">' + ui.actionBtn('编辑', 'edit-attendance', { id: x.a.id }, { icon: 'edit', iconOnly: true }) + ui.actionBtn('删除', 'delete-attendance', { id: x.a.id }, { icon: 'trash', iconOnly: true, danger: true }) + '</div>' }
        ];
        const monthBar = '<div class="toolbar" style="margin-bottom:8px"><label class="inline-label">月份</label><input class="input input-date" type="month" id="attendance-month" value="' + util.esc(state.month) + '"><button class="btn btn-primary btn-sm" data-act="query-attendance">查询</button><span class="spacer"></span><button class="btn" data-act="export-attendance">' + ui.icon('download') + '导出</button></div>';
        const filterBar = '<div class="toolbar">' + ui.filterInput('attendance-manage-table', '搜索员工、部门、备注…') + ui.filterSelect('attendance-manage-table', XF.ATTENDANCE_STATUS, '全部状态') + '<span class="spacer"></span><span class="muted small">共 <span data-filter-count="#attendance-manage-table">' + rows.length + '</span> 条</span></div>';
        content = ui.card({
          body: '<div class="report-note">考勤范围：经营层及职能部门岗位需考勤；治理层（执行董事/监事）默认免考勤。可在「人事工资 → 组织架构 → 岗位管理」中调整。修改、登记或删除后立即生效，并同步到员工端「我的考勤」。</div>' +
            monthBar + filterBar + ui.table({ id: 'attendance-manage-table', columns, rows, rowAttrs: (x) => x.attrs, empty: '该月还没有考勤记录，请点击右上角「登记考勤」' })
        });
      }

      root.innerHTML = '<div class="page">' + ui.pageHead('考勤', desc, tabActions) + stats + tabsHtml + content + '</div>';

      const findAtt = (id) => (Store.data.attendance || []).find((a) => a.id === id);
      ui.bindActs(root, {
        tab: (ds) => { state.tab = ds.tab; refresh(); },
        'new-attendance': () => openAttendanceForm(null),
        'edit-attendance': (ds) => { requireManager(); const a = findAtt(ds.id); if (a) openAttendanceForm(a); },
        'delete-attendance': (ds) => ui.run(async () => {
          requireManager();
          const a = findAtt(ds.id); if (!a) return;
          const emp = Store.employee(a.employeeId) || {};
          const ok = await ui.confirm({ title: '删除考勤', message: '确定删除 <b>' + util.esc(emp.name || '') + '</b> ' + util.esc(a.date) + ' 的考勤记录吗？', confirmText: '删除', danger: true });
          if (!ok) return;
          Store.deleteAttendance(a.id);
          ui.toast('考勤记录已删除', 'success');
          refresh();
        }),
        'query-attendance': () => {
          const m = root.querySelector('#attendance-month');
          if (m && m.value) { state.month = m.value; refresh(); }
        },
        'export-attendance': () => {
          requireManager();
          const records = recordsFor(state.month);
          ui.exportCSV('考勤记录', ['日期', '员工', '部门', '考勤状态', '加班小时', '备注', '最后更新', '更新人'], records.map((a) => {
            const emp = Store.employee(a.employeeId) || {};
            return [a.date, emp.name || '', emp.dept || '', a.status, a.overtimeHours || 0, a.note || '', a.updatedAt || a.createdAt || '', a.updatedBy || a.createdBy || ''];
          }));
        }
      });
      ui.activateFilters(root);
    }
  };
})();
