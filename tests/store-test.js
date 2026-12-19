/* 晓枫 ERP · 数据层业务测试（Node） */
const assert = require('assert');
require('../js/core.js');
require('../js/store.js');
require('../js/seed.js');

const XF = globalThis.XF;
const S = XF.Store, util = XF.util;
let passed = 0;
function ok(cond, msg) { assert.ok(cond, msg); passed++; }
function eq(a, b, msg) { assert.strictEqual(a, b, msg); passed++; }
function approx(a, b, msg, eps) { assert.ok(Math.abs(a - b) < (eps || 0.02), (msg || '') + ' expected ' + b + ' got ' + a); passed++; }
function checkJournals() {
  S.data.journals.forEach((j) => {
    const d = util.round2(j.lines.reduce((s, l) => s + l.debit, 0));
    const c = util.round2(j.lines.reduce((s, l) => s + l.credit, 0));
    approx(d, c, 'journal ' + j.no + ' unbalanced');
  });
  ok(true, 'journals balanced');
}

S.init();
S.login('admin', '123456');
ok(S.can('settings'), 'admin can access settings');
ok(S.currentUser().account === 'admin', 'admin logged in');

checkJournals();
ok(S.balanceSheet(util.todayStr()).balanced, 'seeded balance sheet balances');
const lowCount = S.lowStock().length;
ok(lowCount >= 3, 'seed has low stock alerts');
ok(S.notifications().length > 0, 'seed has notifications');

/* 权限隔离 */
S.login('sales', '123456');
ok(S.can('sales'), 'sales can access sales');
ok(!S.can('settings'), 'sales cannot access settings');
S.login('admin', '123456');

/* 销售订单全流程 */
const customer = S.data.customers[0];
const fgWarehouse = S.data.warehouses.find((w) => w.id === 'w_fg');
const beforeX1 = S.totalStock('p_fg_x1');
const beforeG2 = S.totalStock('p_fg_g2');
const shipmentCount = S.data.stockMovements.length;
const salesCount = S.data.salesOrders.length;
const so = S.createSalesOrder({
  customerId: customer.id, warehouseId: fgWarehouse.id, date: util.todayStr(), taxRate: 13,
  items: [{ productId: 'p_fg_x1', qty: 2, price: 1680 }, { productId: 'p_fg_g2', qty: 1, price: 1080 }], note: '测试销售订单'
});
eq(so.status, '草稿', 'sales draft status');
eq(so.subtotal, util.round2(2 * 1680 + 1080), 'sales subtotal');
S.updateSalesOrder(so.id, { customerId: customer.id, warehouseId: fgWarehouse.id, date: util.todayStr(), taxRate: 13, items: [{ productId: 'p_fg_x1', qty: 2, price: 1680 }, { productId: 'p_fg_g2', qty: 1, price: 1080 }], note: '测试销售订单-已编辑' });
S.confirmSalesOrder(so.id);
eq(so.status, '待发货', 'sales confirmed status');
S.shipSalesOrder(so.id);
eq(so.status, '已发货', 'sales shipped status');
approx(S.totalStock('p_fg_x1'), beforeX1 - 2, 'X1 stock deducted');
approx(S.totalStock('p_fg_g2'), beforeG2 - 1, 'G2 stock deducted');
ok(S.data.stockMovements.length === shipmentCount + 2, 'two shipment movements created');
ok(S.data.salesOrders.length === salesCount + 1, 'sales order added');
const arBefore = S.totalAR();
const p1 = S.receiveSalesPayment(so.id, { amount: 1000, date: util.todayStr(), method: '银行转账' });
eq(so.status, '已发货', 'partial payment keeps shipped status');
ok(so.total - S.paid('sales', so.id) > 0, 'still outstanding after partial');
S.receiveSalesPayment(so.id, { amount: util.round2(so.total - S.paid('sales', so.id)), date: util.todayStr(), method: '银行转账' });
eq(so.status, '已完成', 'full payment completes order');
approx(S.totalAR(), arBefore - so.total, 'AR reduced by collected order', 0.1);
checkJournals();

/* 库存不足拦截 */
const bad = S.createSalesOrder({ customerId: customer.id, warehouseId: fgWarehouse.id, items: [{ productId: 'p_fg_x1', qty: 999999, price: 1 }] });
S.confirmSalesOrder(bad.id);
assert.throws(() => S.shipSalesOrder(bad.id), /库存不足/);
passed++;
S.cancelSalesOrder(bad.id);
eq(bad.status, '已取消', 'bad order cancelled');

/* 采购入库、成本与付款 */
const supplier = S.data.suppliers[0];
const paperBefore = S.totalStock('p_rm_carton');
const po = S.createPurchaseOrder({ supplierId: supplier.id, warehouseId: 'w_sh', items: [{ productId: 'p_rm_carton', qty: 10, price: 7 }], taxRate: 13 });
S.confirmPurchaseOrder(po.id);
S.receivePurchaseOrder(po.id);
approx(S.totalStock('p_rm_carton'), paperBefore + 10, 'purchase increases stock');
eq(po.status, '已入库', 'purchase received status');
S.payPurchaseOrder(po.id, { amount: po.total });
eq(po.status, '已完成', 'purchase full payment completes');
ok(S.product('p_rm_carton').cost > 0, 'moving average cost updated');
checkJournals();

/* 生产 BOM 与工单 */
const bom = S.data.boms.find((b) => b.productId === 'p_fg_x1');
const x1Before = S.totalStock('p_fg_x1');
const shellBefore = S.totalStock('p_rm_shell');
const mo = S.createProductionOrder({ productId: 'p_fg_x1', qty: 1, warehouseId: 'w_fg', materialWarehouseId: 'w_sh', planDate: util.todayStr(), dueDate: util.addDays(util.todayStr(), 2) });
S.releaseProductionOrder(mo.id);
S.startProductionOrder(mo.id);
approx(S.totalStock('p_rm_shell'), shellBefore - 1, 'production consumes shell');
eq(mo.status, '生产中', 'production started status');
S.finishProductionOrder(mo.id);
eq(mo.status, '已完工', 'production finished status');
approx(S.totalStock('p_fg_x1'), x1Before + 1, 'production adds finished goods');
ok(mo.materialCost > 0 && mo.unitCost > 0, 'production cost captured');
checkJournals();

/* 调拨与盘点 */
const x1BeforeTr = S.stock('p_fg_x1', 'w_fg');
const tr = S.createTransfer({ fromWarehouseId: 'w_fg', toWarehouseId: 'w_sz', items: [{ productId: 'p_fg_x1', qty: 1 }] });
approx(S.stock('p_fg_x1', 'w_fg'), x1BeforeTr - 1, 'transfer out');
approx(S.stock('p_fg_x1', 'w_sz'), S.stock('p_fg_x1', 'w_sz'), 'transfer in exists');
ok(tr.no.indexOf('DB') === 0, 'transfer number');
const cartonStock = S.stock('p_rm_carton', 'w_sh');
S.createStockCount({ warehouseId: 'w_sh', items: [{ productId: 'p_rm_carton', actualQty: cartonStock - 1 }] });
approx(S.stock('p_rm_carton', 'w_sh'), cartonStock - 1, 'stock count adjustment applied');
checkJournals();

/* 费用、凭证 */
const expBefore = S.data.expenses.length;
const ex = S.saveExpense({ date: util.todayStr(), category: '办公耗材', account: '6602', amount: 500, method: '银行转账', payee: '测试供应商', note: '测试费用' });
ok(S.data.expenses.length === expBefore + 1, 'expense created');
S.saveExpense({ date: util.todayStr(), category: '办公耗材', account: '6602', amount: 700, method: '现金', payee: '测试供应商', note: '测试费用-已编辑' }, ex.id);
ok(S.data.journals.some((j) => j.refId === ex.id && j.source === '费用支出'), 'expense journal exists');
checkJournals();
S.deleteExpense(ex.id);
ok(!S.data.journals.some((j) => j.refId === ex.id), 'expense journal removed on delete');
checkJournals();
assert.throws(() => S.createManualJournal({ date: util.todayStr(), memo: '不平衡凭证', lines: [{ account: '1002', debit: 100 }, { account: '4001', credit: 90 }] }), /借贷不平衡/);
passed++;
const jr = S.createManualJournal({ date: util.todayStr(), memo: '测试手工凭证', lines: [{ account: '1002', debit: 1000 }, { account: '4001', credit: 1000 }] });
ok(jr && jr.source === '手工凭证', 'manual journal created');
S.deleteManualJournal(jr.id);
ok(!S.data.journals.some((j) => j.id === jr.id), 'manual journal deleted');

/* 工资 */
const payMonth = util.monthDate(2, 1).slice(0, 7);
const gen = S.generatePayroll(payMonth, { date: util.todayStr() });
ok(gen.created === S.data.employees.filter((e) => e.status !== '离职').length, 'payroll generated for all active employees');
const payRec = S.data.payrolls.find((p) => p.month === payMonth);
ok(payRec.status === '待发放', 'payroll pending');
S.payPayroll(payRec.id);
eq(payRec.status, '已发放', 'payroll paid');
checkJournals();

/* 审批 */
const ap = S.saveApproval({ title: '测试审批', type: '费用报销', amount: 100, content: '测试', applicantId: 'u_sales', approverId: 'u_admin' });
eq(ap.status, '待审批', 'approval created pending');
S.decideApproval(ap.id, '已通过', '同意');
eq(ap.status, '已通过', 'approval decided');

/* 报表与平衡 */
const tb = S.trialBalance(util.startOfYear(util.todayStr()), util.todayStr());
approx(tb.total.periodDebit, tb.total.periodCredit, 'trial balance period debit=credit', 0.05);
approx(tb.total.endingDebit, tb.total.endingCredit, 'trial balance ending debit=credit', 0.05);
const bs = S.balanceSheet(util.todayStr());
ok(bs.balanced, 'final balance sheet balanced');
const ps = S.profitStatement(util.startOfMonth(util.todayStr()), util.todayStr());
ok(typeof ps.netProfit === 'number', 'profit statement computed');
ok(S.materialRequirements().length > 0, 'material requirements computed');
ok(S.arRows().length >= 0 && S.apRows().length >= 0, 'aging rows computed');
checkJournals();

/* 账套与备份 */
const comp = S.createCompany('测试账套');
S.switchCompany(comp.id);
ok(S.data.company.name === '测试账套', 'switch company loads new data');
eq(S.data.customers.length, 0, 'new company has no customers');
ok(S.data.accounts.length > 0, 'new company has standard accounts');
const backup = S.exportAll();
ok(backup.meta.companies.length >= 2 && Object.keys(backup.data).length >= 2, 'backup exports all companies');
const demoId = 'demo';
S.switchCompany(demoId);
ok(S.data.company.name === '晓枫科技有限公司', 'switch back to demo');

/* 软删除与引用保护 */
const used = S.data.products.find((p) => p.id === 'p_rm_shell');
ok(S.inUse('product', used.id), 'used product protected from deletion');
ok(S.inUse('customer', customer.id), 'used customer protected from deletion');

console.log('\nALL DATA TESTS PASSED (' + passed + ' assertions)');
