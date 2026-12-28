/*
 * Gece Paneli – Home Assistant özel paneli
 * Cihazları kendisi bulur: alanlar (odalar), ışıklar, termostatlar, kameralar,
 * alarm, kilitler, sensörler, perdeler, medya, sahneler, kişiler, hava durumu.
 * Kurulum: README.md
 */
(() => {
  'use strict';
  const VERSION = '1.3.0';

  // ───────────────────────── yardımcılar ─────────────────────────
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const isNum = (v) => v !== null && v !== '' && isFinite(Number(v));
  const f1 = (v) => Number(v).toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const f0 = (v) => Math.round(Number(v)).toLocaleString('tr-TR');
  const fN = (v, d) => Number(v).toLocaleString('tr-TR', { maximumFractionDigits: d });
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  const pt = (cx, cy, r, a) => { const t = (a - 90) * Math.PI / 180; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; };
  const arc = (cx, cy, r, a0, a1) => { const p = pt(cx, cy, r, a0), q = pt(cx, cy, r, a1); return `M${p[0].toFixed(1)} ${p[1].toFixed(1)} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${q[0].toFixed(1)} ${q[1].toFixed(1)}`; };
  const tickLine = (cx, cy, r1, r2, a, c, w) => { const p = pt(cx, cy, r1, a), q = pt(cx, cy, r2, a); return `<line x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${q[0].toFixed(1)}" y2="${q[1].toFixed(1)}" stroke="${c}" stroke-width="${w || 2.5}" stroke-linecap="round"/>`; };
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
    close: 'M6 6l12 12M18 6L6 18'
  };
  const svg = (d, color, size, sw) => `<svg width="${size || 20}" height="${size || 20}" viewBox="0 0 24 24" fill="none" stroke="${color || 'currentColor'}" stroke-width="${sw || 2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const svgFill = (d, color, size) => `<svg width="${size || 20}" height="${size || 20}" viewBox="0 0 24 24" fill="${color}" stroke="${color}" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

  const COND = {
    'clear-night': ['Açık', I.moon, '#B39DDB'], cloudy: ['Bulutlu', I.cloud, '#B0BEC5'], exceptional: ['Olağanüstü', I.alert, '#FF7043'],
    fog: ['Sisli', I.fog, '#90A4AE'], hail: ['Dolu', I.rain, '#81D4FA'], lightning: ['Gök gürültülü', I.flash, '#FFD54F'],
    'lightning-rainy': ['Fırtınalı', I.flash, '#FFD54F'], partlycloudy: ['Parçalı bulutlu', I.cloud, '#90CAF9'], pouring: ['Sağanak', I.rain, '#4F8CFF'],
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
  const SCENE_COLORS = [['#5AA9FF', '#08223F'], ['#8BE28F', '#0D2A10'], ['#FFD54F', '#2F2500'], ['#FF7A85', '#3A0A10'], ['#B388FF', '#1E0D3D'], ['#4DD0E1', '#04282D']];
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
  const roomColor = (t) => t == null ? ['#2A3140', '#E8EAED'] : t < 20 ? ['#A9CBEA', '#0F1A26'] : t < 22.5 ? ['#DADFE6', '#15181D'] : t < 24 ? ['#F3C86B', '#2A1D03'] : ['#F4A36C', '#2E1504'];

  // ───────────────────────── stil ─────────────────────────
  const CSS = `
:host{display:block;min-height:100vh;background:#07090D;color:#E8EAED;font-family:Barlow,system-ui,-apple-system,'Segoe UI',sans-serif;-webkit-font-smoothing:antialiased;-webkit-tap-highlight-color:transparent}
*{box-sizing:border-box}
button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;text-align:inherit}
button:focus-visible{outline:2px solid #4F8CFF;outline-offset:2px}
.root{padding:16px max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));display:flex;flex-direction:column;gap:16px;max-width:2600px;margin:0 auto}
.top{display:flex;flex-wrap:wrap;align-items:center;gap:8px 24px;padding:4px 4px 0;border-bottom:1px solid rgba(255,255,255,.06);min-height:52px}
.rbar{flex:1 1 400px;min-width:0;display:flex;overflow-x:auto;scrollbar-width:none;padding:0 4px}
.rbar::-webkit-scrollbar{display:none}
/* oda şeridi üst bara sığmıyorsa kendi satırına iner (panel ölçer) */
.top.stack .rbar{order:3;flex:1 0 100%;padding:0}
.top.stack .brand{flex:1;min-width:0}
.rbar .in{display:flex;gap:clamp(18px,3.2vw,48px);margin:0 auto;flex:none}
.rtab{flex:none;min-width:68px;padding:6px 4px 0;display:flex;flex-direction:column;align-items:center;gap:6px;color:#8A93A3}
.rtab .ri{position:relative;display:flex;opacity:.7;transition:opacity .2s}
.rtab:hover .ri,.rtab.on .ri{opacity:1}
.rtab .rl{font-size:14px;font-weight:600;white-space:nowrap}
.rtab:hover .rl{color:#E8EAED}
.rtab.on .rl{color:#fff}
.rtab .rs{font-size:11px;font-weight:600;color:#6B7383;margin-top:-4px;min-height:13px;white-space:nowrap}
.rtab .ru{align-self:stretch;height:3px;border-radius:2px;margin-top:4px}
.rtab .dot{position:absolute;top:-2px;right:-8px;width:8px;height:8px;border-radius:4px;background:#FFC107;box-shadow:0 0 6px #FFC107}
.rhead{display:flex;flex-wrap:wrap;align-items:center;gap:10px 18px;margin:0 4px 16px}
.rhead .rn{font-family:'Barlow Semi Condensed',sans-serif;font-size:30px;font-weight:700;letter-spacing:.06em}
.rhead .rc{display:flex;flex-wrap:wrap;gap:8px;flex:1}
.rhead .rc span{height:30px;padding:0 12px;border-radius:15px;display:flex;align-items:center;font-size:13px;font-weight:600}
.rbtn{height:44px;padding:0 18px;border-radius:22px;border:1.5px solid #FFC107;color:#FFD54F;box-shadow:0 0 12px rgba(255,193,7,.25);display:flex;align-items:center;gap:8px;font-size:14px;font-weight:600}
.brand{display:flex;align-items:center;gap:12px}
.sq{width:38px;height:38px;border-radius:12px;background:#12161F;border:1px solid rgba(255,255,255,.08);display:flex;align-items:center;justify-content:center;flex:none}
.brand b{font-family:'Barlow Semi Condensed',sans-serif;font-size:20px;font-weight:700;letter-spacing:.14em;display:block}
.sys{display:flex;align-items:center;gap:6px;font-size:12px;color:#8A93A3}
.led{width:8px;height:8px;border-radius:50%;flex:none;display:inline-block}
.nav{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:14px}
.nav button{height:40px;padding:0 20px;border-radius:20px;font-size:14px;font-weight:600;letter-spacing:.04em;border:1.5px solid var(--c);box-shadow:0 0 12px var(--g);transition:background .2s}
.nav button.on{background:var(--b);box-shadow:0 0 16px var(--c)}
.chips{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-left:auto}
.chip{height:36px;padding:0 12px;border-radius:12px;background:#12161F;border:1px solid rgba(255,255,255,.07);display:flex;align-items:center;gap:8px;font-size:13px;color:#C5CAD3;position:relative;white-space:nowrap}
.badge{position:absolute;top:-6px;right:-6px;min-width:18px;height:18px;padding:0 4px;border-radius:9px;background:#FF5252;color:#fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0 0 8px #FF5252}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px;align-items:start}
.col{display:flex;flex-direction:column;gap:16px;min-width:0}
.card{background:#12161F;border:1px solid rgba(255,255,255,.07);border-radius:22px;padding:16px 18px;box-shadow:inset 0 1px 0 rgba(255,255,255,.04),0 12px 32px rgba(0,0,0,.4);display:flex;flex-direction:column;gap:12px;min-width:0}
.lbl{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:11px;font-weight:600;letter-spacing:.14em;color:#8A93A3;text-transform:uppercase}
.lbl>:last-child{letter-spacing:.04em}
.num{font-family:'Barlow Semi Condensed',sans-serif;font-weight:600;font-variant-numeric:tabular-nums;line-height:1}
.sub{font-size:13px;color:#8A93A3}
.empty{font-size:14px;color:#8A93A3;padding:6px 0}
.pill{height:22px;padding:0 9px;border-radius:11px;display:inline-flex;align-items:center;font-size:11px;font-weight:600;letter-spacing:.02em}
.ix{border-radius:14px;display:flex;align-items:center;justify-content:center;flex:none}
.clock{display:flex;align-items:center;gap:16px}
.clock .t{font-size:78px;letter-spacing:-.01em}
.fc{display:grid;grid-template-columns:44px 22px 30px minmax(0,1fr) 30px;align-items:center;gap:8px;font-size:13px}
.bar{position:relative;height:8px;border-radius:4px;background:#1E2430;overflow:hidden}
.bar>span{position:absolute;top:0;bottom:0;border-radius:4px}
.person{display:flex;align-items:center;gap:14px}
.ava{width:52px;height:52px;border-radius:50%;flex:none;border:3px solid;display:flex;align-items:center;justify-content:center;overflow:hidden}
.ava img,.ava span{width:40px;height:40px;border-radius:50%;object-fit:cover;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:15px;color:#0E1116}
.dial{position:relative;width:250px;height:212px;align-self:center}
.dial .mid{position:absolute;left:0;right:0;top:58px;display:flex;flex-direction:column;align-items:center;gap:2px;pointer-events:none}
.dial .rb{position:absolute;bottom:2px;width:48px;height:48px;border-radius:50%;background:#1E2430;border:1px solid rgba(255,255,255,.08);display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:500}
.modes{display:grid;gap:8px}
.mb{height:52px;border-radius:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font-size:11px;font-weight:600;border:1px solid rgba(255,255,255,.06);background:#0E1218;color:#A9B0BC}
.rooms{display:grid;grid-template-columns:repeat(auto-fill,minmax(124px,1fr));gap:10px}
.room{border-radius:18px;padding:12px 12px 10px;min-height:88px;display:flex;flex-direction:column;justify-content:space-between;box-shadow:inset 0 -3px 0 rgba(0,0,0,.12)}
.room .row{display:flex;justify-content:space-between;align-items:flex-start;gap:6px}
.room .nm{font-size:14px;font-weight:700;line-height:1.15}
.room .bulb{width:26px;height:26px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center}
.stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-self:stretch}
.stat{background:#0E1218;border:1px solid rgba(255,255,255,.06);border-radius:14px;padding:10px 12px;display:flex;flex-direction:column;gap:2px}
.list{display:flex;flex-direction:column;border-top:1px solid rgba(255,255,255,.06)}
.li{display:flex;align-items:center;gap:12px;padding:9px 0;border-bottom:1px solid rgba(255,255,255,.04);width:100%;font-size:14px}
.li .n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.li .v{font-size:13px;font-weight:600;color:#A9B0BC;white-space:nowrap}
.cam{position:relative;aspect-ratio:16/10;border-radius:14px;overflow:hidden;background:#0A0E0C;display:block;width:100%}
.cam img{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover}
.cam .ts{position:absolute;top:10px;left:12px;font-family:'JetBrains Mono',ui-monospace,monospace;font-size:11px;color:#E6EEE8;text-shadow:0 1px 2px #000}
.cam .live{position:absolute;top:8px;right:10px;display:flex;align-items:center;gap:6px;font-size:11px;font-weight:700;letter-spacing:.1em;background:rgba(0,0,0,.5);padding:3px 8px;border-radius:8px}
.cam .cap{position:absolute;left:0;right:0;bottom:0;padding:22px 12px 10px;background:linear-gradient(0deg,rgba(0,0,0,.75),rgba(0,0,0,0));display:flex;justify-content:space-between;font-size:13px;font-weight:600}
.thumbs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.thumb{position:relative;aspect-ratio:16/10;border-radius:10px;overflow:hidden;background:#0E1512;border:1px solid rgba(255,255,255,.06);display:block;width:100%}
.thumb img{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover}
/* eski tarayıcılar (iOS 14 ve öncesi): en-boy oranı desteği yoksa */
@supports not (aspect-ratio:1/1){.cam,.thumb{height:0;padding-top:62.5%}}
.thumb span{position:absolute;left:6px;bottom:5px;font-size:11px;font-weight:600;text-shadow:0 1px 2px #000}
.alarmring{width:72px;height:72px;border-radius:50%;flex:none;border:3px solid;display:flex;align-items:center;justify-content:center}
.btnrow{display:grid;gap:8px}
.ab{height:40px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:600;border:1px solid rgba(255,255,255,.06);background:#0E1218;color:#A9B0BC}
.strip{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:16px;align-items:stretch}
.media{display:flex;flex-wrap:wrap;gap:14px;align-items:center}
.mctl{display:grid;grid-template-columns:repeat(3,auto);gap:8px;align-items:center}
.playbig{grid-row:span 2;width:64px;height:100px;border-radius:18px;background:#7EE08A;box-shadow:0 0 18px rgba(126,224,138,.45);display:flex;align-items:center;justify-content:center}
.mbtn{width:46px;height:46px;border-radius:14px;border:1.5px solid #3A4252;display:flex;align-items:center;justify-content:center}
.art{flex:1 1 180px;min-width:0;border-radius:16px;padding:12px 14px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;min-height:100px;background-size:cover;background-position:center;position:relative;overflow:hidden}
.scenes{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:8px}
.scene{height:48px;border-radius:24px;display:flex;align-items:center;justify-content:center;gap:6px;font-size:12px;font-weight:700;padding:0 10px;overflow:hidden;white-space:nowrap}
.dims{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px}
.dim{background:#0E1218;border:1px solid rgba(255,255,255,.06);border-radius:14px;padding:10px;display:flex;flex-direction:column;gap:10px;min-width:0}
.dim .h{display:flex;justify-content:space-between;gap:6px;font-size:13px;font-weight:600;width:100%}
.dim .h span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.slider{position:relative;height:14px;border-radius:7px;background:#1E2430;touch-action:none;cursor:pointer;margin:3px 0}
.slider .fill{position:absolute;left:0;top:0;bottom:0;width:var(--p);border-radius:7px;background:#FFC107;box-shadow:0 0 8px rgba(255,193,7,.5)}
.slider .knob{position:absolute;top:-3px;left:calc(var(--p) - 10px);width:20px;height:20px;border-radius:50%;background:#F5F7FA;box-shadow:0 1px 4px rgba(0,0,0,.4)}
.slider.off .fill{background:#3A4252;box-shadow:none}
.covers{display:grid;grid-template-columns:repeat(auto-fill,minmax(136px,1fr));gap:10px}
.cvn{height:26px;border-radius:13px;border:1.5px solid #3A4252;display:flex;align-items:center;justify-content:space-between;padding:0 10px;font-size:12px;font-weight:600;gap:6px}
.cvn span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cvb{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:6px}
.cvb button{height:32px;border-radius:16px;display:flex;align-items:center;justify-content:center;background:#1E2430}
.devrow{display:flex;flex-direction:column;gap:5px}
.devrow .h{display:flex;justify-content:space-between;font-size:13px}
.overlay{position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;z-index:10;padding:16px}
.pinbox{background:#12161F;border:1px solid rgba(255,255,255,.1);border-radius:24px;padding:20px;width:300px;display:flex;flex-direction:column;gap:14px}
.pinkeys{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.pinkeys button{height:56px;border-radius:16px;background:#1E2430;font-size:22px;font-weight:600;display:flex;align-items:center;justify-content:center}
.confirm{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.confirm button{height:48px;border-radius:14px;font-size:15px;font-weight:600;display:flex;align-items:center;justify-content:center;background:#1E2430}
.dots{display:flex;justify-content:center;gap:10px;min-height:16px}
.dots i{width:12px;height:12px;border-radius:50%;background:#E8EAED}
.foot{text-align:center;font-size:11px;color:#4A5160;padding:4px 0 8px}
/* telefon */
@media (max-width:640px){
  .root{padding:10px max(10px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left));gap:12px}
  .grid,.col{gap:12px}
  .card{padding:14px 14px;border-radius:20px}
  .top{gap:10px 12px;padding:0}
  .brand{flex:1;min-width:0}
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
      this._page = null;   // null: açılışta son seçilen oda (yoksa salon / ilk oda)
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
      this._schedule();
    }
    get hass() { return this._hass; }
    set narrow(v) { this._narrow = v; this._schedule(); }
    set panel(p) { this._config = (p && p.config) || {}; this._disc = null; this._schedule(); }
    setConfig(c) { this._config = c || {}; this._disc = null; this._schedule(); }

    connectedCallback() {
      if (!this._clock) this._clock = setInterval(() => this._schedule(), 1000);
      if (this._main && !this._eTimer) { this._loadEnergy(); this._eTimer = setInterval(() => this._loadEnergy(), 5 * 60 * 1000); }
      if (this._hass && !this._sub) this._subscribe();
    }
    disconnectedCallback() {
      clearInterval(this._clock); this._clock = null;
      clearInterval(this._eTimer); this._eTimer = null;
      if (this._sub) { this._sub.then((u) => u && u()).catch(() => {}); this._sub = null; }
    }

    _init() {
      if (!document.getElementById('gece-paneli-fonts')) {
        const l = document.createElement('link');
        l.id = 'gece-paneli-fonts'; l.rel = 'stylesheet';
        l.href = 'https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=Barlow+Semi+Condensed:wght@500;600;700&family=JetBrains+Mono:wght@500&display=swap';
        document.head.appendChild(l);
      }
      this.shadowRoot.innerHTML = `<style>${CSS}</style><div class="root"><div data-r="top"></div><div id="main"></div><div class="foot">Gece Paneli ${VERSION}</div></div><div id="ov"></div>`;
      this._main = this.shadowRoot.getElementById('main');
      this._ov = this.shadowRoot.getElementById('ov');
      this.shadowRoot.addEventListener('click', (e) => this._onClick(e));
      this.shadowRoot.addEventListener('pointerdown', (e) => this._onDown(e));
      this.shadowRoot.addEventListener('pointermove', (e) => this._onMove(e));
      this.shadowRoot.addEventListener('pointerup', (e) => this._onUp(e));
      this.shadowRoot.addEventListener('pointercancel', () => { this._drag = null; });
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
      this._subWeather = d.weather;
      if (!d.weather || !h.connection) return;
      this._sub = h.connection.subscribeMessage((ev) => { this._forecast = ev.forecast || null; this._schedule(); },
        { type: 'weather/subscribe_forecast', forecast_type: 'daily', entity_id: d.weather }).catch(() => null);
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

      const secSensors = dom('binary_sensor').filter((i) => SEC_DC[dc(i)]).concat(dom('lock'));
      const motion = dom('binary_sensor').filter((i) => ['motion', 'occupancy', 'presence'].includes(dc(i)));
      const power = sensors.filter((i) => dc(i) === 'power' && numeric(i));
      const toW = (i) => { const s = S[i]; const v = Number(s.state); const u = s.attributes.unit_of_measurement; return u === 'kW' ? v * 1000 : u === 'MW' ? v * 1e6 : v; };
      const mainPower = cfg.power && S[cfg.power] ? cfg.power
        : power.find((i) => /(toplam|total|house|home|ev_|sebeke|şebeke|grid|mains|consumption|tuketim|tüketim)/i.test(i + ' ' + (S[i].attributes.friendly_name || '')))
        || power.slice().sort((a, b) => toW(b) - toW(a))[0];
      const batteries = domAll('sensor').filter((i) => dc(i) === 'battery' && numeric(i));

      this._discFor = h;
      this._disc = {
        S, ids, dom, dc, areaOf, toW,
        weather: first(cfg.weather, dom('weather')[0]),
        sun: S['sun.sun'] ? 'sun.sun' : null,
        people: list(cfg.people) || dom('person'),
        climates, rooms, areasAll: Object.values(A),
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
      const t = e.target.closest('[data-a]');
      if (!t) return;
      const a = t.dataset.a, id = t.dataset.id, v = t.dataset.v;
      const d = this._discover(), S = this._hass.states;
      switch (a) {
        case 'nav':
          this._page = v;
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
    _onDown(e) {
      const el = e.target.closest('.slider');
      if (!el) return;
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch (x) { /* */ }
      this._drag = { el, id: el.dataset.id, pct: this._sliderPct(e, el) };
      el.style.setProperty('--p', this._drag.pct + '%');
      el.classList.toggle('off', this._drag.pct === 0);
    }
    _onMove(e) {
      if (!this._drag) return;
      const p = this._sliderPct(e, this._drag.el);
      this._drag.pct = p;
      this._drag.el.style.setProperty('--p', p + '%');
      this._drag.el.classList.toggle('off', p === 0);
      const lab = this._drag.el.parentElement && this._drag.el.parentElement.querySelector('[data-pct]');
      if (lab) lab.textContent = p ? '%' + p : 'Kapalı';
    }
    _onUp() {
      if (!this._drag) return;
      const { id, pct } = this._drag;
      this._drag = null;
      if (pct === 0) this._call('light', 'turn_off', { entity_id: id });
      else this._call('light', 'turn_on', { entity_id: id, brightness_pct: pct });
      this._schedule();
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
          <div class="confirm"><button data-a="no">Vazgeç</button><button data-a="ok" style="background:#FF5C5C;color:#fff">Evet</button></div>
        </div></div>`;
        return;
      }
      if (!this._pin) { this._ov.innerHTML = ''; return; }
      const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'ok'];
      this._ov.innerHTML = `<div class="overlay"><div class="pinbox" role="dialog" aria-label="Alarm şifresi">
        <div class="lbl"><span>${esc(this._pin.title)}</span><button data-a="pin" data-v="cancel" aria-label="Kapat">${svg(I.close, '#A9B0BC', 18)}</button></div>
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
      const lay = page.startsWith('oda:') ? this._p_oda(d, page.slice(4)) : this['_p_' + page](d);
      for (const k in lay.regions) R[k] = lay.regions[k];
      if (lay.html !== this._layout) { this._main.innerHTML = lay.html; this._layout = lay.html; for (const k in this._cache) if (k !== 'top') delete this._cache[k]; }
      for (const k in R) {
        if (this._cache[k] === R[k]) continue;
        const el = this.shadowRoot.querySelector(`[data-r="${k}"]`);
        if (!el) continue;
        el.innerHTML = R[k];
        this._cache[k] = R[k];
      }
      this._live();
      this._fitTop();
      this._remeasure();
    }

    // Oda şeridi logo ile sağdaki düğmelerin arasına sığıyor mu? Sığmıyorsa alt satıra al.
    _fitTop() {
      const top = this.shadowRoot.querySelector('.top'), in_ = top && top.querySelector('.rbar .in');
      if (!in_) return;
      const b = top.querySelector('.brand'), c = top.querySelector('.chips');
      const need = (b ? b.offsetWidth : 0) + (c ? c.offsetWidth : 0) + in_.scrollWidth + 24 * 2 + 16;
      const w = top.clientWidth;
      if (!w) return;
      top.classList.toggle('stack', need > w);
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
        media: 150, lights: 200, covers: 230, scn: 200, ar: 230, cov: 300, sens: 300, mp: 200, rc: 200, rdev: 320, health: 200, upd: 180, bat: 300, unav: 300 };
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
      const aCol = trig ? '#FF5252' : armed ? '#2EE59D' : '#A9B0BC';
      const lowBat = d.batteries.filter((i) => Number(S[i].state) < 20).length + d.batLow.filter((i) => S[i].state === 'on').length;
      const upd = d.updates.filter((i) => S[i].state === 'on').length;
      const warn = lowBat + upd;
      const net = d.internet && S[d.internet];
      const nav = NAV.map(([k, label, c]) => `<button data-a="nav" data-v="${k}" class="${this._page === k ? 'on' : ''}" style="--c:${c};--g:${rgba(c, 0.25)};--b:${rgba(c, 0.2)}">${label}</button>`).join('');
      return `<header class="top">
        <div class="brand">
          ${this._narrow ? `<button class="sq" data-a="menu" aria-label="Menü">${svg(I.menu, '#C5CAD3', 20)}</button>` : `<span class="sq">${svg(I.home, '#4F8CFF', 20, 2.2)}</span>`}
          <span><b>${esc((this._config.title || 'EVİM').toLocaleUpperCase('tr'))}</b>
            <span class="sys"><span class="led" style="background:${unav ? '#FFB020' : '#2EE59D'};box-shadow:0 0 8px ${unav ? '#FFB020' : '#2EE59D'}"></span>${unav ? unav + ' varlık bağlantısız' : 'Tüm sistemler çalışıyor'}</span></span>
        </div>
        ${this._roomStrip(d)}
        <div class="chips">
          ${alarm ? `<button class="chip" data-a="nav" data-v="guvenlik"><span class="led" style="background:${aCol};box-shadow:0 0 8px ${aCol}"></span>${trig ? 'ALARM!' : armed ? 'Alarm kurulu' : 'Alarm kapalı'}</button>` : ''}
          ${net && isNum(net.state) ? `<span class="chip hide-s">${svg(I.wifi, '#26C6DA', 16, 2.2)}${f0(net.state)} ${esc(net.attributes.unit_of_measurement || '')}</span>` : ''}
          <button class="chip" data-a="nav" data-v="sistem" aria-label="Uyarılar" style="width:36px;padding:0;justify-content:center">${svg(I.bell, '#C5CAD3', 18)}${warn ? `<span class="badge">${warn}</span>` : ''}</button>
        </div>
      </header>
      <nav class="nav">${nav}</nav>`;
    }

    // ───────────── odalar ─────────────
    _curPage(d) {
      const p = this._page;
      const hasRoom = (id) => d.rooms.some((r) => r.id === id);
      if (p && p.startsWith('oda:') && hasRoom(p.slice(4))) return p;
      if (p && NAV.some((n) => n[0] === p)) return p;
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
        const c = ROOM_C[i % ROOM_C.length], sel = this._page === 'oda:' + r.id;
        const t = this._roomTemp(d, r);
        const lit = r.lights.some((x) => S[x] && S[x].state === 'on');
        const ic = roomIcon(r.name);
        const icon = ic === I.home && r.icon && window.customElements && customElements.get('ha-icon')
          ? `<ha-icon icon="${esc(r.icon)}" style="--mdc-icon-size:28px;color:${sel ? c : '#C5CAD3'}"></ha-icon>` : svg(ic, sel ? c : '#C5CAD3', 28, 1.7);
        return `<button class="rtab${sel ? ' on' : ''}" role="tab" aria-selected="${sel}" data-a="nav" data-v="oda:${esc(r.id)}">
          <span class="ri" style="${sel ? `filter:drop-shadow(0 0 8px ${rgba(c, 0.7)})` : ''}">${icon}${lit ? '<span class="dot"></span>' : ''}</span>
          <span class="rl">${esc(r.name)}</span><span class="rs">${t != null ? f1(t) + '°' : ''}</span>
          <span class="ru" style="${sel ? `background:${c};box-shadow:0 0 10px ${rgba(c, 0.8)}` : ''}"></span></button>`;
      }).join('');
      return `<div class="rbar" role="tablist" aria-label="Odalar"><div class="in">${tabs}</div></div>`;
    }
    _p_oda(d, id) {
      const S = d.S, r = d.rooms.find((x) => x.id === id);
      const c = ROOM_C[d.rooms.indexOf(r) % ROOM_C.length];
      const t = this._roomTemp(d, r);
      const hum = r.hum && S[r.hum] && isNum(S[r.hum].state) ? Math.round(Number(S[r.hum].state)) : null;
      const lightsOn = r.lights.filter((x) => S[x] && S[x].state === 'on').length;
      const devs = this._roomDevItems(d, r);
      const active = devs.filter((x) => x.active).length;
      const chips = [];
      if (t != null || hum != null) chips.push([[t != null ? f1(t) + '°' : '', hum != null ? '%' + hum + ' nem' : ''].filter(Boolean).join(' · '), rgba(c, 0.16), c]);
      if (r.lights.length) chips.push([lightsOn ? lightsOn + '/' + r.lights.length + ' ışık açık' : 'Işıklar kapalı', lightsOn ? 'rgba(255,193,7,.16)' : 'rgba(255,255,255,.06)', lightsOn ? '#FFD54F' : '#A9B0BC']);
      if (active) chips.push([active + ' cihaz çalışıyor', 'rgba(255,255,255,.06)', '#C5CAD3']);
      const head = `<div class="rhead"><span class="rn">${esc(String(r.name).toLocaleUpperCase('tr'))}</span>
        <span class="rc">${chips.map((x) => `<span style="background:${x[1]};color:${x[2]}">${esc(x[0])}</span>`).join('')}</span>
        ${r.lights.length ? `<button class="rbtn" data-a="room" data-id="${esc(r.id)}">${svg(I.power, '#FFD54F', 18)}${lightsOn ? 'Işıkları kapat' : 'Işıkları aç'}</button>` : ''}</div>`;
      const cards = [];
      if (r.clim) cards.push(['cl-' + r.clim, this._cClimate(d, r.clim)]);
      else cards.push(['rc', this._cRoomClimate(d, r, t, hum)]);
      cards.push(['ar-isik', this._cArea(d, 'Işıklar', r.lights, [])]);
      cards.push(['rdev', this._cRoomDevices(d, devs)]);
      cards.push(['cov', r.covers.length ? this._cCovers(d, 99, r.covers) : '']);
      r.all.filter((x) => x.startsWith('camera.')).forEach((x) => cards.push(['cm-' + x, this._cCamSingle(d, x)]));
      r.all.filter((x) => x.startsWith('media_player.') && S[x] && S[x].state !== 'unavailable').forEach((x) => cards.push(['mp-' + x, this._cPlayer(d, x)]));
      const lay = this._flow('oda-' + id, cards);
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
        if (!s || skip.has(i) || ['light', 'cover', 'camera', 'media_player'].includes(dom)) continue;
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
        const c = x.alert ? '#FF5252' : x.active ? '#2EE59D' : '#4A5160';
        return `<button class="li" data-a="${x.act || 'more'}" data-id="${x.id}">${svg(x.icon, x.active ? '#E8EAED' : '#8A93A3', 17)}<span class="n">${esc(x.name)}</span>
          <span class="v" style="${x.alert ? 'color:#FF8A8A' : ''}">${esc(x.txt)}</span><span class="led" style="width:9px;height:9px;background:${c};box-shadow:${x.active || x.alert ? '0 0 8px ' + c : 'none'}"></span></button>`;
      }).join('')}</div></div>`;
    }

    // ───────────── sayfalar ─────────────
    _p_genel(d) {
      const C = {
        clock: this._cClock(d, true), sun: this._cSun(d), people: this._cPeople(d),
        clim: d.climates[0] ? this._cClimate(d, d.climates[0]) : '', rooms: this._cRooms(d),
        flow: this._cFlow(d), gauge: this._cGauge(d), cam: this._cCamera(d), sec: this._cSecurity(d, 6),
        media: this._cMedia(d), lights: this._cLights(d), covers: this._cCovers(d, 6)
      };
      const k = (...keys) => keys.map((x) => [x, C[x]]);
      // Masaüstü (4 sütun): tasarlanmış düzen + alt şerit
      if (this._n === 4) {
        const cols = [k('clock', 'sun', 'people'), k('clim', 'rooms'), k('flow', 'gauge'), k('cam', 'sec')];
        const filled = cols.filter((c) => c.some((x) => x[1])).length;
        if (filled === 4) return this._grid(cols, k('media', 'lights', 'covers'));
      }
      // Diğer boyutlar: önem sırasına göre boşluksuz yerleşim (telefonda bu sırayla alt alta)
      return this._flow('genel', k('clock', 'clim', 'rooms', 'sec', 'cam', 'lights', 'media', 'covers', 'gauge', 'flow', 'people', 'sun'));
    }
    _p_isiklar(d) {
      const S = d.S;
      const cards = [['scn', this._cLights(d, true)]];
      d.rooms.forEach((r) => { if (r.lights.length || r.switches.length) cards.push(['ar-' + r.id, this._cArea(d, r.name, r.lights, r.switches)]); });
      const assigned = new Set(d.rooms.flatMap((r) => r.lights.concat(r.switches)));
      const restL = d.lights.filter((i) => !assigned.has(i)), restS = d.switches.filter((i) => !assigned.has(i) && S[i]);
      if (restL.length || restS.length) cards.push(['ar-diger', this._cArea(d, 'Diğer', restL, restS)]);
      cards.push(['cov', this._cCovers(d, 99)]);
      return this._flow(this._page, cards);
    }
    _p_iklim(d) {
      const cards = [['clock', this._cClock(d, false)]];
      d.climates.forEach((c) => cards.push(['cl-' + c, this._cClimate(d, c)]));
      cards.push(['rooms', this._cRooms(d)]);
      cards.push(['sens', this._cClimSensors(d)]);
      return this._flow(this._page, cards);
    }
    _p_guvenlik(d) {
      const cards = [['sec', this._cSecurity(d, 99)]];
      d.cameras.forEach((c) => cards.push(['cm-' + c, this._cCamSingle(d, c)]));
      return this._flow(this._page, cards);
    }
    _p_enerji(d) {
      const fl = this._flowData(d);
      const hasFlow = fl.solar != null || fl.grid != null || fl.bat != null;
      return this._flow('enerji', [['gauge', this._cGauge(d)], ['flow', hasFlow ? this._cFlow(d, true) : ''], ['dev', this._cDevices(d, 99)]]);
    }
    _p_medya(d) {
      const S = d.S;
      const ps = d.players.filter((i) => S[i] && S[i].state !== 'unavailable');
      return this._flow('medya', ps.map((p) => ['mp-' + p, this._cPlayer(d, p)]));
    }
    _p_sistem(d) {
      return this._flow('sistem', [['health', this._cHealth(d)], ['upd', this._cUpdates(d)], ['bat', this._cBatteries(d)], ['unav', this._cUnavailable(d)]]);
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
          return `<div class="fc"><span style="color:#A9B0BC;font-weight:500">${day}</span>${svg(c[1], c[2], 20)}
            <span style="color:#8A93A3;text-align:right">${Math.round(tl)}°</span>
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
            <span style="font-size:14px;color:#A9B0BC;margin-top:6px">${now.getDate()} ${MONTHS[now.getMonth()]} ${now.getFullYear()}, ${DAYS[now.getDay()]}</span>
          </span></div>` : `<div class="lbl"><span>Hava durumu</span><span>${esc(w.attributes.friendly_name || '')}</span></div>
          <div class="clock">${svg(cond[1], cond[2], 52, 1.6)}<span class="num" style="font-size:56px;flex:1;text-align:right">${isNum(at.temperature) ? Math.round(at.temperature) : '—'}${esc(tu)}</span></div>`;
      return `<div class="card" style="padding:18px 20px;gap:16px">${timeBlock}
        ${w ? `<button data-a="more" data-id="${d.weather}" style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;border-top:1px solid rgba(255,255,255,.06);padding-top:12px;flex-wrap:wrap">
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
          <path d="${curve(-0.12, 1.12)}" fill="none" stroke="#2A3140" stroke-width="2" stroke-dasharray="4 5"/>
          ${fc > 0 ? `<path d="${curve(0, fc)}" fill="none" stroke="#FFC107" stroke-width="3" stroke-linecap="round"/>` : ''}
          <line x1="8" y1="84" x2="292" y2="84" stroke="#3A4252" stroke-width="1.5"/>
          <circle cx="${X(ts).toFixed(1)}" cy="${Y(ts).toFixed(1)}" r="9" fill="${sc}" style="filter:drop-shadow(0 0 10px ${sc})"/>
        </svg>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);font-size:12px;color:#8A93A3;text-align:center">
          <span><b class="num" style="display:block;font-size:17px;color:#E8EAED">${fmt(rise)}</b>Gün doğumu</span>
          <span><b class="num" style="display:block;font-size:17px;color:#E8EAED">${fmt((rise + set) / 2)}</b>Öğle</span>
          <span><b class="num" style="display:block;font-size:17px;color:#E8EAED">${fmt(set)}</b>Gün batımı</span>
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
          const ring = home ? '#2EE59D' : '#4A5160';
          const pic = s.attributes.entity_picture;
          const ini = name.split(/\s+/).map((x) => x[0]).join('').slice(0, 2).toLocaleUpperCase('tr');
          return `<button class="person" data-a="more" data-id="${i}">
            <span class="ava" style="border-color:${ring};box-shadow:${home ? '0 0 12px rgba(46,229,157,.55)' : 'none'}">${pic ? `<img src="${esc(pic)}" alt="">` : `<span style="background:${cols[n % cols.length]}">${esc(ini)}</span>`}</span>
            <span style="display:flex;flex-direction:column;gap:2px;flex:1;min-width:0"><span style="font-size:16px;font-weight:600">${esc(name)}</span><span class="sub">${home ? since(s.last_changed) + ' evde' : ago(s.last_changed) + ' ayrıldı'}</span></span>
            <span class="pill" style="height:28px;padding:0 12px;border-radius:14px;background:${home ? 'rgba(46,229,157,.15)' : 'rgba(255,255,255,.06)'};color:${home ? '#5CF0B4' : '#A9B0BC'}">${esc(where)}</span>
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
      for (let i = 0; i <= 35; i++) { const a = -135 + 270 * i / 35; ticks += tickLine(CX, CY, 100, 108, a, !off && a <= va ? col : '#2A3140'); }
      const k = pt(CX, CY, 84, va);
      const action = HVAC_ACTION[at.hvac_action] || (hm[0] ? hm[0].toLocaleUpperCase('tr') : String(mode).toLocaleUpperCase('tr'));
      const modes = (at.hvac_modes || []).filter((m) => HVAC[m]).slice(0, 5);
      const unit = (this._hass.config && this._hass.config.unit_system && this._hass.config.unit_system.temperature) || '°C';
      return `<div class="card" style="align-items:stretch;gap:10px">
        <div class="lbl"><button data-a="more" data-id="${id}" style="letter-spacing:.14em">${esc(at.friendly_name || id)}</button><span style="color:${col}">${esc(hm[0] ? hm[0].toLocaleUpperCase('tr') : mode)}</span></div>
        <div class="dial">
          <svg width="250" height="212" viewBox="0 0 250 212" aria-hidden="true">${ticks}
            <path d="${arc(CX, CY, 84, -135, 135)}" fill="none" stroke="#1E2430" stroke-width="16" stroke-linecap="round"/>
            ${!off && target != null ? `<path d="${arc(CX, CY, 84, -135, Math.max(va, -134))}" fill="none" stroke="${col}" stroke-width="16" stroke-linecap="round" style="filter:drop-shadow(0 0 10px ${col})"/>
            <circle cx="${k[0].toFixed(1)}" cy="${k[1].toFixed(1)}" r="11" fill="#F5F7FA" stroke="${col}" stroke-width="4"/>` : ''}
          </svg>
          <div class="mid">
            <span style="font-size:13px;font-weight:600;color:${col};letter-spacing:.08em">${esc(action)}</span>
            <span class="num" style="font-size:64px">${spText}<span style="font-size:24px;vertical-align:top;margin-left:2px">${target != null && at.temperature != null ? esc(unit) : ''}</span></span>
            ${at.current_temperature != null ? `<span style="display:flex;align-items:center;gap:4px;font-size:14px;color:#A9B0BC">${svg(I.therm, '#A9B0BC', 14, 2.2)}Şu an ${f1(at.current_temperature)}°</span>` : ''}
          </div>
          <button class="rb" style="left:58px" data-a="clim-step" data-id="${id}" data-v="-1" aria-label="Sıcaklığı düşür">−</button>
          <button class="rb" style="right:58px" data-a="clim-step" data-id="${id}" data-v="1" aria-label="Sıcaklığı artır">+</button>
        </div>
        ${modes.length ? `<div class="modes" style="grid-template-columns:repeat(${modes.length},minmax(0,1fr))">${modes.map((m) => {
          const h = HVAC[m], on = m === mode, c = m === 'off' ? '#A9B0BC' : h[2];
          return `<button class="mb" data-a="clim-mode" data-id="${id}" data-v="${m}" style="${on ? `background:${rgba(c, 0.16)};color:${c};border-color:${c};box-shadow:0 0 12px ${rgba(c, 0.35)}` : ''}">${svg(h[1], on ? c : '#A9B0BC', 18)}${h[0]}</button>`;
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

    _cClimSensors(d) {
      const S = d.S;
      const inRoom = new Set(d.rooms.flatMap((r) => [r.temp, r.hum]).filter(Boolean));
      const list = d.dom('sensor').filter((i) => ['temperature', 'humidity', 'pm25', 'carbon_dioxide', 'pressure', 'illuminance', 'aqi', 'volatile_organic_compounds'].includes(d.dc(i)) && isNum(S[i].state) && !inRoom.has(i));
      if (!list.length) return '';
      return `<div class="card"><div class="lbl"><span>Diğer sensörler</span><span>${list.length}</span></div><div class="list">${list.slice(0, 20).map((i) => {
        const s = S[i];
        const icon = d.dc(i) === 'humidity' ? I.drop : d.dc(i) === 'temperature' ? I.therm : I.wind;
        return `<button class="li" data-a="more" data-id="${i}">${svg(icon, '#8A93A3', 16)}<span class="n">${esc(s.attributes.friendly_name || i)}</span><span class="v">${fN(s.state, 1)} ${esc(s.attributes.unit_of_measurement || '')}</span></button>`;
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
          <circle cx="${x}" cy="${y}" r="36" fill="#0E1218" stroke="${c}" stroke-width="3" style="filter:drop-shadow(0 0 8px ${rgba(c, 0.55)})"/>
          <path d="${icon}" transform="translate(${x - 10} ${y - 22}) scale(0.85)" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
          <text x="${x}" y="${y + 18}" text-anchor="middle" fill="#E8EAED" font-size="13" font-weight="700" font-family="Barlow,sans-serif">${esc(v)}</text>
          <text x="${lx}" y="${ly}" text-anchor="${anchor}" fill="#8A93A3" font-size="12" font-weight="600" font-family="Barlow,sans-serif">${esc(label)}</text></g>`);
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

    _cDevices(d, limit) {
      const S = d.S;
      const list = d.power.filter((i) => i !== d.mainPower).map((i) => [i, d.toW(i)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
      if (!list.length) return '';
      const max = list[0][1];
      const cols = ['#FF8A3D', '#FFC107', '#26C6DA', '#B388FF', '#4F8CFF', '#2EE59D'];
      return `<div class="card"><div class="lbl"><span>En çok tüketenler</span><span>${list.length} cihaz</span></div>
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
        for (let i = 0; i <= 20; i++) { const a = -90 + 180 * i / 20; ticks += tickLine(130, 132, 112, i % 5 === 0 ? 124 : 119, a, i % 5 === 0 ? '#5A6478' : '#2A3140', i % 5 === 0 ? 2.5 : 1.6); }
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
          <div style="position:absolute;left:0;right:0;bottom:-6px;display:flex;justify-content:space-between;font-size:11px;color:#8A93A3;padding:0 8px"><span>0</span><span>${fN(maxW / 1000, 1)} kW</span></div></div>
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
        stats = `<div class="stats">${items.slice(0, 4).map((x) => `<div class="stat"><span style="display:flex;justify-content:space-between;align-items:center;font-size:12px;color:#8A93A3">${x[0]}${svg(x[3], x[4], 16, 2.2)}</span>
          <span class="num" style="font-size:22px">${x[1]}<span style="font-size:13px;color:#8A93A3;margin-left:3px">${esc(x[2])}</span></span></div>`).join('')}</div>`;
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
    _cSecurity(d, limit) {
      const S = d.S;
      const items = this._secItems(d);
      const al = d.alarm && S[d.alarm];
      if (!al && !items.length) return '';
      const alarmLvl = items.some((x) => x.lvl === 3), warnN = items.filter((x) => x.lvl === 2).length;
      let head = '';
      if (al) {
        const st = al.state, armed = st.startsWith('armed'), trig = st === 'triggered';
        const c = trig ? '#FF5252' : armed ? '#2EE59D' : st === 'disarmed' ? '#A9B0BC' : '#FFB020';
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
      const ledC = (l) => l === 3 ? '#FF5252' : l === 2 ? '#FF9F43' : l === 1 ? '#2EE59D' : '#4A5160';
      return `<div class="card" style="gap:14px"><div class="lbl"><span>Güvenlik</span><span>${items.length ? items.length + ' sensör' : ''}</span></div>${head}
        ${shown.length ? `<div class="list">${shown.map((x) => `<button class="li" data-a="${x.lock ? 'lock' : 'more'}" data-id="${x.id}" ${x.lock ? `aria-label="${esc(x.name)}: ${x.txt === 'Kilitli' ? 'kilidi aç' : 'kilitle'}"` : ''}>
          <span class="led" style="width:9px;height:9px;background:${ledC(x.lvl)};box-shadow:0 0 8px ${ledC(x.lvl)}"></span>
          ${x.lock ? svg(x.txt === 'Kilitli' ? I.lock : I.unlock, '#8A93A3', 15) : ''}<span class="n">${esc(x.name)}</span>
          <span class="v" style="color:${x.lvl === 3 ? '#FF8A8A' : x.lvl === 2 ? '#FFB36B' : '#A9B0BC'}">${esc(x.txt)}</span></button>`).join('')}</div>` : ''}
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
      const btn = (svc, icon, label) => `<button class="mbtn" data-a="media" data-id="${id}" data-v="${svc}" aria-label="${label}">${svgFill(icon, '#E8EAED', 18)}</button>`;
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
      return `<div class="dim"><button class="h" data-a="toggle" data-id="${i}" aria-label="${esc(name)} aç/kapat"><span>${esc(name)}</span><span data-pct style="color:${on ? '#FFD54F' : '#8A93A3'}">${on ? (dimmable ? '%' + pct : 'Açık') : 'Kapalı'}</span></button>
        ${dimmable ? `<div class="slider ${on ? '' : 'off'}" data-id="${i}" role="slider" aria-label="${esc(name)} parlaklığı" aria-valuenow="${pct}" style="--p:${pct}%"><span class="fill"></span><span class="knob"></span></div>`
          : `<button data-a="toggle" data-id="${i}" class="ab" style="height:28px;${on ? 'background:rgba(255,193,7,.16);color:#FFD54F;border-color:#FFC107' : ''}">${on ? 'Kapat' : 'Aç'}</button>`}</div>`;
    }
    _cArea(d, name, lights, switches) {
      const all = lights.concat(switches).filter((i) => d.S[i]);
      if (!all.length) return '';
      const on = all.filter((i) => d.S[i].state === 'on').length;
      return `<div class="card"><div class="lbl"><span>${esc(name)}</span><span style="color:${on ? '#FFD54F' : '#8A93A3'}">${on ? on + ' açık' : 'Hepsi kapalı'}</span></div>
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
            <button data-a="cover" data-id="${i}" data-v="open" aria-label="Aç" style="${isOpen ? 'background:#7EE08A' : ''}">${svg(I.up, isOpen ? '#10301A' : '#E8EAED', 16, 2.6)}</button>
            <button data-a="cover" data-id="${i}" data-v="stop" aria-label="Durdur"><span style="width:10px;height:10px;border-radius:2px;background:#CE93D8"></span></button>
            <button data-a="cover" data-id="${i}" data-v="close" aria-label="Kapat" style="${isClosed ? 'background:#5AA9FF' : ''}">${svg(I.down, isClosed ? '#08223F' : '#E8EAED', 16, 2.6)}</button>
          </div></div>`;
      }).join('')}</div></div>`;
    }

    _cHealth(d) {
      const S = d.S;
      const unav = d.ids.filter((i) => S[i].state === 'unavailable').length;
      const upd = d.updates.filter((i) => S[i].state === 'on').length;
      const low = d.batteries.filter((i) => Number(S[i].state) < 20).length + d.batLow.filter((i) => S[i].state === 'on').length;
      const tile = (label, val, icon, c) => `<div class="stat"><span style="display:flex;justify-content:space-between;align-items:center;font-size:12px;color:#8A93A3">${label}${svg(icon, c, 16, 2.2)}</span><span class="num" style="font-size:22px">${val}</span></div>`;
      const ver = this._hass.config && this._hass.config.version;
      return `<div class="card"><div class="lbl"><span>Sistem sağlığı</span><span>${ver ? 'HA ' + esc(ver) : ''}</span></div><div class="stats">
        ${tile('Varlık', d.ids.length, I.home, '#4F8CFF')}${tile('Bağlantısız', unav, I.offline, unav ? '#FFB020' : '#2EE59D')}
        ${tile('Güncelleme', upd, I.update, upd ? '#4F8CFF' : '#2EE59D')}${tile('Düşük pil', low, I.batteryLow, low ? '#FF9F43' : '#2EE59D')}</div></div>`;
    }
    _cUpdates(d) {
      const S = d.S;
      const u = d.updates.filter((i) => S[i].state === 'on');
      return `<div class="card"><div class="lbl"><span>Güncellemeler</span><span>${u.length ? u.length + ' bekliyor' : 'Güncel'}</span></div>
        ${u.length ? `<div class="list">${u.map((i) => `<button class="li" data-a="more" data-id="${i}">${svg(I.update, '#4F8CFF', 16)}<span class="n">${esc(S[i].attributes.title || S[i].attributes.friendly_name || i)}</span><span class="v">${esc(S[i].attributes.installed_version || '')} → ${esc(S[i].attributes.latest_version || '')}</span></button>`).join('')}</div>` : '<div class="empty">Her şey güncel.</div>'}</div>`;
    }
    _cBatteries(d) {
      const S = d.S;
      const b = d.batteries.map((i) => [i, Number(S[i].state)]).sort((x, y) => x[1] - y[1]);
      if (!b.length) return '';
      return `<div class="card"><div class="lbl"><span>Piller</span><span>${b.length} cihaz</span></div>${b.slice(0, 12).map(([i, v]) => {
        const c = v < 15 ? '#FF5252' : v < 30 ? '#FF9F43' : '#2EE59D';
        return `<button class="devrow" data-a="more" data-id="${i}"><span class="h"><span>${esc(S[i].attributes.friendly_name || i)}</span><b style="color:${c}">%${Math.round(v)}</b></span><span class="bar"><span style="left:0;width:${clamp(v, 2, 100)}%;background:${c}"></span></span></button>`;
      }).join('')}</div>`;
    }
    _cUnavailable(d) {
      const S = d.S;
      const u = d.ids.filter((i) => S[i].state === 'unavailable');
      return `<div class="card"><div class="lbl"><span>Bağlantısız varlıklar</span><span>${u.length}</span></div>
        ${u.length ? `<div class="list">${u.slice(0, 15).map((i) => `<button class="li" data-a="more" data-id="${i}"><span class="led" style="background:#4A5160"></span><span class="n">${esc(S[i].attributes.friendly_name || i)}</span><span class="v">${ago(S[i].last_changed)}</span></button>`).join('')}</div>` : '<div class="empty">Bütün cihazlar bağlı.</div>'}</div>`;
    }
  }

  if (!customElements.get('gece-paneli')) customElements.define('gece-paneli', GecePaneli);
  if (typeof window !== 'undefined') window.GecePaneli = GecePaneli;
})();
