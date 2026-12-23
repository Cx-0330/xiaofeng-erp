/* 晓枫 ERP · 通用 UI 组件 */
(function (root) {
  'use strict';
  const XF = root.XF = root.XF || {};
  const util = XF.util;
  const icon = (name, cls) => '<svg class="icon' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || ICONS.dot) + '</svg>';

  const ICONS = {
    dot: '<circle cx="12" cy="12" r="3"/>',
    dashboard: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    sales: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    purchase: '<path d="M3 6h11v10H3z"/><path d="M14 9h4l3 3v4h-7z"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
    inventory: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5"/><path d="M12 13v8"/>',
    production: '<path d="M3 21V10l6 3V10l6 3V5h6v16z"/><path d="M7 17h2M12 17h2M17 17h2"/>',
    finance: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/><path d="M7 15h4"/>',
    hr: '<circle cx="9" cy="8" r="3"/><path d="M2 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14a4 4 0 0 1 4 4v3"/>',
    oa: '<path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z"/><path d="M8 9h8M8 13h5"/>',
    reports: '<path d="M3 21h18"/><rect x="5" y="11" width="3" height="8" rx="1"/><rect x="10.5" y="6" width="3" height="13" rx="1"/><rect x="16" y="9" width="3" height="10" rx="1"/>',
    master: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    chevronDown: '<path d="M6 9l6 6 6-6"/>',
    chevronRight: '<path d="M9 6l6 6-6 6"/>',
    chevronLeft: '<path d="M15 6l-6 6 6 6"/>',
    filter: '<path d="M4 5h16l-6 7v5l-4 2v-7z"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M5 21h14"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.6-4.4M4 5v5h5M4 13a8 8 0 0 0 14.6 4.4M20 19v-5h-5"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    alert: '<path d="M12 3l10 18H2z"/><path d="M12 9v5"/><path d="M12 17.5v.5"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    arrowUp: '<path d="M12 19V5M5 12l7-7 7 7"/>',
    arrowDown: '<path d="M12 5v14M5 12l7 7 7-7"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 5.1A10.8 10.8 0 0 1 12 5c6.5 0 10 7 10 7a18.3 18.3 0 0 1-3.1 4.2M6.5 6.8A18 18 0 0 0 2 12s3.5 7 10 7a10 10 0 0 0 4.1-.9"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    print: '<path d="M6 9V3h12v6"/><rect x="6" y="14" width="12" height="7" rx="1"/><path d="M6 17H3v-6h18v6h-3"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.5 2.1L8 10a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.7 2z"/>',
    building: '<path d="M4 21V3h10v18M14 9h6v12M2 21h20"/><path d="M8 7h2M8 11h2M8 15h2"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
    more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    package: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5"/><path d="M12 13v8"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 13h6M9 17h4"/>',
    layers: '<path d="M12 2l9 5-9 5-9-5z"/><path d="M3 12l9 5 9-5"/><path d="M3 17l9 5 9-5"/>',
    pin: '<path d="M12 22s7-5.2 7-12a7 7 0 0 0-14 0c0 6.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
    star: '<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
    send: '<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4z"/>',
    swap: '<path d="M7 4l-4 4 4 4M3 8h18M17 20l4-4-4-4M21 16H3"/>',
    wallet: '<path d="M20 7H5a2 2 0 0 1 0-4h13v4"/><path d="M3 5v14a2 2 0 0 0 2 2h15V7"/><path d="M16 13h2"/>',
    inbox: '<path d="M4 4h16v16H4z"/><path d="M4 13h5l2 3h2l2-3h5"/>',
    trendUp: '<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
    trendDown: '<path d="M3 7l6 6 4-4 8 8"/><path d="M14 17h7v-7"/>',
    buildings: '<path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-5h6v5M9 9h.01M15 9h.01M9 12h.01M15 12h.01"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    truck: '<path d="M3 6h11v10H3z"/><path d="M14 9h4l3 3v4h-7z"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
    activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
    book: '<path d="M4 4h13a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z"/><path d="M4 17a3 3 0 0 1 3-3h13"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8v.5"/>',
    clipboard: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4V3h6v1"/><path d="M9 10h6M9 14h6M9 18h4"/>',
    database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>'
  };

  function logo() {
    return '<svg class="logo-svg" viewBox="0 0 48 48" aria-hidden="true"><path fill="currentColor" d="M24 4l3.4 7.7 8-1.5-2.9 7.8 7.7 3.6-7.1 4.4 3.4 7.2-7.9-1.4L24 39l-4.6-6.2-7.9 1.4 3.4-7.2-7.1-4.4 7.7-3.6-2.9-7.8 8 1.5z"/><path d="M24 35V44" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M24 17v18M24 25l-4 3.5M24 30l4 3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" opacity=".65"/></svg>';
  }

  const STATUS_TONES = {
    '草稿': 'gray', '待发货': 'amber', '已发货': 'blue', '已完成': 'green', '已取消': 'gray',
    '待入库': 'amber', '已入库': 'blue', '待处理': 'amber', '处理中': 'blue', '已关闭': 'gray',
    '报价中': 'blue', '已转订单': 'green', '已失效': 'gray',
    '已下达': 'purple', '生产中': 'blue', '已完工': 'green',
    '出勤': 'green', '迟到': 'amber', '请假': 'blue', '缺勤': 'red', '出差': 'purple', '加班': 'brand',
    '待审批': 'amber', '已通过': 'green', '已驳回': 'red',
    '待发放': 'amber', '已发放': 'green', '在职': 'green', '离职': 'gray', '启用': 'green', '停用': 'gray',
    '进行中': 'blue', '高': 'red', '中': 'amber', '低': 'gray', '正常': 'green', '预警': 'red', '未到期': 'green'
  };
  const badge = (text, tone) => '<span class="badge badge-' + (tone || STATUS_TONES[text] || 'gray') + '">' + util.esc(text) + '</span>';
  const tag = (text, tone) => '<span class="tag tag-' + (tone || 'gray') + '">' + util.esc(text) + '</span>';

  function pageHead(title, desc, actions) {
    return '<div class="page-head"><div><h1 class="page-title">' + util.esc(title) + '</h1>' + (desc ? '<p class="page-desc">' + util.esc(desc) + '</p>' : '') + '</div>' + (actions ? '<div class="page-actions">' + actions + '</div>' : '') + '</div>';
  }
  function stat(o) {
    return '<div class="stat"><div class="stat-icon tone-' + (o.tone || 'brand') + '">' + icon(o.icon || 'activity') + '</div><div class="stat-main"><div class="stat-label">' + util.esc(o.label) + '</div><div class="stat-value">' + (o.value == null ? '—' : o.value) + '</div>' + (o.foot ? '<div class="stat-foot">' + o.foot + '</div>' : '') + '</div></div>';
  }
  function stats(items) { return '<div class="stats">' + items.map(stat).join('') + '</div>'; }
  function card(o) {
    if (typeof o === 'string') return '<section class="card"><div class="card-body">' + o + '</div></section>';
    return '<section class="card ' + (o.className || '') + '">' + (o.title ? '<div class="card-head"><div><div class="card-title">' + util.esc(o.title) + '</div>' + (o.subtitle ? '<div class="card-subtitle">' + util.esc(o.subtitle) + '</div>' : '') + '</div>' + (o.extra ? '<div class="card-extra">' + o.extra + '</div>' : '') + '</div>' : '') + '<div class="card-body ' + (o.bodyClass || '') + '">' + (o.body || '') + '</div></section>';
  }
  function empty(text, iconName) {
    return '<div class="empty"><div class="empty-icon">' + icon(iconName || 'inbox') + '</div><div>' + util.esc(text || '暂无数据') + '</div></div>';
  }
  function tabs(items, active, actName) {
    return '<div class="tabs">' + items.map((t) => '<button class="tab' + (t.id === active ? ' active' : '') + '" data-act="' + (actName || 'tab') + '" data-tab="' + t.id + '">' + util.esc(t.label) + (t.count != null ? '<span class="tab-count">' + t.count + '</span>' : '') + '</button>').join('') + '</div>';
  }
  function toolbar(inner) { return '<div class="toolbar">' + inner + '</div>'; }
  function filterInput(tableId, placeholder) {
    return '<div class="filter-input">' + icon('search') + '<input class="input" data-filter="#' + tableId + '" data-filter-type="text" placeholder="' + util.esc(placeholder || '搜索…') + '" autocomplete="off"></div>';
  }
  function filterSelect(tableId, options, allLabel) {
    return '<select class="select select-filter" data-filter="#' + tableId + '" data-filter-type="status">' + (allLabel != null ? '<option value="">' + util.esc(allLabel) + '</option>' : '') + (options || []).map((opt) => {
      const value = typeof opt === 'string' ? opt : opt.value;
      const label = typeof opt === 'string' ? opt : opt.label;
      return '<option value="' + util.esc(value) + '">' + util.esc(label) + '</option>';
    }).join('') + '</select>';
  }
  function table(o) {
    const cols = o.columns || [];
    const idAttr = o.id ? ' id="' + util.esc(o.id) + '"' : '';
    let out = '<div class="table-wrap"><table class="table ' + (o.className || '') + '"' + idAttr + '><thead><tr>' + cols.map((c) => '<th' + (c.align ? ' class="' + c.align + '"' : '') + (c.width ? ' style="width:' + c.width + '"' : '') + '>' + util.esc(c.label) + '</th>').join('') + '</tr></thead><tbody>';
    if (!o.rows || !o.rows.length) {
      out += '<tr class="empty-row"><td colspan="' + cols.length + '">' + empty(o.empty || '暂无数据') + '</td></tr>';
    } else {
      out += o.rows.map((row, i) => {
        const attrs = o.rowAttrs ? o.rowAttrs(row, i) : '';
        return '<tr ' + attrs + '>' + cols.map((c) => {
          const val = c.render ? c.render(row, i) : util.esc(row[c.key] == null ? '' : row[c.key]);
          return '<td' + (c.align ? ' class="' + c.align + '"' : '') + '>' + val + '</td>';
        }).join('') + '</tr>';
      }).join('');
    }
    out += '</tbody></table></div>';
    return out;
  }
  function actionBtn(label, act, dataset, opts) {
    const o = opts || {};
    const attrs = Object.keys(dataset || {}).map((k) => ' data-' + k + '="' + util.esc(dataset[k]) + '"').join('');
    return '<button class="btn btn-sm ' + (o.danger ? 'btn-danger ' : '') + (o.iconOnly ? 'btn-icon ' : '') + (o.className || '') + '" data-act="' + act + '"' + attrs + ' title="' + util.esc(label) + '">' + (o.icon ? icon(o.icon) : '') + (o.iconOnly ? '' : util.esc(label)) + '</button>';
  }

  /* ---------- 弹窗 ---------- */
  function modal(o) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = '<div class="modal modal-' + (o.size || 'md') + '" role="dialog" aria-modal="true"><div class="modal-head"><h3 class="modal-title">' + util.esc(o.title || '') + '</h3><button class="icon-btn modal-x" type="button" data-close aria-label="关闭">' + icon('close') + '</button></div><div class="modal-body">' + (o.body || '') + '</div>' + (o.footer ? '<div class="modal-foot">' + o.footer + '</div>' : '') + '</div>';
    const host = document.getElementById('modal-root') || document.body;
    host.appendChild(overlay);
    let closed = false;
    function close() {
      if (closed) return;
      closed = true;
      overlay.classList.remove('show');
      document.removeEventListener('keydown', onKey);
      setTimeout(() => overlay.remove(), 160);
      if (o.onClose) o.onClose();
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay && o.closeOnBackdrop !== false) close();
      if (e.target.closest('[data-close]')) close();
    });
    document.addEventListener('keydown', onKey);
    requestAnimationFrame(() => overlay.classList.add('show'));
    if (o.onMount) o.onMount(overlay.querySelector('.modal'), close, overlay);
    return { overlay, el: overlay.querySelector('.modal'), close };
  }

  function confirm(o) {
    const cfg = typeof o === 'string' ? { message: o } : (o || {});
    return new Promise((resolve) => {
      let done = false;
      function finish(v) { if (done) return; done = true; m.close(); resolve(v); }
      const m = modal({
        title: cfg.title || '确认操作', size: 'sm', closeOnBackdrop: true,
        body: '<div class="confirm-body">' + (cfg.icon !== false ? '<div class="confirm-icon">' + icon(cfg.danger ? 'alert' : 'info') + '</div>' : '') + '<div>' + (cfg.message || '确定要执行此操作吗？') + '</div></div>',
        footer: '<button class="btn" data-cancel>取消</button><button class="btn ' + (cfg.danger ? 'btn-danger' : 'btn-primary') + '" data-ok>' + util.esc(cfg.confirmText || '确认') + '</button>',
        onClose: () => { if (!done) { done = true; resolve(false); } }
      });
      m.overlay.querySelector('[data-ok]').addEventListener('click', () => finish(true));
      m.overlay.querySelector('[data-cancel]').addEventListener('click', () => finish(false));
    });
  }

  function toast(msg, type) {
    let host = document.getElementById('toast-root');
    if (!host) { host = document.createElement('div'); host.id = 'toast-root'; host.className = 'toast-wrap'; document.body.appendChild(host); }
    const el = document.createElement('div');
    const tone = type === 'error' ? 'error' : type === 'warn' ? 'warn' : type === 'info' ? 'info' : 'success';
    el.className = 'toast toast-' + tone;
    el.innerHTML = '<span class="toast-icon">' + icon(tone === 'error' || tone === 'warn' ? 'alert' : tone === 'info' ? 'info' : 'check') + '</span><span>' + util.esc(msg || '') + '</span>';
    host.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 250); }, 3200);
  }

  function lengthAttrs(field) {
    return (field.minlength != null ? ' minlength="' + Number(field.minlength) + '"' : '') +
      (field.maxlength != null ? ' maxlength="' + Number(field.maxlength) + '"' : '');
  }

  function fieldHtml(field, value, formId) {
    const id = formId + '_' + field.name;
    const type = field.type || 'text';
    const label = util.esc(field.label || '') + (field.required ? ' <span class="req">*</span>' : '');
    const help = field.help ? '<div class="help">' + util.esc(field.help) + '</div>' : '';
    const disabled = field.disabled ? ' disabled' : '';
    if (type === 'checkboxes') {
      const vals = Array.isArray(value) ? value : [];
      return '<div class="field full"><label>' + label + '</label><div class="check-grid">' + (field.options || []).map((opt) => {
        const v = typeof opt === 'string' ? opt : opt.value;
        const l = typeof opt === 'string' ? opt : opt.label;
        return '<label class="check-item"><input type="checkbox" name="' + field.name + '" data-group="1" value="' + util.esc(v) + '"' + (vals.indexOf(v) >= 0 ? ' checked' : '') + disabled + '><span>' + util.esc(l) + '</span></label>';
      }).join('') + '</div>' + help + '</div>';
    }
    if (type === 'checkbox') {
      return '<div class="field full"><label class="check-item"><input type="checkbox" id="' + id + '" name="' + field.name + '"' + (value ? ' checked' : '') + disabled + '><span>' + label + '</span></label>' + help + '</div>';
    }
    let input = '';
    if (type === 'select') {
      input = '<select class="select" id="' + id + '" name="' + field.name + '"' + (field.required ? ' required' : '') + disabled + '>' + (field.options || []).map((opt) => {
        const v = typeof opt === 'string' ? opt : opt.value;
        const l = typeof opt === 'string' ? opt : opt.label;
        return '<option value="' + util.esc(v) + '"' + (String(value == null ? '' : value) === String(v) ? ' selected' : '') + '>' + util.esc(l) + '</option>';
      }).join('') + '</select>';
    } else if (type === 'textarea') {
      input = '<textarea class="textarea" id="' + id + '" name="' + field.name + '" rows="' + (field.rows || 3) + '" placeholder="' + util.esc(field.placeholder || '') + '"' + lengthAttrs(field) + (field.required ? ' required' : '') + disabled + '>' + util.esc(value == null ? '' : value) + '</textarea>';
    } else {
      const listId = id + '_list';
      const hasList = Array.isArray(field.datalist) && field.datalist.length > 0;
      const listAttr = hasList ? ' list="' + listId + '"' : '';
      const attrs = (type === 'number' ? ' step="' + (field.step || 'any') + '"' + (field.min != null ? ' min="' + field.min + '"' : '') + (field.max != null ? ' max="' + field.max + '"' : '') : '') + (field.placeholder ? ' placeholder="' + util.esc(field.placeholder) + '"' : '') + lengthAttrs(field) + (field.pattern ? ' pattern="' + util.esc(field.pattern) + '"' : '') + (field.inputmode ? ' inputmode="' + util.esc(field.inputmode) + '"' : '') + (field.title ? ' title="' + util.esc(field.title) + '"' : '') + (field.autocomplete ? ' autocomplete="' + util.esc(field.autocomplete) + '"' : '');
      input = '<input class="input" type="' + type + '" id="' + id + '" name="' + field.name + '" value="' + util.esc(value == null ? '' : value) + '"' + attrs + listAttr + (field.required ? ' required' : '') + disabled + '>';
      if (hasList) input += '<datalist id="' + listId + '">' + field.datalist.map((v) => '<option value="' + util.esc(v) + '"></option>').join('') + '</datalist>';
    }
    return '<div class="field ' + (field.span === 'full' || type === 'textarea' ? 'full' : '') + '"><label for="' + id + '">' + label + '</label>' + input + help + '</div>';
  }

  function readForm(form) {
    const out = {};
    form.querySelectorAll('input[name], select[name], textarea[name]').forEach((el) => {
      const name = el.name;
      if (el.type === 'checkbox') {
        if (el.dataset.group === '1') {
          out[name] = out[name] || [];
          if (el.checked) out[name].push(el.value);
        } else out[name] = el.checked;
      } else if (el.type === 'number') {
        const v = el.value.trim();
        out[name] = v === '' ? null : Number(v);
      } else {
        out[name] = el.value;
      }
    });
    return out;
  }

  function openForm(o) {
    const formId = 'f_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    const fields = o.fields || [];
    const values = o.values || {};
    const grid = fields.map((f) => fieldHtml(f, Object.prototype.hasOwnProperty.call(values, f.name) ? values[f.name] : f.value, formId)).join('');
    const body = '<form id="' + formId + '" class="form" autocomplete="off"><div class="form-error" hidden></div><div class="form-grid">' + grid + '</div>' + (o.extraHtml || '') + '</form>';
    const footer = '<button class="btn" type="button" data-close>' + util.esc(o.cancelText || '取消') + '</button><button class="btn btn-primary" type="submit" form="' + formId + '">' + util.esc(o.submitText || '保存') + '</button>';
    const m = modal({ title: o.title, body, footer, size: o.size || 'md', closeOnBackdrop: o.closeOnBackdrop === true, onClose: o.onClose, onMount: (modalEl, close) => {
      const form = document.getElementById(formId);
      const errorBox = form.querySelector('.form-error');
      const submitBtn = modalEl.querySelector('button[type="submit"]');
      let busy = false;
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (busy) return;
        errorBox.hidden = true;
        if (!form.reportValidity()) return;
        const data = readForm(form);
        busy = true; const oldText = submitBtn.textContent; submitBtn.disabled = true; submitBtn.textContent = '处理中…';
        try {
          const result = await o.onSubmit(data, form, m);
          if (result === false) { busy = false; submitBtn.disabled = false; submitBtn.textContent = oldText; return; }
          close();
        } catch (err) {
          busy = false; submitBtn.disabled = false; submitBtn.textContent = oldText;
          errorBox.textContent = err && err.message ? err.message : '操作失败';
          errorBox.hidden = false;
          toast(err && err.message ? err.message : '操作失败', 'error');
        }
      });
      if (o.onMount) o.onMount(form, { close });
      const first = form.querySelector('input:not([type=hidden]):not([disabled]), select, textarea');
      if (first) setTimeout(() => first.focus(), 80);
    } });
    return m;
  }

  /* ---------- 筛选 / 事件 ---------- */
  function applyFilter(rootEl, tableSel) {
    const table = rootEl.querySelector(tableSel);
    if (!table) return;
    const controls = rootEl.querySelectorAll('[data-filter="' + tableSel.replace(/"/g, '\\"') + '"]');
    let q = '', status = '';
    controls.forEach((c) => {
      if (c.dataset.filterType === 'text') q = c.value.trim().toLowerCase();
      else if (c.dataset.filterType === 'status') status = c.value;
    });
    const rows = table.querySelectorAll('tbody tr[data-search]');
    let visible = 0;
    rows.forEach((tr) => {
      const okText = !q || (tr.getAttribute('data-search') || '').toLowerCase().indexOf(q) >= 0;
      const okStatus = !status || tr.getAttribute('data-status') === status;
      tr.hidden = !(okText && okStatus);
      if (!tr.hidden) visible++;
    });
    let emptyRow = table.querySelector('tr.filter-empty');
    if (!emptyRow && rows.length) {
      const colCount = table.querySelectorAll('thead th').length;
      emptyRow = document.createElement('tr');
      emptyRow.className = 'filter-empty';
      emptyRow.hidden = true;
      emptyRow.innerHTML = '<td colspan="' + colCount + '"><div class="empty-mini">没有找到匹配的记录</div></td>';
      table.querySelector('tbody').appendChild(emptyRow);
    }
    if (emptyRow) emptyRow.hidden = visible !== 0;
    const counter = rootEl.querySelector('[data-filter-count="' + tableSel + '"]');
    if (counter) counter.textContent = visible;
  }
  function activateFilters(rootEl) {
    rootEl.querySelectorAll('[data-filter]').forEach((ctrl) => {
      ctrl.addEventListener(ctrl.tagName === 'SELECT' ? 'change' : 'input', () => applyFilter(rootEl, ctrl.dataset.filter));
    });
    rootEl.querySelectorAll('[data-filter]').forEach((ctrl) => applyFilter(rootEl, ctrl.dataset.filter));
  }
  function run(task) {
    Promise.resolve().then(task).catch((err) => toast(err && err.message ? err.message : '操作失败', 'error'));
  }
  function bindActs(rootEl, handlers) {
    // 每次渲染会重新绑定；用 AbortController 清理上一轮监听，避免多次渲染后重复触发。
    if (rootEl._actAbort) rootEl._actAbort.abort();
    const controller = new AbortController();
    rootEl._actAbort = controller;
    rootEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn || !rootEl.contains(btn)) return;
      const act = btn.dataset.act;
      if (handlers && handlers[act]) {
        e.preventDefault();
        try { handlers[act](btn.dataset, btn, e); } catch (err) { toast(err && err.message ? err.message : '操作失败', 'error'); }
      }
    }, { signal: controller.signal });
  }

  /* ---------- 文件 / 导出 ---------- */
  function downloadText(filename, content, mime) {
    const blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  function exportCSV(filename, headers, rows) {
    const lines = [headers].concat(rows).map((r) => r.map((v) => util.csvCell(v)).join(','));
    downloadText((filename || 'export').replace(/\.csv$/i, '') + '.csv', '\uFEFF' + lines.join('\r\n'), 'text/csv;charset=utf-8');
    toast('已导出 ' + (filename || '数据') + '.csv', 'success');
  }
  function pickFile(accept) {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file'; input.accept = accept || ''; input.style.display = 'none';
      input.addEventListener('change', () => { resolve(input.files && input.files[0] ? input.files[0] : null); input.remove(); });
      document.body.appendChild(input); input.click();
    });
  }
  function readTextFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('文件读取失败'));
      reader.readAsText(file, 'UTF-8');
    });
  }
  function printDoc(title, bodyHtml) {
    const w = window.open('', '_blank', 'width=920,height=1000');
    if (!w) { toast('请允许浏览器弹出窗口以打印', 'warn'); return; }
    const css = 'body{font-family:"Microsoft YaHei","PingFang SC",sans-serif;color:#1f2937;padding:32px 40px;line-height:1.7;font-size:13px}h1{font-size:22px;margin:0 0 4px}h2{font-size:15px;margin:24px 0 10px}.muted{color:#6b7280}.print-head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #d9480f;padding-bottom:14px;margin-bottom:22px}.print-meta{font-size:12px;color:#6b7280;line-height:1.9}.print-table{width:100%;border-collapse:collapse;margin-top:10px}.print-table th,.print-table td{border:1px solid #d1d5db;padding:8px 10px;text-align:left}.print-table th{background:#faf7f4}.print-table td.num{text-align:right}.print-total{margin-top:14px;text-align:right;font-size:15px;font-weight:700}.print-sign{display:flex;justify-content:space-between;margin-top:60px;color:#374151}.print-footer{margin-top:40px;font-size:11px;color:#9ca3af;border-top:1px solid #e5e7eb;padding-top:10px}';
    w.document.open();
    w.document.write('<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>' + util.esc(title) + '</title><style>' + css + '</style></head><body>' + bodyHtml + '</body></html>');
    w.document.close();
    setTimeout(() => { try { w.focus(); w.print(); } catch (e) { /* ignore */ } }, 350);
  }

  XF.ui = {
    icon, logo, badge, tag, STATUS_TONES, pageHead, stat, stats, card, empty, tabs, toolbar, filterInput, filterSelect, table,
    actionBtn, modal, confirm, toast, fieldHtml, readForm, openForm, applyFilter, activateFilters, bindActs, run,
    downloadText, exportCSV, pickFile, readTextFile, printDoc
  };
})(typeof window !== 'undefined' ? window : globalThis);
