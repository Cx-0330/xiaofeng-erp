/* 晓枫 ERP · 组织与审批权限制度参考 */
(function () {
  'use strict';
  const XF = window.XF = window.XF || {};
  XF.POLICY = {
    permissionTypes: [
      { name: '提议/发起', desc: '谁提出事项，谁对业务真实性负责' },
      { name: '审核', desc: '业务、技术、财务、质量等专业把关' },
      { name: '审批', desc: '最终拍板，通常只有一个最终审批人' },
      { name: '执行', desc: '采购、付款、发货、生产、盖章等落地动作' },
      { name: '知会/备案', desc: '财务、行政、档案留存与知会' }
    ],
    principles: [
      '金额分级：金额越大，审批层级越高。',
      '事项分级：常规事项下沉，例外事项上收。',
      '财务前置审核：预算、合同、发票、付款条件由财务审核。',
      '业务与财务分离：采购不能自己验收自己付款，销售不能自己收款自己核销。',
      '生产与质量分离：质检员不宜由生产班组长直接管理。',
      '审批人不能是同一事项的发起人兼执行人。',
      '最终审批人尽量唯一，避免“人人都批、人人不负责”。'
    ],
    matrix: [
      { cat: '计划预算', item: '年度生产计划/预算', initiator: '生产部、财务', reviewer: '财务负责人、厂长', approver: '总经理/执行董事', executor: '财务备案' },
      { cat: '采购', item: '单笔采购 ≤ 5000元', initiator: '采购员', reviewer: '需求部门确认、财务审核预算', approver: '部门经理/厂长', executor: '采购执行、仓库验收' },
      { cat: '采购', item: '单笔采购 5000—2万元', initiator: '采购员', reviewer: '生产/技术确认、财务审核', approver: '厂长/生产副总', executor: '采购执行、财务备案' },
      { cat: '采购', item: '单笔采购 2万—10万元', initiator: '采购员', reviewer: '厂长、财务负责人', approver: '总经理', executor: '合同、验收、付款' },
      { cat: '采购', item: '单笔采购 10万元以上', initiator: '采购部', reviewer: '厂长、财务负责人', approver: '执行董事/股东会按章程', executor: '合同归档' },
      { cat: '采购', item: '供应商准入', initiator: '采购员', reviewer: '质量/技术评估、财务信用审核', approver: '总经理', executor: '合格供应商名录' },
      { cat: '采购', item: '采购付款', initiator: '采购员申请', reviewer: '仓库验收单、财务核对合同发票', approver: '按金额对应审批人', executor: '出纳支付' },
      { cat: '销售', item: '销售合同/价格折扣', initiator: '销售员', reviewer: '财务核成本、信用', approver: '销售经理/总经理按折扣', executor: '合同归档' },
      { cat: '销售', item: '赊销/客户信用额度', initiator: '销售员', reviewer: '财务信用审核', approver: '总经理', executor: '财务控制发货' },
      { cat: '生产', item: '生产计划变更/插单', initiator: '销售或生产', reviewer: '厂长/PMC审核影响', approver: '总经理或厂长按影响', executor: '生产执行' },
      { cat: '生产', item: '领料/补料', initiator: '班组长', reviewer: '仓库核对定额', approver: '生产经理', executor: '仓库发料' },
      { cat: '生产', item: '超定额领料/退料', initiator: '班组长', reviewer: '仓库、财务审核', approver: '厂长', executor: '单据归档' },
      { cat: '物料库存', item: '物料报废/盘亏', initiator: '仓库', reviewer: '生产/质量确认、财务审核', approver: '厂长/总经理按金额', executor: '财务账务处理' },
      { cat: '质量', item: '质量放行', initiator: '质检员', reviewer: '质量主管', approver: '质量负责人/厂长', executor: '放行单' },
      { cat: '质量', item: '不合格品处置', initiator: '质量部', reviewer: '技术、生产评审', approver: '厂长/总经理按重大程度', executor: '返工/报废/让步接收' },
      { cat: '委外设备', item: '委外加工', initiator: '生产部', reviewer: '采购、财务审核', approver: '总经理', executor: '合同、验收' },
      { cat: '委外设备', item: '设备维修/备件采购', initiator: '设备管理员/生产', reviewer: '财务审核', approver: '按金额：厂长/总经理', executor: '维修记录' },
      { cat: '人事', item: '招聘普通员工', initiator: '用人部门', reviewer: '行政人事审核', approver: '厂长/部门经理', executor: '入职备案' },
      { cat: '人事', item: '招聘管理人员', initiator: '用人部门', reviewer: '行政人事、总经理面谈', approver: '总经理', executor: '任命文件' },
      { cat: '人事', item: '薪酬调整/奖金', initiator: '部门提议', reviewer: '行政人事、财务核算', approver: '总经理', executor: '工资发放' },
      { cat: '费用资金', item: '费用报销', initiator: '经办人', reviewer: '部门经理、财务审核', approver: '按金额：厂长/总经理', executor: '出纳支付' },
      { cat: '费用资金', item: '备用金/借款', initiator: '经办人', reviewer: '部门经理、财务', approver: '总经理', executor: '出纳支付' },
      { cat: '行政资产', item: '合同用印', initiator: '经办人', reviewer: '财务/行政审核', approver: '总经理', executor: '行政盖章登记' },
      { cat: '行政资产', item: '固定资产购置', initiator: '使用部门', reviewer: '财务审核', approver: '总经理；大额执行董事', executor: '资产登记' },
      { cat: '物料库存', item: '库存盘点/账实调整', initiator: '仓库', reviewer: '财务监盘', approver: '厂长/总经理', executor: '账务调整' },
      { cat: '安全环保', item: '安全环保隐患整改', initiator: '安全员/车间', reviewer: '厂长审核', approver: '总经理', executor: '整改验收' },
      { cat: '安全环保', item: '重大质量/安全事故', initiator: '发现人', reviewer: '质量/安全/生产评审', approver: '总经理', executor: '上报、整改' },
      { cat: '费用资金', item: '银行付款/网银', initiator: '出纳操作', reviewer: '财务负责人复核', approver: '总经理授权', executor: 'U盾分离、凭证归档' }
    ],
    thresholds: [
      { tier: '小额常规', desc: '部门经理/厂长审批，财务审核', tone: 'green' },
      { tier: '中额重要', desc: '总经理审批，财务负责人复核', tone: 'amber' },
      { tier: '大额重大', desc: '执行董事/股东会按章程审批', tone: 'red' }
    ],
    thresholdExamples: [
      { item: '单笔采购/费用', rule: '5000元以下部门经理；5000—2万元厂长；2万—10万元总经理；10万元以上执行董事/股东会' },
      { item: '销售折扣', rule: '3%以内销售经理；3%—5%总经理；超过5%总经理加财务复核' },
      { item: '物料报废', rule: '1000元以下厂长；1000—1万元总经理；1万元以上执行董事/股东会' },
      { item: '固定资产购置', rule: '5000元以下厂长；5000—5万元总经理；5万元以上执行董事/股东会' }
    ],
    thresholdNote: '阈值不要照抄，应按企业年营收、单笔采购均值、毛利额调整。原则是：让 80% 的日常事项在部门/厂长层解决，总经理只管例外和大额。',
    keyControls: [
      { title: '采购与验收分离', desc: '采购员不能自己验收，仓库或质量验收是付款前提。' },
      { title: '仓库与财务账分离', desc: '仓管管实物，会计管账，财务定期监盘。' },
      { title: '销售与收款分离', desc: '销售员不能自己收款核销，收款由财务确认。' },
      { title: '生产与质检分离', desc: '质检员不宜归班组长直接管，质量放行要有独立记录。' },
      { title: '付款审批与出纳分离', desc: '出纳不能同时审批付款，网银 U 盾分开保管。' },
      { title: '合同用印登记', desc: '盖章前财务/行政审核，盖章后归档。' },
      { title: '生产异常停线权', desc: '质检员或安全员应有“暂停/报告”权，最终由厂长决定，重大事项报总经理。' },
      { title: '不合格品多方评审', desc: '不合格品处置不能由生产单方决定，质量、技术、生产共同评审，厂长/总经理批。' }
    ],
    implementation: [
      { title: '一张权限表', desc: '明确每个事项谁发起、谁审核、谁审批、谁执行。' },
      { title: '一份授权书', desc: '总经理向厂长、部门经理逐级授权，写明金额和事项范围。' },
      { title: '一套审批单', desc: '采购申请单、付款审批单、领料单、报废单、质量放行单、合同用印单。' }
    ],
    implementationNote: '权限表建议每年修订一次；遇到超权限事项走“例外审批”，并留下书面记录。这样既保持中小企业效率，又能避免老板一个人签字到底、责任无法追溯。'
  };
})();
