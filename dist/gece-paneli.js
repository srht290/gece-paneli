/*
 * Gece Paneli – Home Assistant özel paneli
 * Cihazları kendisi bulur: alanlar (odalar), ışıklar, termostatlar, kameralar,
 * alarm, kilitler, sensörler, perdeler, medya, sahneler, kişiler, hava durumu,
 * ev aletleri, robot süpürge, takvim, alışveriş listesi, kapı zili, acil durum sensörleri.
 * Kurulum: README.md
 */
(() => {
  'use strict';
  const VERSION = '2.3.0';

  // ───────────────────────── yardımcılar ─────────────────────────
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const isNum = (v) => v !== null && v !== '' && isFinite(Number(v));
  const f1 = (v) => Number(v).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const f0 = (v) => Math.round(Number(v)).toLocaleString('tr-TR');
  const fN = (v, d) => Number(v).toLocaleString('tr-TR', { maximumFractionDigits: d });
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // #RRGGBB → rgba(); tema değişkenleri (var(--x)) için color-mix kullanılır
  const rgba = (h, a) => {
    if (!h || h[0] !== '#') return `color-mix(in srgb, ${h} ${Math.round(a * 100)}%, transparent)`;
    const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
  };
  const lc = (s) => String(s == null ? '' : s).toLocaleLowerCase('tr');
  // saniye / milisaniye / ISO → milisaniye
  const tms = (v) => typeof v === 'number' ? (v < 1e12 ? v * 1000 : v) : new Date(v).getTime();
  // dakika → "42 dk" / "1 sa 05"
  const dur = (m) => m < 60 ? Math.max(1, Math.round(m)) + ' dk' : Math.floor(m / 60) + ' sa ' + pad(Math.round(m % 60));
  const hm = (t) => { const x = new Date(t); return pad(x.getHours()) + ':' + pad(x.getMinutes()); };
  // zaman serisi → SVG yolları (çizgi + alan)
  const series = (pts, W, H, lo, hi, t0, t1) => {
    const sx = (t) => (t - t0) / Math.max(1, t1 - t0) * W, sy = (v) => H - 4 - (v - lo) / Math.max(0.001, hi - lo) * (H - 8);
    const p = pts.map((x) => [clamp(sx(x[0]), 0, W), sy(x[1])]);
    const line = p.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' ');
    return { line, area: p.length ? line + ` L${p[p.length - 1][0].toFixed(1)} ${H} L${p[0][0].toFixed(1)} ${H} Z` : '', last: p[p.length - 1], sy };
  };
  const pt = (cx, cy, r, a) => { const t = (a - 90) * Math.PI / 180; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; };
  const arc = (cx, cy, r, a0, a1) => { const p = pt(cx, cy, r, a0), q = pt(cx, cy, r, a1); return `M${p[0].toFixed(1)} ${p[1].toFixed(1)} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${q[0].toFixed(1)} ${q[1].toFixed(1)}`; };
  const tickLine = (cx, cy, r1, r2, a, c, w) => { const p = pt(cx, cy, r1, a), q = pt(cx, cy, r2, a); return `<line x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${q[0].toFixed(1)}" y2="${q[1].toFixed(1)}" style="stroke:${c}" stroke-width="${w || 2.5}" stroke-linecap="round"/>`; };
  const DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const DAYS_S = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const mAgo = (iso) => Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  // "15 dk önce", "2 saat önce", "3 gün önce"
  const ago = (iso) => {
    const m = mAgo(iso);
    if (!isFinite(m)) return '';
    if (m < 1) return 'az önce';
    if (m < 60) return m + ' dk önce';
    const h = Math.floor(m / 60);
    return h < 24 ? h + ' saat önce' : Math.floor(h / 24) + ' gün önce';
  };
  // "15 dakikadır", "2 saattir", "3 gündür" (Türkçe ek uyumu)
  const since = (iso) => {
    const m = mAgo(iso);
    if (!isFinite(m) || m < 1) return 'az önce';
    if (m < 60) return m + ' dakikadır';
    const h = Math.floor(m / 60);
    return h < 24 ? h + ' saattir' : Math.floor(h / 24) + ' gündür';
  };
  const NA = ['unavailable', 'unknown'];

  // ───────────────────────── ikonlar ─────────────────────────
  const I = {
    home: 'M3 10l9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
    menu: 'M4 6h16M4 12h16M4 18h16',
    bell: 'M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
    wifi: 'M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M2 9a15 15 0 0 1 20 0M12 20h.01',
    cloud: 'M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9z',
    rain: 'M16 13v6M8 13v6M12 15v6M20 16.6A5 5 0 0 0 18 7h-1.3A8 8 0 1 0 4 15.3',
    sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
    moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
    snowflake: 'M12 2v20M4 6l16 12M20 6L4 18',
    wind: 'M3 8h10a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7',
    fog: 'M3 10h18M5 14h14M7 18h10M8 6h8',
    flash: 'M13 2L3 14h9l-1 8 10-12h-9l1-8z',
    alert: 'M12 3l10 18H2zM12 10v4M12 17v.01',
    therm: 'M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z',
    drop: 'M12 2.7l5.7 5.6a8 8 0 1 1-11.4 0z',
    flame: 'M12 22c4 0 7-3 7-7 0-5-4-7-5-11-2 3-1 5-3 6-1-1-1-3-2-4-2 3-4 5-4 9 0 4 3 7 7 7z',
    snow: 'M2 12h20M12 2v20M5 5l14 14M19 5L5 19',
    auto: 'M12 3a9 9 0 1 0 9 9M21 3v6h-6M12 8v4l3 2',
    fan: 'M12 12m-2 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0M12 10c0-4 1-7 4-7s3 4-4 7M14 12c4 0 7 1 7 4s-4 3-7-4M12 14c0 4-1 7-4 7s-3-4 4-7M10 12c-4 0-7-1-7-4s4-3 7 4',
    power: 'M18.36 6.64a9 9 0 1 1-12.73 0M12 2v10',
    sofa: 'M20 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v3M2 11a2 2 0 0 1 4 0v3h12v-3a2 2 0 0 1 4 0v5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM4 18v2M20 18v2',
    kitchen: 'M3 11h18M5 11v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7M8 7c0-1.2 1.2-1.2 1.2-2.4M12 7c0-1.2 1.2-1.2 1.2-2.4M16 7c0-1.2 1.2-1.2 1.2-2.4',
    bed: 'M2 20V5M2 15h20v5M22 15v-3a3 3 0 0 0-3-3h-8v6M6.5 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4',
    kid: 'M12 7a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM7 22l2-9-3-3M17 22l-2-9 3-3M9 13h6',
    desk: 'M2 8h20M4 8v12M20 8v12M14 8v6h6',
    bath: 'M4 12h16v3a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM6 12V5a2 2 0 0 1 4 0M7 20l-1 2M17 20l1 2',
    garage: 'M3 21V9l9-6 9 6v12M7 21v-8h10v8M7 16h10',
    tree: 'M12 22v-6M7 16h10l-5-13z',
    stairs: 'M3 21h5v-5h5v-5h5V6h3',
    grid: 'M12 2l7 5v10l-7 5-7-5V7zM12 2v20M5 7l14 10M19 7L5 17',
    solar: 'M3 18h18L18 6H6zM12 6v12M4.5 12h15',
    battery: 'M2 7h16v10H2zM22 11v2M5 10v4M8 10v4M11 10v4',
    batteryLow: 'M2 7h16v10H2zM22 11v2M5 10v4',
    up: 'M12 19V5M5 12l7-7 7 7',
    down: 'M12 5v14M19 12l-7 7-7-7',
    cash: 'M2 6h20v12H2zM12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6',
    tv: 'M3 7h18v12H3zM8 3l4 4 4-4',
    dine: 'M3 2v7a3 3 0 0 0 6 0V2M6 9v13M18 2v20M18 2a4 4 0 0 0-4 4v6h4',
    book: 'M4 4h6a3 3 0 0 1 3 3v14a2 2 0 0 0-2-2H4zM20 4h-6a3 3 0 0 0-3 3v14a2 2 0 0 1 2-2h7z',
    star: 'M12 2l3 7h7l-5.5 4.5 2 7.5-6.5-4.5-6.5 4.5 2-7.5L2 9h7z',
    bulb: 'M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z',
    plug: 'M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0zM12 18v4',
    lock: 'M5 11h14v11H5zM8 11V7a4 4 0 0 1 8 0v4',
    unlock: 'M5 11h14v11H5zM8 11V7a4 4 0 0 1 7.9-1',
    door: 'M5 22V3h14v19M2 22h20M15 12v.01',
    window: 'M4 3h16v18H4zM12 3v18M4 12h16',
    smoke: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 10a2 2 0 1 0 0 4 2 2 0 1 0 0-4',
    shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
    camera: 'M23 7l-7 5 7 5zM1 5h15v14H1z',
    speaker: 'M6 2h12v20H6zM12 14a3 3 0 1 0 0 .01M12 6v.01',
    music: 'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
    update: 'M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5',
    offline: 'M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5.2-2.8M19 13a10 10 0 0 0-2.3-1.6M12 20h.01',
    cover: 'M4 3h16M5 3v14M19 3v14M5 7h14M5 11h14M5 15h14M12 17v4',
    play: 'M7 4l13 8-13 8z',
    pause: 'M6 4h4v16H6zM14 4h4v16h-4z',
    prev: 'M19 20L9 12l10-8zM5 19V5',
    next: 'M5 4l10 8-10 8zM19 5v14',
    volDown: 'M11 5L6 9H2v6h4l5 4zM16 12h5',
    volUp: 'M11 5L6 9H2v6h4l5 4zM16 12h6M19 9v6',
    check: 'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20M8 12l3 3 5-6',
    chevron: 'M9 6l6 6-6 6',
    close: 'M6 6l12 12M18 6L6 18',
    gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z',
    film: 'M3 5h18v14H3zM7 5v14M17 5v14M3 9h4M3 15h4M17 9h4M17 15h4',
    users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a6 6 0 0 1 12 0v1M17 11a3 3 0 1 0 0-6M22 21v-1a5 5 0 0 0-4-4.9',
    logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
    login: 'M3 10l9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 22v-8h6v8',
    dish: 'M4 2h16v20H4zM4 7h16M12 17a3.5 3.5 0 1 0 0-.01M8 4.5h.01',
    washer: 'M4 2h16v20H4zM4 6h16M12 18a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM8 4h.01',
    oven: 'M3 3h18v18H3zM3 9h18M7 6h.01M11 6h.01M7 13h10v5H7z',
    robot: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 8a1 1 0 1 0 0 .01M7 14h10',
    calendar: 'M3 4h18v18H3zM16 2v4M8 2v4M3 10h18',
    cart: 'M9 21a1 1 0 1 0 0-.01M20 21a1 1 0 1 0 0-.01M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6',
    trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6',
    palette: 'M12 2a10 10 0 1 0 0 20c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.4-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4A5.6 5.6 0 0 0 22 9.8C22 5.5 17.5 2 12 2zM6.5 12.5h.01M9.5 7.5h.01M14.5 7.5h.01M17.5 11.5h.01',
    mute: 'M11 5L6 9H2v6h4l5 4zM23 9l-6 6M17 9l6 6',
    expand: 'M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7',
    plus: 'M12 5v14M5 12h14',
    locate: 'M12 2v3M12 19v3M2 12h3M19 12h3M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
    umbrella: 'M23 12a11 11 0 0 0-22 0zM12 12v8a2 2 0 0 0 4 0',
    sliders: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6'
  };
  // renk style ile verilir: tema değişkenleri (var(--x)) SVG'de de çalışsın
  const svg = (d, color, size, sw) => `<svg width="${size || 20}" height="${size || 20}" viewBox="0 0 24 24" fill="none" style="stroke:${color || 'currentColor'}" stroke-width="${sw || 2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const svgFill = (d, color, size) => `<svg width="${size || 20}" height="${size || 20}" viewBox="0 0 24 24" style="fill:${color};stroke:${color}" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  // ışığın şu anki rengi (renk kutucukları için)
  const lightColor = (s) => {
    const at = (s && s.attributes) || {};
    if (!s || s.state !== 'on') return null;
    if (Array.isArray(at.rgb_color)) return `rgb(${at.rgb_color.join(',')})`;
    if (Array.isArray(at.hs_color)) return `hsl(${Math.round(at.hs_color[0])},${Math.round(clamp(at.hs_color[1], 0, 100))}%,${Math.round(100 - at.hs_color[1] / 2)}%)`;
    const k = at.color_temp_kelvin || (at.color_temp ? 1e6 / at.color_temp : null);
    if (k) return k < 3000 ? '#FFC98A' : k < 4200 ? '#FFE3BF' : '#EAF2FF';
    return '#FFC107';
  };
  const COLOR_MODES = ['hs', 'rgb', 'rgbw', 'rgbww', 'xy'];
  // senaryolar: [anahtar, ad, açıklama (hazır davranış), renk, ikon, ad eşleşmesi]
  const ROUTINES = [
    ['cikis', 'Evden çıkıyorum', 'Işıklar kapanır, müzik durur, alarm kurulur', '#FF7043', I.logout, /evden.?[çc][ıi]k|ayr[ıi]l|leav|away|d[ıi][şs]ar[ıi]/],
    ['gelis', 'Eve geldim', 'Alarm kapanır, salon ışıkları yanar', '#2EE59D', I.login, /eve.?gel|geldim|arriv|welcome/],
    ['gece', 'İyi geceler', 'Işıklar kapanır, kapılar kilitlenir, gece alarmı', '#B388FF', I.moon, /iyi.?gece|good.?night|uyku|sleep/],
    ['film', 'Film modu', 'Işıklar %10, perdeler kapanır', '#4F8CFF', I.play, /film|movie|sinema|cinema/]
  ];
  // ev aletleri: [ad eşleşmesi, varsayılan ad, ikon, renk]
  const APPLIANCES = [
    [/bula[şs][ıi]k|dish/, 'Bulaşık makinesi', I.dish, '#26C6DA'],
    [/kurutma|kurutucu|dryer/, 'Kurutma makinesi', I.washer, '#B388FF'],
    [/[çc]ama[şs][ıi]r|wash/, 'Çamaşır makinesi', I.washer, '#4F8CFF'],
    [/f[ıi]r[ıi]n|oven/, 'Fırın', I.oven, '#FF7043']
  ];
  const APP_STATE = {
    run: 'Çalışıyor', running: 'Çalışıyor', on: 'Çalışıyor', active: 'Çalışıyor', inuse: 'Çalışıyor', in_use: 'Çalışıyor', washing: 'Yıkama', wash: 'Yıkama', main_wash: 'Yıkama',
    rinse: 'Durulama', rinsing: 'Durulama', spin: 'Sıkma', spinning: 'Sıkma', dry: 'Kurutma', drying: 'Kurutma', pre_wash: 'Ön yıkama', prewash: 'Ön yıkama',
    pause: 'Duraklatıldı', paused: 'Duraklatıldı', finished: 'Bitti', finish: 'Bitti', end: 'Bitti', complete: 'Bitti', completed: 'Bitti',
    ready: 'Hazır', idle: 'Hazır', standby: 'Beklemede', inactive: 'Kapalı', off: 'Kapalı', delayed_start: 'Gecikmeli başlama', delayedstart: 'Gecikmeli başlama',
    cooling: 'Soğutma', heating: 'Isıtma', preheat: 'Ön ısıtma', preheating: 'Ön ısıtma', error: 'Hata', failure: 'Hata', actionrequired: 'Müdahale gerekiyor', action_required: 'Müdahale gerekiyor'
  };
  const APP_IDLE = ['ready', 'idle', 'standby', 'inactive', 'off', 'finished', 'finish', 'end', 'complete', 'completed', 'unavailable', 'unknown', 'none', 'power_off', 'kapalı'];
  const VAC = { cleaning: 'Temizliyor', docked: 'İstasyonda', returning: 'İstasyona dönüyor', idle: 'Boşta', paused: 'Duraklatıldı', error: 'Hata' };
  const HAZARD = { moisture: ['SU KAÇAĞI', 'Ana su vanasını kapatın ve kaçağın yerini kontrol edin.'], smoke: ['DUMAN ALGILANDI', 'Evdekileri uyarın. Yangın varsa binayı terk edip 112\'yi arayın.'],
    gas: ['GAZ KAÇAĞI', 'Elektrik düğmelerine dokunmayın, pencereleri açın, binayı terk edin.'], carbon_monoxide: ['KARBONMONOKSİT', 'Hemen dışarı çıkın ve pencereleri açın. 112\'yi arayın.'] };
  const ACCENTS = ['', '#4F8CFF', '#2EE59D', '#FF9F43', '#B388FF', '#F06292', '#26C6DA'];
  const SET_DEF = { tema: 'gece', vurgu: '', koruyucu: 0, karartma: true, gizli: [], zil: true, acil: true, acilses: true, acilsiren: true, kaydir: true };

  const COND = {
    'clear-night': ['Açık', I.moon, '#B39DDB'], cloudy: ['Bulutlu', I.cloud, '#B0BEC5'], exceptional: ['Olağanüstü', I.alert, '#FF7043'],
    fog: ['Sisli', I.fog, '#90A4AE'], hail: ['Dolu', I.rain, '#81D4FA'], lightning: ['Gök gürültülü', I.flash, 'var(--amb)'],
    'lightning-rainy': ['Fırtınalı', I.flash, 'var(--amb)'], partlycloudy: ['Parçalı bulutlu', I.cloud, '#90CAF9'], pouring: ['Sağanak', I.rain, '#4F8CFF'],
    rainy: ['Yağmurlu', I.rain, '#4F8CFF'], snowy: ['Karlı', I.snowflake, '#E3F2FD'], 'snowy-rainy': ['Karla karışık', I.snowflake, '#B3E5FC'],
    sunny: ['Güneşli', I.sun, '#FFC107'], windy: ['Rüzgarlı', I.wind, '#B0BEC5'], 'windy-variant': ['Rüzgarlı', I.wind, '#B0BEC5']
  };
  const HVAC = {
    heat: ['Isıt', I.flame, '#FF8A3D'], cool: ['Soğut', I.snow, '#4F8CFF'], heat_cool: ['Otomatik', I.auto, '#2ED3B7'], auto: ['Otomatik', I.auto, '#2ED3B7'],
    dry: ['Nem al', I.drop, '#29B6F6'], fan_only: ['Fan', I.fan, '#B0BEC5'], off: ['Kapalı', I.power, '#5A6478']
  };
  const HVAC_ACTION = { heating: 'ISITIYOR', cooling: 'SOĞUTUYOR', idle: 'BEKLEMEDE', off: 'KAPALI', drying: 'NEM ALIYOR', fan: 'FAN ÇALIŞIYOR', preheating: 'ÖN ISITMA', defrosting: 'BUZ ÇÖZÜYOR' };
  const ALARM = {
    armed_home: ['Evde', 'alarm_arm_home', 1], armed_away: ['Dışarı', 'alarm_arm_away', 2], armed_night: ['Gece', 'alarm_arm_night', 4],
    armed_vacation: ['Tatil', 'alarm_arm_vacation', 32], disarmed: ['Kapat', 'alarm_disarm', 0]
  };
  const ALARM_TEXT = {
    armed_home: 'Evde modu', armed_away: 'Dışarıda modu', armed_night: 'Gece modu', armed_vacation: 'Tatil modu', armed_custom_bypass: 'Özel mod',
    disarmed: 'Alarm kapalı', arming: 'Kuruluyor…', pending: 'Bekleniyor…', triggered: 'ALARM ÇALIYOR!', disarming: 'Kapatılıyor…', unavailable: 'Bağlantı yok'
  };
  const SEC_DC = { door: I.door, garage_door: I.garage, window: I.window, opening: I.door, smoke: I.smoke, gas: I.smoke, carbon_monoxide: I.smoke, moisture: I.drop, safety: I.alert, tamper: I.alert };
  const NAV = [['genel', 'Genel', '#4F8CFF'], ['isiklar', 'Işıklar', '#FFC107'], ['iklim', 'İklim', '#FF7043'], ['guvenlik', 'Güvenlik', '#2EE59D'], ['enerji', 'Enerji', '#FF9F43'], ['medya', 'Medya', '#B388FF'], ['sistem', 'Sistem', '#26C6DA']];
  const SCENE_COLORS = [['#5AA9FF', '#08223F'], ['#8BE28F', '#0D2A10'], ['var(--amb)', '#2F2500'], ['#FF7A85', '#3A0A10'], ['#B388FF', '#1E0D3D'], ['#4DD0E1', '#04282D']];
  const roomIcon = (name) => {
    const n = name.toLocaleLowerCase('tr');
    const map = [[['salon', 'oturma', 'living'], I.sofa], [['mutfak', 'kitchen'], I.kitchen], [['yatak', 'bed'], I.bed], [['çocuk', 'cocuk', 'kid', 'bebek'], I.kid],
      [['çalışma', 'calisma', 'ofis', 'office', 'büro'], I.desk], [['banyo', 'tuvalet', 'wc', 'bath'], I.bath], [['garaj', 'garage'], I.garage],
      [['bahçe', 'bahce', 'balkon', 'teras', 'garden'], I.tree], [['koridor', 'hol', 'antre', 'giriş', 'merdiven'], I.stairs]];
    for (const [keys, icon] of map) if (keys.some((k) => n.includes(k))) return icon;
    return I.home;
  };
  // oda şeridinde ve oda sayfasında gösterilen cihaz türleri
  const ROOM_DOMAINS = ['light', 'switch', 'fan', 'cover', 'climate', 'media_player', 'vacuum', 'humidifier', 'lock', 'input_boolean', 'water_heater', 'valve', 'siren', 'camera'];
  const ROOM_C = ['#FF9F43', '#2EE59D', '#26C6DA', '#B388FF', '#4F8CFF', '#FF7043', '#F06292', '#FFC107'];
  // Salon, mutfak, banyo, yatak odası önce; gerisi alfabetik
  const roomPrio = (name) => {
    const n = String(name).toLocaleLowerCase('tr');
    const P = [['salon', 'oturma', 'living'], ['mutfak', 'kitchen'], ['banyo', 'bath', 'wc', 'tuvalet'], ['yatak', 'bed']];
    const i = P.findIndex((k) => k.some((x) => n.includes(x)));
    return i < 0 ? 99 : i;
  };
  const roomColor = (t) => t == null ? ['var(--ln)', 'var(--tx)'] : t < 20 ? ['#A9CBEA', '#0F1A26'] : t < 22.5 ? ['#DADFE6', '#15181D'] : t < 24 ? ['#F3C86B', '#2A1D03'] : ['#F4A36C', '#2E1504'];

  // ───────────────────────── stil ─────────────────────────
  const CSS = `
:host{--bg:#07090D;--card:#12161F;--card2:#0E1218;--trk:#1E2430;--tx:#E8EAED;--tx2:#C5CAD3;--sub:#8A93A3;--sub2:#A9B0BC;--faint:#4A5160;--ln:#2A3140;--ln2:#3A4252;--amb:#FFD54F;
  --w04:rgba(255,255,255,.04);--w06:rgba(255,255,255,.06);--w07:rgba(255,255,255,.07);--w08:rgba(255,255,255,.08);--w1:rgba(255,255,255,.1);
  --sh:inset 0 1px 0 rgba(255,255,255,.04),0 12px 32px rgba(0,0,0,.4);--acc:#4F8CFF}
:host(.day){--bg:#EEF1F5;--card:#FFFFFF;--card2:#F3F5F8;--trk:#E2E6EC;--tx:#141821;--tx2:#2B3240;--sub:#5B6473;--sub2:#4A5363;--faint:#A0A8B5;--ln:#D3D8E0;--ln2:#BFC6D0;--amb:#B7791F;
  --w04:rgba(15,20,30,.04);--w06:rgba(15,20,30,.07);--w07:rgba(15,20,30,.08);--w08:rgba(15,20,30,.09);--w1:rgba(15,20,30,.12);--sh:0 6px 18px rgba(20,30,50,.08)}
:host{display:block;min-height:100vh;background:var(--bg);color:var(--tx);font-family:Barlow,system-ui,-apple-system,'Segoe UI',sans-serif;-webkit-font-smoothing:antialiased;-webkit-tap-highlight-color:transparent}
*{box-sizing:border-box}
button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;text-align:inherit}
button:focus-visible{outline:2px solid #4F8CFF;outline-offset:2px}
.root{padding:16px max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));display:flex;flex-direction:column;gap:16px;max-width:2600px;margin:0 auto}
/* üst bar: sol (logo) ve sağ (düğmeler) eşit genişlikte, oda menüsü sayfanın tam ortasında */
.top{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:8px 24px;padding:4px 4px 0;border-bottom:1px solid var(--w06);min-height:52px}
.top>.brand{grid-column:1;grid-row:1;min-width:0;justify-self:start}
/* sıkışık üst bar: 1. kademe kısa yazılar, 2. kademe sadece simgeler */
.chip .ts{display:none}
.top.c1 .chip .tl,.top.c1 .chip .spark,.top.c1 .chip .unit{display:none}
.top.c1 .chip .ts{display:inline}
.top.c1 .rbar .in{gap:26px}
.top.c2{column-gap:16px}
.top.c2 .chip.tx{width:36px;padding:0;justify-content:center}
.top.c2 .chip .ct{display:none}
.top.c2 .chips{gap:8px}
.top.c2 .rbar .in{gap:16px}
.top.c2 .rtab{min-width:58px}
.top>.rbar{grid-column:2;grid-row:1}
.top>.chips{grid-column:3;grid-row:1;justify-self:end}
.rbar{min-width:0;display:flex;overflow-x:auto;scrollbar-width:none;padding:0 4px}
.rbar::-webkit-scrollbar{display:none}
/* oda şeridi üst bara sığmıyorsa kendi satırına iner (panel ölçer) */
.top.stack{grid-template-columns:minmax(0,1fr) auto}
.top.stack>.chips{grid-column:2}
.top.stack>.rbar{grid-column:1/-1;grid-row:2;padding:0}
.rbar .in{display:flex;gap:clamp(18px,3.2vw,48px);margin:0 auto;flex:none}
.rtab{flex:none;min-width:68px;padding:6px 4px 0;display:flex;flex-direction:column;align-items:center;gap:6px;color:var(--sub)}
.rtab .ri{position:relative;display:flex;opacity:.7;transition:opacity .2s}
.rtab:hover .ri,.rtab.on .ri{opacity:1}
.rtab .rl{font-size:14px;font-weight:600;white-space:nowrap}
.rtab:hover .rl{color:var(--tx)}
.rtab.on .rl{color:var(--tx)}
.rtab .rs{font-size:11px;font-weight:600;color:#6B7383;margin-top:-4px;min-height:13px;white-space:nowrap}
.rtab .ru{align-self:stretch;height:3px;border-radius:2px;margin-top:4px}
.rtab .dot{position:absolute;top:-2px;right:-8px;width:8px;height:8px;border-radius:4px;background:#FFC107;box-shadow:0 0 6px #FFC107}
.rhead{display:flex;flex-wrap:wrap;align-items:center;gap:10px 18px;margin:0 4px 16px}
.rhead .rn{font-family:'Barlow Semi Condensed',sans-serif;font-size:30px;font-weight:700;letter-spacing:.06em}
.rhead .rc{display:flex;flex-wrap:wrap;gap:8px;flex:1 1 280px}
.rhead .rc span{height:30px;padding:0 12px;border-radius:15px;display:flex;align-items:center;font-size:13px;font-weight:600}
.rbtn{height:44px;padding:0 18px;border-radius:22px;border:1.5px solid #FFC107;color:var(--amb);box-shadow:0 0 12px rgba(255,193,7,.25);display:flex;align-items:center;gap:8px;font-size:14px;font-weight:600}
.brand{display:flex;align-items:center;gap:12px}
.sq{width:38px;height:38px;border-radius:12px;background:var(--card);border:1px solid var(--w08);display:flex;align-items:center;justify-content:center;flex:none}
.brand b{font-family:'Barlow Semi Condensed',sans-serif;font-size:20px;font-weight:700;letter-spacing:.14em;display:block}
.sys{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--sub)}
.led{width:8px;height:8px;border-radius:50%;flex:none;display:inline-block}
.nav{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:14px}
.nav button{height:40px;padding:0 20px;border-radius:20px;font-size:14px;font-weight:600;letter-spacing:.04em;border:1.5px solid var(--c);box-shadow:0 0 12px var(--g);transition:background .2s}
.nav button.on{background:var(--b);box-shadow:0 0 16px var(--c)}
.chips{display:flex;gap:10px;align-items:center;flex-wrap:nowrap}
.chip{height:36px;padding:0 12px;border-radius:12px;background:var(--card);border:1px solid var(--w07);display:flex;align-items:center;gap:8px;font-size:13px;color:var(--tx2);position:relative;white-space:nowrap}
.badge{position:absolute;top:-6px;right:-6px;min-width:18px;height:18px;padding:0 4px;border-radius:9px;background:#FF5252;color:#fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0 0 8px #FF5252}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px;align-items:start}
.col{display:flex;flex-direction:column;gap:16px;min-width:0}
.card{background:var(--card);border:1px solid var(--w07);border-radius:22px;padding:16px 18px;box-shadow:inset 0 1px 0 var(--w04),0 12px 32px rgba(0,0,0,.4);display:flex;flex-direction:column;gap:12px;min-width:0}
.lbl{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:11px;font-weight:600;letter-spacing:.14em;color:var(--sub);text-transform:uppercase}
.lbl>:last-child{letter-spacing:.04em}
.lbl button{text-transform:inherit}
.num{font-family:'Barlow Semi Condensed',sans-serif;font-weight:600;font-variant-numeric:tabular-nums;line-height:1}
.sub{font-size:13px;color:var(--sub)}
.empty{font-size:14px;color:var(--sub);padding:6px 0}
.pill{height:22px;padding:0 9px;border-radius:11px;display:inline-flex;align-items:center;font-size:11px;font-weight:600;letter-spacing:.02em}
.ix{border-radius:14px;display:flex;align-items:center;justify-content:center;flex:none}
.clock{display:flex;align-items:center;gap:16px}
.clock .t{font-size:78px;letter-spacing:-.01em}
.fc{display:grid;grid-template-columns:44px 22px 30px minmax(0,1fr) 30px;align-items:center;gap:8px;font-size:13px}
.bar{position:relative;height:8px;border-radius:4px;background:var(--trk);overflow:hidden}
.bar>span{position:absolute;top:0;bottom:0;border-radius:4px}
.person{display:flex;align-items:center;gap:14px}
.ava{width:52px;height:52px;border-radius:50%;flex:none;border:3px solid;display:flex;align-items:center;justify-content:center;overflow:hidden}
.ava img,.ava span{width:40px;height:40px;border-radius:50%;object-fit:cover;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:15px;color:#0E1116}
.dial{position:relative;width:250px;height:212px;align-self:center}
.dial .mid{position:absolute;left:0;right:0;top:58px;display:flex;flex-direction:column;align-items:center;gap:2px;pointer-events:none}
.dial .rb{position:absolute;bottom:2px;width:48px;height:48px;border-radius:50%;background:var(--trk);border:1px solid var(--w08);display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:500}
.modes{display:grid;gap:8px}
.mb{height:52px;border-radius:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font-size:11px;font-weight:600;border:1px solid var(--w06);background:var(--card2);color:var(--sub2)}
.rooms{display:grid;grid-template-columns:repeat(auto-fill,minmax(124px,1fr));gap:10px}
.room{border-radius:18px;padding:12px 12px 10px;min-height:88px;display:flex;flex-direction:column;justify-content:space-between;box-shadow:inset 0 -3px 0 rgba(0,0,0,.12)}
.room .row{display:flex;justify-content:space-between;align-items:flex-start;gap:6px}
.room .nm{font-size:14px;font-weight:700;line-height:1.15}
.room .bulb{width:26px;height:26px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center}
.stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-self:stretch}
.stat{background:var(--card2);border:1px solid var(--w06);border-radius:14px;padding:10px 12px;display:flex;flex-direction:column;gap:2px}
.list{display:flex;flex-direction:column;border-top:1px solid var(--w06)}
.li{display:flex;align-items:center;gap:12px;padding:9px 0;border-bottom:1px solid var(--w04);width:100%;font-size:14px}
.li .n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.li .v{font-size:13px;font-weight:600;color:var(--sub2);white-space:nowrap}
.cam{position:relative;aspect-ratio:16/10;border-radius:14px;overflow:hidden;background:#0A0E0C;display:block;width:100%}
.cam img{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover}
.cam .ts{position:absolute;top:10px;left:12px;font-family:'JetBrains Mono',ui-monospace,monospace;font-size:11px;color:#E6EEE8;text-shadow:0 1px 2px #000}
.cam .live{position:absolute;top:8px;right:10px;display:flex;align-items:center;gap:6px;font-size:11px;font-weight:700;letter-spacing:.1em;background:rgba(0,0,0,.5);padding:3px 8px;border-radius:8px}
.cam .cap{position:absolute;left:0;right:0;bottom:0;padding:22px 12px 10px;background:linear-gradient(0deg,rgba(0,0,0,.75),rgba(0,0,0,0));display:flex;justify-content:space-between;font-size:13px;font-weight:600}
.thumbs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.thumb{position:relative;aspect-ratio:16/10;border-radius:10px;overflow:hidden;background:#0E1512;border:1px solid var(--w06);display:block;width:100%}
.thumb img{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover}
/* eski tarayıcılar (iOS 14 ve öncesi): en-boy oranı desteği yoksa */
@supports not (aspect-ratio:1/1){.cam,.thumb{height:0;padding-top:62.5%}}
.thumb span{position:absolute;left:6px;bottom:5px;font-size:11px;font-weight:600;text-shadow:0 1px 2px #000}
.alarmring{width:72px;height:72px;border-radius:50%;flex:none;border:3px solid;display:flex;align-items:center;justify-content:center}
.btnrow{display:grid;gap:8px}
.ab{height:40px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:600;border:1px solid var(--w06);background:var(--card2);color:var(--sub2)}
.strip{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:16px;align-items:stretch}
.media{display:flex;flex-wrap:wrap;gap:14px;align-items:center}
.mctl{display:grid;grid-template-columns:repeat(3,auto);gap:8px;align-items:center}
.playbig{grid-row:span 2;width:64px;height:100px;border-radius:18px;background:#7EE08A;box-shadow:0 0 18px rgba(126,224,138,.45);display:flex;align-items:center;justify-content:center}
.mbtn{width:46px;height:46px;border-radius:14px;border:1.5px solid var(--ln2);display:flex;align-items:center;justify-content:center}
.art{flex:1 1 180px;min-width:0;border-radius:16px;padding:12px 14px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;min-height:100px;background-size:cover;background-position:center;position:relative;overflow:hidden}
.scenes{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:8px}
.scene{height:48px;border-radius:24px;display:flex;align-items:center;justify-content:center;gap:6px;font-size:12px;font-weight:700;padding:0 10px;overflow:hidden;white-space:nowrap}
.dims{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px}
.dim{background:var(--card2);border:1px solid var(--w06);border-radius:14px;padding:10px;display:flex;flex-direction:column;gap:10px;min-width:0}
.dim .h{display:flex;justify-content:space-between;gap:6px;font-size:13px;font-weight:600;width:100%}
.dim .h{flex:1;min-width:0}
.dim .h span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.slider{position:relative;height:14px;border-radius:7px;background:var(--trk);touch-action:none;cursor:pointer;margin:3px 0}
.slider .fill{position:absolute;left:0;top:0;bottom:0;width:var(--p);border-radius:7px;background:#FFC107;box-shadow:0 0 8px rgba(255,193,7,.5)}
.slider .knob{position:absolute;top:-3px;left:calc(var(--p) - 10px);width:20px;height:20px;border-radius:50%;background:#F5F7FA;box-shadow:0 1px 4px rgba(0,0,0,.4)}
.slider.off .fill{background:var(--ln2);box-shadow:none}
.covers{display:grid;grid-template-columns:repeat(auto-fill,minmax(136px,1fr));gap:10px}
.cvn{height:26px;border-radius:13px;border:1.5px solid var(--ln2);display:flex;align-items:center;justify-content:space-between;padding:0 10px;font-size:12px;font-weight:600;gap:6px}
.cvn span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cvb{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:6px}
.cvb button{height:32px;border-radius:16px;display:flex;align-items:center;justify-content:center;background:var(--trk)}
.devrow{display:flex;flex-direction:column;gap:5px}
.devrow .h{display:flex;justify-content:space-between;font-size:13px}
.overlay{position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;z-index:10;padding:16px}
.pinbox{background:var(--card);border:1px solid var(--w1);border-radius:24px;padding:20px;width:300px;display:flex;flex-direction:column;gap:14px}
.pinkeys{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.pinkeys button{height:56px;border-radius:16px;background:var(--trk);font-size:22px;font-weight:600;display:flex;align-items:center;justify-content:center}
.confirm{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.confirm button{height:48px;border-radius:14px;font-size:15px;font-weight:600;display:flex;align-items:center;justify-content:center;background:var(--trk)}
.dots{display:flex;justify-content:center;gap:10px;min-height:16px}
.dots i{width:12px;height:12px;border-radius:50%;background:var(--tx)}
.foot{text-align:center;font-size:11px;color:var(--faint);padding:4px 0 8px}
#main{touch-action:pan-y}
/* görüntü üstündeki yazılar her temada beyaz */
.cam,.thumb,.art{color:#fff}
/* gündüz: açık renkli etiketler koyulaşsın */
:host(.day) .warn,:host(.day) .rhead .rc span,:host(.day) .pill,:host(.day) .lbl>span[style*="color"]{filter:brightness(.62) saturate(1.5)}
:host(.day) .room{box-shadow:inset 0 -3px 0 rgba(0,0,0,.06),0 2px 8px rgba(20,30,50,.08)}
#main.swl{animation:swl .28s ease-out}
#main.swr{animation:swr .28s ease-out}
@keyframes swl{from{opacity:.3;transform:translateX(40px)}to{opacity:1;transform:none}}
@keyframes swr{from{opacity:.3;transform:translateX(-40px)}to{opacity:1;transform:none}}
/* oda başlığı: sayfa noktaları, oda sahneleri */
.pdots{display:flex;gap:5px;align-items:center}
.pdots i{width:6px;height:6px;border-radius:3px;background:var(--ln2)}
.pdots i.on{width:16px}
.rscn{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.rscn>span{font-size:12px;font-weight:600;letter-spacing:.12em;color:var(--sub)}
.rscn button{height:40px;padding:0 16px;border-radius:20px;display:flex;align-items:center;gap:7px;font-size:14px;font-weight:600;border:1.5px solid var(--w07);color:var(--sub)}
/* senaryolar */
.rtns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.rtn{border-radius:18px;padding:12px 14px;display:flex;flex-direction:column;gap:8px;background:var(--card2);border:1.5px solid var(--w07);min-height:104px;justify-content:space-between}
.rtn .ix{width:36px;height:36px;border-radius:12px}
.rtn b{font-size:15px;font-weight:700;display:block}
.rtn small{font-size:11px;line-height:1.3;color:var(--sub);display:block;margin-top:2px}
/* küçük grafikler */
.chart{display:block;width:100%}
.axis{display:flex;justify-content:space-between;font-size:11px;color:var(--faint);margin-top:-4px}
.sbtn{width:44px;height:44px;border-radius:22px;background:var(--card2);border:1px solid var(--w07);display:flex;align-items:center;justify-content:center;font-size:24px;flex:none}
.mchips{display:flex;flex-wrap:wrap;gap:6px}
.mchips button{height:32px;padding:0 12px;border-radius:16px;font-size:12px;font-weight:600;display:flex;align-items:center;gap:6px;background:var(--card2);border:1px solid var(--w07);color:var(--sub2)}
/* ev aletleri */
.app{display:flex;flex-direction:column;gap:8px;width:100%}
.app .r{display:flex;align-items:center;gap:12px}
.app .ix{width:38px;height:38px;border-radius:12px}
.app .t{flex:1;display:flex;flex-direction:column;gap:1px;min-width:0}
.app .t span:first-child{font-size:15px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.app .left{font-family:'Barlow Semi Condensed',sans-serif;font-size:20px;font-weight:600;white-space:nowrap}
.thin{height:6px;border-radius:3px;background:var(--w08);position:relative;overflow:hidden}
.thin>span{position:absolute;left:0;top:0;bottom:0;border-radius:3px}
.wbtn{flex:1;height:44px;border-radius:14px;background:var(--card2);border:1px solid var(--w07);display:flex;align-items:center;justify-content:center;gap:8px;font-size:14px;font-weight:600}
/* saatlik hava */
.hours{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(44px,1fr);gap:4px;overflow-x:auto;scrollbar-width:none}
.hours::-webkit-scrollbar{display:none}
.hour{display:flex;flex-direction:column;align-items:center;gap:5px;font-size:12px;color:var(--sub);padding:6px 0;border-radius:12px}
.hour b{font-size:15px;color:var(--tx);font-weight:600}
.hour .pp{height:30px;width:6px;border-radius:3px;background:var(--w08);position:relative;overflow:hidden}
.hour .pp span{position:absolute;left:0;right:0;bottom:0;background:#4F8CFF;border-radius:3px}
.warn{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;font-size:13px;font-weight:600}
/* takvim / liste */
.ev{display:flex;gap:12px;align-items:center;padding:8px 0;border-bottom:1px solid var(--w04)}
.ev .tm{width:52px;flex:none;font-family:'Barlow Semi Condensed',sans-serif;font-size:16px;font-weight:600}
.ev .bar2{width:4px;align-self:stretch;border-radius:2px;flex:none}
.ev .n{flex:1;min-width:0;font-size:14px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.evday{font-size:11px;font-weight:700;letter-spacing:.12em;color:var(--sub);margin-top:6px}
.todoadd{display:flex;gap:8px}
.todoadd input{flex:1;min-width:0;height:42px;border-radius:12px;border:1px solid var(--w08);background:var(--card2);color:var(--tx);font:inherit;font-size:14px;padding:0 12px;outline:none}
.todoadd input:focus{border-color:#4F8CFF}
.todoadd button{height:42px;padding:0 14px;border-radius:12px;background:rgba(79,140,255,.16);color:#4F8CFF;font-weight:700;display:flex;align-items:center;gap:6px}
.ck{width:22px;height:22px;border-radius:11px;border:2px solid var(--ln2);flex:none;display:flex;align-items:center;justify-content:center}
/* haftalık enerji */
.week{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px;align-items:end;height:120px}
.wk{display:flex;flex-direction:column;align-items:center;gap:6px;height:100%;justify-content:flex-end;font-size:11px;color:var(--sub)}
.wk .bb{position:relative;width:100%;max-width:30px;flex:1;display:flex;align-items:flex-end;justify-content:center}
.wk .bb i{position:absolute;bottom:0;width:100%;border-radius:6px 6px 3px 3px;border:1.5px dashed var(--ln2)}
.wk .bb span{position:relative;width:70%;border-radius:6px 6px 3px 3px}
/* ana bardaki internet çizgisi */
.spark{display:inline-block;vertical-align:middle}
/* tam ekran katmanlar */
.layer{position:fixed;top:0;left:0;right:0;bottom:0;display:flex;align-items:center;justify-content:center;padding:16px}
#ss .layer{z-index:15}
#fx .layer{z-index:20}
#ov .overlay{z-index:30}
#al .layer{z-index:40}
/* ekran koruyucu */
.saver{background:#000;color:#EDEFF2;flex-direction:column;gap:18px;cursor:pointer;transition:opacity .6s}
.saver .in{display:flex;flex-direction:column;align-items:center;gap:14px;transition:transform 2s}
.saver .big{font-family:'Barlow Semi Condensed',sans-serif;font-size:min(28vw,220px);font-weight:600;line-height:.9;font-variant-numeric:tabular-nums;letter-spacing:-.01em}
.saver .dt{font-size:22px;color:#A8AFBB}
.saver .row{display:flex;flex-wrap:wrap;justify-content:center;gap:12px 28px;font-size:20px;color:#C4C9D2;margin-top:10px}
.saver .row span{display:flex;align-items:center;gap:8px}
.saver .hint{position:absolute;bottom:20px;font-size:12px;letter-spacing:.14em;color:#4B5261}
.saver.dim .in{opacity:.32}
.saver .in{max-width:100%}
.svc{display:flex;flex-wrap:wrap;justify-content:center;gap:16px;margin-top:22px;max-width:1100px}
.svcard{width:clamp(250px,29vw,330px);background:linear-gradient(180deg,rgba(255,255,255,.06),rgba(255,255,255,.025));border:1px solid rgba(255,255,255,.08);border-radius:24px;padding:16px 18px;display:flex;flex-direction:column;gap:12px;text-align:left;box-shadow:inset 0 1px 0 rgba(255,255,255,.05)}
.svh{display:flex;align-items:center;gap:7px;font-size:11px;font-weight:700;letter-spacing:.16em;color:#8A93A3}
.svtop{display:flex;align-items:center;gap:14px}
.svtop>span:last-child{display:flex;flex-direction:column;gap:3px;min-width:0}
.svic{width:56px;height:56px;border-radius:18px;display:flex;align-items:center;justify-content:center;flex:none}
.svnum{font-family:'Barlow Semi Condensed',sans-serif;font-size:40px;font-weight:600;line-height:.95;color:#EDEFF2}
.svsub{font-size:14px;color:#A8AFBB;display:flex;align-items:center;gap:4px;flex-wrap:wrap}
.svnote{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;font-size:13px;font-weight:600;line-height:1.3}
.svrows{display:flex;flex-direction:column;gap:9px}
.svrow{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr) 46px;align-items:center;gap:10px;font-size:13px}
.svrn{display:flex;align-items:center;gap:6px;color:#C4C9D2;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.svbar{height:8px;border-radius:4px;background:rgba(255,255,255,.07);overflow:hidden}
.svbar span{display:block;height:100%;border-radius:4px}
.svrow b{text-align:right;font-family:'Barlow Semi Condensed',sans-serif;font-size:16px;font-weight:600}
.svevs{display:flex;flex-direction:column;gap:10px}
.svev{display:flex;align-items:center;gap:10px;font-size:14px}
.svdot{width:9px;height:9px;border-radius:5px;flex:none}
.svt{font-family:'Barlow Semi Condensed',sans-serif;font-size:15px;font-weight:600;color:#A8AFBB;flex:none;min-width:48px}
.svn{flex:1;min-width:0;color:#EDEFF2;font-weight:600;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.svsoon{font-size:11px;font-weight:700;color:#FFC107;background:rgba(255,193,7,.14);padding:3px 8px;border-radius:10px;flex:none}
@media (max-height:700px){.saver .big{font-size:min(22vw,150px)}.svc{margin-top:12px}}
/* kapı zili */
.bell{background:rgba(0,0,0,.72);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
.bellbox{width:min(760px,100%);background:var(--card);border:1px solid var(--w1);border-radius:28px;padding:18px;display:flex;flex-direction:column;gap:14px;box-shadow:0 30px 80px rgba(0,0,0,.6)}
.bellbox .cam{aspect-ratio:16/9}
.bellbtns{display:grid;grid-template-columns:2fr 1fr 1fr 1fr;gap:10px}
.bellbtns button{height:58px;border-radius:18px;background:var(--card2);border:1px solid var(--w08);display:flex;align-items:center;justify-content:center;gap:8px;font-size:15px;font-weight:700}
.tbar{height:4px;border-radius:2px;background:var(--w08);overflow:hidden}
.tbar span{display:block;height:100%;background:#4F8CFF;animation:tbar linear forwards}
@keyframes tbar{from{width:100%}to{width:0}}
/* acil durum */
.emer{background:radial-gradient(circle at 50% 40%,#7A0F14 0%,#2A0406 70%);color:#fff;flex-direction:column;text-align:center;gap:16px;animation:emp 1.2s ease-in-out infinite alternate}
@keyframes emp{from{box-shadow:inset 0 0 0 0 rgba(255,59,48,.0)}to{box-shadow:inset 0 0 120px 20px rgba(255,59,48,.55)}}
.emer .ring{width:120px;height:120px;border-radius:60px;border:4px solid #FF5252;display:flex;align-items:center;justify-content:center;box-shadow:0 0 40px rgba(255,82,82,.8)}
.emer h1{margin:0;font-family:'Barlow Semi Condensed',sans-serif;font-size:min(12vw,84px);letter-spacing:.06em;line-height:1}
.emer p{margin:0;font-size:20px;color:#FFD9D9;max-width:640px}
.emer .btns{display:flex;flex-wrap:wrap;gap:12px;justify-content:center;margin-top:10px}
.emer .btns button{height:60px;padding:0 28px;border-radius:30px;font-size:17px;font-weight:700;display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.12);border:1.5px solid rgba(255,255,255,.35);color:#fff}
.emer .btns button.main{background:#fff;color:#A50E16;border-color:#fff}
/* sayfa (ayarlar) ve renk seçici */
.sheetbg{background:rgba(0,0,0,.6)}
.sheet{width:min(980px,100%);height:min(720px,100%);background:var(--bg);border:1px solid var(--w1);border-radius:28px;display:flex;overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,.6)}
.side{width:220px;flex:none;background:var(--card);border-right:1px solid var(--w06);padding:18px 12px;display:flex;flex-direction:column;gap:6px}
.side b{font-family:'Barlow Semi Condensed',sans-serif;font-size:22px;letter-spacing:.1em;padding:4px 10px 12px}
.side button{height:46px;border-radius:14px;padding:0 12px;display:flex;align-items:center;gap:10px;font-size:15px;font-weight:600;color:var(--sub2)}
.side button.on{background:rgba(79,140,255,.14);color:var(--tx)}
.pane{flex:1;min-width:0;overflow-y:auto;padding:22px 24px;display:flex;flex-direction:column;gap:16px}
.pane h2{margin:0;font-size:22px;font-weight:700;display:flex;justify-content:space-between;align-items:center}
.opt{display:flex;align-items:center;gap:14px;padding:14px 16px;border-radius:18px;background:var(--card);border:1px solid var(--w07);width:100%}
.opt .t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.opt .t span:first-child{font-size:15px;font-weight:600}
.tg{width:52px;height:30px;border-radius:15px;background:var(--ln2);position:relative;flex:none;transition:background .2s}
.tg::after{content:'';position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:12px;background:#fff;transition:left .2s;box-shadow:0 1px 3px rgba(0,0,0,.3)}
.tg.on{background:var(--acc)}
.tg.on::after{left:25px}
.themes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.themes button{border-radius:18px;border:2px solid var(--w07);padding:10px;display:flex;flex-direction:column;gap:10px;background:var(--card);font-weight:600}
.themes button.on{border-color:var(--acc);box-shadow:0 0 14px rgba(79,140,255,.3)}
.tprev{height:84px;border-radius:12px;display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:8px;overflow:hidden}
.tprev i{border-radius:8px}
.chipsel{display:flex;flex-wrap:wrap;gap:8px}
.chipsel button{height:40px;padding:0 16px;border-radius:20px;border:1.5px solid var(--w08);font-size:14px;font-weight:600;color:var(--sub2)}
.chipsel button.on{border-color:var(--acc);color:var(--tx);background:rgba(79,140,255,.12)}
.sw{width:40px;height:40px;border-radius:20px;border:3px solid transparent;flex:none}
.sw.on{border-color:var(--tx)}
.picker{width:min(420px,100%);background:var(--card);border:1px solid var(--w1);border-radius:28px;padding:20px;display:flex;flex-direction:column;gap:16px;box-shadow:0 30px 80px rgba(0,0,0,.6)}
.wheel{position:relative;width:240px;height:240px;border-radius:50%;align-self:center;touch-action:none;cursor:crosshair;
  background:radial-gradient(closest-side,#fff,rgba(255,255,255,0)),conic-gradient(red,yellow,lime,cyan,blue,magenta,red)}
.wheel .kn{position:absolute;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:15px;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.5);pointer-events:none}
.slider.ct{background:linear-gradient(90deg,#FFB46B,#FFF1DC,#CFE3FF)}
.slider.ct .fill{display:none}
.presets{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:8px}
.presets button{aspect-ratio:1;border-radius:50%;border:2px solid rgba(255,255,255,.15)}
.cdot{width:22px;height:22px;border-radius:11px;flex:none;border:2px solid rgba(255,255,255,.2)}
.toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:50;background:var(--trk);color:var(--tx);border:1px solid var(--w1);padding:12px 18px;border-radius:14px;font-size:14px;font-weight:600;box-shadow:0 10px 30px rgba(0,0,0,.5);pointer-events:none}
@media (max-width:760px){
  .sheet{flex-direction:column;height:100%}
  .side{width:auto;flex-direction:row;overflow-x:auto;padding:10px;border-right:0;border-bottom:1px solid var(--w06)}
  .side b{display:none}
  .side button{flex:none}
  .bellbtns{grid-template-columns:1fr 1fr}
  .themes{grid-template-columns:1fr}
}
/* telefon */
@media (max-width:640px){
  .root{padding:10px max(10px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left));gap:12px}
  .grid,.col{gap:12px}
  .card{padding:14px 14px;border-radius:20px}
  .top{gap:10px 12px;padding:0}
  .rbar .in{gap:22px}
  .rhead .rn{font-size:24px}
  .nav{justify-content:flex-start;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding:2px 2px 6px;margin:10px -2px 0}
  .nav::-webkit-scrollbar{display:none}
  .nav button{flex:none;height:38px;padding:0 16px}
  .hide-s{display:none}
  .clock .t{font-size:62px}
  .clock svg{width:48px;height:48px}
  .playbig{width:60px;height:96px}
}
/* çok dar telefon (iPhone SE vb.) */
@media (max-width:380px){
  .clock .t{font-size:52px}
  .dial{transform:scale(.9);transform-origin:top center;margin-bottom:-20px}
  .fc{grid-template-columns:38px 20px 26px minmax(0,1fr) 26px;gap:6px}
  .brand .sys{display:none}
}
/* geniş ekran / TV: her şey biraz büyür */
@media (min-width:2200px){
  :host{font-size:17px}
  .clock .t{font-size:92px}
  .card{padding:20px 22px}
}
/* dokunmatik ekranlarda parmak dostu boyutlar */
@media (pointer:coarse){
  .cvb button{height:42px;border-radius:21px}
  .ab{height:46px}
  .mb{height:56px}
  .slider{height:20px;border-radius:10px;margin:6px 0}
  .slider .fill{border-radius:10px}
  .slider .knob{top:-4px;width:28px;height:28px;left:calc(var(--p) - 14px)}
  .li{padding:12px 0}
  .scene{height:52px}
}
/* yatay telefon / alçak ekran */
@media (max-height:500px) and (orientation:landscape){
  .clock .t{font-size:56px}
}
`;

  // ───────────────────────── panel ─────────────────────────
  class GecePaneli extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: 'open' });
      this._config = {};
      this._page = null;   // seçili oda ('oda:<alan>'); null: açılışta son seçilen oda (yoksa salon / ilk oda)
      this._sec = 'genel'; // seçili sekme (Genel, Işıklar, İklim…): seçili odaya göre çalışır
      this._lastRoom = (() => { try { return localStorage.getItem('gece-paneli-oda'); } catch (e) { return null; } })();
      this._cache = {};
      this._layout = '';
      this._pending = {};
      this._forecast = null;
      this._estats = null;
      this._eprefs = null;
      this._cam = null;
      this._pin = null;
      this._drag = null;
      this._timer = null;
      this._clock = null;
      this._n = 0;          // sütun sayısı (genişliğe göre)
      this._assign = {};    // sayfa+sütun+kart listesine göre yerleşim
      this._hgt = {};       // ölçülen kart yükseklikleri
      this._data = {};      // geçmiş, takvim, liste vb. sunucudan çekilen veriler
      this._lastAct = Date.now();
      this._saver = false;  // ekran koruyucu açık mı
      this._bell = null;    // kapı zili penceresi
      this._bellPrev = {};
      this._bellMute = 0;
      this._emAck = '';     // acil durum "gördüm" imzası
      this._color = null;   // renk seçici açık ışık
      this._settings = false;
      this._setSec = 'gorunum';
      this._ran = {};       // senaryo → çalıştırıldığı zaman
      this._todoText = '';
      this._fxCache = {};
      this._stored = (() => { try { return JSON.parse(localStorage.getItem('gece-paneli-ayar') || '{}') || {}; } catch (e) { return {}; } })();
    }

    // Ayarlar: varsayılan ← YAML ← bu cihazda kaydedilen
    _set() {
      const c = this._config || {}, y = {};
      if (['gece', 'gunduz', 'oto'].includes(c.theme)) y.tema = c.theme;
      if (c.accent) y.vurgu = c.accent;
      if (isNum(c.screensaver)) y.koruyucu = Number(c.screensaver);
      if (c.night_dim != null) y.karartma = !!c.night_dim;
      if (c.doorbell_popup != null) y.zil = !!c.doorbell_popup;
      if (c.emergency_screen != null) y.acil = !!c.emergency_screen;
      if (c.emergency_sound != null) y.acilses = !!c.emergency_sound;
      if (c.emergency_siren != null) y.acilsiren = !!c.emergency_siren;
      if (c.swipe != null) y.kaydir = !!c.swipe;
      return Object.assign({}, SET_DEF, y, this._stored);
    }
    _save(k, v) {
      this._stored = Object.assign({}, this._stored, { [k]: v });
      try { localStorage.setItem('gece-paneli-ayar', JSON.stringify(this._stored)); } catch (e) { /* */ }
      if (k === 'gizli') this._disc = null;
      this._applyTheme();
      this._render();
    }
    _isNight() {
      const s = this._hass && this._hass.states['sun.sun'];
      if (s && ['above_horizon', 'below_horizon'].includes(s.state)) return s.state === 'below_horizon';
      const h = new Date().getHours();
      return h < 7 || h >= 20;
    }
    _applyTheme() {
      const s = this._set();
      const day = s.tema === 'gunduz' || (s.tema === 'oto' && !this._isNight());
      if (this.classList.contains('day') !== day) this.classList.toggle('day', day);
      const acc = /^#[0-9a-f]{6}$/i.test(s.vurgu) ? s.vurgu : '';
      this._acc = acc;
      this.style.setProperty('--acc', acc || '#4F8CFF');
    }
    // Sunucudan veri: önbellekte yoksa ya da eskiyse arka planda çeker, hazır olunca yeniden çizer
    _get(key, ttl, fn) {
      let c = this._data[key];
      if (!c) c = this._data[key] = { t: 0, v: undefined, busy: false };
      if (!c.busy && Date.now() - c.t > ttl) {
        c.busy = true; c.t = Date.now();
        Promise.resolve().then(fn).then((v) => { c.v = v; }, () => { if (c.v === undefined) c.v = null; })
          .then(() => { c.busy = false; this._schedule(); });
      }
      return c.v;
    }
    _toast(t) {
      this._toastMsg = t;
      const el = this.shadowRoot && this.shadowRoot.getElementById('toast');
      if (el) { el.innerHTML = `<div class="toast">${esc(t)}</div>`; clearTimeout(this._toastT); this._toastT = setTimeout(() => { el.innerHTML = ''; }, 2600); }
    }

    // Saniyede bir: ekran koruyucu, kapı zili süresi, otomatik tema
    _tick() {
      if (!this._hass || !this._main) return;
      const s = this._set();
      if (this._bell && Date.now() - this._bell.t > 60000) this._bell = null;
      const busy = this._pin || this._confirm || this._settings || this._color || this._bell || this._drag;
      if (!this._saver && s.koruyucu > 0 && !busy && Date.now() - this._lastAct > s.koruyucu * 60000) this._saver = true;
      this._applyTheme();
      this._schedule();
    }

    // Kapı zili: olay (event.*) ya da ikili sensör yeni tetiklendiğinde pencere açılır
    _watch() {
      const d = this._discover(), S = d.S;
      for (const id of d.bells) {
        const st = S[id] ? S[id].state : undefined, prev = this._bellPrev[id];
        this._bellPrev[id] = st;
        if (prev === undefined || st === prev || st == null || NA.includes(st)) continue;
        const rang = id.startsWith('event.') || st === 'on';
        if (rang) this._ring(id);
      }
    }
    _ring(id) {
      if (!this._set().zil || Date.now() < this._bellMute) return;
      this._bell = { id, t: Date.now() };
      this._saver = false; this._lastAct = Date.now();
      this._schedule();
    }

    // Panelin kullanılabilir genişliği → sütun sayısı
    _width() { const r = this.getBoundingClientRect(); return r.width || window.innerWidth || 1280; }
    _colsFor(w) { return w < 700 ? 1 : w < 1000 ? 2 : w < 1360 ? 3 : w < 2100 ? 4 : 5; }

    set hass(h) {
      const first = !this._hass;
      this._hass = h;
      if (h !== this._discFor) this._disc = null;
      if (first) this._init();
      else if (this.isConnected) this._subscribe();
      if (this._main) this._watch();
      this._schedule();
    }
    get hass() { return this._hass; }
    set narrow(v) { this._narrow = v; this._schedule(); }
    set panel(p) { this._config = (p && p.config) || {}; this._disc = null; this._schedule(); }
    setConfig(c) { this._config = c || {}; this._disc = null; this._schedule(); }

    connectedCallback() {
      if (!this._clock) this._clock = setInterval(() => this._tick(), 1000);
      if (this._main && !this._eTimer) { this._loadEnergy(); this._eTimer = setInterval(() => this._loadEnergy(), 5 * 60 * 1000); }
      if (this._hass && !this._sub) this._subscribe();
    }
    disconnectedCallback() {
      this._snd(null);
      clearInterval(this._clock); this._clock = null;
      clearInterval(this._eTimer); this._eTimer = null;
      if (this._sub) { this._sub.then((u) => u && u()).catch(() => {}); this._sub = null; }
      if (this._subH) { this._subH.then((u) => u && u()).catch(() => {}); this._subH = null; }
    }

    _init() {
      if (!document.getElementById('gece-paneli-fonts')) {
        const l = document.createElement('link');
        l.id = 'gece-paneli-fonts'; l.rel = 'stylesheet';
        l.href = 'https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=Barlow+Semi+Condensed:wght@500;600;700&family=JetBrains+Mono:wght@500&display=swap';
        document.head.appendChild(l);
      }
      this.shadowRoot.innerHTML = `<style>${CSS}</style><div class="root" lang="tr"><div data-r="top"></div><div id="main"></div><div class="foot">Gece Paneli ${VERSION}</div></div><div id="ss" lang="tr"></div><div id="fx" lang="tr"></div><div id="ov" lang="tr"></div><div id="al" lang="tr"></div><div id="toast"></div>`;
      this._main = this.shadowRoot.getElementById('main');
      this._ov = this.shadowRoot.getElementById('ov');
      const sr = this.shadowRoot;
      sr.addEventListener('click', (e) => this._onClick(e));
      sr.addEventListener('pointerdown', (e) => { this._lastAct = Date.now(); this._audio(); this._onDown(e); });
      sr.addEventListener('pointermove', (e) => this._onMove(e));
      sr.addEventListener('pointerup', (e) => this._onUp(e));
      sr.addEventListener('pointercancel', () => { this._drag = null; this._lpClear(); });
      sr.addEventListener('keydown', (e) => {
        this._lastAct = Date.now();
        if (e.key === 'Enter' && e.target.dataset && e.target.dataset.keep === 'todo') { e.preventDefault(); this._todoAdd(); }
        if (e.key === 'Escape') { this._color = null; this._settings = false; this._render(); }
      });
      sr.addEventListener('input', (e) => { if (e.target.dataset && e.target.dataset.keep === 'todo') this._todoText = e.target.value; });
      sr.addEventListener('contextmenu', (e) => { if (e.target.closest && e.target.closest('[data-lp]')) e.preventDefault(); });
      // kaydırarak oda değiştirme (dokunmatik)
      this._main.addEventListener('touchstart', (e) => {
        const t = e.touches[0];
        this._sw = e.touches.length === 1 && !e.target.closest('.slider,.wheel,.hours,.rbar,input') ? { x: t.clientX, y: t.clientY, t: Date.now() } : null;
      }, { passive: true });
      this._main.addEventListener('touchend', (e) => {
        const s = this._sw; this._sw = null;
        if (!s || this._drag || !this._set().kaydir) return;
        const t = e.changedTouches[0], dx = t.clientX - s.x, dy = t.clientY - s.y;
        if (Math.abs(dx) > 80 && Math.abs(dy) < Math.abs(dx) * 0.5 && Date.now() - s.t < 700) this._swipe(dx < 0 ? 1 : -1);
      }, { passive: true });
      this._applyTheme();
      const onResize = () => { this._fitTop(); const n = this._colsFor(this._width()); if (n !== this._n) { this._n = n; this._schedule(); } };
      if (window.ResizeObserver) { this._ro = new ResizeObserver(onResize); this._ro.observe(this); }
      else window.addEventListener('resize', onResize);
      this._subscribe();
      this._loadEnergy();
      if (!this._eTimer) this._eTimer = setInterval(() => this._loadEnergy(), 5 * 60 * 1000);
    }

    _subscribe() {
      const h = this._hass;
      const d = this._discover();
      if (this._sub && this._subWeather === d.weather) return;
      if (this._sub) { this._sub.then((u) => u && u()).catch(() => {}); this._sub = null; this._forecast = null; }
      if (this._subH) { this._subH.then((u) => u && u()).catch(() => {}); this._subH = null; this._hourly = null; }
      this._subWeather = d.weather;
      if (!d.weather || !h.connection) return;
      this._sub = h.connection.subscribeMessage((ev) => { this._forecast = ev.forecast || null; this._schedule(); },
        { type: 'weather/subscribe_forecast', forecast_type: 'daily', entity_id: d.weather }).catch(() => null);
      // saatlik tahmin (hava durumu servisi destekliyorsa)
      const sf = h.states[d.weather] && h.states[d.weather].attributes.supported_features;
      if (sf == null || (sf & 2)) {
        this._subH = h.connection.subscribeMessage((ev) => { this._hourly = ev.forecast || null; this._schedule(); },
          { type: 'weather/subscribe_forecast', forecast_type: 'hourly', entity_id: d.weather }).catch(() => null);
      }
    }

    async _loadEnergy() {
      const h = this._hass;
      if (!h || !h.callWS) return;
      try {
        if (!this._eprefs) this._eprefs = await h.callWS({ type: 'energy/get_prefs' });
      } catch (e) { this._eprefs = { energy_sources: [] }; }
      const src = (this._eprefs && this._eprefs.energy_sources) || [];
      const ids = { imp: [], exp: [], solar: [], bin: [], bout: [], cost: [] };
      for (const s of src) {
        if (s.type === 'grid') {
          (s.flow_from || []).forEach((f) => { ids.imp.push(f.stat_energy_from); if (f.stat_cost) ids.cost.push(f.stat_cost); });
          (s.flow_to || []).forEach((f) => ids.exp.push(f.stat_energy_to));
          if (s.stat_energy_from) ids.imp.push(s.stat_energy_from);
          if (s.stat_energy_to) ids.exp.push(s.stat_energy_to);
          if (s.stat_cost) ids.cost.push(s.stat_cost);
        } else if (s.type === 'solar') ids.solar.push(s.stat_energy_from);
        else if (s.type === 'battery') { ids.bout.push(s.stat_energy_from); ids.bin.push(s.stat_energy_to); }
      }
      const all = Object.values(ids).flat().filter(Boolean);
      this._eids = all.length ? ids : null;
      if (!all.length) { this._estats = null; return; }
      const sum = async (list) => {
        let t = 0, ok = false;
        for (const id of list.filter(Boolean)) {
          try {
            const r = await h.callWS({ type: 'recorder/statistic_during_period', statistic_id: id, calendar: { period: 'day' }, types: ['change'] });
            if (r && isNum(r.change)) { t += Number(r.change); ok = true; }
          } catch (e) { /* yok say */ }
        }
        return ok ? t : null;
      };
      const st = { imp: await sum(ids.imp), exp: await sum(ids.exp), solar: await sum(ids.solar), bin: await sum(ids.bin), bout: await sum(ids.bout), cost: await sum(ids.cost) };
      st.use = (st.imp || 0) + (st.solar || 0) - (st.exp || 0) + (st.bout || 0) - (st.bin || 0);
      this._estats = st;
      this._schedule();
    }

    _schedule() {
      if (this._timer || !this._hass || !this._main) return;
      this._timer = setTimeout(() => { this._timer = null; if (!this._drag) this._render(); }, 120);
    }

    // Sayfa değişince başa kaydır (HA paneli kendi kabında kayar)
    _toTop() {
      try { const r = this.shadowRoot.querySelector('.root'); if (r && r.scrollIntoView) r.scrollIntoView({ block: 'start' }); } catch (e) { /* */ }
      try { window.scrollTo(0, 0); } catch (e) { /* */ }
    }

    _call(domain, service, data) { return this._hass.callService(domain, service, data).catch((e) => console.error('Gece Paneli:', e)); }
    _more(id) { this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: id }, bubbles: true, composed: true })); }

    // ───────────── cihaz keşfi ─────────────
    _discover() {
      if (this._disc) return this._disc;
      const h = this._hass, cfg = this._config || {};
      const S = h.states, E = h.entities || {}, D = h.devices || {}, A = h.areas || {};
      const ex = new Set(cfg.exclude || []);
      const vis = (id) => {
        if (ex.has(id)) return false;
        const e = E[id];
        return !(e && (e.hidden || e.hidden_by || e.entity_category));
      };
      const ids = Object.keys(S).filter(vis);
      // pil ve güncelleme varlıkları çoğu zaman "tanılama/yapılandırma" kategorisindedir: onları gizli olmadıkça al
      const idsAll = Object.keys(S).filter((i) => !ex.has(i) && !(E[i] && (E[i].hidden || E[i].hidden_by)));
      const dom = (d) => ids.filter((i) => i.slice(0, i.indexOf('.')) === d);
      const domAll = (d) => idsAll.filter((i) => i.slice(0, i.indexOf('.')) === d);
      const dc = (i) => S[i].attributes.device_class;
      const areaOf = (id) => { const e = E[id]; if (!e) return null; return e.area_id || (e.device_id && D[e.device_id] ? D[e.device_id].area_id : null) || null; };
      const list = (v) => v == null ? null : Array.isArray(v) ? v.filter((i) => S[i]) : [v].filter((i) => S[i]);
      const first = (v, dflt) => { const l = list(v); return l && l.length ? l[0] : dflt; };

      const sensors = dom('sensor');
      const numeric = (i) => isNum(S[i].state);
      const lights = dom('light');
      const switches = dom('switch');
      const climates = list(cfg.climate) || dom('climate');

      let areas = Object.values(A).filter((a) => a && a.area_id).sort((a, b) => String(a.name).localeCompare(String(b.name), 'tr'));
      if (Array.isArray(cfg.rooms)) areas = cfg.rooms.map((r) => A[r] || Object.values(A).find((a) => a && String(a.name).toLocaleLowerCase('tr') === String(r).toLocaleLowerCase('tr'))).filter(Boolean);
      const byArea = {};
      for (const i of ids) { const a = areaOf(i); if (a) (byArea[a] = byArea[a] || []).push(i); }
      const rooms = areas.map((a) => {
        const inA = byArea[a.area_id] || [];
        const temp = inA.find((i) => i.startsWith('sensor.') && dc(i) === 'temperature' && numeric(i));
        const hum = inA.find((i) => i.startsWith('sensor.') && dc(i) === 'humidity' && numeric(i));
        const clim = inA.find((i) => i.startsWith('climate.'));
        return {
          id: a.area_id, name: a.name, icon: a.icon, temp, hum, clim,
          lights: inA.filter((i) => i.startsWith('light.')),
          switches: inA.filter((i) => i.startsWith('switch.')),
          covers: inA.filter((i) => i.startsWith('cover.')),
          all: inA
        };
      }).filter((r) => r.temp || r.clim || r.hum || r.all.some((i) => ROOM_DOMAINS.includes(i.slice(0, i.indexOf('.')))));
      if (!Array.isArray(cfg.rooms)) rooms.sort((a, b) => roomPrio(a.name) - roomPrio(b.name));
      const roomsAll = rooms.slice();
      const hidden = this._set().gizli || [];
      const roomsVis = rooms.filter((r) => !hidden.includes(r.id));
      // oda sahneleri: alanı o oda olan ya da adında oda adı geçen sahneler
      const allScenes = dom('scene');
      roomsAll.forEach((r) => {
        const rn = lc(r.name);
        r.scenes = allScenes.filter((i) => areaOf(i) === r.id || lc(S[i].attributes.friendly_name).includes(rn)).slice(0, 4);
      });

      const secSensors = dom('binary_sensor').filter((i) => SEC_DC[dc(i)]).concat(dom('lock'));
      const motion = dom('binary_sensor').filter((i) => ['motion', 'occupancy', 'presence'].includes(dc(i)));
      const power = sensors.filter((i) => dc(i) === 'power' && numeric(i));
      const toW = (i) => { const s = S[i]; const v = Number(s.state); const u = s.attributes.unit_of_measurement; return u === 'kW' ? v * 1000 : u === 'MW' ? v * 1e6 : v; };
      const mainPower = cfg.power && S[cfg.power] ? cfg.power
        : power.find((i) => /(toplam|total|house|home|ev_|sebeke|şebeke|grid|mains|consumption|tuketim|tüketim)/i.test(i + ' ' + (S[i].attributes.friendly_name || '')))
        || power.slice().sort((a, b) => toW(b) - toW(a))[0];
      const batteries = domAll('sensor').filter((i) => dc(i) === 'battery' && numeric(i));
      const nm = (i) => lc(i + ' ' + (S[i].attributes.friendly_name || ''));

      // kapı zili: event (device_class doorbell) ya da adında zil/doorbell geçen ikili sensör
      const bells = list(cfg.doorbell) || domAll('event').filter((i) => dc(i) === 'doorbell' || /doorbell|kap[ıi].?zil|ding/.test(nm(i)))
        .concat(dom('binary_sensor').filter((i) => /doorbell|kap[ıi].?zil|ding|\bzil\b/.test(nm(i))));
      const camNear = (id) => {
        const cams = dom('camera'), a = areaOf(id);
        return (a && cams.find((c) => areaOf(c) === a)) || cams.find((c) => /giri[şs]|kap[ıi]|door|front|entr|zil/.test(nm(c))) || cams[0] || null;
      };
      const bellCam = first(cfg.doorbell_camera, bells[0] ? camNear(bells[0]) : null);
      const locks = dom('lock');
      const bellLock = first(cfg.door_lock, (bells[0] && locks.find((l) => areaOf(l) && areaOf(l) === areaOf(bells[0]))) || locks.find((l) => /giri[şs]|front|ana|main|d[ıi][şs]/.test(nm(l))) || locks[0]);

      // acil durum: su, duman, gaz, karbonmonoksit sensörleri
      const hazards = domAll('binary_sensor').filter((i) => HAZARD[dc(i)] && !ex.has(i));

      // ev aletleri: cihaz kaydına göre grupla (bulaşık, çamaşır, kurutma, fırın)
      const devEnts = {};
      for (const i of idsAll) { const e = E[i]; if (e && e.device_id) (devEnts[e.device_id] = devEnts[e.device_id] || []).push(i); }
      const appKind = (txt) => APPLIANCES.find((a) => a[0].test(txt));
      const appliances = [];
      const usedApp = new Set();
      Object.keys(devEnts).forEach((dev) => {
        const dv = D[dev] || {}, dn = dv.name_by_user || dv.name || '';
        const ents = devEnts[dev].filter((i) => !i.startsWith('vacuum.'));
        const k = appKind(lc(dn)) || (ents.length ? appKind(nm(ents[0])) : null);
        if (!k || !ents.some((i) => i.startsWith('sensor.') || i.startsWith('binary_sensor.') || i.startsWith('switch.'))) return;
        ents.forEach((i) => usedApp.add(i));
        appliances.push({ id: dev, name: dn || k[1], kind: k, ents, area: dv.area_id || (ents.map(areaOf).find(Boolean)) || null });
      });
      // akıllı prize takılı (cihaz kaydı olmayan) makineler: güç sensörünün adından
      power.filter((i) => !usedApp.has(i) && appKind(nm(i))).forEach((i) => {
        usedApp.add(i);
        appliances.push({ id: i, name: S[i].attributes.friendly_name || i, kind: appKind(nm(i)), ents: [i], area: areaOf(i) });
      });
      const vacuums = list(cfg.vacuum) || dom('vacuum');

      // takvim, alışveriş listesi
      const calendars = list(cfg.calendars) || dom('calendar');
      const todos = domAll('todo');
      const todo = cfg.shopping_list === false ? null : first(cfg.shopping_list, todos.find((i) => /al[ıi][şs]veri[şs]|shopping|market/.test(nm(i))) || todos[0]);

      // senaryolar: aynı adlı script/sahne varsa onu çalıştır, yoksa hazır davranış
      const runnable = dom('script').concat(allScenes);
      const rcfg = cfg.routines && typeof cfg.routines === 'object' ? cfg.routines : {};
      const routines = cfg.routines === false ? [] : ROUTINES.map((r) => {
        const own = rcfg[r[0]] && S[rcfg[r[0]]] ? rcfg[r[0]] : runnable.find((i) => r[5].test(nm(i)));
        return { key: r[0], label: r[1], sub: own ? (own.startsWith('script.') ? 'Betik: ' : 'Sahne: ') + (S[own].attributes.friendly_name || own) : r[2], color: r[3], icon: r[4], entity: own || null };
      });

      this._discFor = h;
      this._disc = {
        S, ids, dom, dc, areaOf, toW,
        weather: first(cfg.weather, dom('weather')[0]),
        sun: S['sun.sun'] ? 'sun.sun' : null,
        people: list(cfg.people) || dom('person'),
        climates, rooms: roomsVis, roomsAll, areasAll: Object.values(A), areaName: (id) => A[id] ? A[id].name : '',
        bells, bellCam, bellLock, locks, hazards, appliances, usedApp, vacuums, calendars, todo, routines,
        valves: dom('valve'), sirens: dom('siren'),
        netUp: first(cfg.internet_upload, sensors.find((i) => /speedtest.*upload|upload.*speed/i.test(i))),
        netPing: first(cfg.internet_ping, sensors.find((i) => /speedtest.*ping|ping.*(ms|latency)/i.test(i))),
        trash: first(cfg.trash),
        lights, switches,
        covers: list(cfg.covers) || dom('cover'),
        scenes: list(cfg.scenes) || dom('scene'),
        quickLights: list(cfg.lights),
        players: list(cfg.media) || dom('media_player'),
        cameras: list(cfg.cameras) || dom('camera'),
        alarm: first(cfg.alarm, dom('alarm_control_panel')[0]),
        secSensors, motion, power, mainPower, batteries,
        batLow: domAll('binary_sensor').filter((i) => dc(i) === 'battery'),
        updates: domAll('update'),
        internet: first(cfg.internet, sensors.find((i) => /speedtest.*download|download.*speed/i.test(i))),
        flow: { solar: first(cfg.solar_power), grid: first(cfg.grid_power), battery: first(cfg.battery_power), soc: first(cfg.battery_soc) }
      };
      return this._disc;
    }

    // ───────────── olaylar ─────────────
    _onClick(e) {
      if (this._lpFired) { this._lpFired = false; e.preventDefault(); return; }
      const t = e.target.closest('[data-a]');
      if (!t) return;
      const a = t.dataset.a, id = t.dataset.id, v = t.dataset.v;
      const d = this._discover(), S = this._hass.states;
      switch (a) {
        case 'wake': this._saver = false; this._lastAct = Date.now(); this._render(); return;
        case 'saver': this._settings = false; this._saver = true; this._render(); return;
        case 'settings': this._settings = true; this._render(); return;
        case 'set-close': this._settings = false; this._render(); return;
        case 'set-sec': this._setSec = v; this._render(); return;
        case 'set': this._save(t.dataset.k, t.dataset.k === 'koruyucu' ? Number(v) : v); return;
        case 'set-tg': this._save(t.dataset.k, !this._set()[t.dataset.k]); return;
        case 'set-room': { const g = (this._set().gizli || []).slice(); const i = g.indexOf(id); if (i >= 0) g.splice(i, 1); else g.push(id); this._save('gizli', g); return; }
        case 'bell-test': this._settings = false; this._ring(d.bells[0] || 'test'); this._render(); return;
        case 'bell-close': this._bell = null; this._render(); return;
        case 'bell-more': this._bell = null; this._render(); this._more(id); return;
        case 'noop': return;
        case 'bell-mute': this._bell = null; this._bellMute = Date.now() + 30 * 60000; this._toast('Kapı zili 30 dakika sessiz'); this._render(); return;
        case 'bell-open': this._bell = null; this._render(); if (d.bellLock) this._lock(d.bellLock); return;
        case 'em-ack': this._emAck = v; this._snd(null); this._render(); return;
        case 'snd-test': this._sirenOnce('Bu bir deneme. Acil durumda tablet böyle uyarır.'); return;
        case 'em-silence': {
          this._emQuiet = v; this._snd(null);
          d.sirens.filter((i) => S[i] && S[i].state === 'on').forEach((i) => this._call('siren', 'turn_off', { entity_id: i }));
          const al = d.alarm && S[d.alarm];
          this._render();
          if (al && al.state === 'triggered') this._alarm(d.alarm, 'disarmed');
          return;
        }
        case 'em-valve': this._call('valve', 'close_valve', { entity_id: id }); this._toast('Vana kapatılıyor'); return;
        case 'color': this._color = id; this._render(); return;
        case 'color-close': this._color = null; this._render(); return;
        case 'preset': {
          const [kind, val] = v.split(':');
          const data = { entity_id: id };
          if (kind === 'k') data.color_temp_kelvin = Number(val); else data.hs_color = [Number(val), 100];
          this._call('light', 'turn_on', data); return;
        }
        case 'routine': this._routine(id); return;
        case 'rscene': this._call(id.split('.')[0], 'turn_on', { entity_id: id }); return;
        case 'vac': this._call('vacuum', v, { entity_id: id }); return;
        case 'vac-fan': this._call('vacuum', 'set_fan_speed', { entity_id: id, fan_speed: v }); return;
        case 'run': this._call(id.split('.')[0], 'turn_on', { entity_id: id }); this._toast((S[id] && S[id].attributes.friendly_name || id) + ' başlatıldı'); return;
        case 'todo-add': this._todoAdd(); return;
        case 'todo-done': this._call('todo', 'update_item', { entity_id: d.todo, item: id, status: v === 'c' ? 'needs_action' : 'completed' }); return;
        case 'todo-clear': this._call('todo', 'remove_completed_items', { entity_id: d.todo }); return;
        case 'room-go': this._swipe(Number(v)); return;
        case 'nav':
          // oda değişince Genel sekmesiyle açılır
          if (v.startsWith('oda:')) { this._page = v; this._sec = 'genel'; } else this._sec = v;
          if (v.startsWith('oda:')) { this._lastRoom = v.slice(4); try { localStorage.setItem('gece-paneli-oda', this._lastRoom); } catch (x) { /* */ } }
          this._render(); this._toTop(); break;
        case 'menu': this.dispatchEvent(new CustomEvent('hass-toggle-menu', { bubbles: true, composed: true })); break;
        case 'more': this._more(id); break;
        case 'toggle': this._call('homeassistant', 'toggle', { entity_id: id }); break;
        case 'room': {
          const r = d.rooms.find((x) => x.id === id);
          if (!r) break;
          if (r.lights.length) {
            const anyOn = r.lights.some((i) => S[i] && S[i].state === 'on');
            this._call('light', anyOn ? 'turn_off' : 'turn_on', { entity_id: r.lights });
          } else this._more(r.temp || r.clim || r.hum);
          break;
        }
        case 'clim-step': this._climStep(id, Number(v)); break;
        case 'clim-mode': this._call('climate', 'set_hvac_mode', { entity_id: id, hvac_mode: v }); break;
        case 'alarm': this._alarm(id, v); break;
        case 'lock': this._lock(id); break;
        case 'ok': if (this._confirm) { const fn = this._confirm.fn; this._confirm = null; this._renderPin(); fn(); } break;
        case 'no': this._confirm = null; this._renderPin(); break;
        case 'scene': this._call(id.split('.')[0], 'turn_on', { entity_id: id }); break;
        case 'cover': this._call('cover', v + '_cover', { entity_id: id }); break;
        case 'media': this._call('media_player', v, { entity_id: id }); break;
        case 'cam': this._cam = id; this._render(); break;
        case 'pin': this._pinKey(v); break;
        default: break;
      }
    }

    _sliderPct(e, el) { const r = el.getBoundingClientRect(); return clamp(Math.round((e.clientX - r.left) / r.width * 100), 0, 100); }
    _wheelHS(e, el) {
      const r = el.getBoundingClientRect(), R = r.width / 2;
      const dx = e.clientX - r.left - R, dy = e.clientY - r.top - R;
      const h = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360, s = clamp(Math.hypot(dx, dy) / R * 100, 0, 100);
      return [Math.round(h), Math.round(s)];
    }
    _lpClear() { clearTimeout(this._lpT); this._lpT = null; this._lp = null; }
    _onDown(e) {
      if (this._saver) return;
      // uzun basma: ışığın renk seçicisini açar
      const lp = e.target.closest('[data-lp]');
      if (lp && !e.target.closest('.slider')) {
        this._lp = { x: e.clientX, y: e.clientY };
        clearTimeout(this._lpT);
        this._lpT = setTimeout(() => { this._lpT = null; this._lpFired = true; this._color = lp.dataset.lp; this._render(); setTimeout(() => { this._lpFired = false; }, 700); }, 550);
      }
      const el = e.target.closest('.slider, .wheel');
      if (!el) return;
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch (x) { /* */ }
      if (el.classList.contains('wheel')) {
        this._drag = { el, id: el.dataset.id, kind: 'wheel', hs: this._wheelHS(e, el) };
        this._moveKnob();
        return;
      }
      this._drag = { el, id: el.dataset.id, kind: el.dataset.k || 'bri', pct: this._sliderPct(e, el) };
      el.style.setProperty('--p', this._drag.pct + '%');
      if (this._drag.kind === 'bri') el.classList.toggle('off', this._drag.pct === 0);
    }
    _moveKnob() {
      const g = this._drag, kn = g.el.querySelector('.kn');
      if (!kn) return;
      const [h, s] = g.hs, a = h * Math.PI / 180;
      kn.style.left = (50 + Math.sin(a) * s / 2) + '%'; kn.style.top = (50 - Math.cos(a) * s / 2) + '%';
      kn.style.background = `hsl(${h},${s}%,${100 - s / 2}%)`;
    }
    _onMove(e) {
      if (this._lp && Math.hypot(e.clientX - this._lp.x, e.clientY - this._lp.y) > 10) this._lpClear();
      if (!this._drag) return;
      if (this._drag.kind === 'wheel') { this._drag.hs = this._wheelHS(e, this._drag.el); this._moveKnob(); return; }
      const p = this._sliderPct(e, this._drag.el);
      this._drag.pct = p;
      this._drag.el.style.setProperty('--p', p + '%');
      if (this._drag.kind !== 'bri') return;
      this._drag.el.classList.toggle('off', p === 0);
      const lab = this._drag.el.parentElement && this._drag.el.parentElement.querySelector('[data-pct]');
      if (lab) lab.textContent = p ? '%' + p : 'Kapalı';
    }
    _onUp() {
      this._lpClear();
      if (!this._drag) return;
      const { id, pct, kind, hs, el } = this._drag;
      this._drag = null;
      if (kind === 'wheel') this._call('light', 'turn_on', { entity_id: id, hs_color: hs });
      else if (kind === 'ct') {
        const lo = Number(el.dataset.lo) || 2000, hi = Number(el.dataset.hi) || 6500;
        this._call('light', 'turn_on', { entity_id: id, color_temp_kelvin: Math.round(lo + (hi - lo) * pct / 100) });
      } else if (pct === 0) this._call('light', 'turn_off', { entity_id: id });
      else this._call('light', 'turn_on', { entity_id: id, brightness_pct: pct });
      this._schedule();
    }

    // Kaydırma / ok: sıradaki odaya geç
    _swipe(dir) {
      const d = this._discover(), p = this._curPage(d);
      if (!p.startsWith('oda:') || d.rooms.length < 2) return;
      const i = d.rooms.findIndex((r) => 'oda:' + r.id === p);
      const r = d.rooms[(i + dir + d.rooms.length) % d.rooms.length];
      this._page = 'oda:' + r.id; this._lastRoom = r.id; this._sec = 'genel';
      try { localStorage.setItem('gece-paneli-oda', r.id); } catch (x) { /* */ }
      this._render();
      const m = this._main; m.classList.remove('swl', 'swr'); void m.offsetWidth; m.classList.add(dir > 0 ? 'swl' : 'swr');
    }

    _todoAdd() {
      const d = this._discover(), t = (this._todoText || '').trim();
      if (!d.todo || !t) return;
      this._call('todo', 'add_item', { entity_id: d.todo, item: t });
      this._todoText = '';
      const inp = this.shadowRoot.querySelector('[data-keep="todo"]'); if (inp) inp.value = '';
    }

    // Senaryo: kendi script/sahnen varsa onu, yoksa hazır davranışı çalıştırır
    _routine(key) {
      const d = this._discover(), S = d.S, r = d.routines.find((x) => x.key === key);
      if (!r) return;
      const done = () => { this._ran[key] = Date.now(); this._toast(r.label + ' çalıştırıldı'); this._render(); setTimeout(() => this._schedule(), 4200); };
      if (r.entity) { this._call(r.entity.split('.')[0], 'turn_on', { entity_id: r.entity }); done(); return; }
      const on = (l) => l.filter((i) => S[i] && S[i].state === 'on');
      const playing = d.players.filter((i) => S[i] && S[i].state === 'playing');
      const al = d.alarm && S[d.alarm];
      const arm = (target) => {
        if (!al) return;
        const sf = al.attributes.supported_features;
        const tgt = target === 'armed_night' && sf != null && !(sf & 4) ? 'armed_home' : target;
        if (al.state !== tgt) this._alarm(d.alarm, tgt);
      };
      const run = () => {
        if (key === 'cikis') {
          if (on(d.lights).length) this._call('light', 'turn_off', { entity_id: on(d.lights) });
          if (playing.length) this._call('media_player', 'media_pause', { entity_id: playing });
          done(); arm('armed_away');
        } else if (key === 'gelis') {
          const r0 = d.rooms[0];
          if (r0 && r0.lights.length) this._call('light', 'turn_on', { entity_id: r0.lights });
          done();
          if (al && al.state !== 'disarmed') this._alarm(d.alarm, 'disarmed');
        } else if (key === 'gece') {
          if (on(d.lights).length) this._call('light', 'turn_off', { entity_id: on(d.lights) });
          if (playing.length) this._call('media_player', 'media_pause', { entity_id: playing });
          const open = d.locks.filter((i) => S[i] && S[i].state === 'unlocked');
          if (open.length) this._call('lock', 'lock', { entity_id: open });
          done(); arm('armed_night');
        } else if (key === 'film') {
          const p = this._curPage(d), room = (p.startsWith('oda:') && d.rooms.find((x) => 'oda:' + x.id === p)) || d.rooms[0];
          if (room) {
            if (room.lights.length) this._call('light', 'turn_on', { entity_id: room.lights, brightness_pct: 10 });
            if (room.covers.length) this._call('cover', 'close_cover', { entity_id: room.covers });
          }
          done();
        }
      };
      // alarmı da kuran hazır senaryolar onay ister (yanlışlıkla dokunmaya karşı)
      if (al && (key === 'cikis' || key === 'gece')) { this._confirm = { text: r.label + ': ' + r.sub + '. Devam edilsin mi?', fn: run, safe: true }; this._renderPin(); }
      else run();
    }

    _climStep(id, dir) {
      const s = this._hass.states[id];
      if (!s) return;
      const at = s.attributes;
      const step = at.target_temp_step || (this._hass.config && this._hass.config.unit_system && this._hass.config.unit_system.temperature === '°F' ? 1 : 0.5);
      const p = this._pending[id] || {};
      if (at.temperature != null) {
        const cur = p.t != null ? p.t : Number(at.temperature);
        p.t = clamp(Math.round((cur + dir * step) / step) * step, at.min_temp != null ? at.min_temp : 7, at.max_temp != null ? at.max_temp : 35);
      } else if (at.target_temp_low != null && at.target_temp_high != null) {
        const lo = p.lo != null ? p.lo : Number(at.target_temp_low), hi = p.hi != null ? p.hi : Number(at.target_temp_high);
        p.lo = lo + dir * step; p.hi = hi + dir * step;
      } else return;
      p.until = Date.now() + 6000;
      this._pending[id] = p;
      clearTimeout(p.timer);
      p.timer = setTimeout(() => {
        const data = { entity_id: id };
        if (p.t != null) data.temperature = p.t; else { data.target_temp_low = p.lo; data.target_temp_high = p.hi; }
        this._call('climate', 'set_temperature', data);
      }, 700);
      this._render();
    }

    _alarm(id, target) {
      const s = this._hass.states[id];
      if (!s || !ALARM[target]) return;
      const service = ALARM[target][1];
      const at = s.attributes;
      const needCode = at.code_format && (target === 'disarmed' || at.code_arm_required !== false);
      if (needCode) { this._pin = { domain: 'alarm_control_panel', id, service, code: '', title: 'Alarm şifresi' }; this._renderPin(); return; }
      this._call('alarm_control_panel', service, { entity_id: id });
    }
    // Kilit: kilitlemek tek dokunuş, açmak onay ister; şifreli kilitte şifre sorulur
    _lock(id) {
      const s = this._hass.states[id];
      if (!s) return;
      const service = s.state === 'locked' ? 'unlock' : 'lock';
      const name = s.attributes.friendly_name || id;
      const go = () => {
        if (s.attributes.code_format) { this._pin = { domain: 'lock', id, service, code: '', title: name + ' şifresi' }; this._renderPin(); }
        else this._call('lock', service, { entity_id: id });
      };
      if (service === 'unlock') { this._confirm = { text: name + ' açılsın mı?', fn: go }; this._renderPin(); }
      else go();
    }
    _pinKey(v) {
      if (!this._pin) return;
      if (v === 'cancel') { this._pin = null; }
      else if (v === 'clear') { this._pin.code = this._pin.code.slice(0, -1); }
      else if (v === 'ok') { this._call(this._pin.domain, this._pin.service, { entity_id: this._pin.id, code: this._pin.code }); this._pin = null; }
      else if (this._pin.code.length < 12) this._pin.code += v;
      this._renderPin();
    }
    _renderPin() {
      if (this._confirm) {
        this._ov.innerHTML = `<div class="overlay"><div class="pinbox" role="dialog" aria-label="Onay">
          <div style="font-size:17px;font-weight:600;text-align:center;padding:6px 0">${esc(this._confirm.text)}</div>
          <div class="confirm"><button data-a="no">Vazgeç</button><button data-a="ok" style="background:${this._confirm.safe ? '#2EE59D;color:#08301E' : '#FF5C5C;color:#fff'}">Evet</button></div>
        </div></div>`;
        return;
      }
      if (!this._pin) { this._ov.innerHTML = ''; return; }
      const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'ok'];
      this._ov.innerHTML = `<div class="overlay"><div class="pinbox" role="dialog" aria-label="Alarm şifresi">
        <div class="lbl"><span>${esc(this._pin.title)}</span><button data-a="pin" data-v="cancel" aria-label="Kapat">${svg(I.close, 'var(--sub2)', 18)}</button></div>
        <div class="dots">${'<i></i>'.repeat(this._pin.code.length)}</div>
        <div class="pinkeys">${keys.map((k) => `<button data-a="pin" data-v="${k}" aria-label="${k === 'clear' ? 'Sil' : k === 'ok' ? 'Onayla' : k}" style="${k === 'ok' ? 'background:#2EE59D;color:#08301E' : ''}">${k === 'clear' ? '⌫' : k === 'ok' ? '✓' : k}</button>`).join('')}</div>
      </div></div>`;
    }

    // ───────────── çizim ─────────────
    _render() {
      if (!this._hass || !this._main) return;
      if (!this._n) this._n = this._colsFor(this._width());
      this._sig = null;
      const d = this._discover();
      const R = {};
      const page = this._curPage(d);
      R.top = this._top(d);
      const lay = page.startsWith('oda:') ? this._p_oda(d, page.slice(4), this._sec || 'genel') : this['_p_' + page](d);
      for (const k in lay.regions) R[k] = lay.regions[k];
      if (lay.html !== this._layout) { this._main.innerHTML = lay.html; this._layout = lay.html; for (const k in this._cache) if (k !== 'top') delete this._cache[k]; }
      for (const k in R) {
        if (this._cache[k] === R[k]) continue;
        const el = this.shadowRoot.querySelector(`[data-r="${k}"]`);
        if (!el) continue;
        // yazı kutusu yeniden çizilirken yazılan metin ve odak kaybolmasın
        const act = this.shadowRoot.activeElement, keep = act && act.dataset && act.dataset.keep && el.contains(act) ? act.dataset.keep : null;
        el.innerHTML = R[k];
        this._cache[k] = R[k];
        if (keep) { const n = el.querySelector(`[data-keep="${keep}"]`); if (n) { n.value = this._todoText; n.focus(); } }
        else { const n = el.querySelector('[data-keep="todo"]'); if (n && this._todoText) n.value = this._todoText; }
      }
      this._live();
      this._fitTop();
      this._remeasure();
      this._renderLayers(d);
    }

    // Tam ekran katmanlar: ekran koruyucu < ayarlar / renk seçici < şifre < kapı zili / acil durum
    _renderLayers(d) {
      const put = (id, html) => {
        if (this._fxCache[id] === html) return;
        this._fxCache[id] = html;
        const el = this.shadowRoot.getElementById(id);
        if (el) el.innerHTML = html;
      };
      const em = this._emergency(d);
      if (em || this._bell) this._saver = false;
      const st = this._set();
      if (em && st.acilsiren && this._emSiren !== em.sig) {
        this._emSiren = em.sig;
        d.sirens.filter((i) => d.S[i] && d.S[i].state !== 'on').forEach((i) => this._call('siren', 'turn_on', { entity_id: i }));
      }
      if (!em) this._emSiren = '';
      this._snd(em && st.acilses && this._emQuiet !== em.sig ? this._emSay(d, em) : null);
      put('al', em ? this._lEmergency(d, em) : this._bell ? this._lBell(d) : '');
      put('fx', this._color && d.S[this._color] ? this._lColor(d, this._color) : this._settings ? this._lSettings(d) : '');
      put('ss', this._saver ? this._lSaver(d) : '');
    }

    // Oda şeridi logo ile sağdaki düğmelerin arasına sığıyor mu? Sığmıyorsa alt satıra al.
    _fitTop() {
      const top = this.shadowRoot.querySelector('.top'), in_ = top && top.querySelector('.rbar .in');
      if (!in_) return;
      const b = top.querySelector('.brand'), c = top.querySelector('.chips');
      const w = top.clientWidth;
      if (!w) return;
      // menü ortada kalsın diye iki yan eşit genişlikte: geniş olan yan iki kez sayılır.
      // Sığmazsa önce sağdaki düğmeler ve oda aralıkları küçülür (c1, c2); o da yetmezse menü alt satıra iner.
      const fits = () => 2 * Math.max(b ? b.offsetWidth : 0, c ? c.offsetWidth : 0) + in_.scrollWidth + (top.classList.contains('c2') ? 16 : 24) * 2 + 16 <= w;
      top.classList.remove('stack', 'c1', 'c2');
      if (fits()) return;
      top.classList.add('c1');
      if (fits()) return;
      top.classList.add('c2');
      if (fits()) return;
      top.classList.remove('c1', 'c2');
      top.classList.add('stack');
    }

    // İlk çizimden sonra kartların gerçek yüksekliğini ölçüp sütunları bir kez yeniden dengeler
    _remeasure() {
      const a = this._sig && this._assign[this._sig];
      if (!a || a.measured || this._n < 2) return;
      a.measured = true;
      let any = false;
      this.shadowRoot.querySelectorAll('#main [data-r]').forEach((el) => {
        const c = el.firstElementChild;
        if (c && c.offsetHeight) { this._hgt[el.dataset.r] = c.offsetHeight; any = true; }
      });
      if (!any) return;
      const cols = this._pack(a.keys, this._n);
      if (JSON.stringify(cols) !== JSON.stringify(a.cols)) { a.cols = cols; setTimeout(() => this._render(), 0); }
    }

    // Kartları sırayı koruyarak her seferinde en kısa sütuna yerleştirir (boşluksuz)
    _pack(keys, n) {
      const EST = { clock: 340, sun: 230, people: 200, clim: 400, cl: 400, rooms: 330, flow: 300, dev: 320, gauge: 470, cam: 330, cm: 260, sec: 420,
        media: 150, lights: 200, covers: 230, scn: 200, ar: 230, cov: 300, sens: 300, mp: 200, rc: 200, rdev: 320, rcl: 330, rtn: 290, app: 260, hr: 230, cal: 260, todo: 320, week: 280, net: 280, vac: 300, health: 200, upd: 180, bat: 300, unav: 300 };
      const cols = Array.from({ length: n }, () => ({ h: 0, k: [] }));
      keys.forEach((k) => {
        const c = cols.reduce((a, b) => (b.h < a.h - 1 ? b : a));
        c.k.push(k);
        c.h += (this._hgt[k] || EST[k.split('-')[0]] || 300) + 16;
      });
      return cols.map((c) => c.k).filter((c) => c.length);
    }
    _flow(page, cards) {
      const n = this._n || 1;
      const list = cards.filter((c) => c[1]);
      const keys = list.map((c) => c[0]);
      const sig = page + '|' + n + '|' + keys.join(',');
      if (!this._assign[sig]) this._assign[sig] = { keys, cols: this._pack(keys, n), measured: false };
      this._sig = sig;
      const html = {};
      list.forEach((c) => { html[c[0]] = c[1]; });
      return this._grid(this._assign[sig].cols.map((col) => col.map((k) => [k, html[k]])));
    }

    // Saniyelik değişen parçalar kartı yeniden çizmeden güncellenir (kamera akışı kopmasın diye)
    _live() {
      const root = this.shadowRoot, now = new Date(), S = this._hass.states;
      const stamp = `${pad(now.getDate())}-${pad(now.getMonth() + 1)}-${now.getFullYear()}  ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
      root.querySelectorAll('[data-ts]').forEach((el) => { el.textContent = stamp; });
      root.querySelectorAll('[data-prog]').forEach((el) => {
        const s = S[el.dataset.prog];
        if (!s) return;
        const at = s.attributes;
        let p = 0;
        if (at.media_duration && at.media_position != null) {
          const pos = at.media_position + (s.state === 'playing' && at.media_position_updated_at ? (Date.now() - new Date(at.media_position_updated_at).getTime()) / 1000 : 0);
          p = clamp(pos / at.media_duration * 100, 0, 100);
        }
        el.style.width = p.toFixed(1) + '%';
      });
      const bucket = Math.floor(Date.now() / 10000);
      root.querySelectorAll('img[data-snap]').forEach((el) => {
        if (el.dataset.b === String(bucket)) return;
        const s = S[el.dataset.snap];
        if (!s) return;
        el.dataset.b = String(bucket);
        el.src = this._camUrl(s, false) ;
      });
    }

    // sütunlar: [[anahtar, html], ...] listelerinden oluşan dizi
    _grid(cols, strip) {
      const regions = {};
      const colHtml = cols.map((c) => c.filter((x) => x[1])).filter((c) => c.length).map((c) => {
        c.forEach((x) => { regions[x[0]] = x[1]; });
        return `<div class="col">${c.map((x) => `<div data-r="${x[0]}" style="display:contents"></div>`).join('')}</div>`;
      });
      let html = colHtml.length ? `<div class="grid" style="grid-template-columns:repeat(${colHtml.length},minmax(0,1fr))">${colHtml.join('')}</div>` : '';
      if (strip) {
        const s = strip.filter((x) => x[1]);
        s.forEach((x) => { regions[x[0]] = x[1]; });
        if (s.length) html += `<div class="strip" style="margin-top:16px">${s.map((x) => `<div data-r="${x[0]}" style="display:contents"></div>`).join('')}</div>`;
      }
      if (!html) html = `<div class="card"><div class="empty">Bu sayfada gösterilecek cihaz bulunamadı.</div></div>`;
      return { html, regions };
    }

    _top(d) {
      const S = d.S;
      const unav = d.ids.filter((i) => S[i].state === 'unavailable').length;
      const alarm = d.alarm && S[d.alarm];
      const armed = alarm && alarm.state.startsWith('armed');
      const trig = alarm && alarm.state === 'triggered';
      const aCol = trig ? '#FF5252' : armed ? '#2EE59D' : 'var(--sub2)';
      const lowBat = d.batteries.filter((i) => Number(S[i].state) < 20).length + d.batLow.filter((i) => S[i].state === 'on').length;
      const upd = d.updates.filter((i) => S[i].state === 'on').length;
      const warn = lowBat + upd;
      const net = d.internet && S[d.internet];
      const nav = NAV.map(([k, label, c]) => `<button data-a="nav" data-v="${k}" class="${(this._sec || 'genel') === k ? 'on' : ''}" style="--c:${c};--g:${rgba(c, 0.25)};--b:${rgba(c, 0.2)}">${label}</button>`).join('');
      return `<header class="top">
        <div class="brand">
          ${this._narrow ? `<button class="sq" data-a="menu" aria-label="Menü">${svg(I.menu, 'var(--tx2)', 20)}</button>` : `<span class="sq">${svg(I.home, 'var(--acc)', 20, 2.2)}</span>`}
          <span><b>${esc((this._config.title || 'EVİM').toLocaleUpperCase('tr'))}</b>
            <span class="sys"><span class="led" style="background:${unav ? '#FFB020' : '#2EE59D'};box-shadow:0 0 8px ${unav ? '#FFB020' : '#2EE59D'}"></span>${unav ? unav + ' varlık bağlantısız' : 'Tüm sistemler çalışıyor'}</span></span>
        </div>
        ${this._roomStrip(d)}
        <div class="chips">
          ${alarm ? `<button class="chip tx" data-a="nav" data-v="guvenlik" aria-label="${trig ? 'Alarm çalıyor' : armed ? 'Alarm kurulu' : 'Alarm kapalı'}"><span class="led" style="background:${aCol};box-shadow:0 0 8px ${aCol}"></span><span class="ct"><span class="tl">${trig ? 'ALARM!' : armed ? 'Alarm kurulu' : 'Alarm kapalı'}</span><span class="ts">${trig ? 'ALARM!' : armed ? 'Kurulu' : 'Kapalı'}</span></span></button>` : ''}
          ${net && isNum(net.state) ? `<button class="chip tx hide-s" data-a="nav" data-v="sistem" aria-label="İnternet hızı ${f0(net.state)} ${esc(net.attributes.unit_of_measurement || '')}">${svg(I.wifi, '#26C6DA', 16, 2.2)}<span class="ct">${f0(net.state)}<span class="unit"> ${esc(net.attributes.unit_of_measurement || '')}</span></span>${this._spark(d.internet)}</button>` : ''}
          <button class="chip" data-a="settings" aria-label="Ayarlar" style="width:36px;padding:0;justify-content:center">${svg(I.gear, 'var(--tx2)', 18)}</button>
          <button class="chip" data-a="nav" data-v="sistem" aria-label="Uyarılar" style="width:36px;padding:0;justify-content:center">${svg(I.bell, 'var(--tx2)', 18)}${warn ? `<span class="badge">${warn}</span>` : ''}</button>
        </div>
      </header>
      <nav class="nav">${nav}</nav>`;
    }

    // ───────────── odalar ─────────────
    // Oda varsa sayfa her zaman seçili odadır; sekme (this._sec) o odanın içeriğini süzer
    _curPage(d) {
      const p = this._page;
      const hasRoom = (id) => d.rooms.some((r) => r.id === id);
      if (!d.rooms.length) return NAV.some((n) => n[0] === this._sec) ? this._sec : 'genel';
      if (p && p.startsWith('oda:') && hasRoom(p.slice(4))) return p;
      // açılış: son seçilen oda, yoksa ilk oda (salon önce sıralanır)
      const id = hasRoom(this._lastRoom) ? this._lastRoom : d.rooms[0] && d.rooms[0].id;
      if (id) { this._page = 'oda:' + id; return this._page; }
      return 'genel';
    }
    _roomTemp(d, r) {
      const S = d.S;
      if (r.temp && S[r.temp] && isNum(S[r.temp].state)) return Number(S[r.temp].state);
      if (r.clim && S[r.clim] && isNum(S[r.clim].attributes.current_temperature)) return Number(S[r.clim].attributes.current_temperature);
      return null;
    }
    _roomStrip(d) {
      if (!d.rooms.length) return '';
      const S = d.S;
      const tabs = d.rooms.map((r, i) => {
        const c = this._acc || ROOM_C[i % ROOM_C.length], sel = this._page === 'oda:' + r.id;
        const t = this._roomTemp(d, r);
        const lit = r.lights.some((x) => S[x] && S[x].state === 'on');
        const ic = roomIcon(r.name);
        const icon = ic === I.home && r.icon && window.customElements && customElements.get('ha-icon')
          ? `<ha-icon icon="${esc(r.icon)}" style="--mdc-icon-size:28px;color:${sel ? c : 'var(--tx2)'}"></ha-icon>` : svg(ic, sel ? c : 'var(--tx2)', 28, 1.7);
        return `<button class="rtab${sel ? ' on' : ''}" role="tab" aria-selected="${sel}" data-a="nav" data-v="oda:${esc(r.id)}">
          <span class="ri" style="${sel ? `filter:drop-shadow(0 0 8px ${rgba(c, 0.7)})` : ''}">${icon}${lit ? '<span class="dot"></span>' : ''}</span>
          <span class="rl">${esc(r.name)}</span><span class="rs">${t != null ? f1(t) + '°' : ''}</span>
          <span class="ru" style="${sel ? `background:${c};box-shadow:0 0 10px ${rgba(c, 0.8)}` : ''}"></span></button>`;
      }).join('');
      return `<div class="rbar" role="tablist" aria-label="Odalar"><div class="in">${tabs}</div></div>`;
    }
    _p_oda(d, id, sec) {
      const S = d.S, r = d.rooms.find((x) => x.id === id);
      const c = this._acc || ROOM_C[d.rooms.indexOf(r) % ROOM_C.length];
      const t = this._roomTemp(d, r);
      const hum = r.hum && S[r.hum] && isNum(S[r.hum].state) ? Math.round(Number(S[r.hum].state)) : null;
      const lightsOn = r.lights.filter((x) => S[x] && S[x].state === 'on').length;
      const devs = this._roomDevItems(d, r);
      const active = devs.filter((x) => x.active).length;
      const chips = [];
      if (t != null || hum != null) chips.push([[t != null ? f1(t) + '°' : '', hum != null ? '%' + hum + ' nem' : ''].filter(Boolean).join(' · '), rgba(c, 0.16), c]);
      if (r.lights.length) chips.push([lightsOn ? lightsOn + '/' + r.lights.length + ' ışık açık' : 'Işıklar kapalı', lightsOn ? 'rgba(255,193,7,.16)' : 'var(--w06)', lightsOn ? 'var(--amb)' : 'var(--sub2)']);
      if (active) chips.push([active + ' cihaz çalışıyor', 'var(--w06)', 'var(--tx2)']);
      const idx = d.rooms.indexOf(r);
      const dots = d.rooms.length > 1 && d.rooms.length <= 12 ? `<span class="pdots" role="img" aria-label="Oda ${idx + 1} / ${d.rooms.length}${this._set().kaydir ? ', kaydırarak değiştirin' : ''}">${d.rooms.map((x, i) => `<i class="${i === idx ? 'on' : ''}" style="${i === idx ? 'background:' + c : ''}"></i>`).join('')}</span>` : '';
      // oda sahnesi: en son çalıştırılan (8 saat içinde) seçili görünür
      let latest = null;
      r.scenes.forEach((i) => { const ts = new Date(S[i].state).getTime(); if (isFinite(ts) && Date.now() - ts < 8 * 3600e3 && (!latest || ts > latest[1])) latest = [i, ts]; });
      const sceneIcon = (n) => { const x = lc(n); return /film|tv|sinema|movie/.test(x) ? I.film : /okuma|kitap|read/.test(x) ? I.book : /misafir|parti|guest|party/.test(x) ? I.users : /yemek|dinner|akşam/.test(x) ? I.dine : /gece|uyku|night|sleep/.test(x) ? I.moon : I.star; };
      const scenes = r.scenes.length ? `<span class="rscn"><span class="hide-s">ODA SAHNESİ</span>${r.scenes.map((i, n) => {
        const sc = SCENE_COLORS[n % SCENE_COLORS.length][0], on = latest && latest[0] === i;
        const nm = String(S[i].attributes.friendly_name || i).replace(new RegExp('^' + String(r.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*', 'i'), '') || S[i].attributes.friendly_name;
        return `<button data-a="rscene" data-id="${i}" style="${on ? `background:${rgba(sc, 0.18)};color:${sc};border-color:${sc};box-shadow:0 0 12px ${rgba(sc, 0.4)}` : ''}">${svg(sceneIcon(nm), on ? sc : 'var(--sub)', 16)}${esc(nm)}</button>`;
      }).join('')}</span>` : '';
      const head = `<div class="rhead"><span class="rn">${esc(String(r.name).toLocaleUpperCase('tr'))}</span>${dots}
        <span class="rc">${chips.map((x) => `<span style="background:${x[1]};color:${x[2]}">${esc(x[0])}</span>`).join('')}</span>
        ${scenes}
        ${r.lights.length ? `<button class="rbtn" data-a="room" data-id="${esc(r.id)}">${svg(I.power, 'var(--amb)', 18)}${lightsOn ? 'Işıkları kapat' : 'Işıkları aç'}</button>` : ''}</div>`;
      const apps = d.appliances.filter((a) => a.area === r.id);
      const vacs = d.vacuums.filter((v) => d.areaOf(v) === r.id);
      if (sec && sec !== 'genel') return this._p_odaSec(d, r, sec, head, { t, hum, devs, apps, vacs });
      const cards = [];
      cards.push(['rcl', this._cRoomClim(d, r, t, hum)]);
      cards.push(['rtn', this._cRoutines(d)]);
      cards.push(['ar-isik', this._cArea(d, 'Işıklar', r.lights, [])]);
      cards.push(['cov', r.covers.length ? this._cCovers(d, 99, r.covers) : '']);
      cards.push(['app', this._cAppliances(d, apps, vacs, r.name)]);
      r.all.filter((x) => x.startsWith('media_player.') && S[x] && S[x].state !== 'unavailable').forEach((x) => cards.push(['mp-' + x, this._cPlayer(d, x)]));
      cards.push(['rdev', this._cRoomDevices(d, devs)]);
      r.all.filter((x) => x.startsWith('camera.')).forEach((x) => cards.push(['cm-' + x, this._cCamSingle(d, x)]));
      let lay = null;
      // tablet (3 sütun): tasarımdaki düzen — iklim + senaryolar | ışıklar + perdeler | ev aletleri + müzik
      if (this._n === 3) {
        const pick = (f) => cards.filter((x) => x[1] && f(x[0]));
        const cols = [pick((k) => k === 'rcl' || k === 'rtn'), pick((k) => k === 'ar-isik' || k === 'cov'), pick((k) => k === 'app' || k.startsWith('mp-'))];
        const est = (col) => col.reduce((a, x) => a + (this._hgt[x[0]] || 260), 0);
        pick((k) => k === 'rdev' || k.startsWith('cm-')).forEach((x) => { const c = cols.slice().sort((a, b) => est(a) - est(b))[0]; c.push(x); });
        if (cols.every((c) => c.length)) lay = this._grid(cols);
      }
      if (!lay) lay = this._flow('oda-' + id, cards);
      lay.regions.rhead = head;
      lay.html = '<div data-r="rhead" style="display:contents"></div>' + lay.html;
      return lay;
    }
    // Seçili odanın Işıklar / İklim / Güvenlik / Enerji / Medya / Sistem sekmesi
    _p_odaSec(d, r, sec, head, x) {
      const S = d.S, inR = (i) => d.areaOf(i) === r.id;
      let cards = [];
      if (sec === 'isiklar') {
        cards = [['ar-isik', this._cArea(d, 'Işıklar', r.lights, r.switches)], ['cov', r.covers.length ? this._cCovers(d, 99, r.covers) : '']];
      } else if (sec === 'iklim') {
        cards = r.all.filter((i) => i.startsWith('climate.')).map((i) => ['cl-' + i, this._cClimate(d, i)]);
        cards.push(['rcl', this._cRoomClim(d, r, x.t, x.hum, cards.length > 0)]);
        cards.push(['sens', this._cClimSensors(d, r)]);
        cards.push(['rdev', this._cRoomDevices(d, x.devs.filter((o) => /^(fan|humidifier|water_heater|valve)\./.test(o.id) || (o.id.startsWith('binary_sensor.') && /^(window|door|opening)$/.test(S[o.id].attributes.device_class))))]);
      } else if (sec === 'guvenlik') {
        cards = [['sec', this._cSecurity(d, 99, d.secSensors.filter(inR), r.name)]];
        d.cameras.filter(inR).forEach((c) => cards.push(['cm-' + c, this._cCamSingle(d, c)]));
      } else if (sec === 'enerji') {
        cards = [['dev', this._cDevices(d, 99, inR, r.name)], ['app', this._cAppliances(d, x.apps, x.vacs, r.name)]];
      } else if (sec === 'medya') {
        cards = d.players.filter((p) => inR(p) && S[p] && S[p].state !== 'unavailable').map((p) => ['mp-' + p, this._cPlayer(d, p)]);
      } else if (sec === 'sistem') {
        cards = [['health', this._cHealth(d, inR, r.name)], ['unav', this._cUnavailable(d, inR)], ['bat', this._cBatteries(d, inR)], ['upd', this._cUpdates(d)], ['net', this._cNet(d)]];
      }
      let lay;
      if (cards.some((c) => c[1])) lay = this._flow('oda-' + r.id + '-' + sec, cards);
      else {
        const what = { isiklar: 'ışık veya priz', iklim: 'termostat ya da sıcaklık/nem sensörü', guvenlik: 'kapı, pencere, kilit, duman/su sensörü veya kamera', enerji: 'güç ölçen cihaz veya ev aleti', medya: 'hoparlör veya TV' }[sec] || 'cihaz';
        lay = { html: `<div class="card"><div class="empty">${esc(r.name)} odasında ${what} bulunamadı. Cihazı bu odaya atamak için Home Assistant'ta cihazı açıp <b>Alan</b> olarak ${esc(r.name)} seçin.</div></div>`, regions: {} };
      }
      lay.regions.rhead = head;
      lay.html = '<div data-r="rhead" style="display:contents"></div>' + lay.html;
      return lay;
    }
    _cRoomClimate(d, r, t, hum) {
      if (t == null && hum == null) return '';
      const id = r.temp || r.hum;
      return `<button class="card" data-a="more" data-id="${id}" style="text-align:left"><div class="lbl"><span>İklim</span><span>Sensör</span></div>
        <span style="display:flex;align-items:flex-end;gap:16px"><span class="num" style="font-size:64px;line-height:.9">${t != null ? f1(t) + '°' : '—'}</span>
        ${hum != null ? `<span class="sub" style="padding-bottom:6px">Nem %${hum}</span>` : ''}</span>
        ${hum != null ? `<span class="bar"><span style="left:0;width:${clamp(hum, 0, 100)}%;background:#26C6DA;box-shadow:0 0 8px rgba(38,198,218,.5)"></span></span>` : ''}</button>`;
    }
    // Odadaki ışık/perde dışındaki cihazlar
    _roomDevItems(d, r) {
      const S = d.S;
      const skip = new Set([r.clim, r.temp, r.hum].filter(Boolean));
      const out = [];
      for (const i of r.all) {
        const s = S[i], dom = i.slice(0, i.indexOf('.')), dc = s && s.attributes.device_class;
        if (!s || skip.has(i) || d.usedApp.has(i) || ['light', 'cover', 'camera', 'media_player', 'vacuum', 'scene', 'event'].includes(dom)) continue;
        let txt = null, icon = I.plug, act = null, active = false, alert = false;
        const on = s.state === 'on';
        if (['switch', 'input_boolean', 'fan', 'humidifier', 'siren'].includes(dom)) {
          txt = on ? 'Açık' + (dom === 'fan' && isNum(s.attributes.percentage) ? ' · %' + Math.round(s.attributes.percentage) : '') : 'Kapalı';
          icon = dom === 'fan' ? I.fan : dom === 'humidifier' ? I.drop : I.plug; act = 'toggle'; active = on;
        } else if (dom === 'lock') {
          txt = { locked: 'Kilitli', unlocked: 'Kilitsiz', jammed: 'Sıkıştı!', locking: 'Kilitleniyor', unlocking: 'Açılıyor', open: 'Açık' }[s.state] || s.state;
          icon = s.state === 'locked' ? I.lock : I.unlock; act = 'lock'; alert = s.state === 'jammed';
        } else if (dom === 'climate') {
          txt = (HVAC[s.state] ? HVAC[s.state][0] : s.state) + (isNum(s.attributes.current_temperature) ? ' · ' + f1(s.attributes.current_temperature) + '°' : '');
          icon = I.therm; active = s.state !== 'off';
        } else if (dom === 'vacuum') {
          txt = { cleaning: 'Temizliyor', docked: 'İstasyonda', returning: 'Dönüyor', idle: 'Boşta', paused: 'Duraklatıldı', error: 'Hata' }[s.state] || s.state;
          icon = I.fan; active = s.state === 'cleaning'; alert = s.state === 'error';
        } else if (dom === 'water_heater' || dom === 'valve') {
          txt = { on: 'Açık', off: 'Kapalı', open: 'Açık', closed: 'Kapalı', eco: 'Eko' }[s.state] || s.state; icon = dom === 'valve' ? I.drop : I.flame; active = !['off', 'closed'].includes(s.state);
        } else if (dom === 'binary_sensor') {
          if (['connectivity', 'update', 'battery', 'battery_charging', 'problem', 'running', 'power', 'plug', 'tamper', 'light', 'sound', 'vibration'].includes(dc)) continue;
          if (['door', 'window', 'opening', 'garage_door'].includes(dc)) { txt = on ? 'Açık' : 'Kapalı'; icon = dc === 'window' ? I.window : I.door; active = on; }
          else if (dc === 'moisture') { txt = on ? 'SU VAR!' : 'Kuru'; icon = I.drop; alert = on; }
          else if (['motion', 'occupancy', 'presence'].includes(dc)) { txt = on ? 'Hareket var' : 'Hareket yok'; icon = I.wind; active = on; }
          else if (['smoke', 'gas', 'carbon_monoxide', 'safety', 'heat'].includes(dc)) { txt = on ? 'ALGILANDI!' : 'Normal'; icon = I.smoke; alert = on; }
          else continue;
        } else if (dom === 'sensor') {
          if (!['power', 'pm25', 'carbon_dioxide', 'illuminance', 'volatile_organic_compounds', 'aqi', 'temperature', 'humidity'].includes(dc) || !isNum(s.state)) continue;
          txt = fN(s.state, dc === 'power' ? 0 : 1) + ' ' + (s.attributes.unit_of_measurement || '');
          icon = dc === 'power' ? I.flash : dc === 'temperature' ? I.therm : dc === 'humidity' ? I.drop : I.wind;
          active = dc === 'power' && Number(s.state) > 5;
        } else continue;
        if (NA.includes(s.state)) { txt = 'Bağlantı yok'; active = false; alert = false; }
        const name = String(s.attributes.friendly_name || i);
        out.push({ id: i, name, txt, icon, act, active, alert, order: act ? 0 : dom === 'sensor' ? 2 : 1 });
      }
      return out.sort((a, b) => a.order - b.order);
    }
    _cRoomDevices(d, items) {
      if (!items.length) return '';
      return `<div class="card" style="gap:10px"><div class="lbl"><span>Cihazlar</span><span>${items.length}</span></div><div class="list">${items.slice(0, 16).map((x) => {
        const c = x.alert ? '#FF5252' : x.active ? '#2EE59D' : 'var(--faint)';
        return `<button class="li" data-a="${x.act || 'more'}" data-id="${x.id}">${svg(x.icon, x.active ? 'var(--tx)' : 'var(--sub)', 17)}<span class="n">${esc(x.name)}</span>
          <span class="v" style="${x.alert ? 'color:#FF8A8A' : ''}">${esc(x.txt)}</span><span class="led" style="width:9px;height:9px;background:${c};box-shadow:${x.active || x.alert ? '0 0 8px ' + c : 'none'}"></span></button>`;
      }).join('')}</div></div>`;
    }

    // ───────────── sayfalar ─────────────
    _p_genel(d) {
      const C = {
        clock: this._cClock(d, true), sun: this._cSun(d), people: this._cPeople(d),
        clim: d.climates[0] ? this._cClimate(d, d.climates[0]) : '', rooms: this._cRooms(d),
        flow: this._cFlow(d), gauge: this._cGauge(d), cam: this._cCamera(d), sec: this._cSecurity(d, 6),
        media: this._cMedia(d), lights: this._cLights(d), covers: this._cCovers(d, 6),
        hr: this._cHourly(d), cal: this._cCalendar(d), todo: this._cTodo(d), rtn: this._cRoutines(d),
        week: this._cWeek(d), net: this._cNet(d), app: this._cAppliances(d, d.appliances, [], null)
      };
      d.vacuums.forEach((v) => { C['vac-' + v] = this._cVacuum(d, v); });
      const vk = d.vacuums.map((v) => 'vac-' + v);
      const k = (...keys) => keys.map((x) => [x, C[x]]);
      // Masaüstü (4 sütun): tasarlanmış düzen + alt şerit
      if (this._n === 4) {
        const cols = [k('clock', 'hr', 'sun', 'people'), k('clim', 'rooms', 'rtn', 'cal'), k('flow', 'gauge', 'week', 'app', ...vk), k('cam', 'sec', 'todo', 'net')];
        const filled = cols.filter((c) => c.some((x) => x[1])).length;
        if (filled === 4) return this._grid(cols, k('media', 'lights', 'covers'));
      }
      // Diğer boyutlar: önem sırasına göre boşluksuz yerleşim (telefonda bu sırayla alt alta)
      return this._flow('genel', k('clock', 'hr', 'cal', 'clim', 'rtn', 'rooms', 'sec', 'cam', 'todo', 'app', ...vk, 'lights', 'media', 'covers', 'week', 'gauge', 'flow', 'net', 'people', 'sun'));
    }
    _p_isiklar(d) {
      const S = d.S;
      const cards = [['scn', this._cLights(d, true)]];
      d.rooms.forEach((r) => { if (r.lights.length || r.switches.length) cards.push(['ar-' + r.id, this._cArea(d, r.name, r.lights, r.switches)]); });
      const assigned = new Set(d.rooms.flatMap((r) => r.lights.concat(r.switches)));
      const restL = d.lights.filter((i) => !assigned.has(i)), restS = d.switches.filter((i) => !assigned.has(i) && S[i]);
      if (restL.length || restS.length) cards.push(['ar-diger', this._cArea(d, 'Diğer', restL, restS)]);
      cards.push(['cov', this._cCovers(d, 99)]);
      return this._flow('p-' + (this._sec || 'genel'), cards);
    }
    _p_iklim(d) {
      const cards = [['clock', this._cClock(d, false)]];
      d.climates.forEach((c) => cards.push(['cl-' + c, this._cClimate(d, c)]));
      cards.push(['rooms', this._cRooms(d)]);
      cards.push(['sens', this._cClimSensors(d)]);
      return this._flow('p-' + (this._sec || 'genel'), cards);
    }
    _p_guvenlik(d) {
      const cards = [['sec', this._cSecurity(d, 99)]];
      d.cameras.forEach((c) => cards.push(['cm-' + c, this._cCamSingle(d, c)]));
      return this._flow('p-' + (this._sec || 'genel'), cards);
    }
    _p_enerji(d) {
      const fl = this._flowData(d);
      const hasFlow = fl.solar != null || fl.grid != null || fl.bat != null;
      return this._flow('enerji', [['gauge', this._cGauge(d)], ['week', this._cWeek(d)], ['flow', hasFlow ? this._cFlow(d, true) : ''], ['app', this._cAppliances(d, d.appliances, [], null)], ['dev', this._cDevices(d, 99)]]);
    }
    _p_medya(d) {
      const S = d.S;
      const ps = d.players.filter((i) => S[i] && S[i].state !== 'unavailable');
      return this._flow('medya', ps.map((p) => ['mp-' + p, this._cPlayer(d, p)]));
    }
    _p_sistem(d) {
      return this._flow('sistem', [['health', this._cHealth(d)], ['net', this._cNet(d)], ['upd', this._cUpdates(d)], ['bat', this._cBatteries(d)], ['unav', this._cUnavailable(d)]]);
    }
    _spread(cards, n) {
      const cols = Array.from({ length: n }, () => []);
      cards.filter((c) => c[1]).forEach((c, i) => cols[i % n].push(c));
      return cols;
    }

    // ───────────── kartlar ─────────────
    _cClock(d, withTime) {
      const S = d.S, now = new Date();
      const w = d.weather && S[d.weather];
      const cond = w ? (COND[w.state] || [w.state, I.cloud, '#B0BEC5']) : null;
      const at = w ? w.attributes : {};
      const tu = at.temperature_unit || '°';
      let fc = this._forecast;
      if ((!fc || !fc.length) && at.forecast) fc = at.forecast;
      fc = (fc || []).filter((x) => x && isNum(x.temperature) && x.datetime).slice(0, 5);
      let rows = '';
      if (fc.length) {
        const lo = Math.min(...fc.map((x) => isNum(x.templow) ? x.templow : x.temperature)), hi = Math.max(...fc.map((x) => x.temperature));
        const span = Math.max(1, hi - lo);
        rows = fc.map((x, i) => {
          const c = COND[x.condition] || [x.condition, I.cloud, '#B0BEC5'];
          const tl = isNum(x.templow) ? Number(x.templow) : Number(x.temperature);
          const dt = new Date(x.datetime);
          const day = i === 0 && dt.toDateString() === now.toDateString() ? 'Bugün' : DAYS_S[dt.getDay()];
          return `<div class="fc"><span style="color:var(--sub2);font-weight:500">${day}</span>${svg(c[1], c[2], 20)}
            <span style="color:var(--sub);text-align:right">${Math.round(tl)}°</span>
            <span class="bar"><span style="left:${((tl - lo) / span * 100).toFixed(1)}%;width:${Math.max(4, (x.temperature - tl) / span * 100).toFixed(1)}%;background:linear-gradient(90deg,#4F8CFF,#FFC107,#FF7043)"></span></span>
            <span style="font-weight:600">${Math.round(x.temperature)}°</span></div>`;
        }).join('');
      }
      const det = w ? [at.apparent_temperature != null ? 'Hissedilen ' + Math.round(at.apparent_temperature) + '°' : '', at.humidity != null ? 'Nem %' + Math.round(at.humidity) : '', at.wind_speed != null ? Math.round(at.wind_speed) + ' ' + (at.wind_speed_unit || 'km/s') : ''].filter(Boolean).join(' · ') : '';
      if (!withTime && !w) return '';
      const timeBlock = withTime ? `<div class="clock">
          ${cond ? `<span style="filter:drop-shadow(0 0 8px ${rgba(cond[2], 0.5)})">${svg(cond[1], cond[2], 58, 1.6)}</span>` : ''}
          <span style="display:flex;flex-direction:column;align-items:flex-end;flex:1">
            <span class="num t">${pad(now.getHours())}:${pad(now.getMinutes())}</span>
            <span style="font-size:14px;color:var(--sub2);margin-top:6px">${now.getDate()} ${MONTHS[now.getMonth()]} ${now.getFullYear()}, ${DAYS[now.getDay()]}</span>
          </span></div>` : `<div class="lbl"><span>Hava durumu</span><span>${esc(w.attributes.friendly_name || '')}</span></div>
          <div class="clock">${svg(cond[1], cond[2], 52, 1.6)}<span class="num" style="font-size:56px;flex:1;text-align:right">${isNum(at.temperature) ? Math.round(at.temperature) : '—'}${esc(tu)}</span></div>`;
      return `<div class="card" style="padding:18px 20px;gap:16px">${timeBlock}
        ${w ? `<button data-a="more" data-id="${d.weather}" style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;border-top:1px solid var(--w06);padding-top:12px;flex-wrap:wrap">
          <span style="font-size:15px;font-weight:600">${esc(cond[0])}${withTime && isNum(at.temperature) ? ', ' + Math.round(at.temperature) + esc(tu) : ''}</span><span class="sub">${esc(det)}</span></button>` : ''}
        ${rows ? `<div style="display:flex;flex-direction:column;gap:9px">${rows}</div>` : ''}</div>`;
    }

    _cSun(d) {
      if (!d.sun) return '';
      const at = d.S[d.sun].attributes;
      if (!at.next_rising || !at.next_setting) return '';
      const hod = (iso) => { const t = new Date(iso); return t.getHours() + t.getMinutes() / 60; };
      const fmt = (h) => { const m = Math.round(h * 60) % 1440; return pad(Math.floor(m / 60)) + ':' + pad(m % 60); };
      const rise = hod(at.next_rising), set = hod(at.next_setting);
      if (set <= rise) return '';
      const now = new Date(), hNow = now.getHours() + now.getMinutes() / 60;
      const f = (hNow - rise) / (set - rise);
      const X = (t) => 20 + t * 260, Y = (t) => 84 - 62 * Math.sin(Math.PI * t);
      const curve = (a, b) => { let s = ''; for (let i = 0; i <= 40; i++) { const t = a + (b - a) * i / 40; s += (i ? 'L' : 'M') + X(t).toFixed(1) + ' ' + Y(t).toFixed(1); } return s; };
      const fc = clamp(f, 0, 1), ts = clamp(f, -0.12, 1.12), up = f >= 0 && f <= 1;
      const mins = (h) => { const m = Math.round(h * 60); return Math.floor(m / 60) + ' sa ' + (m % 60) + ' dk'; };
      const left = up ? 'Gün batımına ' + mins(set - hNow) : 'Gün doğumuna ' + mins(f > 1 ? 24 - hNow + rise : rise - hNow);
      const sc = up ? '#FFC107' : '#5A6478';
      return `<div class="card" style="gap:6px"><div class="lbl"><span>Güneş</span><span>${left}</span></div>
        <svg width="100%" height="120" viewBox="0 0 300 120" role="img" aria-label="Güneşin konumu">
          ${fc > 0 ? `<path d="${curve(0, fc)} L${X(fc).toFixed(1)} 84 L20 84 Z" fill="#FFC107" fill-opacity="0.12"/>` : ''}
          <path d="${curve(-0.12, 1.12)}" fill="none" style="stroke:var(--ln)" stroke-width="2" stroke-dasharray="4 5"/>
          ${fc > 0 ? `<path d="${curve(0, fc)}" fill="none" stroke="#FFC107" stroke-width="3" stroke-linecap="round"/>` : ''}
          <line x1="8" y1="84" x2="292" y2="84" style="stroke:var(--ln2)" stroke-width="1.5"/>
          <circle cx="${X(ts).toFixed(1)}" cy="${Y(ts).toFixed(1)}" r="9" fill="${sc}" style="filter:drop-shadow(0 0 10px ${sc})"/>
        </svg>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);font-size:12px;color:var(--sub);text-align:center">
          <span><b class="num" style="display:block;font-size:17px;color:var(--tx)">${fmt(rise)}</b>Gün doğumu</span>
          <span><b class="num" style="display:block;font-size:17px;color:var(--tx)">${fmt((rise + set) / 2)}</b>Öğle</span>
          <span><b class="num" style="display:block;font-size:17px;color:var(--tx)">${fmt(set)}</b>Gün batımı</span>
        </div></div>`;
    }

    _cPeople(d) {
      const S = d.S;
      const ps = d.people.filter((i) => S[i]);
      if (!ps.length) return '';
      const cols = ['#4F8CFF', '#FF9F43', '#B388FF', '#4DD0E1', '#8BE28F'];
      return `<div class="card" style="gap:14px"><div class="lbl"><span>Ev halkı</span><span>${ps.filter((i) => S[i].state === 'home').length}/${ps.length} evde</span></div>
        ${ps.map((i, n) => {
          const s = S[i], home = s.state === 'home', away = s.state === 'not_home';
          const name = s.attributes.friendly_name || i;
          const where = home ? 'EVDE' : away ? 'DIŞARIDA' : s.state === 'unknown' ? 'BİLİNMİYOR' : String(s.state).toLocaleUpperCase('tr');
          const ring = home ? '#2EE59D' : 'var(--faint)';
          const pic = s.attributes.entity_picture;
          const ini = name.split(/\s+/).map((x) => x[0]).join('').slice(0, 2).toLocaleUpperCase('tr');
          return `<button class="person" data-a="more" data-id="${i}">
            <span class="ava" style="border-color:${ring};box-shadow:${home ? '0 0 12px rgba(46,229,157,.55)' : 'none'}">${pic ? `<img src="${esc(pic)}" alt="">` : `<span style="background:${cols[n % cols.length]}">${esc(ini)}</span>`}</span>
            <span style="display:flex;flex-direction:column;gap:2px;flex:1;min-width:0"><span style="font-size:16px;font-weight:600">${esc(name)}</span><span class="sub">${home ? since(s.last_changed) + ' evde' : ago(s.last_changed) + ' ayrıldı'}</span></span>
            <span class="pill" style="height:28px;padding:0 12px;border-radius:14px;background:${home ? 'rgba(46,229,157,.15)' : 'var(--w06)'};color:${home ? '#5CF0B4' : 'var(--sub2)'}">${esc(where)}</span>
          </button>`;
        }).join('')}</div>`;
    }

    _cClimate(d, id) {
      const s = d.S[id];
      if (!s) return '';
      const at = s.attributes;
      const p = this._pending[id] && this._pending[id].until > Date.now() ? this._pending[id] : {};
      const mode = s.state;
      const hm = HVAC[mode] || ['', I.auto, '#2ED3B7'];
      const col = s.state === 'unavailable' ? '#5A6478' : hm[2];
      const min = at.min_temp != null ? Number(at.min_temp) : 7, max = at.max_temp != null ? Number(at.max_temp) : 35;
      let target = p.t != null ? p.t : at.temperature, spText;
      if (target != null) spText = f1(target);
      else if (at.target_temp_low != null) { const lo = p.lo != null ? p.lo : at.target_temp_low, hi = p.hi != null ? p.hi : at.target_temp_high; target = (Number(lo) + Number(hi)) / 2; spText = `<span style="font-size:40px">${f1(lo)}–${f1(hi)}</span>`; }
      else spText = '—';
      const frac = target != null ? clamp((target - min) / (max - min), 0, 1) : 0;
      const va = -135 + 270 * frac, off = mode === 'off';
      const CX = 125, CY = 112;
      let ticks = '';
      for (let i = 0; i <= 35; i++) { const a = -135 + 270 * i / 35; ticks += tickLine(CX, CY, 100, 108, a, !off && a <= va ? col : 'var(--ln)'); }
      const k = pt(CX, CY, 84, va);
      const action = HVAC_ACTION[at.hvac_action] || (hm[0] ? hm[0].toLocaleUpperCase('tr') : String(mode).toLocaleUpperCase('tr'));
      const modes = (at.hvac_modes || []).filter((m) => HVAC[m]).slice(0, 5);
      const unit = (this._hass.config && this._hass.config.unit_system && this._hass.config.unit_system.temperature) || '°C';
      return `<div class="card" style="align-items:stretch;gap:10px">
        <div class="lbl"><button data-a="more" data-id="${id}" style="letter-spacing:.14em">${esc(at.friendly_name || id)}</button><span style="color:${col}">${esc(hm[0] ? hm[0].toLocaleUpperCase('tr') : mode)}</span></div>
        <div class="dial">
          <svg width="250" height="212" viewBox="0 0 250 212" aria-hidden="true">${ticks}
            <path d="${arc(CX, CY, 84, -135, 135)}" fill="none" style="stroke:var(--trk)" stroke-width="16" stroke-linecap="round"/>
            ${!off && target != null ? `<path d="${arc(CX, CY, 84, -135, Math.max(va, -134))}" fill="none" stroke="${col}" stroke-width="16" stroke-linecap="round" style="filter:drop-shadow(0 0 10px ${col})"/>
            <circle cx="${k[0].toFixed(1)}" cy="${k[1].toFixed(1)}" r="11" fill="#F5F7FA" stroke="${col}" stroke-width="4"/>` : ''}
          </svg>
          <div class="mid">
            <span style="font-size:13px;font-weight:600;color:${col};letter-spacing:.08em">${esc(action)}</span>
            <span class="num" style="font-size:64px">${spText}<span style="font-size:24px;vertical-align:top;margin-left:2px">${target != null && at.temperature != null ? esc(unit) : ''}</span></span>
            ${at.current_temperature != null ? `<span style="display:flex;align-items:center;gap:4px;font-size:14px;color:var(--sub2)">${svg(I.therm, 'var(--sub2)', 14, 2.2)}Şu an ${f1(at.current_temperature)}°</span>` : ''}
          </div>
          <button class="rb" style="left:58px" data-a="clim-step" data-id="${id}" data-v="-1" aria-label="Sıcaklığı düşür">−</button>
          <button class="rb" style="right:58px" data-a="clim-step" data-id="${id}" data-v="1" aria-label="Sıcaklığı artır">+</button>
        </div>
        ${modes.length ? `<div class="modes" style="grid-template-columns:repeat(${modes.length},minmax(0,1fr))">${modes.map((m) => {
          const h = HVAC[m], on = m === mode, c = m === 'off' ? 'var(--sub2)' : h[2];
          return `<button class="mb" data-a="clim-mode" data-id="${id}" data-v="${m}" style="${on ? `background:${rgba(c, 0.16)};color:${c};border-color:${c};box-shadow:0 0 12px ${rgba(c, 0.35)}` : ''}">${svg(h[1], on ? c : 'var(--sub2)', 18)}${h[0]}</button>`;
        }).join('')}</div>` : ''}
      </div>`;
    }

    _cRooms(d) {
      const S = d.S;
      const rooms = d.rooms.filter((r) => r.temp || r.clim || r.hum || r.lights.length);
      if (!rooms.length) return '';
      const temps = rooms.map((r) => r.temp && S[r.temp] && isNum(S[r.temp].state) ? Number(S[r.temp].state) : r.clim && S[r.clim] && isNum(S[r.clim].attributes.current_temperature) ? Number(S[r.clim].attributes.current_temperature) : null);
      const valid = temps.filter((t) => t != null);
      const avg = valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null;
      const w = d.weather && S[d.weather];
      return `<div class="card"><div class="lbl"><span>Oda iklimi</span><span style="display:flex;gap:6px">
          ${w && isNum(w.attributes.temperature) ? `<span class="pill" style="background:rgba(255,159,67,.16);color:#FFB36B">Dış ${f1(w.attributes.temperature)}°</span>` : ''}
          ${avg != null ? `<span class="pill" style="background:rgba(255,82,82,.16);color:#FF8A8A">İç ${f1(avg)}°</span>` : ''}</span></div>
        <div class="rooms">${rooms.map((r, n) => {
          const t = temps[n];
          const [bg, fg] = roomColor(t);
          const hum = r.hum && S[r.hum] && isNum(S[r.hum].state) ? Math.round(Number(S[r.hum].state)) : null;
          const on = r.lights.filter((i) => S[i] && S[i].state === 'on').length;
          const icon = r.icon && window.customElements && customElements.get('ha-icon') ? `<ha-icon icon="${esc(r.icon)}" style="--mdc-icon-size:22px;color:${fg}"></ha-icon>` : svg(roomIcon(r.name), fg, 22);
          return `<button class="room" data-a="room" data-id="${esc(r.id)}" style="background:${bg};color:${fg}" aria-label="${esc(r.name)}${r.lights.length ? ' ışıklarını aç/kapat' : ''}">
            <span class="row">${icon}<span style="display:flex;flex-direction:column;align-items:flex-end">
              <span class="num" style="font-size:24px;font-weight:700">${t != null ? f1(t) + '°' : '—'}</span>
              ${hum != null ? `<span style="font-size:12px;font-weight:600;opacity:.75">%${hum} nem</span>` : ''}</span></span>
            <span class="row" style="align-items:flex-end"><span style="display:flex;flex-direction:column;min-width:0"><span class="nm">${esc(r.name)}</span>
              <span style="font-size:11px;font-weight:600;opacity:.7">${r.lights.length ? (on ? on + ' ışık açık' : 'Işıklar kapalı') : 'Sensör'}</span></span>
              ${r.lights.length ? `<span class="bulb" style="background:${on ? '#1A1C20' : 'rgba(0,0,0,.1)'}">${svg(I.bulb, on ? '#FFC107' : fg, 14, 2.4)}</span>` : ''}</span>
          </button>`;
        }).join('')}</div></div>`;
    }

    _cClimSensors(d, room) {
      const S = d.S;
      const inRoom = new Set(d.rooms.flatMap((r) => [r.temp, r.hum]).filter(Boolean));
      const list = d.dom('sensor').filter((i) => ['temperature', 'humidity', 'pm25', 'carbon_dioxide', 'pressure', 'illuminance', 'aqi', 'volatile_organic_compounds'].includes(d.dc(i)) && isNum(S[i].state)
        && (room ? d.areaOf(i) === room.id && i !== room.temp && i !== room.hum : !inRoom.has(i)));
      if (!list.length) return '';
      return `<div class="card"><div class="lbl"><span>${room ? 'Sensörler' : 'Diğer sensörler'}</span><span>${list.length}</span></div><div class="list">${list.slice(0, 20).map((i) => {
        const s = S[i];
        const icon = d.dc(i) === 'humidity' ? I.drop : d.dc(i) === 'temperature' ? I.therm : I.wind;
        return `<button class="li" data-a="more" data-id="${i}">${svg(icon, 'var(--sub)', 16)}<span class="n">${esc(s.attributes.friendly_name || i)}</span><span class="v">${fN(s.state, 1)} ${esc(s.attributes.unit_of_measurement || '')}</span></button>`;
      }).join('')}</div></div>`;
    }

    _flowData(d) {
      const S = d.S, val = (id) => id && S[id] && isNum(S[id].state) ? d.toW(id) : null;
      const inv = (v, flag) => v == null ? null : flag ? -v : v;
      const solar = val(d.flow.solar), grid = inv(val(d.flow.grid), this._config.invert_grid), bat = inv(val(d.flow.battery), this._config.invert_battery);
      const soc = d.flow.soc && S[d.flow.soc] && isNum(S[d.flow.soc].state) ? Number(S[d.flow.soc].state) : null;
      const main = val(d.mainPower);
      const home = (solar != null || grid != null || bat != null) ? Math.max(0, (solar || 0) + (grid || 0) + (bat || 0)) : main;
      return { solar, grid, bat, soc, home, main };
    }
    _w(v) { if (v == null) return '—'; const a = Math.abs(v); return a >= 1000 ? fN(a / 1000, 2) + ' kW' : f0(a) + ' W'; }

    _cFlow(d, forcePage) {
      const fl = this._flowData(d);
      if (fl.solar == null && fl.grid == null && fl.bat == null) return this._cDevices(d, forcePage ? 99 : 6);
      const nodes = [], lines = [];
      const node = (x, y, c, icon, v, label, lx, ly, anchor, more) => nodes.push(`<g ${more ? `data-a="more" data-id="${more}" style="cursor:pointer"` : ''}>
          <circle cx="${x}" cy="${y}" r="36" stroke="${c}" stroke-width="3" style="fill:var(--card2);filter:drop-shadow(0 0 8px ${rgba(c, 0.55)})"/>
          <path d="${icon}" transform="translate(${x - 10} ${y - 22}) scale(0.85)" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
          <text x="${x}" y="${y + 18}" text-anchor="middle" style="fill:var(--tx)" font-size="13" font-weight="700" font-family="Barlow,sans-serif">${esc(v)}</text>
          <text x="${lx}" y="${ly}" text-anchor="${anchor}" style="fill:var(--sub)" font-size="12" font-weight="600" font-family="Barlow,sans-serif">${esc(label)}</text></g>`);
      const line = (path, c, w, rev) => {
        const active = w != null && Math.abs(w) > 5;
        const dur = clamp(4 - Math.abs(w || 0) / 800, 0.8, 4).toFixed(1);
        const p = rev ? path.rev : path.fwd;
        lines.push(`<path d="${p}" fill="none" stroke="${c}" stroke-opacity="${active ? 0.35 : 0.12}" stroke-width="3"/>` + (active ? [0, 0.5].map((o) => `<circle r="4.5" fill="${c}" style="filter:drop-shadow(0 0 5px ${c})"><animateMotion dur="${dur}s" begin="${(o * dur).toFixed(2)}s" repeatCount="indefinite" path="${p}"/></circle>`).join('') : ''));
      };
      const P = {
        sh: { fwd: 'M160 80 Q160 128 240 128', rev: 'M240 128 Q160 128 160 80' },
        sb: { fwd: 'M160 80 L160 174', rev: 'M160 174 L160 80' },
        gh: { fwd: 'M80 128 L240 128', rev: 'M240 128 L80 128' },
        bh: { fwd: 'M196 210 Q262 210 270 164', rev: 'M270 164 Q262 210 196 210' }
      };
      if (fl.solar != null) { line(P.sh, '#FFC107', fl.solar); }
      if (fl.solar != null && fl.bat != null) line(P.sb, '#FFC107', fl.bat < 0 ? -fl.bat : 0);
      if (fl.grid != null) line(P.gh, fl.grid >= 0 ? '#4F8CFF' : '#2EE59D', fl.grid, fl.grid < 0);
      if (fl.bat != null) line(P.bh, '#2EE59D', fl.bat > 0 ? fl.bat : 0);
      if (fl.solar != null) node(160, 44, '#FFC107', I.solar, this._w(fl.solar), 'Güneş', 206, 22, 'start', d.flow.solar);
      if (fl.grid != null) node(44, 128, '#4F8CFF', I.grid, this._w(fl.grid), fl.grid < 0 ? 'Şebekeye' : 'Şebeke', 44, 182, 'middle', d.flow.grid);
      node(276, 128, '#26C6DA', I.home, this._w(fl.home), 'Ev', 276, 182, 'middle', d.mainPower);
      if (fl.bat != null) node(160, 210, '#2EE59D', I.battery, fl.soc != null ? '%' + Math.round(fl.soc) : this._w(fl.bat), 'Batarya ' + (fl.bat < 0 ? '+' : fl.bat > 0 ? '−' : '') + this._w(fl.bat), 206, 240, 'start', d.flow.battery);
      return `<div class="card" style="gap:6px"><div class="lbl"><span>Enerji akışı</span><span style="color:#2EE59D">CANLI</span></div>
        <svg width="100%" height="250" viewBox="0 0 320 250" role="img" aria-label="Enerji akışı">${lines.join('')}${nodes.join('')}</svg></div>`;
    }

    _cDevices(d, limit, f, roomName) {
      const S = d.S;
      const list = d.power.filter((i) => (f ? f(i) : i !== d.mainPower)).map((i) => [i, d.toW(i)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
      if (!list.length) return '';
      const max = list[0][1];
      const cols = ['#FF8A3D', '#FFC107', '#26C6DA', '#B388FF', '#4F8CFF', '#2EE59D'];
      return `<div class="card"><div class="lbl"><span>${roomName ? 'Anlık tüketim' : 'En çok tüketenler'}</span><span>${roomName ? this._w(list.reduce((a, x) => a + x[1], 0)) + ' toplam' : list.length + ' cihaz'}</span></div>
        ${list.slice(0, limit).map(([i, w], n) => `<button class="devrow" data-a="more" data-id="${i}"><span class="h"><span>${esc(S[i].attributes.friendly_name || i)}</span><b class="num" style="font-size:16px">${this._w(w)}</b></span>
          <span class="bar"><span style="left:0;width:${(w / max * 100).toFixed(1)}%;background:${cols[n % cols.length]};box-shadow:0 0 8px ${rgba(cols[n % cols.length], 0.5)}"></span></span></button>`).join('')}</div>`;
    }

    _cGauge(d) {
      const fl = this._flowData(d);
      const w = fl.home != null ? fl.home : fl.main;
      const st = this._estats;
      if (w == null && !st) return '';
      const maxW = Number(this._config.max_power) || Math.max(3000, Math.ceil((w || 0) / 1000) * 1000);
      let gauge = '';
      if (w != null) {
        const ga = -90 + 180 * clamp(w / maxW, 0, 1);
        let ticks = '';
        for (let i = 0; i <= 20; i++) { const a = -90 + 180 * i / 20; ticks += tickLine(130, 132, 112, i % 5 === 0 ? 124 : 119, a, i % 5 === 0 ? '#5A6478' : 'var(--ln)', i % 5 === 0 ? 2.5 : 1.6); }
        const np = pt(130, 132, 70, ga);
        const sub = fl.grid != null ? (fl.grid >= 0 ? 'Şebekeden ' + this._w(fl.grid) : 'Şebekeye ' + this._w(fl.grid)) : d.mainPower ? esc(d.S[d.mainPower].attributes.friendly_name || '') : '';
        gauge = `<div style="position:relative;width:260px;height:150px;align-self:center">
          <svg width="260" height="150" viewBox="0 0 260 150" aria-hidden="true">
            <defs><linearGradient id="gp-g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2EE59D"/><stop offset=".5" stop-color="#FFC107"/><stop offset="1" stop-color="#FF5252"/></linearGradient></defs>
            ${ticks}
            <path d="${arc(130, 132, 96, -90, 90)}" fill="none" stroke="url(#gp-g)" stroke-opacity=".18" stroke-width="18" stroke-linecap="round"/>
            <path d="${arc(130, 132, 96, -90, Math.max(ga, -89))}" fill="none" stroke="url(#gp-g)" stroke-width="18" stroke-linecap="round"/>
            <line x1="130" y1="132" x2="${np[0].toFixed(1)}" y2="${np[1].toFixed(1)}" stroke="#F5F7FA" stroke-width="4" stroke-linecap="round"/>
            <circle cx="130" cy="132" r="9" fill="#F5F7FA"/>
          </svg>
          <div style="position:absolute;left:0;right:0;bottom:-6px;display:flex;justify-content:space-between;font-size:11px;color:var(--sub);padding:0 8px"><span>0</span><span>${fN(maxW / 1000, 1)} kW</span></div></div>
        <button ${d.mainPower ? `data-a="more" data-id="${d.mainPower}"` : ''} style="display:flex;flex-direction:column;align-items:center;margin-top:-4px;align-self:center">
          <span class="num" style="font-size:46px">${this._w(w)}</span><span class="sub">${sub}</span></button>`;
      }
      let stats = '';
      if (st) {
        const price = Number(this._config.price);
        const cost = st.cost != null ? st.cost : price && st.imp != null ? st.imp * price : null;
        const items = [];
        if (st.solar != null) items.push(['Üretilen', fN(st.solar, 2), 'kWh', I.solar, '#FFC107']);
        items.push(['Tüketilen', fN(st.use, 2), 'kWh', I.home, '#26C6DA']);
        if (st.imp != null) items.push(['Şebekeden', fN(st.imp, 2), 'kWh', I.down, '#4F8CFF']);
        if (st.exp != null) items.push(['Şebekeye verilen', fN(st.exp, 2), 'kWh', I.up, '#2EE59D']);
        if (cost != null) items.push(['Bugünkü maliyet', fN(cost, 2), this._config.currency || '₺', I.cash, '#B39DDB']);
        stats = `<div class="stats">${items.slice(0, 4).map((x) => `<div class="stat"><span style="display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--sub)">${x[0]}${svg(x[3], x[4], 16, 2.2)}</span>
          <span class="num" style="font-size:22px">${x[1]}<span style="font-size:13px;color:var(--sub);margin-left:3px">${esc(x[2])}</span></span></div>`).join('')}</div>`;
      }
      return `<div class="card" style="gap:12px"><div class="lbl"><span>Anlık tüketim</span><span>Bugün</span></div>${gauge}${stats}</div>`;
    }

    _camUrl(s, stream, noBust) {
      const tok = s.attributes.access_token;
      if (!tok) return s.attributes.entity_picture || '';
      if (stream) return `/api/camera_proxy_stream/${s.entity_id}?token=${encodeURIComponent(tok)}`;
      return `/api/camera_proxy/${s.entity_id}?token=${encodeURIComponent(tok)}` + (noBust ? '' : `&t=${Math.floor(Date.now() / 10000)}`);
    }
    _camMotion(d, camId) {
      const S = d.S, a = d.areaOf(camId);
      const m = d.motion.filter((i) => a && d.areaOf(i) === a);
      if (!m.length) return null;
      return m.some((i) => S[i].state === 'on');
    }
    _cCamera(d) {
      const S = d.S;
      const cams = d.cameras.filter((i) => S[i] && S[i].state !== 'unavailable');
      if (!cams.length) return '';
      const main = cams.includes(this._cam) ? this._cam : (this._config.camera && cams.includes(this._config.camera) ? this._config.camera : cams[0]);
      const s = S[main];
      const mo = this._camMotion(d, main);
      const others = cams.filter((i) => i !== main).slice(0, 3);
      const stream = this._config.camera_stream !== false;
      return `<div class="card" style="padding:10px;gap:10px">
        <button class="cam" data-a="more" data-id="${main}" aria-label="${esc(s.attributes.friendly_name || main)} kamerası">
          <img ${stream ? '' : `data-snap="${main}"`} src="${esc(this._camUrl(s, stream, true))}" alt="">
          <span class="ts" data-ts></span>
          <span class="live"><svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true"><circle cx="4" cy="4" r="4" fill="#FF3B30"><animate attributeName="opacity" values="1;0.2;1" dur="1.4s" repeatCount="indefinite"/></circle></svg>CANLI</span>
          <span class="cap"><span>${esc(s.attributes.friendly_name || main)}</span>${mo == null ? '' : `<span style="color:${mo ? '#FFB020' : '#2EE59D'};font-size:12px">${mo ? 'Hareket var' : 'Hareket yok'}</span>`}</span>
        </button>
        ${others.length ? `<div class="thumbs">${others.map((i) => `<button class="thumb" data-a="cam" data-id="${i}" aria-label="${esc(S[i].attributes.friendly_name || i)} kamerasını büyüt"><img data-snap="${i}" src="${esc(this._camUrl(S[i], false, true))}" alt=""><span>${esc(S[i].attributes.friendly_name || i)}</span></button>`).join('')}</div>` : ''}
      </div>`;
    }
    _cCamSingle(d, id) {
      const s = d.S[id];
      if (!s) return '';
      const mo = this._camMotion(d, id);
      return `<div class="card" style="padding:10px"><button class="cam" data-a="more" data-id="${id}">
        <img data-snap="${id}" src="${esc(this._camUrl(s, false, true))}" alt="">
        <span class="cap"><span>${esc(s.attributes.friendly_name || id)}</span>${mo == null ? '' : `<span style="color:${mo ? '#FFB020' : '#2EE59D'};font-size:12px">${mo ? 'Hareket var' : 'Hareket yok'}</span>`}</span></button></div>`;
    }

    _secItems(d) {
      const S = d.S;
      return d.secSensors.filter((i) => S[i]).map((i) => {
        const s = S[i], dom = i.split('.')[0], c = d.dc(i);
        let txt, lvl;
        if (s.state === 'unavailable' || s.state === 'unknown') { txt = 'Bağlantı yok'; lvl = 0; }
        else if (dom === 'lock') { txt = { locked: 'Kilitli', unlocked: 'Kilitsiz', jammed: 'Sıkıştı!', locking: 'Kilitleniyor', unlocking: 'Açılıyor', open: 'Açık', opening: 'Açılıyor' }[s.state] || s.state; lvl = s.state === 'locked' ? 1 : s.state === 'jammed' ? 3 : 2; }
        else if (['smoke', 'gas', 'carbon_monoxide', 'safety'].includes(c)) { txt = s.state === 'on' ? 'ALGILANDI!' : 'Normal'; lvl = s.state === 'on' ? 3 : 1; }
        else if (c === 'moisture') { txt = s.state === 'on' ? 'SU VAR!' : 'Kuru'; lvl = s.state === 'on' ? 3 : 1; }
        else if (c === 'tamper') { txt = s.state === 'on' ? 'Kurcalandı' : 'Normal'; lvl = s.state === 'on' ? 2 : 1; }
        else { txt = s.state === 'on' ? 'Açık' : 'Kapalı'; lvl = s.state === 'on' ? 2 : 1; }
        return { id: i, name: s.attributes.friendly_name || i, txt, lvl, lock: dom === 'lock' };
      }).sort((a, b) => b.lvl - a.lvl || String(a.name).localeCompare(String(b.name), 'tr'));
    }
    _cSecurity(d, limit, only, roomName) {
      const S = d.S;
      const items = this._secItems(d).filter((x) => !only || only.includes(x.id));
      const al = d.alarm && S[d.alarm];
      if (!al && !items.length) return '';
      const alarmLvl = items.some((x) => x.lvl === 3), warnN = items.filter((x) => x.lvl === 2).length;
      let head = '';
      if (al) {
        const st = al.state, armed = st.startsWith('armed'), trig = st === 'triggered';
        const c = trig ? '#FF5252' : armed ? '#2EE59D' : st === 'disarmed' ? 'var(--sub2)' : '#FFB020';
        const sf = al.attributes.supported_features;
        const avail = Object.keys(ALARM).filter((k) => k === 'disarmed' || sf == null ? ['armed_home', 'armed_away', 'armed_night', 'disarmed'].includes(k) : (sf & ALARM[k][2]));
        const title = trig ? 'ALARM!' : armed ? 'KURULU' : st === 'disarmed' ? 'DEVRE DIŞI' : (ALARM_TEXT[st] || st).toLocaleUpperCase('tr');
        head = `<div style="display:flex;align-items:center;gap:16px">
            <button class="alarmring" data-a="more" data-id="${d.alarm}" style="border-color:${c};box-shadow:0 0 18px ${rgba(c, 0.35)},inset 0 0 14px ${rgba(c, 0.35)}" aria-label="Alarm ayrıntıları">${svg(I.shield, c, 30)}</button>
            <span style="display:flex;flex-direction:column;gap:2px"><span class="num" style="font-size:26px;font-weight:700;letter-spacing:.08em;color:${c}">${esc(title)}</span>
            <span class="sub">${esc(ALARM_TEXT[st] || st)} · ${ago(al.last_changed)}</span></span></div>
          <div class="btnrow" style="grid-template-columns:repeat(${avail.length},minmax(0,1fr))">${avail.map((k) => {
            const on = st === k, cc = k === 'disarmed' ? '#FF5252' : '#2EE59D';
            return `<button class="ab" data-a="alarm" data-id="${d.alarm}" data-v="${k}" style="${on ? `background:${rgba(cc, 0.16)};color:${cc};border-color:${cc};box-shadow:0 0 12px ${rgba(cc, 0.35)}` : ''}">${ALARM[k][0]}</button>`;
          }).join('')}</div>`;
      } else {
        const c = alarmLvl ? '#FF5252' : warnN ? '#FFB020' : '#2EE59D';
        head = `<div style="display:flex;align-items:center;gap:16px"><span class="alarmring" style="border-color:${c};box-shadow:0 0 18px ${rgba(c, 0.35)},inset 0 0 14px ${rgba(c, 0.35)}">${svg(alarmLvl ? I.alert : warnN ? I.alert : I.check, c, 30)}</span>
          <span style="display:flex;flex-direction:column;gap:2px"><span class="num" style="font-size:24px;font-weight:700;letter-spacing:.06em;color:${c}">${alarmLvl ? 'ACİL DURUM' : warnN ? 'DİKKAT' : 'HER ŞEY YOLUNDA'}</span>
          <span class="sub">${warnN ? warnN + ' açık kapı, pencere veya kilit' : 'Kapılar kapalı, kilitler kilitli'}</span></span></div>`;
      }
      const shown = items.slice(0, limit);
      const ledC = (l) => l === 3 ? '#FF5252' : l === 2 ? '#FF9F43' : l === 1 ? '#2EE59D' : 'var(--faint)';
      return `<div class="card" style="gap:14px"><div class="lbl"><span>${roomName ? 'Güvenlik · ' + esc(roomName) : 'Güvenlik'}</span><span>${items.length ? items.length + ' sensör' : ''}</span></div>${head}
        ${shown.length ? `<div class="list">${shown.map((x) => `<button class="li" data-a="${x.lock ? 'lock' : 'more'}" data-id="${x.id}" ${x.lock ? `aria-label="${esc(x.name)}: ${x.txt === 'Kilitli' ? 'kilidi aç' : 'kilitle'}"` : ''}>
          <span class="led" style="width:9px;height:9px;background:${ledC(x.lvl)};box-shadow:0 0 8px ${ledC(x.lvl)}"></span>
          ${x.lock ? svg(x.txt === 'Kilitli' ? I.lock : I.unlock, 'var(--sub)', 15) : ''}<span class="n">${esc(x.name)}</span>
          <span class="v" style="color:${x.lvl === 3 ? '#FF8A8A' : x.lvl === 2 ? '#FFB36B' : 'var(--sub2)'}">${esc(x.txt)}</span></button>`).join('')}</div>` : ''}
        ${items.length > shown.length ? `<button class="sub" data-a="nav" data-v="guvenlik" style="text-align:center">+${items.length - shown.length} sensör daha</button>` : ''}
      </div>`;
    }

    _pickPlayer(d) {
      const S = d.S;
      const ps = d.players.filter((i) => S[i] && !['unavailable', 'off', 'standby'].includes(S[i].state));
      return ps.find((i) => S[i].state === 'playing') || ps.find((i) => S[i].state === 'paused') || (this._config.media_main && S[this._config.media_main] ? this._config.media_main : ps[0]);
    }
    _cMedia(d) {
      const id = this._pickPlayer(d);
      if (!id) return '';
      return this._cPlayer(d, id, true);
    }
    _cPlayer(d, id, strip) {
      const s = d.S[id];
      if (!s) return '';
      const at = s.attributes, playing = s.state === 'playing';
      const pic = at.entity_picture;
      const title = at.media_title || (s.state === 'off' ? 'Kapalı' : s.state === 'idle' ? 'Boşta' : 'Bir şey çalmıyor');
      const artist = at.media_artist || at.media_album_name || at.app_name || '';
      const bg = pic ? `background-image:linear-gradient(90deg,rgba(10,12,18,.85),rgba(10,12,18,.35)),url('${esc(pic)}')` : 'background:linear-gradient(135deg,#3B2B7A 0%,#1C5F7A 60%,#1D8A6E 100%)';
      const btn = (svc, icon, label) => `<button class="mbtn" data-a="media" data-id="${id}" data-v="${svc}" aria-label="${label}">${svgFill(icon, 'var(--tx)', 18)}</button>`;
      return `<div class="card" style="padding:16px${strip ? '' : ';gap:14px'}">
        ${strip ? '' : `<div class="lbl"><span>${esc(at.friendly_name || id)}</span><span>${esc(s.state === 'playing' ? 'Çalıyor' : s.state === 'paused' ? 'Duraklatıldı' : s.state === 'off' ? 'Kapalı' : s.state)}</span></div>`}
        <div class="media">
          <div class="mctl">
            <button class="playbig" data-a="media" data-id="${id}" data-v="media_play_pause" aria-label="${playing ? 'Duraklat' : 'Oynat'}">${svgFill(playing ? I.pause : I.play, '#10301A', 26)}</button>
            ${btn('volume_down', I.volDown, 'Sesi kıs')}${btn('volume_up', I.volUp, 'Sesi aç')}${btn('media_previous_track', I.prev, 'Önceki')}${btn('media_next_track', I.next, 'Sonraki')}
          </div>
          <button class="art" data-a="more" data-id="${id}" style="${bg}">
            <span style="display:flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:#D6E4F0;position:relative">${svg(I.speaker, '#D6E4F0', 14)}${esc(at.friendly_name || id)}</span>
            <span style="display:flex;flex-direction:column;position:relative"><span style="font-size:17px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(title)}</span><span style="font-size:13px;color:#C9D8E6">${esc(artist)}</span></span>
            <span style="height:4px;border-radius:2px;background:rgba(255,255,255,.2);overflow:hidden;position:relative"><span data-prog="${id}" style="display:block;height:100%;width:0;background:#fff"></span></span>
          </button>
        </div></div>`;
    }

    _cLights(d, pageMode) {
      const S = d.S;
      const scenes = d.scenes.filter((i) => S[i]).slice(0, pageMode ? 12 : 4);
      let latest = null;
      scenes.forEach((i) => { const t = new Date(S[i].state).getTime(); if (isFinite(t) && Date.now() - t < 8 * 3600 * 1000 && (!latest || t > latest[1])) latest = [i, t]; });
      let dims = [];
      if (!pageMode) {
        dims = d.quickLights || d.lights.filter((i) => S[i].state === 'on').concat(d.lights.filter((i) => S[i].state !== 'on'));
        dims = dims.filter((i) => S[i] && S[i].state !== 'unavailable').slice(0, 3);
      }
      if (!scenes.length && !dims.length) return '';
      const on = d.lights.filter((i) => S[i].state === 'on').length;
      return `<div class="card"><div class="lbl"><span>${pageMode ? 'Sahneler' : 'Aydınlatma'}</span><span>${on}/${d.lights.length} ışık açık</span></div>
        ${scenes.length ? `<div class="scenes">${scenes.map((i, n) => {
          const [c, dark] = SCENE_COLORS[n % SCENE_COLORS.length], act = latest && latest[0] === i;
          const name = S[i].attributes.friendly_name || i;
          return `<button class="scene" data-a="scene" data-id="${i}" title="${esc(name)}" style="background:${act ? c : rgba(c, 0.14)};color:${act ? dark : c};box-shadow:${act ? '0 0 16px ' + rgba(c, 0.6) : 'none'}">${svg(I.star, act ? dark : c, 16, 2.2)}<span style="overflow:hidden;text-overflow:ellipsis">${esc(name)}</span></button>`;
        }).join('')}</div>` : ''}
        ${dims.length ? `<div class="dims">${dims.map((i) => this._dimmer(d, i)).join('')}</div>` : ''}</div>`;
    }
    _dimmer(d, i) {
      const s = d.S[i], on = s.state === 'on';
      const modes = s.attributes.supported_color_modes || [];
      const dimmable = i.startsWith('light.') && (modes.some((m) => m !== 'onoff') || s.attributes.brightness != null);
      const pct = on ? (s.attributes.brightness != null ? Math.round(s.attributes.brightness / 2.55) : 100) : 0;
      const name = s.attributes.friendly_name || i;
      const colorable = i.startsWith('light.') && modes.some((m) => COLOR_MODES.includes(m) || m === 'color_temp');
      const lcol = lightColor(s);
      const dot = colorable ? `<button class="cdot" data-a="color" data-id="${i}" aria-label="${esc(name)} rengi" style="background:${lcol || 'var(--trk)'};${lcol ? `box-shadow:0 0 8px ${lcol}` : ''}"></button>` : '';
      return `<div class="dim" ${colorable ? `data-lp="${i}"` : ''}><span style="display:flex;align-items:center;gap:8px;width:100%">${dot}<button class="h" data-a="toggle" data-id="${i}" aria-label="${esc(name)} aç/kapat"><span>${esc(name)}</span><span data-pct style="color:${on ? 'var(--amb)' : 'var(--sub)'}">${on ? (dimmable ? '%' + pct : 'Açık') : 'Kapalı'}</span></button></span>
        ${dimmable ? `<div class="slider ${on ? '' : 'off'}" data-id="${i}" role="slider" aria-label="${esc(name)} parlaklığı" aria-valuenow="${pct}" style="--p:${pct}%"><span class="fill"></span><span class="knob"></span></div>`
          : `<button data-a="toggle" data-id="${i}" class="ab" style="height:28px;${on ? 'background:rgba(255,193,7,.16);color:var(--amb);border-color:#FFC107' : ''}">${on ? 'Kapat' : 'Aç'}</button>`}</div>`;
    }
    _cArea(d, name, lights, switches) {
      const all = lights.concat(switches).filter((i) => d.S[i]);
      if (!all.length) return '';
      const on = all.filter((i) => d.S[i].state === 'on').length;
      return `<div class="card"><div class="lbl"><span>${esc(name)}</span><span style="color:${on ? 'var(--amb)' : 'var(--sub)'}">${on ? on + ' açık' : 'Hepsi kapalı'}</span></div>
        <div class="dims">${all.map((i) => this._dimmer(d, i)).join('')}</div></div>`;
    }

    _cCovers(d, limit, list) {
      const S = d.S;
      const cs = (list || d.covers).filter((i) => S[i] && S[i].state !== 'unavailable').slice(0, limit);
      if (!cs.length) return '';
      return `<div class="card" style="gap:10px"><div class="lbl"><span>Perdeler</span><span>${cs.length}</span></div><div class="covers">${cs.map((i) => {
        const s = S[i], p = s.attributes.current_position;
        const pos = p != null ? (p >= 100 ? 'Açık' : p <= 0 ? 'Kapalı' : '%' + p) : ({ open: 'Açık', closed: 'Kapalı', opening: 'Açılıyor', closing: 'Kapanıyor' }[s.state] || s.state);
        const isOpen = p != null ? p >= 100 : s.state === 'open', isClosed = p != null ? p <= 0 : s.state === 'closed';
        return `<div><button class="cvn" data-a="more" data-id="${i}" style="width:100%"><span>${esc(s.attributes.friendly_name || i)}</span><span style="color:#B39DDB">${esc(pos)}</span></button>
          <div class="cvb">
            <button data-a="cover" data-id="${i}" data-v="open" aria-label="Aç" style="${isOpen ? 'background:#7EE08A' : ''}">${svg(I.up, isOpen ? '#10301A' : 'var(--tx)', 16, 2.6)}</button>
            <button data-a="cover" data-id="${i}" data-v="stop" aria-label="Durdur"><span style="width:10px;height:10px;border-radius:2px;background:#CE93D8"></span></button>
            <button data-a="cover" data-id="${i}" data-v="close" aria-label="Kapat" style="${isClosed ? 'background:#5AA9FF' : ''}">${svg(I.down, isClosed ? '#08223F' : 'var(--tx)', 16, 2.6)}</button>
          </div></div>`;
      }).join('')}</div></div>`;
    }

    // ───────────── geçmiş ve grafikler ─────────────
    // Son 24 saatin değerleri: önce saatlik istatistik, yoksa ham geçmiş. [[zaman ms, değer], ...]
    _hist(id, attr) {
      if (!id || !this._hass.callWS) return null;
      return this._get('h:' + id + (attr ? ':' + attr : ''), 10 * 60000, async () => {
        const h = this._hass, end = new Date(), start = new Date(end.getTime() - 24 * 3600e3);
        let pts = [];
        if (id.startsWith('sensor.') && !attr) {
          try {
            const r = await h.callWS({ type: 'recorder/statistics_during_period', start_time: start.toISOString(), end_time: end.toISOString(), statistic_ids: [id], period: 'hour', types: ['mean'] });
            pts = ((r && r[id]) || []).map((x) => [tms(x.start), Number(x.mean)]).filter((p) => isFinite(p[0]) && isFinite(p[1]));
          } catch (e) { pts = []; }
        }
        if (pts.length < 3) {
          const r = await h.callWS({ type: 'history/history_during_period', start_time: start.toISOString(), end_time: end.toISOString(), entity_ids: [id], minimal_response: !attr, no_attributes: !attr, significant_changes_only: false });
          pts = ((r && r[id]) || []).map((x) => {
            const t = x.lu != null ? x.lu : (x.last_updated || x.last_changed);
            const v = attr ? (x.a || x.attributes || {})[attr] : (x.s != null ? x.s : x.state);
            return [tms(t), isNum(v) ? Number(v) : NaN];
          }).filter((p) => isFinite(p[0]) && isFinite(p[1]));
          // çok sık değişen sensörler: 15 dakikalık ortalamalara indir
          if (pts.length > 120) {
            const b = {};
            pts.forEach((p) => { const k = Math.floor(p[0] / 900000); (b[k] = b[k] || []).push(p[1]); });
            pts = Object.keys(b).map((k) => [Number(k) * 900000 + 450000, b[k].reduce((a, c) => a + c, 0) / b[k].length]);
          }
        }
        return pts.sort((a, b) => a[0] - b[0]);
      });
    }
    // 24 saatlik çizgi grafik
    _chart(key, pts, cur, color, target, H) {
      H = H || 86;
      const W = 340, t1 = Date.now(), t0 = t1 - 24 * 3600e3;
      const all = pts.filter((p) => p[0] >= t0 - 3600e3).concat(isNum(cur) ? [[t1, Number(cur)]] : []);
      if (all.length < 2) return null;
      const vals = all.map((p) => p[1]).concat(isNum(target) ? [Number(target)] : []);
      let lo = Math.min(...vals), hi = Math.max(...vals);
      const pad_ = Math.max(0.5, (hi - lo) * 0.15); lo -= pad_; hi += pad_;
      const s = series(all, W, H, lo, hi, t0, t1);
      const gid = 'g-' + key.replace(/[^a-z0-9]/gi, '');
      const ty = isNum(target) ? s.sy(Number(target)).toFixed(1) : null;
      const ax = [24, 18, 12, 6].map((hh) => pad(new Date(t1 - hh * 3600e3).getHours())).concat('Şimdi');
      const data = all.map((p) => p[1]);
      return { min: Math.min(...data), max: Math.max(...data), html: `<svg class="chart" height="${H}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Son 24 saat">
        <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity="0.35"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
        ${ty ? `<line x1="0" y1="${ty}" x2="${W}" y2="${ty}" style="stroke:var(--sub)" stroke-width="1" stroke-dasharray="3 4" vector-effect="non-scaling-stroke"/>` : ''}
        <path d="${s.area}" fill="url(#${gid})"/>
        <path d="${s.line}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
      </svg><div class="axis">${ax.map((x) => `<span>${x}</span>`).join('')}</div>` };
    }
    _spark(id) {
      const pts = this._hist(id);
      if (!pts || pts.length < 2) return '';
      const vals = pts.map((p) => p[1]), lo = Math.min(...vals), hi = Math.max(...vals);
      const s = series(pts, 46, 16, lo, hi === lo ? lo + 1 : hi, pts[0][0], pts[pts.length - 1][0]);
      return `<svg class="spark" width="46" height="16" viewBox="0 0 46 16" aria-hidden="true"><path d="${s.line}" fill="none" stroke="#26C6DA" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
    }

    // ───────────── oda iklimi (kompakt + 24 saat grafiği) ─────────────
    _cRoomClim(d, r, t, hum, noModes) {
      const S = d.S, cl = r.clim && S[r.clim];
      if (t == null && hum == null && !cl) return '';
      const at = cl ? cl.attributes : {};
      const p = cl && this._pending[r.clim] && this._pending[r.clim].until > Date.now() ? this._pending[r.clim] : {};
      const target = cl ? (p.t != null ? p.t : at.temperature) : null;
      const hmd = cl ? (HVAC[cl.state] || ['', I.auto, '#2ED3B7']) : null;
      const col = cl ? (cl.state === 'off' || cl.state === 'unavailable' ? 'var(--sub)' : hmd[2]) : '#FF7043';
      const action = cl ? (HVAC_ACTION[at.hvac_action] || String(hmd[0] || cl.state).toLocaleUpperCase('tr')) : 'SENSÖR';
      const src = r.temp || r.clim;
      const pts = this._hist(src, r.temp ? null : 'current_temperature');
      const ch = pts && pts.length ? this._chart('rc' + src, pts, t, cl && cl.state !== 'off' ? col : '#FF7043', target) : null;
      const modes = cl && !noModes ? (at.hvac_modes || []).filter((m) => HVAC[m]).slice(0, 5) : [];
      const title = cl ? (at.friendly_name || r.clim) : 'Sıcaklık';
      return `<div class="card" style="gap:10px">
        <div class="lbl"><button data-a="more" data-id="${src}" style="letter-spacing:.14em;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(('İklim · ' + title).toLocaleUpperCase('tr'))}</button><span style="color:${col}">${esc(action)}</span></div>
        <span style="display:flex;align-items:center;gap:12px">
          <span class="num" style="font-size:60px;line-height:.9">${t != null ? f1(t) + '°' : '—'}</span>
          <span style="display:flex;flex-direction:column;gap:2px;font-size:13px;color:var(--sub);flex:1;min-width:0">
            ${hum != null ? `<span>Nem %${hum}</span>` : ''}
            ${target != null ? `<span>Hedef <b style="color:${col};font-weight:700">${f1(target)}°</b></span>` : ''}</span>
          ${cl && at.temperature != null ? `<button class="sbtn" data-a="clim-step" data-id="${r.clim}" data-v="-1" aria-label="Hedefi düşür">−</button><button class="sbtn" data-a="clim-step" data-id="${r.clim}" data-v="1" aria-label="Hedefi artır">+</button>` : ''}
        </span>
        ${ch ? ch.html + `<span class="sub" style="font-size:12px">Son 24 saat · en düşük ${f1(ch.min)}° · en yüksek ${f1(ch.max)}°</span>` : pts === undefined ? '<span class="sub" style="font-size:12px">Son 24 saat yükleniyor…</span>' : ''}
        ${modes.length > 1 ? `<div class="mchips">${modes.map((m) => {
          const h = HVAC[m], on = m === cl.state, c = m === 'off' ? 'var(--sub2)' : h[2];
          return `<button data-a="clim-mode" data-id="${r.clim}" data-v="${m}" style="${on ? `background:${rgba(c, 0.16)};color:${c};border-color:${c}` : ''}">${svg(h[1], on ? c : 'var(--sub2)', 14)}${h[0]}</button>`;
        }).join('')}</div>` : ''}
      </div>`;
    }

    // ───────────── senaryolar ─────────────
    _cRoutines(d) {
      if (!d.routines.length) return '';
      return `<div class="card"><div class="lbl"><span>Senaryolar</span><span>Tek dokunuş</span></div><div class="rtns">${d.routines.map((r) => {
        const on = this._ran[r.key] && Date.now() - this._ran[r.key] < 4000;
        return `<button class="rtn" data-a="routine" data-id="${r.key}" style="${on ? `background:${rgba(r.color, 0.14)};border-color:${r.color};box-shadow:0 0 16px ${rgba(r.color, 0.45)}` : ''}">
          <span class="ix" style="background:${rgba(r.color, 0.16)}">${svg(r.icon, r.color, 20)}</span>
          <span><b>${esc(r.label)}</b><small>${on ? 'Çalıştırıldı ✓' : esc(r.sub)}</small></span></button>`;
      }).join('')}</div></div>`;
    }

    // ───────────── ev aletleri ─────────────
    _appInfo(d, a) {
      const S = d.S;
      let raw = null, left = null, pct = null, pw = null, main = a.ents[0];
      for (const i of a.ents) {
        const s = S[i];
        if (!s) continue;
        const at = s.attributes, n = lc(i + ' ' + (at.friendly_name || '')), dc = at.device_class, u = at.unit_of_measurement;
        if (i.startsWith('sensor.')) {
          if (dc === 'power' && isNum(s.state)) pw = d.toW(i);
          else if (dc === 'timestamp' && /finish|end|biti[şs]|tamamlan|remain|kalan|complet/.test(n)) { const m = (new Date(s.state).getTime() - Date.now()) / 60000; if (isFinite(m) && m > 0) left = m; }
          else if ((dc === 'duration' || ['min', 'h', 's'].includes(u)) && /kalan|remain|left/.test(n) && isNum(s.state)) { const v = Number(s.state); left = u === 'h' ? v * 60 : u === 's' ? v / 60 : u === 'd' ? v * 1440 : v; }
          else if (u === '%' && /progress|ilerleme|percent/.test(n) && isNum(s.state)) pct = Number(s.state);
          else if (!isNum(s.state) && !NA.includes(s.state) && /durum|state|status|operation|program|phase|a[şs]ama|cycle|job|machine|run/.test(n) && !/door|kap[ıi]|remote|uzaktan|child|[çc]ocuk|lock|kilit|rinse_aid|parlat|salt|tuz/.test(n)) {
            if (raw == null || /operation|durum|status|state/.test(n)) { raw = s.state; main = i; }
          }
        } else if (i.startsWith('binary_sensor.') && (dc === 'running' || /running|[çc]al[ıi][şs][ıi]yor/.test(n)) && raw == null) raw = s.state === 'on' ? 'run' : 'off';
      }
      const key = lc(raw).replace(/[\s-]+/g, '_');
      let running = raw != null ? !APP_IDLE.includes(key) && !/error|hata|fail/.test(key) : pw != null ? pw > 5 : false;
      if (raw == null && left > 0) running = true;
      const err = /error|hata|fail|action_?required/.test(key);
      const txt = raw != null ? (APP_STATE[key] || String(raw).replace(/_/g, ' ').replace(/^./, (c) => c.toLocaleUpperCase('tr'))) : pw != null ? (pw > 5 ? 'Çalışıyor · ' + this._w(pw) : 'Kapalı') : '—';
      if (!running) left = null;
      return { name: a.name, kind: a.kind, txt, left, pct: running ? pct : null, running, err, main, area: d.areaName(a.area) };
    }
    _cAppliances(d, apps, vacs, roomName) {
      const S = d.S;
      const items = apps.map((a) => this._appInfo(d, a));
      const vs = vacs.filter((v) => S[v]);
      if (!items.length && !vs.length) return '';
      const run = items.filter((x) => x.running).length + vs.filter((v) => S[v].state === 'cleaning').length;
      const row = (o) => `<button class="app" data-a="more" data-id="${o.id}">
          <span class="r"><span class="ix" style="background:${rgba(o.color, 0.16)}">${svg(o.icon, o.color, 20)}</span>
            <span class="t"><span>${esc(o.name)}</span><span class="sub" style="font-size:12px">${esc(o.sub)}</span></span>
            <span class="left" style="color:${o.color}">${esc(o.left || '')}</span></span>
          ${o.pct != null ? `<span class="thin"><span style="width:${clamp(o.pct, 0, 100)}%;background:${o.color};box-shadow:0 0 8px ${rgba(o.color, 0.7)}"></span></span>` : ''}</button>`;
      const html = items.map((x) => {
        const c = x.err ? '#FF5252' : x.running ? x.kind[3] : 'var(--sub)';
        return row({ id: x.main, name: x.name, sub: [roomName ? '' : x.area, x.txt].filter(Boolean).join(' · '), left: x.left ? dur(x.left) : x.pct != null ? '%' + Math.round(x.pct) : '', pct: x.pct, color: c, icon: x.kind[2] });
      }).concat(vs.map((v) => {
        const s = S[v], b = s.attributes.battery_level, c = s.state === 'error' ? '#FF5252' : s.state === 'cleaning' ? '#2EE59D' : 'var(--sub)';
        return row({ id: v, name: s.attributes.friendly_name || v, sub: (VAC[s.state] || s.state) + (isNum(b) ? ' · pil %' + Math.round(b) : ''), left: isNum(b) ? '%' + Math.round(b) : '', pct: isNum(b) ? Number(b) : null, color: c, icon: I.robot });
      }));
      let ctl = '';
      if (vs.length === 1) {
        const v = vs[0], cleaning = S[v].state === 'cleaning';
        ctl = `<span style="display:flex;gap:8px"><button class="wbtn" data-a="vac" data-id="${v}" data-v="${cleaning ? 'pause' : 'start'}">${svgFill(cleaning ? I.pause : I.play, 'var(--tx)', 16)}${cleaning ? 'Süpürgeyi durdur' : 'Süpürmeyi başlat'}</button>
          <button class="wbtn" data-a="vac" data-id="${v}" data-v="return_to_base">${svg(I.home, 'var(--tx)', 16, 2.2)}İstasyona gönder</button></span>`;
      }
      return `<div class="card"><div class="lbl"><span>Ev aletleri</span><span>${run ? run + ' çalışıyor' : 'Hepsi boşta'}</span></div>${html.join('')}${ctl}</div>`;
    }
    _cVacuum(d, id) {
      const S = d.S, s = S[id];
      if (!s) return '';
      const at = s.attributes, b = at.battery_level, st = s.state, cleaning = st === 'cleaning';
      const c = st === 'error' ? '#FF5252' : cleaning ? '#2EE59D' : st === 'returning' ? '#FFB020' : 'var(--sub)';
      const fans = (at.fan_speed_list || []).slice(0, 5);
      // oda süpürme: YAML'daki vacuum_rooms ya da adında "süpür" + oda adı geçen scriptler
      const vr = this._config.vacuum_rooms && typeof this._config.vacuum_rooms === 'object' ? Object.entries(this._config.vacuum_rooms).filter((x) => S[x[1]]) : [];
      const auto = d.dom('script').filter((i) => /s[üu]p[üu]r|vacuum|clean|temizl/.test(lc(i + ' ' + (S[i].attributes.friendly_name || '')))).map((i) => {
        const rm = d.rooms.find((r) => lc(S[i].attributes.friendly_name || i).includes(lc(r.name)));
        return rm ? [rm.name, i] : null;
      }).filter(Boolean);
      const rooms = vr.length ? vr : auto;
      return `<div class="card"><div class="lbl"><button data-a="more" data-id="${id}" style="letter-spacing:.14em">${esc(at.friendly_name || id)}</button><span style="color:${c}">${esc((VAC[st] || st).toLocaleUpperCase('tr'))}</span></div>
        <span style="display:flex;align-items:center;gap:14px">
          <span class="ix" style="width:56px;height:56px;border-radius:28px;border:3px solid ${c};box-shadow:0 0 14px ${rgba(c, 0.4)}">${svg(I.robot, c, 26)}</span>
          <span style="flex:1;display:flex;flex-direction:column;gap:6px">${isNum(b) ? `<span class="sub">Pil %${Math.round(b)}${at.fan_speed ? ' · ' + esc(at.fan_speed) : ''}</span><span class="thin"><span style="width:${clamp(b, 0, 100)}%;background:${Number(b) < 20 ? '#FF5252' : '#2EE59D'}"></span></span>` : `<span class="sub">${esc(at.status || '')}</span>`}</span></span>
        ${rooms.length ? `<div class="mchips">${rooms.map((x) => `<button data-a="run" data-id="${x[1]}">${svg(I.robot, 'var(--sub2)', 14)}${esc(x[0])}</button>`).join('')}</div>` : ''}
        ${fans.length ? `<div class="mchips">${fans.map((f) => `<button data-a="vac-fan" data-id="${id}" data-v="${esc(f)}" style="${at.fan_speed === f ? 'color:#2EE59D;border-color:#2EE59D;background:rgba(46,229,157,.12)' : ''}">${esc(f)}</button>`).join('')}</div>` : ''}
        <span style="display:flex;gap:8px"><button class="wbtn" data-a="vac" data-id="${id}" data-v="${cleaning ? 'pause' : 'start'}">${svgFill(cleaning ? I.pause : I.play, 'var(--tx)', 16)}${cleaning ? 'Durdur' : 'Başlat'}</button>
          <button class="wbtn" data-a="vac" data-id="${id}" data-v="return_to_base">${svg(I.home, 'var(--tx)', 16, 2.2)}İstasyon</button>
          <button class="wbtn" data-a="vac" data-id="${id}" data-v="locate" style="flex:.6" aria-label="Süpürgeyi bul">${svg(I.locate, 'var(--tx)', 16, 2.2)}</button></span></div>`;
    }

    // ───────────── saatlik hava + yağmur uyarısı ─────────────
    _rainNote(d) {
      const w = d.weather && d.S[d.weather];
      const fc = (this._hourly || []).filter((x) => x && x.datetime && new Date(x.datetime).getTime() > Date.now() - 3600e3).slice(0, 12);
      if (!w || !fc.length) return null;
      const WET = ['rainy', 'pouring', 'lightning-rainy', 'snowy-rainy', 'hail', 'snowy'];
      const wet = (x) => WET.includes(x.condition) || (isNum(x.precipitation_probability) && x.precipitation_probability >= 50);
      const snow = (x) => ['snowy', 'snowy-rainy'].includes(x.condition);
      if (WET.includes(w.state)) {
        const stop = fc.find((x) => !wet(x));
        return { now: true, text: stop ? `Şu an yağış var, saat ${hm(stop.datetime)} civarı dinmesi bekleniyor.` : 'Önümüzdeki saatlerde yağış sürecek.' };
      }
      const f = fc.find(wet);
      if (!f) return null;
      const pp = isNum(f.precipitation_probability) ? ` (%${Math.round(f.precipitation_probability)})` : '';
      return { now: false, text: `Saat ${hm(f.datetime)} civarı ${snow(f) ? 'kar' : 'yağmur'} bekleniyor${pp}. Şemsiyeni al.` };
    }
    _cHourly(d) {
      const w = d.weather && d.S[d.weather];
      const fc = (this._hourly || []).filter((x) => x && x.datetime && isNum(x.temperature) && new Date(x.datetime).getTime() > Date.now() - 3600e3).slice(0, 12);
      if (!w || !fc.length) return '';
      const note = this._rainNote(d);
      return `<div class="card"><div class="lbl"><span>Saatlik hava</span><span>12 saat</span></div>
        ${note ? `<div class="warn" style="background:rgba(79,140,255,.14);color:#7FB0FF">${svg(I.umbrella, '#7FB0FF', 18)}<span>${esc(note.text)}</span></div>` : ''}
        <div class="hours">${fc.map((x, i) => {
          const c = COND[x.condition] || [x.condition, I.cloud, '#B0BEC5'];
          const pp = isNum(x.precipitation_probability) ? Number(x.precipitation_probability) : null;
          return `<div class="hour"><span>${i === 0 ? 'Şimdi' : pad(new Date(x.datetime).getHours())}</span>${svg(c[1], c[2], 22)}<b>${Math.round(x.temperature)}°</b>
            <span class="pp" title="Yağış olasılığı"><span style="height:${pp != null ? clamp(pp, 0, 100) : 0}%"></span></span><span style="font-size:10px">${pp != null ? '%' + Math.round(pp) : ''}</span></div>`;
        }).join('')}</div></div>`;
    }

    // ───────────── takvim + çöp günü ─────────────
    _calEvents(d) {
      if (!d.calendars.length || !this._hass.callApi) return null;
      return this._get('cal', 15 * 60000, async () => {
        const start = new Date(); start.setHours(0, 0, 0, 0);
        const end = new Date(start); end.setDate(end.getDate() + 8);
        const out = [];
        for (let ci = 0; ci < d.calendars.length; ci++) {
          const id = d.calendars[ci];
          try {
            const r = await this._hass.callApi('GET', `calendars/${id}?start=${encodeURIComponent(start.toISOString())}&end=${encodeURIComponent(end.toISOString())}`);
            (r || []).forEach((e) => {
              const st = e.start || {}, en = e.end || {};
              const allDay = !!(st.date && !st.dateTime);
              const p = (v, dd) => v ? (dd ? new Date(v + 'T00:00:00').getTime() : new Date(v).getTime()) : NaN;
              const ts = typeof st === 'string' ? new Date(st).getTime() : p(st.dateTime || st.date, allDay);
              const te = typeof en === 'string' ? new Date(en).getTime() : p(en.dateTime || en.date, allDay);
              out.push({ title: e.summary || '(adsız)', ts, te: isFinite(te) ? te : ts, allDay, cal: id, ci });
            });
          } catch (e) { /* takvim okunamadı */ }
        }
        return out.filter((e) => isFinite(e.ts)).sort((a, b) => a.ts - b.ts);
      });
    }
    _cCalendar(d) {
      const S = d.S;
      const all = this._calEvents(d);
      const tr = d.trash && S[d.trash];
      if (!d.calendars.length && !tr) return '';
      const now = Date.now(), today = new Date(); today.setHours(0, 0, 0, 0);
      const ev = (all || []).filter((e) => e.te > now || (e.allDay && e.te > today.getTime()));
      const TRASH = /[çc][öo]p|geri d[öo]n[üu][şs][üu]m|recycl|trash|garbage|waste|at[ıi]k|ka[ğg][ıi]t|plastik|ambalaj|organik|bio/i;
      const dayIdx = (t) => Math.round((new Date(t).setHours(0, 0, 0, 0) - today.getTime()) / 86400e3);
      const dayName = (t) => { const i = dayIdx(t); return i <= 0 ? 'BUGÜN' : i === 1 ? 'YARIN' : DAYS[new Date(t).getDay()].toLocaleUpperCase('tr'); };
      const trashEv = ev.find((e) => TRASH.test(e.title) && dayIdx(e.ts) <= 2);
      let banner = '';
      if (trashEv) banner = `<div class="warn" style="background:rgba(46,229,157,.14);color:#5CF0B4">${svg(I.trash, '#5CF0B4', 18)}<span>${dayName(trashEv.ts) === 'BUGÜN' ? 'Bugün' : dayName(trashEv.ts) === 'YARIN' ? 'Yarın' : DAYS[new Date(trashEv.ts).getDay()]} çöp günü: ${esc(trashEv.title)}</span></div>`;
      else if (tr && !NA.includes(tr.state)) banner = `<button class="warn" data-a="more" data-id="${d.trash}" style="background:rgba(46,229,157,.14);color:#5CF0B4;width:100%">${svg(I.trash, '#5CF0B4', 18)}<span>${esc(tr.attributes.friendly_name || 'Çöp')}: ${esc(tr.state)}${tr.attributes.unit_of_measurement ? ' ' + esc(tr.attributes.unit_of_measurement) : ''}</span></button>`;
      const shown = ev.filter((e) => e !== trashEv).slice(0, 6);
      let lastDay = '', rows = '';
      shown.forEach((e) => {
        const dn = dayName(e.ts);
        if (dn !== lastDay) { rows += `<div class="evday">${dn}</div>`; lastDay = dn; }
        const c = ROOM_C[(e.ci + 4) % ROOM_C.length];
        rows += `<button class="ev" data-a="more" data-id="${e.cal}" style="width:100%"><span class="bar2" style="background:${c}"></span><span class="tm">${e.allDay ? '<span style="font-size:12px">Tüm gün</span>' : hm(e.ts)}</span><span class="n">${esc(e.title)}</span></button>`;
      });
      return `<div class="card" style="gap:8px"><div class="lbl"><span>Takvim</span><span>${all === undefined ? 'Yükleniyor…' : ev.length + ' etkinlik'}</span></div>${banner}
        ${rows || (all === undefined ? '' : '<div class="empty">Önümüzdeki günlerde etkinlik yok.</div>')}</div>`;
    }

    // ───────────── alışveriş listesi ─────────────
    _cTodo(d) {
      const S = d.S, st = d.todo && S[d.todo];
      if (!st || !this._hass.callWS) return '';
      const items = this._get('todo:' + d.todo + ':' + st.state + ':' + st.last_updated, 5 * 60000, async () => {
        const r = await this._hass.callWS({ type: 'todo/item/list', entity_id: d.todo });
        return (r && r.items) || [];
      });
      if (items) { this._todoLast = items; for (const k in this._data) if (k.startsWith('todo:') && this._data[k].v !== items && !this._data[k].busy) delete this._data[k]; }
      const list = items || this._todoLast || [];
      const open = list.filter((x) => x.status !== 'completed'), done = list.filter((x) => x.status === 'completed');
      const it = (x, c) => `<button class="li" data-a="todo-done" data-id="${esc(x.uid || x.summary)}" data-v="${c ? 'c' : ''}">
          <span class="ck" style="${c ? 'background:#2EE59D;border-color:#2EE59D' : ''}">${c ? svg('M5 12l5 5L20 7', '#08301E', 14, 3) : ''}</span>
          <span class="n" style="${c ? 'text-decoration:line-through;color:var(--sub)' : ''}">${esc(x.summary)}</span></button>`;
      return `<div class="card" style="gap:10px"><div class="lbl"><button data-a="more" data-id="${d.todo}" style="letter-spacing:.14em">${esc(st.attributes.friendly_name || 'Alışveriş listesi')}</button><span>${open.length} ürün</span></div>
        <div class="todoadd"><input data-keep="todo" type="text" placeholder="Ürün ekle…" aria-label="Listeye ürün ekle" enterkeyhint="done"><button data-a="todo-add">${svg(I.plus, '#4F8CFF', 16, 2.6)}Ekle</button></div>
        <div class="list">${open.slice(0, 10).map((x) => it(x, false)).join('')}${done.slice(0, 3).map((x) => it(x, true)).join('')}</div>
        ${open.length > 10 ? `<span class="sub">+${open.length - 10} ürün daha</span>` : ''}
        ${!list.length && items !== undefined ? '<div class="empty">Liste boş.</div>' : ''}
        ${done.length ? `<button class="sub" data-a="todo-clear" style="text-align:center">${svg(I.trash, 'var(--sub)', 14)} Alınanları temizle (${done.length})</button>` : ''}</div>`;
    }

    // ───────────── haftalık enerji karşılaştırması ─────────────
    _cWeek(d) {
      const ids = this._eids;
      if (!ids || !this._hass.callWS) return '';
      const days = this._get('week', 30 * 60000, async () => {
        const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - 13);
        const all = [...new Set(Object.values(ids).flat().filter(Boolean))];
        const r = await this._hass.callWS({ type: 'recorder/statistics_during_period', start_time: start.toISOString(), statistic_ids: all, period: 'day', types: ['change'] });
        const key = (t) => new Date(t).toDateString();
        const byDay = {};
        all.forEach((id) => ((r && r[id]) || []).forEach((x) => { const k = key(tms(x.start)); (byDay[k] = byDay[k] || {})[id] = isNum(x.change) ? Number(x.change) : 0; }));
        const out = [];
        for (let i = 0; i < 14; i++) {
          const t = new Date(start); t.setDate(t.getDate() + i);
          const v = byDay[key(t)] || {}, sum = (l) => l.reduce((a, id) => a + (v[id] || 0), 0);
          out.push({ t: t.getTime(), v: Math.max(0, sum(ids.imp) + sum(ids.solar) - sum(ids.exp) + sum(ids.bout) - sum(ids.bin)) });
        }
        return out;
      });
      if (!days) return days === undefined ? `<div class="card"><div class="lbl"><span>Haftalık enerji</span><span>Yükleniyor…</span></div></div>` : '';
      const cur = days.slice(7), prev = days.slice(0, 7);
      const max = Math.max(0.1, ...days.map((x) => x.v));
      const full = (l) => l.slice(0, 6).reduce((a, x) => a + x.v, 0);
      const a = full(cur), b = full(prev), diff = b > 0 ? (a - b) / b * 100 : null;
      const total = cur.reduce((s, x) => s + x.v, 0);
      return `<div class="card"><div class="lbl"><span>Haftalık enerji</span><span>Son 7 gün</span></div>
        <span style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap"><span class="num" style="font-size:36px">${fN(total, 1)}<span style="font-size:15px;color:var(--sub);margin-left:4px">kWh</span></span>
          ${diff != null ? `<span class="pill" style="height:26px;padding:0 10px;background:${diff <= 0 ? 'rgba(46,229,157,.15)' : 'rgba(255,159,67,.16)'};color:${diff <= 0 ? '#5CF0B4' : '#FFB36B'}">${diff <= 0 ? '▼' : '▲'} %${fN(Math.abs(diff), 0)} geçen haftaya göre</span>` : ''}</span>
        <div class="week">${cur.map((x, i) => {
          const isToday = i === 6, h = x.v / max * 100, ph = prev[i].v / max * 100;
          return `<div class="wk" title="${fN(x.v, 1)} kWh · geçen hafta ${fN(prev[i].v, 1)} kWh"><span class="bb"><i style="height:${ph.toFixed(1)}%"></i><span style="height:${Math.max(2, h).toFixed(1)}%;background:${isToday ? '#FF9F43' : '#26C6DA'};box-shadow:0 0 8px ${isToday ? 'rgba(255,159,67,.5)' : 'rgba(38,198,218,.35)'}"></span></span><span style="${isToday ? 'color:var(--tx);font-weight:700' : ''}">${isToday ? 'Bugün' : DAYS_S[new Date(x.t).getDay()]}</span></div>`;
        }).join('')}</div>
        <span class="sub" style="font-size:12px">Kesikli çizgi: geçen haftanın aynı günü. Karşılaştırma bugün hariç.</span></div>`;
    }

    // ───────────── internet hızı ─────────────
    _cNet(d) {
      const S = d.S, s = d.internet && S[d.internet];
      if (!s || !isNum(s.state)) return '';
      const u = s.attributes.unit_of_measurement || 'Mbit/s';
      const up = d.netUp && S[d.netUp], ping = d.netPing && S[d.netPing];
      const pts = this._hist(d.internet);
      const ch = pts && pts.length ? this._chart('net', pts, s.state, '#26C6DA', null, 70) : null;
      const st = (label, v, unit) => `<div class="stat"><span style="font-size:12px;color:var(--sub)">${label}</span><span class="num" style="font-size:22px">${v}<span style="font-size:12px;color:var(--sub);margin-left:3px">${esc(unit)}</span></span></div>`;
      return `<div class="card"><div class="lbl"><span>İnternet</span><span>Son 24 saat</span></div>
        <button data-a="more" data-id="${d.internet}" style="display:flex;align-items:baseline;gap:8px">${svg(I.wifi, '#26C6DA', 20, 2.2)}<span class="num" style="font-size:40px">${f0(s.state)}</span><span class="sub">${esc(u)} indirme</span></button>
        ${ch ? ch.html : ''}
        <div class="stats" style="grid-template-columns:repeat(3,minmax(0,1fr))">
          ${up && isNum(up.state) ? st('Yükleme', f0(up.state), up.attributes.unit_of_measurement || u) : ''}
          ${ping && isNum(ping.state) ? st('Ping', f0(ping.state), ping.attributes.unit_of_measurement || 'ms') : ''}
          ${ch ? st('En düşük', f0(ch.min), u) : ''}</div></div>`;
    }

    // ───────────── acil durum sesi ─────────────
    // Tarayıcılar sesi ancak bir dokunuştan sonra açar: ilk dokunuşta ses bağlamı hazırlanır.
    _audio() {
      try {
        if (!this._ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; this._ac = new C(); }
        if (this._ac.state === 'suspended') this._ac.resume().catch(() => {});
        return this._ac;
      } catch (e) { return null; }
    }
    _emSay(d, em) {
      const first = em.act[0], src = first || d.alarm;
      const hz = first ? HAZARD[d.dc(first)] : ['Alarm çalıyor'];
      const room = d.areaName(d.areaOf(src)) || (d.S[src] && d.S[src].attributes.friendly_name) || '';
      return 'Dikkat! ' + hz[0].toLocaleLowerCase('tr') + '. ' + room;
    }
    // İki tonlu siren (sn saniye), ardından sesli uyarı
    _sirenOnce(text, sn) {
      sn = sn || 4;
      const ac = this._audio();
      if (ac) {
        try {
          const t0 = ac.currentTime + 0.05, o = ac.createOscillator(), g = ac.createGain();
          o.type = 'square';
          for (let k = 0; k < sn * 2; k++) {
            o.frequency.setValueAtTime(700, t0 + k * 0.5);
            o.frequency.linearRampToValueAtTime(1300, t0 + k * 0.5 + 0.45);
          }
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(0.35, t0 + 0.05);
          g.gain.setValueAtTime(0.35, t0 + sn - 0.1);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + sn);
          o.connect(g); g.connect(ac.destination);
          o.start(t0); o.stop(t0 + sn + 0.05);
          this._osc = o;
        } catch (e) { /* ses çıkmazsa ekran yine de uyarır */ }
      }
      if (text && window.speechSynthesis) {
        clearTimeout(this._sayT);
        this._sayT = setTimeout(() => {
          try {
            const u = new SpeechSynthesisUtterance(text);
            u.lang = 'tr-TR'; u.rate = 0.95; u.volume = 1;
            const v = speechSynthesis.getVoices().find((x) => /^tr/i.test(x.lang));
            if (v) u.voice = v;
            speechSynthesis.cancel(); speechSynthesis.speak(u);
          } catch (e) { /* konuşma desteklenmiyor */ }
        }, (ac ? sn : 0) * 1000 + 300);
      }
    }
    // text verilirse alarm döngüsü başlar (her 10 sn), null verilirse durur
    _snd(text) {
      if (!text) {
        if (!this._sndT) return;
        clearInterval(this._sndT); this._sndT = null; clearTimeout(this._sayT);
        try { if (this._osc) this._osc.stop(); } catch (e) { /* zaten durdu */ }
        try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { /* yok */ }
        return;
      }
      if (this._sndT && this._sndText === text) return;
      if (this._sndT) clearInterval(this._sndT);
      this._sndText = text;
      this._sirenOnce(text);
      this._sndT = setInterval(() => this._sirenOnce(text), 10000);
    }

    // ───────────── tam ekran: acil durum ─────────────
    _emergency(d) {
      if (!this._set().acil) return null;
      const S = d.S;
      const act = d.hazards.filter((i) => S[i] && S[i].state === 'on');
      const al = d.alarm && S[d.alarm], trig = !!(al && al.state === 'triggered');
      if (!act.length && !trig) { this._emAck = ''; return null; }
      const sig = act.concat(trig ? [d.alarm] : []).sort().join(',');
      if (sig === this._emAck) return null;
      return { act, trig, sig };
    }
    _lEmergency(d, em) {
      const S = d.S, first = em.act[0];
      const hz = first ? HAZARD[d.dc(first)] : ['ALARM ÇALIYOR', 'Alarm tetiklendi. Kamerayı kontrol edin; tehlike varsa 112\'yi arayın.'];
      const src = first || d.alarm, s = S[src];
      const where = [s.attributes.friendly_name || src, d.areaName(d.areaOf(src))].filter(Boolean).join(' · ');
      const others = em.act.slice(1).map((i) => S[i].attributes.friendly_name || i);
      const siren = em.trig || d.sirens.some((i) => S[i] && S[i].state === 'on') || !!this._sndT;
      const valve = first && d.dc(first) === 'moisture' ? d.valves.find((v) => S[v] && S[v].state === 'open') : null;
      return `<div class="layer emer" role="alertdialog" aria-label="${esc(hz[0])}">
        <span class="ring">${svg(first && d.dc(first) === 'moisture' ? I.drop : first ? I.smoke : I.shield, '#FF8A8A', 54, 2)}</span>
        <h1>${esc(hz[0])}</h1>
        <p style="font-size:22px;font-weight:600;color:#fff">${esc(where)} · ${esc(since(s.last_changed))}</p>
        <p>${esc(hz[1])}</p>
        ${others.length ? `<p style="font-size:16px">Ayrıca: ${esc(others.join(', '))}</p>` : ''}
        <div class="btns">
          ${siren ? `<button class="main" data-a="em-silence" data-v="${esc(em.sig)}">${svg(I.mute, '#A50E16', 22)}Sesi sustur</button>` : ''}
          ${valve ? `<button class="${siren ? '' : 'main'}" data-a="em-valve" data-id="${valve}">${svg(I.drop, siren ? '#fff' : '#A50E16', 22)}Vanayı kapat</button>` : ''}
          <button class="${siren || valve ? '' : 'main'}" data-a="em-ack" data-v="${esc(em.sig)}">${svg(I.check, siren || valve ? '#fff' : '#A50E16', 22)}Gördüm</button>
        </div></div>`;
    }

    // ───────────── tam ekran: kapı zili ─────────────
    _lBell(d) {
      const S = d.S, b = S[this._bell.id], cam = d.bellCam && S[d.bellCam], lock = d.bellLock && S[d.bellLock];
      const name = (b && b.attributes.friendly_name) || 'Kapı zili';
      return `<div class="layer bell"><div class="bellbox" role="alertdialog" aria-label="Kapı zili çalıyor">
        <div class="lbl" style="font-size:12px"><span style="display:flex;align-items:center;gap:8px;color:var(--amb)">${svg(I.bell, 'var(--amb)', 18)}${esc(name)} çalıyor</span><span>${hm(this._bell.t)}</span></div>
        ${cam ? `<div class="cam"><img src="${esc(this._camUrl(cam, this._config.camera_stream !== false, true))}" alt="">
          <span class="live"><svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true"><circle cx="4" cy="4" r="4" fill="#FF3B30"/></svg>CANLI</span>
          <span class="cap"><span>${esc(cam.attributes.friendly_name || d.bellCam)}</span></span></div>`
          : `<div class="cam" style="display:flex;align-items:center;justify-content:center;height:220px">${svg(I.camera, 'var(--faint)', 48)}</div>`}
        <div class="bellbtns">
          ${lock ? `<button data-a="bell-open" style="background:#2EE59D;color:#08301E;border-color:#2EE59D">${svg(I.unlock, '#08301E', 20, 2.4)}Kapıyı aç</button>` : `<button data-a="bell-close" style="background:#2EE59D;color:#08301E">${svg(I.check, '#08301E', 20)}Tamam</button>`}
          ${cam ? `<button data-a="bell-more" data-id="${d.bellCam}">${svg(I.expand, 'var(--tx)', 18)}Büyüt</button>` : '<span></span>'}
          <button data-a="bell-mute">${svg(I.mute, 'var(--tx)', 18)}Sessize al</button>
          <button data-a="bell-close">${svg(I.close, 'var(--tx)', 18)}Kapat</button>
        </div>
        <div class="tbar"><span style="animation-duration:60s"></span></div></div></div>`;
    }

    // ───────────── tam ekran: ekran koruyucu ─────────────
    _lSaver(d) {
      const S = d.S, now = new Date(), s = this._set();
      const dim = s.karartma && this._isNight();
      const m = now.getHours() * 60 + now.getMinutes();
      const ox = ((m * 37) % 41) - 20, oy = ((m * 23) % 31) - 15; // ekran izi kalmasın diye her dakika hafifçe kayar
      const cards = [this._svWeather(d), this._svInside(d), this._svAgenda(d)].filter(Boolean);
      return `<div class="layer saver${dim ? ' dim' : ''}" data-a="wake" role="button" aria-label="Ekran koruyucu, açmak için dokunun">
        <div class="in" style="transform:translate(${ox}px,${oy}px)">
          <span class="big">${pad(now.getHours())}:${pad(now.getMinutes())}</span>
          <span class="dt">${now.getDate()} ${MONTHS[now.getMonth()]}, ${DAYS[now.getDay()]}</span>
          ${cards.length ? `<div class="svc">${cards.join('')}</div>` : ''}
        </div>
        <span class="hint">${dim ? 'GECE MODU · ' : ''}AÇMAK İÇİN DOKUNUN</span></div>`;
    }
    // Hava: büyük simge, sıcaklık, bugünün en yüksek/en düşüğü, 8 saatlik eğri ve yağış çubukları
    _svWeather(d) {
      const w = d.weather && d.S[d.weather];
      if (!w) return '';
      const at = w.attributes, cond = COND[w.state] || [w.state, I.cloud, '#B0BEC5'];
      const today = (this._forecast || at.forecast || []).find((x) => x && isNum(x.temperature));
      const hrs = (this._hourly || []).filter((x) => x && x.datetime && isNum(x.temperature) && new Date(x.datetime).getTime() > Date.now() - 3600e3).slice(0, 8);
      let chart = '';
      if (hrs.length >= 3) {
        const W = 280, H = 92, top = 16, lineBot = 50, barTop = 58, barBot = 74, n = hrs.length;
        const ts = hrs.map((x) => Number(x.temperature)), lo = Math.min(...ts) - 1, hi = Math.max(...ts) + 1;
        const X = (i) => 12 + i * (W - 24) / (n - 1), Y = (v) => top + (1 - (v - lo) / (hi - lo)) * (lineBot - top);
        const line = ts.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join(' ');
        const bars = hrs.map((x, i) => {
          const pp = isNum(x.precipitation_probability) ? clamp(Number(x.precipitation_probability), 0, 100) : 0;
          const bh = Math.max(2, pp / 100 * (barBot - barTop));
          return `<rect x="${(X(i) - 9).toFixed(1)}" y="${barTop}" width="18" height="${barBot - barTop}" rx="4" fill="rgba(255,255,255,.05)"/>` + (pp ? `<rect x="${(X(i) - 9).toFixed(1)}" y="${(barBot - bh).toFixed(1)}" width="18" height="${bh.toFixed(1)}" rx="4" fill="#4F8CFF" fill-opacity="${(0.35 + pp / 160).toFixed(2)}"/>` : '');
        }).join('');
        const dots = ts.map((v, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="${i === 0 ? 4 : 2.5}" fill="${i === 0 ? '#FFC107' : '#FFD27A'}"/>`).join('');
        const labels = hrs.map((x, i) => i % 2 === 0 ? `<text x="${X(i).toFixed(1)}" y="${H - 3}" text-anchor="middle" fill="#6E7685" font-size="11" font-family="Barlow,sans-serif">${i === 0 ? 'Şimdi' : pad(new Date(x.datetime).getHours())}</text>` : '').join('');
        const vals = [0, ts.indexOf(Math.max(...ts)), n - 1].filter((v, i, a) => a.indexOf(v) === i).map((i) => `<text x="${X(i).toFixed(1)}" y="${(Y(ts[i]) - 8).toFixed(1)}" text-anchor="middle" fill="#EDEFF2" font-size="12" font-weight="600" font-family="Barlow,sans-serif">${Math.round(ts[i])}°</text>`).join('');
        chart = `<svg width="100%" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">
          <defs><linearGradient id="svw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFC107" stop-opacity=".35"/><stop offset="1" stop-color="#FFC107" stop-opacity="0"/></linearGradient></defs>
          ${bars}<path d="${line} L${X(n - 1).toFixed(1)} ${lineBot + 4} L${X(0).toFixed(1)} ${lineBot + 4} Z" fill="url(#svw)"/>
          <path d="${line}" fill="none" stroke="#FFC107" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>${dots}${vals}${labels}</svg>`;
      }
      const rain = this._rainNote(d);
      return `<div class="svcard"><div class="svh">${svg(cond[1], cond[2], 14, 2.2)}HAVA DURUMU</div>
        <div class="svtop"><span class="svic" style="background:${rgba(cond[2], 0.14)};box-shadow:0 0 28px ${rgba(cond[2], 0.35)}">${svg(cond[1], cond[2], 34, 1.8)}</span>
          <span><b class="svnum">${isNum(at.temperature) ? Math.round(at.temperature) + '°' : '—'}</b><span class="svsub">${esc(cond[0])}${today ? ` · <span style="color:#FF9F6B">↑${Math.round(today.temperature)}°</span> <span style="color:#7FB0FF">↓${Math.round(isNum(today.templow) ? today.templow : today.temperature)}°</span>` : ''}</span></span></div>
        ${chart}
        ${rain ? `<div class="svnote" style="background:rgba(79,140,255,.14);color:#8DB8FF">${svg(I.umbrella, '#8DB8FF', 16)}<span>${esc(rain.text)}</span></div>` : ''}</div>`;
    }
    // İçerisi: ortalama sıcaklık ve nem, odalara göre renkli sıcaklık çubukları
    _svInside(d) {
      const S = d.S;
      const rooms = d.rooms.map((r) => [r, this._roomTemp(d, r)]).filter((x) => x[1] != null);
      if (!rooms.length) return '';
      const avg = rooms.reduce((a, x) => a + x[1], 0) / rooms.length;
      const hums = d.rooms.map((r) => r.hum && S[r.hum] && isNum(S[r.hum].state) ? Number(S[r.hum].state) : null).filter((h) => h != null);
      const hum = hums.length ? Math.round(hums.reduce((a, b) => a + b, 0) / hums.length) : null;
      const col = (t) => t < 19 ? '#5AA9FF' : t < 21 ? '#7FD3E6' : t < 23.5 ? '#2EE59D' : t < 25.5 ? '#FFC107' : '#FF7A45';
      const lo = 16, hi = 28;
      const rows = rooms.slice(0, 4).map(([r, t]) => {
        const p = clamp((t - lo) / (hi - lo) * 100, 3, 100), c = col(t);
        return `<div class="svrow"><span class="svrn">${svg(roomIcon(r.name), '#8A93A3', 15, 1.9)}${esc(r.name)}</span>
          <span class="svbar"><span style="width:${p.toFixed(0)}%;background:linear-gradient(90deg,${rgba(c, 0.25)},${c});box-shadow:0 0 10px ${rgba(c, 0.5)}"></span></span>
          <b style="color:${c}">${f1(t)}°</b></div>`;
      }).join('');
      const ac = col(avg);
      return `<div class="svcard"><div class="svh">${svg(I.home, '#8A93A3', 14, 2.2)}İÇERİSİ</div>
        <div class="svtop"><span class="svic" style="background:${rgba(ac, 0.14)};box-shadow:0 0 28px ${rgba(ac, 0.35)}">${svg(I.therm, ac, 32, 1.8)}</span>
          <span><b class="svnum">${f1(avg)}°</b><span class="svsub">Ortalama${hum != null ? ` · ${svg(I.drop, '#4FC3F7', 13, 2.2)} %${hum} nem` : ''}</span></span></div>
        <div class="svrows">${rows}</div></div>`;
    }
    // Hatırlatmalar: bugün ve yarının etkinlikleri, çöp günü rozeti
    _svAgenda(d) {
      const cal = this._calEvents(d);
      if (!cal || !cal.length) return '';
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const t0 = today.getTime(), dayIdx = (t) => Math.round((new Date(t).setHours(0, 0, 0, 0) - t0) / 86400e3);
      const ev = cal.filter((e) => (e.te > Date.now() || (e.allDay && e.te > t0)) && dayIdx(e.ts) <= 1);
      if (!ev.length) return '';
      const TRASH = /[çc][öo]p|geri d[öo]n[üu][şs][üu]m|recycl|trash|garbage|waste|at[ıi]k|ka[ğg][ıi]t|plastik|ambalaj|organik|bio/i;
      const trash = ev.find((e) => TRASH.test(e.title));
      const list = ev.filter((e) => e !== trash).slice(0, trash ? 3 : 4);
      const rows = list.map((e) => {
        const c = ROOM_C[(e.ci + 4) % ROOM_C.length], soon = !e.allDay && e.ts > Date.now() && e.ts - Date.now() < 2 * 3600e3;
        const when = dayIdx(e.ts) === 1 ? 'Yarın' : e.allDay ? 'Bugün' : hm(e.ts);
        return `<div class="svev"><span class="svdot" style="background:${c};box-shadow:0 0 10px ${rgba(c, 0.7)}"></span>
          <span class="svt">${when}${dayIdx(e.ts) === 1 && !e.allDay ? ' ' + hm(e.ts) : ''}</span><span class="svn">${esc(e.title)}</span>
          ${soon ? `<span class="svsoon">${Math.max(1, Math.round((e.ts - Date.now()) / 60000))} dk</span>` : ''}</div>`;
      }).join('');
      return `<div class="svcard"><div class="svh">${svg(I.calendar, '#8A93A3', 14, 2.2)}HATIRLATMALAR</div>
        ${trash ? `<div class="svnote" style="background:rgba(46,229,157,.14);color:#5CF0B4">${svg(I.trash, '#5CF0B4', 18)}<span><b>${dayIdx(trash.ts) === 0 ? 'Bugün' : 'Yarın'} çöp günü</b><br>${esc(trash.title)}</span></div>` : ''}
        <div class="svevs">${rows}</div></div>`;
    }

    // ───────────── renk seçici ─────────────
    _lColor(d, id) {
      const s = d.S[id], at = s.attributes, modes = at.supported_color_modes || [], on = s.state === 'on';
      const hasColor = modes.some((m) => COLOR_MODES.includes(m)), hasCt = modes.includes('color_temp');
      const hs = Array.isArray(at.hs_color) ? at.hs_color : [30, 0];
      const a = hs[0] * Math.PI / 180, sat = clamp(hs[1], 0, 100);
      const kx = 50 + Math.sin(a) * sat / 2, ky = 50 - Math.cos(a) * sat / 2;
      const bri = on ? (at.brightness != null ? Math.round(at.brightness / 2.55) : 100) : 0;
      const lo = at.min_color_temp_kelvin || 2000, hi = at.max_color_temp_kelvin || 6500, k = at.color_temp_kelvin;
      const ctp = k ? clamp((k - lo) / (hi - lo) * 100, 0, 100) : 50;
      const P = [['k:2700', '#FFC98A', 'Sıcak beyaz'], ['k:4000', '#FFE9CF', 'Doğal beyaz'], ['k:6000', '#EAF2FF', 'Soğuk beyaz'], ['h:0', '#FF3B30', 'Kırmızı'], ['h:30', '#FF9500', 'Turuncu'],
        ['h:55', '#FFD60A', 'Sarı'], ['h:130', '#34C759', 'Yeşil'], ['h:220', '#0A84FF', 'Mavi'], ['h:280', '#BF5AF2', 'Mor'], ['h:320', '#FF2D92', 'Pembe']]
        .filter((x) => x[0][0] === 'k' ? (hasCt || hasColor) : hasColor).slice(0, 8);
      const name = at.friendly_name || id;
      return `<div class="layer sheetbg" data-a="color-close"><div class="picker" data-a="noop" role="dialog" aria-label="${esc(name)} rengi">
        <div class="lbl" style="font-size:12px"><span style="display:flex;align-items:center;gap:8px">${svg(I.palette, 'var(--sub)', 16)}${esc(name)}</span><button data-a="color-close" aria-label="Kapat">${svg(I.close, 'var(--sub2)', 20)}</button></div>
        ${hasColor ? `<div class="wheel" data-id="${id}" role="slider" aria-label="Renk"><span class="kn" style="left:${kx.toFixed(1)}%;top:${ky.toFixed(1)}%;background:hsl(${Math.round(hs[0])},${Math.round(sat)}%,${Math.round(100 - sat / 2)}%)"></span></div>` : ''}
        ${P.length ? `<div class="presets">${P.map((x) => `<button data-a="preset" data-id="${id}" data-v="${x[0]}" title="${x[2]}" aria-label="${x[2]}" style="background:${x[1]}"></button>`).join('')}</div>` : ''}
        <div class="dim" style="padding:12px"><span style="display:flex;width:100%"><button class="h" data-a="toggle" data-id="${id}"><span>Parlaklık</span><span data-pct style="color:${on ? 'var(--amb)' : 'var(--sub)'}">${on ? '%' + bri : 'Kapalı'}</span></button></span>
          <div class="slider ${on ? '' : 'off'}" data-id="${id}" role="slider" aria-label="Parlaklık" style="--p:${bri}%"><span class="fill"></span><span class="knob"></span></div></div>
        ${hasCt ? `<div class="dim" style="padding:12px"><span class="h"><span>Beyaz tonu</span><span style="color:var(--sub)">${k ? Math.round(k) + ' K' : ''}</span></span>
          <div class="slider ct" data-id="${id}" data-k="ct" data-lo="${lo}" data-hi="${hi}" role="slider" aria-label="Beyaz tonu" style="--p:${ctp.toFixed(0)}%"><span class="fill"></span><span class="knob"></span></div>
          <span style="display:flex;justify-content:space-between;font-size:11px;color:var(--sub)"><span>Sıcak</span><span>Soğuk</span></span></div>` : ''}
      </div></div>`;
    }

    // ───────────── ayarlar ─────────────
    _lSettings(d) {
      const s = this._set(), sec = this._setSec;
      const SECS = [['gorunum', 'Görünüm', I.palette], ['ekran', 'Ekran', I.moon], ['odalar', 'Odalar', I.home], ['uyari', 'Uyarılar', I.bell], ['hakkinda', 'Hakkında', I.check]];
      const tg = (k, title, sub) => `<button class="opt" data-a="set-tg" data-k="${k}" role="switch" aria-checked="${!!s[k]}"><span class="t"><span>${title}</span><span class="sub">${sub}</span></span><span class="tg ${s[k] ? 'on' : ''}"></span></button>`;
      let body = '';
      if (sec === 'gorunum') {
        const prev = (bg, c1, c2) => `<span class="tprev" style="background:${bg}"><i style="background:${c1}"></i><i style="background:${c1}"></i><i style="background:${c2}"></i><i style="background:${c1}"></i></span>`;
        const th = [['gece', 'Gece', prev('#07090D', '#12161F', '#FF9F43'), 'Koyu, gözü yormaz'], ['gunduz', 'Gündüz', prev('#EEF1F5', '#FFFFFF', '#FF9F43'), 'Aydınlık odalar için'],
          ['oto', 'Otomatik', prev('linear-gradient(90deg,#07090D 50%,#EEF1F5 50%)', 'rgba(128,128,140,.45)', '#FF9F43'), 'Gün batımında koyuya geçer']];
        body = `<div class="lbl"><span>Tema</span></div><div class="themes">${th.map((x) => `<button class="${s.tema === x[0] ? 'on' : ''}" data-a="set" data-k="tema" data-v="${x[0]}">${x[2]}<span>${x[1]}<span class="sub" style="display:block;font-weight:500">${x[3]}</span></span></button>`).join('')}</div>
          <div class="lbl"><span>Vurgu rengi</span></div><div class="chipsel" style="align-items:center">${ACCENTS.map((c) => c
            ? `<button class="sw ${s.vurgu === c ? 'on' : ''}" data-a="set" data-k="vurgu" data-v="${c}" style="background:${c}" aria-label="Vurgu rengi ${c}"></button>`
            : `<button class="${!s.vurgu ? 'on' : ''}" data-a="set" data-k="vurgu" data-v="">Her oda kendi renginde</button>`).join('')}</div>`;
      } else if (sec === 'ekran') {
        const opts = [[0, 'Kapalı'], [1, '1 dk'], [2, '2 dk'], [5, '5 dk'], [10, '10 dk'], [30, '30 dk']];
        body = `<div class="lbl"><span>Ekran koruyucu</span><span>Dokunulmadığında</span></div>
          <div class="chipsel">${opts.map((o) => `<button class="${Number(s.koruyucu) === o[0] ? 'on' : ''}" data-a="set" data-k="koruyucu" data-v="${o[0]}">${o[1]}</button>`).join('')}</div>
          ${tg('karartma', 'Gece karartma', 'Gün batımından sonra ekran koruyucu kısık ve siyah zeminde açılır')}
          ${tg('kaydir', 'Kaydırarak oda değiştir', 'Oda ekranında sağa veya sola kaydırın')}
          <button class="opt" data-a="saver"><span class="t"><span>Ekran koruyucuyu şimdi aç</span><span class="sub">Saat, hava durumu ve sıradaki etkinlik</span></span>${svg(I.chevron, 'var(--sub)', 20)}</button>`;
      } else if (sec === 'odalar') {
        const g = s.gizli || [];
        body = `<div class="lbl"><span>Menüde görünen odalar</span><span>${d.roomsAll.length - g.filter((x) => d.roomsAll.some((r) => r.id === x)).length}/${d.roomsAll.length}</span></div>
          ${d.roomsAll.map((r) => `<button class="opt" data-a="set-room" data-id="${esc(r.id)}" role="switch" aria-checked="${!g.includes(r.id)}">${svg(roomIcon(r.name), 'var(--sub2)', 22, 1.8)}<span class="t"><span>${esc(r.name)}</span><span class="sub">${r.lights.length} ışık · ${r.all.length} varlık</span></span><span class="tg ${g.includes(r.id) ? '' : 'on'}"></span></button>`).join('') || '<div class="empty">Home Assistant\'ta alan (oda) bulunamadı.</div>'}
          <span class="sub">Yeni oda eklemek için Home Assistant'ta Ayarlar → Alanlar bölümünü kullanın.</span>`;
      } else if (sec === 'uyari') {
        const bn = d.bells.length ? d.bells.map((i) => d.S[i].attributes.friendly_name || i).join(', ') : 'Zil bulunamadı (YAML: doorbell: event.kapi_zili)';
        body = `${tg('zil', 'Kapı zili penceresi', 'Zil çalınca kamera görüntüsü açılır · ' + esc(bn))}
          ${tg('acil', 'Acil durum ekranı', d.hazards.length + ' sensör izleniyor (su, duman, gaz, karbonmonoksit) ve alarm')}
          ${tg('acilses', 'Tablette sesli alarm', 'Siren sesi ve Türkçe sesli uyarı (ör. “Dikkat! Su kaçağı. Mutfak”)')}
          ${tg('acilsiren', 'Evdeki sirenleri çaldır', d.sirens.length ? d.sirens.length + ' siren bulundu · ' + esc(d.sirens.map((i) => d.S[i].attributes.friendly_name || i).join(', ')) : 'Home Assistant\'ta siren cihazı bulunamadı')}
          <button class="opt" data-a="snd-test"><span class="t"><span>Alarm sesini dene</span><span class="sub">Kısa bir siren ve sesli uyarı çalar</span></span>${svg(I.speaker || I.bell, 'var(--sub)', 20)}</button>
          <button class="opt" data-a="bell-test"><span class="t"><span>Kapı zilini dene</span><span class="sub">Pencerenin nasıl göründüğünü gösterir</span></span>${svg(I.bell, 'var(--sub)', 20)}</button>`;
      } else {
        const ver = this._hass.config && this._hass.config.version;
        body = `<div class="opt"><span class="t"><span>Gece Paneli ${VERSION}</span><span class="sub">${ver ? 'Home Assistant ' + esc(ver) + ' · ' : ''}${d.ids.length} varlık · ${d.roomsAll.length} oda</span></span></div>
          <div class="opt"><span class="t"><span>Bu ayarlar bu cihazda saklanır</span><span class="sub">Tablet ve telefonun ayrı ayarları olabilir. YAML'daki ayarlar başlangıç değeri olarak kullanılır.</span></span></div>`;
      }
      const title = (SECS.find((x) => x[0] === sec) || SECS[0])[1];
      return `<div class="layer sheetbg" data-a="set-close"><div class="sheet" data-a="noop" role="dialog" aria-label="Ayarlar">
        <div class="side"><b>AYARLAR</b>${SECS.map((x) => `<button class="${sec === x[0] ? 'on' : ''}" data-a="set-sec" data-v="${x[0]}">${svg(x[2], sec === x[0] ? 'var(--acc)' : 'var(--sub2)', 18)}${x[1]}</button>`).join('')}</div>
        <div class="pane"><h2>${title}<button data-a="set-close" aria-label="Kapat" class="sbtn" style="width:40px;height:40px">${svg(I.close, 'var(--sub2)', 18)}</button></h2>${body}</div>
      </div></div>`;
    }

    _cHealth(d, f, roomName) {
      const S = d.S, ok = f || (() => true);
      const ents = d.ids.filter(ok);
      const unav = ents.filter((i) => S[i].state === 'unavailable').length;
      const upd = d.updates.filter((i) => S[i].state === 'on').length;
      const low = d.batteries.filter(ok).filter((i) => Number(S[i].state) < 20).length + d.batLow.filter(ok).filter((i) => S[i].state === 'on').length;
      const tile = (label, val, icon, c) => `<div class="stat"><span style="display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--sub)">${label}${svg(icon, c, 16, 2.2)}</span><span class="num" style="font-size:22px">${val}</span></div>`;
      const ver = this._hass.config && this._hass.config.version;
      return `<div class="card"><div class="lbl"><span>${roomName ? 'Sistem · ' + esc(roomName) : 'Sistem sağlığı'}</span><span>${ver ? 'HA ' + esc(ver) : ''}</span></div><div class="stats">
        ${tile('Varlık', ents.length, I.home, '#4F8CFF')}${tile('Bağlantısız', unav, I.offline, unav ? '#FFB020' : '#2EE59D')}
        ${tile('Güncelleme', upd, I.update, upd ? '#4F8CFF' : '#2EE59D')}${tile('Düşük pil', low, I.batteryLow, low ? '#FF9F43' : '#2EE59D')}</div></div>`;
    }
    _cUpdates(d) {
      const S = d.S;
      const u = d.updates.filter((i) => S[i].state === 'on');
      return `<div class="card"><div class="lbl"><span>Güncellemeler</span><span>${u.length ? u.length + ' bekliyor' : 'Güncel'}</span></div>
        ${u.length ? `<div class="list">${u.map((i) => `<button class="li" data-a="more" data-id="${i}">${svg(I.update, '#4F8CFF', 16)}<span class="n">${esc(S[i].attributes.title || S[i].attributes.friendly_name || i)}</span><span class="v">${esc(S[i].attributes.installed_version || '')} → ${esc(S[i].attributes.latest_version || '')}</span></button>`).join('')}</div>` : '<div class="empty">Her şey güncel.</div>'}</div>`;
    }
    _cBatteries(d, f) {
      const S = d.S;
      const b = d.batteries.filter(f || (() => true)).map((i) => [i, Number(S[i].state)]).sort((x, y) => x[1] - y[1]);
      if (!b.length) return '';
      return `<div class="card"><div class="lbl"><span>Piller</span><span>${b.length} cihaz</span></div>${b.slice(0, 12).map(([i, v]) => {
        const c = v < 15 ? '#FF5252' : v < 30 ? '#FF9F43' : '#2EE59D';
        return `<button class="devrow" data-a="more" data-id="${i}"><span class="h"><span>${esc(S[i].attributes.friendly_name || i)}</span><b style="color:${c}">%${Math.round(v)}</b></span><span class="bar"><span style="left:0;width:${clamp(v, 2, 100)}%;background:${c}"></span></span></button>`;
      }).join('')}</div>`;
    }
    _cUnavailable(d, f) {
      const S = d.S;
      const u = d.ids.filter(f || (() => true)).filter((i) => S[i].state === 'unavailable');
      return `<div class="card"><div class="lbl"><span>Bağlantısız varlıklar</span><span>${u.length}</span></div>
        ${u.length ? `<div class="list">${u.slice(0, 15).map((i) => `<button class="li" data-a="more" data-id="${i}"><span class="led" style="background:var(--faint)"></span><span class="n">${esc(S[i].attributes.friendly_name || i)}</span><span class="v">${ago(S[i].last_changed)}</span></button>`).join('')}</div>` : '<div class="empty">Bütün cihazlar bağlı.</div>'}</div>`;
    }
  }

  if (!customElements.get('gece-paneli')) customElements.define('gece-paneli', GecePaneli);
  if (typeof window !== 'undefined') window.GecePaneli = GecePaneli;
})();
