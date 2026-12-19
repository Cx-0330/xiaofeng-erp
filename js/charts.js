/* 晓枫 ERP · 轻量 SVG 图表 */
(function (root) {
  'use strict';
  const XF = root.XF = root.XF || {};
  const util = XF.util;
  const palette = ['#d9480f', '#1971c2', '#2f9e44', '#6741d9', '#e67700', '#0c8599', '#c2255c', '#5c940d'];

  function niceMax(v) {
    if (!isFinite(v) || v <= 0) return 100;
    const exp = Math.floor(Math.log10(v));
    const f = v / Math.pow(10, exp);
    let nf = 1;
    if (f <= 1) nf = 1;
    else if (f <= 2) nf = 2;
    else if (f <= 2.5) nf = 2.5;
    else if (f <= 5) nf = 5;
    else nf = 10;
    return nf * Math.pow(10, exp);
  }
  function compact(n) {
    n = Number(n) || 0;
    if (Math.abs(n) >= 100000000) return (n / 100000000).toFixed(1).replace(/\.0$/, '') + '亿';
    if (Math.abs(n) >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + '万';
    return util.fmtNum(n, 0);
  }
  function legend(series) {
    return '<div class="chart-legend">' + (series || []).map((s) => '<span><i style="background:' + s.color + '"></i>' + util.esc(s.name) + '</span>').join('') + '</div>';
  }

  function line(config) {
    const labels = config.labels || [];
    const series = (config.series || []).map((s, i) => Object.assign({ color: palette[i % palette.length] }, s));
    const W = 640, H = 232, PL = 56, PR = 18, PT = 16, PB = 32;
    const PW = W - PL - PR, PH = H - PT - PB;
    let max = 0;
    series.forEach((s) => (s.data || []).forEach((v) => { if (v > max) max = v; }));
    max = niceMax(max);
    const n = labels.length;
    const x = (i) => (n <= 1 ? PL + PW / 2 : PL + (PW * i) / (n - 1));
    const y = (v) => PT + PH - (PH * Math.max(0, Number(v) || 0)) / max;
    let out = '<svg class="chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="趋势图">';
    for (let i = 0; i <= 4; i++) {
      const gy = PT + (PH * i) / 4;
      const val = max - (max * i) / 4;
      out += '<line class="chart-grid" x1="' + PL + '" y1="' + gy + '" x2="' + (W - PR) + '" y2="' + gy + '"></line>';
      out += '<text class="chart-axis" x="' + (PL - 8) + '" y="' + (gy + 4) + '" text-anchor="end">' + compact(val) + '</text>';
    }
    labels.forEach((l, i) => {
      out += '<text class="chart-axis" x="' + x(i) + '" y="' + (H - 10) + '" text-anchor="middle">' + util.esc(l) + '</text>';
    });
    series.forEach((s) => {
      const pts = (s.data || []).map((v, i) => x(i) + ',' + y(v)).join(' ');
      out += '<polyline fill="none" stroke="' + s.color + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" points="' + pts + '"></polyline>';
      (s.data || []).forEach((v, i) => {
        out += '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="4" fill="#fff" stroke="' + s.color + '" stroke-width="2.2"><title>' + util.esc(s.name) + ' · ' + util.esc(labels[i]) + '：' + util.esc(util.fmtMoney(v, 0)) + '</title></circle>';
      });
    });
    out += '</svg>';
    return out;
  }

  function bar(config) {
    const labels = config.labels || [];
    const data = config.data || [];
    const color = config.color || palette[0];
    const W = 640, H = 232, PL = 56, PR = 18, PT = 18, PB = 32;
    const PW = W - PL - PR, PH = H - PT - PB;
    const max = niceMax(Math.max.apply(null, data.concat([0])));
    const n = data.length;
    const step = n ? PW / n : PW;
    const bw = Math.min(52, step * 0.55);
    let out = '<svg class="chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="柱状图">';
    for (let i = 0; i <= 4; i++) {
      const gy = PT + (PH * i) / 4;
      out += '<line class="chart-grid" x1="' + PL + '" y1="' + gy + '" x2="' + (W - PR) + '" y2="' + gy + '"></line>';
      out += '<text class="chart-axis" x="' + (PL - 8) + '" y="' + (gy + 4) + '" text-anchor="end">' + compact(max - (max * i) / 4) + '</text>';
    }
    data.forEach((v, i) => {
      const cx = PL + step * i + step / 2;
      const h = (PH * Math.max(0, Number(v) || 0)) / max;
      out += '<rect x="' + (cx - bw / 2) + '" y="' + (PT + PH - h) + '" width="' + bw + '" height="' + h + '" rx="6" fill="' + color + '" opacity="0.92"><title>' + util.esc(labels[i]) + '：' + util.esc(util.fmtMoney(v, 0)) + '</title></rect>';
      if (n <= 8) out += '<text class="chart-value" x="' + cx + '" y="' + (PT + PH - h - 7) + '" text-anchor="middle">' + compact(v) + '</text>';
      out += '<text class="chart-axis" x="' + cx + '" y="' + (H - 10) + '" text-anchor="middle">' + util.esc(labels[i]) + '</text>';
    });
    out += '</svg>';
    return out;
  }

  function donut(config) {
    const items = (config.items || []).filter((x) => Number(x.value) > 0).map((x, i) => Object.assign({ color: palette[i % palette.length] }, x));
    const total = util.sum(items, 'value');
    const size = 170, r = 60, c = 2 * Math.PI * r, stroke = 22;
    let svg = '<svg class="donut-svg" viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="占比图">';
    svg += '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="#f1efec" stroke-width="' + stroke + '"></circle>';
    let acc = 0;
    items.forEach((it) => {
      const len = total ? c * (Number(it.value) / total) : 0;
      if (len > 0) {
        svg += '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + it.color + '" stroke-width="' + stroke + '" stroke-dasharray="' + len.toFixed(2) + ' ' + (c - len).toFixed(2) + '" stroke-dashoffset="' + (-acc).toFixed(2) + '" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')"><title>' + util.esc(it.label) + '：' + util.esc(util.fmtMoney(it.value, 0)) + '</title></circle>';
        acc += len;
      }
    });
    svg += '<text class="donut-center-value" x="' + size / 2 + '" y="' + (size / 2 + 2) + '" text-anchor="middle">' + util.esc(config.centerValue || compact(total)) + '</text>';
    svg += '<text class="donut-center-label" x="' + size / 2 + '" y="' + (size / 2 + 22) + '" text-anchor="middle">' + util.esc(config.centerLabel || '合计') + '</text>';
    svg += '</svg>';
    const legendHtml = '<div class="donut-legend">' + (items.length ? items.map((it) => '<div class="donut-legend-row"><span class="donut-dot" style="background:' + it.color + '"></span><span class="donut-name">' + util.esc(it.label) + '</span><span class="donut-val">' + util.esc(config.format ? config.format(it.value) : util.fmtMoney(it.value, 0)) + '</span><span class="donut-pct">' + (total ? util.fmtPct(it.value / total * 100, 1) : '0%') + '</span></div>').join('') : '<div class="empty-mini">暂无数据</div>') + '</div>';
    return '<div class="donut-wrap">' + svg + legendHtml + '</div>';
  }

  XF.chart = { palette, line, bar, donut, legend, compact, niceMax };
})(typeof window !== 'undefined' ? window : globalThis);
