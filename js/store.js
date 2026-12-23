/* 晓枫 ERP · 数据层与业务逻辑 */
(function (root) {
  'use strict';
  const XF = root.XF = root.XF || {};
  const util = XF.util;
  const META_KEY = 'xiaofeng_erp_meta_v1';
  const DATA_PREFIX = 'xiaofeng_erp_data_v1_';
  const NOTIFY_READ_PREFIX = 'xiaofeng_erp_notify_read_v1_';
  const DEMO_ID = 'demo';

  const ACCOUNT_DEFS = [
    { code: '1001', name: '库存现金', type: '资产' },
    { code: '1002', name: '银行存款', type: '资产' },
    { code: '1122', name: '应收账款', type: '资产' },
    { code: '1403', name: '原材料', type: '资产' },
    { code: '1405', name: '库存商品', type: '资产' },
    { code: '1601', name: '固定资产', type: '资产' },
    { code: '5001', name: '生产成本', type: '资产' },
    { code: '2202', name: '应付账款', type: '负债' },
    { code: '2211', name: '应付职工薪酬', type: '负债' },
    { code: '2221', name: '应交税费', type: '负债' },
    { code: '2241', name: '其他应付款', type: '负债' },
    { code: '4001', name: '实收资本', type: '权益' },
    { code: '4103', name: '本年利润', type: '权益' },
    { code: '6001', name: '主营业务收入', type: '收入' },
    { code: '6401', name: '主营业务成本', type: '成本' },
    { code: '6601', name: '销售费用', type: '费用' },
    { code: '6602', name: '管理费用', type: '费用' },
    { code: '6603', name: '财务费用', type: '费用' }
  ];

  const EMPLOYEE_ROLE = { id: 'r_employee', name: '普通员工', desc: '工作台、协同办公基础权限', modules: ['dashboard', 'oa'], builtin: true };

  /* ---------------- 组织架构：部门、岗位 ---------------- */
  // 部门层级：治理层 / 经营层 / 职能部门
  const DEPARTMENT_LEVELS = ['治理层', '经营层', '职能部门'];
  // 岗位职级：用于员工分级和岗位管理
  const POSITION_LEVELS = ['治理层', '经营层', '部门负责人', '主管', '基层管理', '执行层', '操作层'];

  /* ---------------- 工作台画像：模板与数据范围 ---------------- */
  const DASHBOARD_TEMPLATES = [
    { id: 'executive', name: '经营总览' },
    { id: 'sales', name: '销售' },
    { id: 'purchase', name: '采购' },
    { id: 'warehouse', name: '仓储物流' },
    { id: 'production', name: '生产/技术' },
    { id: 'quality', name: '质量/EHS' },
    { id: 'finance', name: '财务' },
    { id: 'hr', name: '人事行政' },
    { id: 'employee', name: '员工个人' }
  ];
  const DASHBOARD_SCOPES = [
    { id: 'company', name: '全公司' },
    { id: 'department', name: '本部门' },
    { id: 'self', name: '本人' }
  ];
  const DASHBOARD_TEMPLATE_IDS = DASHBOARD_TEMPLATES.map((x) => x.id);
  const DASHBOARD_SCOPE_IDS = DASHBOARD_SCOPES.map((x) => x.id);
  const DEPT_DASHBOARD_DEFAULTS = {
    dept_gov: { template: 'executive', scope: 'company' },
    dept_exec: { template: 'executive', scope: 'company' },
    dept_prod: { template: 'production', scope: 'department' },
    dept_tech: { template: 'production', scope: 'department' },
    dept_qa: { template: 'quality', scope: 'department' },
    dept_purchase: { template: 'purchase', scope: 'department' },
    dept_wh: { template: 'warehouse', scope: 'department' },
    dept_sales: { template: 'sales', scope: 'department' },
    dept_fin: { template: 'finance', scope: 'company' },
    dept_hr: { template: 'hr', scope: 'company' },
    dept_ehs: { template: 'quality', scope: 'department' }
  };
  const POSITION_DASHBOARD_OVERRIDES = {
    pos_purchase_manager: { template: 'purchase', scope: 'company' },
    pos_wh_supervisor: { template: 'warehouse', scope: 'company' }
  };
  const ROLE_DASHBOARD_DEFAULTS = {
    r_admin: { template: 'executive', scope: 'company' },
    r_sales: { template: 'sales', scope: 'self' },
    r_warehouse: { template: 'warehouse', scope: 'self' },
    r_finance: { template: 'finance', scope: 'company' },
    r_hr: { template: 'hr', scope: 'company' },
    r_employee: { template: 'employee', scope: 'self' }
  };
  function dashboardOptionName(options, id) {
    const hit = (options || []).find((x) => x.id === id);
    return hit ? hit.name : '';
  }
  function defaultDashboardForPosition(pos, dept) {
    const override = pos && pos.id ? POSITION_DASHBOARD_OVERRIDES[pos.id] : null;
    if (override) return { template: override.template, scope: override.scope };
    const base = (dept && DEPT_DASHBOARD_DEFAULTS[dept.id]) || { template: 'employee', scope: 'self' };
    let template = base.template;
    let scope = base.scope;
    if (pos) {
      if (pos.level === '操作层') { template = 'employee'; scope = 'self'; }
      else if (template === 'employee') { scope = 'self'; }
      else if (dept && (dept.id === 'dept_fin' || dept.id === 'dept_hr')) scope = 'company';
      else if (template === 'sales' && !pos.isManager) scope = 'self';
    }
    return { template, scope };
  }

  const DEFAULT_DEPARTMENTS = [
    { id: 'dept_gov', name: '治理层', level: '治理层', order: 1, note: '股东会、执行董事、监事等治理机构' },
    { id: 'dept_exec', name: '经营层', level: '经营层', order: 2, note: '总经理、生产副总、财务负责人、质量负责人' },
    { id: 'dept_prod', name: '生产部', level: '职能部门', order: 3, note: '厂长/生产经理、车间主任、班组长、操作工' },
    { id: 'dept_tech', name: '技术/工艺部', level: '职能部门', order: 4, note: '工艺工程师、技术员、设备管理员' },
    { id: 'dept_qa', name: '质量部', level: '职能部门', order: 5, note: '质量主管、质检员、QA/QC' },
    { id: 'dept_purchase', name: '采购部', level: '职能部门', order: 6, note: '采购经理、采购员' },
    { id: 'dept_wh', name: '仓储物流部', level: '职能部门', order: 7, note: '仓储主管、仓管员、计划员/PMC、司机' },
    { id: 'dept_sales', name: '销售部', level: '职能部门', order: 8, note: '销售经理、销售员、客服/跟单' },
    { id: 'dept_fin', name: '财务部', level: '职能部门', order: 9, note: '财务负责人、会计、出纳' },
    { id: 'dept_hr', name: '行政人事部', level: '职能部门', order: 10, note: '行政人事主管、人事专员、行政专员' },
    { id: 'dept_ehs', name: '安全环保部', level: '职能部门', order: 11, note: '安全员/EHS专员（可兼职）' }
  ];

  const DEFAULT_POSITIONS = [
    { id: 'pos_gov_director', name: '执行董事/董事长', departmentId: 'dept_gov', level: '治理层', isManager: true, order: 1 },
    { id: 'pos_gov_supervisor', name: '监事', departmentId: 'dept_gov', level: '治理层', isManager: true, order: 2 },
    { id: 'pos_exec_gm', name: '总经理（厂长）', departmentId: 'dept_exec', level: '经营层', isManager: true, order: 1 },
    { id: 'pos_exec_prod_vp', name: '生产副总/生产经理', departmentId: 'dept_exec', level: '经营层', isManager: true, order: 2 },
    { id: 'pos_exec_cfo', name: '财务负责人', departmentId: 'dept_exec', level: '经营层', isManager: true, order: 3 },
    { id: 'pos_exec_qm', name: '质量负责人', departmentId: 'dept_exec', level: '经营层', isManager: true, order: 4 },
    { id: 'pos_prod_manager', name: '厂长/生产经理', departmentId: 'dept_prod', level: '部门负责人', isManager: true, order: 1 },
    { id: 'pos_prod_workshop', name: '车间主任', departmentId: 'dept_prod', level: '主管', isManager: true, order: 2 },
    { id: 'pos_prod_team', name: '班组长', departmentId: 'dept_prod', level: '基层管理', isManager: true, order: 3 },
    { id: 'pos_prod_operator', name: '操作工', departmentId: 'dept_prod', level: '操作层', isManager: false, order: 4 },
    { id: 'pos_tech_process', name: '工艺工程师', departmentId: 'dept_tech', level: '执行层', isManager: false, order: 1 },
    { id: 'pos_tech_technician', name: '技术员', departmentId: 'dept_tech', level: '执行层', isManager: false, order: 2 },
    { id: 'pos_tech_equipment', name: '设备管理员', departmentId: 'dept_tech', level: '执行层', isManager: false, order: 3 },
    { id: 'pos_qa_supervisor', name: '质量主管', departmentId: 'dept_qa', level: '主管', isManager: true, order: 1 },
    { id: 'pos_qa_inspector', name: '质检员', departmentId: 'dept_qa', level: '执行层', isManager: false, order: 2 },
    { id: 'pos_qa_qaqc', name: 'QA/QC', departmentId: 'dept_qa', level: '执行层', isManager: false, order: 3 },
    { id: 'pos_purchase_manager', name: '采购经理', departmentId: 'dept_purchase', level: '部门负责人', isManager: true, order: 1 },
    { id: 'pos_purchase_buyer', name: '采购员', departmentId: 'dept_purchase', level: '执行层', isManager: false, order: 2 },
    { id: 'pos_wh_supervisor', name: '仓储主管', departmentId: 'dept_wh', level: '主管', isManager: true, order: 1 },
    { id: 'pos_wh_keeper', name: '仓管员', departmentId: 'dept_wh', level: '执行层', isManager: false, order: 2 },
    { id: 'pos_wh_planner', name: '计划员/PMC', departmentId: 'dept_wh', level: '执行层', isManager: false, order: 3 },
    { id: 'pos_wh_driver', name: '司机', departmentId: 'dept_wh', level: '操作层', isManager: false, order: 4 },
    { id: 'pos_sales_manager', name: '销售经理', departmentId: 'dept_sales', level: '部门负责人', isManager: true, order: 1 },
    { id: 'pos_sales_rep', name: '销售员', departmentId: 'dept_sales', level: '执行层', isManager: false, order: 2 },
    { id: 'pos_sales_cs', name: '客服/跟单', departmentId: 'dept_sales', level: '执行层', isManager: false, order: 3 },
    { id: 'pos_fin_head', name: '财务负责人', departmentId: 'dept_fin', level: '部门负责人', isManager: true, order: 1 },
    { id: 'pos_fin_accountant', name: '会计', departmentId: 'dept_fin', level: '执行层', isManager: false, order: 2 },
    { id: 'pos_fin_cashier', name: '出纳', departmentId: 'dept_fin', level: '执行层', isManager: false, order: 3 },
    { id: 'pos_hr_manager', name: '行政人事主管', departmentId: 'dept_hr', level: '主管', isManager: true, order: 1 },
    { id: 'pos_hr_specialist', name: '人事专员', departmentId: 'dept_hr', level: '执行层', isManager: false, order: 2 },
    { id: 'pos_hr_admin', name: '行政专员', departmentId: 'dept_hr', level: '执行层', isManager: false, order: 3 },
    { id: 'pos_ehs_officer', name: '安全员/EHS专员', departmentId: 'dept_ehs', level: '执行层', isManager: false, order: 1 }
  ];

  // 默认考勤规则：治理层（执行董事/监事）免考勤，其余岗位需考勤；
  // 考勤管理权限默认授予行政人事主管、人事专员、行政专员，可在岗位管理中调整。
  DEFAULT_POSITIONS.forEach((p) => {
    if (typeof p.attendanceRequired !== 'boolean') p.attendanceRequired = !String(p.id || '').startsWith('pos_gov_');
    if (typeof p.attendanceManager !== 'boolean') p.attendanceManager = ['pos_hr_manager', 'pos_hr_specialist', 'pos_hr_admin'].indexOf(p.id) >= 0;
    const dept = DEFAULT_DEPARTMENTS.find((d) => d.id === p.departmentId);
    const dash = defaultDashboardForPosition(p, dept);
    p.dashboardTemplate = dash.template;
    p.dashboardScope = dash.scope;
  });

  const DEPT_ALIASES = {
    '总经办': '经营层', '管理层': '经营层', '经营层': '经营层', '治理层': '治理层',
    '仓储部': '仓储物流部', '仓储物流部': '仓储物流部',
    '人事行政部': '行政人事部', '行政人事部': '行政人事部',
    '技术部': '技术/工艺部', '技术工艺部': '技术/工艺部', '技术/工艺部': '技术/工艺部',
    '安全环保': '安全环保部', '安全环保部': '安全环保部'
  };
  const POSITION_ALIASES = {
    '总经理': ['总经理（厂长）'],
    '生产主管': ['厂长/生产经理', '生产经理'],
    '生产经理': ['厂长/生产经理', '生产副总/生产经理'],
    '财务主管': ['财务负责人'],
    '财务经理': ['财务负责人'],
    '行政人事': ['行政人事主管'],
    '仓储主管': ['仓储主管']
  };
  const normalizeDeptName = (name) => DEPT_ALIASES[String(name || '').trim()] || String(name || '').trim();

  function defaultMeta() {
    const now = util.nowStr();
    return {
      version: 1,
      companies: [{ id: DEMO_ID, name: '晓枫科技有限公司', createdAt: now }],
      currentCompanyId: DEMO_ID,
      roles: [
        { id: 'r_admin', name: '系统管理员', desc: '拥有全部模块与系统设置权限', modules: ['*'], builtin: true },
        { id: 'r_sales', name: '销售经理', desc: '销售、库存查看、报表、基础资料与协同', modules: ['dashboard', 'sales', 'inventory', 'reports', 'master', 'oa'], builtin: true },
        { id: 'r_warehouse', name: '仓储主管', desc: '采购、库存、生产、报表、基础资料与协同', modules: ['dashboard', 'purchase', 'inventory', 'production', 'reports', 'master', 'oa'], builtin: true },
        { id: 'r_finance', name: '财务主管', desc: '财务、销售、采购、报表与基础资料', modules: ['dashboard', 'finance', 'sales', 'purchase', 'reports', 'master', 'oa'], builtin: true },
        { id: 'r_hr', name: '人事行政', desc: '人事工资、协同办公、报表与基础资料', modules: ['dashboard', 'hr', 'oa', 'master', 'reports'], builtin: true },
        Object.assign({}, EMPLOYEE_ROLE)
      ],
      users: [
        { id: 'u_admin', name: '陈晓枫', account: 'admin', password: '123456', roleId: 'r_admin', dept: '经营层', status: '启用', createdAt: now },
        { id: 'u_sales', name: '林可', account: 'sales', password: '123456', roleId: 'r_sales', dept: '销售部', status: '启用', createdAt: now },
        { id: 'u_warehouse', name: '孙浩', account: 'warehouse', password: '123456', roleId: 'r_warehouse', dept: '仓储物流部', status: '启用', createdAt: now },
        { id: 'u_finance', name: '赵敏', account: 'finance', password: '123456', roleId: 'r_finance', dept: '财务部', status: '启用', createdAt: now },
        { id: 'u_hr', name: '吴桐', account: 'hr', password: '123456', roleId: 'r_hr', dept: '行政人事部', status: '启用', createdAt: now }
      ],
      currentUserId: null
    };
  }

  function newCompanyData(company) {
    return {
      company: {
        id: company.id, name: company.name, taxRate: 13, currency: 'CNY',
        address: '', phone: '', email: '', createdAt: util.nowStr()
      },
      settings: { salesDueDays: 30, purchaseDueDays: 30 },
      counters: {},
      accounts: ACCOUNT_DEFS.map((a) => Object.assign({}, a)),
      journals: [],
      customers: [], suppliers: [], products: [], warehouses: [],
      stockMovements: [], transfers: [], stockCounts: [],
      salesOrders: [], quotes: [], purchaseOrders: [], payments: [],
      boms: [], productionOrders: [],
      expenses: [], employees: [], attendance: [], payrolls: [],
      departments: DEFAULT_DEPARTMENTS.map((x) => Object.assign({}, x)),
      positions: DEFAULT_POSITIONS.map((x) => Object.assign({}, x)),
      approvals: [], announcements: [], tasks: [], events: [], afterSales: [],
      logs: []
    };
  }

  const Store = {
    meta: null,
    data: null,
    companyData: {},
    remoteMode: false,
    _seeding: false,

    /* ---------------- 组织架构兼容与迁移 ---------------- */
    ensureOrgData(data) {
      if (!data || !Array.isArray(data.employees)) return data;
      if (!Array.isArray(data.departments)) data.departments = DEFAULT_DEPARTMENTS.map((x) => Object.assign({}, x));
      if (!Array.isArray(data.positions)) data.positions = DEFAULT_POSITIONS.map((x) => Object.assign({}, x));
      (data.positions || []).forEach((pos) => {
        const dept = (data.departments || []).find((d) => d.id === pos.departmentId);
        if (typeof pos.attendanceRequired !== 'boolean') pos.attendanceRequired = !(dept && dept.level === '治理层');
        if (typeof pos.attendanceManager !== 'boolean') pos.attendanceManager = ['行政人事主管', '人事专员', '行政专员'].indexOf(pos.name) >= 0 || ['pos_hr_manager', 'pos_hr_specialist', 'pos_hr_admin'].indexOf(pos.id) >= 0;
        const dash = defaultDashboardForPosition(pos, dept);
        if (DASHBOARD_TEMPLATE_IDS.indexOf(pos.dashboardTemplate) < 0) pos.dashboardTemplate = dash.template;
        if (DASHBOARD_SCOPE_IDS.indexOf(pos.dashboardScope) < 0) pos.dashboardScope = dash.scope;
      });
      const findDept = (emp) => {
        if (emp.departmentId) {
          const byId = data.departments.find((x) => x.id === emp.departmentId);
          if (byId) return byId;
        }
        const raw = String(emp.dept || '').trim();
        const normalized = normalizeDeptName(raw);
        let d = data.departments.find((x) => x.name === raw || x.name === normalized);
        if (!d) {
          d = {
            id: util.uid('dept'), name: raw || '未分配部门', level: '职能部门',
            order: data.departments.length + 1, note: '由历史员工数据自动补建'
          };
          data.departments.push(d);
        }
        return d;
      };
      const findPosition = (emp, dept) => {
        if (emp.positionId) {
          const byId = data.positions.find((x) => x.id === emp.positionId && x.departmentId === dept.id);
          if (byId) return byId;
        }
        const raw = String(emp.position || '').trim();
        const candidates = [raw].concat(POSITION_ALIASES[raw] || []);
        for (let i = 0; i < candidates.length; i++) {
          if (!candidates[i]) continue;
          const hit = data.positions.find((x) => x.departmentId === dept.id && x.name === candidates[i]);
          if (hit) return hit;
        }
        const name = raw || '未定岗位';
        const isManager = /经理|主管|主任|厂长|负责人|总经理|董事|监事|副总/.test(name);
        const level = /董事|监事/.test(name) ? '治理层' : (/总经理|副总|财务负责人|质量负责人/.test(name) && dept.level === '经营层' ? '经营层' : (isManager ? '部门负责人' : '执行层'));
        const pos = {
          id: util.uid('pos'), name, departmentId: dept.id, level, isManager,
          order: data.positions.filter((x) => x.departmentId === dept.id).length + 1,
          note: '由历史员工数据自动补建'
        };
        data.positions.push(pos);
        return pos;
      };
      data.employees.forEach((emp) => {
        const dept = findDept(emp);
        const pos = findPosition(emp, dept);
        emp.departmentId = dept.id;
        emp.dept = dept.name;
        emp.positionId = pos.id;
        emp.position = pos.name;
        emp.level = pos.level || emp.level || '';
      });
      this.normalizeDemoOwnership(data);
      return data;
    },
    // 演示账套的历史单据由系统生成；为了让部门/本人工作台能展示数据，按业务线归属到对应演示员工。
    normalizeDemoOwnership(data, opts) {
      if (!data || !data.company || data.company.id !== 'demo') return;
      const force = !!(opts && opts.force);
      const assign = (arr, name) => {
        (arr || []).forEach((row) => {
          if (force || !row.createdBy || row.createdBy === '系统') row.createdBy = name;
        });
      };
      assign(data.salesOrders, '林可');
      assign(data.quotes, '林可');
      assign((data.payments || []).filter((p) => p.orderType === 'sales'), '林可');
      assign(data.purchaseOrders, '孙浩');
      assign((data.payments || []).filter((p) => p.orderType === 'purchase'), '孙浩');
      assign(data.productionOrders, '周远');
      assign(data.boms, '周远');
      assign(data.expenses, '赵敏');
      assign(data.afterSales, '林可');
    },

    /* ---------------- 员工与登录账号 ---------------- */
    ensureBaseRoles() {
      if (this.meta && this.meta.roles && !this.meta.roles.some((r) => r.id === EMPLOYEE_ROLE.id)) {
        this.meta.roles.push(Object.assign({}, EMPLOYEE_ROLE));
      }
    },
    defaultRoleForEmployee(departmentId, positionId) {
      const data = this.data || {};
      const dept = (data.departments || []).find((d) => d.id === departmentId);
      const pos = (data.positions || []).find((p) => p.id === positionId);
      if (!dept) return EMPLOYEE_ROLE.id;
      if (dept.level === '治理层' || dept.level === '经营层') return 'r_admin';
      if (dept.id === 'dept_fin') return 'r_finance';
      if (dept.id === 'dept_sales') return 'r_sales';
      if (dept.id === 'dept_hr') return 'r_hr';
      if (pos && pos.isManager) return 'r_warehouse';
      return EMPLOYEE_ROLE.id;
    },
    userForEmployee(emp) {
      if (!this.meta || !emp) return null;
      return this.meta.users.find((u) => u.employeeId === emp.id) || (emp.userId ? this.meta.users.find((u) => u.id === emp.userId) : null) || null;
    },
    employeeForUser(user) {
      if (!user || !this.data || !Array.isArray(this.data.employees)) return null;
      return this.data.employees.find((e) => e.userId === user.id || (user.employeeId && e.id === user.employeeId)) || null;
    },
    pruneOrphanEmployeeAccounts() {
      if (!this.meta || !Array.isArray(this.meta.users)) return 0;
      const before = this.meta.users.length;
      this.meta.users = this.meta.users.filter((u) => !(u.employeeId === '' && u.status === '停用'));
      if (this.meta.currentUserId && !this.meta.users.some((u) => u.id === this.meta.currentUserId)) {
        this.meta.currentUserId = null;
      }
      return before - this.meta.users.length;
    },
    linkEmployeeUsers() {
      if (!this.meta || !this.data || !Array.isArray(this.data.employees)) return;
      const employees = this.data.employees;
      this.meta.users.forEach((u) => {
        if (u.employeeId || u.status !== '启用') return;
        const match = employees.find((e) => e.name === u.name && !e.userId);
        if (match) {
          u.employeeId = match.id;
          match.userId = u.id;
          if (!u.dept) u.dept = match.dept || '';
        }
      });
      employees.forEach((emp) => {
        const u = this.userForEmployee(emp);
        if (u) {
          if (!u.employeeId) u.employeeId = emp.id;
          if (!emp.userId) emp.userId = u.id;
        } else if (emp.userId) {
          emp.userId = '';
        }
      });
    },
    syncEmployeeLogin(emp, opts) {
      opts = opts || {};
      if (!emp) throw new Error('员工不存在');
      if (!this.meta) throw new Error('系统尚未初始化');
      const existing = this.userForEmployee(emp);
      const enabled = opts.enabled !== false && emp.status !== '离职';
      if (!enabled) {
        if (existing) {
          existing.name = emp.name || existing.name;
          existing.dept = emp.dept || existing.dept;
          existing.employeeId = emp.id;
          existing.status = '停用';
          emp.userId = existing.id;
        }
        return existing || null;
      }
      const account = String(opts.account || (existing && existing.account) || emp.code || '').trim();
      if (!account) throw new Error('请输入登录账号');
      const password = opts.password == null ? '' : String(opts.password);
      if (!existing && !password) throw new Error('请输入初始密码');
      if (password && password.length < 6) throw new Error('登录密码至少 6 位');
      if (this.meta.users.some((u) => (!existing || u.id !== existing.id) && String(u.account).trim().toLowerCase() === account.toLowerCase())) throw new Error('登录账号已存在');
      const roleId = opts.roleId || (existing && existing.roleId) || this.defaultRoleForEmployee(emp.departmentId, emp.positionId);
      if (!this.meta.roles.some((r) => r.id === roleId)) throw new Error('请选择有效的系统角色');
      if (existing) {
        Object.assign(existing, { name: emp.name, account, roleId, dept: emp.dept || '', status: '启用', employeeId: emp.id });
        if (password) existing.password = password;
        emp.userId = existing.id;
        return existing;
      }
      const user = { id: util.uid('user'), name: emp.name, account, password, roleId, dept: emp.dept || '', status: '启用', employeeId: emp.id, createdAt: util.nowStr() };
      this.meta.users.push(user);
      emp.userId = user.id;
      return user;
    },

    /* ---------------- 考勤权限 ---------------- */
    currentEmployee() {
      return this.employeeForUser(this.currentUser());
    },
    employeePosition(emp) {
      if (!emp || !this.data) return null;
      return (this.data.positions || []).find((p) => p.id === emp.positionId) || null;
    },
    attendanceRequiredForEmployee(emp) {
      if (!emp) return false;
      const pos = this.employeePosition(emp);
      return !pos || pos.attendanceRequired !== false;
    },
    canViewOwnAttendance() {
      const emp = this.currentEmployee();
      return !!emp && this.attendanceRequiredForEmployee(emp);
    },
    canManageAttendance() {
      const role = this.currentRole();
      if (role && role.modules && role.modules.indexOf('*') >= 0) return true;
      const emp = this.currentEmployee();
      const pos = emp ? this.employeePosition(emp) : null;
      return !!(pos && pos.attendanceManager === true);
    },
    employeesRequiringAttendance() {
      return (this.data.employees || []).filter((e) => e.status !== '离职' && this.attendanceRequiredForEmployee(e));
    },

    /* ---------------- 工作台画像 ---------------- */
    dashboardTemplateName(id) { return dashboardOptionName(DASHBOARD_TEMPLATES, id); },
    dashboardScopeName(id) { return dashboardOptionName(DASHBOARD_SCOPES, id); },
    defaultDashboardForPosition(pos, dept) {
      const d = typeof dept === 'string' ? ((this.data && this.data.departments) || []).find((x) => x.id === dept) : dept;
      return defaultDashboardForPosition(pos, d);
    },
    dashboardProfile() {
      const role = this.currentRole();
      const user = this.currentUser();
      const emp = this.currentEmployee();
      const pos = emp ? this.employeePosition(emp) : null;
      const dept = emp ? (this.data.departments || []).find((d) => d.id === emp.departmentId) : null;
      const fallback = emp
        ? defaultDashboardForPosition(pos, dept)
        : (ROLE_DASHBOARD_DEFAULTS[role && role.id] || (role && role.modules && role.modules.indexOf('*') >= 0 ? { template: 'executive', scope: 'company' } : { template: 'employee', scope: 'self' }));
      let template = (pos && pos.dashboardTemplate) || fallback.template;
      let scope = (pos && pos.dashboardScope) || fallback.scope;
      if (DASHBOARD_TEMPLATE_IDS.indexOf(template) < 0) template = fallback.template;
      if (DASHBOARD_SCOPE_IDS.indexOf(scope) < 0) scope = fallback.scope;
      return {
        user, role, employee: emp, position: pos, department: dept,
        template, scope,
        templateName: dashboardOptionName(DASHBOARD_TEMPLATES, template) || '员工个人',
        scopeName: dashboardOptionName(DASHBOARD_SCOPES, scope) || '本人'
      };
    },
    dashboardScopeContext() {
      const profile = this.dashboardProfile();
      if (profile.scope === 'company') return { all: true, names: null, employeeIds: null, userIds: null, profile };
      const emp = profile.employee;
      const user = profile.user;
      const dept = profile.department || (emp ? (this.data.departments || []).find((d) => d.id === emp.departmentId) : null);
      const deptId = dept ? dept.id : (emp ? emp.departmentId : null);
      const deptName = dept ? dept.name : (emp ? emp.dept : (user ? user.dept : ''));
      const employees = profile.scope === 'self'
        ? (emp ? [emp] : [])
        : (this.data.employees || []).filter((e) => (deptId && e.departmentId === deptId) || (!deptId && deptName && e.dept === deptName));
      const employeeIds = employees.map((e) => e.id);
      const names = employees.map((e) => e.name);
      if (user) names.push(user.name);
      const userIds = [];
      if (user) userIds.push(user.id);
      if (profile.scope === 'department') {
        (this.meta.users || []).forEach((u) => {
          if (user && u.id === user.id) return;
          if (u.employeeId && employeeIds.indexOf(u.employeeId) >= 0) userIds.push(u.id);
          else if (!u.employeeId && deptName && u.dept === deptName) userIds.push(u.id);
        });
      }
      return {
        all: false,
        names: Array.from(new Set(names)),
        employeeIds: Array.from(new Set(employeeIds)),
        userIds: Array.from(new Set(userIds)),
        profile
      };
    },

    /* ---------------- 初始化与持久化 ---------------- */
    init() {
      let meta = XF.storage.get(META_KEY, null);
      if (!meta || !meta.companies || !meta.roles || !meta.users) {
        meta = defaultMeta();
        XF.storage.set(META_KEY, meta);
      }
      if (!meta.currentCompanyId || !meta.companies.some((c) => c.id === meta.currentCompanyId)) {
        meta.currentCompanyId = meta.companies[0].id;
      }
      this.meta = meta;
      this.ensureBaseRoles();
      if (this.meta.users) this.meta.users.forEach((u) => { if (Object.prototype.hasOwnProperty.call(DEPT_ALIASES, u.dept)) u.dept = DEPT_ALIASES[u.dept]; });
      const cid = meta.currentCompanyId;
      let data = XF.storage.get(DATA_PREFIX + cid, null);
      if (!data) {
        if (cid === DEMO_ID) {
          data = this.createDemoData();
        } else {
          const comp = meta.companies.find((c) => c.id === cid) || { id: cid, name: '未命名公司' };
          data = newCompanyData(comp);
        }
        XF.storage.set(DATA_PREFIX + cid, data);
      }
      this.ensureOrgData(data);
      this.data = data;
      this.pruneOrphanEmployeeAccounts();
      this.linkEmployeeUsers();
      this.save();
      return this.data;
    },

    /* 数据库版：从服务端会话/账套加载数据 */
    initRemote() {
      this.remoteMode = true;
      this.meta = null;
      this.data = null;
      this.companyData = {};
      if (!XF.api) throw new Error('数据库接口尚未加载');
      const boot = XF.api.bootstrap();
      if (!boot || !boot.authenticated || !boot.meta) return null;
      return this.applyBootstrap(boot);
    },

    applyBootstrap(boot) {
      if (!boot || !boot.meta || !Array.isArray(boot.meta.companies)) throw new Error('服务端返回的数据格式不正确');
      this.remoteMode = true;
      this.meta = boot.meta;
      this.companyData = boot.companyData && typeof boot.companyData === 'object' ? boot.companyData : {};
      this.ensureBaseRoles();
      if (this.meta.users) this.meta.users.forEach((u) => { if (Object.prototype.hasOwnProperty.call(DEPT_ALIASES, u.dept)) u.dept = DEPT_ALIASES[u.dept]; });
      let cid = this.meta.currentCompanyId;
      if (!cid || !this.meta.companies.some((c) => c.id === cid)) {
        cid = this.meta.companies[0] ? this.meta.companies[0].id : null;
        this.meta.currentCompanyId = cid;
      }
      if (!cid) throw new Error('当前没有可用的公司账套');
      let data = this.companyData[cid];
      if (!data) {
        if (cid === DEMO_ID) {
          data = this.createDemoData();
        } else {
          const comp = this.meta.companies.find((c) => c.id === cid) || { id: cid, name: '未命名公司' };
          data = newCompanyData(comp);
        }
        this.companyData[cid] = data;
      }
      this.ensureOrgData(data);
      this.data = data;
      this.pruneOrphanEmployeeAccounts();
      this.linkEmployeeUsers();
      this.save();
      return this.data;
    },

    save() {
      if (this._seeding) return;
      if (this.remoteMode) {
        if (!this.meta) return;
        if (this.data && this.data.company) this.companyData[this.data.company.id] = this.data;
        const result = XF.api.saveState(this.meta, this.companyData);
        if (result && result.meta) this.meta = result.meta;
        return;
      }
      if (this.meta) XF.storage.set(META_KEY, this.meta);
      if (this.data && this.data.company) XF.storage.set(DATA_PREFIX + this.data.company.id, this.data);
    },
    syncFromStorage() {
      const meta = XF.storage.get(META_KEY, null);
      if (!meta || !meta.companies || !meta.roles || !meta.users) return false;
      this.meta = meta;
      this.ensureBaseRoles();
      const cid = meta.currentCompanyId;
      if (!cid) return false;
      const data = XF.storage.get(DATA_PREFIX + cid, null);
      if (!data) return false;
      this.ensureOrgData(data);
      this.data = data;
      this.linkEmployeeUsers();
      return true;
    },

    /* ---------------- 账号与权限 ---------------- */
    currentUser() {
      if (!this.meta || !this.meta.currentUserId) return null;
      return this.meta.users.find((u) => u.id === this.meta.currentUserId) || null;
    },
    currentUserName() {
      const u = this.currentUser();
      return u ? u.name : '系统';
    },
    currentRole() {
      const u = this.currentUser();
      return u ? (this.meta.roles.find((r) => r.id === u.roleId) || null) : null;
    },
    can(moduleId) {
      if (moduleId === 'attendance') return this.canViewOwnAttendance() || this.canManageAttendance();
      const role = this.currentRole();
      if (!role) return false;
      return role.modules.indexOf('*') >= 0 || role.modules.indexOf(moduleId) >= 0;
    },
    login(account, password) {
      if (this.remoteMode) {
        const boot = XF.api.login(String(account || '').trim(), String(password || ''));
        return this.applyBootstrap(boot) && this.currentUser();
      }
      const input = String(account || '').trim();
      const lower = input.toLowerCase();
      let u = this.meta.users.find((x) => String(x.account || '').trim().toLowerCase() === lower);
      if (!u && this.data && Array.isArray(this.data.employees)) {
        const emp = this.data.employees.find((e) => String(e.code || '').trim().toLowerCase() === lower);
        if (emp) u = this.userForEmployee(emp);
      }
      if (!u) throw new Error('账号或工号不存在');
      if (u.status !== '启用') throw new Error('该账号已被停用');
      if (u.employeeId && this.data && Array.isArray(this.data.employees)) {
        const emp = this.data.employees.find((e) => e.id === u.employeeId);
        if (emp && emp.status === '离职') throw new Error('该员工已离职，账号已停用');
      }
      if (u.password !== String(password || '')) throw new Error('密码不正确');
      u.lastLoginAt = util.nowStr();
      this.meta.currentUserId = u.id;
      this.save();
      return u;
    },
    logout() {
      if (this.remoteMode) {
        try { XF.api.logout(); } catch (e) { /* 清理本地状态 */ }
        this.meta = null;
        this.data = null;
        this.companyData = {};
        return;
      }
      if (this.meta) this.meta.currentUserId = null;
      this.save();
    },
    userName(id) {
      if (!this.meta) return '';
      const u = this.meta.users.find((x) => x.id === id);
      return u ? u.name : '';
    },
    roleName(id) {
      if (!this.meta) return '';
      const r = this.meta.roles.find((x) => x.id === id);
      return r ? r.name : '';
    },
    currentCompanyId() { return this.data ? this.data.company.id : (this.meta ? this.meta.currentCompanyId : null); },

    /* ---------------- 公司 / 账套 ---------------- */
    createCompany(name) {
      const n = String(name || '').trim();
      if (!n) throw new Error('请输入公司名称');
      if (this.meta.companies.some((c) => c.name === n)) throw new Error('公司名称已存在');
      const comp = { id: util.uid('co'), name: n, createdAt: util.nowStr() };
      this.meta.companies.push(comp);
      const data = newCompanyData(comp);
      if (this.remoteMode) {
        this.companyData[comp.id] = data;
        this.save();
        return comp;
      }
      XF.storage.set(DATA_PREFIX + comp.id, data);
      this.save();
      return comp;
    },
    switchCompany(id) {
      if (!this.meta.companies.some((c) => c.id === id)) throw new Error('公司不存在');
      this.save();
      this.meta.currentCompanyId = id;
      let data;
      if (this.remoteMode) {
        data = this.companyData[id];
        if (!data) {
          const comp = this.meta.companies.find((c) => c.id === id);
          data = newCompanyData(comp);
          this.companyData[id] = data;
        }
      } else {
        data = XF.storage.get(DATA_PREFIX + id, null);
        if (!data) {
          const comp = this.meta.companies.find((c) => c.id === id);
          data = newCompanyData(comp);
          XF.storage.set(DATA_PREFIX + id, data);
        }
      }
      this.ensureOrgData(data);
      this.data = data;
      this.ensureBaseRoles();
      this.linkEmployeeUsers();
      this.save();
      return data;
    },
    resetDemo() {
      let demo = this.meta.companies.find((c) => c.id === DEMO_ID);
      if (!demo) {
        demo = { id: DEMO_ID, name: '晓枫科技有限公司', createdAt: util.nowStr() };
        this.meta.companies.unshift(demo);
      }
      this.meta.currentCompanyId = DEMO_ID;
      const data = this.createDemoData();
      if (this.remoteMode) {
        this.companyData[DEMO_ID] = data;
      } else {
        XF.storage.set(DATA_PREFIX + DEMO_ID, data);
      }
      this.data = data;
      this.linkEmployeeUsers();
      this.save();
      return data;
    },
    exportAll() {
      const out = { app: 'xiaofeng-erp', version: XF.version, exportedAt: util.nowStr(), meta: util.clone(this.meta), data: {} };
      this.meta.companies.forEach((c) => {
        const d = this.remoteMode ? this.companyData[c.id] : XF.storage.get(DATA_PREFIX + c.id, null);
        if (d) out.data[c.id] = d;
      });
      if (this.data && this.data.company) out.data[this.data.company.id] = util.clone(this.data);
      return out;
    },
    legacyLocalData() {
      const meta = XF.storage.get(META_KEY, null);
      if (!meta || !Array.isArray(meta.companies) || !Array.isArray(meta.roles) || !Array.isArray(meta.users)) return null;
      const data = {};
      meta.companies.forEach((c) => {
        const d = XF.storage.get(DATA_PREFIX + c.id, null);
        if (d) data[c.id] = d;
      });
      if (!Object.keys(data).length) return null;
      return { app: 'xiaofeng-erp', version: XF.version, exportedAt: util.nowStr(), meta: meta, data: data };
    },
    clearLegacyLocalData() {
      const meta = XF.storage.get(META_KEY, null);
      const keys = [META_KEY];
      if (meta && Array.isArray(meta.companies)) meta.companies.forEach((c) => keys.push(DATA_PREFIX + c.id));
      keys.forEach((k) => XF.storage.remove(k));
    },
    importAll(payload) {
      if (!payload || payload.app !== 'xiaofeng-erp' || !payload.meta || !payload.data) {
        throw new Error('备份文件格式不正确');
      }
      const meta = util.clone(payload.meta);
      if (!Array.isArray(meta.users) || !Array.isArray(meta.roles) || !Array.isArray(meta.companies)) {
        throw new Error('备份文件缺少必要数据');
      }
      if (this.remoteMode) {
        const currentUserId = this.meta ? this.meta.currentUserId : null;
        if (currentUserId) meta.currentUserId = currentUserId;
        if (currentUserId && !meta.users.some((u) => u.id === currentUserId)) {
          throw new Error('备份文件中没有当前登录用户，无法导入');
        }
        this.meta = meta;
        this.ensureBaseRoles();
        this.meta.currentCompanyId = meta.currentCompanyId || (meta.companies[0] && meta.companies[0].id);
        this.companyData = {};
        Object.keys(payload.data).forEach((cid) => {
          if (!payload.data[cid]) return;
          this.ensureOrgData(payload.data[cid]);
          this.companyData[cid] = payload.data[cid];
        });
        this.data = this.companyData[this.meta.currentCompanyId];
        if (!this.data) {
          const comp = meta.companies.find((c) => c.id === this.meta.currentCompanyId) || meta.companies[0];
          this.meta.currentCompanyId = comp.id;
          this.data = newCompanyData(comp);
          this.companyData[comp.id] = this.data;
        }
        this.linkEmployeeUsers();
        this.save();
        return this.data;
      }
      meta.currentUserId = null;
      XF.storage.set(META_KEY, meta);
      Object.keys(payload.data).forEach((cid) => {
        if (payload.data[cid]) this.ensureOrgData(payload.data[cid]);
        XF.storage.set(DATA_PREFIX + cid, payload.data[cid]);
      });
      this.meta = meta;
      this.ensureBaseRoles();
      this.meta.currentCompanyId = meta.currentCompanyId || meta.companies[0].id;
      this.data = payload.data[this.meta.currentCompanyId];
      if (!this.data) {
        const comp = meta.companies.find((c) => c.id === this.meta.currentCompanyId) || meta.companies[0];
        this.meta.currentCompanyId = comp.id;
        this.data = newCompanyData(comp);
        XF.storage.set(DATA_PREFIX + comp.id, this.data);
      }
      this.linkEmployeeUsers();
      this.save();
      return this.data;
    },

    /* ---------------- 通用辅助 ---------------- */
    log(action, detail) {
      if (!this.data) return;
      this.data.logs.unshift({
        id: util.uid('log'), time: util.nowStr(), user: this.currentUserName(),
        action: action || '', detail: detail || ''
      });
      if (this.data.logs.length > 300) this.data.logs.length = 300;
    },
    commit() { if (!this._seeding) this.save(); },
    nextNo(prefix, date) {
      const d = String(date || util.todayStr()).slice(0, 7).replace('-', '');
      const key = prefix + d;
      this.data.counters[key] = (this.data.counters[key] || 0) + 1;
      return prefix + d + String(this.data.counters[key]).padStart(3, '0');
    },
    account(code) { return this.data.accounts.find((a) => a.code === code); },
    product(id) { return this.data.products.find((p) => p.id === id); },
    customer(id) { return this.data.customers.find((c) => c.id === id); },
    supplier(id) { return this.data.suppliers.find((s) => s.id === id); },
    warehouse(id) { return this.data.warehouses.find((w) => w.id === id); },
    employee(id) { return this.data.employees.find((e) => e.id === id); },
    bom(id) { return this.data.boms.find((b) => b.id === id); },
    nameOf(kind, id) {
      const maps = { product: this.data.products, customer: this.data.customers, supplier: this.data.suppliers, warehouse: this.data.warehouses, employee: this.data.employees };
      const arr = maps[kind] || [];
      const row = arr.find((x) => x.id === id);
      return row ? row.name : '';
    },
    cashAccount(method) { return method === '现金' ? '1001' : '1002'; },
    inventoryAccount(product) { return product && product.type === '原材料' ? '1403' : '1405'; },
    methodAccount(method) { return this.cashAccount(method); },

    /* ---------------- 库存 ---------------- */
    stock(productId, warehouseId) {
      let s = 0;
      this.data.stockMovements.forEach((m) => {
        if (m.productId === productId && (!warehouseId || m.warehouseId === warehouseId)) s += Number(m.qty) || 0;
      });
      return util.round4(s);
    },
    totalStock(productId) { return this.stock(productId, null); },
    stockByWarehouse(productId) {
      const out = {};
      this.data.stockMovements.forEach((m) => {
        if (m.productId === productId) out[m.warehouseId] = util.round4((out[m.warehouseId] || 0) + (Number(m.qty) || 0));
      });
      return out;
    },
    inventoryValue() {
      let v = 0;
      this.data.products.forEach((p) => { v += this.totalStock(p.id) * (Number(p.cost) || 0); });
      return util.round2(v);
    },
    addMovement(opts) {
      const p = this.product(opts.productId);
      if (!p) throw new Error('商品不存在');
      const wh = this.warehouse(opts.warehouseId);
      if (!wh) throw new Error('仓库不存在');
      const qty = util.round4(Number(opts.qty) || 0);
      if (!qty) return null;
      const m = {
        id: util.uid('mov'), date: opts.date || util.todayStr(), type: opts.type || '其他',
        productId: p.id, warehouseId: wh.id, qty,
        unitCost: util.round4(Number(p.cost) || 0),
        refType: opts.refType || '', refId: opts.refId || '', refNo: opts.refNo || '',
        note: opts.note || '', createdBy: this.currentUserName(), createdAt: util.nowStr()
      };
      this.data.stockMovements.push(m);
      return m;
    },
    lowStock() {
      const rows = [];
      this.data.products.forEach((p) => {
        if (p.status === '停用') return;
        const safety = Number(p.safetyStock) || 0;
        const stock = this.totalStock(p.id);
        if (safety > 0 && stock < safety) rows.push({ product: p, stock, safety, shortage: util.round4(safety - stock) });
      });
      rows.sort((a, b) => b.shortage - a.shortage);
      return rows;
    },
    inUse(kind, id) {
      const d = this.data;
      if (kind === 'customer') return d.salesOrders.some((o) => o.customerId === id) || d.quotes.some((o) => o.customerId === id) || d.afterSales.some((o) => o.customerId === id);
      if (kind === 'supplier') return d.purchaseOrders.some((o) => o.supplierId === id);
      if (kind === 'warehouse') return d.stockMovements.some((m) => m.warehouseId === id) || d.salesOrders.some((o) => o.warehouseId === id) || d.purchaseOrders.some((o) => o.warehouseId === id) || d.transfers.some((t) => t.fromWarehouseId === id || t.toWarehouseId === id) || d.productionOrders.some((o) => o.warehouseId === id || o.materialWarehouseId === id);
      if (kind === 'product') {
        if (this.totalStock(id) !== 0) return true;
        return d.stockMovements.some((m) => m.productId === id) || d.salesOrders.some((o) => o.items.some((i) => i.productId === id)) || d.quotes.some((o) => o.items.some((i) => i.productId === id)) || d.purchaseOrders.some((o) => o.items.some((i) => i.productId === id)) || d.boms.some((b) => b.productId === id || b.items.some((i) => i.productId === id)) || d.productionOrders.some((o) => o.productId === id) || d.transfers.some((t) => t.items.some((i) => i.productId === id)) || d.stockCounts.some((c) => c.items.some((i) => i.productId === id)) || d.afterSales.some((a) => a.productId === id);
      }
      if (kind === 'employee') return d.payrolls.some((p) => p.employeeId === id) || d.attendance.some((a) => a.employeeId === id);
      return false;
    },

    /* ---------------- 单据金额 ---------------- */
    computeTotals(items, taxRate) {
      const subtotal = util.round2((items || []).reduce((s, it) => s + (Number(it.amount) || 0), 0));
      const rate = Number(taxRate) || 0;
      const tax = util.round2(subtotal * rate / 100);
      return { subtotal, tax, total: util.round2(subtotal + tax) };
    },
    formatAmounts(order) {
      return Object.assign({}, order, { subtotal: util.round2(order.subtotal || 0), tax: util.round2(order.tax || 0), total: util.round2(order.total || 0) });
    },
    paid(orderType, orderId) {
      let s = 0;
      this.data.payments.forEach((p) => { if (p.orderType === orderType && p.orderId === orderId) s += Number(p.amount) || 0; });
      return util.round2(s);
    },
    outstanding(orderType, order) {
      return util.round2((Number(order.total) || 0) - this.paid(orderType, order.id));
    },
    normalizeItems(items, mode) {
      if (!Array.isArray(items)) throw new Error('请至少添加一条商品明细');
      return items.map((it) => {
        const p = this.product(it.productId);
        if (!p) throw new Error('明细中存在无效商品');
        const qty = util.round4(Number(it.qty) || 0);
        if (qty <= 0) throw new Error('商品「' + p.name + '」的数量必须大于 0');
        const fallback = mode === 'purchase' ? (p.purchasePrice != null ? p.purchasePrice : p.cost) : p.salePrice;
        const price = util.round2(it.price == null || it.price === '' ? Number(fallback) || 0 : Number(it.price) || 0);
        return { productId: p.id, qty, price, amount: util.round2(qty * price) };
      });
    },
    nextSaleNo(date) { return this.nextNo('XS', date); },

    /* ---------------- 销售订单 ---------------- */
    createSalesOrder(payload) {
      const customer = this.customer(payload.customerId);
      if (!customer) throw new Error('请选择客户');
      const wh = this.warehouse(payload.warehouseId);
      if (!wh) throw new Error('请选择发货仓库');
      const items = this.normalizeItems(payload.items, 'sale');
      if (!items.length) throw new Error('销售订单至少需要一条商品明细');
      const taxRate = payload.taxRate == null || payload.taxRate === '' ? Number(this.data.company.taxRate) || 0 : Number(payload.taxRate) || 0;
      const totals = this.computeTotals(items, taxRate);
      const date = payload.date || util.todayStr();
      const order = {
        id: util.uid('so'), no: this.nextNo('XS', date), date, customerId: customer.id, warehouseId: wh.id,
        items, taxRate, subtotal: totals.subtotal, tax: totals.tax, total: totals.total,
        status: '草稿', note: payload.note || '', quoteId: payload.quoteId || null,
        createdAt: util.nowStr(), createdBy: this.currentUserName()
      };
      this.data.salesOrders.push(order);
      this.log('新建销售订单', order.no + ' · ' + customer.name + ' · ' + util.fmtMoney(order.total));
      this.commit();
      return order;
    },
    updateSalesOrder(id, payload) {
      const order = this.data.salesOrders.find((o) => o.id === id);
      if (!order) throw new Error('销售订单不存在');
      if (order.status !== '草稿') throw new Error('只有草稿状态的订单可以编辑');
      const customer = this.customer(payload.customerId);
      if (!customer) throw new Error('请选择客户');
      const wh = this.warehouse(payload.warehouseId);
      if (!wh) throw new Error('请选择发货仓库');
      const items = this.normalizeItems(payload.items, 'sale');
      if (!items.length) throw new Error('销售订单至少需要一条商品明细');
      const taxRate = payload.taxRate == null || payload.taxRate === '' ? Number(this.data.company.taxRate) || 0 : Number(payload.taxRate) || 0;
      const totals = this.computeTotals(items, taxRate);
      order.customerId = customer.id; order.warehouseId = wh.id; order.date = payload.date || order.date;
      order.items = items; order.taxRate = taxRate; order.subtotal = totals.subtotal; order.tax = totals.tax; order.total = totals.total;
      order.note = payload.note || '';
      this.log('编辑销售订单', order.no);
      this.commit();
      return order;
    },
    confirmSalesOrder(id) {
      const order = this.data.salesOrders.find((o) => o.id === id);
      if (!order) throw new Error('销售订单不存在');
      if (order.status !== '草稿') throw new Error('只有草稿订单可以确认');
      order.status = '待发货';
      order.confirmedAt = util.todayStr();
      this.log('确认销售订单', order.no + ' 已进入待发货');
      this.commit();
      return order;
    },
    shipSalesOrder(id, opts) {
      const order = this.data.salesOrders.find((o) => o.id === id);
      if (!order) throw new Error('销售订单不存在');
      if (order.status !== '待发货') throw new Error('只有待发货订单可以执行发货');
      const date = (opts && opts.date) || util.todayStr();
      const need = {};
      order.items.forEach((it) => { need[it.productId] = (need[it.productId] || 0) + it.qty; });
      Object.keys(need).forEach((pid) => {
        const p = this.product(pid);
        const s = this.stock(pid, order.warehouseId);
        if (s + 0.0001 < need[pid]) {
          throw new Error('库存不足：' + p.name + ' 在「' + this.warehouse(order.warehouseId).name + '」现有 ' + s + '，需要 ' + need[pid]);
        }
      });
      const cogsByAccount = {};
      let costTotal = 0;
      order.items.forEach((it) => {
        const p = this.product(it.productId);
        this.addMovement({ date, type: '销售出库', productId: it.productId, warehouseId: order.warehouseId, qty: -it.qty, refType: 'sales', refId: order.id, refNo: order.no, note: '销售订单 ' + order.no + ' 发货' });
        const unitCost = util.round4(Number(p.cost) || 0);
        it.cost = unitCost;
        it.costAmount = util.round2(it.qty * unitCost);
        costTotal += it.costAmount;
        const acct = this.inventoryAccount(p);
        cogsByAccount[acct] = util.round2((cogsByAccount[acct] || 0) + it.costAmount);
      });
      costTotal = util.round2(costTotal);
      const journalLines = [
        { account: '1122', debit: order.total, memo: '销售应收 ' + order.no },
        { account: '6001', credit: order.subtotal, memo: '销售收入 ' + order.no }
      ];
      if (order.tax > 0) journalLines.push({ account: '2221', credit: order.tax, memo: '销项税额 ' + order.no });
      if (costTotal > 0) {
        journalLines.push({ account: '6401', debit: costTotal, memo: '结转销售成本 ' + order.no });
        Object.keys(cogsByAccount).forEach((acct) => {
          const amt = cogsByAccount[acct];
          if (amt > 0) journalLines.push({ account: acct, credit: amt, memo: '结转库存成本 ' + order.no });
        });
      }
      this.addJournal({ date, memo: '销售发货 ' + order.no, source: '销售发货', refType: 'sales', refId: order.id, lines: journalLines });
      order.status = '已发货';
      order.shippedAt = date;
      order.costTotal = costTotal;
      const paid = this.paid('sales', order.id);
      if (paid >= order.total - 0.005) { order.status = '已完成'; order.completedAt = date; }
      this.log('销售发货', order.no + ' · ' + this.customer(order.customerId).name + ' · 收入 ' + util.fmtMoney(order.subtotal));
      this.commit();
      return order;
    },
    receiveSalesPayment(id, opts) {
      const order = this.data.salesOrders.find((o) => o.id === id);
      if (!order) throw new Error('销售订单不存在');
      if (order.status === '草稿' || order.status === '待发货') throw new Error('订单发货后才能登记收款');
      if (order.status === '已完成' || order.status === '已取消') throw new Error('该订单已结清或已取消');
      const paid = this.paid('sales', id);
      const outstanding = util.round2(order.total - paid);
      let amount = util.round2(Number(opts && opts.amount) || 0);
      if (amount <= 0) throw new Error('收款金额必须大于 0');
      if (amount > outstanding + 0.01) throw new Error('收款金额不能超过未收金额 ' + util.fmtMoney(outstanding));
      if (amount > outstanding) amount = outstanding;
      const date = (opts && opts.date) || util.todayStr();
      const method = (opts && opts.method) || '银行转账';
      const payment = {
        id: util.uid('pay'), no: this.nextNo('SK', date), date, orderType: 'sales', orderId: order.id,
        partyType: 'customer', partyId: order.customerId, amount, method, note: (opts && opts.note) || '',
        createdBy: this.currentUserName(), createdAt: util.nowStr()
      };
      this.data.payments.push(payment);
      this.addJournal({ date, memo: '销售收款 ' + order.no, source: '销售收款', refType: 'sales-pay', refId: payment.id, lines: [
        { account: this.cashAccount(method), debit: amount, memo: '销售回款 ' + order.no },
        { account: '1122', credit: amount, memo: '核销应收 ' + order.no }
      ] });
      const newPaid = this.paid('sales', id);
      if (newPaid >= order.total - 0.005) { order.status = '已完成'; order.completedAt = date; }
      this.log('销售收款', order.no + ' · ' + method + ' · ' + util.fmtMoney(amount));
      this.commit();
      return payment;
    },
    cancelSalesOrder(id) {
      const order = this.data.salesOrders.find((o) => o.id === id);
      if (!order) throw new Error('销售订单不存在');
      if (order.status !== '草稿' && order.status !== '待发货') throw new Error('只有草稿或待发货订单可以取消');
      if (this.paid('sales', id) > 0) throw new Error('该订单已有收款记录，无法取消');
      order.status = '已取消';
      this.log('取消销售订单', order.no);
      this.commit();
      return order;
    },
    deleteSalesOrder(id) {
      const order = this.data.salesOrders.find((o) => o.id === id);
      if (!order) throw new Error('销售订单不存在');
      if (order.status !== '草稿') throw new Error('只有草稿订单可以删除');
      this.data.salesOrders = this.data.salesOrders.filter((o) => o.id !== id);
      this.log('删除销售订单', order.no);
      this.commit();
    },

    /* ---------------- 报价单 ---------------- */
    createQuote(payload) {
      const customer = this.customer(payload.customerId);
      if (!customer) throw new Error('请选择客户');
      const wh = this.warehouse(payload.warehouseId);
      if (!wh) throw new Error('请选择预计发货仓库');
      const items = this.normalizeItems(payload.items, 'sale');
      const taxRate = payload.taxRate == null || payload.taxRate === '' ? Number(this.data.company.taxRate) || 0 : Number(payload.taxRate) || 0;
      const totals = this.computeTotals(items, taxRate);
      const date = payload.date || util.todayStr();
      const q = {
        id: util.uid('qt'), no: this.nextNo('BJ', date), date, customerId: customer.id, warehouseId: wh.id,
        items, taxRate, subtotal: totals.subtotal, tax: totals.tax, total: totals.total,
        status: '报价中', note: payload.note || '', createdAt: util.nowStr(), createdBy: this.currentUserName()
      };
      this.data.quotes.push(q);
      this.log('新建报价单', q.no + ' · ' + customer.name + ' · ' + util.fmtMoney(q.total));
      this.commit();
      return q;
    },
    updateQuote(id, payload) {
      const q = this.data.quotes.find((x) => x.id === id);
      if (!q) throw new Error('报价单不存在');
      if (q.status !== '报价中') throw new Error('只有报价中的报价单可以编辑');
      const customer = this.customer(payload.customerId);
      if (!customer) throw new Error('请选择客户');
      const wh = this.warehouse(payload.warehouseId);
      if (!wh) throw new Error('请选择预计发货仓库');
      const items = this.normalizeItems(payload.items, 'sale');
      const taxRate = payload.taxRate == null || payload.taxRate === '' ? Number(this.data.company.taxRate) || 0 : Number(payload.taxRate) || 0;
      const totals = this.computeTotals(items, taxRate);
      q.customerId = customer.id; q.warehouseId = wh.id; q.date = payload.date || q.date; q.items = items;
      q.taxRate = taxRate; q.subtotal = totals.subtotal; q.tax = totals.tax; q.total = totals.total; q.note = payload.note || '';
      this.log('编辑报价单', q.no);
      this.commit();
      return q;
    },
    convertQuote(id) {
      const q = this.data.quotes.find((x) => x.id === id);
      if (!q) throw new Error('报价单不存在');
      if (q.status !== '报价中') throw new Error('只有报价中的报价单可以转订单');
      const order = this.createSalesOrder({ customerId: q.customerId, warehouseId: q.warehouseId, date: util.todayStr(), items: q.items, taxRate: q.taxRate, note: '由报价单 ' + q.no + ' 转入', quoteId: q.id });
      q.status = '已转订单';
      q.orderId = order.id;
      this.log('报价转订单', q.no + ' → ' + order.no);
      this.commit();
      return order;
    },
    voidQuote(id) {
      const q = this.data.quotes.find((x) => x.id === id);
      if (!q) throw new Error('报价单不存在');
      if (q.status !== '报价中') throw new Error('只有报价中的报价单可以标记失效');
      q.status = '已失效';
      this.log('报价单失效', q.no);
      this.commit();
    },
    deleteQuote(id) {
      const q = this.data.quotes.find((x) => x.id === id);
      if (!q) throw new Error('报价单不存在');
      if (q.status === '已转订单') throw new Error('已转订单的报价单不可删除');
      this.data.quotes = this.data.quotes.filter((x) => x.id !== id);
      this.log('删除报价单', q.no);
      this.commit();
    },

    /* ---------------- 售后工单 ---------------- */
    saveAfterSales(payload, id) {
      const customer = this.customer(payload.customerId);
      if (!customer) throw new Error('请选择客户');
      const date = payload.date || util.todayStr();
      if (id) {
        const row = this.data.afterSales.find((x) => x.id === id);
        if (!row) throw new Error('售后工单不存在');
        Object.assign(row, {
          customerId: customer.id, productId: payload.productId || '', date, issue: payload.issue || '',
          status: payload.status || row.status, assigneeId: payload.assigneeId || '', note: payload.note || ''
        });
        this.log('更新售后工单', row.no);
        this.commit();
        return row;
      }
      const row = {
        id: util.uid('as'), no: this.nextNo('SH', date), date, customerId: customer.id, productId: payload.productId || '',
        issue: payload.issue || '', status: payload.status || '待处理', assigneeId: payload.assigneeId || '',
        note: payload.note || '', createdAt: util.nowStr(), createdBy: this.currentUserName()
      };
      this.data.afterSales.push(row);
      this.log('新建售后工单', row.no + ' · ' + customer.name);
      this.commit();
      return row;
    },
    deleteAfterSales(id) {
      const row = this.data.afterSales.find((x) => x.id === id);
      if (!row) return;
      this.data.afterSales = this.data.afterSales.filter((x) => x.id !== id);
      this.log('删除售后工单', row.no);
      this.commit();
    },

    /* ---------------- 采购订单 ---------------- */
    createPurchaseOrder(payload) {
      const supplier = this.supplier(payload.supplierId);
      if (!supplier) throw new Error('请选择供应商');
      const wh = this.warehouse(payload.warehouseId);
      if (!wh) throw new Error('请选择入库仓库');
      const items = this.normalizeItems(payload.items, 'purchase');
      if (!items.length) throw new Error('采购订单至少需要一条商品明细');
      const taxRate = payload.taxRate == null || payload.taxRate === '' ? Number(this.data.company.taxRate) || 0 : Number(payload.taxRate) || 0;
      const totals = this.computeTotals(items, taxRate);
      const date = payload.date || util.todayStr();
      const order = {
        id: util.uid('po'), no: this.nextNo('CG', date), date, supplierId: supplier.id, warehouseId: wh.id,
        items, taxRate, subtotal: totals.subtotal, tax: totals.tax, total: totals.total,
        status: '草稿', note: payload.note || '', createdAt: util.nowStr(), createdBy: this.currentUserName()
      };
      this.data.purchaseOrders.push(order);
      this.log('新建采购订单', order.no + ' · ' + supplier.name + ' · ' + util.fmtMoney(order.total));
      this.commit();
      return order;
    },
    updatePurchaseOrder(id, payload) {
      const order = this.data.purchaseOrders.find((o) => o.id === id);
      if (!order) throw new Error('采购订单不存在');
      if (order.status !== '草稿') throw new Error('只有草稿状态的采购订单可以编辑');
      const supplier = this.supplier(payload.supplierId);
      if (!supplier) throw new Error('请选择供应商');
      const wh = this.warehouse(payload.warehouseId);
      if (!wh) throw new Error('请选择入库仓库');
      const items = this.normalizeItems(payload.items, 'purchase');
      const taxRate = payload.taxRate == null || payload.taxRate === '' ? Number(this.data.company.taxRate) || 0 : Number(payload.taxRate) || 0;
      const totals = this.computeTotals(items, taxRate);
      order.supplierId = supplier.id; order.warehouseId = wh.id; order.date = payload.date || order.date;
      order.items = items; order.taxRate = taxRate; order.subtotal = totals.subtotal; order.tax = totals.tax; order.total = totals.total;
      order.note = payload.note || '';
      this.log('编辑采购订单', order.no);
      this.commit();
      return order;
    },
    confirmPurchaseOrder(id) {
      const order = this.data.purchaseOrders.find((o) => o.id === id);
      if (!order) throw new Error('采购订单不存在');
      if (order.status !== '草稿') throw new Error('只有草稿采购订单可以确认');
      order.status = '待入库';
      order.confirmedAt = util.todayStr();
      this.log('确认采购订单', order.no + ' 已进入待入库');
      this.commit();
      return order;
    },
    receivePurchaseOrder(id, opts) {
      const order = this.data.purchaseOrders.find((o) => o.id === id);
      if (!order) throw new Error('采购订单不存在');
      if (order.status !== '待入库') throw new Error('只有待入库订单可以执行入库');
      const date = (opts && opts.date) || util.todayStr();
      const linesByAccount = {};
      order.items.forEach((it) => {
        const p = this.product(it.productId);
        const oldQty = this.totalStock(p.id);
        const oldCost = Number(p.cost) || Number(p.purchasePrice) || 0;
        this.addMovement({ date, type: '采购入库', productId: p.id, warehouseId: order.warehouseId, qty: it.qty, refType: 'purchase', refId: order.id, refNo: order.no, note: '采购订单 ' + order.no + ' 入库' });
        const newQty = oldQty + it.qty;
        p.cost = newQty > 0 ? util.round4((oldQty * oldCost + it.qty * it.price) / newQty) : it.price;
        p.purchasePrice = it.price;
        it.cost = it.price;
        const acct = this.inventoryAccount(p);
        linesByAccount[acct] = util.round2((linesByAccount[acct] || 0) + it.amount);
      });
      const jLines = Object.keys(linesByAccount).map((acct) => ({ account: acct, debit: linesByAccount[acct], memo: '采购入库 ' + order.no }));
      if (order.tax > 0) jLines.push({ account: '2221', debit: order.tax, memo: '进项税额 ' + order.no });
      jLines.push({ account: '2202', credit: order.total, memo: '采购应付 ' + order.no });
      this.addJournal({ date, memo: '采购入库 ' + order.no, source: '采购入库', refType: 'purchase', refId: order.id, lines: jLines });
      order.status = '已入库';
      order.receivedAt = date;
      this.log('采购入库', order.no + ' · ' + this.supplier(order.supplierId).name + ' · ' + util.fmtMoney(order.subtotal));
      this.commit();
      return order;
    },
    payPurchaseOrder(id, opts) {
      const order = this.data.purchaseOrders.find((o) => o.id === id);
      if (!order) throw new Error('采购订单不存在');
      if (order.status === '草稿' || order.status === '待入库') throw new Error('采购订单入库后才能登记付款');
      if (order.status === '已完成' || order.status === '已取消') throw new Error('该订单已结清或已取消');
      const paid = this.paid('purchase', id);
      const outstanding = util.round2(order.total - paid);
      let amount = util.round2(Number(opts && opts.amount) || 0);
      if (amount <= 0) throw new Error('付款金额必须大于 0');
      if (amount > outstanding + 0.01) throw new Error('付款金额不能超过未付金额 ' + util.fmtMoney(outstanding));
      if (amount > outstanding) amount = outstanding;
      const date = (opts && opts.date) || util.todayStr();
      const method = (opts && opts.method) || '银行转账';
      const payment = {
        id: util.uid('pay'), no: this.nextNo('FK', date), date, orderType: 'purchase', orderId: order.id,
        partyType: 'supplier', partyId: order.supplierId, amount, method, note: (opts && opts.note) || '',
        createdBy: this.currentUserName(), createdAt: util.nowStr()
      };
      this.data.payments.push(payment);
      this.addJournal({ date, memo: '采购付款 ' + order.no, source: '采购付款', refType: 'purchase-pay', refId: payment.id, lines: [
        { account: '2202', debit: amount, memo: '核销应付 ' + order.no },
        { account: this.cashAccount(method), credit: amount, memo: '采购付款 ' + order.no }
      ] });
      if (this.paid('purchase', id) >= order.total - 0.005) { order.status = '已完成'; order.completedAt = date; }
      this.log('采购付款', order.no + ' · ' + method + ' · ' + util.fmtMoney(amount));
      this.commit();
      return payment;
    },
    cancelPurchaseOrder(id) {
      const order = this.data.purchaseOrders.find((o) => o.id === id);
      if (!order) throw new Error('采购订单不存在');
      if (order.status !== '草稿' && order.status !== '待入库') throw new Error('只有草稿或待入库订单可以取消');
      if (this.paid('purchase', id) > 0) throw new Error('该订单已有付款记录，无法取消');
      order.status = '已取消';
      this.log('取消采购订单', order.no);
      this.commit();
      return order;
    },
    deletePurchaseOrder(id) {
      const order = this.data.purchaseOrders.find((o) => o.id === id);
      if (!order) throw new Error('采购订单不存在');
      if (order.status !== '草稿') throw new Error('只有草稿采购订单可以删除');
      this.data.purchaseOrders = this.data.purchaseOrders.filter((o) => o.id !== id);
      this.log('删除采购订单', order.no);
      this.commit();
    },

    /* ---------------- 库存调拨 / 盘点 ---------------- */
    createTransfer(payload) {
      const from = this.warehouse(payload.fromWarehouseId);
      const to = this.warehouse(payload.toWarehouseId);
      if (!from || !to) throw new Error('请选择调出和调入仓库');
      if (from.id === to.id) throw new Error('调出仓库和调入仓库不能相同');
      const items = (payload.items || []).map((it) => {
        const p = this.product(it.productId);
        if (!p) throw new Error('明细中存在无效商品');
        const qty = util.round4(Number(it.qty) || 0);
        if (qty <= 0) throw new Error('调拨数量必须大于 0');
        return { productId: p.id, qty };
      });
      if (!items.length) throw new Error('请至少添加一条调拨明细');
      const need = {};
      items.forEach((it) => { need[it.productId] = (need[it.productId] || 0) + it.qty; });
      Object.keys(need).forEach((pid) => {
        const s = this.stock(pid, from.id);
        if (s + 0.0001 < need[pid]) throw new Error('库存不足：' + this.nameOf('product', pid) + ' 在「' + from.name + '」现有 ' + s + '，需要 ' + need[pid]);
      });
      const date = payload.date || util.todayStr();
      const tr = {
        id: util.uid('tr'), no: this.nextNo('DB', date), date, fromWarehouseId: from.id, toWarehouseId: to.id,
        items, note: payload.note || '', createdAt: util.nowStr(), createdBy: this.currentUserName()
      };
      items.forEach((it) => {
        this.addMovement({ date, type: '调拨出库', productId: it.productId, warehouseId: from.id, qty: -it.qty, refType: 'transfer', refId: tr.id, refNo: tr.no, note: '调拨至 ' + to.name });
        this.addMovement({ date, type: '调拨入库', productId: it.productId, warehouseId: to.id, qty: it.qty, refType: 'transfer', refId: tr.id, refNo: tr.no, note: '由 ' + from.name + ' 调入' });
      });
      this.data.transfers.push(tr);
      this.log('库存调拨', tr.no + ' · ' + from.name + ' → ' + to.name);
      this.commit();
      return tr;
    },
    createStockCount(payload) {
      const wh = this.warehouse(payload.warehouseId);
      if (!wh) throw new Error('请选择盘点仓库');
      const date = payload.date || util.todayStr();
      const items = [];
      let gainTotal = 0, lossTotal = 0;
      const gainByAccount = {}, lossByAccount = {};
      (payload.items || []).forEach((it) => {
        const p = this.product(it.productId);
        if (!p) return;
        const systemQty = this.stock(p.id, wh.id);
        const actualQty = util.round4(Number(it.actualQty) || 0);
        const diff = util.round4(actualQty - systemQty);
        const cost = Number(p.cost) || 0;
        const amount = util.round2(diff * cost);
        items.push({ productId: p.id, systemQty, actualQty, diff, cost, amount });
        if (diff !== 0) {
          this.addMovement({ date, type: diff > 0 ? '盘盈' : '盘亏', productId: p.id, warehouseId: wh.id, qty: diff, refType: 'stock-count', refId: '', refNo: '', note: '盘点调整' });
          const acct = this.inventoryAccount(p);
          if (diff > 0) { gainTotal += amount; gainByAccount[acct] = util.round2((gainByAccount[acct] || 0) + amount); }
          else { lossTotal += -amount; lossByAccount[acct] = util.round2((lossByAccount[acct] || 0) + (-amount)); }
        }
      });
      const count = {
        id: util.uid('sc'), no: this.nextNo('PD', date), date, warehouseId: wh.id, items,
        note: payload.note || '', createdAt: util.nowStr(), createdBy: this.currentUserName()
      };
      const jLines = [];
      Object.keys(gainByAccount).forEach((acct) => { if (gainByAccount[acct] > 0) jLines.push({ account: acct, debit: gainByAccount[acct], memo: '盘盈 ' + count.no }); });
      Object.keys(lossByAccount).forEach((acct) => { if (lossByAccount[acct] > 0) jLines.push({ account: acct, credit: lossByAccount[acct], memo: '盘亏 ' + count.no }); });
      if (gainTotal > 0) jLines.push({ account: '6602', credit: util.round2(gainTotal), memo: '存货盘盈 ' + count.no });
      if (lossTotal > 0) jLines.push({ account: '6602', debit: util.round2(lossTotal), memo: '存货盘亏 ' + count.no });
      this.data.stockCounts.push(count);
      if (jLines.length) this.addJournal({ date, memo: '库存盘点 ' + count.no, source: '库存盘点', refType: 'stock-count', refId: count.id, lines: jLines });
      this.log('库存盘点', count.no + ' · ' + wh.name + ' · ' + items.filter((i) => i.diff !== 0).length + ' 项差异');
      this.commit();
      return count;
    },

    /* ---------------- 生产 / BOM ---------------- */
    saveBom(payload, id) {
      const product = this.product(payload.productId);
      if (!product) throw new Error('请选择成品');
      const baseQty = util.round4(Number(payload.baseQty) || 1);
      if (baseQty <= 0) throw new Error('基准产量必须大于 0');
      const matMap = {};
      (payload.items || []).forEach((it) => {
        if (!it.productId) return;
        if (it.productId === product.id) throw new Error('BOM 中不能包含成品自身');
        const qty = util.round4(Number(it.qty) || 0);
        if (qty <= 0) return;
        matMap[it.productId] = util.round4((matMap[it.productId] || 0) + qty);
      });
      const items = Object.keys(matMap).map((pid) => ({ productId: pid, qty: matMap[pid] }));
      if (!items.length) throw new Error('BOM 至少需要一种原材料');
      const dup = this.data.boms.find((b) => b.productId === product.id && b.id !== id);
      if (dup) throw new Error('该商品已存在 BOM，请先编辑原有 BOM');
      if (id) {
        const bom = this.bom(id);
        if (!bom) throw new Error('BOM 不存在');
        bom.productId = product.id; bom.baseQty = baseQty; bom.items = items; bom.note = payload.note || '';
        this.log('编辑 BOM', bom.no + ' · ' + product.name);
        this.commit();
        return bom;
      }
      const bom = { id: util.uid('bom'), no: this.nextNo('BOM', util.todayStr()), productId: product.id, baseQty, items, note: payload.note || '', createdAt: util.nowStr(), createdBy: this.currentUserName() };
      this.data.boms.push(bom);
      this.log('新建 BOM', bom.no + ' · ' + product.name);
      this.commit();
      return bom;
    },
    deleteBom(id) {
      const bom = this.bom(id);
      if (!bom) throw new Error('BOM 不存在');
      if (this.data.productionOrders.some((o) => o.bomId === id)) throw new Error('该 BOM 已被生产工单使用，无法删除');
      this.data.boms = this.data.boms.filter((b) => b.id !== id);
      this.log('删除 BOM', bom.no);
      this.commit();
    },
    bomUnitCost(bom) {
      if (!bom) return 0;
      let cost = 0;
      bom.items.forEach((it) => { const p = this.product(it.productId); if (p) cost += it.qty * (Number(p.cost) || 0); });
      return util.round2(cost / (Number(bom.baseQty) || 1));
    },
    materialNeedsForOrder(order) {
      const bom = this.bom(order.bomId) || this.data.boms.find((b) => b.productId === order.productId);
      if (!bom) return [];
      const needMap = {};
      bom.items.forEach((it) => {
        const qty = util.round4(order.qty * it.qty / (Number(bom.baseQty) || 1));
        needMap[it.productId] = util.round4((needMap[it.productId] || 0) + qty);
      });
      return Object.keys(needMap).map((pid) => {
        const p = this.product(pid);
        return { productId: pid, qty: needMap[pid], stock: this.totalStock(pid), shortage: Math.max(0, util.round4(needMap[pid] - this.totalStock(pid))), unitCost: p ? Number(p.cost) || 0 : 0 };
      });
    },
    createProductionOrder(payload) {
      const product = this.product(payload.productId);
      if (!product) throw new Error('请选择生产成品');
      const qty = util.round4(Number(payload.qty) || 0);
      if (qty <= 0) throw new Error('生产数量必须大于 0');
      const bom = payload.bomId ? this.bom(payload.bomId) : this.data.boms.find((b) => b.productId === product.id);
      if (!bom) throw new Error('该成品还没有 BOM，请先建立 BOM');
      const wh = this.warehouse(payload.warehouseId);
      const mwh = this.warehouse(payload.materialWarehouseId);
      if (!wh || !mwh) throw new Error('请选择成品仓库和领料仓库');
      const date = payload.date || util.todayStr();
      const order = {
        id: util.uid('mo'), no: this.nextNo('SC', date), date, productId: product.id, qty, bomId: bom.id,
        warehouseId: wh.id, materialWarehouseId: mwh.id, planDate: payload.planDate || date,
        dueDate: payload.dueDate || '', status: '草稿', note: payload.note || '',
        materialCost: 0, createdAt: util.nowStr(), createdBy: this.currentUserName()
      };
      this.data.productionOrders.push(order);
      this.log('新建生产工单', order.no + ' · ' + product.name + ' × ' + qty);
      this.commit();
      return order;
    },
    updateProductionOrder(id, payload) {
      const order = this.data.productionOrders.find((o) => o.id === id);
      if (!order) throw new Error('生产工单不存在');
      if (order.status !== '草稿') throw new Error('只有草稿生产工单可以编辑');
      const product = this.product(payload.productId);
      const bom = payload.bomId ? this.bom(payload.bomId) : this.data.boms.find((b) => product && b.productId === product.id && b.id === order.bomId);
      if (!product || !bom) throw new Error('请选择成品及对应 BOM');
      const qty = util.round4(Number(payload.qty) || 0);
      if (qty <= 0) throw new Error('生产数量必须大于 0');
      const wh = this.warehouse(payload.warehouseId);
      const mwh = this.warehouse(payload.materialWarehouseId);
      if (!wh || !mwh) throw new Error('请选择成品仓库和领料仓库');
      Object.assign(order, {
        productId: product.id, qty, bomId: bom.id, warehouseId: wh.id, materialWarehouseId: mwh.id,
        date: payload.date || order.date, planDate: payload.planDate || order.planDate, dueDate: payload.dueDate || '', note: payload.note || ''
      });
      this.log('编辑生产工单', order.no);
      this.commit();
      return order;
    },
    releaseProductionOrder(id) {
      const order = this.data.productionOrders.find((o) => o.id === id);
      if (!order) throw new Error('生产工单不存在');
      if (order.status !== '草稿') throw new Error('只有草稿工单可以下达');
      order.status = '已下达';
      order.releasedAt = util.todayStr();
      this.log('下达生产工单', order.no);
      this.commit();
      return order;
    },
    startProductionOrder(id, opts) {
      const order = this.data.productionOrders.find((o) => o.id === id);
      if (!order) throw new Error('生产工单不存在');
      if (order.status !== '已下达') throw new Error('只有已下达工单可以开始生产');
      const date = (opts && opts.date) || util.todayStr();
      const needs = this.materialNeedsForOrder(order).map((n) => Object.assign({}, n, { stock: this.stock(n.productId, order.materialWarehouseId) }));
      needs.forEach((n) => {
        if (n.stock + 0.0001 < n.qty) throw new Error('领料库存不足：' + this.nameOf('product', n.productId) + ' 在「' + this.warehouse(order.materialWarehouseId).name + '」现有 ' + n.stock + '，需要 ' + n.qty);
      });
      let materialCost = 0;
      const byAccount = {};
      const snapshot = [];
      needs.forEach((n) => {
        const p = this.product(n.productId);
        const unitCost = Number(p.cost) || 0;
        const amount = util.round2(n.qty * unitCost);
        materialCost += amount;
        snapshot.push({ productId: n.productId, qty: n.qty, unitCost: util.round4(unitCost), amount });
        this.addMovement({ date, type: '生产领料', productId: n.productId, warehouseId: order.materialWarehouseId, qty: -n.qty, refType: 'production', refId: order.id, refNo: order.no, note: '生产工单 ' + order.no + ' 领料' });
        const acct = this.inventoryAccount(p);
        byAccount[acct] = util.round2((byAccount[acct] || 0) + amount);
      });
      materialCost = util.round2(materialCost);
      if (materialCost > 0) {
        const lines = [{ account: '5001', debit: materialCost, memo: '生产领料 ' + order.no }];
        Object.keys(byAccount).forEach((acct) => { if (byAccount[acct] > 0) lines.push({ account: acct, credit: byAccount[acct], memo: '领用材料 ' + order.no }); });
        this.addJournal({ date, memo: '生产领料 ' + order.no, source: '生产领料', refType: 'production-start', refId: order.id, lines });
      }
      order.status = '生产中';
      order.startedAt = date;
      order.materialCost = materialCost;
      order.materials = snapshot;
      this.log('开始生产', order.no + ' · 领料成本 ' + util.fmtMoney(materialCost));
      this.commit();
      return order;
    },
    finishProductionOrder(id, opts) {
      const order = this.data.productionOrders.find((o) => o.id === id);
      if (!order) throw new Error('生产工单不存在');
      if (order.status !== '生产中') throw new Error('只有生产中的工单可以完工');
      const date = (opts && opts.date) || util.todayStr();
      const product = this.product(order.productId);
      if (!product) throw new Error('成品不存在');
      const unitCost = util.round4((Number(order.materialCost) || 0) / order.qty);
      const oldQty = this.totalStock(product.id);
      const oldCost = Number(product.cost) || 0;
      this.addMovement({ date, type: '生产入库', productId: product.id, warehouseId: order.warehouseId, qty: order.qty, refType: 'production', refId: order.id, refNo: order.no, note: '生产工单 ' + order.no + ' 完工入库' });
      const newQty = oldQty + order.qty;
      if (newQty > 0) product.cost = util.round4((oldQty * oldCost + order.qty * unitCost) / newQty);
      if (order.materialCost > 0) {
        this.addJournal({ date, memo: '生产完工 ' + order.no, source: '生产完工', refType: 'production-finish', refId: order.id, lines: [
          { account: '1405', debit: order.materialCost, memo: '产成品入库 ' + order.no },
          { account: '5001', credit: order.materialCost, memo: '结转生产成本 ' + order.no }
        ] });
      }
      order.status = '已完工';
      order.finishedAt = date;
      order.unitCost = unitCost;
      this.log('生产完工', order.no + ' · ' + product.name + ' × ' + order.qty + ' · 单位成本 ' + util.fmtMoney(unitCost));
      this.commit();
      return order;
    },
    cancelProductionOrder(id) {
      const order = this.data.productionOrders.find((o) => o.id === id);
      if (!order) throw new Error('生产工单不存在');
      if (order.status !== '草稿' && order.status !== '已下达') throw new Error('只有草稿或已下达工单可以取消；生产中工单请先完工');
      order.status = '已取消';
      this.log('取消生产工单', order.no);
      this.commit();
      return order;
    },
    deleteProductionOrder(id) {
      const order = this.data.productionOrders.find((o) => o.id === id);
      if (!order) throw new Error('生产工单不存在');
      if (order.status !== '草稿') throw new Error('只有草稿工单可以删除');
      this.data.productionOrders = this.data.productionOrders.filter((o) => o.id !== id);
      this.log('删除生产工单', order.no);
      this.commit();
    },
    materialRequirements() {
      const map = {};
      this.data.productionOrders.forEach((o) => {
        if (o.status !== '草稿' && o.status !== '已下达') return;
        const needs = this.materialNeedsForOrder(o);
        needs.forEach((n) => {
          if (!map[n.productId]) map[n.productId] = { productId: n.productId, product: this.product(n.productId), required: 0, stock: this.totalStock(n.productId), orders: [] };
          map[n.productId].required = util.round4(map[n.productId].required + n.qty);
          map[n.productId].orders.push({ no: o.no, qty: n.qty, product: this.nameOf('product', o.productId), status: o.status });
        });
      });
      return Object.keys(map).map((pid) => {
        const r = map[pid];
        r.shortage = Math.max(0, util.round4(r.required - r.stock));
        return r;
      }).sort((a, b) => b.shortage - a.shortage || b.required - a.required);
    },

    /* ---------------- 凭证 / 费用 / 工资 ---------------- */
    addJournal(opts) {
      const date = opts.date || util.todayStr();
      const raw = (opts.lines || []).filter((l) => l && l.account && (Number(l.debit) || Number(l.credit)));
      if (!raw.length) return null;
      const map = {};
      raw.forEach((l) => {
        const code = String(l.account);
        if (!this.account(code)) throw new Error('会计科目不存在：' + code);
        if (!map[code]) map[code] = { debit: 0, credit: 0, memo: '' };
        map[code].debit = util.round2(map[code].debit + (Number(l.debit) || 0));
        map[code].credit = util.round2(map[code].credit + (Number(l.credit) || 0));
        if (l.memo) map[code].memo = l.memo;
      });
      const lines = [];
      Object.keys(map).forEach((code) => {
        const net = util.round2(map[code].debit - map[code].credit);
        if (Math.abs(net) < 0.005) return;
        lines.push({ account: code, debit: net > 0 ? net : 0, credit: net < 0 ? -net : 0, memo: map[code].memo });
      });
      if (!lines.length) return null;
      const debitSum = util.round2(lines.reduce((s, l) => s + l.debit, 0));
      const creditSum = util.round2(lines.reduce((s, l) => s + l.credit, 0));
      if (Math.abs(debitSum - creditSum) > 0.01) throw new Error('凭证借贷不平衡：借方 ' + util.fmtMoney(debitSum) + '，贷方 ' + util.fmtMoney(creditSum));
      const journal = {
        id: util.uid('jrn'), no: this.nextNo('PZ', date), date, memo: opts.memo || '',
        source: opts.source || '手工凭证', refType: opts.refType || '', refId: opts.refId || '',
        lines, createdBy: this.currentUserName(), createdAt: util.nowStr()
      };
      this.data.journals.push(journal);
      return journal;
    },
    removeJournals(refType, refId) {
      const before = this.data.journals.length;
      this.data.journals = this.data.journals.filter((j) => !(j.refType === refType && j.refId === refId));
      return before - this.data.journals.length;
    },
    createManualJournal(payload) {
      const date = payload.date || util.todayStr();
      if (!payload.lines || !payload.lines.length) throw new Error('请至少填写两条分录');
      const journal = this.addJournal({ date, memo: payload.memo || '手工凭证', source: '手工凭证', refType: 'manual', lines: payload.lines });
      if (!journal) throw new Error('凭证内容为空或借贷金额为零');
      journal.refId = journal.id;
      this.log('新增凭证', journal.no + ' · ' + journal.memo + ' · ' + util.fmtMoney(journal.lines.reduce((s, l) => s + l.debit, 0)));
      this.commit();
      return journal;
    },
    deleteManualJournal(id) {
      const j = this.data.journals.find((x) => x.id === id);
      if (!j) throw new Error('凭证不存在');
      if (j.source !== '手工凭证') throw new Error('系统自动生成的凭证不可删除，请在对应业务单据中处理');
      this.data.journals = this.data.journals.filter((x) => x.id !== id);
      this.log('删除凭证', j.no);
      this.commit();
    },
    saveExpense(payload, id) {
      const amount = util.round2(Number(payload.amount) || 0);
      if (amount <= 0) throw new Error('费用金额必须大于 0');
      const account = this.account(payload.account);
      if (!account || account.type !== '费用') throw new Error('请选择费用类科目');
      const method = payload.method || '银行转账';
      const date = payload.date || util.todayStr();
      let expense;
      if (id) {
        expense = this.data.expenses.find((x) => x.id === id);
        if (!expense) throw new Error('费用记录不存在');
        this.removeJournals('expense', expense.id);
        Object.assign(expense, { date, category: payload.category || '其他', account: account.code, amount, method, payee: payload.payee || '', note: payload.note || '' });
        this.log('编辑费用', expense.no + ' · ' + util.fmtMoney(amount));
      } else {
        expense = {
          id: util.uid('exp'), no: this.nextNo('FY', date), date, category: payload.category || '其他',
          account: account.code, amount, method, payee: payload.payee || '', note: payload.note || '',
          createdAt: util.nowStr(), createdBy: this.currentUserName()
        };
        this.data.expenses.push(expense);
        this.log('新增费用', expense.no + ' · ' + expense.category + ' · ' + util.fmtMoney(amount));
      }
      this.addJournal({ date, memo: expense.category + (expense.payee ? ' · ' + expense.payee : ''), source: '费用支出', refType: 'expense', refId: expense.id, lines: [
        { account: account.code, debit: amount, memo: expense.category },
        { account: this.cashAccount(method), credit: amount, memo: expense.method || method }
      ] });
      this.commit();
      return expense;
    },
    deleteExpense(id) {
      const expense = this.data.expenses.find((x) => x.id === id);
      if (!expense) throw new Error('费用记录不存在');
      this.removeJournals('expense', id);
      this.data.expenses = this.data.expenses.filter((x) => x.id !== id);
      this.log('删除费用', expense.no);
      this.commit();
    },

    /* ---------------- 考勤记录 ---------------- */
    saveAttendance(payload, id) {
      payload = payload || {};
      if (!this.canManageAttendance()) throw new Error('当前岗位没有考勤管理权限');
      const date = String(payload.date || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('请选择考勤日期');
      const emp = this.employee(payload.employeeId);
      if (!emp) throw new Error('请选择员工');
      const status = String(payload.status || '');
      if ((XF.ATTENDANCE_STATUS || []).indexOf(status) < 0) throw new Error('请选择考勤状态');
      const overtimeHours = util.round2(Number(payload.overtimeHours) || 0);
      if (overtimeHours < 0) throw new Error('加班小时不能小于 0');
      const now = util.nowStr();
      const me = this.currentUser();
      const operator = me ? me.name : '';
      const existing = id ? (this.data.attendance || []).find((a) => a.id === id) : null;
      if (id && !existing) throw new Error('考勤记录不存在');
      if (existing) {
        if (this.data.attendance.some((a) => a.id !== existing.id && a.employeeId === emp.id && a.date === date)) throw new Error('该员工当天已有考勤记录');
        Object.assign(existing, { date, employeeId: emp.id, status, overtimeHours, note: payload.note || '', updatedAt: now, updatedBy: operator });
        this.log('编辑考勤', date + ' · ' + emp.name + ' · ' + status);
        this.commit();
        return existing;
      }
      if (emp.status === '离职') throw new Error('离职员工不能登记考勤');
      if (!this.attendanceRequiredForEmployee(emp)) throw new Error('该岗位无需考勤');
      if (this.data.attendance.some((a) => a.employeeId === emp.id && a.date === date)) throw new Error('该员工当天已有考勤记录');
      const row = { id: util.uid('att'), date, employeeId: emp.id, status, overtimeHours, note: payload.note || '', createdAt: now, createdBy: operator, updatedAt: now, updatedBy: operator };
      this.data.attendance.push(row);
      this.log('登记考勤', date + ' · ' + emp.name + ' · ' + status);
      this.commit();
      return row;
    },
    deleteAttendance(id) {
      if (!this.canManageAttendance()) throw new Error('当前岗位没有考勤管理权限');
      const row = (this.data.attendance || []).find((a) => a.id === id);
      if (!row) throw new Error('考勤记录不存在');
      const emp = this.employee(row.employeeId);
      this.data.attendance = this.data.attendance.filter((a) => a.id !== id);
      this.log('删除考勤', row.date + ' · ' + (emp ? emp.name : '') + ' · ' + row.status);
      this.commit();
    },
    generatePayroll(month, opts) {
      const m = String(month || '').slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(m)) throw new Error('请选择工资月份');
      const date = (opts && opts.date) || util.todayStr();
      const existing = new Set(this.data.payrolls.filter((p) => p.month === m).map((p) => p.employeeId));
      const created = [];
      this.data.employees.forEach((emp) => {
        if (emp.status === '离职' || existing.has(emp.id)) return;
        const att = this.data.attendance.filter((a) => a.employeeId === emp.id && String(a.date).slice(0, 7) === m);
        const overtimeHours = att.reduce((s, a) => s + (Number(a.overtimeHours) || 0), 0);
        const absenceDays = att.filter((a) => a.status === '缺勤').length;
        const base = util.round2(Number(emp.baseSalary) || 0);
        const allowance = util.round2(Number(emp.allowance) || 0);
        const overtimePay = util.round2(base / 21.75 / 8 * 1.5 * overtimeHours);
        const absenceDeduction = util.round2(base / 21.75 * absenceDays);
        const gross = util.round2(base + allowance + overtimePay - absenceDeduction);
        const social = util.round2(base * 0.105);
        const taxable = Math.max(0, gross - social - 5000);
        const tax = util.round2(taxable * 0.03);
        const net = util.round2(gross - social - tax);
        const rec = {
          id: util.uid('pr'), no: this.nextNo('GZ', date), month: m, employeeId: emp.id, employeeName: emp.name, dept: emp.dept,
          base, allowance, overtimePay, absenceDeduction, gross, social, tax, net,
          status: '待发放', createdAt: util.nowStr(), createdBy: this.currentUserName(), paidAt: null
        };
        this.data.payrolls.push(rec);
        created.push(rec);
      });
      let totalGross = util.round2(created.reduce((s, p) => s + p.gross, 0));
      if (created.length && totalGross > 0) {
        this.addJournal({ date, memo: '计提 ' + m + ' 工资', source: '工资计提', refType: 'payroll-gen', refId: m, lines: [
          { account: '6602', debit: totalGross, memo: '管理人员及员工工资 ' + m },
          { account: '2211', credit: totalGross, memo: '应付职工薪酬 ' + m }
        ] });
      }
      if (created.length) this.log('生成工资', m + ' · ' + created.length + ' 人 · 应发 ' + util.fmtMoney(totalGross));
      this.commit();
      return { created: created.length, totalGross };
    },
    payPayroll(id, opts) {
      const rec = this.data.payrolls.find((p) => p.id === id);
      if (!rec) throw new Error('工资记录不存在');
      if (rec.status === '已发放') throw new Error('该工资已发放');
      const date = (opts && opts.date) || util.todayStr();
      const lines = [
        { account: '2211', debit: rec.gross, memo: '发放工资 ' + rec.employeeName },
        { account: '1002', credit: rec.net, memo: '实发工资 ' + rec.employeeName }
      ];
      if (rec.tax > 0) lines.push({ account: '2221', credit: rec.tax, memo: '代扣个税 ' + rec.employeeName });
      if (rec.social > 0) lines.push({ account: '2241', credit: rec.social, memo: '代扣社保 ' + rec.employeeName });
      this.addJournal({ date, memo: '发放工资 ' + rec.month + ' · ' + rec.employeeName, source: '工资发放', refType: 'payroll-pay', refId: rec.id, lines });
      rec.status = '已发放';
      rec.paidAt = date;
      this.log('发放工资', rec.no + ' · ' + rec.employeeName + ' · 实发 ' + util.fmtMoney(rec.net));
      this.commit();
      return rec;
    },

    /* ---------------- 审批 ---------------- */
    saveApproval(payload, id) {
      const title = String(payload.title || '').trim();
      if (!title) throw new Error('请输入审批标题');
      const date = payload.date || util.todayStr();
      if (id) {
        const row = this.data.approvals.find((a) => a.id === id);
        if (!row) throw new Error('审批单不存在');
        if (row.status !== '待审批') throw new Error('已处理的审批不可修改');
        const applicantId = payload.applicantId || row.applicantId;
        const approverId = payload.approverId || row.approverId;
        if (!approverId) throw new Error('请选择审批人');
        if (applicantId && approverId === applicantId) throw new Error('发起人不能同时作为审批人');
        Object.assign(row, { title, type: payload.type || '其他', amount: util.round2(Number(payload.amount) || 0), content: payload.content || '', applicantId, approverId });
        this.log('编辑审批', row.no);
        this.commit();
        return row;
      }
      const applicantId = payload.applicantId || (this.currentUser() ? this.currentUser().id : '');
      const approverId = payload.approverId || '';
      if (!approverId) throw new Error('请选择审批人');
      if (applicantId && approverId === applicantId) throw new Error('发起人不能同时作为审批人');
      const row = {
        id: util.uid('ap'), no: this.nextNo('SP', date), date, title, type: payload.type || '其他',
        amount: util.round2(Number(payload.amount) || 0), content: payload.content || '',
        applicantId, approverId, status: '待审批', createdAt: util.nowStr(), decidedAt: null, comment: ''
      };
      this.data.approvals.push(row);
      this.log('发起审批', row.no + ' · ' + row.title);
      this.commit();
      return row;
    },
    decideApproval(id, status, comment, approverId) {
      const row = this.data.approvals.find((a) => a.id === id);
      if (!row) throw new Error('审批单不存在');
      if (row.status !== '待审批') throw new Error('该审批已处理');
      if (status !== '已通过' && status !== '已驳回') throw new Error('审批结果无效');
      const me = this.currentUser();
      const approver = me ? me.id : (approverId || '');
      if (!approver) throw new Error('无法确定审批人');
      if (row.approverId && row.approverId !== approver) throw new Error('仅指定审批人可处理该审批');
      if (row.applicantId && approver === row.applicantId) throw new Error('发起人不能审批自己发起的事项');
      row.status = status;
      row.comment = comment || '';
      row.approverId = approver;
      row.decidedAt = util.nowStr();
      this.log('审批处理', row.no + ' · ' + status);
      this.commit();
      return row;
    },

    /* ---------------- 财务与经营分析 ---------------- */
    accountBalance(code, to) {
      let bal = 0;
      this.data.journals.forEach((j) => {
        if (to && j.date > to) return;
        j.lines.forEach((l) => { if (l.account === code) bal += (Number(l.debit) || 0) - (Number(l.credit) || 0); });
      });
      return util.round2(bal);
    },
    trialBalance(from, to) {
      const accounts = this.data.accounts;
      const sumBefore = {}, sumPeriod = {};
      this.data.journals.forEach((j) => {
        if (to && j.date > to) return;
        j.lines.forEach((l) => {
          if (from && j.date < from) {
            sumBefore[l.account] = sumBefore[l.account] || { debit: 0, credit: 0 };
            sumBefore[l.account].debit += l.debit; sumBefore[l.account].credit += l.credit;
          } else {
            sumPeriod[l.account] = sumPeriod[l.account] || { debit: 0, credit: 0 };
            sumPeriod[l.account].debit += l.debit; sumPeriod[l.account].credit += l.credit;
          }
        });
      });
      const rows = accounts.map((a) => {
        const b = sumBefore[a.code] || { debit: 0, credit: 0 };
        const p = sumPeriod[a.code] || { debit: 0, credit: 0 };
        const opening = util.round2(b.debit - b.credit);
        const periodDebit = util.round2(p.debit);
        const periodCredit = util.round2(p.credit);
        const ending = util.round2(opening + periodDebit - periodCredit);
        return {
          code: a.code, name: a.name, type: a.type,
          openingDebit: opening > 0 ? opening : 0, openingCredit: opening < 0 ? -opening : 0,
          periodDebit, periodCredit,
          endingDebit: ending > 0 ? ending : 0, endingCredit: ending < 0 ? -ending : 0,
          ending
        };
      });
      const total = rows.reduce((t, r) => {
        t.openingDebit += r.openingDebit; t.openingCredit += r.openingCredit;
        t.periodDebit += r.periodDebit; t.periodCredit += r.periodCredit;
        t.endingDebit += r.endingDebit; t.endingCredit += r.endingCredit;
        return t;
      }, { openingDebit: 0, openingCredit: 0, periodDebit: 0, periodCredit: 0, endingDebit: 0, endingCredit: 0 });
      Object.keys(total).forEach((k) => { total[k] = util.round2(total[k]); });
      return { rows, total };
    },
    profitStatement(from, to) {
      const accountMap = {};
      this.data.accounts.forEach((a) => { accountMap[a.code] = a; });
      const byAccount = {};
      this.data.journals.forEach((j) => {
        if (from && j.date < from) return;
        if (to && j.date > to) return;
        j.lines.forEach((l) => {
          if (!byAccount[l.account]) byAccount[l.account] = { debit: 0, credit: 0 };
          byAccount[l.account].debit += l.debit; byAccount[l.account].credit += l.credit;
        });
      });
      let revenue = 0, cost = 0;
      const expenseRows = [];
      let expenses = 0;
      this.data.accounts.forEach((a) => {
        const b = byAccount[a.code];
        if (!b) return;
        if (a.type === '收入') revenue += b.credit - b.debit;
        if (a.type === '成本') cost += b.debit - b.credit;
        if (a.type === '费用') {
          const amt = util.round2(b.debit - b.credit);
          expenses += amt;
          expenseRows.push({ code: a.code, name: a.name, amount: amt });
        }
      });
      revenue = util.round2(revenue); cost = util.round2(cost); expenses = util.round2(expenses);
      const grossProfit = util.round2(revenue - cost);
      return { revenue, cost, grossProfit, expenses, expenseRows, netProfit: util.round2(grossProfit - expenses) };
    },
    balanceSheet(to) {
      const assets = [], liabilities = [], equity = [];
      let totalAssets = 0, totalLiabilities = 0, totalEquityAccounts = 0;
      this.data.accounts.forEach((a) => {
        const bal = this.accountBalance(a.code, to);
        if (a.type === '资产') {
          const amt = util.round2(bal);
          if (Math.abs(amt) > 0.001) assets.push({ code: a.code, name: a.name, amount: amt });
          totalAssets += amt;
        } else if (a.type === '负债') {
          const amt = util.round2(-bal);
          if (Math.abs(amt) > 0.001) liabilities.push({ code: a.code, name: a.name, amount: amt });
          totalLiabilities += amt;
        } else if (a.type === '权益') {
          const amt = util.round2(-bal);
          if (Math.abs(amt) > 0.001) equity.push({ code: a.code, name: a.name, amount: amt });
          totalEquityAccounts += amt;
        }
      });
      const profit = this.profitStatement('0000-01-01', to).netProfit;
      totalAssets = util.round2(totalAssets); totalLiabilities = util.round2(totalLiabilities);
      totalEquityAccounts = util.round2(totalEquityAccounts);
      const totalEquity = util.round2(totalEquityAccounts + profit);
      return { assets, liabilities, equity, profit, totalAssets, totalLiabilities, totalEquityAccounts, totalEquity, totalLiabEquity: util.round2(totalLiabilities + totalEquity), balanced: Math.abs(totalAssets - (totalLiabilities + totalEquity)) < 0.05 };
    },

    /* ---------------- 查询与统计 ---------------- */
    activeSalesOrders() { return this.data.salesOrders.filter((o) => o.status === '已发货' || o.status === '已完成'); },
    activePurchaseOrders() { return this.data.purchaseOrders.filter((o) => o.status === '已入库' || o.status === '已完成'); },
    salesOrdersInRange(from, to) {
      return this.activeSalesOrders().filter((o) => { const d = o.shippedAt || o.date; return (!from || d >= from) && (!to || d <= to); });
    },
    purchaseOrdersInRange(from, to) {
      return this.activePurchaseOrders().filter((o) => { const d = o.receivedAt || o.date; return (!from || d >= from) && (!to || d <= to); });
    },
    paymentsInRange(from, to, orderType) {
      return this.data.payments.filter((p) => (!orderType || p.orderType === orderType) && (!from || p.date >= from) && (!to || p.date <= to));
    },
    expensesInRange(from, to) {
      return this.data.expenses.filter((e) => (!from || e.date >= from) && (!to || e.date <= to));
    },
    monthlySeries(months) {
      return (months || util.lastMonths(6)).map((m) => {
        const label = util.monthLabel(m);
        const sales = util.round2(this.activeSalesOrders().filter((o) => String(o.shippedAt || '').slice(0, 7) === m).reduce((s, o) => s + o.subtotal, 0));
        const purchase = util.round2(this.activePurchaseOrders().filter((o) => String(o.receivedAt || '').slice(0, 7) === m).reduce((s, o) => s + o.subtotal, 0));
        return { month: m, label, sales, purchase };
      });
    },
    productSalesInRange(from, to) {
      const map = {};
      this.salesOrdersInRange(from, to).forEach((o) => {
        o.items.forEach((it) => {
          const p = this.product(it.productId);
          if (!map[it.productId]) map[it.productId] = { productId: it.productId, product: p, qty: 0, revenue: 0, cost: 0 };
          map[it.productId].qty += it.qty;
          map[it.productId].revenue += it.amount;
          map[it.productId].cost += it.costAmount || 0;
        });
      });
      return Object.keys(map).map((pid) => {
        const r = map[pid];
        r.qty = util.round4(r.qty); r.revenue = util.round2(r.revenue); r.cost = util.round2(r.cost);
        r.grossProfit = util.round2(r.revenue - r.cost); r.margin = r.revenue ? util.round2(r.grossProfit / r.revenue * 100) : 0;
        return r;
      }).sort((a, b) => b.revenue - a.revenue);
    },
    customerSalesInRange(from, to) {
      const map = {};
      this.salesOrdersInRange(from, to).forEach((o) => {
        if (!map[o.customerId]) map[o.customerId] = { customerId: o.customerId, customer: this.customer(o.customerId), count: 0, revenue: 0, total: 0, paid: 0 };
        map[o.customerId].count++; map[o.customerId].revenue += o.subtotal; map[o.customerId].total += o.total;
      });
      this.paymentsInRange(from, to, 'sales').forEach((p) => {
        if (map[p.partyId]) map[p.partyId].paid += p.amount;
      });
      return Object.keys(map).map((cid) => {
        const r = map[cid];
        r.revenue = util.round2(r.revenue); r.total = util.round2(r.total); r.paid = util.round2(r.paid); r.ar = util.round2(r.total - r.paid);
        return r;
      }).sort((a, b) => b.revenue - a.revenue);
    },
    supplierPurchaseInRange(from, to) {
      const map = {};
      this.purchaseOrdersInRange(from, to).forEach((o) => {
        if (!map[o.supplierId]) map[o.supplierId] = { supplierId: o.supplierId, supplier: this.supplier(o.supplierId), count: 0, amount: 0, total: 0, paid: 0 };
        map[o.supplierId].count++; map[o.supplierId].amount += o.subtotal; map[o.supplierId].total += o.total;
      });
      this.paymentsInRange(from, to, 'purchase').forEach((p) => { if (map[p.partyId]) map[p.partyId].paid += p.amount; });
      return Object.keys(map).map((sid) => {
        const r = map[sid];
        r.amount = util.round2(r.amount); r.total = util.round2(r.total); r.paid = util.round2(r.paid); r.ap = util.round2(r.total - r.paid);
        return r;
      }).sort((a, b) => b.amount - a.amount);
    },
    arRows() {
      const rows = [];
      const today = util.todayStr();
      this.activeSalesOrders().forEach((o) => {
        const paid = this.paid('sales', o.id);
        const outstanding = util.round2(o.total - paid);
        if (outstanding <= 0.005) return;
        const cust = this.customer(o.customerId);
        const dueDays = cust && cust.dueDays != null ? Number(cust.dueDays) : Number(this.data.settings.salesDueDays) || 30;
        const dueDate = util.addDays(o.shippedAt || o.date, dueDays);
        const overdueDays = Math.max(0, util.daysBetween(dueDate, today));
        rows.push({ order: o, customer: cust, total: o.total, paid, outstanding, dueDate, overdueDays, bucket: agingBucket(overdueDays) });
      });
      rows.sort((a, b) => b.overdueDays - a.overdueDays || b.outstanding - a.outstanding);
      return rows;
    },
    apRows() {
      const rows = [];
      const today = util.todayStr();
      this.activePurchaseOrders().forEach((o) => {
        const paid = this.paid('purchase', o.id);
        const outstanding = util.round2(o.total - paid);
        if (outstanding <= 0.005) return;
        const sup = this.supplier(o.supplierId);
        const dueDays = sup && sup.dueDays != null ? Number(sup.dueDays) : Number(this.data.settings.purchaseDueDays) || 30;
        const dueDate = util.addDays(o.receivedAt || o.date, dueDays);
        const overdueDays = Math.max(0, util.daysBetween(dueDate, today));
        rows.push({ order: o, supplier: sup, total: o.total, paid, outstanding, dueDate, overdueDays, bucket: agingBucket(overdueDays) });
      });
      rows.sort((a, b) => b.overdueDays - a.overdueDays || b.outstanding - a.outstanding);
      return rows;
    },
    totalAR() { return util.round2(this.arRows().reduce((s, r) => s + r.outstanding, 0)); },
    totalAP() { return util.round2(this.apRows().reduce((s, r) => s + r.outstanding, 0)); },
    overdueAR() { return util.round2(this.arRows().filter((r) => r.overdueDays > 0).reduce((s, r) => s + r.outstanding, 0)); },
    customerBalance(customerId) { return util.round2(this.data.salesOrders.filter((o) => o.customerId === customerId && (o.status === '已发货' || o.status === '已完成')).reduce((s, o) => s + this.outstanding('sales', o), 0)); },
    supplierBalance(supplierId) { return util.round2(this.data.purchaseOrders.filter((o) => o.supplierId === supplierId && (o.status === '已入库' || o.status === '已完成')).reduce((s, o) => s + this.outstanding('purchase', o), 0)); },
    salesReceiptsInRange(from, to) { return util.round2(this.paymentsInRange(from, to, 'sales').reduce((s, p) => s + p.amount, 0)); },
    salesOutstandingAt() { return this.totalAR(); },
    payrollsForMonth(month) { return this.data.payrolls.filter((p) => p.month === month); },
    monthlySummary(months) {
      return this.monthlySeries(months).map((r) => {
        const from = r.month + '-01', to = util.endOfMonth(from);
        const ps = this.profitStatement(from, to);
        r.revenue = ps.revenue; r.netProfit = ps.netProfit; r.receipts = this.salesReceiptsInRange(from, to);
        return r;
      });
    },
    notificationReadKey() {
      const user = this.currentUser();
      const companyId = this.currentCompanyId();
      return user && companyId ? NOTIFY_READ_PREFIX + companyId + '_' + user.id : null;
    },
    notificationReadIds() {
      const key = this.notificationReadKey();
      if (!key) return new Set();
      const stored = XF.storage.get(key, []);
      return new Set(Array.isArray(stored) ? stored : []);
    },
    markNotificationsRead(ids) {
      const key = this.notificationReadKey();
      if (!key) return false;
      const read = this.notificationReadIds();
      let changed = false;
      (ids || []).forEach((id) => {
        if (id && !read.has(id)) {
          read.add(id);
          changed = true;
        }
      });
      if (changed) XF.storage.set(key, Array.from(read));
      return changed;
    },
    pruneNotificationReads(activeIds) {
      const key = this.notificationReadKey();
      if (!key) return false;
      const read = this.notificationReadIds();
      const active = new Set(Array.isArray(activeIds) ? activeIds : []);
      const kept = Array.from(read).filter((id) => active.has(id));
      if (kept.length === read.size) return false;
      XF.storage.set(key, kept);
      return true;
    },
    notifications() {
      const out = [];
      this.lowStock().forEach((r) => out.push({ id: 'stock:' + r.product.id, type: '库存预警', tone: 'red', title: r.product.name + ' 库存不足', text: '现有 ' + r.stock + ' ' + (r.product.unit || '') + '，安全库存 ' + r.safety + '，缺口 ' + r.shortage, module: 'inventory' }));
      this.arRows().filter((r) => r.overdueDays > 0).forEach((r) => out.push({ id: 'ar:' + r.order.id, type: '应收逾期', tone: 'amber', title: (r.customer ? r.customer.name : '客户') + ' 应收账款逾期', text: '订单 ' + r.order.no + ' 逾期 ' + r.overdueDays + ' 天，未收 ' + util.fmtMoney(r.outstanding), module: 'finance' }));
      this.data.approvals.filter((a) => a.status === '待审批').forEach((a) => out.push({ id: 'approval:' + a.id, type: '待审批', tone: 'blue', title: a.title, text: (a.type || '审批') + ' · ' + (a.applicantId ? this.userName(a.applicantId) : '') + ' 提交', module: 'oa' }));
      this.data.salesOrders.filter((o) => o.status === '待发货').forEach((o) => out.push({ id: 'sales:' + o.id, type: '待发货', tone: 'brand', title: o.no + ' 待发货', text: (this.customer(o.customerId) ? this.customer(o.customerId).name : '') + ' · ' + util.fmtMoney(o.total), module: 'sales' }));
      this.data.purchaseOrders.filter((o) => o.status === '待入库').forEach((o) => out.push({ id: 'purchase:' + o.id, type: '待入库', tone: 'purple', title: o.no + ' 待入库', text: (this.supplier(o.supplierId) ? this.supplier(o.supplierId).name : '') + ' · ' + util.fmtMoney(o.total), module: 'purchase' }));
      this.data.productionOrders.filter((o) => (o.status === '已下达' || o.status === '生产中') && o.dueDate && o.dueDate < util.todayStr()).forEach((o) => out.push({ id: 'production:' + o.id, type: '生产逾期', tone: 'red', title: o.no + ' 生产逾期', text: this.nameOf('product', o.productId) + ' × ' + o.qty + ' · 计划 ' + o.dueDate, module: 'production' }));
      this.data.payrolls.filter((p) => p.status === '待发放' && p.month <= util.todayStr().slice(0, 7)).forEach((p) => out.push({ id: 'payroll:' + p.id, type: '待发工资', tone: 'green', title: p.month + ' 工资待发放', text: p.employeeName + ' · 实发 ' + util.fmtMoney(p.net), module: 'hr' }));
      const read = this.notificationReadIds();
      out.forEach((n) => { n.read = read.has(n.id); });
      return out;
    }
  };

  function agingBucket(days) {
    if (days <= 0) return '未到期';
    if (days <= 30) return '1-30天';
    if (days <= 60) return '31-60天';
    if (days <= 90) return '61-90天';
    return '90天以上';
  }

  Store.ACCOUNT_DEFS = ACCOUNT_DEFS;
  Store.newCompanyData = newCompanyData;
  Store.DEPARTMENT_LEVELS = DEPARTMENT_LEVELS;
  Store.POSITION_LEVELS = POSITION_LEVELS;
  Store.DASHBOARD_TEMPLATES = DASHBOARD_TEMPLATES;
  Store.DASHBOARD_SCOPES = DASHBOARD_SCOPES;
  Store.DEFAULT_DEPARTMENTS = DEFAULT_DEPARTMENTS;
  Store.DEFAULT_POSITIONS = DEFAULT_POSITIONS;
  XF.Store = Store;
})(typeof window !== 'undefined' ? window : globalThis);
