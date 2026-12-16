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
    };
    const light = (id, name, area, on, bri, color) => add(id, on ? 'on' : 'off', { friendly_name: name, brightness: on ? Math.round(bri * 2.55) : null, supported_color_modes: color ? ['color_temp', 'hs'] : ['brightness'] }, area);
    const temp = (id, name, area, v) => add(id, v, { friendly_name: name, device_class: 'temperature', unit_of_measurement: '°C', state_class: 'measurement' }, area);
    const hum = (id, name, area, v) => add(id, v, { friendly_name: name, device_class: 'humidity', unit_of_measurement: '%' }, area);
    const bs = (id, name, dc, on, area, ago) => add(id, on ? 'on' : 'off', { friendly_name: name, device_class: dc }, area, { ago });
    const pw = (id, name, v, area) => add(id, v, { friendly_name: name, device_class: 'power', unit_of_measurement: 'W' }, area);
    const bat = (id, name, v) => add(id, v, { friendly_name: name, device_class: 'battery', unit_of_measurement: '%' }, null, { reg: { entity_category: null } });

    light('light.salon_tavan', 'Salon tavan', 'salon', true, 80, true);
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
    const set = (id, state, attrs) => { const o = states[id]; states[id] = Object.assign({}, o, { state: state != null ? String(state) : o.state, attributes: Object.assign({}, o.attributes, attrs || {}), last_changed: state != null && String(state) !== o.state ? iso(0) : o.last_changed }); };
    const ids = (data) => [].concat(data.entity_id || []);

    const callService = async (domain, service, data) => {
      console.log('[sahte HA] servis:', domain + '.' + service, data);
      for (const id of ids(data)) {
        const d = id.split('.')[0], s = states[id];
        if (!s) continue;
        if (service === 'toggle') set(id, s.state === 'on' ? 'off' : 'on', d === 'light' ? { brightness: s.state === 'on' ? null : 200 } : {});
        else if (domain === 'light' && service === 'turn_on') set(id, 'on', { brightness: data.brightness_pct != null ? Math.round(data.brightness_pct * 2.55) : (s.attributes.brightness || 200) });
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
      throw new Error('desteklenmiyor');
    };
    const connection = {
      subscribeMessage: async (cb, msg) => {
        if (msg.type !== 'weather/subscribe_forecast') throw new Error('desteklenmiyor');
        const days = [[8, 14, 'partlycloudy'], [7, 11, 'rainy'], [6, 10, 'rainy'], [5, 13, 'sunny'], [6, 15, 'sunny']];
        setTimeout(() => cb({ type: 'daily', forecast: days.map((x, i) => { const t = new Date(); t.setDate(t.getDate() + i); t.setHours(12); return { datetime: t.toISOString(), templow: x[0], temperature: x[1], condition: x[2] }; }) }), 50);
        return () => {};
      }
    };
    hass = { states: Object.assign({}, states), entities, devices: {}, areas, callService, callWS, connection, config: { version: '2026.12.1', unit_system: { temperature: '°C' } }, language: 'tr' };
    // canlılık: güç değerleri hafifçe oynasın
    setInterval(() => {
      const j = (id, base, amp) => set(id, Math.round(base + (Math.random() - 0.5) * amp));
      j('sensor.gunes_guc', 1240, 120); j('sensor.sebeke_guc', 180, 80); j('sensor.ev_toplam_guc', 640, 90);
      clone();
    }, 4000);
    return hass;
  }
  window.createMockHass = createMockHass;
})();
