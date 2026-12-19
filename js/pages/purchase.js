/* 晓枫 ERP · 采购管理 */
(function () {
  'use strict';
  const XF = window.XF, Store = XF.Store, ui = XF.ui, util = XF.util;
  XF.pages = XF.pages || {};

  function refresh() { if (XF.app && XF.app.refresh) XF.app.refresh(); }
  function supplierOptions(blank) {
    return (blank ? [{ value: '', label: '请选择供应商' }] : []).concat(Store.data.suppliers.map((s) => ({ value: s.id, label: s.name + (s.status === '启用' ? '' : '（停用）') })));
  }
  function warehouseOptions(blank) {
    return (blank ? [{ value: '', label: '请选择仓库' }] : []).concat(Store.data.warehouses.map((w) => ({ value: w.id, label: w.name })));
  }
  function productList() { return Store.data.products; }
  function productOptions(selected, blank) {
    const list = productList().filter((p) => p.status === '启用' || p.id === selected);
    const order = { '原材料': 0, '商品': 1, '成品': 2 };
    list.sort((a, b) => (order[a.type] || 9) - (order[b.type] || 9));
    return (blank ? '<option value="">选择商品</option>' : '') + list.map((p) => '<option value="' + util.esc(p.id) + '"' + (p.id === selected ? ' selected' : '') + '>' + util.esc(p.name) + (p.spec ? ' · ' + util.esc(p.spec) : '') + '</option>').join('');
  }
  function itemsSummary(items) { const list = (items || []).map((it) => (Store.nameOf('product', it.productId) || '商品') + ' ×' + it.qty); return list.slice(0, 2).join('、') + (list.length > 2 ? ' 等 ' + list.length + ' 项' : ''); }
  function searchAttrs(parts, status) { return 'data-search="' + util.esc((parts || []).join(' ').toLowerCase()) + '" data-status="' + util.esc(status || '') + '"'; }
  function btn(label, act, ds, opts) { return ui.actionBtn(label, act, ds, opts); }

  function openPurchaseModal(existing) {
    const isEdit = !!existing;
    const fid = 'purchase_' + Math.random().toString(36).slice(2, 7);
    const list = productList();
    const defaultWarehouse = (Store.data.warehouses.find((w) => w.status === '启用') || {}).id || '';
    const fields = [
      { name: 'supplierId', label: '供应商', type: 'select', required: true, options: supplierOptions(true) },
      { name: 'date', label: '采购日期', type: 'date', required: true },
      { name: 'warehouseId', label: '入库仓库', type: 'select', required: true, options: warehouseOptions(true) },
      { name: 'taxRate', label: '税率（%）', type: 'number', required: true, min: 0, max: 100, step: 0.01 },
      { name: 'note', label: '备注', type: 'textarea', rows: 2, span: 'full', placeholder: '交期、结算条件等' }
    ];
    const values = {
      supplierId: existing ? existing.supplierId : '', date: existing ? existing.date : util.todayStr(),
      warehouseId: existing ? existing.warehouseId : defaultWarehouse, taxRate: existing ? existing.taxRate : Store.data.company.taxRate,
      note: existing ? existing.note : ''
    };
    const initialRows = existing ? existing.items.map((it) => lineRow(it)).join('') : lineRow(null);
    const body = '<form id="' + fid + '" class="form" autocomplete="off"><div class="form-error" hidden></div><div class="form-grid">' + fields.map((f) => ui.fieldHtml(f, values[f.name], fid)).join('') + '</div>' +
      '<div class="line-block"><div class="line-head"><div><div class="line-title">采购明细</div><div class="line-sub">默认带出参考采购价，可按供应商报价调整</div></div><button type="button" class="btn btn-sm" data-add-line>' + ui.icon('plus') + '添加商品</button></div>' +
      '<div class="table-wrap"><table class="table line-table"><thead><tr><th style="min-width:220px">商品</th><th class="num">当前库存</th><th style="width:100px">数量</th><th style="width:120px">单价（不含税）</th><th class="num" style="width:120px">金额</th><th style="width:44px"></th></tr></thead><tbody id="' + fid + '_lines">' + initialRows + '</tbody></table></div></div>' +
      '<div class="doc-totals"><div><span>未税金额</span><b class="doc-subtotal">¥0.00</b></div><div><span>税额</span><b class="doc-tax">¥0.00</b></div><div class="doc-grand"><span>价税合计</span><b class="doc-total">¥0.00</b></div></div></form>';

    function lineRow(item) {
      const pid = item ? item.productId : '';
      return '<tr><td><select class="select line-product">' + productOptions(pid, true) + '</select></td><td class="num line-stock">—</td>' +
        '<td><input class="input line-qty" type="number" min="0.0001" step="any" value="' + (item ? item.qty : 1) + '"></td>' +
        '<td><input class="input line-price" type="number" min="0" step="0.01" value="' + (item ? item.price : 0) + '"></td>' +
        '<td class="num line-amount">¥0.00</td><td><button type="button" class="icon-btn line-del" title="移除">' + ui.icon('trash') + '</button></td></tr>';
    }

    const m = ui.modal({
      title: (isEdit ? '编辑' : '新建') + '采购订单', size: 'xl', body, closeOnBackdrop: false,
      footer: '<button class="btn" type="button" data-close>取消</button><button class="btn btn-primary" type="submit" form="' + fid + '">' + (isEdit ? '保存修改' : '保存订单') + '</button>',
      onMount(modalEl, close) {
        const form = modalEl.querySelector('#' + fid);
        const tbody = modalEl.querySelector('#' + fid + '_lines');
        const errorBox = form.querySelector('.form-error');
        const submitBtn = modalEl.querySelector('button[type="submit"]');
        let busy = false;
        function update() {
          const whCtl = form.querySelector('select[name="warehouseId"]');
          const wh = whCtl ? whCtl.value : '';
          let subtotal = 0;
          tbody.querySelectorAll('tr').forEach((tr) => {
            const pid = tr.querySelector('.line-product').value;
            const p = list.find((x) => x.id === pid);
            const qty = Number(tr.querySelector('.line-qty').value) || 0;
            const price = Number(tr.querySelector('.line-price').value) || 0;
            const amt = util.round2(qty * price);
            subtotal += amt;
            tr.querySelector('.line-amount').textContent = util.fmtMoney(amt);
            tr.querySelector('.line-stock').textContent = p && wh ? util.fmtNum(Store.stock(p.id, wh), 2) + ' ' + (p.unit || '') : '—';
          });
          subtotal = util.round2(subtotal);
          const taxRate = Number(form.querySelector('input[name="taxRate"]').value) || 0;
          const tax = util.round2(subtotal * taxRate / 100);
          modalEl.querySelector('.doc-subtotal').textContent = util.fmtMoney(subtotal);
          modalEl.querySelector('.doc-tax').textContent = util.fmtMoney(tax);
          modalEl.querySelector('.doc-total').textContent = util.fmtMoney(subtotal + tax);
        }
        tbody.addEventListener('change', (e) => {
          if (e.target.classList.contains('line-product')) {
            const p = list.find((x) => x.id === e.target.value);
            if (p) {
              const row = e.target.closest('tr');
              row.querySelector('.line-price').value = p.purchasePrice != null ? p.purchasePrice : (p.cost || 0);
              if (!row.querySelector('.line-qty').value) row.querySelector('.line-qty').value = 1;
            }
            update();
          } else if (e.target.classList.contains('line-qty') || e.target.classList.contains('line-price')) update();
        });
        tbody.addEventListener('input', (e) => { if (e.target.classList.contains('line-qty') || e.target.classList.contains('line-price')) update(); });
        tbody.addEventListener('click', (e) => {
          const del = e.target.closest('.line-del'); if (!del) return;
          const tr = del.closest('tr');
          if (tbody.querySelectorAll('tr').length > 1) tr.remove();
          else { tr.querySelector('.line-product').value = ''; tr.querySelector('.line-qty').value = 1; tr.querySelector('.line-price').value = 0; }
          update();
        });
        modalEl.querySelector('[data-add-line]').addEventListener('click', () => { tbody.insertAdjacentHTML('beforeend', lineRow(null)); update(); });
        form.addEventListener('input', update);
        form.addEventListener('change', update);
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (busy) return;
          errorBox.hidden = true;
          if (!form.reportValidity()) return;
          const main = ui.readForm(form);
          const items = []; let bad = '';
          tbody.querySelectorAll('tr').forEach((tr) => {
            const pid = tr.querySelector('.line-product').value; if (!pid) return;
            const qty = Number(tr.querySelector('.line-qty').value); const price = Number(tr.querySelector('.line-price').value);
            if (!(qty > 0)) { bad = '商品数量必须大于 0'; return; }
            if (!(price >= 0)) { bad = '商品单价不能为负数'; return; }
            items.push({ productId: pid, qty, price });
          });
          if (bad) { errorBox.textContent = bad; errorBox.hidden = false; return; }
          if (!items.length) { errorBox.textContent = '请至少添加一条采购明细'; errorBox.hidden = false; return; }
          if (!main.supplierId) { errorBox.textContent = '请选择供应商'; errorBox.hidden = false; return; }
          if (!main.warehouseId) { errorBox.textContent = '请选择入库仓库'; errorBox.hidden = false; return; }
          busy = true; const oldText = submitBtn.textContent; submitBtn.disabled = true; submitBtn.textContent = '保存中…';
          try {
            const payload = { supplierId: main.supplierId, warehouseId: main.warehouseId, date: main.date, taxRate: main.taxRate, note: main.note, items };
            const saved = isEdit ? Store.updatePurchaseOrder(existing.id, payload) : Store.createPurchaseOrder(payload);
            close(); ui.toast('采购订单 ' + saved.no + ' 已保存', 'success'); refresh();
          } catch (err) {
            busy = false; submitBtn.disabled = false; submitBtn.textContent = oldText;
            errorBox.textContent = err && err.message ? err.message : '保存失败'; errorBox.hidden = false;
            ui.toast(err && err.message ? err.message : '保存失败', 'error');
          }
        });
        update();
      }
    });
    return m;
  }

  function printHtml(doc) {
    const sup = Store.supplier(doc.supplierId);
    const rows = doc.items.map((it, i) => {
      const p = Store.product(it.productId) || {};
      return '<tr><td>' + (i + 1) + '</td><td>' + util.esc(p.name || '') + '</td><td>' + util.esc(p.spec || '') + '</td><td class="num">' + util.fmtNum(it.qty, 2) + '</td><td>' + util.esc(p.unit || '') + '</td><td class="num">' + util.fmtMoney(it.price) + '</td><td class="num">' + util.fmtMoney(it.amount) + '</td></tr>';
    }).join('');
    return '<div class="print-head"><div><h1>' + util.esc(Store.data.company.name) + '</h1><div class="muted">采购订单</div></div><div class="print-meta">单号：' + util.esc(doc.no) + '<br>日期：' + util.esc(doc.date) + '<br>供应商：' + util.esc(sup ? sup.name : '') + '</div></div>' +
      '<table class="print-table"><thead><tr><th>序号</th><th>商品名称</th><th>规格</th><th class="num">数量</th><th>单位</th><th class="num">单价</th><th class="num">金额</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="print-total">未税金额：' + util.fmtMoney(doc.subtotal) + '　税额：' + util.fmtMoney(doc.tax) + '　价税合计：' + util.fmtMoney(doc.total) + '</div>' +
      '<div class="print-meta" style="margin-top:16px">备注：' + util.esc(doc.note || '无') + '</div>' +
      '<div class="print-sign"><div>供应商确认（签字/盖章）：________________</div><div>制单：' + util.esc(doc.createdBy || Store.currentUserName()) + '</div></div>' +
      '<div class="print-footer">本单据由晓枫 ERP 生成 · ' + util.esc(Store.data.company.name) + ' · ' + util.esc(util.nowStr()) + '</div>';
  }

  function openDetail(id) {
    const doc = Store.data.purchaseOrders.find((o) => o.id === id);
    if (!doc) { ui.toast('采购订单不存在', 'error'); return; }
    const paid = Store.paid('purchase', doc.id);
    const outstanding = util.round2(doc.total - paid);
    const payments = Store.data.payments.filter((p) => p.orderType === 'purchase' && p.orderId === doc.id);
    const rows = doc.items.map((it) => {
      const p = Store.product(it.productId) || {};
      return '<tr><td>' + util.esc(p.name || '') + '</td><td>' + util.fmtNum(it.qty, 2) + ' ' + util.esc(p.unit || '') + '</td><td class="num">' + util.fmtMoney(it.price) + '</td><td class="num">' + util.fmtMoney(it.amount) + '</td></tr>';
    }).join('');
    const body = '<div class="detail-head"><div><div class="detail-no">' + util.esc(doc.no) + '</div><div class="detail-sub">' + util.esc(doc.date) + ' · ' + util.esc(Store.nameOf('supplier', doc.supplierId)) + '</div></div><div>' + ui.badge(doc.status) + '</div></div>' +
      '<div class="detail-grid"><div><span>供应商</span><b>' + util.esc(Store.nameOf('supplier', doc.supplierId)) + '</b></div><div><span>仓库</span><b>' + util.esc(Store.nameOf('warehouse', doc.warehouseId)) + '</b></div><div><span>税率</span><b>' + util.fmtNum(doc.taxRate, 2) + '%</b></div><div><span>制单</span><b>' + util.esc(doc.createdBy || '系统') + '</b></div></div>' +
      '<div class="detail-amounts"><div><span>价税合计</span><b>' + util.fmtMoney(doc.total) + '</b></div><div><span>已付</span><b>' + util.fmtMoney(paid) + '</b></div><div><span>未付</span><b class="' + (outstanding > 0 ? 'text-red' : '') + '">' + util.fmtMoney(outstanding) + '</b></div></div>' +
      '<div class="table-wrap" style="margin-top:14px"><table class="table"><thead><tr><th>商品</th><th>数量</th><th class="num">单价</th><th class="num">金额</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="mini-totals"><div><span>未税金额</span><b>' + util.fmtMoney(doc.subtotal) + '</b></div><div><span>税额</span><b>' + util.fmtMoney(doc.tax) + '</b></div><div><span>价税合计</span><b>' + util.fmtMoney(doc.total) + '</b></div></div>' +
      (doc.note ? '<div class="detail-note"><b>备注</b><p>' + util.esc(doc.note) + '</p></div>' : '') +
      (payments.length ? '<div class="detail-section-title">付款记录</div><div class="timeline">' + payments.map((p) => '<div class="timeline-row"><span class="timeline-dot"></span><div><b>' + util.fmtMoney(p.amount) + '</b> · ' + util.esc(p.method) + '<div class="muted small">' + util.esc(p.date) + ' · ' + util.esc(p.no) + (p.note ? ' · ' + util.esc(p.note) : '') + '</div></div></div>').join('') + '</div>' : '');
    ui.modal({
      title: '采购订单详情', size: 'lg', body,
      footer: '<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-print>' + ui.icon('print') + '打印</button>',
      onMount(modalEl) { const p = modalEl.querySelector('[data-print]'); if (p) p.addEventListener('click', () => ui.printDoc('采购订单 ' + doc.no, printHtml(doc))); }
    });
  }

  function openPayment(order) {
    const outstanding = Store.outstanding('purchase', order);
    if (outstanding <= 0) { ui.toast('该订单已全部付款', 'info'); return; }
    ui.openForm({
      title: '登记付款 · ' + order.no, size: 'md', submitText: '确认付款',
      extraHtml: '<div class="doc-summary"><div><span>供应商</span><b>' + util.esc(Store.nameOf('supplier', order.supplierId)) + '</b></div><div><span>订单金额</span><b>' + util.fmtMoney(order.total) + '</b></div><div><span>未付金额</span><b class="text-red">' + util.fmtMoney(outstanding) + '</b></div></div>',
      fields: [
        { name: 'amount', label: '付款金额', type: 'number', required: true, min: 0.01, step: 0.01, span: 'full' },
        { name: 'date', label: '付款日期', type: 'date', required: true },
        { name: 'method', label: '付款方式', type: 'select', required: true, options: XF.PAY_METHODS },
        { name: 'note', label: '备注', type: 'text', span: 'full', placeholder: '如：银行流水号、承兑汇票号等' }
      ],
      values: { amount: outstanding, date: util.todayStr(), method: '银行转账', note: '' },
      onSubmit(v) { Store.payPurchaseOrder(order.id, { amount: v.amount, date: v.date, method: v.method, note: v.note }); ui.toast('已付款 ' + util.fmtMoney(v.amount), 'success'); refresh(); }
    });
  }

  XF.pages.purchase = {
    render(root) {
      const d = Store.data;
      const today = util.todayStr();
      const monthStart = util.startOfMonth(today), monthEnd = util.endOfMonth(today);
      const purchaseNow = Store.purchaseOrdersInRange(monthStart, monthEnd).reduce((s, o) => s + o.subtotal, 0);
      const payments = Store.paymentsInRange(monthStart, monthEnd, 'purchase').reduce((s, p) => s + p.amount, 0);
      const pendingReceive = d.purchaseOrders.filter((o) => o.status === '待入库').length;
      const ap = Store.totalAP();
      const stats = ui.stats([
        { label: '本月采购额', value: util.fmtMoney(purchaseNow, 0), foot: '<span class="muted">不含税 · 已入库订单</span>', icon: 'purchase', tone: 'blue' },
        { label: '本月付款', value: util.fmtMoney(payments, 0), foot: '<span class="muted">供应商付款合计</span>', icon: 'wallet', tone: 'green' },
        { label: '待入库订单', value: pendingReceive + ' <small>张</small>', foot: '<span class="muted">到货后请及时办理入库</span>', icon: 'truck', tone: 'amber' },
        { label: '应付账款', value: util.fmtMoney(ap, 0), foot: '<span class="' + (Store.apRows().filter((r) => r.overdueDays > 0).length ? 'text-red' : 'muted') + '">' + Store.apRows().length + ' 笔待付</span>', icon: 'finance', tone: 'purple' }
      ]);

      const rows = d.purchaseOrders.map((o) => {
        const sup = Store.supplier(o.supplierId);
        return Object.assign({}, o, { customerName: sup ? sup.name : '—', searchAttrs: searchAttrs([o.no, o.date, sup ? sup.name : '', itemsSummary(o.items), o.status, o.note], o.status) });
      });
      const columns = [
        { label: '单号 / 日期', render: (o) => '<div class="cell-main">' + util.esc(o.no) + '</div><div class="cell-sub">' + util.esc(o.date) + '</div>' },
        { label: '供应商', render: (o) => '<div class="cell-main">' + util.esc(o.customerName) + '</div><div class="cell-sub">' + util.esc(Store.nameOf('warehouse', o.warehouseId)) + '</div>' },
        { label: '商品', render: (o) => '<div class="cell-sub">' + util.esc(itemsSummary(o.items)) + '</div>' },
        { label: '价税合计', align: 'num', render: (o) => '<b>' + util.fmtMoney(o.total) + '</b><div class="cell-sub">未税 ' + util.fmtMoney(o.subtotal) + '</div>' },
        { label: '付款', align: 'num', render: (o) => { const paid = Store.paid('purchase', o.id); const out = util.round2(o.total - paid); return '<div>' + util.fmtMoney(paid) + '</div><div class="cell-sub ' + (out > 0 ? 'text-red' : '') + '">未付 ' + util.fmtMoney(out) + '</div>'; } },
        { label: '状态', render: (o) => ui.badge(o.status) },
        { label: '操作', align: 'actions', render: (o) => {
          const acts = [];
          if (o.status === '草稿') acts.push(btn('编辑', 'edit-purchase', { id: o.id }, { icon: 'edit', iconOnly: true }));
          if (o.status === '草稿') acts.push(btn('确认订单', 'confirm-purchase', { id: o.id }));
          if (o.status === '待入库') acts.push(btn('入库', 'receive-purchase', { id: o.id }, { icon: 'inventory' }));
          if (o.status === '待入库' || o.status === '草稿') acts.push(btn('取消', 'cancel-purchase', { id: o.id }));
          if (o.status === '已入库') acts.push(btn('付款', 'pay-purchase', { id: o.id }, { icon: 'wallet' }));
          acts.push(btn('查看', 'view-purchase', { id: o.id }, { icon: 'eye', iconOnly: true }));
          if (o.status === '草稿') acts.push(btn('删除', 'delete-purchase', { id: o.id }, { icon: 'trash', iconOnly: true, danger: true }));
          return '<div class="row-actions">' + acts.join('') + '</div>';
        } }
      ];

      const content = ui.card({ body: ui.toolbar(ui.filterInput('purchase-table', '搜索单号、供应商、商品…') + ui.filterSelect('purchase-table', ['草稿', '待入库', '已入库', '已完成', '已取消'], '全部状态') + '<span class="spacer"></span><button class="btn" data-act="export-purchases">' + ui.icon('download') + '导出</button>') + ui.table({ id: 'purchase-table', columns, rows, rowAttrs: (o) => o.searchAttrs, empty: '还没有采购订单' }) });

      root.innerHTML = '<div class="page">' + ui.pageHead('采购管理', '管理供应商、采购订单、到货入库与付款，保障物料供应和采购成本可控。', '<button class="btn btn-primary" data-act="new-purchase">' + ui.icon('plus') + '新建采购订单</button>') + stats + content + '</div>';

      const find = (id) => d.purchaseOrders.find((o) => o.id === id);
      ui.bindActs(root, {
        'new-purchase': () => openPurchaseModal(null),
        'edit-purchase': (ds) => { const o = find(ds.id); if (o) openPurchaseModal(o); },
        'view-purchase': (ds) => openDetail(ds.id),
        'confirm-purchase': (ds) => ui.run(async () => { const o = find(ds.id); if (!o) return; Store.confirmPurchaseOrder(o.id); ui.toast('采购订单已确认，进入待入库', 'success'); refresh(); }),
        'receive-purchase': (ds) => ui.run(async () => {
          const o = find(ds.id); if (!o) return;
          const ok = await ui.confirm({ title: '确认入库', message: '采购订单 <b>' + util.esc(o.no) + '</b> 的商品将入库到「' + util.esc(Store.nameOf('warehouse', o.warehouseId)) + '」，并生成应付款，确定已到货吗？', confirmText: '确认入库' });
          if (!ok) return;
          Store.receivePurchaseOrder(o.id); ui.toast('采购入库成功', 'success'); refresh();
        }),
        'pay-purchase': (ds) => { const o = find(ds.id); if (o) openPayment(o); },
        'cancel-purchase': (ds) => ui.run(async () => { const o = find(ds.id); if (!o) return; const ok = await ui.confirm({ title: '取消采购订单', message: '确定取消采购订单 ' + util.esc(o.no) + ' 吗？', confirmText: '取消订单', danger: true }); if (!ok) return; Store.cancelPurchaseOrder(o.id); ui.toast('采购订单已取消', 'success'); refresh(); }),
        'delete-purchase': (ds) => ui.run(async () => { const o = find(ds.id); if (!o) return; const ok = await ui.confirm({ title: '删除采购订单', message: '确定删除草稿订单 ' + util.esc(o.no) + ' 吗？此操作不可恢复。', confirmText: '删除', danger: true }); if (!ok) return; Store.deletePurchaseOrder(o.id); ui.toast('采购订单已删除', 'success'); refresh(); }),
        'export-purchases': () => { ui.exportCSV('采购订单', ['单号', '日期', '供应商', '状态', '未税金额', '税额', '价税合计', '已付', '未付', '仓库', '备注'], d.purchaseOrders.map((o) => [o.no, o.date, Store.nameOf('supplier', o.supplierId), o.status, o.subtotal, o.tax, o.total, Store.paid('purchase', o.id), util.round2(o.total - Store.paid('purchase', o.id)), Store.nameOf('warehouse', o.warehouseId), o.note])); }
      });
      ui.activateFilters(root);
    }
  };
})();
