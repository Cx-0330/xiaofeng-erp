/* 晓枫 ERP · 工作台（按岗位画像 + 数据范围展示） */
(function () {
  'use strict';
  const XF = window.XF, Store = XF.Store, ui = XF.ui, util = XF.util, chart = XF.chart;
  XF.pages = XF.pages || {};

  function delta(curr, prev) {
    if (!prev) return '<span class="muted">较上月 —</span>';
    const p = util.pctChange(curr, prev);
    const up = p >= 0;
    return '<span class="' + (up ? 'text-green' : 'text-red') + '">' + (up ? '↑' : '↓') + ' ' + util.fmtPct(Math.abs(p)) + '</span> <span class="muted">环比上月</span>';
  }
  function inNames(ctx, name) { return !!(ctx.all || (ctx.names || []).indexOf(name) >= 0); }
  function inEmployees(ctx, id) { return !!(ctx.all || (ctx.employeeIds || []).indexOf(id) >= 0); }
  function inUsers(ctx, id) { return !!(ctx.all || (ctx.userIds || []).indexOf(id) >= 0); }
  function sum(arr, field) { return util.round2((arr || []).reduce((s, x) => s + (Number(x[field]) || 0), 0)); }
  function sumBy(arr, field, test) { return util.round2((arr || []).filter(test).reduce((s, x) => s + (Number(x[field]) || 0), 0)); }
  function text(value) { return util.esc(value == null ? '' : String(value)); }
  function clip(value, max) {
    const s = String(value == null ? '' : value);
    return util.esc(s.length > max ? s.slice(0, max) + '…' : s);
  }
  function money(value) { return util.fmtMoney(Number(value) || 0); }
  function listHtml(items, emptyText, limit, grid) {
    items = items || [];
    if (!items.length) return ui.empty(emptyText || '暂无数据');
    return '<div class="attention-list' + (grid ? ' attention-grid' : '') + '">' + items.slice(0, limit || 7).map((it) => {
      const tone = it.tone || 'blue';
      return '<button class="attention-item" data-goto="' + util.esc(it.goto || 'dashboard') + '">' +
        '<span class="attention-dot badge-' + tone + '">' + ui.icon(it.icon || 'bell') + '</span>' +
        '<span class="attention-main"><span class="attention-title">' + text(it.title || '') + '</span><span class="attention-text">' + text(it.text || '') + '</span></span>' +
        (it.tag ? '<span class="attention-tag">' + text(it.tag) + '</span>' : '') +
        '</button>';
    }).join('') + '</div>';
  }
  function cardList(title, subtitle, items, emptyText, extra, limit, grid) {
    return ui.card({ title, subtitle, extra, body: listHtml(items, emptyText, limit, grid) });
  }
  function mountWall(slot, cards) {
    if (!slot) return;
    cards = (cards || []).filter(Boolean);
    if (!cards.length) { slot.innerHTML = ''; return; }
    const width = slot.clientWidth || 0;
    const useTwo = cards.length >= 4 && width >= 900;
    if (!useTwo) {
      slot.innerHTML = '<div class="dash-cols"><div class="dash-col">' + cards.join('') + '</div></div>';
      return;
    }
    const gap = 18;
    const colWidth = Math.max(320, Math.floor((width - gap) / 2));
    const measure = document.createElement('div');
    measure.className = 'dash-col';
    measure.style.cssText = 'position:fixed;left:-10000px;top:0;visibility:hidden;pointer-events:none;width:' + colWidth + 'px;';
    document.body.appendChild(measure);
    const heights = [];
    cards.forEach((html) => {
      const holder = document.createElement('div');
      holder.innerHTML = html;
      const card = holder.firstElementChild;
      if (!card) { heights.push(0); return; }
      measure.appendChild(card);
      heights.push(card.offsetHeight || 0);
    });
    measure.remove();
    // 前两张卡片分别放在左右列，保证主卡片并排；其余卡片枚举分配，尽量让两列高度接近。
    const n = cards.length;
    let best = null;
    const combos = 1 << Math.max(0, n - 2);
    for (let mask = 0; mask < combos; mask++) {
      const sides = new Array(n);
      sides[0] = 0;
      sides[1] = 1;
      for (let i = 2; i < n; i++) sides[i] = (mask >> (i - 2)) & 1;
      let left = 0, right = 0;
      for (let i = 0; i < n; i++) {
        const h = (heights[i] || 0) + gap;
        if (sides[i] === 0) left += h; else right += h;
      }
      const max = Math.max(left, right);
      const diff = Math.abs(left - right);
      if (!best || max < best.max - 0.5 || (Math.abs(max - best.max) <= 0.5 && diff < best.diff)) {
        best = { max, diff, sides };
      }
    }
    const cols = [[], []];
    cards.forEach((html, i) => { cols[best.sides[i]].push(html); });
    slot.innerHTML = '<div class="dash-cols"><div class="dash-col">' + cols[0].join('') + '</div><div class="dash-col">' + cols[1].join('') + '</div></div>';
  }
  function agingHtml(label, rows, total) {
    const buckets = ['未到期', '1-30天', '31-60天', '61-90天', '90天以上'];
    const sums = {};
    buckets.forEach((b) => { sums[b] = 0; });
    (rows || []).forEach((r) => { if (sums[r.bucket] != null) sums[r.bucket] += Number(r.outstanding) || 0; });
    return '<div class="aging-bar"><div class="aging-total"><span>' + text(label) + '</span><b>' + money(total) + '</b></div>' +
      buckets.map((b) => '<div class="aging-item"><span>' + b + '</span><b>' + money(sums[b]) + '</b></div>').join('') +
      '</div>';
  }
  function statItem(label, value, foot, icon, tone) {
    return { label, value, foot, icon, tone };
  }
  function personalAttendanceCard(profile, base, limit) {
    if (!Store.canViewOwnAttendance() || !base.employee) return '';
    const emp = base.employee;
    const rows = base.myAttendance.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, limit || 3);
    const body = '<div class="aging-bar">' +
      '<div class="aging-total"><span>本月记录</span><b>' + base.myAttendance.length + ' 条</b></div>' +
      '<div class="aging-item"><span>实到</span><b>' + base.myPresent + ' 天</b></div>' +
      '<div class="aging-item"><span>异常</span><b class="' + (base.myAbnormal ? 'text-red' : '') + '">' + base.myAbnormal + ' 次</b></div>' +
      '<div class="aging-item"><span>加班</span><b>' + util.fmtNum(base.myOvertime, 1) + ' 小时</b></div>' +
      '</div>' +
      (rows.length ? '<div class="log-list">' + rows.map((a) =>
        '<div class="log-item"><span class="log-time">' + text(String(a.date || '').slice(5)) + '</span><span class="log-body">' +
        ui.badge(a.status) + ' · ' + util.fmtNum(a.overtimeHours || 0, 1) + ' 小时' +
        (a.note ? '<span class="log-detail">' + text(a.note) + '</span>' : '') +
        '</span></div>').join('') + '</div>' : ui.empty('本月还没有考勤记录'));
    return ui.card({
      title: '我的考勤',
      subtitle: base.monthPrefix + ' · ' + emp.name + ' · ' + (emp.dept || ''),
      extra: '<button class="btn btn-sm" data-goto="attendance">' + ui.icon('calendar') + '查看全部</button>',
      body
    });
  }
  function announcementsAndQuickCard(profile, base) {
    const canOa = Store.can('oa');
    const anns = (base.d.announcements || []).slice().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 3);
    let body = '';
    if (canOa) {
      body += anns.length ? '<div class="attention-list">' + anns.map((a) =>
        '<button class="attention-item" data-goto="oa"><span class="attention-dot badge-brand">' + ui.icon('bell') + '</span>' +
        '<span class="attention-main"><span class="attention-title">' + text(a.title) + '</span><span class="attention-text">' + clip(a.content, 64) + '</span></span>' +
        '<span class="attention-tag">' + (a.pinned ? '置顶' : text(String(a.createdAt || '').slice(5, 16))) + '</span></button>').join('') + '</div>'
        : ui.empty('暂无公告');
    }
    const links = quickModules(profile);
    if (links.length) {
      body += '<div class="bs-sub">常用入口</div><div class="toolbar" style="margin-bottom:0">' + links.map((m) =>
        '<button class="btn btn-sm" data-goto="' + util.esc(m.id) + '">' + ui.icon(m.icon) + text(m.name) + '</button>').join('') + '</div>';
    }
    return ui.card({ title: canOa ? '公告与快捷入口' : '快捷入口', subtitle: canOa ? '公司公告与当前账号可直接进入的模块' : '当前账号可进入的模块', body });
  }
  function quickModules(profile) {
    const priority = {
      executive: ['sales', 'purchase', 'finance', 'inventory', 'production', 'hr', 'reports'],
      sales: ['sales', 'inventory', 'reports', 'oa'],
      purchase: ['purchase', 'inventory', 'production', 'oa'],
      warehouse: ['inventory', 'purchase', 'production', 'oa'],
      production: ['production', 'inventory', 'purchase', 'oa'],
      quality: ['production', 'inventory', 'oa'],
      finance: ['finance', 'sales', 'purchase', 'reports', 'oa'],
      hr: ['hr', 'attendance', 'oa', 'reports'],
      employee: ['attendance', 'oa']
    };
    const order = priority[profile.template] || [];
    const seen = {};
    const out = [];
    const add = (m) => { if (!m || m.id === 'dashboard' || seen[m.id]) return; seen[m.id] = true; out.push(m); };
    order.forEach((id) => add((XF.MODULES || []).find((m) => m.id === id)));
    (XF.MODULES || []).forEach((m) => { if (Store.can(m.id) && m.id !== 'settings') add(m); });
    return out.slice(0, 8);
  }
  function logsCard(base) {
    const rows = base.logs.slice(0, 7);
    const body = rows.length ? '<div class="log-list">' + rows.map((l) =>
      '<div class="log-item"><span class="log-time">' + text(String(l.time || '').slice(5, 16)) + '</span><span class="log-body"><b>' + text(l.user) + '</b> ' + text(l.action) +
      '<span class="log-detail">' + text(l.detail) + '</span></span></div>').join('') + '</div>' : ui.empty('暂无业务动态');
    return ui.card({ title: '最近业务动态', subtitle: '系统操作与业务单据流转记录', body });
  }
  function trendCard(title, subtitle, labels, series) {
    return ui.card({
      title, subtitle, className: 'chart-card',
      extra: chart.legend(series.map((s) => ({ name: s.name, color: s.color }))),
      body: chart.line({ labels, series })
    });
  }
  function donutCard(title, subtitle, items, centerLabel, centerValue, format) {
    return ui.card({ title, subtitle, body: chart.donut({ items, centerLabel, centerValue, format }) });
  }

  function buildBase() {
    const d = Store.data;
    const today = util.todayStr();
    const monthPrefix = today.slice(0, 7);
    const monthStart = util.startOfMonth(today), monthEnd = util.endOfMonth(today);
    const prevStart = util.startOfMonth(util.addDays(monthStart, -1)), prevEnd = util.endOfMonth(prevStart);
    const profile = Store.dashboardProfile();
    const ctx = Store.dashboardScopeContext();
    const user = profile.user;
    const employee = profile.employee;
    const can = (id) => Store.can(id);
    const months = util.lastMonths(6);
    const orderedByNames = (arr) => (arr || []).filter((x) => inNames(ctx, x.createdBy));
    const salesOrders = orderedByNames(d.salesOrders);
    const purchaseOrders = orderedByNames(d.purchaseOrders);
    const productionOrders = orderedByNames(d.productionOrders);
    const activeSales = salesOrders.filter((o) => o.status === '已发货' || o.status === '已完成');
    const activePurchase = purchaseOrders.filter((o) => o.status === '已入库' || o.status === '已完成');
    const salesOrderIds = {};
    salesOrders.forEach((o) => { salesOrderIds[o.id] = true; });
    const purchaseOrderIds = {};
    purchaseOrders.forEach((o) => { purchaseOrderIds[o.id] = true; });
    const salesPayments = (d.payments || []).filter((p) => p.orderType === 'sales' && (ctx.all || salesOrderIds[p.orderId]));
    const purchasePayments = (d.payments || []).filter((p) => p.orderType === 'purchase' && (ctx.all || purchaseOrderIds[p.orderId]));
    const arRows = Store.arRows().filter((r) => inNames(ctx, r.order && r.order.createdBy));
    const apRows = Store.apRows().filter((r) => inNames(ctx, r.order && r.order.createdBy));
    const employees = (d.employees || []).filter((e) => inEmployees(ctx, e.id));
    const activeEmployees = employees.filter((e) => e.status !== '离职');
    const attendance = (d.attendance || []).filter((a) => inEmployees(ctx, a.employeeId));
    const monthAttendance = attendance.filter((a) => String(a.date || '').slice(0, 7) === monthPrefix);
    const payrolls = (d.payrolls || []).filter((p) => inEmployees(ctx, p.employeeId));
    const monthPayrolls = payrolls.filter((p) => p.month === monthPrefix);
    const payrollPending = monthPayrolls.filter((p) => p.status === '待发放');
    const lowStock = Store.lowStock();
    const pendingShip = salesOrders.filter((o) => o.status === '待发货');
    const pendingReceipt = purchaseOrders.filter((o) => o.status === '待入库');
    const prodDraft = productionOrders.filter((o) => o.status === '草稿');
    const prodInProgress = productionOrders.filter((o) => o.status === '已下达' || o.status === '生产中');
    const prodOverdue = prodInProgress.filter((o) => o.dueDate && o.dueDate < today);
    const prodCompletedMonth = productionOrders.filter((o) => o.status === '已完工' && String(o.finishedAt || '').slice(0, 7) === monthPrefix);
    const monthExceptions = monthAttendance.filter((a) => a.status === '迟到' || a.status === '缺勤');
    const requiredEmployees = activeEmployees.filter((e) => Store.attendanceRequiredForEmployee(e));
    const todayAttendanceIds = {};
    attendance.filter((a) => a.date === today).forEach((a) => { todayAttendanceIds[a.employeeId] = true; });
    const todayMissing = requiredEmployees.filter((e) => !todayAttendanceIds[e.id]);
    const salesNow = sumBy(activeSales, 'subtotal', (o) => { const date = o.shippedAt || o.date; return date >= monthStart && date <= monthEnd; });
    const salesPrev = sumBy(activeSales, 'subtotal', (o) => { const date = o.shippedAt || o.date; return date >= prevStart && date <= prevEnd; });
    const purchaseNow = sumBy(activePurchase, 'subtotal', (o) => { const date = o.receivedAt || o.date; return date >= monthStart && date <= monthEnd; });
    const purchasePrev = sumBy(activePurchase, 'subtotal', (o) => { const date = o.receivedAt || o.date; return date >= prevStart && date <= prevEnd; });
    const receiptsNow = sumBy(salesPayments, 'amount', (p) => p.date >= monthStart && p.date <= monthEnd);
    const receiptsPrev = sumBy(salesPayments, 'amount', (p) => p.date >= prevStart && p.date <= prevEnd);
    const overdueAR = util.round2(arRows.filter((r) => r.overdueDays > 0).reduce((s, r) => s + r.outstanding, 0));
    const overdueAP = util.round2(apRows.filter((r) => r.overdueDays > 0).reduce((s, r) => s + r.outstanding, 0));
    const totalAR = util.round2(arRows.reduce((s, r) => s + r.outstanding, 0));
    const totalAP = util.round2(apRows.reduce((s, r) => s + r.outstanding, 0));
    const salesCustomers = {};
    activeSales.filter((o) => { const date = o.shippedAt || o.date; return date >= monthStart && date <= monthEnd; }).forEach((o) => { salesCustomers[o.customerId] = true; });
    const supplierCount = {};
    activePurchase.filter((o) => { const date = o.receivedAt || o.date; return date >= monthStart && date <= monthEnd; }).forEach((o) => { supplierCount[o.supplierId] = true; });
    const myAttendance = employee ? (d.attendance || []).filter((a) => a.employeeId === employee.id && String(a.date || '').slice(0, 7) === monthPrefix) : [];
    const myPresent = myAttendance.filter((a) => ['出勤', '迟到', '加班', '出差'].indexOf(a.status) >= 0).length;
    const myAbnormal = myAttendance.filter((a) => a.status === '迟到' || a.status === '缺勤').length;
    const myOvertime = myAttendance.reduce((s, a) => s + (Number(a.overtimeHours) || 0), 0);
    const myPendingApprovals = (d.approvals || []).filter((a) => a.status === '待审批' && user && a.applicantId !== user.id && (!a.approverId || a.approverId === user.id));
    const mySubmittedPending = (d.approvals || []).filter((a) => a.status === '待审批' && user && a.applicantId === user.id);
    const myTasks = (d.tasks || []).filter((t) => user && t.assigneeId === user.id && t.status !== '已完成');
    const myEvents = (d.events || []).filter((e) => user && e.ownerId === user.id && e.date >= today).sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.time || '').localeCompare(String(b.time || '')));
    const openAfterSales = (d.afterSales || []).filter((a) => a.status !== '已完成');
    const monthsTrend = months.map((m) => ({ label: util.monthLabel(m), sales: sumBy(activeSales, 'subtotal', (o) => String(o.shippedAt || '').slice(0, 7) === m), purchase: sumBy(activePurchase, 'subtotal', (o) => String(o.receivedAt || '').slice(0, 7) === m) }));
    const financeMonthly = profile.scope === 'company' && can('finance') ? Store.monthlySummary(months) : null;
    const profit = can('finance') ? Store.profitStatement(monthStart, monthEnd) : null;
    const inventoryByWarehouse = (d.warehouses || []).map((w) => {
      let value = 0;
      (d.products || []).forEach((p) => { value += Store.stock(p.id, w.id) * (Number(p.cost) || 0); });
      return { label: w.name, value: util.round2(value) };
    }).filter((x) => x.value > 0);
    const deptCounts = {};
    activeEmployees.forEach((e) => { const name = e.dept || '未分配'; deptCounts[name] = (deptCounts[name] || 0) + 1; });
    const deptItems = Object.keys(deptCounts).map((name) => ({ label: name, value: deptCounts[name] })).sort((a, b) => b.value - a.value);
    const materialMap = {};
    productionOrders.forEach((o) => {
      if (o.status !== '草稿' && o.status !== '已下达') return;
      Store.materialNeedsForOrder(o).forEach((n) => {
        if (!materialMap[n.productId]) materialMap[n.productId] = { productId: n.productId, product: Store.product(n.productId), required: 0, stock: Store.totalStock(n.productId) };
        materialMap[n.productId].required = util.round4(materialMap[n.productId].required + n.qty);
      });
    });
    const materials = Object.keys(materialMap).map((pid) => {
      const row = materialMap[pid];
      row.shortage = Math.max(0, util.round4(row.required - row.stock));
      return row;
    }).sort((a, b) => b.shortage - a.shortage || b.required - a.required);
    const materialShortage = materials.filter((x) => x.shortage > 0);
    const prodStatusCounts = {};
    productionOrders.forEach((o) => { prodStatusCounts[o.status] = (prodStatusCounts[o.status] || 0) + 1; });
    const prodStatusItems = ['草稿', '已下达', '生产中', '已完工'].map((s) => ({ label: s, value: prodStatusCounts[s] || 0 })).filter((x) => x.value > 0);
    const logs = (d.logs || []).filter((l) => ctx.all || (ctx.names || []).indexOf(l.user) >= 0);
    const qualityKeyword = /质量|质检|合格|不合格|安全|环保|整改|隐患|EHS/i;
    const qualityTasks = (d.tasks || []).filter((t) => t.status !== '已完成' && inUsers(ctx, t.assigneeId) && qualityKeyword.test(String(t.title || '') + ' ' + String(t.note || '')));
    const qualityApprovals = (d.approvals || []).filter((a) => a.status === '待审批' && (inUsers(ctx, a.applicantId) || inUsers(ctx, a.approverId)) && qualityKeyword.test(String(a.title || '') + ' ' + String(a.type || '') + ' ' + String(a.content || '')));
    return {
      d, today, monthPrefix, monthStart, monthEnd, profile, ctx, user, employee, can,
      months, monthsTrend, financeMonthly, profit, activeSales, activePurchase, salesOrders, purchaseOrders, productionOrders,
      salesPayments, purchasePayments, arRows, apRows, totalAR, totalAP, overdueAR, overdueAP,
      employees, activeEmployees, attendance, monthAttendance, payrolls, monthPayrolls, payrollPending, monthPayrolls,
      lowStock, pendingShip, pendingReceipt, prodDraft, prodInProgress, prodOverdue, prodCompletedMonth, monthExceptions, requiredEmployees, todayMissing,
      salesNow, salesPrev, purchaseNow, purchasePrev, receiptsNow, receiptsPrev,
      salesCustomerCount: Object.keys(salesCustomers).length, supplierCount: Object.keys(supplierCount).length,
      myAttendance, myPresent, myAbnormal, myOvertime, myPendingApprovals, mySubmittedPending, myTasks, myEvents, openAfterSales,
      inventoryByWarehouse, deptItems, materials, materialShortage, prodStatusItems,
      logs, qualityTasks, qualityApprovals
    };
  }

  function myWorkItems(profile, base) {
    const items = [];
    const user = profile.user;
    if (!user) return items;
    const d = base.d;
    if (base.can('oa')) {
      base.myPendingApprovals.slice().sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).slice(0, 3).forEach((a) => {
        items.push({ kind: 'approval-pending', icon: 'check', tone: 'blue', tag: '审批', title: '待我审批：' + a.title, text: (a.type || '审批') + ' · ' + (Store.userName(a.applicantId) || '') + ' 提交' + (a.amount ? ' · ' + money(a.amount) : ''), goto: 'oa' });
      });
      base.myTasks.slice().sort((a, b) => String(a.dueDate || '').localeCompare(String(b.dueDate || ''))).slice(0, 4).forEach((t) => {
        items.push({ kind: 'task', icon: 'clipboard', tone: t.priority === '高' ? 'red' : 'amber', tag: '任务', title: '我的任务：' + t.title, text: '截止 ' + (t.dueDate || '—') + ' · ' + (t.priority || '中') + '优先级 · ' + (t.status || '待处理'), goto: 'oa' });
      });
      base.mySubmittedPending.slice().sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).slice(0, 3).forEach((a) => {
        items.push({ kind: 'approval-submitted', icon: 'clock', tone: 'amber', tag: '申请', title: '我发起的审批：' + a.title, text: (a.type || '审批') + ' · ' + a.status + ' · 最终审批人 ' + (Store.userName(a.approverId) || '未指定'), goto: 'oa' });
      });
      base.myEvents.slice(0, 2).forEach((e) => {
        items.push({ kind: 'event', icon: 'calendar', tone: 'purple', tag: '日程', title: '我的日程：' + e.title, text: (e.date || '') + ' ' + (e.time || '') + ' · ' + (e.type || '日程'), goto: 'oa' });
      });
    }
    if (base.can('sales')) {
      base.openAfterSales.filter((a) => a.assigneeId === user.id).slice(0, 3).forEach((a) => {
        items.push({ kind: 'after-sales', icon: 'alert', tone: 'red', tag: '售后', title: '我的售后：' + clip(a.issue, 28), text: (Store.nameOf('customer', a.customerId) || '') + ' · ' + (a.status || '待处理'), goto: 'sales' });
      });
    }
    return items;
  }

  function alertItems(profile, base) {
    const tpl = profile.template;
    const items = [];
    const add = (it) => { if (it) items.push(it); };
    const can = base.can;
    if (can('inventory') && ['executive', 'sales', 'warehouse', 'production', 'quality'].indexOf(tpl) >= 0) {
      base.lowStock.slice(0, 3).forEach((r) => add({ icon: 'alert', tone: 'red', tag: '库存', title: r.product.name + ' 库存不足', text: '现有 ' + r.stock + ' ' + (r.product.unit || '') + '，安全库存 ' + r.safety + '，缺口 ' + r.shortage, goto: 'inventory' }));
    }
    if (['executive', 'sales', 'finance', 'quality'].indexOf(tpl) >= 0 && (can('sales') || can('finance'))) {
      base.arRows.filter((r) => r.overdueDays > 0).slice(0, 2).forEach((r) => add({ icon: 'wallet', tone: 'amber', tag: '应收', title: (r.customer ? r.customer.name : '客户') + ' 应收逾期', text: '订单 ' + r.order.no + ' · 逾期 ' + r.overdueDays + ' 天 · 未收 ' + money(r.outstanding), goto: can('sales') ? 'sales' : 'finance' }));
    }
    if (['executive', 'purchase', 'finance', 'warehouse'].indexOf(tpl) >= 0 && (can('purchase') || can('finance'))) {
      base.apRows.filter((r) => r.overdueDays > 0).slice(0, 2).forEach((r) => add({ icon: 'wallet', tone: 'amber', tag: '应付', title: (r.supplier ? r.supplier.name : '供应商') + ' 应付逾期', text: '订单 ' + r.order.no + ' · 逾期 ' + r.overdueDays + ' 天 · 未付 ' + money(r.outstanding), goto: can('purchase') ? 'purchase' : 'finance' }));
    }
    if (can('sales') && ['executive', 'sales', 'warehouse'].indexOf(tpl) >= 0) {
      base.pendingShip.slice(0, 2).forEach((o) => add({ icon: 'sales', tone: 'brand', tag: '待发货', title: o.no + ' 待发货', text: (Store.customer(o.customerId) ? Store.customer(o.customerId).name : '') + ' · ' + money(o.total), goto: 'sales' }));
    }
    if (can('purchase') && ['executive', 'purchase', 'warehouse'].indexOf(tpl) >= 0) {
      base.pendingReceipt.slice(0, 2).forEach((o) => add({ icon: 'purchase', tone: 'purple', tag: '待入库', title: o.no + ' 待入库', text: (Store.supplier(o.supplierId) ? Store.supplier(o.supplierId).name : '') + ' · ' + money(o.total), goto: 'purchase' }));
    }
    if (can('production') && ['executive', 'production', 'quality'].indexOf(tpl) >= 0) {
      base.prodOverdue.slice(0, 2).forEach((o) => add({ icon: 'production', tone: 'red', tag: '生产逾期', title: o.no + ' 生产逾期', text: (Store.nameOf('product', o.productId) || '') + ' × ' + o.qty + ' · 计划 ' + (o.dueDate || ''), goto: 'production' }));
    }
    if (can('inventory') && ['executive', 'production', 'quality'].indexOf(tpl) >= 0) {
      base.materialShortage.slice(0, 2).forEach((m) => add({ icon: 'inventory', tone: 'amber', tag: '缺料', title: (m.product ? m.product.name : '物料') + ' 缺料', text: '需求 ' + util.fmtNum(m.required, 0) + ' · 库存 ' + util.fmtNum(m.stock, 0) + ' · 缺口 ' + util.fmtNum(m.shortage, 0), goto: 'production' }));
    }
    if (can('hr') && ['executive', 'hr'].indexOf(tpl) >= 0) {
      base.payrollPending.slice(0, 2).forEach((p) => add({ icon: 'hr', tone: 'green', tag: '工资', title: p.month + ' 工资待发放', text: p.employeeName + ' · 实发 ' + money(p.net), goto: 'hr' }));
    }
    if (Store.canManageAttendance() && ['executive', 'hr'].indexOf(tpl) >= 0) {
      if (base.todayMissing.length) add({ icon: 'clock', tone: 'amber', tag: '考勤', title: '今日考勤未登记', text: base.todayMissing.length + ' 名需考勤员工今日尚无考勤记录', goto: 'attendance' });
      base.monthExceptions.slice(0, 2).forEach((a) => {
        const emp = Store.employee(a.employeeId) || {};
        add({ icon: 'calendar', tone: a.status === '缺勤' ? 'red' : 'amber', tag: '考勤', title: (emp.name || '员工') + ' · ' + a.status, text: (a.date || '') + (a.note ? ' · ' + a.note : ''), goto: 'attendance' });
      });
    }
    return items;
  }

  function heroActions(profile, base, myWork, alerts) {
    const can = base.can;
    const out = [];
    const add = (label, icon, goto) => { if (!out.some((x) => x.goto === goto && x.label === label)) out.push({ label, icon, goto }); };
    const tpl = profile.template;
    if (tpl === 'executive') {
      if (can('oa')) add(base.myPendingApprovals.length ? '待我审批 ' + base.myPendingApprovals.length : '审批中心', 'check', 'oa');
      if (can('inventory')) add('库存预警 ' + base.lowStock.length, 'alert', 'inventory');
      if (can('finance')) add('应收管理', 'finance', 'finance');
    } else if (tpl === 'sales') {
      if (can('sales')) { add('待发货 ' + base.pendingShip.length, 'sales', 'sales'); add('销售订单', 'sales', 'sales'); }
    } else if (tpl === 'purchase') {
      if (can('purchase')) { add('待入库 ' + base.pendingReceipt.length, 'purchase', 'purchase'); add('采购订单', 'purchase', 'purchase'); }
    } else if (tpl === 'warehouse') {
      if (can('inventory')) add('库存预警 ' + base.lowStock.length, 'inventory', 'inventory');
      if (can('purchase')) add('采购入库', 'purchase', 'purchase');
    } else if (tpl === 'production') {
      if (can('production')) { add('生产工单', 'production', 'production'); add('缺料清单', 'inventory', 'production'); }
    } else if (tpl === 'quality') {
      if (can('oa')) add('审批中心', 'check', 'oa');
      if (can('production')) add('生产工单', 'production', 'production');
    } else if (tpl === 'finance') {
      if (can('finance')) add('应收应付', 'finance', 'finance');
      if (can('oa')) add(base.myPendingApprovals.length ? '待我审批 ' + base.myPendingApprovals.length : '审批中心', 'check', 'oa');
    } else if (tpl === 'hr') {
      if (Store.can('attendance')) add('考勤管理', 'calendar', 'attendance');
      if (can('hr')) add('人事工资', 'hr', 'hr');
    } else if (tpl === 'employee') {
      if (Store.can('oa')) add('审批中心', 'check', 'oa');
    }
    if (Store.canViewOwnAttendance()) add('我的考勤', 'calendar', 'attendance');
    return out.slice(0, 4);
  }

  function heroMetrics(profile, base) {
    const tpl = profile.template;
    if (tpl === 'executive') return [{ label: '本月销售额', value: money(base.salesNow) }, { label: '本月净利润', value: base.profit ? money(base.profit.netProfit) : '—' }];
    if (tpl === 'sales') return [{ label: '本月销售额', value: money(base.salesNow) }, { label: '待发货', value: base.pendingShip.length + ' 单' }];
    if (tpl === 'purchase') return [{ label: '本月采购额', value: money(base.purchaseNow) }, { label: '待入库', value: base.pendingReceipt.length + ' 单' }];
    if (tpl === 'warehouse') return [{ label: '库存总值', value: money(Store.inventoryValue()) }, { label: '库存预警', value: base.lowStock.length + ' 项' }];
    if (tpl === 'production') return [{ label: '在制工单', value: base.prodInProgress.length + ' 单' }, { label: '逾期工单', value: base.prodOverdue.length + ' 单' }];
    if (tpl === 'quality') return [{ label: '我的任务', value: base.myTasks.length + ' 项' }, { label: '待我审批', value: base.myPendingApprovals.length + ' 项' }];
    if (tpl === 'finance') return [{ label: '应收账款', value: money(base.totalAR) }, { label: '应付账款', value: money(base.totalAP) }];
    if (tpl === 'hr') return [{ label: '在职员工', value: base.activeEmployees.length + ' 人' }, { label: '待发工资', value: base.payrollPending.length + ' 人' }];
    return [{ label: '本月实到', value: base.myPresent + ' 天' }, { label: '加班小时', value: util.fmtNum(base.myOvertime, 1) + ' 小时' }];
  }

  function buildStats(profile, base) {
    const tpl = profile.template;
    const can = base.can;
    const items = [];
    const add = (label, value, foot, icon, tone) => {
      if (!items.some((x) => x.label === label)) items.push(statItem(label, value, foot, icon, tone));
    };
    if (tpl === 'executive') {
      if (can('inventory')) add('库存总值', money(Store.inventoryValue()), '<span class="muted">' + base.d.products.length + ' 种商品 · ' + base.d.warehouses.length + ' 个仓库</span>', 'inventory', 'amber');
      if (can('finance') || can('sales')) add('应收账款', money(base.totalAR), '<span class="' + (base.overdueAR > 0 ? 'text-red' : 'muted') + '">逾期 ' + money(base.overdueAR) + '</span>', 'finance', 'red');
      if (can('finance') || can('purchase')) add('应付账款', money(base.totalAP), '<span class="muted">' + base.apRows.length + ' 笔待付</span>', 'wallet', 'purple');
      if (can('inventory')) add('库存预警', base.lowStock.length + ' <small>项</small>', '<span class="' + (base.lowStock.length ? 'text-red' : 'muted') + '">' + (base.lowStock.length ? '低于安全库存，请及时补货' : '库存状态良好') + '</span>', 'alert', 'red');
    } else if (tpl === 'sales') {
      if (can('sales')) {
        add('本月回款', money(base.receiptsNow), delta(base.receiptsNow, base.receiptsPrev), 'wallet', 'green');
        add('逾期应收', money(base.overdueAR), '<span class="' + (base.overdueAR ? 'text-red' : 'muted') + '">' + base.arRows.filter((r) => r.overdueDays > 0).length + ' 笔逾期</span>', 'alert', 'red');
        add('成交客户', base.salesCustomerCount + ' <small>家</small>', '<span class="muted">本月有发货的客户</span>', 'user', 'blue');
      }
    } else if (tpl === 'purchase') {
      if (can('purchase')) {
        add('待入库', base.pendingReceipt.length + ' <small>单</small>', '<span class="muted">' + money(sum(base.pendingReceipt, 'total')) + '</span>', 'purchase', 'blue');
        add('供应商', base.supplierCount + ' <small>家</small>', '<span class="muted">本月有采购入库</span>', 'user', 'brand');
      }
      if (can('purchase') || can('finance')) add('应付账款', money(base.totalAP), '<span class="' + (base.overdueAP > 0 ? 'text-red' : 'muted') + '">逾期 ' + money(base.overdueAP) + '</span>', 'wallet', 'purple');
    } else if (tpl === 'warehouse') {
      if (can('purchase')) add('待入库', base.pendingReceipt.length + ' <small>单</small>', '<span class="muted">' + money(sum(base.pendingReceipt, 'total')) + '</span>', 'purchase', 'blue');
      if (can('sales')) add('待发货', base.pendingShip.length + ' <small>单</small>', '<span class="muted">' + money(sum(base.pendingShip, 'total')) + '</span>', 'sales', 'brand');
      if (can('production')) add('生产缺料', base.materialShortage.length + ' <small>项</small>', '<span class="' + (base.materialShortage.length ? 'text-red' : 'muted') + '">' + (base.materialShortage.length ? '待补料后生产' : '物料齐套') + '</span>', 'inventory', 'amber');
    } else if (tpl === 'production') {
      if (can('production')) {
        add('待下达', base.prodDraft.length + ' <small>单</small>', '<span class="muted">草稿生产工单</span>', 'production', 'purple');
        add('缺料项', base.materialShortage.length + ' <small>项</small>', '<span class="' + (base.materialShortage.length ? 'text-red' : 'muted') + '">' + (base.materialShortage.length ? '存在物料缺口' : '物料齐套') + '</span>', 'inventory', 'amber');
        add('本月完工', base.prodCompletedMonth.length + ' <small>单</small>', '<span class="muted">' + base.monthPrefix + '</span>', 'check', 'green');
      }
    } else if (tpl === 'quality') {
      if (can('oa')) {
        add('待我审批', base.myPendingApprovals.length + ' <small>项</small>', '<span class="muted">指定由我最终审批</span>', 'check', 'blue');
        add('我的任务', base.myTasks.length + ' <small>项</small>', '<span class="muted">待处理任务</span>', 'clipboard', 'amber');
      }
      if (can('production')) add('生产逾期', base.prodOverdue.length + ' <small>单</small>', '<span class="' + (base.prodOverdue.length ? 'text-red' : 'muted') + '">' + (base.prodOverdue.length ? '已超过计划日期' : '无逾期工单') + '</span>', 'production', 'red');
      if (can('inventory')) add('库存预警', base.lowStock.length + ' <small>项</small>', '<span class="' + (base.lowStock.length ? 'text-red' : 'muted') + '">' + (base.lowStock.length ? '低于安全库存' : '库存状态良好') + '</span>', 'alert', 'red');
    } else if (tpl === 'finance') {
      if (can('sales') || can('finance')) add('逾期应收', money(base.overdueAR), '<span class="muted">未收 ' + money(base.totalAR) + '</span>', 'alert', 'red');
      if (can('purchase') || can('finance')) add('逾期应付', money(base.overdueAP), '<span class="muted">未付 ' + money(base.totalAP) + '</span>', 'wallet', 'amber');
      if (base.financeMonthly) {
        const row = base.financeMonthly[base.financeMonthly.length - 1];
        add('本月收入', money(row.revenue), '<span class="muted">会计口径</span>', 'finance', 'green');
        add('本月净利润', money(row.netProfit), '<span class="muted">净利率 ' + (row.revenue ? util.fmtPct(row.netProfit / row.revenue * 100) : '0%') + '</span>', 'trendUp', 'brand');
      }
    } else if (tpl === 'hr') {
      if (can('hr')) {
        add('本月考勤记录', base.monthAttendance.length + ' <small>条</small>', '<span class="muted">' + base.monthPrefix + '</span>', 'calendar', 'blue');
        add('考勤异常', base.monthExceptions.length + ' <small>条</small>', '<span class="' + (base.monthExceptions.length ? 'text-red' : 'muted') + '">' + (base.monthExceptions.length ? '迟到或缺勤' : '本月无异常') + '</span>', 'alert', 'red');
        add('待发工资', base.payrollPending.length + ' <small>人</small>', '<span class="muted">' + money(sum(base.payrollPending, 'net')) + '</span>', 'hr', 'green');
      }
    } else if (tpl === 'employee') {
      add('本月记录', base.myAttendance.length + ' <small>条</small>', '<span class="muted">' + base.monthPrefix + '</span>', 'calendar', 'brand');
      add('实到', base.myPresent + ' <small>天</small>', '<span class="muted">含迟到、加班、出差</span>', 'check', 'green');
      add('异常', base.myAbnormal + ' <small>次</small>', '<span class="' + (base.myAbnormal ? 'text-red' : 'muted') + '">' + (base.myAbnormal ? '迟到或缺勤' : '无迟到和缺勤') + '</span>', 'alert', 'amber');
    }
    if (can('oa')) add('我的任务', base.myTasks.length + ' <small>项</small>', '<span class="muted">待处理任务</span>', 'clipboard', 'purple');
    if (can('oa') && items.length < 4) add('待我审批', base.myPendingApprovals.length + ' <small>项</small>', '<span class="muted">指定由我最终审批</span>', 'check', 'blue');
    if (can('oa') && items.length < 4) add('我的日程', base.myEvents.length + ' <small>项</small>', '<span class="muted">即将到来的日程</span>', 'calendar', 'purple');
    if (Store.canViewOwnAttendance() && items.length < 4) add('本月考勤', base.myAttendance.length + ' <small>条</small>', '<span class="muted">' + base.monthPrefix + '</span>', 'calendar', 'brand');
    return items.slice(0, 4);
  }

  function financeMainCard(base) {
    return ui.card({
      title: '应收 / 应付账龄',
      subtitle: '按当前数据范围汇总，账龄按到期日计算',
      body: agingHtml('应收账款', base.arRows, base.totalAR) + agingHtml('应付账款', base.apRows, base.totalAP) +
        '<div class="report-note">应收逾期 ' + money(base.overdueAR) + '，应付逾期 ' + money(base.overdueAP) + '。</div>'
    });
  }

  function render(root) {
    const base = buildBase();
    const profile = base.profile;
    const tpl = profile.template;
    const myWork = myWorkItems(profile, base);
    const alerts = alertItems(profile, base);
    const stats = buildStats(profile, base);
    const can = base.can;

    /* 顶部 */
    const summaryParts = [];
    if (myWork.length) summaryParts.push('我的待办 ' + myWork.length + ' 项');
    if (alerts.length) summaryParts.push('岗位异常 ' + alerts.length + ' 项');
    const summary = summaryParts.length
      ? '当前有 <strong>' + (myWork.length + alerts.length) + '</strong> 项待处理：' + summaryParts.join('、') + '。'
      : '当前没有需要立即处理的事项。';
    const attendanceNote = base.employee && Store.attendanceRequiredForEmployee(base.employee)
      ? ' 本月考勤实到 <strong>' + base.myPresent + '</strong> 天' + (base.myAbnormal ? '，异常 <strong>' + base.myAbnormal + '</strong> 次' : '') + '。'
      : '';
    const name = profile.user ? profile.user.name : '访客';
    const posLine = base.employee ? '当前岗位：' + text(base.employee.position) + ' · ' + text(base.employee.dept || '') + '。' : '当前账号未关联员工档案。';
    const hero = '<section class="hero-card">' +
      '<div class="hero-deco">' + ui.logo() + '</div>' +
      '<div class="hero-main">' +
      '<div class="hero-kicker" data-dashboard-template="' + util.esc(profile.template) + '" data-dashboard-scope="' + util.esc(profile.scope) + '">' + text(util.todayLabel()) + ' · ' + text(profile.templateName) + ' · ' + text(profile.scopeName) + '</div>' +
      '<h1>' + text(util.greeting()) + '，' + text(name) + '</h1>' +
      '<p>' + posLine + summary + attendanceNote + '</p>' +
      '<div class="hero-actions">' + heroActions(profile, base, myWork, alerts).map((a) =>
        '<button class="hero-btn" data-goto="' + util.esc(a.goto) + '">' + ui.icon(a.icon) + text(a.label) + '</button>').join('') + '</div>' +
      '</div>' +
      '<div class="hero-metrics">' + heroMetrics(profile, base).map((m) =>
        '<div><span>' + text(m.label) + '</span><b>' + m.value + '</b></div>').join('') + '</div>' +
      '</section>';

    /* 我的待办 + 岗位异常：整行排版，避免左右卡片高度不一致留下空白 */
    const topWorkExtra = '<span class="muted small">共 ' + myWork.length + ' 项</span>' + (can('oa') ? '<button class="btn btn-sm" data-goto="oa">审批中心</button>' : '');
    const myWorkCard = myWork.length ? ui.card({
      title: '我的待办',
      subtitle: '待我审批、我发起的审批、我的任务、日程与售后',
      extra: topWorkExtra,
      body: listHtml(myWork, '当前没有待办事项', 3, true)
    }) : '';
    const alertCard = alerts.length ? cardList('岗位异常', '按当前数据范围自动汇总', alerts, '当前没有岗位异常', '<span class="muted small">共 ' + alerts.length + ' 项</span>', 3, true) : '';
    const topRow = (myWorkCard || '') + (alertCard || '');

    /* 统计 */
    const statsHtml = stats.length ? ui.stats(stats) : '';

    /* 主业务区 */
    let mainLeft = '', mainRight = '';
    if (tpl === 'executive') {
      if (can('sales') || can('purchase')) {
        mainLeft = trendCard('近 6 个月销售 / 采购趋势', '按已发货销售额与已入库采购额（不含税）', base.monthsTrend.map((x) => x.label), [
          { name: '销售额', color: chart.palette[0], data: base.monthsTrend.map((x) => x.sales) },
          { name: '采购额', color: chart.palette[1], data: base.monthsTrend.map((x) => x.purchase) }
        ]);
      }
      if (can('inventory')) mainRight = donutCard('库存价值分布', '按仓库汇总当前库存成本', base.inventoryByWarehouse, '库存总值', money(Store.inventoryValue()));
    } else if (tpl === 'sales') {
      if (can('sales')) {
        const pendingItems = base.pendingShip.slice(0, 6).map((o) => ({ icon: 'sales', tone: 'brand', tag: '待发货', title: o.no + ' · ' + (Store.customer(o.customerId) ? Store.customer(o.customerId).name : ''), text: (o.date || '') + ' · ' + money(o.total), goto: 'sales' }));
        mainLeft = cardList('待发货订单', '按当前数据范围筛选', pendingItems, '当前没有待发货订单', '<span class="muted small">共 ' + base.pendingShip.length + ' 单</span>', 6);
        mainRight = trendCard('近 6 个月销售趋势', '按已发货销售额（不含税）', base.monthsTrend.map((x) => x.label), [{ name: '销售额', color: chart.palette[0], data: base.monthsTrend.map((x) => x.sales) }]);
      }
    } else if (tpl === 'purchase') {
      if (can('purchase')) {
        const pendingItems = base.pendingReceipt.slice(0, 6).map((o) => ({ icon: 'purchase', tone: 'purple', tag: '待入库', title: o.no + ' · ' + (Store.supplier(o.supplierId) ? Store.supplier(o.supplierId).name : ''), text: (o.date || '') + ' · ' + money(o.total), goto: 'purchase' }));
        mainLeft = cardList('待入库采购订单', '按当前数据范围筛选', pendingItems, '当前没有待入库采购订单', '<span class="muted small">共 ' + base.pendingReceipt.length + ' 单</span>', 6);
        mainRight = trendCard('近 6 个月采购趋势', '按已入库采购额（不含税）', base.monthsTrend.map((x) => x.label), [{ name: '采购额', color: chart.palette[1], data: base.monthsTrend.map((x) => x.purchase) }]);
      }
    } else if (tpl === 'warehouse') {
      if (can('inventory')) {
        const lowItems = base.lowStock.slice(0, 6).map((r) => ({ icon: 'alert', tone: 'red', tag: '库存不足', title: r.product.name, text: '现有 ' + r.stock + ' ' + (r.product.unit || '') + '，安全库存 ' + r.safety + '，缺口 ' + r.shortage, goto: 'inventory' }));
        mainLeft = cardList('库存预警', '低于安全库存的商品', lowItems, '当前库存状态良好', '<span class="muted small">共 ' + base.lowStock.length + ' 项</span>', 6);
        mainRight = donutCard('库存价值分布', '按仓库汇总当前库存成本', base.inventoryByWarehouse, '库存总值', money(Store.inventoryValue()));
      }
    } else if (tpl === 'production') {
      if (can('production')) {
        const prodItems = base.productionOrders.filter((o) => o.status !== '已完工').slice().sort((a, b) => String(a.dueDate || '').localeCompare(String(b.dueDate || ''))).slice(0, 6).map((o) => ({
          icon: 'production', tone: o.dueDate && o.dueDate < base.today ? 'red' : o.status === '草稿' ? 'purple' : 'blue', tag: o.status,
          title: o.no + ' · ' + (Store.nameOf('product', o.productId) || '') + ' × ' + o.qty,
          text: '计划 ' + (o.dueDate || '—') + (o.dueDate && o.dueDate < base.today ? ' · 已逾期' : ''), goto: 'production'
        }));
        mainLeft = cardList('生产工单进度', '按当前数据范围筛选', prodItems, '当前没有进行中的生产工单', '<span class="muted small">共 ' + base.productionOrders.filter((o) => o.status !== '已完工').length + ' 单</span>', 6);
        mainRight = base.prodStatusItems.length ? donutCard('生产工单状态', '按当前数据范围汇总', base.prodStatusItems, '工单合计', base.productionOrders.length + ' 单', (v) => v + ' 单') : '';
      }
    } else if (tpl === 'quality') {
      if (can('oa')) {
        const qItems = [];
        base.qualityTasks.slice(0, 4).forEach((t) => qItems.push({ icon: 'clipboard', tone: 'blue', tag: '任务', title: t.title, text: '截止 ' + (t.dueDate || '—') + ' · ' + (t.status || '待处理'), goto: 'oa' }));
        base.qualityApprovals.slice(0, 4).forEach((a) => qItems.push({ icon: 'check', tone: 'amber', tag: '审批', title: a.title, text: (a.type || '审批') + ' · ' + (a.content || '').slice(0, 40), goto: 'oa' }));
        if (can('sales')) base.openAfterSales.filter((a) => inUsers(base.ctx, a.assigneeId)).slice(0, 3).forEach((a) => qItems.push({ icon: 'alert', tone: 'red', tag: '售后', title: Store.nameOf('customer', a.customerId) + ' · ' + clip(a.issue, 28), text: (a.status || '') + ' · ' + (Store.nameOf('product', a.productId) || ''), goto: 'sales' }));
        mainLeft = cardList('质量/EHS 待办', '质量、安全、整改与售后异常', qItems, '当前没有质量/EHS 待办', '<span class="muted small">共 ' + qItems.length + ' 项</span>', 6);
      }
      if (can('production') || can('inventory')) {
        const qAlerts = [];
        base.prodOverdue.slice(0, 4).forEach((o) => qAlerts.push({ icon: 'production', tone: 'red', tag: '生产', title: o.no + ' 生产逾期', text: (Store.nameOf('product', o.productId) || '') + ' × ' + o.qty + ' · 计划 ' + (o.dueDate || ''), goto: 'production' }));
        base.materialShortage.slice(0, 4).forEach((m) => qAlerts.push({ icon: 'inventory', tone: 'amber', tag: '缺料', title: (m.product ? m.product.name : '物料') + ' 缺料', text: '需求 ' + util.fmtNum(m.required, 0) + ' · 库存 ' + util.fmtNum(m.stock, 0), goto: 'production' }));
        mainRight = cardList('生产 / 物料关注', '逾期工单与缺料清单', qAlerts, '当前没有生产异常', '<span class="muted small">共 ' + qAlerts.length + ' 项</span>', 6);
      }
    } else if (tpl === 'finance') {
      if (can('finance') || can('sales') || can('purchase')) {
        mainLeft = financeMainCard(base);
        if (base.financeMonthly) {
          const rows = base.financeMonthly;
          mainRight = trendCard('近 6 个月收入 / 净利润', '全公司会计口径', rows.map((x) => util.monthLabel(x.month)), [
            { name: '收入', color: chart.palette[0], data: rows.map((x) => x.revenue) },
            { name: '净利润', color: chart.palette[2], data: rows.map((x) => x.netProfit) }
          ]);
        }
      }
    } else if (tpl === 'hr') {
      if (can('hr') || Store.canManageAttendance()) {
        const attItems = base.monthExceptions.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 6).map((a) => {
          const emp = Store.employee(a.employeeId) || {};
          return { icon: 'calendar', tone: a.status === '缺勤' ? 'red' : 'amber', tag: a.status, title: (emp.name || '员工') + ' · ' + (emp.dept || ''), text: (a.date || '') + (a.note ? ' · ' + a.note : ''), goto: 'attendance' };
        });
        mainLeft = cardList('考勤异常', '本月迟到、缺勤记录', attItems, '本月没有考勤异常', '<span class="muted small">共 ' + base.monthExceptions.length + ' 条</span>', 6);
      }
      if (can('hr')) {
        const payItems = base.payrollPending.slice(0, 6).map((p) => ({ icon: 'hr', tone: 'green', tag: '待发放', title: p.employeeName + ' · ' + (p.dept || ''), text: '实发 ' + money(p.net), goto: 'hr' }));
        mainRight = cardList('工资待发放', '本月工资发放进度', payItems, '本月工资已全部发放', '<span class="muted small">共 ' + base.payrollPending.length + ' 人</span>', 6);
      }
    } else if (tpl === 'employee') {
      // 员工个人画像在下方处理
    }

    /* 主业务、个人考勤、公告、最近动态：自适应双列卡片墙，避免左右高度不一致留下大片空白 */
    const wallCards = [];
    if (mainLeft) wallCards.push(mainLeft);
    if (mainRight) wallCards.push(mainRight);
    if (tpl === 'employee') {
      const myAtt = personalAttendanceCard(profile, base, 6);
      const ann = announcementsAndQuickCard(profile, base);
      if (myAtt) wallCards.push(myAtt);
      if (ann) wallCards.push(ann);
    } else {
      const myAtt = personalAttendanceCard(profile, base, 3);
      const ann = announcementsAndQuickCard(profile, base);
      if (myAtt) wallCards.push(myAtt);
      if (ann) wallCards.push(ann);
    }
    if (base.ctx.all && tpl !== 'employee') wallCards.push(logsCard(base));

    root.innerHTML = '<div class="page dashboard">' + hero + topRow + statsHtml + '<div id="dash-wall"></div></div>';
    mountWall(root.querySelector('#dash-wall'), wallCards);
    ui.bindActs(root, {});
    ui.activateFilters(root);
  }

  XF.pages.dashboard = { render };
})();
