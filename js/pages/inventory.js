/* 晓枫 ERP · 库存管理 */
(function () {
  'use strict';
  const XF = window.XF, Store = XF.Store, ui = XF.ui, util = XF.util;
  XF.pages = XF.pages || {};
  const state = { tab: 'overview' };
  const MOVEMENT_TYPES = ['采购入库', '销售出库', '生产领料', '生产入库', '调拨出库', '调拨入库', '盘盈', '盘亏'];

  function refresh() { if (XF.app && XF.app.refresh) XF.app.refresh(); }
  function productList() { return Store.data.products.filter((p) => p.status === '启用'); }
  function warehouseOptions(blank) { return (blank ? [{ value: '', label: '请选择仓库' }] : []).concat(Store.data.warehouses.map((w) => ({ value: w.id, label: w.name }))); }
  function productOptions(selected) {
    return '<option value="">选择商品</option>' + Store.data.products.filter((p) => p.status === '启用' || p.id === selected).map((p) => '<option value="' + util.esc(p.id) + '"' + (p.id === selected ? ' selected' : '') + '>' + util.esc(p.name) + (p.spec ? ' · ' + util.esc(p.spec) : '') + '</option>').join('');
  }
  function searchAttrs(parts, status) { return 'data-search="' + util.esc((parts || []).join(' ').toLowerCase()) + '" data-status="' + util.esc(status || '') + '"'; }
  function warehouseTag(productId) {
    return Store.data.warehouses.map((w) => { const q = Store.stock(productId, w.id); return q > 0 ? '<span class="tag">' + util.esc(w.name) + ' ' + util.fmtNum(q, 2) + '</span>' : ''; }).filter(Boolean).join(' ') || '<span class="muted">—</span>';
  }

  /* ---------- 调拨单 ---------- */
  function openTransferModal() {
    const fid = 'transfer_' + Math.random().toString(36).slice(2, 7);
    const defaultWh = (Store.data.warehouses.find((w) => w.status === '启用') || {}).id || '';
    const fields = [
      { name: 'date', label: '调拨日期', type: 'date', required: true },
      { name: 'fromWarehouseId', label: '调出仓库', type: 'select', required: true, options: warehouseOptions(true) },
      { name: 'toWarehouseId', label: '调入仓库', type: 'select', required: true, options: warehouseOptions(true) },
      { name: 'note', label: '备注', type: 'textarea', rows: 2, span: 'full', placeholder: '调拨原因、运输方式等' }
    ];
    const values = { date: util.todayStr(), fromWarehouseId: defaultWh, toWarehouseId: '', note: '' };
    function lineRow() {
      return '<tr><td><select class="select line-product">' + productOptions('') + '</select></td><td class="num line-stock">—</td><td><input class="input line-qty" type="number" min="0.0001" step="any" value="1"></td><td><button type="button" class="icon-btn line-del" title="移除">' + ui.icon('trash') + '</button></td></tr>';
    }
    const body = '<form id="' + fid + '" class="form" autocomplete="off"><div class="form-error" hidden></div><div class="form-grid">' + fields.map((f) => ui.fieldHtml(f, values[f.name], fid)).join('') + '</div>' +
      '<div class="line-block"><div class="line-head"><div><div class="line-title">调拨明细</div><div class="line-sub">调出仓库库存不足时无法提交</div></div><button type="button" class="btn btn-sm" data-add-line>' + ui.icon('plus') + '添加商品</button></div>' +
      '<div class="table-wrap"><table class="table line-table"><thead><tr><th style="min-width:240px">商品</th><th class="num">调出仓可用库存</th><th style="width:120px">调拨数量</th><th style="width:44px"></th></tr></thead><tbody id="' + fid + '_lines">' + lineRow() + '</tbody></table></div></div></form>';
    ui.modal({
      title: '新建库存调拨', size: 'lg', body, closeOnBackdrop: false,
      footer: '<button class="btn" type="button" data-close>取消</button><button class="btn btn-primary" type="submit" form="' + fid + '">保存调拨单</button>',
      onMount(modalEl, close) {
        const form = modalEl.querySelector('#' + fid);
        const tbody = modalEl.querySelector('#' + fid + '_lines');
        const errorBox = form.querySelector('.form-error');
        const submitBtn = modalEl.querySelector('button[type="submit"]');
        let busy = false;
        function updateStock() {
          const from = form.querySelector('select[name="fromWarehouseId"]').value;
          tbody.querySelectorAll('tr').forEach((tr) => {
            const pid = tr.querySelector('.line-product').value;
            const p = Store.product(pid);
            tr.querySelector('.line-stock').textContent = pid && from ? util.fmtNum(Store.stock(pid, from), 2) + ' ' + (p ? (p.unit || '') : '') : '—';
          });
        }
        form.addEventListener('change', (e) => {
          if (e.target.classList.contains('line-product')) {
            const p = Store.product(e.target.value);
            if (p && !e.target.closest('tr').querySelector('.line-qty').value) e.target.closest('tr').querySelector('.line-qty').value = 1;
          }
          updateStock();
        });
        tbody.addEventListener('click', (e) => {
          const del = e.target.closest('.line-del'); if (!del) return;
          const tr = del.closest('tr');
          if (tbody.querySelectorAll('tr').length > 1) tr.remove();
          else { tr.querySelector('.line-product').value = ''; tr.querySelector('.line-qty').value = 1; }
          updateStock();
        });
        modalEl.querySelector('[data-add-line]').addEventListener('click', () => { tbody.insertAdjacentHTML('beforeend', lineRow()); updateStock(); });
        form.addEventListener('submit', async (e) => {
          e.preventDefault(); if (busy) return; errorBox.hidden = true; if (!form.reportValidity()) return;
          const main = ui.readForm(form);
          const items = []; let bad = '';
          tbody.querySelectorAll('tr').forEach((tr) => {
            const pid = tr.querySelector('.line-product').value; if (!pid) return;
            const qty = Number(tr.querySelector('.line-qty').value);
            if (!(qty > 0)) { bad = '调拨数量必须大于 0'; return; }
            items.push({ productId: pid, qty });
          });
          if (bad) { errorBox.textContent = bad; errorBox.hidden = false; return; }
          if (!items.length) { errorBox.textContent = '请至少添加一条调拨明细'; errorBox.hidden = false; return; }
          if (main.fromWarehouseId === main.toWarehouseId) { errorBox.textContent = '调出仓库和调入仓库不能相同'; errorBox.hidden = false; return; }
          busy = true; const oldText = submitBtn.textContent; submitBtn.disabled = true; submitBtn.textContent = '保存中…';
          try {
            const saved = Store.createTransfer({ date: main.date, fromWarehouseId: main.fromWarehouseId, toWarehouseId: main.toWarehouseId, note: main.note, items });
            close(); ui.toast('调拨单 ' + saved.no + ' 已保存', 'success'); refresh();
          } catch (err) {
            busy = false; submitBtn.disabled = false; submitBtn.textContent = oldText; errorBox.textContent = err && err.message ? err.message : '保存失败'; errorBox.hidden = false; ui.toast(err && err.message ? err.message : '保存失败', 'error');
          }
        });
        updateStock();
      }
    });
  }

  /* ---------- 盘点单 ---------- */
  function openCountModal() {
    const fid = 'count_' + Math.random().toString(36).slice(2, 7);
    const defaultWh = (Store.data.warehouses.find((w) => w.status === '启用') || {}).id || '';
    const fields = [
      { name: 'date', label: '盘点日期', type: 'date', required: true },
      { name: 'warehouseId', label: '盘点仓库', type: 'select', required: true, options: warehouseOptions(true) },
      { name: 'note', label: '备注', type: 'textarea', rows: 2, span: 'full', placeholder: '如：月末全盘 / 抽盘原因' }
    ];
    const values = { date: util.todayStr(), warehouseId: defaultWh, note: '' };
    const body = '<form id="' + fid + '" class="form" autocomplete="off"><div class="form-error" hidden></div><div class="form-grid">' + fields.map((f) => ui.fieldHtml(f, values[f.name], fid)).join('') + '</div>' +
      '<div class="line-block"><div class="line-head"><div><div class="line-title">盘点明细</div><div class="line-sub">实盘数量默认为账面数量，只需修改存在差异的商品；差异将自动生成盘盈 / 盘亏调整</div></div></div>' +
      '<div class="table-wrap"><table class="table line-table"><thead><tr><th>商品</th><th>单位</th><th class="num">账面数量</th><th style="width:130px">实盘数量</th><th class="num">差异</th></tr></thead><tbody id="' + fid + '_rows"></tbody></table></div></div>' +
      '<div class="count-summary"><span>盘盈 <b class="count-gain">0</b> 项</span><span>盘亏 <b class="count-loss">0</b> 项</span><span>差异金额 <b class="count-amount">¥0.00</b></span></div></form>';
    ui.modal({
      title: '库存盘点', size: 'xl', body, closeOnBackdrop: false,
      footer: '<button class="btn" type="button" data-close>取消</button><button class="btn btn-primary" type="submit" form="' + fid + '">提交盘点</button>',
      onMount(modalEl, close) {
        const form = modalEl.querySelector('#' + fid);
        const tbody = modalEl.querySelector('#' + fid + '_rows');
        const errorBox = form.querySelector('.form-error');
        const submitBtn = modalEl.querySelector('button[type="submit"]');
        let busy = false;
        function renderRows() {
          const wh = form.querySelector('select[name="warehouseId"]').value;
          tbody.innerHTML = productList().map((p) => {
            const sys = wh ? Store.stock(p.id, wh) : 0;
            return '<tr data-product="' + util.esc(p.id) + '" data-cost="' + (Number(p.cost) || 0) + '"><td><div class="cell-main">' + util.esc(p.name) + '</div><div class="cell-sub">' + util.esc(p.spec || '') + '</div></td><td>' + util.esc(p.unit || '') + '</td><td class="num line-sys">' + util.fmtNum(sys, 2) + '</td><td><input class="input count-actual" type="number" min="0" step="any" value="' + sys + '"></td><td class="num line-diff">0</td></tr>';
          }).join('');
          update();
        }
        function update() {
          let gain = 0, loss = 0, amount = 0;
          tbody.querySelectorAll('tr').forEach((tr) => {
            const sys = Number(tr.querySelector('.line-sys').textContent.replace(/,/g, '')) || 0;
            const actual = Number(tr.querySelector('.count-actual').value) || 0;
            const diff = util.round4(actual - sys);
            const diffCell = tr.querySelector('.line-diff');
            diffCell.textContent = (diff > 0 ? '+' : '') + util.fmtNum(diff, 2);
            diffCell.className = 'num line-diff ' + (diff > 0 ? 'text-green' : diff < 0 ? 'text-red' : 'muted');
            if (diff > 0) gain++; else if (diff < 0) loss++;
            amount += diff * (Number(tr.dataset.cost) || 0);
          });
          modalEl.querySelector('.count-gain').textContent = gain;
          modalEl.querySelector('.count-loss').textContent = loss;
          modalEl.querySelector('.count-amount').textContent = util.fmtMoney(amount);
        }
        tbody.addEventListener('input', (e) => { if (e.target.classList.contains('count-actual')) update(); });
        form.querySelector('select[name="warehouseId"]').addEventListener('change', renderRows);
        form.addEventListener('submit', async (e) => {
          e.preventDefault(); if (busy) return; errorBox.hidden = true; if (!form.reportValidity()) return;
          const main = ui.readForm(form);
          const items = Array.from(tbody.querySelectorAll('tr')).map((tr) => ({ productId: tr.dataset.product, actualQty: Number(tr.querySelector('.count-actual').value) }));
          busy = true; const oldText = submitBtn.textContent; submitBtn.disabled = true; submitBtn.textContent = '保存中…';
          try {
            const saved = Store.createStockCount({ date: main.date, warehouseId: main.warehouseId, note: main.note, items });
            close(); ui.toast('盘点单 ' + saved.no + ' 已保存，库存已按实盘数量调整', 'success'); refresh();
          } catch (err) {
            busy = false; submitBtn.disabled = false; submitBtn.textContent = oldText; errorBox.textContent = err && err.message ? err.message : '保存失败'; errorBox.hidden = false; ui.toast(err && err.message ? err.message : '保存失败', 'error');
          }
        });
        renderRows();
      }
    });
  }

  function openCountDetail(id) {
    const c = Store.data.stockCounts.find((x) => x.id === id);
    if (!c) { ui.toast('盘点单不存在', 'error'); return; }
    const rows = c.items.map((it) => {
      const p = Store.product(it.productId) || {};
      return '<tr><td>' + util.esc(p.name || '') + '</td><td>' + util.esc(p.spec || '') + '</td><td>' + util.esc(p.unit || '') + '</td><td class="num">' + util.fmtNum(it.systemQty, 2) + '</td><td class="num">' + util.fmtNum(it.actualQty, 2) + '</td><td class="num ' + (it.diff > 0 ? 'text-green' : it.diff < 0 ? 'text-red' : '') + '">' + (it.diff > 0 ? '+' : '') + util.fmtNum(it.diff, 2) + '</td><td class="num">' + util.fmtMoney(it.amount || 0) + '</td></tr>';
    }).join('');
    ui.modal({
      title: '盘点单详情 · ' + c.no, size: 'lg',
      body: '<div class="detail-grid"><div><span>盘点仓库</span><b>' + util.esc(Store.nameOf('warehouse', c.warehouseId)) + '</b></div><div><span>盘点日期</span><b>' + util.esc(c.date) + '</b></div><div><span>盘点项数</span><b>' + c.items.length + '</b></div><div><span>差异项数</span><b>' + c.items.filter((i) => i.diff !== 0).length + '</b></div></div>' +
        '<div class="table-wrap" style="margin-top:14px"><table class="table"><thead><tr><th>商品</th><th>规格</th><th>单位</th><th class="num">账面</th><th class="num">实盘</th><th class="num">差异</th><th class="num">差异金额</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
        (c.note ? '<div class="detail-note"><b>备注</b><p>' + util.esc(c.note) + '</p></div>' : ''),
      footer: '<button class="btn" data-close>关闭</button>'
    });
  }

  /* ---------- 页面 ---------- */
  const TABS = [
    { id: 'overview', label: '库存总览' }, { id: 'movements', label: '出入库流水' }, { id: 'transfers', label: '库存调拨' }, { id: 'counts', label: '库存盘点' }, { id: 'alerts', label: '库存预警' }
  ];

  XF.pages.inventory = {
    render(root) {
      const d = Store.data;
      const today = util.todayStr();
      const activeProducts = d.products.filter((p) => p.status !== '停用');
      const totalQty = activeProducts.reduce((s, p) => s + Store.totalStock(p.id), 0);
      const low = Store.lowStock();
      const stats = ui.stats([
        { label: '在库商品', value: activeProducts.length + ' <small>种</small>', foot: '<span class="muted">' + d.warehouses.length + ' 个仓库 · ' + d.stockMovements.length + ' 条流水</span>', icon: 'package', tone: 'brand' },
        { label: '库存总数量', value: util.fmtNum(totalQty, 0), foot: '<span class="muted">跨仓库合计</span>', icon: 'layers', tone: 'blue' },
        { label: '库存总值', value: util.fmtMoney(Store.inventoryValue(), 0), foot: '<span class="muted">按当前移动平均成本计价</span>', icon: 'finance', tone: 'green' },
        { label: '安全库存预警', value: low.length + ' <small>项</small>', foot: '<span class="' + (low.length ? 'text-red' : 'muted') + '">' + (low.length ? '建议尽快补货' : '库存水平正常') + '</span>', icon: 'alert', tone: 'red' }
      ]);

      const headerActions = state.tab === 'overview'
        ? '<button class="btn" data-act="new-transfer">' + ui.icon('swap') + '新建调拨</button><button class="btn btn-primary" data-act="new-count">' + ui.icon('clipboard') + '库存盘点</button>'
        : state.tab === 'transfers' ? '<button class="btn btn-primary" data-act="new-transfer">' + ui.icon('swap') + '新建调拨</button>'
          : state.tab === 'counts' ? '<button class="btn btn-primary" data-act="new-count">' + ui.icon('clipboard') + '库存盘点</button>'
            : state.tab === 'alerts' ? '<button class="btn btn-primary" data-goto="purchase">' + ui.icon('purchase') + '去采购补货</button>'
              : '';

      const tabsHtml = ui.tabs([
        { id: 'overview', label: '库存总览', count: activeProducts.length },
        { id: 'movements', label: '出入库流水', count: d.stockMovements.length },
        { id: 'transfers', label: '库存调拨', count: d.transfers.length },
        { id: 'counts', label: '库存盘点', count: d.stockCounts.length },
        { id: 'alerts', label: '库存预警', count: low.length }
      ], state.tab);

      let content = '';
      if (state.tab === 'overview') {
        const rows = activeProducts.map((p) => {
          const stock = Store.totalStock(p.id);
          const safety = Number(p.safetyStock) || 0;
          const status = safety > 0 && stock < safety ? '预警' : '正常';
          return { p, stock, safety, status, attrs: searchAttrs([p.code, p.name, p.spec, p.type, p.category, p.unit, status, Store.data.warehouses.map((w) => w.name).join(' ')], status) };
        });
        const columns = [
          { label: '商品', render: (r) => '<div class="cell-main">' + util.esc(r.p.name) + '</div><div class="cell-sub">' + util.esc(r.p.code) + (r.p.spec ? ' · ' + util.esc(r.p.spec) : '') + '</div>' },
          { label: '类型', render: (r) => ui.tag(r.p.type, r.p.type === '原材料' ? 'amber' : r.p.type === '成品' ? 'brand' : 'blue') },
          { label: '库存分布', render: (r) => '<div class="tag-cell">' + warehouseTag(r.p.id) + '</div>' },
          { label: '总库存', align: 'num', render: (r) => '<b>' + util.fmtNum(r.stock, 2) + '</b> <span class="muted small">' + util.esc(r.p.unit || '') + '</span>' },
          { label: '安全库存', align: 'num', render: (r) => util.fmtNum(r.safety, 2) },
          { label: '单位成本', align: 'num', render: (r) => util.fmtMoney(r.p.cost) },
          { label: '库存金额', align: 'num', render: (r) => util.fmtMoney(r.stock * (Number(r.p.cost) || 0)) },
          { label: '状态', render: (r) => ui.badge(r.status) }
        ];
        content = ui.card({ body: ui.toolbar(ui.filterInput('inv-overview-table', '搜索商品、编码、类型…') + ui.filterSelect('inv-overview-table', ['正常', '预警'], '全部状态') + '<span class="spacer"></span><button class="btn" data-act="export-overview">' + ui.icon('download') + '导出</button>') + ui.table({ id: 'inv-overview-table', columns, rows, rowAttrs: (r) => r.attrs, empty: '暂无商品，请先在基础资料中维护商品' }) });
      } else if (state.tab === 'movements') {
        const rows = d.stockMovements.map((m, idx) => ({ m, idx })).sort((a, b) => b.m.date.localeCompare(a.m.date) || b.idx - a.idx).map((x) => x.m);
        const columns = [
          { label: '日期', render: (m) => util.esc(m.date) },
          { label: '类型', render: (m) => ui.tag(m.type, m.qty > 0 ? 'green' : 'red') },
          { label: '商品', render: (m) => '<div class="cell-main">' + util.esc(Store.nameOf('product', m.productId)) + '</div><div class="cell-sub">' + util.esc(Store.nameOf('warehouse', m.warehouseId)) + '</div>' },
          { label: '数量', align: 'num', render: (m) => '<span class="' + (m.qty > 0 ? 'text-green' : 'text-red') + '">' + (m.qty > 0 ? '+' : '') + util.fmtNum(m.qty, 2) + '</span> <span class="muted small">' + util.esc((Store.product(m.productId) || {}).unit || '') + '</span>' },
          { label: '单位成本', align: 'num', render: (m) => util.fmtMoney(m.unitCost) },
          { label: '金额', align: 'num', render: (m) => util.fmtMoney(Math.abs(m.qty * (Number(m.unitCost) || 0))) },
          { label: '关联单据', render: (m) => util.esc(m.refNo || '—') },
          { label: '备注', render: (m) => '<div class="clamp" title="' + util.esc(m.note) + '">' + util.esc(m.note || '—') + '</div>' }
        ];
        const rowsWithAttrs = rows.map((m) => Object.assign({}, m, { attrs: searchAttrs([m.type, m.date, Store.nameOf('product', m.productId), Store.nameOf('warehouse', m.warehouseId), m.refNo, m.note], m.type) }));
        content = ui.card({ body: ui.toolbar(ui.filterInput('inv-movements-table', '搜索商品、仓库、单号…') + ui.filterSelect('inv-movements-table', MOVEMENT_TYPES, '全部类型') + '<span class="spacer"></span><button class="btn" data-act="export-movements">' + ui.icon('download') + '导出</button>') + ui.table({ id: 'inv-movements-table', columns, rows: rowsWithAttrs, rowAttrs: (m) => m.attrs, empty: '暂无库存流水' }) });
      } else if (state.tab === 'transfers') {
        const rows = d.transfers.map((t) => ({ t, attrs: searchAttrs([t.no, t.date, Store.nameOf('warehouse', t.fromWarehouseId), Store.nameOf('warehouse', t.toWarehouseId), t.items.map((i) => Store.nameOf('product', i.productId) + ' ×' + i.qty).join(' '), t.note], '') }));
        const columns = [
          { label: '单号 / 日期', render: (x) => '<div class="cell-main">' + util.esc(x.t.no) + '</div><div class="cell-sub">' + util.esc(x.t.date) + '</div>' },
          { label: '调拨方向', render: (x) => '<div class="transfer-route"><span>' + util.esc(Store.nameOf('warehouse', x.t.fromWarehouseId)) + '</span>' + ui.icon('chevronRight') + '<span>' + util.esc(Store.nameOf('warehouse', x.t.toWarehouseId)) + '</span></div>' },
          { label: '商品明细', render: (x) => '<div class="cell-sub">' + util.esc(x.t.items.map((i) => Store.nameOf('product', i.productId) + ' ×' + i.qty).join('、')) + '</div>' },
          { label: '备注', render: (x) => util.esc(x.t.note || '—') },
          { label: '制单', render: (x) => util.esc(x.t.createdBy || '系统') }
        ];
        content = ui.card({ body: ui.toolbar(ui.filterInput('inv-transfers-table', '搜索调拨单、仓库、商品…') + '<span class="spacer"></span><button class="btn" data-act="export-transfers">' + ui.icon('download') + '导出</button>') + ui.table({ id: 'inv-transfers-table', columns, rows, rowAttrs: (x) => x.attrs, empty: '还没有调拨单' }) });
      } else if (state.tab === 'counts') {
        const rows = d.stockCounts.map((c) => ({ c, diffCount: c.items.filter((i) => i.diff !== 0).length, attrs: searchAttrs([c.no, c.date, Store.nameOf('warehouse', c.warehouseId), c.note], '') }));
        const columns = [
          { label: '盘点单号 / 日期', render: (x) => '<div class="cell-main">' + util.esc(x.c.no) + '</div><div class="cell-sub">' + util.esc(x.c.date) + '</div>' },
          { label: '仓库', render: (x) => util.esc(Store.nameOf('warehouse', x.c.warehouseId)) },
          { label: '盘点项数', align: 'num', render: (x) => x.c.items.length },
          { label: '差异项数', align: 'num', render: (x) => '<span class="' + (x.diffCount ? 'text-red' : 'muted') + '">' + x.diffCount + '</span>' },
          { label: '备注', render: (x) => '<div class="clamp" title="' + util.esc(x.c.note) + '">' + util.esc(x.c.note || '—') + '</div>' },
          { label: '操作', align: 'actions', render: (x) => '<div class="row-actions">' + ui.actionBtn('查看', 'view-count', { id: x.c.id }, { icon: 'eye', iconOnly: true }) + '</div>' }
        ];
        content = ui.card({ body: ui.toolbar(ui.filterInput('inv-counts-table', '搜索盘点单、仓库…') + '<span class="spacer"></span><button class="btn" data-act="export-counts">' + ui.icon('download') + '导出</button>') + ui.table({ id: 'inv-counts-table', columns, rows, rowAttrs: (x) => x.attrs, empty: '还没有盘点单' }) });
      } else {
        const rows = low.map((r) => ({ r, attrs: searchAttrs([r.product.code, r.product.name, r.product.spec], '预警') }));
        const columns = [
          { label: '商品', render: (x) => '<div class="cell-main">' + util.esc(x.r.product.name) + '</div><div class="cell-sub">' + util.esc(x.r.product.code || '') + (x.r.product.spec ? ' · ' + util.esc(x.r.product.spec) : '') + '</div>' },
          { label: '当前库存', align: 'num', render: (x) => '<b class="text-red">' + util.fmtNum(x.r.stock, 2) + '</b> <span class="muted small">' + util.esc(x.r.product.unit || '') + '</span>' },
          { label: '安全库存', align: 'num', render: (x) => util.fmtNum(x.r.safety, 2) },
          { label: '缺口', align: 'num', render: (x) => '<b>' + util.fmtNum(x.r.shortage, 2) + '</b>' },
          { label: '单位成本', align: 'num', render: (x) => util.fmtMoney(x.r.product.cost) },
          { label: '影响金额', align: 'num', render: (x) => util.fmtMoney(x.r.shortage * (Number(x.r.product.cost) || 0)) },
          { label: '类型', render: (x) => ui.tag(x.r.product.type, x.r.product.type === '原材料' ? 'amber' : x.r.product.type === '成品' ? 'brand' : 'blue') }
        ];
        content = low.length ? ui.card({ title: '低于安全库存的商品', subtitle: '建议结合生产计划与销售订单尽快安排补货', body: ui.toolbar(ui.filterInput('inv-alerts-table', '搜索预警商品…') + '<span class="spacer"></span><button class="btn" data-act="export-alerts">' + ui.icon('download') + '导出</button>') + ui.table({ id: 'inv-alerts-table', columns, rows, rowAttrs: (x) => x.attrs }) }) : ui.card({ body: ui.empty('当前所有商品库存都高于安全库存，状态良好', 'check') });
      }

      root.innerHTML = '<div class="page">' + ui.pageHead('库存管理', '多仓库库存、出入库流水、调拨、盘点与安全库存预警，账实同步、实时可见。', headerActions) + stats + tabsHtml + content + '</div>';

      const findCount = (id) => d.stockCounts.find((c) => c.id === id);
      ui.bindActs(root, {
        tab: (ds) => { state.tab = ds.tab; refresh(); },
        'new-transfer': openTransferModal,
        'new-count': openCountModal,
        'view-count': (ds) => openCountDetail(ds.id),
        'export-overview': () => {
          const rows = activeProducts.map((p) => {
            const stock = Store.totalStock(p.id); const safety = Number(p.safetyStock) || 0;
            const wh = Store.data.warehouses.map((w) => { const q = Store.stock(p.id, w.id); return q > 0 ? w.name + ':' + q : ''; }).filter(Boolean).join(' ');
            return [p.code, p.name, p.spec, p.type, p.unit, stock, safety, p.cost, util.round2(stock * (Number(p.cost) || 0)), safety > 0 && stock < safety ? '预警' : '正常', wh];
          });
          ui.exportCSV('库存总览', ['商品编码', '商品名称', '规格', '类型', '单位', '总库存', '安全库存', '单位成本', '库存金额', '状态', '仓库分布'], rows);
        },
        'export-movements': () => ui.exportCSV('出入库流水', ['日期', '类型', '商品', '仓库', '数量', '单位成本', '金额', '关联单号', '备注'], d.stockMovements.map((m) => [m.date, m.type, Store.nameOf('product', m.productId), Store.nameOf('warehouse', m.warehouseId), m.qty, m.unitCost, util.round2(m.qty * (Number(m.unitCost) || 0)), m.refNo, m.note])),
        'export-transfers': () => ui.exportCSV('库存调拨', ['单号', '日期', '调出仓库', '调入仓库', '商品明细', '备注'], d.transfers.map((t) => [t.no, t.date, Store.nameOf('warehouse', t.fromWarehouseId), Store.nameOf('warehouse', t.toWarehouseId), t.items.map((i) => Store.nameOf('product', i.productId) + '×' + i.qty).join('；'), t.note])),
        'export-counts': () => ui.exportCSV('库存盘点', ['单号', '日期', '仓库', '盘点项数', '差异项数', '备注'], d.stockCounts.map((c) => [c.no, c.date, Store.nameOf('warehouse', c.warehouseId), c.items.length, c.items.filter((i) => i.diff !== 0).length, c.note])),
        'export-alerts': () => ui.exportCSV('库存预警', ['商品', '当前库存', '安全库存', '缺口', '单位', '单位成本', '影响金额'], low.map((r) => [r.product.name, r.stock, r.safety, r.shortage, r.product.unit, r.product.cost, util.round2(r.shortage * (Number(r.product.cost) || 0))]))
      });
      ui.activateFilters(root);
    }
  };
})();
