/* 晓枫 ERP · 报表中心 */
(function () {
  'use strict';
  const XF = window.XF, Store = XF.Store, ui = XF.ui, util = XF.util, chart = XF.chart;
  XF.pages = XF.pages || {};
  const today = util.todayStr();
  const state = { from: util.startOfYear(today), to: today };

  function refresh() { if (XF.app && XF.app.refresh) XF.app.refresh(); }
  function quarterRange(dateStr) {
    const d = util.parseDate(dateStr) || new Date();
    const q = Math.floor(d.getMonth() / 3);
    return [util.iso(new Date(d.getFullYear(), q * 3, 1)), util.iso(new Date(d.getFullYear(), q * 3 + 3, 0))];
  }
  function exportCustomers(rows) { ui.exportCSV('客户销售排行', ['客户', '订单数', '销售额', '回款', '期末应收'], rows.map((r) => [r.customer ? r.customer.name : '', r.count, r.revenue, r.paid, r.balance])); }
  function exportProducts(rows) { ui.exportCSV('产品销售排行', ['商品', '销量', '销售额', '成本', '毛利', '毛利率'], rows.map((r) => [r.product ? r.product.name : '', r.qty, r.revenue, r.cost, r.grossProfit, r.margin + '%'])); }
  function exportSuppliers(rows) { ui.exportCSV('供应商采购排行', ['供应商', '订单数', '采购额', '已付', '期末应付'], rows.map((r) => [r.supplier ? r.supplier.name : '', r.count, r.amount, r.paid, r.balance])); }

  XF.pages.reports = {
    render(root) {
      const from = state.from, to = state.to;
      const salesOrders = Store.salesOrdersInRange(from, to);
      const purchaseOrders = Store.purchaseOrdersInRange(from, to);
      const salesRevenue = util.round2(salesOrders.reduce((s, o) => s + o.subtotal, 0));
      const purchaseAmount = util.round2(purchaseOrders.reduce((s, o) => s + o.subtotal, 0));
      const grossProfit = util.round2(salesOrders.reduce((s, o) => s + o.subtotal - (o.costTotal || 0), 0));
      const receipts = Store.salesReceiptsInRange(from, to);
      const profit = Store.profitStatement(from, to);

      const ourCustomers = Store.customerSalesInRange(from, to).map((r) => Object.assign({}, r, { balance: Store.customerBalance(r.customerId) }));
      const ourProducts = Store.productSalesInRange(from, to);
      const ourSuppliers = Store.supplierPurchaseInRange(from, to).map((r) => Object.assign({}, r, { balance: Store.supplierBalance(r.supplierId) }));

      const monthsAll = util.monthsBetween(from, to);
      const months = monthsAll.length > 12 ? monthsAll.slice(-12) : monthsAll;
      const series = Store.monthlySeries(months);
      const customerDonutItems = ourCustomers.slice(0, 5).map((r) => ({ label: r.customer ? r.customer.name : '未知客户', value: r.revenue }));
      const otherRevenue = util.round2(ourCustomers.slice(5).reduce((s, r) => s + r.revenue, 0));
      if (otherRevenue > 0) customerDonutItems.push({ label: '其他客户', value: otherRevenue });
      const whItems = Store.data.warehouses.map((w) => {
        let v = 0, qty = 0;
        Store.data.products.forEach((p) => { const q = Store.stock(p.id, w.id); qty += q; v += q * (Number(p.cost) || 0); });
        return { label: w.name, value: util.round2(v), qty: util.round4(qty) };
      }).filter((x) => x.value > 0);

      const stats = ui.stats([
        { label: '销售收入', value: util.fmtMoney(salesRevenue, 0), foot: '<span class="muted">' + salesOrders.length + ' 张已发货订单 · 不含税</span>', icon: 'trendUp', tone: 'brand' },
        { label: '采购金额', value: util.fmtMoney(purchaseAmount, 0), foot: '<span class="muted">' + purchaseOrders.length + ' 张已入库订单 · 不含税</span>', icon: 'purchase', tone: 'blue' },
        { label: '销售毛利', value: util.fmtMoney(grossProfit, 0), foot: '<span class="muted">毛利率 ' + util.fmtPct(salesRevenue ? grossProfit / salesRevenue * 100 : 0) + '</span>', icon: 'finance', tone: 'amber' },
        { label: '期间净利润', value: util.fmtMoney(profit.netProfit, 0), foot: '<span class="muted">净利率 ' + util.fmtPct(profit.revenue ? profit.netProfit / profit.revenue * 100 : 0) + ' · 回款 ' + util.fmtMoney(receipts, 0) + '</span>', icon: 'check', tone: 'green' }
      ]);

      const filterBar = '<div class="filter-card"><div class="filter-card-row"><div class="filter-title">' + ui.icon('filter') + '分析区间</div><label class="inline-label">从</label><input class="input input-date" type="date" id="report-from" value="' + util.esc(from) + '"><label class="inline-label">至</label><input class="input input-date" type="date" id="report-to" value="' + util.esc(to) + '"><button class="btn btn-primary btn-sm" data-act="query-report">查询</button><span class="spacer"></span><button class="btn btn-sm" data-act="preset" data-range="month">本月</button><button class="btn btn-sm" data-act="preset" data-range="quarter">本季度</button><button class="btn btn-sm" data-act="preset" data-range="year">本年</button></div></div>';

      const lineCard = ui.card({
        title: '销售 / 采购月度趋势', subtitle: '按已发货销售额与已入库采购额（不含税）', className: 'chart-card',
        extra: chart.legend([{ name: '销售额', color: chart.palette[0] }, { name: '采购额', color: chart.palette[1] }]),
        body: chart.line({ labels: series.map((x) => x.label), series: [
          { name: '销售额', color: chart.palette[0], data: series.map((x) => x.sales) },
          { name: '采购额', color: chart.palette[1], data: series.map((x) => x.purchase) }
        ] })
      });
      const customerCard = ui.card({ title: '客户销售占比', subtitle: '区间销售额，前 5 名及其他', body: chart.donut({ items: customerDonutItems, centerLabel: '区间销售额', centerValue: util.fmtMoney(salesRevenue, 0) }) });
      const inventoryCard = ui.card({ title: '库存价值分布', subtitle: '当前各仓库库存成本（非区间数据）', body: chart.donut({ items: whItems, centerLabel: '库存总值', centerValue: util.fmtMoney(Store.inventoryValue(), 0) }) });

      const customerTable = ui.card({
        title: '客户销售排行', subtitle: '区间销售、回款与当前应收余额',
        extra: '<button class="btn btn-sm" data-act="export-customers">' + ui.icon('download') + '导出</button>',
        body: ui.table({
          columns: [
            { label: '客户', render: (r) => util.esc(r.customer ? r.customer.name : '—') },
            { label: '订单数', align: 'num', render: (r) => r.count },
            { label: '销售额', align: 'num', render: (r) => util.fmtMoney(r.revenue) },
            { label: '回款', align: 'num', render: (r) => util.fmtMoney(r.paid) },
            { label: '期末应收', align: 'num', render: (r) => util.fmtMoney(r.balance) }
          ], rows: ourCustomers, empty: '该区间没有销售订单'
        })
      });
      const supplierTable = ui.card({
        title: '供应商采购排行', subtitle: '区间采购、付款与当前应付余额',
        extra: '<button class="btn btn-sm" data-act="export-suppliers">' + ui.icon('download') + '导出</button>',
        body: ui.table({
          columns: [
            { label: '供应商', render: (r) => util.esc(r.supplier ? r.supplier.name : '—') },
            { label: '订单数', align: 'num', render: (r) => r.count },
            { label: '采购额', align: 'num', render: (r) => util.fmtMoney(r.amount) },
            { label: '已付', align: 'num', render: (r) => util.fmtMoney(r.paid) },
            { label: '期末应付', align: 'num', render: (r) => util.fmtMoney(r.balance) }
          ], rows: ourSuppliers, empty: '该区间没有采购订单'
        })
      });
      const productTable = ui.card({
        title: '产品销售排行', subtitle: '按销售额排序，毛利按发货时的移动平均成本计算',
        extra: '<button class="btn btn-sm" data-act="export-products">' + ui.icon('download') + '导出</button>',
        body: ui.table({
          columns: [
            { label: '商品', render: (r) => '<div class="cell-main">' + util.esc(r.product ? r.product.name : '—') + '</div><div class="cell-sub">' + util.esc(r.product ? r.product.code || '' : '') + '</div>' },
            { label: '销量', align: 'num', render: (r) => util.fmtNum(r.qty, 2) + ' <span class="muted small">' + util.esc(r.product ? r.product.unit || '' : '') + '</span>' },
            { label: '销售额', align: 'num', render: (r) => util.fmtMoney(r.revenue) },
            { label: '成本', align: 'num', render: (r) => util.fmtMoney(r.cost) },
            { label: '毛利', align: 'num', render: (r) => '<b>' + util.fmtMoney(r.grossProfit) + '</b>' },
            { label: '毛利率', align: 'num', render: (r) => util.fmtPct(r.margin) }
          ], rows: ourProducts, empty: '该区间没有销售出库'
        })
      });

      root.innerHTML = '<div class="page">' + ui.pageHead('报表中心', '从销售、采购、库存与利润多维度分析经营数据，辅助管理决策。', '<button class="btn" data-act="export-summary">' + ui.icon('download') + '导出经营摘要</button>') +
        filterBar + stats +
        lineCard +
        '<div class="grid grid-2">' + customerCard + inventoryCard + '</div>' +
        '<div class="grid grid-2">' + customerTable + supplierTable + '</div>' +
        productTable +
        '<div class="report-note">数据口径：销售按已发货订单确认，采购按已入库订单确认；区间净利润按凭证自动汇总（未计提所得税）。库存价值与仓库分布为当前时点数据。</div>' +
        '</div>';

      ui.bindActs(root, {
        'query-report': () => { const f = root.querySelector('#report-from'), t = root.querySelector('#report-to'); if (f && t && f.value && t.value) { if (f.value > t.value) { ui.toast('起始日期不能晚于结束日期', 'warn'); return; } state.from = f.value; state.to = t.value; refresh(); } },
        preset: (ds) => {
          if (ds.range === 'month') { state.from = util.startOfMonth(today); state.to = util.endOfMonth(today); }
          else if (ds.range === 'quarter') { const q = quarterRange(today); state.from = q[0]; state.to = q[1]; }
          else { state.from = util.startOfYear(today); state.to = today; }
          refresh();
        },
        'export-customers': () => exportCustomers(ourCustomers),
        'export-products': () => exportProducts(ourProducts),
        'export-suppliers': () => exportSuppliers(ourSuppliers),
        'export-summary': () => {
          ui.exportCSV('经营摘要', ['指标', '数值'], [
            ['统计区间', from + ' 至 ' + to], ['销售收入', salesRevenue], ['采购金额', purchaseAmount], ['销售毛利', grossProfit],
            ['销售毛利率', util.round2(salesRevenue ? grossProfit / salesRevenue * 100 : 0) + '%'], ['回款金额', receipts],
            ['期间费用', profit.expenses], ['净利润', profit.netProfit], ['净利率', util.round2(profit.revenue ? profit.netProfit / profit.revenue * 100 : 0) + '%']
          ]);
        }
      });
      ui.activateFilters(root);
    }
  };
})();
