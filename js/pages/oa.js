/* 晓枫 ERP · 协同办公 */
(function () {
  'use strict';
  const XF = window.XF, Store = XF.Store, ui = XF.ui, util = XF.util;
  XF.pages = XF.pages || {};
  const state = { tab: 'approvals' };
  const EVENT_TYPES = ['会议', '客户拜访', '盘点', '培训', '其他'];
  const PRIORITIES = ['高', '中', '低'];

  function refresh() { if (XF.app && XF.app.refresh) XF.app.refresh(); }
  function searchAttrs(parts, status) { return 'data-search="' + util.esc((parts || []).join(' ').toLowerCase()) + '" data-status="' + util.esc(status || '') + '"'; }
  function userOptions(blank) { return (blank ? [{ value: '', label: '暂不指定' }] : []).concat(Store.meta.users.filter((u) => u.status === '启用').map((u) => ({ value: u.id, label: u.name }))); }
  function btn(label, act, ds, opts) { return ui.actionBtn(label, act, ds, opts); }
  function canDecideApproval(a) {
    const me = Store.currentUser();
    return !!a && a.status === '待审批' && !!me && a.applicantId !== me.id && (!a.approverId || a.approverId === me.id);
  }

  /* ---------- 审批 ---------- */
  function openNewApproval() {
    const me = Store.currentUser();
    const approvers = Store.meta.users.filter((u) => u.status === '启用' && (!me || u.id !== me.id));
    ui.openForm({
      title: '发起审批', size: 'lg', submitText: '提交审批',
      fields: [
        { name: 'title', label: '审批标题', type: 'text', required: true, span: 'full', placeholder: '如：XX 客户折扣申请' },
        { name: 'type', label: '审批类型', type: 'select', required: true, options: XF.APPROVAL_TYPES },
        { name: 'amount', label: '涉及金额', type: 'number', min: 0, step: 0.01 },
        { name: 'approverId', label: '最终审批人', type: 'select', required: true, help: '只设一个最终审批人；发起人不能审批自己发起的事项', options: [{ value: '', label: '请选择审批人' }].concat(approvers.map((u) => ({ value: u.id, label: u.name + (u.dept ? ' · ' + u.dept : '') }))) },
        { name: 'content', label: '申请内容', type: 'textarea', required: true, rows: 4, span: 'full' }
      ],
      values: { title: '', type: '费用报销', amount: 0, approverId: '', content: '' },
      onSubmit(v) { const saved = Store.saveApproval(v); ui.toast('审批 ' + saved.no + ' 已提交', 'success'); refresh(); }
    });
  }
  function openApproval(id) {
    const a = Store.data.approvals.find((x) => x.id === id);
    if (!a) { ui.toast('审批单不存在', 'error'); return; }
    const pending = a.status === '待审批';
    const canDecide = canDecideApproval(a);
    const me = Store.currentUser();
    let pendingTip = '';
    if (pending) {
      if (a.applicantId === (me && me.id)) pendingTip = '<div class="alert-box alert-warn">' + ui.icon('lock') + '发起人不能审批自己发起的事项，请等待指定审批人处理。</div>';
      else if (a.approverId && a.approverId !== (me && me.id)) pendingTip = '<div class="alert-box alert-info">' + ui.icon('clock') + '该事项已指定由 <b>' + util.esc(Store.userName(a.approverId) || '指定审批人') + '</b> 审批，当前账号仅供查看。</div>';
      else if (!a.approverId) pendingTip = '<div class="alert-box alert-info">' + ui.icon('clock') + '该事项尚未指定审批人。</div>';
    }
    const body = '<div class="detail-head"><div><div class="detail-no">' + util.esc(a.title) + '</div><div class="detail-sub">' + util.esc(a.no) + ' · ' + util.esc(a.type) + '</div></div><div>' + ui.badge(a.status) + '</div></div>' +
      '<div class="detail-grid"><div><span>申请人</span><b>' + util.esc(Store.userName(a.applicantId) || '—') + '</b></div><div><span>发起时间</span><b>' + util.esc(String(a.createdAt || '').slice(0, 16)) + '</b></div><div><span>涉及金额</span><b>' + util.fmtMoney(a.amount || 0) + '</b></div><div><span>最终审批人</span><b>' + util.esc(Store.userName(a.approverId) || '待指定') + '</b></div></div>' +
      '<div class="detail-note"><b>申请内容</b><p>' + util.esc(a.content || '无') + '</p></div>' +
      (!pending ? '<div class="approval-result ' + (a.status === '已通过' ? 'ok' : 'reject') + '"><b>' + util.esc(a.status) + '</b><span>' + util.esc(Store.userName(a.approverId) || '') + ' · ' + util.esc(String(a.decidedAt || '').slice(0, 16)) + '</span><p>' + util.esc(a.comment || '无审批意见') + '</p></div>' : '') +
      (pending ? pendingTip : '') +
      (pending && canDecide ? '<div class="field"><label for="approval-comment">审批意见</label><textarea class="textarea" id="approval-comment" rows="3" placeholder="可填写通过 / 驳回意见（选填）"></textarea></div>' : '');
    ui.modal({
      title: '审批详情', size: 'md', body, closeOnBackdrop: false,
      footer: pending && canDecide ? '<button class="btn" data-close>取消</button><button class="btn btn-danger" data-reject>驳回</button><button class="btn btn-primary" data-approve>通过</button>' : '<button class="btn" data-close>关闭</button>',
      onMount(modalEl, close) {
        const approve = modalEl.querySelector('[data-approve]'), reject = modalEl.querySelector('[data-reject]');
        function decide(status) {
          const comment = modalEl.querySelector('#approval-comment');
          try { Store.decideApproval(a.id, status, comment ? comment.value : ''); close(); ui.toast('审批已' + (status === '已通过' ? '通过' : '驳回'), 'success'); refresh(); }
          catch (err) { ui.toast(err && err.message ? err.message : '操作失败', 'error'); }
        }
        if (approve) approve.addEventListener('click', () => decide('已通过'));
        if (reject) reject.addEventListener('click', () => decide('已驳回'));
      }
    });
  }

  /* ---------- 公告 ---------- */
  function openAnnouncementForm(existing) {
    ui.openForm({
      title: existing ? '编辑公告' : '发布公告', size: 'lg',
      fields: [
        { name: 'title', label: '公告标题', type: 'text', required: true, span: 'full' },
        { name: 'content', label: '公告内容', type: 'textarea', required: true, rows: 6, span: 'full' },
        { name: 'pinned', label: '置顶公告', type: 'checkbox', span: 'full' }
      ],
      values: existing ? { title: existing.title, content: existing.content, pinned: !!existing.pinned } : { title: '', content: '', pinned: false },
      onSubmit(v) {
        if (existing) { Object.assign(existing, { title: v.title, content: v.content, pinned: !!v.pinned }); Store.log('编辑公告', existing.title); }
        else { Store.data.announcements.unshift({ id: util.uid('ann'), title: v.title, content: v.content, authorId: Store.currentUser().id, createdAt: util.nowStr(), pinned: !!v.pinned }); Store.log('发布公告', v.title); }
        Store.save(); ui.toast('公告已保存', 'success'); refresh();
      }
    });
  }

  /* ---------- 任务 ---------- */
  function openTaskForm(existing) {
    ui.openForm({
      title: existing ? '编辑任务' : '新建任务', size: 'md',
      fields: [
        { name: 'title', label: '任务标题', type: 'text', required: true, span: 'full' },
        { name: 'assigneeId', label: '负责人', type: 'select', required: true, options: userOptions(false) },
        { name: 'dueDate', label: '截止日期', type: 'date', required: true },
        { name: 'priority', label: '优先级', type: 'select', required: true, options: PRIORITIES },
        { name: 'status', label: '状态', type: 'select', required: true, options: ['待处理', '进行中', '已完成'] },
        { name: 'note', label: '说明', type: 'textarea', rows: 2, span: 'full' }
      ],
      values: existing ? { title: existing.title, assigneeId: existing.assigneeId, dueDate: existing.dueDate, priority: existing.priority, status: existing.status, note: existing.note || '' } : { title: '', assigneeId: Store.currentUser().id, dueDate: util.addDays(util.todayStr(), 3), priority: '中', status: '待处理', note: '' },
      onSubmit(v) {
        if (existing) { Object.assign(existing, { title: v.title, assigneeId: v.assigneeId, dueDate: v.dueDate, priority: v.priority, status: v.status, note: v.note }); Store.log('编辑任务', existing.title); }
        else { Store.data.tasks.unshift({ id: util.uid('task'), title: v.title, assigneeId: v.assigneeId, dueDate: v.dueDate, priority: v.priority, status: v.status, note: v.note, createdAt: util.nowStr() }); Store.log('新建任务', v.title); }
        Store.save(); ui.toast('任务已保存', 'success'); refresh();
      }
    });
  }

  /* ---------- 日程 ---------- */
  function openEventForm(existing) {
    ui.openForm({
      title: existing ? '编辑日程' : '新建日程', size: 'md',
      fields: [
        { name: 'title', label: '日程标题', type: 'text', required: true, span: 'full' },
        { name: 'date', label: '日期', type: 'date', required: true },
        { name: 'time', label: '时间', type: 'text', placeholder: '如 09:30' },
        { name: 'type', label: '类型', type: 'select', required: true, options: EVENT_TYPES },
        { name: 'ownerId', label: '负责人', type: 'select', required: true, options: userOptions(false) },
        { name: 'note', label: '备注', type: 'textarea', rows: 2, span: 'full' }
      ],
      values: existing ? { title: existing.title, date: existing.date, time: existing.time || '', type: existing.type, ownerId: existing.ownerId, note: existing.note || '' } : { title: '', date: util.todayStr(), time: '', type: '会议', ownerId: Store.currentUser().id, note: '' },
      onSubmit(v) {
        if (existing) { Object.assign(existing, { title: v.title, date: v.date, time: v.time, type: v.type, ownerId: v.ownerId, note: v.note }); Store.log('编辑日程', existing.title); }
        else { Store.data.events.push({ id: util.uid('evt'), title: v.title, date: v.date, time: v.time, type: v.type, ownerId: v.ownerId, note: v.note, createdAt: util.nowStr() }); Store.log('新建日程', v.title); }
        Store.save(); ui.toast('日程已保存', 'success'); refresh();
      }
    });
  }

  /* ---------- 页面 ---------- */
  XF.pages.oa = {
    render(root) {
      const d = Store.data;
      const today = util.todayStr();
      const pendingApprovals = d.approvals.filter((a) => a.status === '待审批');
      const openTasks = d.tasks.filter((t) => t.status !== '已完成');
      const overdueTasks = openTasks.filter((t) => t.dueDate < today);
      const futureEvents = d.events.filter((e) => e.date >= today);
      const stats = ui.stats([
        { label: '待审批', value: pendingApprovals.length + ' <small>项</small>', foot: '<span class="muted">共 ' + d.approvals.length + ' 条审批记录</span>', icon: 'check', tone: 'blue' },
        { label: '待办任务', value: openTasks.length + ' <small>项</small>', foot: '<span class="' + (overdueTasks.length ? 'text-red' : 'muted') + '">' + (overdueTasks.length ? '其中逾期 ' + overdueTasks.length + ' 项' : '暂无逾期任务') + '</span>', icon: 'clipboard', tone: 'amber' },
        { label: '公告', value: d.announcements.length + ' <small>条</small>', foot: '<span class="muted">置顶 ' + d.announcements.filter((a) => a.pinned).length + ' 条</span>', icon: 'bell', tone: 'purple' },
        { label: '待办日程', value: futureEvents.length + ' <small>项</small>', foot: '<span class="muted">含会议、客户拜访、盘点</span>', icon: 'calendar', tone: 'green' }
      ]);

      const headerAction = state.tab === 'approvals' ? '<button class="btn btn-primary" data-act="new-approval">' + ui.icon('plus') + '发起审批</button>'
        : state.tab === 'matrix' ? ''
          : state.tab === 'announcements' ? '<button class="btn btn-primary" data-act="new-announcement">' + ui.icon('plus') + '发布公告</button>'
            : state.tab === 'tasks' ? '<button class="btn btn-primary" data-act="new-task">' + ui.icon('plus') + '新建任务</button>'
              : '<button class="btn btn-primary" data-act="new-event">' + ui.icon('plus') + '新建日程</button>';

      const tabsHtml = ui.tabs([
        { id: 'approvals', label: '审批中心', count: pendingApprovals.length },
        { id: 'matrix', label: '审批权限', count: (XF.POLICY && XF.POLICY.matrix) ? XF.POLICY.matrix.length : 0 },
        { id: 'announcements', label: '公告', count: d.announcements.length },
        { id: 'tasks', label: '任务', count: openTasks.length },
        { id: 'events', label: '日程', count: d.events.length }
      ], state.tab);

      let content = '';
      if (state.tab === 'approvals') {
        const order = { '待审批': 0, '已通过': 1, '已驳回': 2 };
        const rows = d.approvals.slice().sort((a, b) => (order[a.status] || 9) - (order[b.status] || 9)).map((a) => ({ a, attrs: searchAttrs([a.no, a.title, a.type, Store.userName(a.applicantId), Store.userName(a.approverId), a.status, a.content], a.status) }));
        const columns = [
          { label: '单号 / 标题', render: (x) => '<div class="cell-main">' + util.esc(x.a.title) + '</div><div class="cell-sub">' + util.esc(x.a.no) + ' · ' + util.esc(String(x.a.createdAt || '').slice(0, 10)) + '</div>' },
          { label: '类型', render: (x) => ui.tag(x.a.type, 'blue') },
          { label: '申请人', render: (x) => util.esc(Store.userName(x.a.applicantId) || '—') },
          { label: '最终审批人', render: (x) => util.esc(Store.userName(x.a.approverId) || '—') },
          { label: '金额', align: 'num', render: (x) => x.a.amount ? util.fmtMoney(x.a.amount) : '<span class="muted">—</span>' },
          { label: '状态', render: (x) => ui.badge(x.a.status) },
          { label: '操作', align: 'actions', render: (x) => {
            const can = canDecideApproval(x.a);
            return '<div class="row-actions">' + btn(can ? '审批' : '查看', 'open-approval', { id: x.a.id }, can ? { icon: 'check' } : { icon: 'eye' }) + '</div>';
          } }
        ];
        content = ui.card({ body: ui.toolbar(ui.filterInput('oa-approval-table', '搜索标题、申请人、类型…') + ui.filterSelect('oa-approval-table', ['待审批', '已通过', '已驳回'], '全部状态') + '<span class="spacer"></span><button class="btn" data-act="export-approvals">' + ui.icon('download') + '导出</button>') + ui.table({ id: 'oa-approval-table', columns, rows, rowAttrs: (x) => x.attrs, empty: '暂无审批记录' }) });
      } else if (state.tab === 'matrix') {
        const policy = XF.POLICY || {
          permissionTypes: [], principles: [], matrix: [], thresholds: [], thresholdExamples: [], thresholdNote: '',
          keyControls: [], implementation: [], implementationNote: ''
        };
        const permissionCards = '<div class="permission-grid">' + policy.permissionTypes.map((t, i) =>
          '<div class="permission-card"><span class="permission-no">' + (i + 1) + '</span><b>' + util.esc(t.name) + '</b><p>' + util.esc(t.desc) + '</p></div>'
        ).join('') + '</div>';
        const principleList = '<ul class="policy-list">' + policy.principles.map((p) => '<li>' + util.esc(p) + '</li>').join('') + '</ul>';
        const matrixRows = policy.matrix.map((r, i) => ({ ...r, i, attrs: searchAttrs([r.cat, r.item, r.initiator, r.reviewer, r.approver, r.executor], r.cat) }));
        const categories = util.uniq(policy.matrix.map((r) => r.cat));
        const matrixTable = ui.table({
          id: 'oa-matrix-table', rows: matrixRows, rowAttrs: (x) => x.attrs, empty: '暂无审批矩阵',
          columns: [
            { label: '类别', render: (x) => ui.tag(x.cat, 'blue') },
            { label: '事项', render: (x) => '<div class="cell-main">' + util.esc(x.item) + '</div>' },
            { label: '发起 / 经办', render: (x) => util.esc(x.initiator) },
            { label: '审核', render: (x) => util.esc(x.reviewer) },
            { label: '最终审批', render: (x) => '<b>' + util.esc(x.approver) + '</b>' },
            { label: '执行 / 备案', render: (x) => util.esc(x.executor) }
          ]
        });
        const thresholdCards = '<div class="threshold-grid">' + policy.thresholds.map((t) =>
          '<div class="threshold-card"><div class="threshold-head">' + ui.tag(t.tier, t.tone) + '</div><p>' + util.esc(t.desc) + '</p></div>'
        ).join('') + '</div>';
        const exampleTable = '<div class="table-wrap" style="margin-top:12px"><table class="table report-table"><thead><tr><th>示例事项</th><th>建议阈值</th></tr></thead><tbody>' +
          policy.thresholdExamples.map((x) => '<tr><td>' + util.esc(x.item) + '</td><td>' + util.esc(x.rule) + '</td></tr>').join('') + '</tbody></table></div>';
        const controlList = '<div class="control-list">' + policy.keyControls.map((c, i) =>
          '<div class="control-item"><span class="control-no">' + (i + 1) + '</span><div><b>' + util.esc(c.title) + '</b><p>' + util.esc(c.desc) + '</p></div></div>'
        ).join('') + '</div>';
        const implementation = '<div class="policy-implementation">' + policy.implementation.map((x) =>
          '<div><b>' + util.esc(x.title) + '</b><span>' + util.esc(x.desc) + '</span></div>'
        ).join('') + '</div><div class="report-note">' + util.esc(policy.implementationNote) + '</div>';
        content = '<div class="grid grid-2">' +
          ui.card({ title: '权限五类', subtitle: '提议、审核、审批、执行、知会各司其职', body: permissionCards }) +
          ui.card({ title: '权限设计原则', subtitle: '金额分级、事项分级、财务前置审核、职责分离', body: principleList }) +
          '</div>' +
          ui.card({ title: '审批事项矩阵', subtitle: '最终审批人尽量唯一；金额阈值与审批层级可按企业实际调整', body: ui.toolbar(ui.filterInput('oa-matrix-table', '搜索事项、发起人、审批角色…') + ui.filterSelect('oa-matrix-table', categories, '全部类别') + '<span class="spacer"></span><button class="btn" data-act="export-matrix">' + ui.icon('download') + '导出</button>') + matrixTable + '<div class="report-note">审批中心已校验两项硬规则：发起人不能审批自己发起的事项；一个审批只设一个最终审批人。金额分级需结合企业授权表选择对应审批人。</div>' }) +
          '<div class="grid grid-2">' +
          ui.card({ title: '金额阈值框架', subtitle: '三档审批：小额下沉、中额上收、大额按章程', body: thresholdCards + exampleTable + '<div class="report-note">' + util.esc(policy.thresholdNote) + '</div>' }) +
          ui.card({ title: '必须守住的关键控制点', subtitle: '职责分离与独立审批', body: controlList }) +
          '</div>' +
          ui.card({ title: '落地建议', subtitle: '中小企业最实用的三样东西', body: implementation });
      } else if (state.tab === 'announcements') {
        const rows = d.announcements.slice().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.createdAt).localeCompare(String(a.createdAt))).map((a) => ({ a, attrs: searchAttrs([a.title, a.content, Store.userName(a.authorId)], '') }));
        const columns = [
          { label: '标题', render: (x) => '<div class="cell-main">' + (x.a.pinned ? ui.icon('pin') + ' ' : '') + util.esc(x.a.title) + '</div>' + (x.a.pinned ? '<div class="cell-sub">置顶公告</div>' : '') },
          { label: '内容', render: (x) => '<div class="clamp-2" title="' + util.esc(x.a.content) + '">' + util.esc(x.a.content) + '</div>' },
          { label: '发布人', render: (x) => util.esc(Store.userName(x.a.authorId) || '—') },
          { label: '发布时间', render: (x) => util.esc(String(x.a.createdAt || '').slice(0, 16)) },
          { label: '操作', align: 'actions', render: (x) => '<div class="row-actions">' + btn('编辑', 'edit-announcement', { id: x.a.id }, { icon: 'edit', iconOnly: true }) + btn('删除', 'delete-announcement', { id: x.a.id }, { icon: 'trash', iconOnly: true, danger: true }) + '</div>' }
        ];
        content = ui.card({ body: ui.toolbar(ui.filterInput('oa-announcement-table', '搜索公告标题、内容…') + '<span class="spacer"></span><button class="btn" data-act="export-announcements">' + ui.icon('download') + '导出</button>') + ui.table({ id: 'oa-announcement-table', columns, rows, rowAttrs: (x) => x.attrs, empty: '还没有公告' }) });
      } else if (state.tab === 'tasks') {
        const rows = d.tasks.slice().sort((a, b) => (a.status === '已完成' ? 1 : 0) - (b.status === '已完成' ? 1 : 0) || String(a.dueDate).localeCompare(String(b.dueDate))).map((t) => ({ t, attrs: searchAttrs([t.title, Store.userName(t.assigneeId), t.status, t.priority, t.note], t.status) }));
        const columns = [
          { label: '任务', render: (x) => '<div class="cell-main">' + util.esc(x.t.title) + '</div>' + (x.t.note ? '<div class="cell-sub">' + util.esc(x.t.note) + '</div>' : '') },
          { label: '负责人', render: (x) => util.esc(Store.userName(x.t.assigneeId) || '—') },
          { label: '截止日期', render: (x) => '<span class="' + (x.t.status !== '已完成' && x.t.dueDate < today ? 'text-red' : '') + '">' + util.esc(x.t.dueDate) + '</span>' },
          { label: '优先级', render: (x) => ui.badge(x.t.priority) },
          { label: '状态', render: (x) => ui.badge(x.t.status) },
          { label: '操作', align: 'actions', render: (x) => {
            const acts = [];
            if (x.t.status !== '已完成') acts.push(btn('完成', 'complete-task', { id: x.t.id }, { icon: 'check' }));
            acts.push(btn('编辑', 'edit-task', { id: x.t.id }, { icon: 'edit', iconOnly: true }));
            acts.push(btn('删除', 'delete-task', { id: x.t.id }, { icon: 'trash', iconOnly: true, danger: true }));
            return '<div class="row-actions">' + acts.join('') + '</div>';
          } }
        ];
        content = ui.card({ body: ui.toolbar(ui.filterInput('oa-task-table', '搜索任务、负责人…') + ui.filterSelect('oa-task-table', ['待处理', '进行中', '已完成'], '全部状态') + '<span class="spacer"></span><button class="btn" data-act="export-tasks">' + ui.icon('download') + '导出</button>') + ui.table({ id: 'oa-task-table', columns, rows, rowAttrs: (x) => x.attrs, empty: '还没有任务' }) });
      } else {
        const rows = d.events.slice().sort((a, b) => String(a.date).localeCompare(String(b.date))).map((e) => ({ e, attrs: searchAttrs([e.title, e.date, e.time, e.type, Store.userName(e.ownerId), e.note], e.type) }));
        const columns = [
          { label: '日期 / 时间', render: (x) => '<div class="cell-main">' + util.esc(x.e.date) + '</div><div class="cell-sub">' + util.esc(x.e.time || '全天') + '</div>' },
          { label: '日程', render: (x) => '<div class="cell-main">' + util.esc(x.e.title) + '</div>' + (x.e.note ? '<div class="cell-sub">' + util.esc(x.e.note) + '</div>' : '') },
          { label: '类型', render: (x) => ui.tag(x.e.type, 'green') },
          { label: '负责人', render: (x) => util.esc(Store.userName(x.e.ownerId) || '—') },
          { label: '操作', align: 'actions', render: (x) => '<div class="row-actions">' + btn('编辑', 'edit-event', { id: x.e.id }, { icon: 'edit', iconOnly: true }) + btn('删除', 'delete-event', { id: x.e.id }, { icon: 'trash', iconOnly: true, danger: true }) + '</div>' }
        ];
        content = ui.card({ body: ui.toolbar(ui.filterInput('oa-event-table', '搜索日程、负责人…') + ui.filterSelect('oa-event-table', EVENT_TYPES, '全部类型') + '<span class="spacer"></span><button class="btn" data-act="export-events">' + ui.icon('download') + '导出</button>') + ui.table({ id: 'oa-event-table', columns, rows, rowAttrs: (x) => x.attrs, empty: '还没有日程' }) });
      }

      root.innerHTML = '<div class="page">' + ui.pageHead('协同办公', '审批中心、审批权限矩阵、公告、任务与日程，让制度与协作真正落地。', headerAction) + stats + tabsHtml + content + '</div>';

      const findApproval = (id) => d.approvals.find((a) => a.id === id);
      const findAnn = (id) => d.announcements.find((a) => a.id === id);
      const findTask = (id) => d.tasks.find((t) => t.id === id);
      const findEvent = (id) => d.events.find((e) => e.id === id);
      ui.bindActs(root, {
        tab: (ds) => { state.tab = ds.tab; refresh(); },
        'new-approval': openNewApproval,
        'new-announcement': () => openAnnouncementForm(null),
        'new-task': () => openTaskForm(null),
        'new-event': () => openEventForm(null),
        'open-approval': (ds) => openApproval(ds.id),
        'edit-announcement': (ds) => { const a = findAnn(ds.id); if (a) openAnnouncementForm(a); },
        'edit-task': (ds) => { const t = findTask(ds.id); if (t) openTaskForm(t); },
        'edit-event': (ds) => { const e = findEvent(ds.id); if (e) openEventForm(e); },
        'complete-task': (ds) => ui.run(async () => { const t = findTask(ds.id); if (!t) return; t.status = '已完成'; Store.log('完成任务', t.title); Store.save(); ui.toast('任务已完成', 'success'); refresh(); }),
        'delete-announcement': (ds) => ui.run(async () => { const a = findAnn(ds.id); if (!a) return; const ok = await ui.confirm({ title: '删除公告', message: '确定删除公告「' + util.esc(a.title) + '」吗？', confirmText: '删除', danger: true }); if (!ok) return; Store.data.announcements = Store.data.announcements.filter((x) => x.id !== a.id); Store.log('删除公告', a.title); Store.save(); ui.toast('公告已删除', 'success'); refresh(); }),
        'delete-task': (ds) => ui.run(async () => { const t = findTask(ds.id); if (!t) return; const ok = await ui.confirm({ title: '删除任务', message: '确定删除任务「' + util.esc(t.title) + '」吗？', confirmText: '删除', danger: true }); if (!ok) return; Store.data.tasks = Store.data.tasks.filter((x) => x.id !== t.id); Store.log('删除任务', t.title); Store.save(); ui.toast('任务已删除', 'success'); refresh(); }),
        'delete-event': (ds) => ui.run(async () => { const e = findEvent(ds.id); if (!e) return; const ok = await ui.confirm({ title: '删除日程', message: '确定删除日程「' + util.esc(e.title) + '」吗？', confirmText: '删除', danger: true }); if (!ok) return; Store.data.events = Store.data.events.filter((x) => x.id !== e.id); Store.log('删除日程', e.title); Store.save(); ui.toast('日程已删除', 'success'); refresh(); }),
        'export-approvals': () => ui.exportCSV('审批记录', ['单号', '标题', '类型', '申请人', '最终审批人', '金额', '状态', '发起时间', '审批意见'], d.approvals.map((a) => [a.no, a.title, a.type, Store.userName(a.applicantId), Store.userName(a.approverId), a.amount, a.status, a.createdAt, a.comment])),
        'export-matrix': () => {
          const policy = XF.POLICY || { matrix: [] };
          ui.exportCSV('审批权限矩阵', ['类别', '事项', '发起/经办', '审核', '最终审批', '执行/备案'], policy.matrix.map((r) => [r.cat, r.item, r.initiator, r.reviewer, r.approver, r.executor]));
        },
        'export-announcements': () => ui.exportCSV('公告', ['标题', '内容', '发布人', '发布时间', '是否置顶'], d.announcements.map((a) => [a.title, a.content, Store.userName(a.authorId), a.createdAt, a.pinned ? '是' : '否'])),
        'export-tasks': () => ui.exportCSV('任务', ['标题', '负责人', '截止日期', '优先级', '状态', '说明'], d.tasks.map((t) => [t.title, Store.userName(t.assigneeId), t.dueDate, t.priority, t.status, t.note])),
        'export-events': () => ui.exportCSV('日程', ['日期', '时间', '标题', '类型', '负责人', '备注'], d.events.map((e) => [e.date, e.time, e.title, e.type, Store.userName(e.ownerId), e.note]))
      });
      ui.activateFilters(root);
    }
  };
})();
