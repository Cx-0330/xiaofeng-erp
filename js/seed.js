/* 晓枫 ERP · 演示账套数据 */
(function (root) {
  'use strict';
  const XF = root.XF = root.XF || {};
  const util = XF.util;
  const Store = XF.Store;

  Store.createDemoData = function () {
    const data = Store.newCompanyData({ id: 'demo', name: '晓枫科技有限公司' });
    data.company = Object.assign(data.company, {
      address: '上海市闵行区七莘路 1855 号 10 层', phone: '400-876-8200',
      email: 'hello@xiaofeng.example', taxRate: 13
    });
    data.settings = { salesDueDays: 30, purchaseDueDays: 30 };

    const prevData = this.data, prevSeeding = this._seeding;
    this.data = data;
    this._seeding = true;

    const today = util.todayStr();
    const year = new Date().getFullYear();
    const P = {
      shell: 'p_rm_shell', board: 'p_rm_board', motor: 'p_rm_motor', carton: 'p_rm_carton', power: 'p_rm_power',
      x1: 'p_fg_x1', g2: 'p_fg_g2', sensor: 'p_gd_sensor', adapter: 'p_gd_adapter'
    };
    const C = { tiancheng: 'c_tiancheng', huadong: 'c_huadong', lianchuang: 'c_lianchuang', yunhai: 'c_yunhai' };
    const S = { jiangbei: 's_jiangbei', shunda: 's_shunda', hengxin: 's_hengxin', hongda: 's_hongda' };
    const W = { sh: 'w_sh', sz: 'w_sz', fg: 'w_fg' };
    const E = { chen: 'e_chen', lin: 'e_lin', zhou: 'e_zhou', zhao: 'e_zhao', sun: 'e_sun', wu: 'e_wu' };

    try {
      /* 期初资本 */
      this.addJournal({
        date: util.monthDate(5, 1), memo: '期初实收资本', source: '期初余额', refType: 'opening', refId: 'demo-opening',
        lines: [{ account: '1002', debit: 1200000, memo: '股东投入注册资本' }, { account: '4001', credit: 1200000, memo: '实收资本' }]
      });

      /* 基础资料 */
      data.customers.push(
        { id: C.tiancheng, code: 'C001', name: '天成贸易有限公司', contact: '王倩', phone: '021-5588 1001', email: 'wangqian@tiancheng.example', address: '上海市徐汇区漕河泾开发区', creditLimit: 300000, dueDays: 30, status: '启用', note: '核心经销商', createdAt: util.nowStr() },
        { id: C.huadong, code: 'C002', name: '华东精密制造有限公司', contact: '李伟', phone: '0512-6688 2002', email: 'liwei@huadong.example', address: '江苏省苏州市工业园区', creditLimit: 500000, dueDays: 45, status: '启用', note: '战略客户', createdAt: util.nowStr() },
        { id: C.lianchuang, code: 'C003', name: '联创科技有限公司', contact: '张颖', phone: '010-8899 3003', email: 'zhangying@lianchuang.example', address: '北京市海淀区中关村软件园', creditLimit: 350000, dueDays: 30, status: '启用', note: '系统集成商', createdAt: util.nowStr() },
        { id: C.yunhai, code: 'C004', name: '云海实业（苏州）有限公司', contact: '陈涛', phone: '0512-6677 4004', email: 'chentao@yunhai.example', address: '江苏省苏州市相城区', creditLimit: 600000, dueDays: 60, status: '启用', note: '长期合作客户', createdAt: util.nowStr() }
      );
      data.suppliers.push(
        { id: S.jiangbei, code: 'S001', name: '江北电子材料有限公司', contact: '刘洋', phone: '025-8666 1001', email: 'liuyang@jiangbei.example', address: '江苏省南京市江宁区', dueDays: 30, status: '启用', note: '主板、电源模块供应商', createdAt: util.nowStr() },
        { id: S.shunda, code: 'S002', name: '顺达包装材料厂', contact: '周敏', phone: '0512-6555 2002', email: 'zhoumin@shunda.example', address: '江苏省苏州市吴中区', dueDays: 15, status: '启用', note: '包装纸箱供应商', createdAt: util.nowStr() },
        { id: S.hengxin, code: 'S003', name: '恒信机械配件有限公司', contact: '徐强', phone: '0573-8222 3003', email: 'xuqiang@hengxin.example', address: '浙江省嘉兴市南湖区', dueDays: 30, status: '启用', note: '外壳、电机组件供应商', createdAt: util.nowStr() },
        { id: S.hongda, code: 'S004', name: '宏达电子贸易有限公司', contact: '何静', phone: '021-6600 4004', email: 'hejing@hongda.example', address: '上海市普陀区', dueDays: 30, status: '启用', note: '传感器、适配器供应商', createdAt: util.nowStr() }
      );
      data.warehouses.push(
        { id: W.sh, code: 'W001', name: '上海主仓', location: '上海市闵行区七莘路 1855 号 B1', manager: '孙浩', phone: '021-5588 9001', status: '启用', note: '原材料及贸易商品仓', createdAt: util.nowStr() },
        { id: W.sz, code: 'W002', name: '苏州分仓', location: '苏州市工业园区星湖街 328 号', manager: '孙浩', phone: '0512-6688 9002', status: '启用', note: '华东区域成品前置仓', createdAt: util.nowStr() },
        { id: W.fg, code: 'W003', name: '成品仓', location: '上海市松江区晓枫生产基地', manager: '孙浩', phone: '021-6789 9003', status: '启用', note: '自产成品周转仓', createdAt: util.nowStr() }
      );
      data.products.push(
        { id: P.shell, code: 'RM-1001', name: '铝合金外壳', spec: 'AL-6063 / 阳极氧化', type: '原材料', category: '结构件', unit: '件', barcode: '6971000001001', purchasePrice: 85, salePrice: 0, cost: 85, safetyStock: 80, status: '启用', note: '', createdAt: util.nowStr() },
        { id: P.board, code: 'RM-1002', name: '控制主板', spec: 'XF-Board-V3', type: '原材料', category: '电子料', unit: '件', barcode: '6971000001002', purchasePrice: 260, salePrice: 0, cost: 260, safetyStock: 60, status: '启用', note: '', createdAt: util.nowStr() },
        { id: P.motor, code: 'RM-1003', name: '电机组件', spec: 'M-24V-15W', type: '原材料', category: '机电件', unit: '件', barcode: '6971000001003', purchasePrice: 140, salePrice: 0, cost: 140, safetyStock: 60, status: '启用', note: '', createdAt: util.nowStr() },
        { id: P.carton, code: 'RM-1004', name: '包装纸箱', spec: '400×300×220mm', type: '原材料', category: '包材', unit: '个', barcode: '6971000001004', purchasePrice: 6, salePrice: 0, cost: 6, safetyStock: 100, status: '启用', note: '', createdAt: util.nowStr() },
        { id: P.power, code: 'RM-1005', name: '电源模块', spec: 'AC-DC 12V/2A', type: '原材料', category: '电子料', unit: '件', barcode: '6971000001005', purchasePrice: 78, salePrice: 0, cost: 78, safetyStock: 50, status: '启用', note: '', createdAt: util.nowStr() },
        { id: P.x1, code: 'FG-2001', name: '智能温控器 X1', spec: 'Wi-Fi / 触控 / 白色', type: '成品', category: '智能家居', unit: '台', barcode: '6971000002001', purchasePrice: 0, salePrice: 1680, cost: 0, safetyStock: 30, status: '启用', note: '主力自产成品', createdAt: util.nowStr() },
        { id: P.g2, code: 'FG-2002', name: '智能网关 G2', spec: 'Zigbee / 蓝牙双模', type: '成品', category: '智能家居', unit: '台', barcode: '6971000002002', purchasePrice: 0, salePrice: 1080, cost: 0, safetyStock: 15, status: '启用', note: '自产成品', createdAt: util.nowStr() },
        { id: P.sensor, code: 'GD-3001', name: '温湿度传感器', spec: 'SHT-31 / RS485', type: '商品', category: '智能配件', unit: '个', barcode: '6971000003001', purchasePrice: 65, salePrice: 110, cost: 65, safetyStock: 50, status: '启用', note: '外采贸易商品', createdAt: util.nowStr() },
        { id: P.adapter, code: 'GD-3002', name: '电源适配器', spec: '5V/2A 白色', type: '商品', category: '智能配件', unit: '个', barcode: '6971000003002', purchasePrice: 30, salePrice: 55, cost: 30, safetyStock: 80, status: '启用', note: '外采贸易商品', createdAt: util.nowStr() }
      );
      data.employees.push(
        { id: E.chen, code: 'E001', name: '陈晓枫', departmentId: 'dept_exec', positionId: 'pos_exec_gm', dept: '经营层', position: '总经理（厂长）', level: '经营层', phone: '13800001001', email: 'chen@xiaofeng.example', hireDate: '2022-03-01', baseSalary: 22000, allowance: 1500, status: '在职', note: '', createdAt: util.nowStr() },
        { id: E.lin, code: 'E002', name: '林可', departmentId: 'dept_sales', positionId: 'pos_sales_manager', dept: '销售部', position: '销售经理', level: '部门负责人', phone: '13800001002', email: 'lin@xiaofeng.example', hireDate: '2022-06-15', baseSalary: 9000, allowance: 800, status: '在职', note: '', createdAt: util.nowStr() },
        { id: E.zhou, code: 'E003', name: '周远', departmentId: 'dept_prod', positionId: 'pos_prod_manager', dept: '生产部', position: '厂长/生产经理', level: '部门负责人', phone: '13800001003', email: 'zhou@xiaofeng.example', hireDate: '2022-08-01', baseSalary: 9000, allowance: 800, status: '在职', note: '', createdAt: util.nowStr() },
        { id: E.zhao, code: 'E004', name: '赵敏', departmentId: 'dept_fin', positionId: 'pos_fin_head', dept: '财务部', position: '财务负责人', level: '部门负责人', phone: '13800001004', email: 'zhao@xiaofeng.example', hireDate: '2023-01-10', baseSalary: 8000, allowance: 600, status: '在职', note: '', createdAt: util.nowStr() },
        { id: E.sun, code: 'E005', name: '孙浩', departmentId: 'dept_wh', positionId: 'pos_wh_supervisor', dept: '仓储物流部', position: '仓储主管', level: '主管', phone: '13800001005', email: 'sun@xiaofeng.example', hireDate: '2023-04-20', baseSalary: 7000, allowance: 500, status: '在职', note: '', createdAt: util.nowStr() },
        { id: E.wu, code: 'E006', name: '吴桐', departmentId: 'dept_hr', positionId: 'pos_hr_admin', dept: '行政人事部', position: '行政专员', level: '执行层', phone: '13800001006', email: 'wu@xiaofeng.example', hireDate: '2024-02-26', baseSalary: 6000, allowance: 400, status: '在职', note: '', createdAt: util.nowStr() }
      );

      /* BOM */
      this.saveBom({ productId: P.x1, baseQty: 1, items: [{ productId: P.shell, qty: 1 }, { productId: P.board, qty: 1 }, { productId: P.motor, qty: 1 }, { productId: P.carton, qty: 1 }], note: 'X1 标准 BOM' });
      this.saveBom({ productId: P.g2, baseQty: 1, items: [{ productId: P.shell, qty: 1 }, { productId: P.board, qty: 1 }, { productId: P.power, qty: 1 }, { productId: P.carton, qty: 1 }], note: 'G2 标准 BOM' });

      /* 6 个月滚动经营数据（从 5 个月前到当前月） */
      const purchases = {
        5: [
          { s: S.hengxin, items: [[P.shell, 300, 85], [P.motor, 120, 140]], rate: 1 },
          { s: S.jiangbei, items: [[P.board, 200, 260], [P.power, 100, 78]], rate: 1 },
          { s: S.shunda, items: [[P.carton, 200, 6]], rate: 1 },
          { s: S.hongda, items: [[P.sensor, 50, 65], [P.adapter, 60, 30]], rate: 1 }
        ],
        4: [
          { s: S.hengxin, items: [[P.shell, 100, 85], [P.motor, 80, 140]], rate: 1 },
          { s: S.jiangbei, items: [[P.board, 100, 260], [P.power, 50, 78]], rate: 1 },
          { s: S.shunda, items: [[P.carton, 100, 6]], rate: 1 }
        ],
        3: [
          { s: S.hengxin, items: [[P.shell, 50, 85], [P.motor, 50, 140]], rate: 0.7 },
          { s: S.jiangbei, items: [[P.board, 70, 260]], rate: 1 },
          { s: S.shunda, items: [[P.carton, 50, 6]], rate: 1 },
          { s: S.hongda, items: [[P.sensor, 30, 65], [P.adapter, 40, 30]], rate: 0.7 }
        ],
        2: [
          { s: S.hengxin, items: [[P.shell, 50, 85], [P.motor, 50, 140]], rate: 1 },
          { s: S.jiangbei, items: [[P.board, 80, 260]], rate: 1 }
        ],
        1: [
          { s: S.shunda, items: [[P.carton, 50, 6]], rate: 1 },
          { s: S.jiangbei, items: [[P.power, 50, 78]], rate: 1 }
        ],
        0: [
          { s: S.shunda, items: [[P.carton, 100, 6.5]], rate: 0 },
          { s: S.jiangbei, items: [[P.power, 30, 80]], rate: 0 }
        ]
      };
      const production = {
        5: { x1: 40, g2: 20 }, 4: { x1: 35, g2: 20 }, 3: { x1: 30, g2: 15 },
        2: { x1: 35, g2: 20 }, 1: { x1: 35, g2: 15 }, 0: { x1: 60, g2: 30 }
      };
      const sales = {
        5: { fg: { c: C.tiancheng, x1: 20, g2: 10, rate: 1 }, goods: { c: C.lianchuang, sensor: 5, adapter: 8, rate: 1 } },
        4: { fg: { c: C.huadong, x1: 30, g2: 15, rate: 1 }, goods: { c: C.yunhai, sensor: 8, adapter: 10, rate: 1 } },
        3: { fg: { c: C.lianchuang, x1: 25, g2: 12, rate: 0.8 }, goods: { c: C.tiancheng, sensor: 10, adapter: 12, rate: 0.8 } },
        2: { fg: { c: C.yunhai, x1: 35, g2: 18, rate: 1 }, goods: { c: C.huadong, sensor: 6, adapter: 8, rate: 1 } },
        1: { fg: { c: C.tiancheng, x1: 40, g2: 20, rate: 0.6 }, goods: { c: C.lianchuang, sensor: 9, adapter: 10, rate: 0.6 } },
        0: { fg: { c: C.huadong, x1: 58, g2: 30, rate: 0.3 }, goods: { c: C.yunhai, sensor: 7, adapter: 7, rate: 0.3 } }
      };

      for (let m = 5; m >= 0; m--) {
        /* 采购入库 */
        (purchases[m] || []).forEach((po) => {
          const order = this.createPurchaseOrder({
            supplierId: po.s, warehouseId: W.sh, date: util.monthDate(m, 2), taxRate: 13,
            items: po.items.map((x) => ({ productId: x[0], qty: x[1], price: x[2] })), note: '月度补货'
          });
          this.confirmPurchaseOrder(order.id);
          this.receivePurchaseOrder(order.id, { date: util.monthDate(m, 3) });
          if (po.rate > 0) {
            const amount = po.rate >= 1 ? order.total : util.round2(order.total * po.rate);
            this.payPurchaseOrder(order.id, { amount, date: util.monthDate(m, 25), method: '银行转账', note: po.rate >= 1 ? '按合同付款' : '预付 ' + Math.round(po.rate * 100) + '%' });
          }
        });

        /* 生产入库 */
        const prod = production[m];
        [['x1', P.x1], ['g2', P.g2]].forEach(([key, pid]) => {
          const order = this.createProductionOrder({
            productId: pid, qty: prod[key], warehouseId: W.fg, materialWarehouseId: W.sh,
            date: util.monthDate(m, 6), planDate: util.monthDate(m, 8), dueDate: util.monthDate(m, 14), note: '月度生产计划'
          });
          this.releaseProductionOrder(order.id);
          this.startProductionOrder(order.id, { date: util.monthDate(m, 9) });
          this.finishProductionOrder(order.id, { date: util.monthDate(m, 13) });
        });

        /* 销售出库与收款 */
        const sm = sales[m];
        [['fg', W.fg], ['goods', W.sh]].forEach(([key, wh]) => {
          const sp = sm[key];
          const items = key === 'fg'
            ? [{ productId: P.x1, qty: sp.x1, price: 1680 }, { productId: P.g2, qty: sp.g2, price: 1080 }]
            : [{ productId: P.sensor, qty: sp.sensor, price: 110 }, { productId: P.adapter, qty: sp.adapter, price: 55 }];
          const order = this.createSalesOrder({
            customerId: sp.c, warehouseId: wh, date: util.monthDate(m, 18), taxRate: 13, items,
            note: key === 'fg' ? '月度成品销售' : '月度配件销售'
          });
          this.confirmSalesOrder(order.id);
          this.shipSalesOrder(order.id, { date: util.monthDate(m, 18) });
          if (sp.rate > 0) {
            const amount = sp.rate >= 1 ? order.total : util.round2(order.total * sp.rate);
            this.receiveSalesPayment(order.id, {
              amount, date: m === 0 ? today : util.monthDate(m, 25), method: '银行转账',
              note: sp.rate >= 1 ? '客户全额回款' : '回款 ' + Math.round(sp.rate * 100) + '%'
            });
          }
        });

        /* 费用 */
        this.saveExpense({ date: util.monthDate(m, 1), category: '房租物业', account: '6602', amount: 8000, method: '银行转账', payee: '上海紫竹产业园', note: '月度租金及物业费' });
        this.saveExpense({ date: util.monthDate(m, 5), category: '水电通讯', account: '6602', amount: 1200, method: '银行转账', payee: '国家电网 / 电信', note: '水电及宽带' });
        if ([3, 1, 0].indexOf(m) >= 0) {
          this.saveExpense({ date: util.monthDate(m, 10), category: '市场推广', account: '6601', amount: 2000, method: '银行转账', payee: '品牌推广服务商', note: '线上推广与内容投放' });
        }
        if (m === 1) {
          this.saveExpense({ date: util.monthDate(m, 15), category: '差旅交通', account: '6601', amount: 1500, method: '银行转账', payee: '携程商旅', note: '华东客户拜访差旅' });
        }

        /* 月末调拨至苏州分仓 */
        if (m === 1) {
          this.createTransfer({
            date: util.monthDate(m, 26), fromWarehouseId: W.fg, toWarehouseId: W.sz,
            items: [{ productId: P.x1, qty: 5 }, { productId: P.g2, qty: 3 }], note: '华东区域备货'
          });
        }
      }

      /* 当前月进行中的生产与计划 */
      const inProgress = this.createProductionOrder({ productId: P.g2, qty: 6, warehouseId: W.fg, materialWarehouseId: W.sh, date: util.monthDate(0, 14), planDate: util.monthDate(0, 15), dueDate: util.addDays(today, 4), note: '当前在产批次' });
      this.releaseProductionOrder(inProgress.id);
      this.startProductionOrder(inProgress.id, { date: util.monthDate(0, 15) });
      const released = this.createProductionOrder({ productId: P.x1, qty: 12, warehouseId: W.fg, materialWarehouseId: W.sh, date: util.monthDate(0, 16), planDate: util.addDays(today, 2), dueDate: util.addDays(today, 7), note: '已下达待领料' });
      this.releaseProductionOrder(released.id);
      this.createProductionOrder({ productId: P.x1, qty: 200, warehouseId: W.fg, materialWarehouseId: W.sh, date: today, planDate: util.addDays(today, 10), dueDate: util.addDays(today, 45), note: '下一季度备货计划（待评审）' });
      const pendingPo = this.createPurchaseOrder({ supplierId: S.hongda, warehouseId: W.sh, date: today, taxRate: 13, items: [{ productId: P.sensor, qty: 50, price: 64 }, { productId: P.adapter, qty: 40, price: 30 }], note: '安全库存补货申请' });
      this.confirmPurchaseOrder(pendingPo.id);

      /* 待发货 / 草稿销售与报价 */
      const pending = this.createSalesOrder({
        customerId: C.lianchuang, warehouseId: W.fg, date: today, taxRate: 13,
        items: [{ productId: P.x1, qty: 15, price: 1680 }, { productId: P.g2, qty: 8, price: 1080 }], note: '客户催货，预计本周发货'
      });
      this.confirmSalesOrder(pending.id);
      this.createSalesOrder({
        customerId: C.yunhai, warehouseId: W.sh, date: today, taxRate: 13,
        items: [{ productId: P.sensor, qty: 20, price: 110 }, { productId: P.adapter, qty: 10, price: 55 }], note: '线上询价，待客户确认'
      });
      this.createQuote({
        customerId: C.tiancheng, warehouseId: W.fg, date: today, taxRate: 13,
        items: [{ productId: P.x1, qty: 30, price: 1680 }, { productId: P.g2, qty: 15, price: 1080 }], note: '年度框架协议报价，有效期 30 天'
      });

      /* 盘点记录 */
      this.createStockCount({
        date: today, warehouseId: W.sh, note: '月末抽盘，发现包装纸箱破损 1 个',
        items: [{ productId: P.carton, actualQty: this.stock(P.carton, W.sh) - 1 }]
      });

      /* 工资：上月发放，本月计提待发 */
      const prevMonth = util.monthDate(1, 1).slice(0, 7);
      const currentMonth = today.slice(0, 7);
      this.generatePayroll(prevMonth, { date: util.monthDate(1, 25) });
      this.data.payrolls.filter((p) => p.month === prevMonth).forEach((p) => this.payPayroll(p.id, { date: util.monthDate(1, 28) }));

      /* 本月考勤 */
      [
        [E.zhou, 5, '加班', 4, '赶制智能网关订单'],
        [E.lin, 6, '出差', 0, '拜访华东精密'],
        [E.zhao, 7, '请假', 0, '事假'],
        [E.sun, 8, '出勤', 2, '月末盘点准备'],
        [E.wu, 9, '缺勤', 0, '未打卡']
      ].forEach((x) => {
        const dt = util.monthDate(0, x[1]);
        this.data.attendance.push({ id: util.uid('att'), employeeId: x[0], date: dt, status: x[2], overtimeHours: x[3], note: x[4], createdAt: util.nowStr() });
      });
      this.generatePayroll(currentMonth, { date: today });

      /* 审批 */
      this.saveApproval({ title: '华东精密 8 折特批申请', type: '合同审批', amount: 15200, content: '客户年度框架协议要求对 X1 给予 8 折优惠，预计年采购 300 台，申请特批。', applicantId: 'u_sales', approverId: 'u_admin' });
      this.saveApproval({ title: '11 月差旅费用报销', type: '费用报销', amount: 2360, content: '华东客户拜访差旅费用：高铁 680 元、住宿 1,280 元、市内交通 400 元。', applicantId: 'u_sales', approverId: 'u_admin' });
      const leave = this.saveApproval({ title: '吴桐年假申请', type: '请假申请', amount: 0, content: '申请年假 2 天，部门工作已安排交接。', applicantId: 'u_hr', approverId: 'u_admin' });
      this.decideApproval(leave.id, '已通过', '同意，请做好工作交接。', 'u_admin');

      /* 公告 / 任务 / 日程 / 售后 */
      data.announcements.push(
        { id: 'ann_1', title: year + ' 年度经营目标与季度重点', content: '本年度重点推进智能温控器 X1 与智能网关 G2 的产能提升，严控库存周转与应收账款。请各部门围绕「订单交付、现金回笼、毛利改善」三条主线分解目标。', authorId: 'u_admin', createdAt: util.addDays(today, -3) + ' 09:00', pinned: true },
        { id: 'ann_2', title: '新版费用报销流程上线', content: '即日起所有差旅、招待费用统一通过协同办公提交审批，纸质单据请同步归档至财务部。单笔超过 5,000 元需附比价或合同说明。', authorId: 'u_admin', createdAt: util.addDays(today, -1) + ' 14:30', pinned: false }
      );
      data.tasks.push(
        { id: 'task_1', title: '完成华东精密年度对账', assigneeId: 'u_finance', dueDate: util.addDays(today, 2), priority: '高', status: '进行中', note: '核对 11 月应收账款与返利', createdAt: util.nowStr() },
        { id: 'task_2', title: '跟进联创科技 15 台温控器交期', assigneeId: 'u_sales', dueDate: util.addDays(today, 1), priority: '高', status: '待处理', note: '客户要求本周内发货', createdAt: util.nowStr() },
        { id: 'task_3', title: '整理本月仓库盘点差异', assigneeId: 'u_warehouse', dueDate: util.addDays(today, -1), priority: '中', status: '待处理', note: '重点核对包装纸箱与电源模块', createdAt: util.nowStr() }
      );
      data.events.push(
        { id: 'evt_1', title: '月度经营分析会', date: util.addDays(today, 3), time: '10:00', ownerId: 'u_admin', type: '会议', note: '会议室 A · 审议销售、库存与利润数据' },
        { id: 'evt_2', title: '联创科技需求评审', date: util.addDays(today, 5), time: '14:00', ownerId: 'u_sales', type: '客户拜访', note: '线上会议 · 提前准备 X1 报价方案' },
        { id: 'evt_3', title: '固定资产盘点', date: util.addDays(today, 8), time: '09:30', ownerId: 'u_finance', type: '盘点', note: '生产设备与办公设备' }
      );
      this.saveAfterSales({ customerId: C.huadong, productId: P.x1, date: util.addDays(today, -5), issue: '温控器 X1 显示异常，疑似固件问题', status: '处理中', assigneeId: 'u_sales', note: '已寄回一台检测，待研发反馈' });
      this.saveAfterSales({ customerId: C.tiancheng, productId: P.g2, date: util.addDays(today, -2), issue: '网关 G2 配网后偶发离线', status: '待处理', assigneeId: 'u_sales', note: '待技术支持远程排查' });
      this.saveAfterSales({ customerId: C.yunhai, productId: P.sensor, date: util.addDays(today, -12), issue: '传感器读数漂移', status: '已完成', assigneeId: 'u_warehouse', note: '已完成校准并出具检测报告' });

      this.normalizeDemoOwnership(data, { force: true });
      this.log('初始化演示账套', '已生成 6 个月经营数据、生产与财务演示单据');
    } finally {
      this._seeding = prevSeeding;
      if (prevData && !this.data) this.data = prevData;
    }
    return this.data;
  };
})(typeof window !== 'undefined' ? window : globalThis);
