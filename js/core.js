/* 晓枫 ERP · 核心工具 */
(function (root) {
  'use strict';
  const XF = root.XF = root.XF || {};
  XF.version = '2.0.0';
  XF.appName = '晓枫 ERP';

  XF.MODULES = [
    { id: 'dashboard', name: '工作台', icon: 'dashboard', group: '概览' },
    { id: 'sales', name: '销售管理', icon: 'sales', group: '业务运营' },
    { id: 'purchase', name: '采购管理', icon: 'purchase', group: '业务运营' },
    { id: 'inventory', name: '库存管理', icon: 'inventory', group: '业务运营' },
    { id: 'production', name: '生产管理', icon: 'production', group: '业务运营' },
    { id: 'finance', name: '财务会计', icon: 'finance', group: '财务与人事' },
    { id: 'hr', name: '人事工资', icon: 'hr', group: '财务与人事' },
    { id: 'attendance', name: '考勤', icon: 'clock', group: '财务与人事', personal: true },
    { id: 'oa', name: '协同办公', icon: 'oa', group: '协同' },
    { id: 'reports', name: '报表中心', icon: 'reports', group: '分析' },
    { id: 'master', name: '基础资料', icon: 'master', group: '系统' },
    { id: 'settings', name: '系统设置', icon: 'settings', group: '系统' }
  ];

  XF.PAY_METHODS = ['银行转账', '现金', '微信/支付宝', '企业网银'];
  XF.ATTENDANCE_STATUS = ['出勤', '迟到', '请假', '缺勤', '出差', '加班'];
  XF.APPROVAL_TYPES = ['采购申请', '费用报销', '请假申请', '用印申请', '合同审批', '其他'];
  XF.EXPENSE_CATEGORIES = ['房租物业', '水电通讯', '差旅交通', '办公耗材', '市场推广', '业务招待', '其他'];

  const CONTACT_RULES = {
    phoneLength: 11,
    phonePattern: '1[3-9][0-9]{9}',
    emailMinLength: 6,
    emailMaxLength: 100,
    emailPattern: '[A-Za-z0-9_%+\\-]+(?:\\.[A-Za-z0-9_%+\\-]+)*@(?:[A-Za-z0-9](?:[A-Za-z0-9\\-]{0,61}[A-Za-z0-9])?\\.)+[A-Za-z]{2,}'
  };
  XF.CONTACT_RULES = CONTACT_RULES;
  const PHONE_RE = new RegExp('^' + CONTACT_RULES.phonePattern + '$');
  const EMAIL_RE = new RegExp('^' + CONTACT_RULES.emailPattern + '$');

  const util = {
    uid(prefix) {
      return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    },
    esc(v) {
      return String(v == null ? '' : v)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    },
    attr(v) { return util.esc(v); },
    iso(d) {
      const dt = d instanceof Date ? d : new Date(d);
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, '0');
      const day = String(dt.getDate()).padStart(2, '0');
      return y + '-' + m + '-' + day;
    },
    todayStr() { return util.iso(new Date()); },
    nowStr() {
      const d = new Date();
      return util.iso(d) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    },
    dateTime(v) {
      if (!v) return '';
      if (typeof v === 'string') return v.slice(0, 16).replace('T', ' ');
      return util.iso(new Date(v)) + ' ' + new Date(v).toTimeString().slice(0, 5);
    },
    parseDate(s) {
      if (!s) return null;
      if (s instanceof Date) return s;
      const p = String(s).slice(0, 10).split('-').map(Number);
      return new Date(p[0], (p[1] || 1) - 1, p[2] || 1);
    },
    addDays(dateStr, n) {
      const d = util.parseDate(dateStr) || new Date();
      d.setDate(d.getDate() + Number(n || 0));
      return util.iso(d);
    },
    daysBetween(a, b) {
      const da = util.parseDate(a), db = util.parseDate(b);
      if (!da || !db) return 0;
      return Math.round((db.getTime() - da.getTime()) / 86400000);
    },
    monthKey(s) { return String(s || '').slice(0, 7); },
    monthLabel(key) {
      if (!key) return '';
      const parts = key.split('-');
      return parts[1] ? Number(parts[1]) + '月' : key;
    },
    startOfMonth(dateStr) {
      const d = util.parseDate(dateStr) || new Date();
      return util.iso(new Date(d.getFullYear(), d.getMonth(), 1));
    },
    endOfMonth(dateStr) {
      const d = util.parseDate(dateStr) || new Date();
      return util.iso(new Date(d.getFullYear(), d.getMonth() + 1, 0));
    },
    startOfYear(dateStr) {
      const d = util.parseDate(dateStr) || new Date();
      return util.iso(new Date(d.getFullYear(), 0, 1));
    },
    monthDate(monthsAgo, day) {
      const now = new Date();
      const base = new Date(now.getFullYear(), now.getMonth() - monthsAgo, 1);
      const lastDay = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
      let dd = Math.min(Math.max(1, Number(day || 1)), lastDay);
      if (monthsAgo === 0) dd = Math.min(dd, now.getDate());
      return util.iso(new Date(base.getFullYear(), base.getMonth(), dd));
    },
    lastMonths(n) {
      const out = [];
      const now = new Date();
      for (let i = Number(n) - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        out.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'));
      }
      return out;
    },
    monthsBetween(from, to) {
      const a = util.parseDate(from), b = util.parseDate(to);
      if (!a || !b) return [];
      const out = [];
      let y = a.getFullYear(), m = a.getMonth();
      const ey = b.getFullYear(), em = b.getMonth();
      let guard = 0;
      while ((y < ey || (y === ey && m <= em)) && guard++ < 240) {
        out.push(y + '-' + String(m + 1).padStart(2, '0'));
        m++;
        if (m > 11) { m = 0; y++; }
      }
      return out;
    },
    round2(n) { return Math.round((Number(n) || 0) * 100) / 100; },
    round4(n) { return Math.round((Number(n) || 0) * 10000) / 10000; },
    num(v, def) {
      const n = parseFloat(v);
      return isFinite(n) ? n : (def == null ? 0 : def);
    },
    fmtNum(n, digits) {
      const d = digits == null ? 0 : digits;
      return new Intl.NumberFormat('zh-CN', { minimumFractionDigits: d, maximumFractionDigits: d }).format(Number(n) || 0);
    },
    fmtMoney(n, digits, symbol) {
      const d = digits == null ? 2 : digits;
      const value = util.fmtNum(Number(n) || 0, d);
      return (symbol === false ? '' : '¥') + value;
    },
    fmtPct(n, digits) {
      return util.fmtNum(Number(n) || 0, digits == null ? 1 : digits) + '%';
    },
    pctChange(curr, prev) {
      if (!prev) return curr ? 100 : 0;
      return ((curr - prev) / Math.abs(prev)) * 100;
    },
    clone(obj) { return JSON.parse(JSON.stringify(obj)); },
    sum(arr, key) { return (arr || []).reduce((s, x) => s + (Number(key ? x[key] : x) || 0), 0); },
    groupBy(arr, fn) {
      const map = {};
      (arr || []).forEach((item) => {
        const k = typeof fn === 'function' ? fn(item) : item[fn];
        (map[k] = map[k] || []).push(item);
      });
      return map;
    },
    uniq(arr) { return Array.from(new Set(arr || [])); },
    initials(name) { return String(name || '?').trim().slice(0, 1).toUpperCase(); },
    escapeRegExp(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); },
    isMobile(value) { return PHONE_RE.test(String(value == null ? '' : value).trim()); },
    isEmail(value) {
      const s = String(value == null ? '' : value).trim();
      return s.length >= CONTACT_RULES.emailMinLength && s.length <= CONTACT_RULES.emailMaxLength && EMAIL_RE.test(s);
    },
    compareEmployeeCode(a, b) {
      const parse = (value) => {
        const s = String(value == null ? '' : value).trim();
        const letterMatch = s.match(/^[A-Za-z]/);
        const numberMatch = s.slice(1).match(/\d+/);
        return {
          letter: letterMatch ? letterMatch[0].toUpperCase() : '~',
          number: numberMatch ? parseInt(numberMatch[0], 10) : Number.MAX_SAFE_INTEGER,
          raw: s
        };
      };
      const pa = parse(a), pb = parse(b);
      if (pa.letter !== pb.letter) return pa.letter < pb.letter ? -1 : 1;
      if (pa.number !== pb.number) return pa.number - pb.number;
      return pa.raw.localeCompare(pb.raw, 'en');
    },
    nextCode(prefix, items, digits, field) {
      const key = field || 'code';
      let max = 0;
      (items || []).forEach((it) => {
        const code = String(it[key] || '');
        if (code.indexOf(prefix) === 0) {
          const n = parseInt(code.slice(prefix.length).replace(/\D/g, ''), 10);
          if (isFinite(n) && n > max) max = n;
        }
      });
      return prefix + String(max + 1).padStart(digits || 4, '0');
    },
    todayLabel() {
      const d = new Date();
      const weeks = ['日', '一', '二', '三', '四', '五', '六'];
      return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日 · 星期' + weeks[d.getDay()];
    },
    greeting() {
      const h = new Date().getHours();
      if (h < 6) return '夜深了';
      if (h < 12) return '上午好';
      if (h < 14) return '中午好';
      if (h < 18) return '下午好';
      return '晚上好';
    },
    parseCSV(text) {
      const rows = [];
      let row = [], cell = '', quoted = false;
      const s = String(text || '').replace(/^\uFEFF/, '');
      for (let i = 0; i < s.length; i++) {
        const ch = s[i];
        if (quoted) {
          if (ch === '"') {
            if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
          } else cell += ch;
        } else if (ch === '"') {
          quoted = true;
        } else if (ch === ',') {
          row.push(cell); cell = '';
        } else if (ch === '\n') {
          row.push(cell); cell = '';
          if (row.some((x) => x !== '')) rows.push(row);
          row = [];
        } else if (ch !== '\r') {
          cell += ch;
        }
      }
      row.push(cell);
      if (row.some((x) => x !== '')) rows.push(row);
      return rows;
    },
    csvCell(v) {
      const s = v == null ? '' : String(v);
      return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }
  };
  XF.util = util;

  // 存储层：浏览器使用 localStorage；Node 测试环境可使用内存实现。
  const memory = {};
  const hasLS = (function () {
    try { return typeof localStorage !== 'undefined' && localStorage !== null; } catch (e) { return false; }
  })();
  XF.storage = {
    get(key, def) {
      try {
        const raw = hasLS ? localStorage.getItem(key) : memory[key];
        if (raw == null) return def;
        return JSON.parse(raw);
      } catch (e) { return def; }
    },
    set(key, value) {
      try {
        const raw = JSON.stringify(value);
        if (hasLS) localStorage.setItem(key, raw); else memory[key] = raw;
        return true;
      } catch (e) {
        if (root.console) console.warn('存储写入失败', e);
        return false;
      }
    },
    remove(key) {
      try { if (hasLS) localStorage.removeItem(key); else delete memory[key]; } catch (e) { /* ignore */ }
    },
    dump() { return hasLS ? Object.keys(localStorage).reduce((o, k) => { if (k.indexOf('xiaofeng_erp_') === 0) o[k] = localStorage.getItem(k); return o; }, {}) : Object.assign({}, memory); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
