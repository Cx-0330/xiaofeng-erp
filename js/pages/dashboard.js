/* 晓枫 ERP · 工作台 */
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

  XF.pages.dashboard = {
    render(root) {
      const d = Store.data;
      const today = util.todayStr();
      const monthStart = util.startOfMonth(today), monthEnd = util.endOfMonth(today);
      const prevStart = util.startOfMonth(util.addDays(monthStart, -1)), prevEnd = util.endOfMonth(prevStart);
      const salesNow = Store.salesOrdersInRange(monthStart, monthEnd).reduce((s, o) => s + o.subtotal, 0);
      const salesPrev = Store.salesOrdersInRange(prevStart, prevEnd).reduce((s, o) => s + o.subtotal, 0);
      const purchaseNow = Store.purchaseOrdersInRange(monthStart, monthEnd).reduce((s, o) => s + o.subtotal, 0);
      const purchasePrev = Store.purchaseOrdersInRange(prevStart, prevEnd).reduce((s, o) => s + o.subtotal, 0);
      const profit = Store.profitStatement(monthStart, monthEnd);
      const ar = Store.totalAR(), overdueAR = Store.overdueAR(), ap = Store.totalAP();
      const low = Store.lowStock();
      const pendingApprovals = d.approvals.filter((a) => a.status === '待审批').length;
      const pendingShip = d.salesOrders.filter((o) => o.status === '待发货').length;
      const margin = profit.revenue ? profit.netProfit / profit.revenue * 100 : 0;
      const user = Store.currentUser();

      const notifications = Store.notifications().filter((n) => Store.can(n.module));
      const recentLogs = d.logs.slice(0, 7);
      const months = util.lastMonths(6);
      const series = Store.monthlySeries(months);
      const whItems = d.warehouses.map((w) => {
        let v = 0;
        d.products.forEach((p) => { v += Store.stock(p.id, w.id) * (Number(p.cost) || 0); });
        return { label: w.name, value: util.round2(v) };
      }).filter((x) => x.value > 0);

      const hero = '<section class="hero-card">' +
        '<div class="hero-deco">' + ui.logo() + '</div>' +
        '<div class="hero-main">' +
        '<div class="hero-kicker">' + util.esc(util.todayLabel()) + '</div>' +
        '<h1>' + util.greeting() + '，' + util.esc(user ? user.name : '访客') + '</h1>' +
        '<p>今天有 <strong>' + (pendingApprovals + low.length + Store.arRows().filter((r) => r.overdueDays > 0).length) + '</strong> 项待办需要处理，库存预警 <strong>' + low.length + '</strong> 项，逾期应收 <strong>' + Store.arRows().filter((r) => r.overdueDays > 0).length + '</strong> 单。</p>' +
        '<div class="hero-actions">' +
        '<button class="hero-btn" data-goto="inventory">' + ui.icon('alert') + '库存预警</button>' +
        '<button class="hero-btn" data-goto="oa">' + ui.icon('check') + '待审批 ' + pendingApprovals + '</button>' +
        '<button class="hero-btn" data-goto="finance">' + ui.icon('finance') + '应收管理</button>' +
        '</div></div>' +
        '<div class="hero-metrics">' +
        '<div><span>本月销售额</span><b>' + util.fmtMoney(salesNow, 0) + '</b></div>' +
        '<div><span>本月净利润</span><b>' + util.fmtMoney(profit.netProfit, 0) + '</b></div>' +
        '</div></section>';

      const statCards = ui.stats([
        { label: '本月销售额', value: util.fmtMoney(salesNow, 0), foot: delta(salesNow, salesPrev), icon: 'sales', tone: 'brand' },
        { label: '本月采购额', value: util.fmtMoney(purchaseNow, 0), foot: delta(purchaseNow, purchasePrev), icon: 'purchase', tone: 'blue' },
        { label: '库存总值', value: util.fmtMoney(Store.inventoryValue(), 0), foot: '<span class="muted">' + d.products.length + ' 种商品 · ' + d.warehouses.length + ' 个仓库</span>', icon: 'inventory', tone: 'amber' },
        { label: '应收账款', value: util.fmtMoney(ar, 0), foot: '<span class="' + (overdueAR > 0 ? 'text-red' : 'muted') + '">逾期 ' + util.fmtMoney(overdueAR, 0) + '</span>', icon: 'finance', tone: 'red' },
        { label: '本月净利润', value: util.fmtMoney(profit.netProfit, 0), foot: '<span class="muted">净利率 ' + util.fmtPct(margin) + '</span>', icon: 'trendUp', tone: 'green' },
        { label: '应付账款', value: util.fmtMoney(ap, 0), foot: '<span class="muted">' + Store.apRows().length + ' 笔待付</span>', icon: 'wallet', tone: 'purple' },
        { label: '待审批', value: pendingApprovals + ' <small>项</small>', foot: '<span class="muted">另有 ' + pendingShip + ' 张销售订单待发货</span>', icon: 'oa', tone: 'blue' },
        { label: '库存预警', value: low.length + ' <small>项</small>', foot: '<span class="' + (low.length ? 'text-red' : 'muted') + '">' + (low.length ? '低于安全库存，请及时补货' : '库存状态良好') + '</span>', icon: 'alert', tone: 'red' }
      ]);

      const chartCard = ui.card({
        title: '近 6 个月销售 / 采购趋势', subtitle: '按已发货销售额与已入库采购额（不含税）', className: 'chart-card',
        extra: chart.legend([{ name: '销售额', color: chart.palette[0] }, { name: '采购额', color: chart.palette[1] }]),
        body: chart.line({ labels: series.map((x) => x.label), series: [
          { name: '销售额', color: chart.palette[0], data: series.map((x) => x.sales) },
          { name: '采购额', color: chart.palette[1], data: series.map((x) => x.purchase) }
        ] })
      });
      const donutCard = ui.card({
        title: '库存价值分布', subtitle: '按仓库汇总当前库存成本',
        body: chart.donut({ items: whItems, centerLabel: '库存总值', centerValue: util.fmtMoney(Store.inventoryValue(), 0) })
      });

      const attention = notifications.length ? '<div class="attention-list">' + notifications.slice(0, 6).map((n) =>
        '<button class="attention-item" data-goto="' + n.module + '">' +
        '<span class="attention-dot badge-' + n.tone + '">' + ui.icon(n.tone === 'red' ? 'alert' : n.tone === 'amber' ? 'clock' : n.tone === 'green' ? 'wallet' : 'bell') + '</span>' +
        '<span class="attention-main"><span class="attention-title">' + util.esc(n.title) + '</span><span class="attention-text">' + util.esc(n.text) + '</span></span>' +
        '<span class="attention-tag">' + util.esc(n.type) + '</span></button>').join('') + '</div>' : ui.empty('当前没有待办提醒');
      const notifCard = ui.card({ title: '待办与提醒', subtitle: '库存、应收、审批与交期异常', extra: '<span class="muted small">共 ' + notifications.length + ' 项</span>', body: attention });

      const logRows = recentLogs.length ? recentLogs.map((l) => '<div class="log-item"><span class="log-time">' + util.esc(l.time.slice(5, 16)) + '</span><span class="log-body"><b>' + util.esc(l.user) + '</b> ' + util.esc(l.action) + '<span class="log-detail">' + util.esc(l.detail) + '</span></span></div>').join('') : ui.empty('暂无业务动态');
      const logCard = ui.card({ title: '最近业务动态', subtitle: '系统操作与业务单据流转记录', body: '<div class="log-list">' + logRows + '</div>' });

      root.innerHTML = '<div class="page dashboard">' + hero + statCards +
        '<div class="grid grid-2-1">' + chartCard + donutCard + '</div>' +
        '<div class="grid grid-2">' + notifCard + logCard + '</div>' +
        '</div>';
      ui.bindActs(root, {});
      ui.activateFilters(root);
    }
  };
})();
