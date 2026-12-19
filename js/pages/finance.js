/* 晓枫 ERP · 财务会计 */
(function () {
  'use strict';
  const XF = window.XF, Store = XF.Store, ui = XF.ui, util = XF.util;
  XF.pages = XF.pages || {};
  const today = util.todayStr();
  const state = { tab: 'vouchers', trialFrom: util.startOfYear(today), trialTo: today, profitMonth: today.slice(0, 7), bsDate: today, arMode: 'ar' };

  function refresh() { if (XF.app && XF.app.refresh) XF.app.refresh(); }
  function sourceTone(s) {
    return ({ '手工凭证': 'blue', '销售发货': 'brand', '销售收款': 'green', '采购入库': 'amber', '采购付款': 'purple', '生产领料': 'amber', '生产完工': 'green', '库存盘点': 'gray', '费用支出': 'red', '工资计提': 'blue', '工资发放': 'green', '期初余额': 'gray' })[s] || 'gray';
  }
  function expenseAccountOptions() {
    return Store.data.accounts.filter((a) => a.type === '费用').map((a) => ({ value: a.code, label: a.code + ' ' + a.name }));
  }
  function searchAttrs(parts, status) { return 'data-search="' + util.esc((parts || []).join(' ').toLowerCase()) + '" data-status="' + util.esc(status || '') + '"'; }

  /* ---------- 凭证 ---------- */
  function openVoucherModal() {
    const fid = 'voucher_' + Math.random().toString(36).slice(2, 7);
    const accOpts = '<option value="">选择科目</option>' + Store.data.accounts.map((a) => '<option value="' + util.esc(a.code) + '">' + util.esc(a.code + ' ' + a.name) + '</option>').join('');
    function row() {
      return '<tr><td><select class="select v-account">' + accOpts + '</select></td><td><input class="input v-debit" type="number" min="0" step="0.01"></td><td><input class="input v-credit" type="number" min="0" step="0.01"></td><td><input class="input v-memo" type="text" placeholder="分录摘要"></td><td><button type="button" class="icon-btn line-del" title="移除">' + ui.icon('trash') + '</button></td></tr>';
    }
    const body = '<form id="' + fid + '" class="form" autocomplete="off"><div class="form-error" hidden></div><div class="form-grid">' +
      ui.fieldHtml({ name: 'date', label: '凭证日期', type: 'date', required: true }, util.todayStr(), fid) +
      ui.fieldHtml({ name: 'memo', label: '凭证摘要', type: 'text', required: true, placeholder: '如：支付办公费用' }, '', fid) +
      '</div><div class="line-block"><div class="line-head"><div><div class="line-title">分录</div><div class="line-sub">借方合计必须等于贷方合计；同一行请只填借方或贷方</div></div><button type="button" class="btn btn-sm" data-add-line>' + ui.icon('plus') + '添加分录</button></div>' +
      '<div class="table-wrap"><table class="table line-table"><thead><tr><th style="min-width:200px">会计科目</th><th style="width:130px">借方金额</th><th style="width:130px">贷方金额</th><th>分录摘要</th><th style="width:44px"></th></tr></thead><tbody id="' + fid + '_rows">' + row() + row() + '</tbody></table></div></div>' +
      '<div class="doc-totals"><div><span>借方合计</span><b class="v-debit-total">¥0.00</b></div><div><span>贷方合计</span><b class="v-credit-total">¥0.00</b></div><div class="doc-grand"><span>差额</span><b class="v-diff">¥0.00</b></div></div></form>';
    ui.modal({
      title: '新增记账凭证', size: 'xl', body, closeOnBackdrop: false,
      footer: '<button class="btn" type="button" data-close>取消</button><button class="btn btn-primary" type="submit" form="' + fid + '">保存凭证</button>',
      onMount(modalEl, close) {
        const form = modalEl.querySelector('#' + fid);
        const tbody = modalEl.querySelector('#' + fid + '_rows');
        const errorBox = form.querySelector('.form-error');
        const submitBtn = modalEl.querySelector('button[type="submit"]');
        let busy = false;
        function update() {
          let d = 0, c = 0;
          tbody.querySelectorAll('tr').forEach((tr) => { d += Number(tr.querySelector('.v-debit').value) || 0; c += Number(tr.querySelector('.v-credit').value) || 0; });
          modalEl.querySelector('.v-debit-total').textContent = util.fmtMoney(d); modalEl.querySelector('.v-credit-total').textContent = util.fmtMoney(c);
          const diff = util.round2(d - c); modalEl.querySelector('.v-diff').textContent = util.fmtMoney(diff); modalEl.querySelector('.v-diff').className = 'v-diff ' + (diff === 0 ? 'text-green' : 'text-red');
        }
        tbody.addEventListener('input', update);
        tbody.addEventListener('click', (e) => {
          const del = e.target.closest('.line-del'); if (!del) return;
          const tr = del.closest('tr');
          if (tbody.querySelectorAll('tr').length > 2) tr.remove();
          else { tr.querySelector('.v-account').value = ''; tr.querySelector('.v-debit').value = ''; tr.querySelector('.v-credit').value = ''; tr.querySelector('.v-memo').value = ''; }
          update();
        });
        modalEl.querySelector('[data-add-line]').addEventListener('click', () => { tbody.insertAdjacentHTML('beforeend', row()); update(); });
        form.addEventListener('submit', async (e) => {
          e.preventDefault(); if (busy) return; errorBox.hidden = true; if (!form.reportValidity()) return;
          const main = ui.readForm(form);
          const lines = []; let bad = '';
          tbody.querySelectorAll('tr').forEach((tr) => {
            const acct = tr.querySelector('.v-account').value;
            const debit = Number(tr.querySelector('.v-debit').value) || 0;
            const credit = Number(tr.querySelector('.v-credit').value) || 0;
            if (!acct && !debit && !credit) return;
            if (!acct) { bad = '存在未选择会计科目的分录'; return; }
            if (debit < 0 || credit < 0) { bad = '金额不能为负数'; return; }
            if (debit > 0 && credit > 0) { bad = '同一分录行只能填写借方或贷方'; return; }
            if (!debit && !credit) return;
            lines.push({ account: acct, debit, credit, memo: tr.querySelector('.v-memo').value });
          });
          if (bad) { errorBox.textContent = bad; errorBox.hidden = false; return; }
          if (lines.length < 2) { errorBox.textContent = '请至少填写两条有效分录'; errorBox.hidden = false; return; }
          const ds = util.round2(lines.reduce((s, l) => s + l.debit, 0)), cs = util.round2(lines.reduce((s, l) => s + l.credit, 0));
          if (Math.abs(ds - cs) > 0.01) { errorBox.textContent = '借贷不平衡：借方 ' + util.fmtMoney(ds) + '，贷方 ' + util.fmtMoney(cs); errorBox.hidden = false; return; }
          if (ds <= 0) { errorBox.textContent = '凭证金额必须大于 0'; errorBox.hidden = false; return; }
          busy = true; const oldText = submitBtn.textContent; submitBtn.disabled = true; submitBtn.textContent = '保存中…';
          try { const saved = Store.createManualJournal({ date: main.date, memo: main.memo, lines }); close(); ui.toast('凭证 ' + saved.no + ' 已保存', 'success'); refresh(); }
          catch (err) { busy = false; submitBtn.disabled = false; submitBtn.textContent = oldText; errorBox.textContent = err && err.message ? err.message : '保存失败'; errorBox.hidden = false; ui.toast(err && err.message ? err.message : '保存失败', 'error'); }
        });
        update();
      }
    });
  }

  function openVoucherDetail(id) {
    const j = Store.data.journals.find((x) => x.id === id);
    if (!j) { ui.toast('凭证不存在', 'error'); return; }
    const rows = j.lines.map((l) => { const a = Store.account(l.account) || {}; return '<tr><td>' + util.esc(l.account) + '</td><td>' + util.esc(a.name || '') + '</td><td class="num">' + util.fmtMoney(l.debit) + '</td><td class="num">' + util.fmtMoney(l.credit) + '</td><td>' + util.esc(l.memo || '') + '</td></tr>'; }).join('');
    ui.modal({
      title: '凭证详情 · ' + j.no, size: 'lg',
      body: '<div class="detail-grid"><div><span>日期</span><b>' + util.esc(j.date) + '</b></div><div><span>来源</span><b>' + util.esc(j.source) + '</b></div><div><span>摘要</span><b>' + util.esc(j.memo || '') + '</b></div><div><span>制单</span><b>' + util.esc(j.createdBy || '系统') + '</b></div></div>' +
        '<div class="table-wrap" style="margin-top:14px"><table class="table"><thead><tr><th>科目编码</th><th>科目名称</th><th class="num">借方</th><th class="num">贷方</th><th>分录摘要</th></tr></thead><tbody>' + rows + '</tbody></table></div>',
      footer: '<button class="btn" data-close>关闭</button>'
    });
  }

  /* ---------- 收付款 ---------- */
  function openPaymentPicker(type) {
    const isSales = type === 'sales';
    const orders = isSales
      ? Store.data.salesOrders.filter((o) => o.status === '已发货' && Store.outstanding('sales', o) > 0)
      : Store.data.purchaseOrders.filter((o) => o.status === '已入库' && Store.outstanding('purchase', o) > 0);
    if (!orders.length) { ui.toast(isSales ? '暂无可收款的已发货销售订单' : '暂无可付款的已入库采购订单', 'info'); return; }
    const options = orders.map((o) => ({ value: o.id, label: o.no + ' · ' + Store.nameOf(isSales ? 'customer' : 'supplier', isSales ? o.customerId : o.supplierId) + ' · 未' + (isSales ? '收' : '付') + ' ' + util.fmtMoney(Store.outstanding(type, o)) }));
    const first = orders[0];
    ui.openForm({
      title: isSales ? '登记销售收款' : '登记采购付款', size: 'md', submitText: isSales ? '确认收款' : '确认付款',
      extraHtml: '<div class="doc-summary" id="pay-picker-summary"></div>',
      fields: [
        { name: 'orderId', label: isSales ? '销售订单' : '采购订单', type: 'select', required: true, options, span: 'full' },
        { name: 'amount', label: isSales ? '收款金额' : '付款金额', type: 'number', required: true, min: 0.01, step: 0.01 },
        { name: 'date', label: '日期', type: 'date', required: true },
        { name: 'method', label: '方式', type: 'select', required: true, options: XF.PAY_METHODS },
        { name: 'note', label: '备注', type: 'text', span: 'full' }
      ],
      values: { orderId: first.id, amount: Store.outstanding(type, first), date: util.todayStr(), method: '银行转账', note: '' },
      onMount(form) {
        const sel = form.querySelector('select[name="orderId"]');
        const amount = form.querySelector('input[name="amount"]');
        const summary = form.querySelector('#pay-picker-summary');
        function update() {
          const o = orders.find((x) => x.id === sel.value); if (!o) return;
          const paid = Store.paid(type, o.id), out = Store.outstanding(type, o);
          summary.innerHTML = '<div><span>' + (isSales ? '客户' : '供应商') + '</span><b>' + util.esc(Store.nameOf(isSales ? 'customer' : 'supplier', isSales ? o.customerId : o.supplierId)) + '</b></div><div><span>订单金额</span><b>' + util.fmtMoney(o.total) + '</b></div><div><span>已' + (isSales ? '收' : '付') + '</span><b>' + util.fmtMoney(paid) + '</b></div><div><span>未' + (isSales ? '收' : '付') + '</span><b class="text-red">' + util.fmtMoney(out) + '</b></div>';
          amount.value = out;
        }
        sel.addEventListener('change', update); update();
      },
      onSubmit(v) {
        if (isSales) Store.receiveSalesPayment(v.orderId, { amount: v.amount, date: v.date, method: v.method, note: v.note });
        else Store.payPurchaseOrder(v.orderId, { amount: v.amount, date: v.date, method: v.method, note: v.note });
        ui.toast((isSales ? '收款' : '付款') + ' ' + util.fmtMoney(v.amount) + ' 已登记', 'success');
        refresh();
      }
    });
  }

  /* ---------- 费用 ---------- */
  function openExpenseForm(existing) {
    const accounts = expenseAccountOptions();
    ui.openForm({
      title: existing ? '编辑费用' : '新增费用', size: 'md',
      fields: [
        { name: 'date', label: '费用日期', type: 'date', required: true },
        { name: 'category', label: '费用类别', type: 'select', required: true, options: XF.EXPENSE_CATEGORIES },
        { name: 'account', label: '费用科目', type: 'select', required: true, options: accounts },
        { name: 'amount', label: '金额', type: 'number', required: true, min: 0.01, step: 0.01 },
        { name: 'method', label: '支付方式', type: 'select', required: true, options: XF.PAY_METHODS },
        { name: 'payee', label: '收款方', type: 'text' },
        { name: 'note', label: '备注', type: 'textarea', rows: 2, span: 'full' }
      ],
      values: existing ? { date: existing.date, category: existing.category, account: existing.account, amount: existing.amount, method: existing.method, payee: existing.payee, note: existing.note } : { date: util.todayStr(), category: '办公耗材', account: '6602', amount: '', method: '银行转账', payee: '', note: '' },
      onSubmit(v) { const saved = Store.saveExpense(v, existing ? existing.id : null); ui.toast('费用 ' + saved.no + ' 已保存', 'success'); refresh(); }
    });
  }

  /* ---------- 工具 ---------- */
  function sortedJournals() {
    return Store.data.journals.map((j, i) => ({ j, i })).sort((a, b) => b.j.date.localeCompare(a.j.date) || b.i - a.i).map((x) => x.j);
  }
  function bsTable(rows, totalLabel, total) {
    return '<table class="table report-table"><thead><tr><th>项目</th><th class="num">金额</th></tr></thead><tbody>' + rows.map((r) => '<tr><td>' + util.esc(r.name) + '</td><td class="num">' + util.fmtMoney(r.amount) + '</td></tr>').join('') + '</tbody><tfoot><tr><td>' + util.esc(totalLabel) + '</td><td class="num">' + util.fmtMoney(total) + '</td></tr></tfoot></table>';
  }

  /* ---------- 页面 ---------- */
  XF.pages.finance = {
    render(root) {
      const d = Store.data;
      const todayStr = util.todayStr();
      const monthStart = util.startOfMonth(todayStr), monthEnd = util.endOfMonth(todayStr);
      const psNow = Store.profitStatement(monthStart, monthEnd);
      const margin = psNow.revenue ? psNow.netProfit / psNow.revenue * 100 : 0;
      const stats = ui.stats([
        { label: '本月营业收入', value: util.fmtMoney(psNow.revenue, 0), foot: '<span class="muted">不含税 · 按凭证汇总</span>', icon: 'trendUp', tone: 'brand' },
        { label: '本月净利润', value: util.fmtMoney(psNow.netProfit, 0), foot: '<span class="muted">净利率 ' + util.fmtPct(margin) + '</span>', icon: 'finance', tone: 'green' },
        { label: '应收账款', value: util.fmtMoney(Store.totalAR(), 0), foot: '<span class="' + (Store.overdueAR() > 0 ? 'text-red' : 'muted') + '">逾期 ' + util.fmtMoney(Store.overdueAR(), 0) + '</span>', icon: 'receipt', tone: 'amber' },
        { label: '应付账款', value: util.fmtMoney(Store.totalAP(), 0), foot: '<span class="muted">' + Store.apRows().length + ' 笔待付</span>', icon: 'wallet', tone: 'purple' }
      ]);

      const headerAction = state.tab === 'vouchers' ? '<button class="btn btn-primary" data-act="new-voucher">' + ui.icon('plus') + '新增凭证</button>'
        : state.tab === 'payments' ? '<button class="btn" data-act="pick-receipt">' + ui.icon('wallet') + '登记收款</button><button class="btn btn-primary" data-act="pick-payment">' + ui.icon('wallet') + '登记付款</button>'
          : state.tab === 'expenses' ? '<button class="btn btn-primary" data-act="new-expense">' + ui.icon('plus') + '新增费用</button>'
            : '';

      const tabsHtml = ui.tabs([
        { id: 'vouchers', label: '记账凭证', count: d.journals.length },
        { id: 'trial', label: '科目余额表' },
        { id: 'profit', label: '利润表' },
        { id: 'balance', label: '资产负债表' },
        { id: 'arap', label: '应收应付', count: Store.arRows().length + Store.apRows().length },
        { id: 'payments', label: '收付款记录', count: d.payments.length },
        { id: 'expenses', label: '费用支出', count: d.expenses.length }
      ], state.tab);

      let content = '';
      if (state.tab === 'vouchers') {
        const journals = sortedJournals();
        const sources = util.uniq(journals.map((j) => j.source));
        const rows = journals.map((j) => ({ j, attrs: searchAttrs([j.no, j.date, j.memo, j.source, j.createdBy], j.source) }));
        const columns = [
          { label: '凭证号 / 日期', render: (x) => '<div class="cell-main">' + util.esc(x.j.no) + '</div><div class="cell-sub">' + util.esc(x.j.date) + '</div>' },
          { label: '摘要', render: (x) => '<div class="cell-main">' + util.esc(x.j.memo || '—') + '</div>' },
          { label: '来源', render: (x) => ui.tag(x.j.source, sourceTone(x.j.source)) },
          { label: '借方合计', align: 'num', render: (x) => util.fmtMoney(x.j.lines.reduce((s, l) => s + l.debit, 0)) },
          { label: '贷方合计', align: 'num', render: (x) => util.fmtMoney(x.j.lines.reduce((s, l) => s + l.credit, 0)) },
          { label: '制单', render: (x) => util.esc(x.j.createdBy || '系统') },
          { label: '操作', align: 'actions', render: (x) => '<div class="row-actions">' + ui.actionBtn('查看', 'view-voucher', { id: x.j.id }, { icon: 'eye', iconOnly: true }) + (x.j.source === '手工凭证' ? ui.actionBtn('删除', 'delete-voucher', { id: x.j.id }, { icon: 'trash', iconOnly: true, danger: true }) : '') + '</div>' }
        ];
        content = ui.card({ body: ui.toolbar(ui.filterInput('voucher-table', '搜索凭证号、日期、摘要…') + ui.filterSelect('voucher-table', sources, '全部来源') + '<span class="spacer"></span><button class="btn" data-act="export-vouchers">' + ui.icon('download') + '导出</button>') + ui.table({ id: 'voucher-table', columns, rows, rowAttrs: (x) => x.attrs, empty: '还没有凭证' }) });
      } else if (state.tab === 'trial') {
        const tb = Store.trialBalance(state.trialFrom, state.trialTo);
        const rowsHtml = tb.rows.map((r) => '<tr data-search="' + util.esc((r.code + ' ' + r.name + ' ' + r.type).toLowerCase()) + '"><td>' + util.esc(r.code) + '</td><td>' + util.esc(r.name) + '</td><td>' + util.esc(r.type) + '</td><td class="num">' + util.fmtMoney(r.openingDebit) + '</td><td class="num">' + util.fmtMoney(r.openingCredit) + '</td><td class="num">' + util.fmtMoney(r.periodDebit) + '</td><td class="num">' + util.fmtMoney(r.periodCredit) + '</td><td class="num">' + util.fmtMoney(r.endingDebit) + '</td><td class="num">' + util.fmtMoney(r.endingCredit) + '</td></tr>').join('');
        const t = tb.total;
        content = ui.card({ body: ui.toolbar('<label class="inline-label">期间</label><input class="input input-date" type="date" id="trial-from" value="' + util.esc(state.trialFrom) + '"><span class="muted">至</span><input class="input input-date" type="date" id="trial-to" value="' + util.esc(state.trialTo) + '"><button class="btn btn-primary btn-sm" data-act="query-trial">查询</button>' + ui.filterInput('trial-table', '搜索科目…') + '<span class="spacer"></span><button class="btn" data-act="export-trial">' + ui.icon('download') + '导出</button>') +
          '<div class="table-wrap"><table class="table report-table" id="trial-table"><thead><tr><th>科目编码</th><th>科目名称</th><th>类型</th><th class="num">期初借方</th><th class="num">期初贷方</th><th class="num">本期借方</th><th class="num">本期贷方</th><th class="num">期末借方</th><th class="num">期末贷方</th></tr></thead><tbody>' + rowsHtml + '</tbody><tfoot><tr><td colspan="3">合计</td><td class="num">' + util.fmtMoney(t.openingDebit) + '</td><td class="num">' + util.fmtMoney(t.openingCredit) + '</td><td class="num">' + util.fmtMoney(t.periodDebit) + '</td><td class="num">' + util.fmtMoney(t.periodCredit) + '</td><td class="num">' + util.fmtMoney(t.endingDebit) + '</td><td class="num">' + util.fmtMoney(t.endingCredit) + '</td></tr></tfoot></table></div>' +
          '<div class="report-note">期初余额为查询起始日前累计余额；期末余额 = 期初 + 本期借方 − 本期贷方。' + (Math.abs(t.periodDebit - t.periodCredit) < 0.05 && Math.abs(t.endingDebit - t.endingCredit) < 0.05 ? '<span class="text-green"> 借贷平衡</span>' : '<span class="text-red"> 借贷不平衡</span>') + '</div>' });
      } else if (state.tab === 'profit') {
        const m = state.profitMonth || todayStr.slice(0, 7);
        const mStart = m + '-01', mEnd = util.endOfMonth(mStart), yStart = util.startOfYear(mStart);
        const cur = Store.profitStatement(mStart, mEnd), ytd = Store.profitStatement(yStart, mEnd);
        const expNames = util.uniq(cur.expenseRows.concat(ytd.expenseRows).map((r) => r.code)).map((code) => ({ code, name: (Store.account(code) || {}).name || code }));
        const getExp = (rows, code) => (rows.expenseRows.find((x) => x.code === code) || {}).amount || 0;
        const rowsHtml = [
          '<tr class="report-strong"><td>一、营业收入</td><td class="num">' + util.fmtMoney(cur.revenue) + '</td><td class="num">' + util.fmtMoney(ytd.revenue) + '</td></tr>',
          '<tr><td>减：营业成本</td><td class="num">' + util.fmtMoney(cur.cost) + '</td><td class="num">' + util.fmtMoney(ytd.cost) + '</td></tr>',
          '<tr class="report-sub"><td>毛利润</td><td class="num">' + util.fmtMoney(cur.grossProfit) + '</td><td class="num">' + util.fmtMoney(ytd.grossProfit) + '</td></tr>',
          '<tr><td>减：期间费用</td><td class="num">' + util.fmtMoney(cur.expenses) + '</td><td class="num">' + util.fmtMoney(ytd.expenses) + '</td></tr>',
          ...expNames.map((e) => '<tr class="report-indent"><td>' + util.esc(e.name) + '</td><td class="num">' + util.fmtMoney(getExp(cur, e.code)) + '</td><td class="num">' + util.fmtMoney(getExp(ytd, e.code)) + '</td></tr>'),
          '<tr class="report-strong"><td>二、营业利润</td><td class="num">' + util.fmtMoney(cur.netProfit) + '</td><td class="num">' + util.fmtMoney(ytd.netProfit) + '</td></tr>',
          '<tr><td>加：营业外收入</td><td class="num">—</td><td class="num">—</td></tr>',
          '<tr><td>减：营业外支出</td><td class="num">—</td><td class="num">—</td></tr>',
          '<tr><td>三、利润总额</td><td class="num">' + util.fmtMoney(cur.netProfit) + '</td><td class="num">' + util.fmtMoney(ytd.netProfit) + '</td></tr>',
          '<tr><td>减：所得税费用</td><td class="num">—</td><td class="num">—</td></tr>',
          '<tr class="report-total"><td>四、净利润</td><td class="num">' + util.fmtMoney(cur.netProfit) + '</td><td class="num">' + util.fmtMoney(ytd.netProfit) + '</td></tr>'
        ].join('');
        content = ui.card({ body: ui.toolbar('<label class="inline-label">月份</label><input class="input input-date" type="month" id="profit-month" value="' + util.esc(m) + '"><button class="btn btn-primary btn-sm" data-act="query-profit">查询</button><span class="spacer"></span><button class="btn" data-act="export-profit">' + ui.icon('download') + '导出</button>') +
          '<div class="report-meta"><span>期间：' + util.esc(m) + '</span><span>本年累计：' + util.esc(yStart) + ' 至 ' + util.esc(mEnd) + '</span><span>毛利率 ' + util.fmtPct(cur.revenue ? cur.grossProfit / cur.revenue * 100 : 0) + '</span><span>净利率 ' + util.fmtPct(cur.revenue ? cur.netProfit / cur.revenue * 100 : 0) + '</span></div>' +
          '<div class="table-wrap"><table class="table report-table"><thead><tr><th>项目</th><th class="num">本月金额</th><th class="num">本年累计</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>' +
          '<div class="report-note">按凭证数据自动汇总，未计提企业所得税；工资按应发数计提。营业外收支与所得税费用暂未启用。</div>' });
      } else if (state.tab === 'balance') {
        const bs = Store.balanceSheet(state.bsDate || todayStr);
        const equityRows = bs.equity.slice();
        if (Math.abs(bs.profit) > 0.001) equityRows.push({ code: '', name: '本年利润', amount: bs.profit });
        const left = '<div class="bs-head"><h3>资产</h3><span>截至 ' + util.esc(state.bsDate || todayStr) + '</span></div>' + bsTable(bs.assets, '资产总计', bs.totalAssets);
        const right = '<div class="bs-head"><h3>负债和所有者权益</h3><span>金额单位：人民币元</span></div>' +
          '<div class="bs-sub">负债</div>' + bsTable(bs.liabilities, '负债合计', bs.totalLiabilities) +
          '<div class="bs-sub" style="margin-top:18px">所有者权益</div>' + bsTable(equityRows, '所有者权益合计', bs.totalEquity) +
          '<div class="bs-total-eq">负债和所有者权益总计 <b>' + util.fmtMoney(bs.totalLiabEquity) + '</b></div>';
        content = ui.toolbar('<label class="inline-label">资产负债表日</label><input class="input input-date" type="date" id="bs-date" value="' + util.esc(state.bsDate || todayStr) + '"><button class="btn btn-primary btn-sm" data-act="query-bs">查询</button><span class="spacer"></span><span class="' + (bs.balanced ? 'text-green' : 'text-red') + '">' + (bs.balanced ? ui.icon('check') + ' 资产 = 负债 + 所有者权益，平衡校验通过' : ui.icon('alert') + ' 报表不平衡，请检查凭证') + '</span>') +
          '<div class="grid grid-2">' + ui.card({ body: left }) + ui.card({ body: right }) + '</div>';
      } else if (state.tab === 'arap') {
        const isAR = state.arMode !== 'ap';
        const rowsRaw = isAR ? Store.arRows() : Store.apRows();
        const buckets = ['未到期', '1-30天', '31-60天', '61-90天', '90天以上'];
        const bucketSum = {}; buckets.forEach((b) => { bucketSum[b] = 0; });
        rowsRaw.forEach((r) => { bucketSum[r.bucket] = util.round2((bucketSum[r.bucket] || 0) + r.outstanding); });
        const totalOut = util.round2(rowsRaw.reduce((s, r) => s + r.outstanding, 0));
        const aging = '<div class="aging-bar"><div class="aging-total"><span>' + (isAR ? '应收' : '应付') + '余额</span><b>' + util.fmtMoney(totalOut) + '</b></div>' + buckets.map((b) => '<div class="aging-item"><span>' + b + '</span><b>' + util.fmtMoney(bucketSum[b]) + '</b></div>').join('') + '</div>';
        const rows = rowsRaw.map((r) => Object.assign({}, r, { attrs: searchAttrs([isAR ? (r.customer ? r.customer.name : '') : (r.supplier ? r.supplier.name : ''), r.order.no, r.bucket, r.order.date], r.bucket) }));
        const columns = [
          { label: isAR ? '客户' : '供应商', render: (r) => '<div class="cell-main">' + util.esc(isAR ? (r.customer ? r.customer.name : '') : (r.supplier ? r.supplier.name : '')) + '</div><div class="cell-sub">' + util.esc(r.order.no) + ' · ' + util.esc(r.order.date) + '</div>' },
          { label: '到期日', render: (r) => util.esc(r.dueDate) },
          { label: '逾期', render: (r) => r.overdueDays > 0 ? '<span class="text-red">' + r.overdueDays + ' 天</span>' : '<span class="muted">—</span>' },
          { label: '单据金额', align: 'num', render: (r) => util.fmtMoney(r.total) },
          { label: isAR ? '已收' : '已付', align: 'num', render: (r) => util.fmtMoney(r.paid) },
          { label: isAR ? '未收' : '未付', align: 'num', render: (r) => '<b class="text-red">' + util.fmtMoney(r.outstanding) + '</b>' },
          { label: '账龄', render: (r) => ui.badge(r.bucket) }
        ];
        content = ui.card({ body: ui.toolbar('<div class="segmented"><button class="seg-btn' + (isAR ? ' active' : '') + '" data-act="ar-mode" data-mode="ar">应收</button><button class="seg-btn' + (!isAR ? ' active' : '') + '" data-act="ar-mode" data-mode="ap">应付</button></div>' + ui.filterInput('arap-table', '搜索客户、供应商、订单…') + ui.filterSelect('arap-table', buckets, '全部账龄') + '<span class="spacer"></span><button class="btn" data-act="export-arap">' + ui.icon('download') + '导出</button>') + aging + ui.table({ id: 'arap-table', columns, rows, rowAttrs: (r) => r.attrs, empty: isAR ? '没有未结清的应收账款' : '没有未结清的应付账款' }) });
      } else if (state.tab === 'payments') {
        const rows = d.payments.slice().reverse().map((p) => ({ p, attrs: searchAttrs([p.no, p.date, p.orderType === 'sales' ? '销售收款' : '采购付款', Store.nameOf(p.partyType, p.partyId), p.method, p.note, (p.orderType === 'sales' ? 'XS' : 'CG')], p.orderType === 'sales' ? '销售收款' : '采购付款') }));
        const columns = [
          { label: '编号 / 日期', render: (x) => '<div class="cell-main">' + util.esc(x.p.no) + '</div><div class="cell-sub">' + util.esc(x.p.date) + '</div>' },
          { label: '类型', render: (x) => ui.tag(x.p.orderType === 'sales' ? '销售收款' : '采购付款', x.p.orderType === 'sales' ? 'green' : 'amber') },
          { label: '往来单位', render: (x) => util.esc(Store.nameOf(x.p.partyType, x.p.partyId)) },
          { label: '关联订单', render: (x) => { const o = (x.p.orderType === 'sales' ? d.salesOrders : d.purchaseOrders).find((y) => y.id === x.p.orderId); return util.esc(o ? o.no : '—'); } },
          { label: '金额', align: 'num', render: (x) => '<b>' + util.fmtMoney(x.p.amount) + '</b>' },
          { label: '方式', render: (x) => util.esc(x.p.method) },
          { label: '备注', render: (x) => '<div class="clamp" title="' + util.esc(x.p.note) + '">' + util.esc(x.p.note || '—') + '</div>' }
        ];
        content = ui.card({ body: ui.toolbar(ui.filterInput('payments-table', '搜索编号、往来单位、备注…') + ui.filterSelect('payments-table', ['销售收款', '采购付款'], '全部类型') + '<span class="spacer"></span><button class="btn" data-act="export-payments">' + ui.icon('download') + '导出</button>') + ui.table({ id: 'payments-table', columns, rows, rowAttrs: (x) => x.attrs, empty: '还没有收付款记录' }) });
      } else {
        const rows = d.expenses.slice().reverse().map((e) => ({ e, attrs: searchAttrs([e.no, e.date, e.category, e.payee, e.method, e.note, (Store.account(e.account) || {}).name], e.category) }));
        const columns = [
          { label: '费用单号 / 日期', render: (x) => '<div class="cell-main">' + util.esc(x.e.no) + '</div><div class="cell-sub">' + util.esc(x.e.date) + '</div>' },
          { label: '费用类别', render: (x) => ui.tag(x.e.category, 'amber') },
          { label: '费用科目', render: (x) => util.esc(((Store.account(x.e.account) || {}).name) || x.e.account) },
          { label: '收款方', render: (x) => util.esc(x.e.payee || '—') },
          { label: '金额', align: 'num', render: (x) => '<b>' + util.fmtMoney(x.e.amount) + '</b>' },
          { label: '支付方式', render: (x) => util.esc(x.e.method) },
          { label: '备注', render: (x) => '<div class="clamp" title="' + util.esc(x.e.note) + '">' + util.esc(x.e.note || '—') + '</div>' },
          { label: '操作', align: 'actions', render: (x) => '<div class="row-actions">' + ui.actionBtn('编辑', 'edit-expense', { id: x.e.id }, { icon: 'edit', iconOnly: true }) + ui.actionBtn('删除', 'delete-expense', { id: x.e.id }, { icon: 'trash', iconOnly: true, danger: true }) + '</div>' }
        ];
        content = ui.card({ body: ui.toolbar(ui.filterInput('expenses-table', '搜索类别、收款方、备注…') + ui.filterSelect('expenses-table', XF.EXPENSE_CATEGORIES, '全部类别') + '<span class="spacer"></span><button class="btn" data-act="export-expenses">' + ui.icon('download') + '导出</button>') + ui.table({ id: 'expenses-table', columns, rows, rowAttrs: (x) => x.attrs, empty: '还没有费用记录' }) });
      }

      root.innerHTML = '<div class="page">' + ui.pageHead('财务会计', '凭证、账簿、报表、应收应付与费用支出，业财一体，随时掌握经营成果。', headerAction) + stats + tabsHtml + content + '</div>';

      const findVoucher = (id) => d.journals.find((j) => j.id === id);
      ui.bindActs(root, {
        tab: (ds) => { state.tab = ds.tab; refresh(); },
        'new-voucher': openVoucherModal,
        'view-voucher': (ds) => openVoucherDetail(ds.id),
        'delete-voucher': (ds) => ui.run(async () => {
          const j = findVoucher(ds.id); if (!j) return;
          const ok = await ui.confirm({ title: '删除凭证', message: '确定删除手工凭证 ' + util.esc(j.no) + ' 吗？系统自动生成的凭证不可在此删除。', confirmText: '删除', danger: true });
          if (!ok) return;
          Store.deleteManualJournal(j.id); ui.toast('凭证已删除', 'success'); refresh();
        }),
        'query-trial': () => {
          const f = root.querySelector('#trial-from'), t = root.querySelector('#trial-to');
          if (f && t) { state.trialFrom = f.value; state.trialTo = t.value; refresh(); }
        },
        'query-profit': () => { const m = root.querySelector('#profit-month'); if (m && m.value) { state.profitMonth = m.value; refresh(); } },
        'query-bs': () => { const dInput = root.querySelector('#bs-date'); if (dInput && dInput.value) { state.bsDate = dInput.value; refresh(); } },
        'ar-mode': (ds) => { state.arMode = ds.mode; refresh(); },
        'pick-receipt': () => openPaymentPicker('sales'),
        'pick-payment': () => openPaymentPicker('purchase'),
        'new-expense': () => openExpenseForm(null),
        'edit-expense': (ds) => { const e = d.expenses.find((x) => x.id === ds.id); if (e) openExpenseForm(e); },
        'delete-expense': (ds) => ui.run(async () => {
          const e = d.expenses.find((x) => x.id === ds.id); if (!e) return;
          const ok = await ui.confirm({ title: '删除费用', message: '确定删除费用 ' + util.esc(e.no) + '（' + util.fmtMoney(e.amount) + '）吗？对应凭证也会同步删除。', confirmText: '删除', danger: true });
          if (!ok) return;
          Store.deleteExpense(e.id); ui.toast('费用已删除', 'success'); refresh();
        }),
        'export-vouchers': () => ui.exportCSV('记账凭证', ['凭证号', '日期', '摘要', '来源', '借方合计', '贷方合计', '制单'], sortedJournals().map((j) => [j.no, j.date, j.memo, j.source, j.lines.reduce((s, l) => s + l.debit, 0), j.lines.reduce((s, l) => s + l.credit, 0), j.createdBy])),
        'export-trial': () => {
          const tb = Store.trialBalance(state.trialFrom, state.trialTo);
          ui.exportCSV('科目余额表', ['科目编码', '科目名称', '类型', '期初借方', '期初贷方', '本期借方', '本期贷方', '期末借方', '期末贷方'], tb.rows.map((r) => [r.code, r.name, r.type, r.openingDebit, r.openingCredit, r.periodDebit, r.periodCredit, r.endingDebit, r.endingCredit]));
        },
        'export-profit': () => {
          const m = state.profitMonth || todayStr.slice(0, 7);
          const mStart = m + '-01', mEnd = util.endOfMonth(mStart), yStart = util.startOfYear(mStart);
          const cur = Store.profitStatement(mStart, mEnd), ytd = Store.profitStatement(yStart, mEnd);
          ui.exportCSV('利润表', ['项目', '本月金额', '本年累计'], [['营业收入', cur.revenue, ytd.revenue], ['营业成本', cur.cost, ytd.cost], ['毛利润', cur.grossProfit, ytd.grossProfit], ['期间费用', cur.expenses, ytd.expenses]].concat(cur.expenseRows.map((e) => [e.name, e.amount, (ytd.expenseRows.find((x) => x.code === e.code) || {}).amount || 0])).concat([['净利润', cur.netProfit, ytd.netProfit]]));
        },
        'export-arap': () => {
          const isAR = state.arMode !== 'ap'; const rows = isAR ? Store.arRows() : Store.apRows();
          ui.exportCSV(isAR ? '应收账龄' : '应付账龄', ['往来单位', '单号', '日期', '到期日', '逾期天数', '单据金额', '已收付', '未收付', '账龄'], rows.map((r) => [isAR ? (r.customer ? r.customer.name : '') : (r.supplier ? r.supplier.name : ''), r.order.no, r.order.date, r.dueDate, r.overdueDays, r.total, r.paid, r.outstanding, r.bucket]));
        },
        'export-payments': () => ui.exportCSV('收付款记录', ['编号', '日期', '类型', '往来单位', '订单号', '金额', '方式', '备注'], d.payments.map((p) => { const o = (p.orderType === 'sales' ? d.salesOrders : d.purchaseOrders).find((y) => y.id === p.orderId); return [p.no, p.date, p.orderType === 'sales' ? '销售收款' : '采购付款', Store.nameOf(p.partyType, p.partyId), o ? o.no : '', p.amount, p.method, p.note]; })),
        'export-expenses': () => ui.exportCSV('费用支出', ['单号', '日期', '类别', '科目', '收款方', '金额', '方式', '备注'], d.expenses.map((e) => [e.no, e.date, e.category, (Store.account(e.account) || {}).name, e.payee, e.amount, e.method, e.note]))
      });
      ui.activateFilters(root);
    }
  };
})();
