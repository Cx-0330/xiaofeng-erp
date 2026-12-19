/* 晓枫 ERP · 销售管理 */
(function () {
  'use strict';
  const XF = window.XF, Store = XF.Store, ui = XF.ui, util = XF.util;
  XF.pages = XF.pages || {};
  const state = { tab: 'orders' };

  function refresh() { if (XF.app && XF.app.refresh) XF.app.refresh(); }
  function customers() { return Store.data.customers; }
  function warehouses() { return Store.data.warehouses; }
  function products() { return Store.data.products; }
  function customerOptions(blank) {
    return (blank ? [{ value: '', label: '请选择客户' }] : []).concat(customers().map((c) => ({ value: c.id, label: c.name + (c.status === '启用' ? '' : '（停用）') })));
  }
  function warehouseOptions(blank) {
    return (blank ? [{ value: '', label: '请选择仓库' }] : []).concat(warehouses().map((w) => ({ value: w.id, label: w.name })));
  }
  function productOptions(selected, blank) {
    return (blank ? '<option value="">选择商品</option>' : '') + products().filter((p) => p.status === '启用' || p.id === selected).map((p) => '<option value="' + util.esc(p.id) + '"' + (p.id === selected ? ' selected' : '') + '>' + util.esc(p.name) + (p.spec ? ' · ' + util.esc(p.spec) : '') + '</option>').join('');
  }
  function itemsSummary(items) {
    const list = (items || []).map((it) => (Store.nameOf('product', it.productId) || '商品') + ' ×' + it.qty);
    return list.slice(0, 2).join('、') + (list.length > 2 ? ' 等 ' + list.length + ' 项' : '');
  }
  function searchAttrs(parts, status) {
    return 'data-search="' + util.esc((parts || []).join(' ').toLowerCase()) + '" data-status="' + util.esc(status || '') + '"';
  }
  function btn(label, act, ds, opts) { return ui.actionBtn(label, act, ds, opts); }

  /* ---------- 报价 / 订单表单 ---------- */
  function openDocModal(existing, kind) {
    const isEdit = !!existing;
    const isQuote = kind === 'quote';
    const fid = 'salesdoc_' + Math.random().toString(36).slice(2, 7);
    const productList = products();
    const defaultWarehouse = (warehouses().find((w) => w.status === '启用') || {}).id || '';
    const fields = [
      { name: 'customerId', label: '客户', type: 'select', required: true, options: customerOptions(true) },
      { name: 'date', label: isQuote ? '报价日期' : '订单日期', type: 'date', required: true },
      { name: 'warehouseId', label: isQuote ? '预计发货仓库' : '发货仓库', type: 'select', required: true, options: warehouseOptions(true) },
      { name: 'taxRate', label: '税率（%）', type: 'number', required: true, min: 0, max: 100, step: 0.01 },
      { name: 'note', label: '备注', type: 'textarea', rows: 2, span: 'full', placeholder: isQuote ? '报价有效期、付款条件等' : '交期、特殊要求等' }
    ];
    const values = {
      customerId: existing ? existing.customerId : '',
      date: existing ? existing.date : util.todayStr(),
      warehouseId: existing ? existing.warehouseId : defaultWarehouse,
      taxRate: existing ? existing.taxRate : Store.data.company.taxRate,
      note: existing ? existing.note : ''
    };
    const fieldHtml = fields.map((f) => ui.fieldHtml(f, values[f.name], fid)).join('');
    const initialRows = existing ? existing.items.map((it) => lineRow(it)).join('') : lineRow(null);
    const body = '<form id="' + fid + '" class="form" autocomplete="off">' +
      '<div class="form-error" hidden></div>' +
      '<div class="form-grid">' + fieldHtml + '</div>' +
      '<div class="line-block"><div class="line-head"><div><div class="line-title">商品明细</div><div class="line-sub">选择商品后自动带出销售参考价，可按实际成交价修改</div></div><button type="button" class="btn btn-sm" data-add-line>' + ui.icon('plus') + '添加商品</button></div>' +
      '<div class="table-wrap"><table class="table line-table"><thead><tr><th style="min-width:220px">商品</th><th class="num">当前库存</th><th style="width:100px">数量</th><th style="width:120px">单价（不含税）</th><th class="num" style="width:120px">金额</th><th style="width:44px"></th></tr></thead><tbody id="' + fid + '_lines">' + initialRows + '</tbody></table></div></div>' +
      '<div class="doc-totals"><div><span>未税金额</span><b class="doc-subtotal">¥0.00</b></div><div><span>税额</span><b class="doc-tax">¥0.00</b></div><div class="doc-grand"><span>价税合计</span><b class="doc-total">¥0.00</b></div></div>' +
      '</form>';

    function lineRow(item) {
      const pid = item ? item.productId : '';
      return '<tr>' +
        '<td><select class="select line-product">' + productOptions(pid, true) + '</select></td>' +
        '<td class="num line-stock">—</td>' +
        '<td><input class="input line-qty" type="number" min="0.0001" step="any" value="' + (item ? item.qty : 1) + '"></td>' +
        '<td><input class="input line-price" type="number" min="0" step="0.01" value="' + (item ? item.price : 0) + '"></td>' +
        '<td class="num line-amount">¥0.00</td>' +
        '<td><button type="button" class="icon-btn line-del" title="移除">' + ui.icon('trash') + '</button></td>' +
        '</tr>';
    }

    const footer = '<button class="btn" type="button" data-close>取消</button><button class="btn btn-primary" type="submit" form="' + fid + '">' + (isEdit ? '保存修改' : (isQuote ? '保存报价' : '保存订单')) + '</button>';
    const m = ui.modal({
      title: (isEdit ? '编辑' : '新建') + (isQuote ? '报价单' : '销售订单'), size: 'xl', body, footer, closeOnBackdrop: false,
      onMount(modalEl, close) {
        const form = modalEl.querySelector('#' + fid);
        const tbody = modalEl.querySelector('#' + fid + '_lines');
        const errorBox = form.querySelector('.form-error');
        const submitBtn = modalEl.querySelector('button[type="submit"]');
        let busy = false;

        function update() {
          const whId = modalEl.querySelector('#salesdoc_warehouseId') ? modalEl.querySelector('#salesdoc_warehouseId').value : '';
          const ctl = form.querySelector('#salesdoc_warehouseId') || modalEl.querySelector('select[name="warehouseId"]');
          const wh = ctl ? ctl.value : '';
          let subtotal = 0;
          tbody.querySelectorAll('tr').forEach((tr) => {
            const pid = tr.querySelector('.line-product').value;
            const p = productList.find((x) => x.id === pid);
            const qty = Number(tr.querySelector('.line-qty').value) || 0;
            const price = Number(tr.querySelector('.line-price').value) || 0;
            const amt = util.round2(qty * price);
            subtotal += amt;
            tr.querySelector('.line-amount').textContent = util.fmtMoney(amt);
            const stockCell = tr.querySelector('.line-stock');
            if (p && wh) stockCell.textContent = util.fmtNum(Store.stock(p.id, wh), 2) + ' ' + (p.unit || '');
            else stockCell.textContent = '—';
          });
          subtotal = util.round2(subtotal);
          const taxInput = form.querySelector('input[name="taxRate"]');
          const taxRate = Number(taxInput ? taxInput.value : 0) || 0;
          const tax = util.round2(subtotal * taxRate / 100);
          modalEl.querySelector('.doc-subtotal').textContent = util.fmtMoney(subtotal);
          modalEl.querySelector('.doc-tax').textContent = util.fmtMoney(tax);
          modalEl.querySelector('.doc-total').textContent = util.fmtMoney(subtotal + tax);
        }
        tbody.addEventListener('change', (e) => {
          if (e.target.classList.contains('line-product')) {
            const p = productList.find((x) => x.id === e.target.value);
            if (p) {
              const row = e.target.closest('tr');
              row.querySelector('.line-price').value = p.salePrice != null ? p.salePrice : 0;
              if (!row.querySelector('.line-qty').value) row.querySelector('.line-qty').value = 1;
            }
            update();
          } else if (e.target.classList.contains('line-qty') || e.target.classList.contains('line-price')) update();
        });
        tbody.addEventListener('input', (e) => {
          if (e.target.classList.contains('line-qty') || e.target.classList.contains('line-price')) update();
        });
        tbody.addEventListener('click', (e) => {
          const del = e.target.closest('.line-del');
          if (!del) return;
          const tr = del.closest('tr');
          if (tbody.querySelectorAll('tr').length > 1) tr.remove();
          else {
            tr.querySelector('.line-product').value = '';
            tr.querySelector('.line-qty').value = 1;
            tr.querySelector('.line-price').value = 0;
          }
          update();
        });
        modalEl.querySelector('[data-add-line]').addEventListener('click', () => {
          tbody.insertAdjacentHTML('beforeend', lineRow(null));
          update();
        });
        form.addEventListener('input', update);
        form.addEventListener('change', update);

        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (busy) return;
          errorBox.hidden = true;
          if (!form.reportValidity()) return;
          const main = ui.readForm(form);
          const items = [];
          let bad = '';
          tbody.querySelectorAll('tr').forEach((tr) => {
            const pid = tr.querySelector('.line-product').value;
            if (!pid) return;
            const qty = Number(tr.querySelector('.line-qty').value);
            const price = Number(tr.querySelector('.line-price').value);
            if (!(qty > 0)) { bad = '商品数量必须大于 0'; return; }
            if (!(price >= 0)) { bad = '商品单价不能为负数'; return; }
            const p = productList.find((x) => x.id === pid);
            items.push({ productId: pid, qty, price, name: p ? p.name : '' });
          });
          if (bad) { errorBox.textContent = bad; errorBox.hidden = false; return; }
          if (!items.length) { errorBox.textContent = '请至少添加一条商品明细'; errorBox.hidden = false; return; }
          if (!main.customerId) { errorBox.textContent = '请选择客户'; errorBox.hidden = false; return; }
          if (!main.warehouseId) { errorBox.textContent = '请选择发货仓库'; errorBox.hidden = false; return; }
          busy = true; const oldText = submitBtn.textContent; submitBtn.disabled = true; submitBtn.textContent = '保存中…';
          try {
            const payload = { customerId: main.customerId, warehouseId: main.warehouseId, date: main.date, taxRate: main.taxRate, note: main.note, items };
            const saved = isEdit
              ? (isQuote ? Store.updateQuote(existing.id, payload) : Store.updateSalesOrder(existing.id, payload))
              : (isQuote ? Store.createQuote(payload) : Store.createSalesOrder(payload));
            close();
            ui.toast((isQuote ? '报价单 ' : '销售订单 ') + saved.no + ' 已保存', 'success');
            refresh();
          } catch (err) {
            busy = false; submitBtn.disabled = false; submitBtn.textContent = oldText;
            errorBox.textContent = err && err.message ? err.message : '保存失败';
            errorBox.hidden = false;
            ui.toast(err && err.message ? err.message : '保存失败', 'error');
          }
        });
        update();
      }
    });
    return m;
  }

  /* ---------- 详情 / 打印 ---------- */
  function docPrintHtml(kind, doc) {
    const customer = Store.customer(doc.customerId);
    const title = kind === 'quote' ? '销售报价单' : '销售订单';
    const rows = doc.items.map((it, i) => {
      const p = Store.product(it.productId) || {};
      return '<tr><td>' + (i + 1) + '</td><td>' + util.esc(p.name || '') + '</td><td>' + util.esc(p.spec || '') + '</td><td class="num">' + util.fmtNum(it.qty, 2) + '</td><td>' + util.esc(p.unit || '') + '</td><td class="num">' + util.fmtMoney(it.price) + '</td><td class="num">' + util.fmtMoney(it.amount) + '</td></tr>';
    }).join('');
    return '<div class="print-head"><div><h1>' + util.esc(Store.data.company.name) + '</h1><div class="muted">' + title + '</div></div><div class="print-meta">单号：' + util.esc(doc.no) + '<br>日期：' + util.esc(doc.date) + '<br>客户：' + util.esc(customer ? customer.name : '') + '</div></div>' +
      '<table class="print-table"><thead><tr><th>序号</th><th>商品名称</th><th>规格</th><th class="num">数量</th><th>单位</th><th class="num">单价</th><th class="num">金额</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="print-total">未税金额：' + util.fmtMoney(doc.subtotal) + '　税额：' + util.fmtMoney(doc.tax) + '　价税合计：' + util.fmtMoney(doc.total) + '</div>' +
      '<div class="print-meta" style="margin-top:16px">备注：' + util.esc(doc.note || '无') + '</div>' +
      '<div class="print-sign"><div>客户确认（签字/盖章）：________________</div><div>制单：' + util.esc(doc.createdBy || Store.currentUserName()) + '</div></div>' +
      '<div class="print-footer">本单据由晓枫 ERP 生成 · ' + util.esc(Store.data.company.name) + ' · ' + util.esc(util.nowStr()) + '</div>';
  }

  function openDetail(kind, id) {
    const doc = (kind === 'quote' ? Store.data.quotes : Store.data.salesOrders).find((x) => x.id === id);
    if (!doc) { ui.toast('单据不存在', 'error'); return; }
    const customer = Store.customer(doc.customerId);
    const wh = Store.warehouse(doc.warehouseId);
    const rows = doc.items.map((it) => {
      const p = Store.product(it.productId) || {};
      return '<tr><td>' + util.esc(p.name || '') + '</td><td>' + util.fmtNum(it.qty, 2) + ' ' + util.esc(p.unit || '') + '</td><td class="num">' + util.fmtMoney(it.price) + '</td><td class="num">' + util.fmtMoney(it.amount) + '</td></tr>';
    }).join('');
    const paid = kind === 'order' ? Store.paid('sales', doc.id) : 0;
    const outstanding = kind === 'order' ? util.round2(doc.total - paid) : 0;
    const payments = kind === 'order' ? Store.data.payments.filter((p) => p.orderType === 'sales' && p.orderId === doc.id) : [];
    const body = '<div class="detail-head"><div><div class="detail-no">' + util.esc(doc.no) + '</div><div class="detail-sub">' + util.esc(doc.date) + ' · ' + util.esc(customer ? customer.name : '') + '</div></div><div>' + ui.badge(doc.status) + '</div></div>' +
      '<div class="detail-grid"><div><span>客户</span><b>' + util.esc(customer ? customer.name : '') + '</b></div><div><span>仓库</span><b>' + util.esc(wh ? wh.name : '') + '</b></div><div><span>税率</span><b>' + util.fmtNum(doc.taxRate, 2) + '%</b></div><div><span>制单</span><b>' + util.esc(doc.createdBy || '系统') + '</b></div></div>' +
      (kind === 'order' ? '<div class="detail-amounts"><div><span>价税合计</span><b>' + util.fmtMoney(doc.total) + '</b></div><div><span>已收</span><b>' + util.fmtMoney(paid) + '</b></div><div><span>未收</span><b class="' + (outstanding > 0 ? 'text-red' : '') + '">' + util.fmtMoney(outstanding) + '</b></div></div>' : '') +
      '<div class="table-wrap" style="margin-top:14px"><table class="table"><thead><tr><th>商品</th><th>数量</th><th class="num">单价</th><th class="num">金额</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="mini-totals"><div><span>未税金额</span><b>' + util.fmtMoney(doc.subtotal) + '</b></div><div><span>税额</span><b>' + util.fmtMoney(doc.tax) + '</b></div><div><span>价税合计</span><b>' + util.fmtMoney(doc.total) + '</b></div></div>' +
      (doc.note ? '<div class="detail-note"><b>备注</b><p>' + util.esc(doc.note) + '</p></div>' : '') +
      (payments.length ? '<div class="detail-section-title">收款记录</div><div class="timeline">' + payments.map((p) => '<div class="timeline-row"><span class="timeline-dot"></span><div><b>' + util.fmtMoney(p.amount) + '</b> · ' + util.esc(p.method) + '<div class="muted small">' + util.esc(p.date) + ' · ' + util.esc(p.no) + (p.note ? ' · ' + util.esc(p.note) : '') + '</div></div></div>').join('') + '</div>' : '');
    const m = ui.modal({
      title: (kind === 'quote' ? '报价单' : '销售订单') + '详情', size: 'lg', body,
      footer: '<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-print>' + ui.icon('print') + '打印</button>',
      onMount(modalEl) {
        const printBtn = modalEl.querySelector('[data-print]');
        if (printBtn) printBtn.addEventListener('click', () => ui.printDoc((kind === 'quote' ? '报价单 ' : '销售订单 ') + doc.no, docPrintHtml(kind, doc)));
      }
    });
    return m;
  }

  function openPayment(order) {
    const outstanding = Store.outstanding('sales', order);
    if (outstanding <= 0) { ui.toast('该订单已全部收款', 'info'); return; }
    ui.openForm({
      title: '登记收款 · ' + order.no,
      size: 'md', submitText: '确认收款',
      extraHtml: '<div class="doc-summary"><div><span>客户</span><b>' + util.esc(Store.nameOf('customer', order.customerId)) + '</b></div><div><span>订单金额</span><b>' + util.fmtMoney(order.total) + '</b></div><div><span>未收金额</span><b class="text-red">' + util.fmtMoney(outstanding) + '</b></div></div>',
      fields: [
        { name: 'amount', label: '收款金额', type: 'number', required: true, min: 0.01, step: 0.01, span: 'full' },
        { name: 'date', label: '收款日期', type: 'date', required: true },
        { name: 'method', label: '收款方式', type: 'select', required: true, options: XF.PAY_METHODS },
        { name: 'note', label: '备注', type: 'text', span: 'full', placeholder: '如：银行流水号、支票号等' }
      ],
      values: { amount: outstanding, date: util.todayStr(), method: '银行转账', note: '' },
      onSubmit(v) {
        Store.receiveSalesPayment(order.id, { amount: v.amount, date: v.date, method: v.method, note: v.note });
        ui.toast('已收款 ' + util.fmtMoney(v.amount), 'success');
        refresh();
      }
    });
  }

  /* ---------- 售后表单 ---------- */
  function openAfterForm(existing) {
    const users = Store.meta.users.filter((u) => u.status === '启用');
    const issueFields = [
      { name: 'customerId', label: '客户', type: 'select', required: true, options: customerOptions(true) },
      { name: 'productId', label: '关联商品', type: 'select', options: [{ value: '', label: '不关联商品' }].concat(products().map((p) => ({ value: p.id, label: p.name }))) },
      { name: 'date', label: '受理日期', type: 'date', required: true },
      { name: 'status', label: '状态', type: 'select', options: ['待处理', '处理中', '已完成', '已关闭'] },
      { name: 'assigneeId', label: '负责人', type: 'select', options: [{ value: '', label: '暂不指定' }].concat(users.map((u) => ({ value: u.id, label: u.name }))) },
      { name: 'issue', label: '问题描述', type: 'textarea', required: true, rows: 3, span: 'full' },
      { name: 'note', label: '处理备注', type: 'textarea', rows: 2, span: 'full' }
    ];
    ui.openForm({
      title: existing ? '编辑售后工单' : '新建售后工单', size: 'lg', fields: issueFields,
      values: existing ? {
        customerId: existing.customerId, productId: existing.productId || '', date: existing.date, status: existing.status,
        assigneeId: existing.assigneeId || '', issue: existing.issue || '', note: existing.note || ''
      } : { customerId: '', productId: '', date: util.todayStr(), status: '待处理', assigneeId: '', issue: '', note: '' },
      onSubmit(v) {
        const saved = Store.saveAfterSales(v, existing ? existing.id : null);
        ui.toast('售后工单 ' + saved.no + ' 已保存', 'success');
        refresh();
      }
    });
  }

  /* ---------- 页面 ---------- */
  const TABS = [
    { id: 'orders', label: '销售订单' }, { id: 'quotes', label: '报价单' }, { id: 'afterSales', label: '售后工单' }
  ];

  XF.pages.sales = {
    render(root) {
      const d = Store.data;
      const today = util.todayStr();
      const monthStart = util.startOfMonth(today), monthEnd = util.endOfMonth(today);
      const salesNow = Store.salesOrdersInRange(monthStart, monthEnd).reduce((s, o) => s + o.subtotal, 0);
      const receipts = Store.salesReceiptsInRange(monthStart, monthEnd);
      const pendingShip = d.salesOrders.filter((o) => o.status === '待发货').length;
      const overdueAR = Store.overdueAR();
      const stats = ui.stats([
        { label: '本月销售额', value: util.fmtMoney(salesNow, 0), foot: '<span class="muted">不含税 · 已发货订单</span>', icon: 'sales', tone: 'brand' },
        { label: '本月回款', value: util.fmtMoney(receipts, 0), foot: '<span class="muted">销售收款合计</span>', icon: 'finance', tone: 'green' },
        { label: '待发货订单', value: pendingShip + ' <small>张</small>', foot: '<span class="muted">需及时安排仓库发货</span>', icon: 'truck', tone: 'amber' },
        { label: '逾期应收', value: util.fmtMoney(overdueAR, 0), foot: '<span class="' + (overdueAR > 0 ? 'text-red' : 'muted') + '">' + Store.arRows().filter((r) => r.overdueDays > 0).length + ' 笔已逾期</span>', icon: 'alert', tone: 'red' }
      ]);

      const headerAction = state.tab === 'orders' ? '<button class="btn btn-primary" data-act="new-order">' + ui.icon('plus') + '新建销售订单</button>'
        : state.tab === 'quotes' ? '<button class="btn btn-primary" data-act="new-quote">' + ui.icon('plus') + '新建报价单</button>'
          : '<button class="btn btn-primary" data-act="new-after">' + ui.icon('plus') + '新建售后工单</button>';

      const tabsHtml = ui.tabs([
        { id: 'orders', label: '销售订单', count: d.salesOrders.length },
        { id: 'quotes', label: '报价单', count: d.quotes.length },
        { id: 'afterSales', label: '售后工单', count: d.afterSales.length }
      ], state.tab);

      let content = '';
      if (state.tab === 'orders') {
        const rows = d.salesOrders.map((o) => {
          const cust = Store.customer(o.customerId);
          return Object.assign({}, o, {
            searchAttrs: searchAttrs([o.no, o.date, cust ? cust.name : '', itemsSummary(o.items), o.status, o.note], o.status),
            customerName: cust ? cust.name : '—'
          });
        });
        const columns = [
          { label: '单号 / 日期', render: (o) => '<div class="cell-main">' + util.esc(o.no) + '</div><div class="cell-sub">' + util.esc(o.date) + '</div>' },
          { label: '客户', render: (o) => '<div class="cell-main">' + util.esc(o.customerName) + '</div><div class="cell-sub">' + util.esc(Store.nameOf('warehouse', o.warehouseId)) + '</div>' },
          { label: '商品', render: (o) => '<div class="cell-sub" title="' + util.esc(itemsSummary(o.items)) + '">' + util.esc(itemsSummary(o.items)) + '</div>' },
          { label: '价税合计', align: 'num', render: (o) => '<b>' + util.fmtMoney(o.total) + '</b><div class="cell-sub">未税 ' + util.fmtMoney(o.subtotal) + '</div>' },
          { label: '收款', align: 'num', render: (o) => { const paid = Store.paid('sales', o.id); const out = util.round2(o.total - paid); return '<div>' + util.fmtMoney(paid) + '</div><div class="cell-sub ' + (out > 0 ? 'text-red' : '') + '">未收 ' + util.fmtMoney(out) + '</div>'; } },
          { label: '状态', render: (o) => ui.badge(o.status) },
          { label: '操作', align: 'actions', render: (o) => {
            const acts = [];
            if (o.status === '草稿') acts.push(btn('编辑', 'edit-order', { id: o.id }, { icon: 'edit', iconOnly: true }));
            if (o.status === '草稿') acts.push(btn('确认订单', 'confirm-order', { id: o.id }));
            if (o.status === '待发货') acts.push(btn('发货', 'ship-order', { id: o.id }, { icon: 'truck' }));
            if (o.status === '待发货' || o.status === '草稿') acts.push(btn('取消', 'cancel-order', { id: o.id }));
            if (o.status === '已发货') acts.push(btn('收款', 'pay-order', { id: o.id }, { icon: 'wallet' }));
            acts.push(btn('查看', 'view-order', { id: o.id }, { icon: 'eye', iconOnly: true }));
            if (o.status === '草稿') acts.push(btn('删除', 'delete-order', { id: o.id }, { icon: 'trash', iconOnly: true, danger: true }));
            return '<div class="row-actions">' + acts.join('') + '</div>';
          } }
        ];
        content = ui.card({ body: ui.toolbar(ui.filterInput('sales-orders-table', '搜索单号、客户、商品…') + ui.filterSelect('sales-orders-table', ['草稿', '待发货', '已发货', '已完成', '已取消'], '全部状态') + '<span class="spacer"></span><button class="btn" data-act="export-orders">' + ui.icon('download') + '导出</button>') + ui.table({ id: 'sales-orders-table', columns, rows, rowAttrs: (o) => o.searchAttrs, empty: '还没有销售订单，点击右上角新建第一张订单' }) });
      } else if (state.tab === 'quotes') {
        const rows = d.quotes.map((q) => { const cust = Store.customer(q.customerId); return Object.assign({}, q, { searchAttrs: searchAttrs([q.no, q.date, cust ? cust.name : '', itemsSummary(q.items), q.status, q.note], q.status), customerName: cust ? cust.name : '—' }); });
        const columns = [
          { label: '报价单号 / 日期', render: (q) => '<div class="cell-main">' + util.esc(q.no) + '</div><div class="cell-sub">' + util.esc(q.date) + '</div>' },
          { label: '客户', render: (q) => '<div class="cell-main">' + util.esc(q.customerName) + '</div><div class="cell-sub">' + util.esc(Store.nameOf('warehouse', q.warehouseId)) + '</div>' },
          { label: '商品', render: (q) => '<div class="cell-sub">' + util.esc(itemsSummary(q.items)) + '</div>' },
          { label: '价税合计', align: 'num', render: (q) => '<b>' + util.fmtMoney(q.total) + '</b>' },
          { label: '状态', render: (q) => ui.badge(q.status) },
          { label: '操作', align: 'actions', render: (q) => {
            const acts = [];
            if (q.status === '报价中') {
              acts.push(btn('转订单', 'convert-quote', { id: q.id }));
              acts.push(btn('编辑', 'edit-quote', { id: q.id }, { icon: 'edit', iconOnly: true }));
              acts.push(btn('失效', 'void-quote', { id: q.id }));
              acts.push(btn('删除', 'delete-quote', { id: q.id }, { icon: 'trash', iconOnly: true, danger: true }));
            }
            acts.push(btn('查看', 'view-quote', { id: q.id }, { icon: 'eye', iconOnly: true }));
            return '<div class="row-actions">' + acts.join('') + '</div>';
          } }
        ];
        content = ui.card({ body: ui.toolbar(ui.filterInput('sales-quotes-table', '搜索报价单号、客户、商品…') + ui.filterSelect('sales-quotes-table', ['报价中', '已转订单', '已失效'], '全部状态') + '<span class="spacer"></span><button class="btn" data-act="export-quotes">' + ui.icon('download') + '导出</button>') + ui.table({ id: 'sales-quotes-table', columns, rows, rowAttrs: (q) => q.searchAttrs, empty: '还没有报价单' }) });
      } else {
        const rows = d.afterSales.map((a) => { const cust = Store.customer(a.customerId); return Object.assign({}, a, { searchAttrs: searchAttrs([a.no, a.date, cust ? cust.name : '', Store.nameOf('product', a.productId), a.issue, a.status, Store.userName(a.assigneeId)], a.status), customerName: cust ? cust.name : '—' }); });
        const columns = [
          { label: '工单号 / 日期', render: (a) => '<div class="cell-main">' + util.esc(a.no) + '</div><div class="cell-sub">' + util.esc(a.date) + '</div>' },
          { label: '客户', render: (a) => util.esc(a.customerName) },
          { label: '商品', render: (a) => util.esc(Store.nameOf('product', a.productId) || '—') },
          { label: '问题描述', render: (a) => '<div class="clamp" title="' + util.esc(a.issue) + '">' + util.esc(a.issue) + '</div>' },
          { label: '负责人', render: (a) => util.esc(Store.userName(a.assigneeId) || '—') },
          { label: '状态', render: (a) => ui.badge(a.status) },
          { label: '操作', align: 'actions', render: (a) => {
            const acts = [];
            if (a.status !== '已完成' && a.status !== '已关闭') acts.push(btn('标记完成', 'complete-after', { id: a.id }));
            if (a.status !== '已关闭') acts.push(btn('编辑', 'edit-after', { id: a.id }, { icon: 'edit', iconOnly: true }));
            acts.push(btn('删除', 'delete-after', { id: a.id }, { icon: 'trash', iconOnly: true, danger: true }));
            return '<div class="row-actions">' + acts.join('') + '</div>';
          } }
        ];
        content = ui.card({ body: ui.toolbar(ui.filterInput('sales-after-table', '搜索工单号、客户、问题…') + ui.filterSelect('sales-after-table', ['待处理', '处理中', '已完成', '已关闭'], '全部状态') + '<span class="spacer"></span><button class="btn" data-act="export-after">' + ui.icon('download') + '导出</button>') + ui.table({ id: 'sales-after-table', columns, rows, rowAttrs: (a) => a.searchAttrs, empty: '暂无售后工单' }) });
      }

      root.innerHTML = '<div class="page">' + ui.pageHead('销售管理', '从报价、订单、发货到回款，全链路跟踪销售业务。', headerAction) + stats + tabsHtml + content + '</div>';

      const findOrder = (id) => d.salesOrders.find((o) => o.id === id);
      const findQuote = (id) => d.quotes.find((q) => q.id === id);
      const findAfter = (id) => d.afterSales.find((a) => a.id === id);
      ui.bindActs(root, {
        tab: (ds) => { state.tab = ds.tab; refresh(); },
        'new-order': () => openDocModal(null, 'order'),
        'new-quote': () => openDocModal(null, 'quote'),
        'new-after': () => openAfterForm(null),
        'edit-order': (ds) => { const o = findOrder(ds.id); if (o) openDocModal(o, 'order'); },
        'edit-quote': (ds) => { const q = findQuote(ds.id); if (q) openDocModal(q, 'quote'); },
        'edit-after': (ds) => { const a = findAfter(ds.id); if (a) openAfterForm(a); },
        'view-order': (ds) => openDetail('order', ds.id),
        'view-quote': (ds) => openDetail('quote', ds.id),
        'confirm-order': (ds) => ui.run(async () => { const o = findOrder(ds.id); if (!o) return; Store.confirmSalesOrder(o.id); ui.toast('订单已确认，进入待发货', 'success'); refresh(); }),
        'ship-order': (ds) => ui.run(async () => {
          const o = findOrder(ds.id); if (!o) return;
          const ok = await ui.confirm({ title: '确认发货', message: '订单 <b>' + util.esc(o.no) + '</b> 将从「' + util.esc(Store.nameOf('warehouse', o.warehouseId)) + '」扣减库存并确认销售收入，确定发货吗？', confirmText: '确认发货' });
          if (!ok) return;
          Store.shipSalesOrder(o.id); ui.toast('订单已发货', 'success'); refresh();
        }),
        'pay-order': (ds) => { const o = findOrder(ds.id); if (o) openPayment(o); },
        'cancel-order': (ds) => ui.run(async () => {
          const o = findOrder(ds.id); if (!o) return;
          const ok = await ui.confirm({ title: '取消订单', message: '确定取消销售订单 ' + util.esc(o.no) + ' 吗？', confirmText: '取消订单', danger: true });
          if (!ok) return;
          Store.cancelSalesOrder(o.id); ui.toast('订单已取消', 'success'); refresh();
        }),
        'delete-order': (ds) => ui.run(async () => {
          const o = findOrder(ds.id); if (!o) return;
          const ok = await ui.confirm({ title: '删除订单', message: '确定删除草稿订单 ' + util.esc(o.no) + ' 吗？此操作不可恢复。', confirmText: '删除', danger: true });
          if (!ok) return;
          Store.deleteSalesOrder(o.id); ui.toast('订单已删除', 'success'); refresh();
        }),
        'convert-quote': (ds) => ui.run(async () => {
          const q = findQuote(ds.id); if (!q) return;
          const ok = await ui.confirm({ title: '报价转订单', message: '将报价单 ' + util.esc(q.no) + ' 转为销售订单草稿？', confirmText: '转为订单' });
          if (!ok) return;
          const order = Store.convertQuote(q.id); ui.toast('已生成销售订单 ' + order.no, 'success'); state.tab = 'orders'; refresh();
        }),
        'void-quote': (ds) => ui.run(async () => {
          const q = findQuote(ds.id); if (!q) return;
          const ok = await ui.confirm({ title: '报价单失效', message: '确定将报价单 ' + util.esc(q.no) + ' 标记为已失效吗？', confirmText: '标记失效', danger: true });
          if (!ok) return;
          Store.voidQuote(q.id); ui.toast('报价单已失效', 'success'); refresh();
        }),
        'delete-quote': (ds) => ui.run(async () => {
          const q = findQuote(ds.id); if (!q) return;
          const ok = await ui.confirm({ title: '删除报价单', message: '确定删除报价单 ' + util.esc(q.no) + ' 吗？', confirmText: '删除', danger: true });
          if (!ok) return;
          Store.deleteQuote(q.id); ui.toast('报价单已删除', 'success'); refresh();
        }),
        'complete-after': (ds) => ui.run(async () => {
          const a = findAfter(ds.id); if (!a) return;
          Store.saveAfterSales({ customerId: a.customerId, productId: a.productId, date: a.date, issue: a.issue, status: '已完成', assigneeId: a.assigneeId, note: a.note }, a.id);
          ui.toast('售后工单已完成', 'success'); refresh();
        }),
        'delete-after': (ds) => ui.run(async () => {
          const a = findAfter(ds.id); if (!a) return;
          const ok = await ui.confirm({ title: '删除售后工单', message: '确定删除售后工单 ' + util.esc(a.no) + ' 吗？', confirmText: '删除', danger: true });
          if (!ok) return;
          Store.deleteAfterSales(a.id); ui.toast('售后工单已删除', 'success'); refresh();
        }),
        'export-orders': () => { ui.exportCSV('销售订单', ['单号', '日期', '客户', '状态', '未税金额', '税额', '价税合计', '已收', '未收', '仓库', '备注'], d.salesOrders.map((o) => [o.no, o.date, Store.nameOf('customer', o.customerId), o.status, o.subtotal, o.tax, o.total, Store.paid('sales', o.id), util.round2(o.total - Store.paid('sales', o.id)), Store.nameOf('warehouse', o.warehouseId), o.note])); },
        'export-quotes': () => { ui.exportCSV('报价单', ['单号', '日期', '客户', '状态', '未税金额', '税额', '价税合计', '仓库', '备注'], d.quotes.map((q) => [q.no, q.date, Store.nameOf('customer', q.customerId), q.status, q.subtotal, q.tax, q.total, Store.nameOf('warehouse', q.warehouseId), q.note])); },
        'export-after': () => { ui.exportCSV('售后工单', ['单号', '日期', '客户', '商品', '问题描述', '负责人', '状态', '备注'], d.afterSales.map((a) => [a.no, a.date, Store.nameOf('customer', a.customerId), Store.nameOf('product', a.productId), a.issue, Store.userName(a.assigneeId), a.status, a.note])); }
      });
      ui.activateFilters(root);
    }
  };
})();
