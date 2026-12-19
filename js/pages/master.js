/* 晓枫 ERP · 基础资料 */
(function () {
  'use strict';
  const XF = window.XF, Store = XF.Store, ui = XF.ui, util = XF.util;
  XF.pages = XF.pages || {};
  const state = { tab: 'customers' };

  const CFG = {
    customers: {
      label: '客户', coll: 'customers', prefix: 'C', idPrefix: 'cus',
      headers: ['客户编码', '客户名称', '联系人', '电话', '邮箱', '地址', '信用额度', '账期天数', '状态', '备注'],
      sample: ['C101', '示例客户有限公司', '张三', '13800000000', 'zhang@example.com', '上海市浦东新区', '100000', '30', '启用', '示例备注'],
      fields: [
        { name: 'code', label: '客户编码', type: 'text', required: true },
        { name: 'name', label: '客户名称', type: 'text', required: true },
        { name: 'contact', label: '联系人', type: 'text' },
        { name: 'phone', label: '电话', type: 'text' },
        { name: 'email', label: '邮箱', type: 'text' },
        { name: 'address', label: '地址', type: 'text', span: 'full' },
        { name: 'creditLimit', label: '信用额度', type: 'number', min: 0, step: 0.01 },
        { name: 'dueDays', label: '账期（天）', type: 'number', min: 0, step: 1 },
        { name: 'status', label: '状态', type: 'select', options: ['启用', '停用'], required: true },
        { name: 'note', label: '备注', type: 'textarea', rows: 2, span: 'full' }
      ],
      defaults() { return { code: util.nextCode('C', Store.data.customers, 3), name: '', contact: '', phone: '', email: '', address: '', creditLimit: 100000, dueDays: 30, status: '启用', note: '' }; }
    },
    suppliers: {
      label: '供应商', coll: 'suppliers', prefix: 'S', idPrefix: 'sup',
      headers: ['供应商编码', '供应商名称', '联系人', '电话', '邮箱', '地址', '账期天数', '状态', '备注'],
      sample: ['S101', '示例供应商有限公司', '李四', '13900000000', 'li@example.com', '江苏省苏州市', '30', '启用', '示例备注'],
      fields: [
        { name: 'code', label: '供应商编码', type: 'text', required: true },
        { name: 'name', label: '供应商名称', type: 'text', required: true },
        { name: 'contact', label: '联系人', type: 'text' },
        { name: 'phone', label: '电话', type: 'text' },
        { name: 'email', label: '邮箱', type: 'text' },
        { name: 'address', label: '地址', type: 'text', span: 'full' },
        { name: 'dueDays', label: '账期（天）', type: 'number', min: 0, step: 1 },
        { name: 'status', label: '状态', type: 'select', options: ['启用', '停用'], required: true },
        { name: 'note', label: '备注', type: 'textarea', rows: 2, span: 'full' }
      ],
      defaults() { return { code: util.nextCode('S', Store.data.suppliers, 3), name: '', contact: '', phone: '', email: '', address: '', dueDays: 30, status: '启用', note: '' }; }
    },
    products: {
      label: '商品', coll: 'products', prefix: 'P', idPrefix: 'prd',
      headers: ['商品编码', '商品名称', '规格型号', '类型', '分类', '单位', '商品条码', '参考采购价', '参考销售价', '成本', '安全库存', '状态', '备注'],
      sample: ['P101', '示例商品', '规格 A', '商品', '配件', '件', '6900000000001', '100', '150', '100', '20', '启用', '示例备注'],
      fields: [
        { name: 'code', label: '商品编码', type: 'text', required: true },
        { name: 'name', label: '商品名称', type: 'text', required: true },
        { name: 'spec', label: '规格型号', type: 'text' },
        { name: 'type', label: '类型', type: 'select', options: ['原材料', '成品', '商品'], required: true },
        { name: 'category', label: '分类', type: 'text' },
        { name: 'unit', label: '单位', type: 'text', required: true },
        { name: 'barcode', label: '商品条码', type: 'text' },
        { name: 'purchasePrice', label: '参考采购价', type: 'number', min: 0, step: 0.01 },
        { name: 'salePrice', label: '参考销售价', type: 'number', min: 0, step: 0.01 },
        { name: 'cost', label: '单位成本', type: 'number', min: 0, step: 0.01, help: '移动平均成本，新商品默认等于参考采购价' },
        { name: 'safetyStock', label: '安全库存', type: 'number', min: 0, step: 0.01 },
        { name: 'status', label: '状态', type: 'select', options: ['启用', '停用'], required: true },
        { name: 'note', label: '备注', type: 'textarea', rows: 2, span: 'full' }
      ],
      defaults() { return { code: util.nextCode('P', Store.data.products, 3), name: '', spec: '', type: '商品', category: '', unit: '件', barcode: '', purchasePrice: 0, salePrice: 0, cost: 0, safetyStock: 0, status: '启用', note: '' }; }
    },
    warehouses: {
      label: '仓库', coll: 'warehouses', prefix: 'W', idPrefix: 'wh',
      headers: ['仓库编码', '仓库名称', '位置', '负责人', '电话', '状态', '备注'],
      sample: ['W101', '示例仓库', '上海市闵行区', '王五', '021-00000000', '启用', '示例备注'],
      fields: [
        { name: 'code', label: '仓库编码', type: 'text', required: true },
        { name: 'name', label: '仓库名称', type: 'text', required: true },
        { name: 'location', label: '位置', type: 'text', span: 'full' },
        { name: 'manager', label: '负责人', type: 'text' },
        { name: 'phone', label: '电话', type: 'text' },
        { name: 'status', label: '状态', type: 'select', options: ['启用', '停用'], required: true },
        { name: 'note', label: '备注', type: 'textarea', rows: 2, span: 'full' }
      ],
      defaults() { return { code: util.nextCode('W', Store.data.warehouses, 3), name: '', location: '', manager: '', phone: '', status: '启用', note: '' }; }
    }
  };
  const KIND_BY_TAB = { customers: 'customers', suppliers: 'suppliers', products: 'products', warehouses: 'warehouses' };

  function refresh() { if (XF.app && XF.app.refresh) XF.app.refresh(); }
  function searchAttrs(parts, status) { return 'data-search="' + util.esc((parts || []).join(' ').toLowerCase()) + '" data-status="' + util.esc(status || '') + '"'; }

  function applyEntity(kind, v, existing) {
    const cfg = CFG[kind];
    const code = String(v.code || '').trim(), name = String(v.name || '').trim();
    if (!name) throw new Error('名称不能为空');
    if (!code) throw new Error('编码不能为空');
    if ((Store.data[cfg.coll] || []).some((x) => x.code === code && (!existing || x.id !== existing.id))) throw new Error('编码已存在：' + code);
    if (kind === 'products') {
      if (['原材料', '成品', '商品'].indexOf(v.type) < 0) throw new Error('商品类型无效');
      if (!String(v.unit || '').trim()) throw new Error('请输入单位');
    }
    if (!existing) {
      existing = { id: util.uid(cfg.idPrefix), createdAt: util.nowStr() };
      Store.data[cfg.coll].push(existing);
      Store.log('新增' + cfg.label, name + ' · ' + code);
    } else {
      Store.log('编辑' + cfg.label, name + ' · ' + code);
    }
    if (kind === 'customers') {
      Object.assign(existing, { code, name, contact: v.contact || '', phone: v.phone || '', email: v.email || '', address: v.address || '', creditLimit: util.round2(Number(v.creditLimit) || 0), dueDays: Number(v.dueDays) || 0, status: v.status || '启用', note: v.note || '' });
    } else if (kind === 'suppliers') {
      Object.assign(existing, { code, name, contact: v.contact || '', phone: v.phone || '', email: v.email || '', address: v.address || '', dueDays: Number(v.dueDays) || 0, status: v.status || '启用', note: v.note || '' });
    } else if (kind === 'products') {
      const pp = util.round2(Number(v.purchasePrice) || 0);
      Object.assign(existing, { code, name, spec: v.spec || '', type: v.type, category: v.category || '', unit: v.unit.trim(), barcode: v.barcode || '', purchasePrice: pp, salePrice: util.round2(Number(v.salePrice) || 0), cost: v.cost == null || v.cost === '' ? pp : util.round2(Number(v.cost) || 0), safetyStock: util.round2(Number(v.safetyStock) || 0), status: v.status || '启用', note: v.note || '' });
    } else {
      Object.assign(existing, { code, name, location: v.location || '', manager: v.manager || '', phone: v.phone || '', status: v.status || '启用', note: v.note || '' });
    }
    Store.save();
    return existing;
  }

  function openEntityForm(kind, existing) {
    const cfg = CFG[kind];
    const values = existing ? Object.assign({}, existing) : cfg.defaults();
    ui.openForm({
      title: (existing ? '编辑' : '新增') + cfg.label, size: 'lg', fields: cfg.fields, values,
      onSubmit(v) { const rec = applyEntity(kind, v, existing); ui.toast(cfg.label + '「' + rec.name + '」已保存', 'success'); refresh(); }
    });
  }

  function deleteEntity(kind, id) {
    const cfg = CFG[kind];
    const rec = (Store.data[cfg.coll] || []).find((x) => x.id === id);
    if (!rec) throw new Error('记录不存在');
    const singular = { customers: 'customer', suppliers: 'supplier', products: 'product', warehouses: 'warehouse' }[kind] || kind;
    if (Store.inUse(singular, id)) throw new Error('该' + cfg.label + '已被业务单据或库存流水引用，不能删除；可将状态改为「停用」');
    Store.data[cfg.coll] = Store.data[cfg.coll].filter((x) => x.id !== id);
    Store.log('删除' + cfg.label, rec.name + ' · ' + rec.code);
    Store.save();
    return rec;
  }

  /* ---------- 导入导出 ---------- */
  function exportEntity(kind) {
    const cfg = CFG[kind];
    let rows;
    if (kind === 'customers') rows = Store.data.customers.map((c) => [c.code, c.name, c.contact, c.phone, c.email, c.address, c.creditLimit, c.dueDays, c.status, c.note]);
    else if (kind === 'suppliers') rows = Store.data.suppliers.map((s) => [s.code, s.name, s.contact, s.phone, s.email, s.address, s.dueDays, s.status, s.note]);
    else if (kind === 'products') rows = Store.data.products.map((p) => [p.code, p.name, p.spec, p.type, p.category, p.unit, p.barcode, p.purchasePrice, p.salePrice, p.cost, p.safetyStock, p.status, p.note]);
    else rows = Store.data.warehouses.map((w) => [w.code, w.name, w.location, w.manager, w.phone, w.status, w.note]);
    ui.exportCSV(cfg.label + '资料', cfg.headers, rows);
  }

  function processImport(kind, rows) {
    const cfg = CFG[kind];
    if (!rows.length) throw new Error('文件内容为空');
    const header = rows[0].map((x) => String(x || '').trim());
    if (cfg.headers.some((h, i) => header[i] !== h)) throw new Error('表头不匹配，请使用模板中的表头：' + cfg.headers.join(', '));
    let added = 0, updated = 0;
    const errors = [];
    rows.slice(1).forEach((row, idx) => {
      if (!row.some((x) => String(x || '').trim())) return;
      const lineNo = idx + 2;
      try {
        let code = String(row[0] || '').trim();
        let name = String(row[1] || '').trim();
        if (!name) throw new Error('名称为空');
        if (!code) code = util.nextCode(cfg.prefix, Store.data[cfg.coll], 3);
        let rec = Store.data[cfg.coll].find((x) => x.code === code);
        const isNew = !rec;
        if (!rec) rec = { id: util.uid(cfg.idPrefix), createdAt: util.nowStr() };
        if (kind === 'customers') {
          Object.assign(rec, { code, name, contact: String(row[2] || '').trim(), phone: String(row[3] || '').trim(), email: String(row[4] || '').trim(), address: String(row[5] || '').trim(), creditLimit: util.round2(Number(row[6]) || 0), dueDays: Number(row[7]) || 30, status: String(row[8] || '启用').trim() === '停用' ? '停用' : '启用', note: String(row[9] || '').trim() });
        } else if (kind === 'suppliers') {
          Object.assign(rec, { code, name, contact: String(row[2] || '').trim(), phone: String(row[3] || '').trim(), email: String(row[4] || '').trim(), address: String(row[5] || '').trim(), dueDays: Number(row[6]) || 30, status: String(row[7] || '启用').trim() === '停用' ? '停用' : '启用', note: String(row[8] || '').trim() });
        } else if (kind === 'products') {
          const type = String(row[3] || '商品').trim();
          if (['原材料', '成品', '商品'].indexOf(type) < 0) throw new Error('商品类型无效：' + type);
          const pp = util.round2(Number(row[7]) || 0);
          Object.assign(rec, { code, name, spec: String(row[2] || '').trim(), type, category: String(row[4] || '').trim(), unit: String(row[5] || '件').trim() || '件', barcode: String(row[6] || '').trim(), purchasePrice: pp, salePrice: util.round2(Number(row[8]) || 0), cost: String(row[9] || '').trim() === '' ? pp : util.round2(Number(row[9]) || 0), safetyStock: util.round2(Number(row[10]) || 0), status: String(row[11] || '启用').trim() === '停用' ? '停用' : '启用', note: String(row[12] || '').trim() });
        } else {
          Object.assign(rec, { code, name, location: String(row[2] || '').trim(), manager: String(row[3] || '').trim(), phone: String(row[4] || '').trim(), status: String(row[5] || '启用').trim() === '停用' ? '停用' : '启用', note: String(row[6] || '').trim() });
        }
        if (isNew) { Store.data[cfg.coll].push(rec); added++; } else updated++;
      } catch (err) { errors.push('第 ' + lineNo + ' 行：' + (err.message || '数据错误')); }
    });
    Store.log('批量导入' + cfg.label, '新增 ' + added + ' 条，更新 ' + updated + ' 条，失败 ' + errors.length + ' 条');
    Store.save();
    return { added, updated, errors };
  }

  function openImport(kind) {
    const cfg = CFG[kind];
    const sample = cfg.headers.join(',') + '\r\n' + cfg.sample.join(',');
    const body = '<div class="import-help"><p>支持通过 CSV 批量导入<strong>' + util.esc(cfg.label) + '</strong>资料。请使用 UTF-8 编码的 CSV 文件，第一行为表头。</p><div class="code-block">' + util.esc(cfg.headers.join(',')) + '</div><p class="muted small">按编码匹配已有记录：匹配到则更新，否则新增；编码为空时自动生成。可先下载模板填写示例数据。</p></div>';
    ui.modal({
      title: '导入' + cfg.label + '资料', size: 'md', body,
      footer: '<button class="btn" data-close>取消</button><button class="btn" data-template>' + ui.icon('download') + '下载模板</button><button class="btn btn-primary" data-choose>' + ui.icon('upload') + '选择 CSV 文件</button>',
      onMount(modalEl, close) {
        modalEl.querySelector('[data-template]').addEventListener('click', () => { ui.downloadText(cfg.label + '导入模板.csv', '\uFEFF' + sample, 'text/csv;charset=utf-8'); ui.toast('模板已下载', 'success'); });
        modalEl.querySelector('[data-choose]').addEventListener('click', async () => {
          try {
            const file = await ui.pickFile('.csv,text/csv');
            if (!file) return;
            const text = await ui.readTextFile(file);
            const rows = util.parseCSV(text);
            const res = processImport(kind, rows);
            close();
            if (res.errors.length) {
              ui.modal({ title: '导入结果', size: 'md', body: '<div class="alert-box alert-warn">导入完成：新增 <b>' + res.added + '</b> 条，更新 <b>' + res.updated + '</b> 条，失败 <b>' + res.errors.length + '</b> 条。</div><ul class="error-list">' + res.errors.map((e) => '<li>' + util.esc(e) + '</li>').join('') + '</ul>', footer: '<button class="btn" data-close>知道了</button>' });
              ui.toast('导入完成，部分行未成功', 'warn');
            } else {
              ui.toast('导入完成：新增 ' + res.added + ' 条，更新 ' + res.updated + ' 条', 'success');
            }
            refresh();
          } catch (err) { ui.toast(err && err.message ? err.message : '导入失败', 'error'); }
        });
      }
    });
  }

  /* ---------- 页面 ---------- */
  XF.pages.master = {
    render(root) {
      const d = Store.data;
      const stats = ui.stats([
        { label: '客户', value: d.customers.length + ' <small>家</small>', foot: '<span class="muted">启用 ' + d.customers.filter((c) => c.status === '启用').length + ' 家</span>', icon: 'building', tone: 'brand' },
        { label: '供应商', value: d.suppliers.length + ' <small>家</small>', foot: '<span class="muted">启用 ' + d.suppliers.filter((s) => s.status === '启用').length + ' 家</span>', icon: 'truck', tone: 'blue' },
        { label: '商品', value: d.products.length + ' <small>种</small>', foot: '<span class="muted">成品 ' + d.products.filter((p) => p.type === '成品').length + ' · 原材料 ' + d.products.filter((p) => p.type === '原材料').length + ' · 商品 ' + d.products.filter((p) => p.type === '商品').length + '</span>', icon: 'package', tone: 'amber' },
        { label: '仓库', value: d.warehouses.length + ' <small>个</small>', foot: '<span class="muted">支持多仓库库存与调拨</span>', icon: 'layers', tone: 'green' }
      ]);

      const labels = { customers: '客户', suppliers: '供应商', products: '商品', warehouses: '仓库' };
      const headerAction = '<button class="btn btn-primary" data-act="new-entity" data-kind="' + state.tab + '">' + ui.icon('plus') + '新增' + labels[state.tab] + '</button>';
      const tabsHtml = ui.tabs([
        { id: 'customers', label: '客户', count: d.customers.length },
        { id: 'suppliers', label: '供应商', count: d.suppliers.length },
        { id: 'products', label: '商品', count: d.products.length },
        { id: 'warehouses', label: '仓库', count: d.warehouses.length }
      ], state.tab);

      const tool = (tableId) => ui.filterInput(tableId, '搜索' + labels[state.tab] + '名称、编码…') + ui.filterSelect(tableId, ['启用', '停用'], '全部状态') + '<span class="spacer"></span><button class="btn" data-act="import-entity" data-kind="' + state.tab + '">' + ui.icon('upload') + '导入</button><button class="btn" data-act="export-entity" data-kind="' + state.tab + '">' + ui.icon('download') + '导出</button>';
      let tableHtml = '';
      if (state.tab === 'customers') {
        const rows = d.customers.map((c) => ({ c, attrs: searchAttrs([c.code, c.name, c.contact, c.phone, c.email, c.address, c.status], c.status) }));
        tableHtml = ui.table({ id: 'master-customers', rows, rowAttrs: (x) => x.attrs, empty: '还没有客户资料', columns: [
          { label: '客户', render: (x) => '<div class="cell-main">' + util.esc(x.c.name) + '</div><div class="cell-sub">' + util.esc(x.c.code) + '</div>' },
          { label: '联系人 / 电话', render: (x) => '<div class="cell-main">' + util.esc(x.c.contact || '—') + '</div><div class="cell-sub">' + util.esc(x.c.phone || '') + '</div>' },
          { label: '信用额度', align: 'num', render: (x) => util.fmtMoney(x.c.creditLimit || 0) },
          { label: '应收余额', align: 'num', render: (x) => { const b = Store.customerBalance(x.c.id); return '<span class="' + (b > 0 ? 'text-red' : 'muted') + '">' + util.fmtMoney(b) + '</span>'; } },
          { label: '账期', align: 'num', render: (x) => (x.c.dueDays != null ? x.c.dueDays : 30) + ' 天' },
          { label: '状态', render: (x) => ui.badge(x.c.status) },
          { label: '操作', align: 'actions', render: (x) => '<div class="row-actions">' + ui.actionBtn('编辑', 'edit-entity', { kind: 'customers', id: x.c.id }, { icon: 'edit', iconOnly: true }) + ui.actionBtn('删除', 'delete-entity', { kind: 'customers', id: x.c.id }, { icon: 'trash', iconOnly: true, danger: true }) + '</div>' }
        ] });
      } else if (state.tab === 'suppliers') {
        const rows = d.suppliers.map((s) => ({ s, attrs: searchAttrs([s.code, s.name, s.contact, s.phone, s.email, s.address, s.status], s.status) }));
        tableHtml = ui.table({ id: 'master-suppliers', rows, rowAttrs: (x) => x.attrs, empty: '还没有供应商资料', columns: [
          { label: '供应商', render: (x) => '<div class="cell-main">' + util.esc(x.s.name) + '</div><div class="cell-sub">' + util.esc(x.s.code) + '</div>' },
          { label: '联系人 / 电话', render: (x) => '<div class="cell-main">' + util.esc(x.s.contact || '—') + '</div><div class="cell-sub">' + util.esc(x.s.phone || '') + '</div>' },
          { label: '账期', align: 'num', render: (x) => (x.s.dueDays != null ? x.s.dueDays : 30) + ' 天' },
          { label: '应付余额', align: 'num', render: (x) => { const b = Store.supplierBalance(x.s.id); return '<span class="' + (b > 0 ? 'text-red' : 'muted') + '">' + util.fmtMoney(b) + '</span>'; } },
          { label: '状态', render: (x) => ui.badge(x.s.status) },
          { label: '操作', align: 'actions', render: (x) => '<div class="row-actions">' + ui.actionBtn('编辑', 'edit-entity', { kind: 'suppliers', id: x.s.id }, { icon: 'edit', iconOnly: true }) + ui.actionBtn('删除', 'delete-entity', { kind: 'suppliers', id: x.s.id }, { icon: 'trash', iconOnly: true, danger: true }) + '</div>' }
        ] });
      } else if (state.tab === 'products') {
        const rows = d.products.map((p) => ({ p, stock: Store.totalStock(p.id), attrs: searchAttrs([p.code, p.name, p.spec, p.type, p.category, p.unit, p.barcode, p.status], p.status) }));
        tableHtml = ui.table({ id: 'master-products', rows, rowAttrs: (x) => x.attrs, empty: '还没有商品资料', columns: [
          { label: '商品', render: (x) => '<div class="cell-main">' + util.esc(x.p.name) + '</div><div class="cell-sub">' + util.esc(x.p.code) + (x.p.spec ? ' · ' + util.esc(x.p.spec) : '') + '</div>' },
          { label: '类型', render: (x) => ui.tag(x.p.type, x.p.type === '原材料' ? 'amber' : x.p.type === '成品' ? 'brand' : 'blue') },
          { label: '参考售价', align: 'num', render: (x) => util.fmtMoney(x.p.salePrice || 0) },
          { label: '单位成本', align: 'num', render: (x) => util.fmtMoney(x.p.cost || 0) },
          { label: '库存', align: 'num', render: (x) => '<span class="' + (x.p.safetyStock > 0 && x.stock < x.p.safetyStock ? 'text-red' : '') + '">' + util.fmtNum(x.stock, 2) + '</span> <span class="muted small">' + util.esc(x.p.unit || '') + '</span>' },
          { label: '安全库存', align: 'num', render: (x) => util.fmtNum(x.p.safetyStock || 0, 2) },
          { label: '状态', render: (x) => ui.badge(x.p.status) },
          { label: '操作', align: 'actions', render: (x) => '<div class="row-actions">' + ui.actionBtn('编辑', 'edit-entity', { kind: 'products', id: x.p.id }, { icon: 'edit', iconOnly: true }) + ui.actionBtn('删除', 'delete-entity', { kind: 'products', id: x.p.id }, { icon: 'trash', iconOnly: true, danger: true }) + '</div>' }
        ] });
      } else {
        const rows = d.warehouses.map((w) => {
          let qty = 0, value = 0, kinds = 0;
          d.products.forEach((p) => { const q = Store.stock(p.id, w.id); if (q > 0) { kinds++; qty += q; value += q * (Number(p.cost) || 0); } });
          return { w, kinds, value, attrs: searchAttrs([w.code, w.name, w.location, w.manager, w.phone, w.status], w.status) };
        });
        tableHtml = ui.table({ id: 'master-warehouses', rows, rowAttrs: (x) => x.attrs, empty: '还没有仓库资料', columns: [
          { label: '仓库', render: (x) => '<div class="cell-main">' + util.esc(x.w.name) + '</div><div class="cell-sub">' + util.esc(x.w.code) + '</div>' },
          { label: '位置', render: (x) => util.esc(x.w.location || '—') },
          { label: '负责人 / 电话', render: (x) => '<div>' + util.esc(x.w.manager || '—') + '</div><div class="cell-sub">' + util.esc(x.w.phone || '') + '</div>' },
          { label: '库存品种', align: 'num', render: (x) => x.kinds + ' 种' },
          { label: '库存金额', align: 'num', render: (x) => util.fmtMoney(x.value) },
          { label: '状态', render: (x) => ui.badge(x.w.status) },
          { label: '操作', align: 'actions', render: (x) => '<div class="row-actions">' + ui.actionBtn('编辑', 'edit-entity', { kind: 'warehouses', id: x.w.id }, { icon: 'edit', iconOnly: true }) + ui.actionBtn('删除', 'delete-entity', { kind: 'warehouses', id: x.w.id }, { icon: 'trash', iconOnly: true, danger: true }) + '</div>' }
        ] });
      }

      root.innerHTML = '<div class="page">' + ui.pageHead('基础资料', '统一维护客户、供应商、商品与仓库等主数据，为业务单据提供准确、完整的数据基础。', headerAction) + stats + tabsHtml + ui.card({ body: ui.toolbar(tool('master-' + state.tab)) + tableHtml }) + '</div>';

      ui.bindActs(root, {
        tab: (ds) => { state.tab = ds.tab; refresh(); },
        'new-entity': (ds) => openEntityForm(ds.kind, null),
        'edit-entity': (ds) => openEntityForm(ds.kind, (Store.data[CFG[ds.kind].coll] || []).find((x) => x.id === ds.id)),
        'delete-entity': (ds) => ui.run(async () => { const rec = (Store.data[CFG[ds.kind].coll] || []).find((x) => x.id === ds.id); if (!rec) return; const ok = await ui.confirm({ title: '删除' + CFG[ds.kind].label, message: '确定删除' + CFG[ds.kind].label + '「' + util.esc(rec.name) + '」吗？', confirmText: '删除', danger: true }); if (!ok) return; deleteEntity(ds.kind, ds.id); ui.toast(CFG[ds.kind].label + '已删除', 'success'); refresh(); }),
        'import-entity': (ds) => openImport(ds.kind),
        'export-entity': (ds) => exportEntity(ds.kind)
      });
      ui.activateFilters(root);
    }
  };
})();
