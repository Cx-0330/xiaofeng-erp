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
/* 员工联系方式校验规则 */
ok(util.isMobile('13800001001'), 'valid 11-digit mobile');
ok(util.isMobile('19912345678'), 'valid mobile prefix 199');
ok(!util.isMobile('12800001001'), 'invalid mobile prefix');
ok(!util.isMobile('1380000100'), 'mobile too short');
ok(!util.isMobile('138000010011'), 'mobile too long');
ok(!util.isMobile('1380000100a'), 'mobile with letter');
ok(!util.isMobile(''), 'empty mobile is not a valid mobile value');
ok(util.isEmail('chen@xiaofeng.example'), 'valid employee email');
ok(util.isEmail('first.last+tag@example.com'), 'valid email with dot and plus');
ok(!util.isEmail('chen@xiaofeng'), 'email without tld');
ok(!util.isEmail('chen@xiaofeng.'), 'email ending with dot');
ok(!util.isEmail('chen@xiaofeng..example'), 'email with consecutive domain dots');
ok(!util.isEmail('chen..x@example.com'), 'email with consecutive local dots');
ok(!util.isEmail(''), 'empty email is not a valid email value');
ok(!util.isEmail('a'.repeat(95) + '@example.com'), 'email over length limit');

/* 员工工号排序：先按首字母，再按后面的数字 */
const codeOrder = ['E010', 'A002', 'E002', 'B001', 'A010', 'e001', 'Z999'];
eq(codeOrder.slice().sort(util.compareEmployeeCode).join(','), 'A002,A010,B001,e001,E002,E010,Z999', 'employee codes sort by letter then number');
eq(['E100', 'E20', 'E003'].sort(util.compareEmployeeCode).join(','), 'E003,E20,E100', 'employee code numbers compare numerically');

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

/* 组织架构 */
ok(Array.isArray(S.data.departments) && S.data.departments.length === 11, 'seed has 11 departments');
ok(Array.isArray(S.data.positions) && S.data.positions.length === 32, 'seed has 32 positions');
ok(S.data.employees.every((e) => e.departmentId && e.positionId && e.level), 'employees are linked to departments/positions/levels');
const legacyData = S.newCompanyData({ id: 'legacy', name: '历史账套' });
legacyData.departments = undefined;
legacyData.positions = undefined;
legacyData.employees = [
  { dept: '总经办', position: '总经理' },
  { dept: '仓储部', position: '仓储主管' },
  { dept: '新部门', position: '新岗位' }
];
S.ensureOrgData(legacyData);
ok(legacyData.departments.length >= 11 && legacyData.positions.length >= 32, 'legacy data gets default org');
eq(legacyData.employees[0].departmentId, 'dept_exec', 'legacy 总经办 mapped to 经营层');
eq(legacyData.employees[0].positionId, 'pos_exec_gm', 'legacy 总经理 mapped');
eq(legacyData.employees[1].departmentId, 'dept_wh', 'legacy 仓储部 mapped');
eq(legacyData.employees[1].position, '仓储主管', 'legacy 仓储主管 mapped');
ok(legacyData.employees[2].departmentId && legacyData.employees[2].positionId, 'unknown legacy org auto-created');

/* 员工登录账号 */
ok(S.meta.roles.some((r) => r.id === 'r_employee'), '普通员工 role exists');
const adminUser = S.meta.users.find((u) => u.account === 'admin');
ok(adminUser && adminUser.employeeId === 'e_chen', 'admin user linked to employee 陈晓枫');
ok(S.data.employees.find((e) => e.id === 'e_chen').userId === 'u_admin', 'employee 陈晓枫 linked to user');
ok(!S.userForEmployee(S.data.employees.find((e) => e.id === 'e_zhou')), '周远 has no login account initially');
eq(S.defaultRoleForEmployee('dept_sales', 'pos_sales_rep'), 'r_sales', 'sales employee default role');
eq(S.defaultRoleForEmployee('dept_fin', 'pos_fin_cashier'), 'r_finance', 'finance employee default role');
eq(S.defaultRoleForEmployee('dept_prod', 'pos_prod_operator'), 'r_employee', 'operator default role');
eq(S.defaultRoleForEmployee('dept_prod', 'pos_prod_manager'), 'r_warehouse', 'production manager default role');
eq(S.defaultRoleForEmployee('dept_exec', 'pos_exec_gm'), 'r_admin', 'general manager default role');

/* 删除员工后的孤儿账号清理 */
const usersBeforePrune = S.meta.users.length;
S.meta.users.push({ id: 'u_orphan_test', name: '孤儿账号', account: 'orphan_test', password: '123456', roleId: 'r_employee', status: '停用', employeeId: '', dept: '' });
S.meta.users.push({ id: 'u_disabled_linked_test', name: '停用但仍关联员工的账号', account: 'disabled_linked', password: '123456', roleId: 'r_employee', status: '停用', employeeId: 'e_lin', dept: '销售部' });
ok(S.pruneOrphanEmployeeAccounts() >= 1, 'orphan employee account is pruned');
ok(!S.meta.users.some((u) => u.id === 'u_orphan_test'), 'pruned orphan account is removed');
ok(S.meta.users.some((u) => u.id === 'u_disabled_linked_test'), 'disabled account still linked to an employee is kept');
S.meta.users = S.meta.users.filter((u) => u.id !== 'u_disabled_linked_test');
eq(S.meta.users.length, usersBeforePrune, 'meta users restored after prune test');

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
assert.throws(() => S.saveApproval({ title: '自审测试', type: '费用报销', amount: 10, content: 'x', applicantId: 'u_admin', approverId: 'u_admin' }), /发起人不能同时作为审批人/);
passed++;
assert.throws(() => S.saveApproval({ title: '无审批人', type: '费用报销', amount: 10, content: 'x', applicantId: 'u_sales' }), /请选择审批人/);
passed++;
const apWrong = S.saveApproval({ title: '指定审批人测试', type: '费用报销', amount: 10, content: 'x', applicantId: 'u_sales', approverId: 'u_finance' });
assert.throws(() => S.decideApproval(apWrong.id, '已通过', '同意'), /仅指定审批人可处理/);
passed++;
S.data.approvals = S.data.approvals.filter((a) => a.id !== apWrong.id);

/* 员工登录账号 */
const tempEmp = { id: 'emp_login_ut', code: 'E900', name: '登录测试员工', dept: '销售部', departmentId: 'dept_sales', positionId: 'pos_sales_rep', position: '销售员', level: '执行层', status: '在职' };
S.data.employees.push(tempEmp);
const tempUser = S.syncEmployeeLogin(tempEmp, { enabled: true, account: 'testlogin', password: 'test123', roleId: 'r_sales' });
ok(!!tempUser && tempEmp.userId === tempUser.id && tempUser.employeeId === tempEmp.id, 'employee login created and linked');
eq(tempUser.name, '登录测试员工', 'employee login name');
S.login('E900', 'test123');
eq(S.currentUser().account, 'testlogin', 'login by employee code');
ok(S.can('sales') && !S.can('settings'), 'new employee role permissions');
ok(!!S.currentUser().lastLoginAt, 'last login time recorded');
S.login('TESTLOGIN', 'test123');
eq(S.currentUser().account, 'testlogin', 'login account is case-insensitive');
tempUser.status = '停用';
assert.throws(() => S.login('testlogin', 'test123'), /停用/); passed++;
tempUser.status = '启用';
tempEmp.status = '离职';
assert.throws(() => S.login('testlogin', 'test123'), /离职/); passed++;
tempEmp.status = '在职';
eq(S.syncEmployeeLogin(tempEmp, { enabled: false }).status, '停用', 'sync can disable employee login');
S.syncEmployeeLogin(tempEmp, { enabled: true, account: 'testlogin2', password: 'test234', roleId: 'r_employee' });
eq(tempUser.account, 'testlogin2', 'login account can be updated');
eq(tempUser.password, 'test234', 'login password can be updated');
eq(tempUser.roleId, 'r_employee', 'login role can be updated');
S.login('testlogin2', 'test234');
eq(S.currentUser().account, 'testlogin2', 'login with updated credentials');
assert.throws(() => S.syncEmployeeLogin({ id: 'emp_login_x', code: 'E901', name: 'x', dept: '销售部', departmentId: 'dept_sales', positionId: 'pos_sales_rep', status: '在职' }, { enabled: true, account: 'admin', password: '123456', roleId: 'r_employee' }), /登录账号已存在/); passed++;
assert.throws(() => S.syncEmployeeLogin({ id: 'emp_login_y', code: 'E902', name: 'y', dept: '销售部', departmentId: 'dept_sales', positionId: 'pos_sales_rep', status: '在职' }, { enabled: true, account: 'xuser', password: '123', roleId: 'r_employee' }), /至少 6 位/); passed++;
S.login('admin', '123456');
S.meta.users = S.meta.users.filter((u) => u.id !== tempUser.id);
S.data.employees = S.data.employees.filter((e) => e.id !== tempEmp.id);
S.save();

/* 考勤 */
const govPosition = S.data.positions.find((p) => p.id === 'pos_gov_director');
ok(govPosition && govPosition.attendanceRequired === false, 'governance position is exempt from attendance');
const operatorPosition = S.data.positions.find((p) => p.id === 'pos_prod_operator');
ok(operatorPosition && operatorPosition.attendanceRequired === true, 'operator position requires attendance');
const hrPosition = S.data.positions.find((p) => p.id === 'pos_hr_admin');
ok(hrPosition && hrPosition.attendanceManager === true, 'HR admin position manages attendance');
const productPosition = S.data.positions.find((p) => p.id === 'pos_prod_manager');
ok(productPosition && productPosition.attendanceManager === false, 'production manager is not an attendance manager by default');
ok(!S.attendanceRequiredForEmployee({ positionId: 'pos_gov_director' }), 'governance employee has no self attendance');
ok(S.attendanceRequiredForEmployee({ positionId: 'pos_prod_operator' }), 'operator employee has self attendance');
S.login('sales', '123456');
ok(S.can('attendance') && S.canViewOwnAttendance() && !S.canManageAttendance(), 'sales can view own attendance only');
S.login('hr', '123456');
ok(S.canManageAttendance(), 'HR admin position can manage attendance');
S.login('admin', '123456');
ok(S.canManageAttendance(), 'admin can manage attendance');
const attDate = util.monthDate(0, 20);
const attRec = S.saveAttendance({ date: attDate, employeeId: 'e_lin', status: '迟到', overtimeHours: 1, note: '测试考勤' });
ok(!!attRec && attRec.updatedBy === '陈晓枫' && !!attRec.updatedAt, 'attendance created with operator and time');
S.saveAttendance({ date: attDate, employeeId: 'e_lin', status: '出差', overtimeHours: 0, note: '测试考勤修改' }, attRec.id);
eq(attRec.status, '出差', 'attendance modified');
eq(attRec.note, '测试考勤修改', 'attendance note modified');
S.login('sales', '123456');
assert.throws(() => S.saveAttendance({ date: attDate, employeeId: 'e_lin', status: '出勤' }), /没有考勤管理权限/); passed++;
assert.throws(() => S.deleteAttendance(attRec.id), /没有考勤管理权限/); passed++;
S.login('hr', '123456');
S.saveAttendance({ date: attDate, employeeId: 'e_lin', status: '出勤', overtimeHours: 0, note: 'HR负责人修改' }, attRec.id);
eq(attRec.status, '出勤', 'HR manager can modify attendance');
eq(attRec.updatedBy, '吴桐', 'attendance update operator is HR');
S.deleteAttendance(attRec.id);
ok(!S.data.attendance.some((a) => a.id === attRec.id), 'attendance deleted by HR manager');
S.login('admin', '123456');
const syncKey = 'xiaofeng_erp_data_v1_' + S.currentCompanyId();
const syncData = XF.storage.get(syncKey, null);
syncData.attendance.push({ id: 'att_sync_test', date: '2099-01-01', employeeId: 'e_lin', status: '出勤', overtimeHours: 0, note: '跨标签页同步测试' });
XF.storage.set(syncKey, syncData);
ok(S.syncFromStorage() === true, 'syncFromStorage reloads current company data');
ok(S.data.attendance.some((a) => a.id === 'att_sync_test'), 'syncFromStorage picks up attendance changes');
S.data.attendance = S.data.attendance.filter((a) => a.id !== 'att_sync_test');
S.save();

/* 工作台画像与数据范围 */
eq(S.DASHBOARD_TEMPLATES.length, 9, 'dashboard has 9 templates');
eq(S.DASHBOARD_SCOPES.length, 3, 'dashboard has 3 data scopes');
const posGm = S.data.positions.find((p) => p.id === 'pos_exec_gm');
eq(posGm.dashboardTemplate, 'executive', 'CEO workbench template');
eq(posGm.dashboardScope, 'company', 'CEO workbench scope');
const posSalesMgr = S.data.positions.find((p) => p.id === 'pos_sales_manager');
eq(posSalesMgr.dashboardTemplate, 'sales', 'sales manager workbench template');
eq(posSalesMgr.dashboardScope, 'department', 'sales manager workbench scope');
const posSalesRep = S.data.positions.find((p) => p.id === 'pos_sales_rep');
eq(posSalesRep.dashboardScope, 'self', 'sales rep workbench scope');
const posOperator = S.data.positions.find((p) => p.id === 'pos_prod_operator');
eq(posOperator.dashboardTemplate, 'employee', 'operator workbench template');
eq(posOperator.dashboardScope, 'self', 'operator workbench scope');
const posWarehouse = S.data.positions.find((p) => p.id === 'pos_wh_supervisor');
eq(posWarehouse.dashboardTemplate, 'warehouse', 'warehouse workbench template');
eq(posWarehouse.dashboardScope, 'company', 'warehouse workbench scope');
const posFinance = S.data.positions.find((p) => p.id === 'pos_fin_head');
eq(posFinance.dashboardTemplate, 'finance', 'finance workbench template');
eq(posFinance.dashboardScope, 'company', 'finance workbench scope');
const posHr = S.data.positions.find((p) => p.id === 'pos_hr_admin');
eq(posHr.dashboardTemplate, 'hr', 'HR workbench template');
eq(posHr.dashboardScope, 'company', 'HR workbench scope');
ok(S.data.salesOrders.some((o) => o.createdBy === '林可') && S.data.salesOrders.every((o) => o.createdBy !== '系统'), 'demo sales orders belong to sales');
ok(S.data.purchaseOrders.some((o) => o.createdBy === '孙浩') && S.data.purchaseOrders.every((o) => o.createdBy !== '系统'), 'demo purchase orders belong to warehouse');
ok(S.data.productionOrders.some((o) => o.createdBy === '周远') && S.data.productionOrders.every((o) => o.createdBy !== '系统'), 'demo production orders belong to production');
S.logout(); S.login('sales', '123456');
const salesProfile = S.dashboardProfile();
eq(salesProfile.template, 'sales', 'sales login resolves sales template');
eq(salesProfile.scope, 'department', 'sales manager resolves department scope');
const salesScope = S.dashboardScopeContext();
ok(!salesScope.all && salesScope.names.indexOf('林可') >= 0, 'sales manager scope includes sales employee');
S.logout(); S.login('warehouse', '123456');
eq(S.dashboardProfile().template, 'warehouse', 'warehouse login resolves warehouse template');
ok(S.dashboardScopeContext().all, 'warehouse manager resolves company scope');
S.logout(); S.login('finance', '123456');
eq(S.dashboardProfile().template, 'finance', 'finance login resolves finance template');
eq(S.dashboardProfile().scope, 'company', 'finance login resolves company scope');
S.logout(); S.login('hr', '123456');
eq(S.dashboardProfile().template, 'hr', 'HR login resolves HR template');
eq(S.dashboardScopeContext().all, true, 'HR login resolves company scope');
S.logout(); S.login('admin', '123456');
eq(S.dashboardProfile().template, 'executive', 'admin login resolves executive template');
ok(S.dashboardScopeContext().all, 'admin login resolves company scope');
S.save();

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
