/* Gece Paneli – deneme için sahte Home Assistant (gerçek kurulumda kullanılmaz) */
(function () {
  'use strict';
  const iso = (minAgo) => new Date(Date.now() - minAgo * 60000).toISOString();
  const camPic = (hue) => 'data:image/svg+xml;utf8,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="hsl(${hue},18%,8%)"/>` +
    `<path d="M0 200 L120 92 L200 92 L320 200 Z" fill="hsl(${hue},14%,14%)"/><path d="M20 92 V40 H110 V92 M210 92 V30 H300 V92" fill="hsl(${hue},12%,11%)" stroke="hsl(${hue},10%,20%)"/>` +
    `<path d="M150 110 L170 110 L176 200 L144 200 Z" fill="hsl(${hue},12%,17%)"/></svg>`);

  function createMockHass(onChange) {
    const areas = {
      salon: { area_id: 'salon', name: 'Salon' }, mutfak: { area_id: 'mutfak', name: 'Mutfak' },
      yatak_odasi: { area_id: 'yatak_odasi', name: 'Yatak odası' }, cocuk_odasi: { area_id: 'cocuk_odasi', name: 'Çocuk odası' },
      calisma: { area_id: 'calisma', name: 'Çalışma odası' }, banyo: { area_id: 'banyo', name: 'Banyo' }
    };
    const entities = {};
    const states = {};
    const add = (id, state, attrs, area, extra) => {
      states[id] = { entity_id: id, state: String(state), attributes: Object.assign({ friendly_name: id }, attrs || {}), last_changed: iso(extra && extra.ago || 37), last_updated: iso(1) };
      entities[id] = Object.assign({ entity_id: id, area_id: area || null, device_id: null }, extra && extra.reg || {});
      if (extra && extra.dev) entities[id].device_id = extra.dev;
    };
    const light = (id, name, area, on, bri, color) => add(id, on ? 'on' : 'off', { friendly_name: name, brightness: on ? Math.round(bri * 2.55) : null, supported_color_modes: color ? ['color_temp', 'hs'] : ['brightness'] }, area);
    const temp = (id, name, area, v) => add(id, v, { friendly_name: name, device_class: 'temperature', unit_of_measurement: '°C', state_class: 'measurement' }, area);
    const hum = (id, name, area, v) => add(id, v, { friendly_name: name, device_class: 'humidity', unit_of_measurement: '%' }, area);
    const bs = (id, name, dc, on, area, ago) => add(id, on ? 'on' : 'off', { friendly_name: name, device_class: dc }, area, { ago });
    const pw = (id, name, v, area) => add(id, v, { friendly_name: name, device_class: 'power', unit_of_measurement: 'W' }, area);
    const bat = (id, name, v) => add(id, v, { friendly_name: name, device_class: 'battery', unit_of_measurement: '%' }, null, { reg: { entity_category: null } });

    light('light.salon_tavan', 'Salon tavan', 'salon', true, 80, true);
    states['light.salon_tavan'].attributes.hs_color = [32, 55]; states['light.salon_tavan'].attributes.min_color_temp_kelvin = 2200; states['light.salon_tavan'].attributes.max_color_temp_kelvin = 6500;
    light('light.salon_led', 'Salon LED şerit', 'salon', false, 60, true);
    light('light.salon_abajur', 'Salon abajur', 'salon', true, 35);
    light('light.mutfak_spot', 'Mutfak spot', 'mutfak', false, 60);
    light('light.mutfak_tezgah', 'Tezgah ışığı', 'mutfak', true, 100);
    light('light.yatak_odasi', 'Yatak odası tavan', 'yatak_odasi', false, 40, true);
    light('light.cocuk_odasi', 'Çocuk odası', 'cocuk_odasi', true, 25, true);
    light('light.calisma_masa', 'Masa lambası', 'calisma', true, 70);
    light('light.banyo', 'Banyo', 'banyo', false, 100);
    add('switch.kahve_makinesi', 'off', { friendly_name: 'Kahve makinesi' }, 'mutfak');
    add('switch.tv_prizi', 'on', { friendly_name: 'TV prizi' }, 'salon');
    temp('sensor.salon_sicaklik', 'Salon sıcaklık', 'salon', 22.4); hum('sensor.salon_nem', 'Salon nem', 'salon', 48);
    temp('sensor.mutfak_sicaklik', 'Mutfak sıcaklık', 'mutfak', 23.1); hum('sensor.mutfak_nem', 'Mutfak nem', 'mutfak', 52);
    temp('sensor.yatak_sicaklik', 'Yatak odası sıcaklık', 'yatak_odasi', 20.6); hum('sensor.yatak_nem', 'Yatak odası nem', 'yatak_odasi', 55);
    temp('sensor.cocuk_sicaklik', 'Çocuk odası sıcaklık', 'cocuk_odasi', 21.8); hum('sensor.cocuk_nem', 'Çocuk odası nem', 'cocuk_odasi', 50);
    temp('sensor.calisma_sicaklik', 'Çalışma sıcaklık', 'calisma', 24.3); hum('sensor.calisma_nem', 'Çalışma nem', 'calisma', 45);
    temp('sensor.banyo_sicaklik', 'Banyo sıcaklık', 'banyo', 19.2); hum('sensor.banyo_nem', 'Banyo nem', 'banyo', 61);
    add('sensor.salon_co2', 812, { friendly_name: 'Salon CO₂', device_class: 'carbon_dioxide', unit_of_measurement: 'ppm' }, null);
    add('climate.salon_klima', 'heat', { friendly_name: 'Salon kliması', current_temperature: 21.4, temperature: 22.5, min_temp: 16, max_temp: 30, target_temp_step: 0.5, hvac_modes: ['off', 'heat', 'cool', 'heat_cool', 'dry'], hvac_action: 'heating' }, 'salon');
    add('weather.ev', 'partlycloudy', { friendly_name: 'Ev', temperature: 14, apparent_temperature: 12, humidity: 72, wind_speed: 12, wind_speed_unit: 'km/h', temperature_unit: '°C' }, null);
    const r = new Date(); r.setHours(8, 15, 0, 0); if (r < new Date()) r.setDate(r.getDate() + 1);
    const s = new Date(); s.setHours(16, 40, 0, 0); if (s < new Date()) s.setDate(s.getDate() + 1);
    add('sun.sun', 'above_horizon', { friendly_name: 'Güneş', next_rising: r.toISOString(), next_setting: s.toISOString() }, null);
    add('person.kisi_1', 'home', { friendly_name: 'Ayşe' }, null, { ago: 130 });
    add('person.kisi_2', 'not_home', { friendly_name: 'Mehmet' }, null, { ago: 300 });
    add('camera.giris', 'idle', { friendly_name: 'Giriş', entity_picture: camPic(150) }, 'salon');
    add('camera.bahce', 'idle', { friendly_name: 'Bahçe', entity_picture: camPic(120) }, null);
    add('camera.garaj', 'idle', { friendly_name: 'Garaj', entity_picture: camPic(220) }, null);
    add('camera.arka_kapi', 'idle', { friendly_name: 'Arka kapı', entity_picture: camPic(30) }, null);
    bs('binary_sensor.salon_hareket', 'Salon hareket', 'motion', false, 'salon');
    add('alarm_control_panel.ev', 'armed_home', { friendly_name: 'Ev alarmı', supported_features: 7, code_format: 'number', code_arm_required: false }, null, { ago: 64 });
    add('lock.giris_kapisi', 'locked', { friendly_name: 'Giriş kapısı kilidi' }, null);
    bs('binary_sensor.giris_kapisi', 'Giriş kapısı', 'door', false, null);
    bs('binary_sensor.salon_penceresi', 'Salon penceresi', 'window', true, 'salon', 12);
    bs('binary_sensor.garaj_kapisi', 'Garaj kapısı', 'garage_door', false, null);
    bs('binary_sensor.mutfak_duman', 'Mutfak duman', 'smoke', false, 'mutfak');
    bs('binary_sensor.banyo_su', 'Banyo su kaçağı', 'moisture', false, 'banyo');
    add('cover.salon_perde', 'open', { friendly_name: 'Salon perdesi', current_position: 100 }, 'salon');
    add('cover.yatak_perde', 'closed', { friendly_name: 'Yatak odası perdesi', current_position: 0 }, 'yatak_odasi');
    add('cover.cocuk_perde', 'open', { friendly_name: 'Çocuk odası perdesi', current_position: 40 }, 'cocuk_odasi');
    add('cover.mutfak_jaluzi', 'open', { friendly_name: 'Mutfak jaluzi', current_position: 100 }, 'mutfak');
    add('media_player.salon_hoparlor', 'playing', { friendly_name: 'Salon hoparlör', media_title: 'Gece Yolculuğu', media_artist: 'Örnek Sanatçı', media_duration: 214, media_position: 60, media_position_updated_at: iso(0.5) }, 'salon');
    add('media_player.salon_tv', 'off', { friendly_name: 'Salon TV' }, 'salon');
    add('media_player.yatak_hoparlor', 'paused', { friendly_name: 'Yatak odası hoparlör', media_title: 'Sabah Listesi', media_artist: 'Çeşitli' }, 'yatak_odasi');
    add('scene.film', iso(30), { friendly_name: 'Film' }, null);
    add('scene.yemek', iso(600), { friendly_name: 'Yemek' }, null);
    add('scene.okuma', iso(2000), { friendly_name: 'Okuma' }, null);
    add('scene.hepsi_kapali', iso(900), { friendly_name: 'Hepsi kapalı' }, null);
    pw('sensor.ev_toplam_guc', 'Ev toplam güç', 640, null);
    pw('sensor.gunes_guc', 'Güneş paneli', 1240, null);
    pw('sensor.sebeke_guc', 'Şebeke', 180, null);
    pw('sensor.batarya_guc', 'Batarya', -780, null);
    add('sensor.batarya_seviye', 78, { friendly_name: 'Batarya seviyesi', device_class: 'battery', unit_of_measurement: '%' }, null);
    pw('sensor.klima_guc', 'Klima', 310, 'salon');
    pw('sensor.buzdolabi_guc', 'Buzdolabı', 85, 'mutfak');
    pw('sensor.tv_guc', 'TV', 95, 'salon');
    pw('sensor.camasir_guc', 'Çamaşır makinesi', 0, 'banyo');
    // ev aletleri (cihaz kaydıyla), robot süpürge, zil, takvim, alışveriş listesi
    const devices = { dev_bulasik: { id: 'dev_bulasik', name: 'Bulaşık makinesi', area_id: 'mutfak' } };
    add('sensor.bulasik_makinesi_durum', 'run', { friendly_name: 'Bulaşık makinesi durum', device_class: 'enum' }, null, { dev: 'dev_bulasik' });
    add('sensor.bulasik_makinesi_kalan_sure', 42, { friendly_name: 'Bulaşık makinesi kalan süre', device_class: 'duration', unit_of_measurement: 'min' }, null, { dev: 'dev_bulasik' });
    add('sensor.bulasik_makinesi_ilerleme', 70, { friendly_name: 'Bulaşık makinesi ilerleme', unit_of_measurement: '%' }, null, { dev: 'dev_bulasik' });
    add('vacuum.robot', 'cleaning', { friendly_name: 'Robot süpürge', battery_level: 72, fan_speed: 'Standart', fan_speed_list: ['Sessiz', 'Standart', 'Güçlü', 'Max'] }, 'salon');
    add('script.supur_salon', 'off', { friendly_name: 'Süpür: Salon' }, null);
    add('script.supur_mutfak', 'off', { friendly_name: 'Süpür: Mutfak' }, null);
    add('script.iyi_geceler', 'off', { friendly_name: 'İyi geceler' }, null);
    add('scene.salon_film', iso(2000), { friendly_name: 'Salon Film' }, 'salon');
    add('scene.salon_okuma', iso(40), { friendly_name: 'Salon Okuma' }, 'salon');
    add('scene.salon_misafir', iso(5000), { friendly_name: 'Salon Misafir' }, 'salon');
    add('event.kapi_zili', iso(600), { friendly_name: 'Kapı zili', device_class: 'doorbell', event_types: ['ring'] }, null);
    add('valve.ana_vana', 'open', { friendly_name: 'Ana su vanası' }, null);
    add('siren.ev_sireni', 'off', { friendly_name: 'Ev sireni' }, null);
    add('calendar.ev', 'off', { friendly_name: 'Ev takvimi' }, null);
    const todo = [{ uid: 't1', summary: 'Süt', status: 'needs_action' }, { uid: 't2', summary: 'Ekmek', status: 'needs_action' }, { uid: 't3', summary: 'Yumurta', status: 'needs_action' }, { uid: 't4', summary: 'Domates', status: 'needs_action' }, { uid: 't5', summary: 'Peynir', status: 'completed' }];
    add('todo.alisveris_listesi', 4, { friendly_name: 'Alışveriş listesi' }, null);
    add('sensor.speedtest_upload', 38.5, { friendly_name: 'Yükleme hızı', unit_of_measurement: 'Mbit/s', state_class: 'measurement' }, null);
    add('sensor.speedtest_ping', 12, { friendly_name: 'Ping', unit_of_measurement: 'ms', state_class: 'measurement' }, null);
    bat('sensor.koridor_sensor_pil', 'Koridor sensörü pil', 14);
    bat('sensor.banyo_sensor_pil', 'Banyo sensörü pil', 9);
    bat('sensor.kapi_sensor_pil', 'Giriş kapısı sensörü pil', 64);
    bat('sensor.uzaktan_kumanda_pil', 'Uzaktan kumanda pil', 88);
    add('update.home_assistant_core', 'on', { friendly_name: 'Home Assistant Core', title: 'Home Assistant Core', installed_version: '2026.11.3', latest_version: '2026.12.1' }, null);
    add('update.zigbee2mqtt', 'off', { friendly_name: 'Zigbee2MQTT' }, null);
    add('sensor.speedtest_download', 94.2, { friendly_name: 'İndirme hızı', unit_of_measurement: 'Mbit/s' }, null);
    add('sensor.eski_priz_guc', 'unavailable', { friendly_name: 'Balkon prizi' }, null, { ago: 2900 });

    let hass;
    const clone = () => { hass = Object.assign({}, hass, { states: Object.assign({}, states) }); onChange(hass); };
    const set = (id, state, attrs) => { const o = states[id]; states[id] = Object.assign({}, o, { state: state != null ? String(state) : o.state, attributes: Object.assign({}, o.attributes, attrs || {}), last_changed: state != null && String(state) !== o.state ? iso(0) : o.last_changed, last_updated: new Date().toISOString() }); };
    const ids = (data) => [].concat(data.entity_id || []);
    const todoSync = () => set('todo.alisveris_listesi', todo.filter((x) => x.status !== 'completed').length);

    const callService = async (domain, service, data) => {
      console.log('[sahte HA] servis:', domain + '.' + service, data);
      for (const id of ids(data)) {
        const d = id.split('.')[0], s = states[id];
        if (!s) continue;
        if (service === 'toggle') set(id, s.state === 'on' ? 'off' : 'on', d === 'light' ? { brightness: s.state === 'on' ? null : 200 } : {});
        else if (domain === 'light' && service === 'turn_on') set(id, 'on', Object.assign({ brightness: data.brightness_pct != null ? Math.round(data.brightness_pct * 2.55) : (s.attributes.brightness || 200) }, data.hs_color ? { hs_color: data.hs_color, color_temp_kelvin: null } : {}, data.color_temp_kelvin ? { color_temp_kelvin: data.color_temp_kelvin, hs_color: null } : {}));
        else if (domain === 'vacuum') set(id, { start: 'cleaning', pause: 'paused', return_to_base: 'returning', stop: 'idle' }[service] || null, service === 'set_fan_speed' ? { fan_speed: data.fan_speed } : {});
        else if (domain === 'siren') set(id, service === 'turn_on' ? 'on' : 'off');
        else if (domain === 'valve') set(id, service === 'close_valve' ? 'closed' : 'open');
        else if (domain === 'media_player' && service === 'media_pause') set(id, 'paused');
        else if (domain === 'todo') { if (service === 'add_item') todo.unshift({ uid: 't' + Date.now(), summary: data.item, status: 'needs_action' }); else if (service === 'update_item') { const t = todo.find((x) => x.uid === data.item || x.summary === data.item); if (t) t.status = data.status; } else if (service === 'remove_completed_items') { for (let i = todo.length - 1; i >= 0; i--) if (todo[i].status === 'completed') todo.splice(i, 1); } todoSync(); }
        else if (domain === 'light' && service === 'turn_off') set(id, 'off', { brightness: null });
        else if (domain === 'climate' && service === 'set_temperature') set(id, null, { temperature: data.temperature });
        else if (domain === 'climate' && service === 'set_hvac_mode') set(id, data.hvac_mode, { hvac_action: { heat: 'heating', cool: 'cooling', off: 'off', dry: 'drying' }[data.hvac_mode] || 'idle' });
        else if (domain === 'alarm_control_panel') set(id, { alarm_arm_home: 'armed_home', alarm_arm_away: 'armed_away', alarm_arm_night: 'armed_night', alarm_disarm: 'disarmed' }[service]);
        else if (domain === 'lock') set(id, service === 'lock' ? 'locked' : 'unlocked');
        else if (domain === 'cover') set(id, service === 'open_cover' ? 'open' : service === 'close_cover' ? 'closed' : null, service === 'stop_cover' ? {} : { current_position: service === 'open_cover' ? 100 : 0 });
        else if (domain === 'scene') set(id, new Date().toISOString());
        else if (domain === 'media_player' && service === 'media_play_pause') set(id, s.state === 'playing' ? 'paused' : 'playing', { media_position_updated_at: new Date().toISOString() });
      }
      clone();
    };
    const callWS = async (msg) => {
      if (msg.type === 'energy/get_prefs') return { energy_sources: [
        { type: 'grid', flow_from: [{ stat_energy_from: 'sensor.sebeke_alinan' }], flow_to: [{ stat_energy_to: 'sensor.sebeke_verilen' }] },
        { type: 'solar', stat_energy_from: 'sensor.gunes_uretim' }] };
      if (msg.type === 'recorder/statistic_during_period') return { change: { 'sensor.sebeke_alinan': 2.41, 'sensor.sebeke_verilen': 3.12, 'sensor.gunes_uretim': 9.82 }[msg.statistic_id] };
      if (msg.type === 'todo/item/list') return { items: todo.map((x) => Object.assign({}, x)) };
      if (msg.type === 'recorder/statistics_during_period') {
        const out = {}, now = Date.now();
        for (const id of msg.statistic_ids) {
          if (msg.period === 'day') {
            const base = { 'sensor.sebeke_alinan': 6, 'sensor.sebeke_verilen': 3, 'sensor.gunes_uretim': 9 }[id] || 0;
            out[id] = Array.from({ length: 14 }, (_, i) => { const t = new Date(msg.start_time); t.setDate(t.getDate() + i); return { start: t.getTime(), change: i === 13 ? base * 0.45 : base * (0.8 + 0.4 * Math.abs(Math.sin(i * 1.7 + base))) }; });
          } else {
            const s = states[id]; if (!s || isNaN(Number(s.state))) continue;
            const v = Number(s.state);
            out[id] = Array.from({ length: 24 }, (_, i) => ({ start: now - (24 - i) * 3600e3, mean: v + (id.includes('speed') || id.includes('download') ? v * 0.18 * Math.sin(i / 2.5) : 1.6 * Math.sin((i - 8) / 24 * 2 * Math.PI)) }));
          }
        }
        return out;
      }
      if (msg.type === 'history/history_during_period') {
        const out = {}, now = Date.now();
        for (const id of msg.entity_ids) { const s = states[id]; if (!s) continue; const v = Number(s.attributes.current_temperature != null ? s.attributes.current_temperature : s.state); out[id] = Array.from({ length: 48 }, (_, i) => ({ s: String(v + Math.sin(i / 7)), a: { current_temperature: v + Math.sin(i / 7) }, lu: (now - (48 - i) * 1800e3) / 1000 })); }
        return out;
      }
      throw new Error('desteklenmiyor');
    };
    const callApi = async (method, path) => {
      if (!path.startsWith('calendars/')) throw new Error('desteklenmiyor');
      const d = (add, h, m) => { const t = new Date(); t.setDate(t.getDate() + add); t.setHours(h, m, 0, 0); return t; };
      const ymd = (t) => t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
      return [
        { summary: 'Annemin doğum günü', start: { date: ymd(d(0, 0, 0)) }, end: { date: ymd(d(1, 0, 0)) } },
        { summary: 'Pilates', start: { dateTime: d(0, 19, 30).toISOString() }, end: { dateTime: d(0, 20, 30).toISOString() } },
        { summary: 'Geri dönüşüm çöpü', start: { date: ymd(d(1, 0, 0)) }, end: { date: ymd(d(2, 0, 0)) } },
        { summary: 'Dişçi randevusu', start: { dateTime: d(2, 10, 0).toISOString() }, end: { dateTime: d(2, 11, 0).toISOString() } },
        { summary: 'Halı yıkama gelecek', start: { dateTime: d(4, 14, 0).toISOString() }, end: { dateTime: d(4, 15, 0).toISOString() } }
      ];
    };
    const connection = {
      subscribeMessage: async (cb, msg) => {
        if (msg.type !== 'weather/subscribe_forecast') throw new Error('desteklenmiyor');
        if (msg.forecast_type === 'hourly') {
          const cond = ['partlycloudy', 'partlycloudy', 'cloudy', 'cloudy', 'rainy', 'rainy', 'pouring', 'rainy', 'cloudy', 'cloudy', 'clear-night', 'clear-night'];
          setTimeout(() => cb({ type: 'hourly', forecast: cond.map((c, i) => { const t = new Date(); t.setMinutes(0, 0, 0); t.setHours(t.getHours() + i); return { datetime: t.toISOString(), temperature: 14 - i * 0.4, condition: c, precipitation_probability: [5, 10, 25, 40, 70, 85, 90, 65, 30, 15, 5, 0][i] }; }) }), 60);
          return () => {};
        }
        const days = [[8, 14, 'partlycloudy'], [7, 11, 'rainy'], [6, 10, 'rainy'], [5, 13, 'sunny'], [6, 15, 'sunny']];
        setTimeout(() => cb({ type: 'daily', forecast: days.map((x, i) => { const t = new Date(); t.setDate(t.getDate() + i); t.setHours(12); return { datetime: t.toISOString(), templow: x[0], temperature: x[1], condition: x[2] }; }) }), 50);
        return () => {};
      }
    };
    hass = { states: Object.assign({}, states), entities, devices, areas, callService, callWS, callApi, connection, config: { version: '2026.12.1', unit_system: { temperature: '°C' } }, language: 'tr' };
    // canlılık: güç değerleri hafifçe oynasın
    setInterval(() => {
      const j = (id, base, amp) => set(id, Math.round(base + (Math.random() - 0.5) * amp));
      j('sensor.gunes_guc', 1240, 120); j('sensor.sebeke_guc', 180, 80); j('sensor.ev_toplam_guc', 640, 90);
      clone();
    }, 4000);
    // deneme düğmeleri için: zil çal, su kaçağı
    window.mockHA = {
      ring: () => { set('event.kapi_zili', new Date().toISOString()); clone(); },
      leak: (on) => { set('binary_sensor.banyo_su', on ? 'on' : 'off'); clone(); }
    };
    return hass;
  }
  window.createMockHass = createMockHass;
})();
