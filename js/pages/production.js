/* 晓枫 ERP · 生产管理 */
(function () {
  'use strict';
  const XF = window.XF, Store = XF.Store, ui = XF.ui, util = XF.util;
  XF.pages = XF.pages || {};
  const state = { tab: 'orders' };

  function refresh() { if (XF.app && XF.app.refresh) XF.app.refresh(); }
  function activeProducts() { return Store.data.products.filter((p) => p.status === '启用'); }
  function warehouseOptions(blank) { return (blank ? [{ value: '', label: '请选择仓库' }] : []).concat(Store.data.warehouses.map((w) => ({ value: w.id, label: w.name }))); }
  function defaultWarehouse(hint) {
    const list = Store.data.warehouses.filter((w) => w.status === '启用');
    return (list.find((w) => w.name.indexOf(hint) >= 0) || list[0] || {}).id || '';
  }
  function searchAttrs(parts, status) { return 'data-search="' + util.esc((parts || []).join(' ').toLowerCase()) + '" data-status="' + util.esc(status || '') + '"'; }
  function btn(label, act, ds, opts) { return ui.actionBtn(label, act, ds, opts); }
  function productOptions(selected, onlyBom) {
    const list = Store.data.products.filter((p) => (p.status === '启用' || p.id === selected) && (!onlyBom || Store.data.boms.some((b) => b.productId === p.id)));
    return (onlyBom ? '' : '<option value="">选择商品</option>') + list.map((p) => '<option value="' + util.esc(p.id) + '"' + (p.id === selected ? ' selected' : '') + '>' + util.esc(p.name) + (p.spec ? ' · ' + util.esc(p.spec) : '') + '</option>').join('');
  }
  function orderSummary(order) {
    const bom = Store.bom(order.bomId);
    return (bom ? bom.items.length : 0) + ' 种材料';
  }

  /* ---------- 生产工单表单 ---------- */
  function openOrderModal(existing) {
    const bomProducts = Store.data.products.filter((p) => Store.data.boms.some((b) => b.productId === p.id));
    if (!bomProducts.length) { ui.toast('请先建立 BOM，再创建生产工单', 'warn'); return; }
    const fields = [
      { name: 'productId', label: '生产成品', type: 'select', required: true, options: [{ value: '', label: '请选择成品' }].concat(bomProducts.map((p) => ({ value: p.id, label: p.name }))) },
      { name: 'date', label: '工单日期', type: 'date', required: true },
      { name: 'qty', label: '生产数量', type: 'number', required: true, min: 0.0001, step: 'any' },
      { name: 'warehouseId', label: '成品入库仓', type: 'select', required: true, options: warehouseOptions(true) },
      { name: 'materialWarehouseId', label: '领料仓库', type: 'select', required: true, options: warehouseOptions(true) },
      { name: 'planDate', label: '计划开工', type: 'date' },
      { name: 'dueDate', label: '计划完工', type: 'date' },
      { name: 'note', label: '备注', type: 'textarea', rows: 2, span: 'full' }
    ];
    const values = existing ? {
      productId: existing.productId, date: existing.date, qty: existing.qty, warehouseId: existing.warehouseId,
      materialWarehouseId: existing.materialWarehouseId, planDate: existing.planDate || '', dueDate: existing.dueDate || '', note: existing.note || ''
    } : {
      productId: '', date: util.todayStr(), qty: 1, warehouseId: defaultWarehouse('成品'), materialWarehouseId: defaultWarehouse('主仓'), planDate: util.todayStr(), dueDate: '', note: ''
    };
    ui.openForm({
      title: existing ? '编辑生产工单' : '新建生产工单', size: 'lg', fields, values,
      extraHtml: '<div class="bom-hint" id="prod-bom-hint"></div>',
      submitText: existing ? '保存修改' : '保存工单',
      onMount(form) {
        const hint = form.querySelector('#prod-bom-hint');
        const pSel = form.querySelector('select[name="productId"]');
        const qty = form.querySelector('input[name="qty"]');
        function update() {
          const bom = Store.data.boms.find((b) => b.productId === pSel.value);
          const q = Number(qty.value) || 0;
          if (!bom) { hint.innerHTML = '<span class="muted">请选择已建立 BOM 的成品</span>'; return; }
          const needs = Store.materialNeedsForOrder({ productId: pSel.value, qty: q, bomId: bom.id });
          hint.innerHTML = '<div class="bom-hint-head"><b>' + util.esc(bom.no) + '</b><span>基准产量 ' + util.fmtNum(bom.baseQty, 2) + ' · 单位材料成本 ' + util.fmtMoney(Store.bomUnitCost(bom)) + '</span></div><div class="tag-cell">' + needs.map((n) => '<span class="tag">' + util.esc(Store.nameOf('product', n.productId)) + ' ×' + util.fmtNum(n.qty, 2) + '</span>').join('') + '</div>';
        }
        pSel.addEventListener('change', update); qty.addEventListener('input', update); update();
      },
      onSubmit(v) {
        const bom = Store.data.boms.find((b) => b.productId === v.productId);
        if (!bom) throw new Error('该成品还没有 BOM');
        const payload = { productId: v.productId, bomId: bom.id, qty: v.qty, date: v.date, warehouseId: v.warehouseId, materialWarehouseId: v.materialWarehouseId, planDate: v.planDate, dueDate: v.dueDate, note: v.note };
        const saved = existing ? Store.updateProductionOrder(existing.id, payload) : Store.createProductionOrder(payload);
        ui.toast('生产工单 ' + saved.no + ' 已保存', 'success'); refresh();
      }
    });
  }

  function openStartModal(order) {
    const needs = Store.materialNeedsForOrder(order).map((n) => Object.assign({}, n, { stock: Store.stock(n.productId, order.materialWarehouseId) }));
    const shortage = needs.some((n) => n.stock + 0.0001 < n.qty);
    const rows = needs.map((n) => {
      const p = Store.product(n.productId) || {};
      const lack = Math.max(0, util.round4(n.qty - n.stock));
      return '<tr><td>' + util.esc(p.name || '') + '</td><td class="num">' + util.fmtNum(n.qty, 2) + ' ' + util.esc(p.unit || '') + '</td><td class="num">' + util.fmtNum(n.stock, 2) + '</td><td class="num ' + (lack > 0 ? 'text-red' : 'text-green') + '">' + (lack > 0 ? '缺 ' + util.fmtNum(lack, 2) : '充足') + '</td></tr>';
    }).join('');
    const body = '<div class="detail-head"><div><div class="detail-no">' + util.esc(order.no) + '</div><div class="detail-sub">' + util.esc(Store.nameOf('product', order.productId)) + ' × ' + util.fmtNum(order.qty, 2) + ' · 领料仓库：' + util.esc(Store.nameOf('warehouse', order.materialWarehouseId)) + '</div></div><div>' + ui.badge(order.status) + '</div></div>' +
      '<div class="table-wrap" style="margin-top:14px"><table class="table"><thead><tr><th>原材料</th><th class="num">需要数量</th><th class="num">当前库存</th><th class="num">可用情况</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      (shortage ? '<div class="alert-box alert-error">' + ui.icon('alert') + '部分原材料库存不足，请先补货或调整领料仓库后再开始生产。</div>' : '<div class="alert-box alert-info">' + ui.icon('info') + '开始生产后会按 BOM 扣减原材料库存，并将材料成本转入生产成本。</div>');
    ui.modal({
      title: '开始生产 · 物料核对', size: 'lg', body, closeOnBackdrop: false,
      footer: shortage ? '<button class="btn" data-close>关闭</button>' : '<button class="btn" data-close>取消</button><button class="btn btn-primary" data-start>确认领料并开始生产</button>',
      onMount(modalEl, close) {
        const start = modalEl.querySelector('[data-start]');
        if (start) start.addEventListener('click', () => {
          try { Store.startProductionOrder(order.id); close(); ui.toast('生产已开始，材料已领用', 'success'); refresh(); }
          catch (err) { ui.toast(err && err.message ? err.message : '操作失败', 'error'); }
        });
      }
    });
  }

  function openDetail(id) {
    const order = Store.data.productionOrders.find((o) => o.id === id);
    if (!order) { ui.toast('生产工单不存在', 'error'); return; }
    const bom = Store.bom(order.bomId);
    const materialRows = order.materials && order.materials.length ? order.materials : Store.materialNeedsForOrder(order).map((n) => ({ productId: n.productId, qty: n.qty, unitCost: n.unitCost, amount: util.round2(n.qty * n.unitCost) }));
    const rows = materialRows.map((m) => {
      const p = Store.product(m.productId) || {};
      return '<tr><td>' + util.esc(p.name || '') + '</td><td class="num">' + util.fmtNum(m.qty, 2) + ' ' + util.esc(p.unit || '') + '</td><td class="num">' + util.fmtMoney(m.unitCost || 0) + '</td><td class="num">' + util.fmtMoney(m.amount || 0) + '</td></tr>';
    }).join('');
    const timeline = [];
    if (order.createdAt) timeline.push('创建：' + order.createdAt);
    if (order.releasedAt) timeline.push('下达：' + order.releasedAt);
    if (order.startedAt) timeline.push('开始生产：' + order.startedAt);
    if (order.finishedAt) timeline.push('完工入库：' + order.finishedAt);
    const body = '<div class="detail-head"><div><div class="detail-no">' + util.esc(order.no) + '</div><div class="detail-sub">' + util.esc(Store.nameOf('product', order.productId)) + ' × ' + util.fmtNum(order.qty, 2) + '</div></div><div>' + ui.badge(order.status) + '</div></div>' +
      '<div class="detail-grid"><div><span>成品</span><b>' + util.esc(Store.nameOf('product', order.productId)) + '</b></div><div><span>BOM</span><b>' + util.esc(bom ? bom.no : '—') + '</b></div><div><span>成品入库仓</span><b>' + util.esc(Store.nameOf('warehouse', order.warehouseId)) + '</b></div><div><span>领料仓库</span><b>' + util.esc(Store.nameOf('warehouse', order.materialWarehouseId)) + '</b></div><div><span>计划开工</span><b>' + util.esc(order.planDate || '—') + '</b></div><div><span>计划完工</span><b>' + util.esc(order.dueDate || '—') + '</b></div><div><span>领料成本</span><b>' + util.fmtMoney(order.materialCost || 0) + '</b></div><div><span>单位成本</span><b>' + (order.unitCost ? util.fmtMoney(order.unitCost) : '待完工') + '</b></div></div>' +
      '<div class="detail-section-title">物料清单 ' + (order.materials && order.materials.length ? '（已领料）' : '（BOM 需求）') + '</div>' +
      '<div class="table-wrap"><table class="table"><thead><tr><th>原材料</th><th class="num">数量</th><th class="num">单位成本</th><th class="num">金额</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      (order.note ? '<div class="detail-note"><b>备注</b><p>' + util.esc(order.note) + '</p></div>' : '') +
      (timeline.length ? '<div class="detail-section-title">流转记录</div><div class="timeline">' + timeline.map((t) => '<div class="timeline-row"><span class="timeline-dot"></span><div>' + util.esc(t) + '</div></div>').join('') + '</div>' : '');
    ui.modal({ title: '生产工单详情', size: 'lg', body, footer: '<button class="btn" data-close>关闭</button>' });
  }

  /* ---------- BOM 表单 ---------- */
  function openBomModal(existing) {
    const bomProductIds = Store.data.boms.map((b) => b.productId);
    const productList = Store.data.products.filter((p) => (p.status === '启用' || (existing && p.id === existing.productId)) && (existing ? p.id === existing.productId : (bomProductIds.indexOf(p.id) < 0 && p.type !== '原材料')));
    if (!existing && !productList.length) { ui.toast('暂无可新建 BOM 的成品或商品', 'info'); return; }
    const fid = 'bom_' + Math.random().toString(36).slice(2, 7);
    const matList = Store.data.products.filter((p) => p.status === '启用' || (existing && existing.items.some((i) => i.productId === p.id)));
    const fields = [
      { name: 'productId', label: '成品 / 商品', type: 'select', required: true, disabled: !!existing, options: productList.map((p) => ({ value: p.id, label: p.name + (p.type ? '（' + p.type + '）' : '') })) },
      { name: 'baseQty', label: '基准产量', type: 'number', required: true, min: 0.0001, step: 'any', help: '例如：每 1 台成品所需材料' },
      { name: 'note', label: '备注', type: 'text' }
    ];
    const values = { productId: existing ? existing.productId : (productList[0] || {}).id || '', baseQty: existing ? existing.baseQty : 1, note: existing ? existing.note : '' };
    function matOptions(selected) {
      return '<option value="">选择材料</option>' + matList.filter((p) => p.id !== (existing ? existing.productId : values.productId)).map((p) => '<option value="' + util.esc(p.id) + '"' + (p.id === selected ? ' selected' : '') + '>' + util.esc(p.name) + (p.spec ? ' · ' + util.esc(p.spec) : '') + '</option>').join('');
    }
    function row(item) {
      return '<tr><td><select class="select line-material">' + matOptions(item ? item.productId : '') + '</select></td><td><input class="input line-qty" type="number" min="0.0001" step="any" value="' + (item ? item.qty : 1) + '"></td><td class="num line-cost">—</td><td><button type="button" class="icon-btn line-del" title="移除">' + ui.icon('trash') + '</button></td></tr>';
    }
    const initialRows = existing ? existing.items.map(row).join('') : row(null);
    const body = '<form id="' + fid + '" class="form" autocomplete="off"><div class="form-error" hidden></div><div class="form-grid">' + fields.map((f) => ui.fieldHtml(f, values[f.name], fid)).join('') + '</div>' +
      '<div class="line-block"><div class="line-head"><div><div class="line-title">BOM 材料明细</div><div class="line-sub">按基准产量填写材料用量，支持半成品 / 配件作为材料</div></div><button type="button" class="btn btn-sm" data-add-line>' + ui.icon('plus') + '添加材料</button></div>' +
      '<div class="table-wrap"><table class="table line-table"><thead><tr><th style="min-width:240px">材料</th><th style="width:120px">用量（每基准产量）</th><th class="num">材料成本</th><th style="width:44px"></th></tr></thead><tbody id="' + fid + '_rows">' + initialRows + '</tbody></table></div></div>' +
      '<div class="doc-totals"><div><span>单位材料成本（每 1 单位成品）</span><b class="bom-unit-cost">¥0.00</b></div></div></form>';
    ui.modal({
      title: existing ? '编辑 BOM' : '新建 BOM', size: 'lg', body, closeOnBackdrop: false,
      footer: '<button class="btn" type="button" data-close>取消</button><button class="btn btn-primary" type="submit" form="' + fid + '">' + (existing ? '保存修改' : '保存 BOM') + '</button>',
      onMount(modalEl, close) {
        const form = modalEl.querySelector('#' + fid);
        const tbody = modalEl.querySelector('#' + fid + '_rows');
        const errorBox = form.querySelector('.form-error');
        const submitBtn = modalEl.querySelector('button[type="submit"]');
        let busy = false;
        function update() {
          let total = 0;
          tbody.querySelectorAll('tr').forEach((tr) => {
            const p = Store.product(tr.querySelector('.line-material').value);
            const qty = Number(tr.querySelector('.line-qty').value) || 0;
            const amt = p ? qty * (Number(p.cost) || 0) : 0;
            tr.querySelector('.line-cost').textContent = p ? util.fmtMoney(amt) : '—';
            total += amt;
          });
          const base = Number(form.querySelector('input[name="baseQty"]').value) || 1;
          modalEl.querySelector('.bom-unit-cost').textContent = util.fmtMoney(total / base);
        }
        tbody.addEventListener('change', (e) => { if (e.target.classList.contains('line-material')) update(); });
        tbody.addEventListener('input', (e) => { if (e.target.classList.contains('line-qty')) update(); });
        tbody.addEventListener('click', (e) => {
          const del = e.target.closest('.line-del'); if (!del) return;
          const tr = del.closest('tr');
          if (tbody.querySelectorAll('tr').length > 1) tr.remove();
          else { tr.querySelector('.line-material').value = ''; tr.querySelector('.line-qty').value = 1; }
          update();
        });
        modalEl.querySelector('[data-add-line]').addEventListener('click', () => { tbody.insertAdjacentHTML('beforeend', row(null)); update(); });
        form.addEventListener('input', update); form.addEventListener('change', update);
        form.addEventListener('submit', async (e) => {
          e.preventDefault(); if (busy) return; errorBox.hidden = true; if (!form.reportValidity()) return;
          const main = ui.readForm(form);
          const items = []; let bad = '';
          tbody.querySelectorAll('tr').forEach((tr) => {
            const pid = tr.querySelector('.line-material').value; if (!pid) return;
            const qty = Number(tr.querySelector('.line-qty').value);
            if (!(qty > 0)) { bad = '材料用量必须大于 0'; return; }
            items.push({ productId: pid, qty });
          });
          if (bad) { errorBox.textContent = bad; errorBox.hidden = false; return; }
          if (!items.length) { errorBox.textContent = '请至少添加一种材料'; errorBox.hidden = false; return; }
          busy = true; const oldText = submitBtn.textContent; submitBtn.disabled = true; submitBtn.textContent = '保存中…';
          try {
            const saved = Store.saveBom({ productId: main.productId, baseQty: main.baseQty, note: main.note, items }, existing ? existing.id : null);
            close(); ui.toast('BOM ' + saved.no + ' 已保存', 'success'); refresh();
          } catch (err) {
            busy = false; submitBtn.disabled = false; submitBtn.textContent = oldText; errorBox.textContent = err && err.message ? err.message : '保存失败'; errorBox.hidden = false; ui.toast(err && err.message ? err.message : '保存失败', 'error');
          }
        });
        update();
      }
    });
  }

  /* ---------- 页面 ---------- */
  const TABS = [{ id: 'orders', label: '生产工单' }, { id: 'boms', label: 'BOM 清单' }, { id: 'mrp', label: '物料需求' }];

  XF.pages.production = {
    render(root) {
      const d = Store.data;
      const today = util.todayStr();
      const currentMonth = today.slice(0, 7);
      const finishedThisMonth = d.productionOrders.filter((o) => o.status === '已完工' && String(o.finishedAt || '').slice(0, 7) === currentMonth);
      const inProd = d.productionOrders.filter((o) => o.status === '生产中');
      const released = d.productionOrders.filter((o) => o.status === '已下达');
      const draft = d.productionOrders.filter((o) => o.status === '草稿');
      const mrp = Store.materialRequirements();
      const shortageCount = mrp.filter((r) => r.shortage > 0).length;
      const stats = ui.stats([
        { label: '在产工单', value: inProd.length + ' <small>张</small>', foot: '<span class="muted">已下达 ' + released.length + ' · 草稿 ' + draft.length + '</span>', icon: 'production', tone: 'brand' },
        { label: '本月完工', value: util.fmtNum(finishedThisMonth.reduce((s, o) => s + o.qty, 0), 0) + ' <small>件</small>', foot: '<span class="muted">工单 ' + finishedThisMonth.length + ' 张</span>', icon: 'check', tone: 'green' },
        { label: '在产品余额', value: util.fmtMoney(Store.accountBalance('5001'), 0), foot: '<span class="muted">生产成本科目余额</span>', icon: 'finance', tone: 'blue' },
        { label: '物料缺口', value: shortageCount + ' <small>种</small>', foot: '<span class="' + (shortageCount ? 'text-red' : 'muted') + '">' + (shortageCount ? '请及时安排采购' : '当前计划物料充足') + '</span>', icon: 'alert', tone: 'red' }
      ]);

      const headerAction = state.tab === 'orders' ? '<button class="btn btn-primary" data-act="new-order">' + ui.icon('plus') + '新建生产工单</button>'
        : state.tab === 'boms' ? '<button class="btn btn-primary" data-act="new-bom">' + ui.icon('plus') + '新建 BOM</button>'
          : '<button class="btn btn-primary" data-goto="purchase">' + ui.icon('purchase') + '去采购补货</button>';

      const tabsHtml = ui.tabs([
        { id: 'orders', label: '生产工单', count: d.productionOrders.length },
        { id: 'boms', label: 'BOM 清单', count: d.boms.length },
        { id: 'mrp', label: '物料需求', count: shortageCount }
      ], state.tab);

      let content = '';
      if (state.tab === 'orders') {
        const rows = d.productionOrders.map((o) => {
          const p = Store.product(o.productId);
          return Object.assign({}, o, { productName: p ? p.name : '—', attrs: searchAttrs([o.no, o.date, p ? p.name : '', o.status, o.note, o.planDate, o.dueDate], o.status) });
        });
        const columns = [
          { label: '工单号 / 日期', render: (o) => '<div class="cell-main">' + util.esc(o.no) + '</div><div class="cell-sub">' + util.esc(o.date) + '</div>' },
          { label: '生产成品', render: (o) => '<div class="cell-main">' + util.esc(o.productName) + '</div><div class="cell-sub">' + util.esc((Store.bom(o.bomId) || {}).no || '') + ' · ' + util.esc(orderSummary(o)) + '</div>' },
          { label: '数量', align: 'num', render: (o) => '<b>' + util.fmtNum(o.qty, 2) + '</b> <span class="muted small">' + util.esc((Store.product(o.productId) || {}).unit || '') + '</span>' },
          { label: '计划 / 交期', render: (o) => '<div class="cell-sub">' + util.esc(o.planDate || '—') + '</div><div class="cell-sub ' + (o.dueDate && o.dueDate < util.todayStr() && (o.status === '已下达' || o.status === '生产中') ? 'text-red' : '') + '">交期 ' + util.esc(o.dueDate || '—') + '</div>' },
          { label: '领料成本', align: 'num', render: (o) => o.materialCost ? util.fmtMoney(o.materialCost) : '<span class="muted">—</span>' },
          { label: '状态', render: (o) => ui.badge(o.status) },
          { label: '操作', align: 'actions', render: (o) => {
            const acts = [];
            if (o.status === '草稿') acts.push(btn('编辑', 'edit-order', { id: o.id }, { icon: 'edit', iconOnly: true }));
            if (o.status === '草稿') acts.push(btn('下达', 'release-order', { id: o.id }));
            if (o.status === '已下达') acts.push(btn('开始生产', 'start-order', { id: o.id }, { icon: 'production' }));
            if (o.status === '生产中') acts.push(btn('完工', 'finish-order', { id: o.id }, { icon: 'check' }));
            if (o.status === '草稿' || o.status === '已下达') acts.push(btn('取消', 'cancel-order', { id: o.id }));
            acts.push(btn('查看', 'view-order', { id: o.id }, { icon: 'eye', iconOnly: true }));
            if (o.status === '草稿') acts.push(btn('删除', 'delete-order', { id: o.id }, { icon: 'trash', iconOnly: true, danger: true }));
            return '<div class="row-actions">' + acts.join('') + '</div>';
          } }
        ];
        content = ui.card({ body: ui.toolbar(ui.filterInput('prod-orders-table', '搜索工单号、成品、备注…') + ui.filterSelect('prod-orders-table', ['草稿', '已下达', '生产中', '已完工', '已取消'], '全部状态') + '<span class="spacer"></span><button class="btn" data-act="export-orders">' + ui.icon('download') + '导出</button>') + ui.table({ id: 'prod-orders-table', columns, rows, rowAttrs: (o) => o.attrs, empty: '还没有生产工单' }) });
      } else if (state.tab === 'boms') {
        const rows = d.boms.map((b) => {
          const p = Store.product(b.productId);
          return Object.assign({}, b, { productName: p ? p.name : '—', attrs: searchAttrs([b.no, p ? p.name : '', b.items.map((i) => Store.nameOf('product', i.productId)).join(' ')], '') });
        });
        const columns = [
          { label: 'BOM 编号', render: (b) => '<div class="cell-main">' + util.esc(b.no) + '</div><div class="cell-sub">' + util.esc(b.createdAt || '') + '</div>' },
          { label: '成品 / 商品', render: (b) => '<div class="cell-main">' + util.esc(b.productName) + '</div><div class="cell-sub">' + util.esc((Store.product(b.productId) || {}).code || '') + '</div>' },
          { label: '基准产量', align: 'num', render: (b) => util.fmtNum(b.baseQty, 2) + ' <span class="muted small">' + util.esc((Store.product(b.productId) || {}).unit || '') + '</span>' },
          { label: '材料明细', render: (b) => '<div class="tag-cell">' + b.items.map((i) => '<span class="tag">' + util.esc(Store.nameOf('product', i.productId)) + ' ×' + util.fmtNum(i.qty, 2) + '</span>').join('') + '</div>' },
          { label: '单位材料成本', align: 'num', render: (b) => util.fmtMoney(Store.bomUnitCost(b)) },
          { label: '备注', render: (b) => '<div class="clamp" title="' + util.esc(b.note) + '">' + util.esc(b.note || '—') + '</div>' },
          { label: '操作', align: 'actions', render: (b) => '<div class="row-actions">' + btn('编辑', 'edit-bom', { id: b.id }, { icon: 'edit', iconOnly: true }) + btn('删除', 'delete-bom', { id: b.id }, { icon: 'trash', iconOnly: true, danger: true }) + '</div>' }
        ];
        content = ui.card({ body: ui.toolbar(ui.filterInput('prod-boms-table', '搜索 BOM、成品、材料…') + '<span class="spacer"></span><button class="btn" data-act="export-boms">' + ui.icon('download') + '导出</button>') + ui.table({ id: 'prod-boms-table', columns, rows, rowAttrs: (b) => b.attrs, empty: '还没有 BOM，点击右上角新建' }) });
      } else {
        const rows = mrp.map((r) => Object.assign({}, r, { attrs: searchAttrs([r.product ? r.product.name : '', r.product ? r.product.code : '', r.shortage > 0 ? '预警' : '正常'], r.shortage > 0 ? '预警' : '正常') }));
        const columns = [
          { label: '原材料', render: (r) => '<div class="cell-main">' + util.esc(r.product ? r.product.name : '') + '</div><div class="cell-sub">' + util.esc(r.product ? r.product.code || '' : '') + (r.product && r.product.spec ? ' · ' + util.esc(r.product.spec) : '') + '</div>' },
          { label: '计划需求', align: 'num', render: (r) => '<b>' + util.fmtNum(r.required, 2) + '</b> <span class="muted small">' + util.esc(r.product ? r.product.unit || '' : '') + '</span>' },
          { label: '当前库存', align: 'num', render: (r) => util.fmtNum(r.stock, 2) },
          { label: '缺口', align: 'num', render: (r) => r.shortage > 0 ? '<b class="text-red">' + util.fmtNum(r.shortage, 2) + '</b>' : '<span class="text-green">0</span>' },
          { label: '涉及工单', render: (r) => '<div class="tag-cell">' + r.orders.map((o) => '<span class="tag" title="' + util.esc(o.product) + ' ×' + o.qty + '">' + util.esc(o.no) + ' · ' + o.status + '</span>').join('') + '</div>' },
          { label: '状态', render: (r) => ui.badge(r.shortage > 0 ? '预警' : '正常') }
        ];
        content = ui.card({ title: '物料需求分析', subtitle: '汇总草稿、已下达工单的 BOM 需求，与当前全仓库存对比；生产中工单已领料，不重复计入', body: ui.toolbar(ui.filterInput('prod-mrp-table', '搜索原材料…') + ui.filterSelect('prod-mrp-table', ['正常', '预警'], '全部状态') + '<span class="spacer"></span><button class="btn" data-act="export-mrp">' + ui.icon('download') + '导出</button>') + ui.table({ id: 'prod-mrp-table', columns, rows, rowAttrs: (r) => r.attrs, empty: '暂无待采购物料需求' }) });
      }

      root.innerHTML = '<div class="page">' + ui.pageHead('生产管理', 'BOM、生产工单、领料、完工入库与物料需求分析，打通生产与库存、成本。', headerAction) + stats + tabsHtml + content + '</div>';

      const findOrder = (id) => d.productionOrders.find((o) => o.id === id);
      const findBom = (id) => d.boms.find((b) => b.id === id);
      ui.bindActs(root, {
        tab: (ds) => { state.tab = ds.tab; refresh(); },
        'new-order': () => {
          if (!d.boms.length) { ui.toast('请先建立 BOM', 'warn'); state.tab = 'boms'; refresh(); return; }
          openOrderModal(null);
        },
        'edit-order': (ds) => { const o = findOrder(ds.id); if (o) openOrderModal(o); },
        'new-bom': () => openBomModal(null),
        'edit-bom': (ds) => { const b = findBom(ds.id); if (b) openBomModal(b); },
        'view-order': (ds) => openDetail(ds.id),
        'release-order': (ds) => ui.run(async () => { const o = findOrder(ds.id); if (!o) return; Store.releaseProductionOrder(o.id); ui.toast('生产工单已下达', 'success'); refresh(); }),
        'start-order': (ds) => { const o = findOrder(ds.id); if (o) openStartModal(o); },
        'finish-order': (ds) => ui.run(async () => {
          const o = findOrder(ds.id); if (!o) return;
          const ok = await ui.confirm({ title: '确认完工', message: '工单 <b>' + util.esc(o.no) + '</b> 将完工入库 <b>' + util.fmtNum(o.qty, 2) + '</b> 件，领料成本 ' + util.fmtMoney(o.materialCost || 0) + '，确定完工吗？', confirmText: '确认完工' });
          if (!ok) return;
          Store.finishProductionOrder(o.id); ui.toast('生产工单已完工入库', 'success'); refresh();
        }),
        'cancel-order': (ds) => ui.run(async () => { const o = findOrder(ds.id); if (!o) return; const ok = await ui.confirm({ title: '取消生产工单', message: '确定取消生产工单 ' + util.esc(o.no) + ' 吗？', confirmText: '取消工单', danger: true }); if (!ok) return; Store.cancelProductionOrder(o.id); ui.toast('生产工单已取消', 'success'); refresh(); }),
        'delete-order': (ds) => ui.run(async () => { const o = findOrder(ds.id); if (!o) return; const ok = await ui.confirm({ title: '删除生产工单', message: '确定删除草稿工单 ' + util.esc(o.no) + ' 吗？此操作不可恢复。', confirmText: '删除', danger: true }); if (!ok) return; Store.deleteProductionOrder(o.id); ui.toast('生产工单已删除', 'success'); refresh(); }),
        'delete-bom': (ds) => ui.run(async () => {
          const b = findBom(ds.id); if (!b) return;
          const ok = await ui.confirm({ title: '删除 BOM', message: '确定删除 BOM ' + util.esc(b.no) + ' 吗？已被生产工单使用的 BOM 无法删除。', confirmText: '删除', danger: true });
          if (!ok) return;
          Store.deleteBom(b.id); ui.toast('BOM 已删除', 'success'); refresh();
        }),
        'export-orders': () => ui.exportCSV('生产工单', ['工单号', '日期', '成品', '数量', '状态', '计划开工', '计划完工', '领料成本', '单位成本', '备注'], d.productionOrders.map((o) => [o.no, o.date, Store.nameOf('product', o.productId), o.qty, o.status, o.planDate, o.dueDate, o.materialCost, o.unitCost || '', o.note])),
        'export-boms': () => ui.exportCSV('BOM清单', ['BOM编号', '成品', '基准产量', '材料明细', '单位材料成本', '备注'], d.boms.map((b) => [b.no, Store.nameOf('product', b.productId), b.baseQty, b.items.map((i) => Store.nameOf('product', i.productId) + '×' + i.qty).join('；'), Store.bomUnitCost(b), b.note])),
        'export-mrp': () => ui.exportCSV('物料需求', ['原材料', '计划需求', '当前库存', '缺口', '涉及工单'], mrp.map((r) => [r.product ? r.product.name : '', r.required, r.stock, r.shortage, r.orders.map((o) => o.no + '(' + o.status + ')').join('；')]))
      });
      ui.activateFilters(root);
    }
  };
})();
