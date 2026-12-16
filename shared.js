(() => {
  'use strict';

  const STORAGE_KEY = 'rota_pins_static_cache_v2';
  const ROUTE_PREF_KEY = 'rota_selected_id';
  const MAP_LABELS_PREF_KEY = 'rota_show_map_labels';
  const IS_MOBILE = window.matchMedia('(max-width: 768px), (pointer: coarse)').matches;
  const DEG2RAD = Math.PI / 180;
  const RAD2DEG = 180 / Math.PI;

  // Crisp monochrome 1.75px stroke SVG icons (no emojis)
  const ICONS = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7.5 5.25a.75.75 0 0 1 1.14-.64l10.5 6.75a.75.75 0 0 1 0 1.28l-10.5 6.75A.75.75 0 0 1 7.5 18.75V5.25Z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="5" width="3.8" height="14" rx="1"/><rect x="13.7" y="5" width="3.8" height="14" rx="1"/></svg>',
    camera: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7.5 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3.5L14.5 4Z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    streetView: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5.5" r="2.25"/><path d="M9.5 10.5a2.5 2.5 0 0 1 5 0V14l-1.2 4.5h-2.6L9.5 14v-3.5Z"/><path d="M4.5 19.5c2.2 1.2 4.8 1.75 7.5 1.75s5.3-.55 7.5-1.75"/></svg>',
    layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 9 4.5-9 4.5-9-4.5L12 3Z"/><path d="m3 12 9 4.5 9-4.5"/><path d="m3 16.5 9 4.5 9-4.5"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5.5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="18.5" r="1.6"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 1 1 13 0c0 5.4-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.25"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4.5A1.5 1.5 0 0 1 9.5 3h5A1.5 1.5 0 0 1 16 4.5V6"/><path d="M6.5 6 7.5 19.5A1.5 1.5 0 0 0 9 21h6a1.5 1.5 0 0 0 1.5-1.5L17.5 6"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5Z"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0-4-4m4 4 4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3m0 0-4 4m4-4 4 4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
    list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    crosshair: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>',
    arrowLeft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
    locate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>',
    roundabout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="11" r="4.2"/><path d="M12 20v-4.8"/><path d="M15.4 8.5 19 5"/><path d="M15.5 5H19v3.5"/></svg>',
    skipNext: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 6 14 12 5 18 5 6" fill="currentColor" stroke="none"/><path d="M18 6v12"/></svg>',
    rotateCcw: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>'
  };

  // Custom matte geometric station sticker types
  const STATION_TYPES = {
    parallel: {
      id: 'parallel',
      label: 'Paralel Park',
      color: '#2563eb',
      glyph: '<path d="M9.5 16.5V7.5h3.3a2.7 2.7 0 0 1 0 5.4H9.5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
    },
    lpark: {
      id: 'lpark',
      label: 'L Park',
      color: '#4f46e5',
      glyph: '<path d="M9.5 7.5v9h5.5" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>'
    },
    reverse: {
      id: 'reverse',
      label: '25m Geri',
      color: '#0284c7',
      glyph: '<path d="M15 8.5H9.5m0 0 2.5-2.5m-2.5 2.5 2.5 2.5M9 15.5h5a2 2 0 0 0 0-4h-1" fill="none" stroke="#fff" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>'
    },
    brake: {
      id: 'brake',
      label: 'Ani Fren',
      color: '#dc2626',
      glyph: '<polygon points="12,6.8 16.8,16 7.2,16" fill="none" stroke="#fff" stroke-width="1.85" stroke-linejoin="round"/>'
    },
    hill: {
      id: 'hill',
      label: 'Yokuş Kalkış',
      color: '#d97706',
      glyph: '<path d="M6.8 16h10.4L17.2 9.5 6.8 16Z" fill="none" stroke="#fff" stroke-width="1.85" stroke-linejoin="round"/>'
    },
    deadend: {
      id: 'deadend',
      label: 'Çıkmaz Sokak',
      color: '#0f766e',
      glyph: '<path d="M12 17.5V8.5M7.5 8.5h9" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round"/>'
    },
    caution: {
      id: 'caution',
      label: 'Dikkat',
      color: '#b45309',
      glyph: '<path d="M12 7.5v5.2M12 16h.01" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round"/>'
    },
    note: {
      id: 'note',
      label: 'Not',
      color: '#334155',
      glyph: '<path d="M8.5 9.5h7M8.5 13h5" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/>'
    }
  };

  const CAMERA_PRESETS = {
    drone: { id: 'drone', short: 'DRN', label: 'Drone',      pitch: 62, zoom: 17.5, lookAhead: 42 },
    top:   { id: 'top',   short: '2D',  label: 'Kuş Bakışı', pitch: 0,  zoom: 15.8, lookAhead: 0 }
  };

  // Verified Konya exam route roundabouts per route
  const ROUNDABOUTS_BY_ROUTE = {
    route1: [
      { id: 1, triggerDist: 2005, enterDist: 2044, exitDist: 2150, centerLat: 37.965956, centerLon: 32.474160, isLarge: false, exitCount: 4, correctExit: 3, name: 'Kutbilcihan / Kahramanlar', hint: 'Kahramanlar Cd. (sola)' },
      { id: 2, triggerDist: 2465, enterDist: 2500, exitDist: 2580, centerLat: 37.965087, centerLon: 32.469453, isLarge: false, exitCount: 4, correctExit: 2, name: 'Kahramanlar Batı', hint: 'Kahramanlar Cd. (düz devam)' },
      { id: 3, triggerDist: 3975, enterDist: 4011, exitDist: 4120, centerLat: 37.965087, centerLon: 32.469453, isLarge: false, exitCount: 4, correctExit: 2, name: 'Kahramanlar Batı (Dönüş)', hint: 'Kahramanlar Cd. (düz devam)' },
      { id: 4, triggerDist: 4430, enterDist: 4467, exitDist: 4560, centerLat: 37.965956, centerLon: 32.474160, isLarge: false, exitCount: 4, correctExit: 2, name: 'Kutbilcihan / Kahramanlar', hint: 'Kahramanlar Cd. (düz devam)' },
      { id: 5, triggerDist: 5690, enterDist: 5725, exitDist: 5810, centerLat: 37.964968, centerLon: 32.487735, isLarge: true,  exitCount: 4, correctExit: 1, name: 'Kahramanlar / Beyhekim', hint: 'Beyhekim Cd. (ilk sağ)' },
      { id: 6, triggerDist: 6370, enterDist: 6404, exitDist: 6580, centerLat: 37.958904, centerLon: 32.484706, isLarge: true,  exitCount: 5, correctExit: 3, name: 'Beyhekim / A. Yesevi / S. Abdülhamid', hint: 'Beyhekim Cd. (5 kollu, 3. çıkış)' },
      { id: 7, triggerDist: 7980, enterDist: 8013, exitDist: 8185, centerLat: 37.958904, centerLon: 32.484706, isLarge: true,  exitCount: 5, correctExit: 2, name: 'Beyhekim / A. Yesevi (Dönüş)', hint: 'Beyhekim Cd. (kuzey, 2. çıkış)' },
      { id: 8, triggerDist: 8720, enterDist: 8753, exitDist: 8975, centerLat: 37.964968, centerLon: 32.487735, isLarge: true,  exitCount: 4, correctExit: 3, name: 'Beyhekim / Elmalı H. Yazır (Dönüş)', hint: 'Kahramanlar Cd. (sola)' },
      { id: 9, triggerDist: 10120, enterDist: 10158, exitDist: 10275, centerLat: 37.965956, centerLon: 32.474160, isLarge: false, exitCount: 4, correctExit: 3, name: 'Kahramanlar / Kutbilcihan (Son)', hint: 'Kutbilcihan Cd. (bitişe)' }
    ],
    route2: [
      { id: 1, triggerDist: 2010, enterDist: 2048, exitDist: 2155, centerLat: 37.965956, centerLon: 32.474160, isLarge: false, exitCount: 4, correctExit: 2, name: 'Kutbilcihan / Kahramanlar', hint: 'Kutbilcihan Cd. (düz devam)' },
      { id: 2, triggerDist: 2733, enterDist: 2771, exitDist: 2850, centerLat: 37.965087, centerLon: 32.469453, isLarge: false, exitCount: 4, correctExit: 1, name: 'Kahramanlar Batı', hint: 'Kahramanlar Cd. (ilk sağ)' },
      { id: 3, triggerDist: 4252, enterDist: 4290, exitDist: 4380, centerLat: 37.965087, centerLon: 32.469453, isLarge: false, exitCount: 4, correctExit: 2, name: 'Kahramanlar Batı (Dönüş)', hint: 'Kahramanlar Cd. (düz devam)' },
      { id: 4, triggerDist: 4685, enterDist: 4723, exitDist: 4830, centerLat: 37.965956, centerLon: 32.474160, isLarge: false, exitCount: 4, correctExit: 2, name: 'Kutbilcihan / Kahramanlar', hint: 'Kahramanlar Cd. (düz devam)' },
      { id: 5, triggerDist: 5956, enterDist: 5994, exitDist: 6105, centerLat: 37.964968, centerLon: 32.487735, isLarge: true,  exitCount: 4, correctExit: 1, name: 'Kahramanlar / Beyhekim', hint: 'Beyhekim Cd. (ilk sağ)' },
      { id: 6, triggerDist: 6648, enterDist: 6686, exitDist: 6875, centerLat: 37.958904, centerLon: 32.484706, isLarge: true,  exitCount: 5, correctExit: 3, name: 'Beyhekim / A. Yesevi / S. Abdülhamid', hint: 'Beyhekim Cd. (5 kollu, 3. çıkış)' },
      { id: 7, triggerDist: 8247, enterDist: 8285, exitDist: 8470, centerLat: 37.958904, centerLon: 32.484706, isLarge: true,  exitCount: 5, correctExit: 2, name: 'Beyhekim / A. Yesevi (Dönüş)', hint: 'Beyhekim Cd. (kuzey, 2. çıkış)' },
      { id: 8, triggerDist: 8984, enterDist: 9022, exitDist: 9260, centerLat: 37.964968, centerLon: 32.487735, isLarge: true,  exitCount: 4, correctExit: 3, name: 'Beyhekim / Elmalı H. Yazır (Dönüş)', hint: 'Kahramanlar Cd. (sola)' },
      { id: 9, triggerDist: 10394, enterDist: 10432, exitDist: 10555, centerLat: 37.965956, centerLon: 32.474160, isLarge: false, exitCount: 4, correctExit: 3, name: 'Kahramanlar / Kutbilcihan (Son)', hint: 'Kutbilcihan Cd. (bitişe)' }
    ]
  };
  const ROUNDABOUTS = ROUNDABOUTS_BY_ROUTE.route1;

  function getRoundabouts(routeId = 'route1') {
    return ROUNDABOUTS_BY_ROUTE[routeId] || ROUNDABOUTS_BY_ROUTE.route1;
  }

  function getRouteById(routeId = 'route1') {
    if (window.ROUTES && window.ROUTES[routeId]) return window.ROUTES[routeId];
    return window.DEFAULT_ROUTE;
  }

  function getInitialRouteId() {
    try {
      const q = new URLSearchParams(window.location.search).get('rota');
      if (q === '2' || q === 'route2') return 'route2';
      if (q === '1' || q === 'route1') return 'route1';
      const saved = localStorage.getItem(ROUTE_PREF_KEY);
      if (saved === 'route1' || saved === 'route2') return saved;
    } catch {
      // Ignore storage or URL errors
    }
    return 'route1';
  }

  function saveSelectedRouteId(routeId) {
    const id = routeId === 'route2' ? 'route2' : 'route1';
    try {
      localStorage.setItem(ROUTE_PREF_KEY, id);
      const url = new URL(window.location.href);
      url.searchParams.set('rota', id === 'route2' ? '2' : '1');
      window.history.replaceState(null, '', url.toString());
    } catch {
      // Ignore storage or history errors
    }
  }

  function getMapLabelsPref() {
    try {
      return localStorage.getItem(MAP_LABELS_PREF_KEY) !== '0';
    } catch {
      return true;
    }
  }

  function setMapLabelsPref(enabled) {
    const on = Boolean(enabled);
    try {
      localStorage.setItem(MAP_LABELS_PREF_KEY, on ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
    document.body.classList.toggle('hide-map-labels', !on);
  }

  function updatePinMarkersVisibility(map, pinRecords, ctx = {}) {
    if (!map || !Array.isArray(pinRecords) || !pinRecords.length) return;
    const currentDist = Number(ctx.currentDist) || 0;
    const followCamera = ctx.followCamera !== false;
    const isAdminPaused = Boolean(ctx.isAdminPaused);

    const pitch = map.getPitch();
    const zoom = map.getZoom();
    const center = map.getCenter();
    const isTilted = pitch >= 20;

    const useCarRef = followCamera && !isAdminPaused && ctx.carLat != null && ctx.carLon != null;
    const refLat = useCarRef ? ctx.carLat : center.lat;
    const refLon = useCarRef ? ctx.carLon : center.lng;

    for (let i = 0; i < pinRecords.length; i++) {
      const rec = pinRecords[i];
      const pin = rec.pin;
      const dGeo = haversineMeters(refLat, refLon, pin.lat, pin.lon);
      const dRoute = pin.dist - currentDist;

      const culled = isTilted ? dGeo > 450 : false;
      const dimmed = !culled && isTilted && followCamera && !isAdminPaused
        ? (dRoute < -45 || dRoute > 340)
        : false;

      let labelHidden = false;
      if (pin.showOnMap === false || culled) {
        labelHidden = true;
      } else if (followCamera && !isAdminPaused) {
        const maxAhead = isTilted ? 250 : 320;
        labelHidden = !(dRoute >= -35 && dRoute <= maxAhead && dGeo <= maxAhead);
      } else if (isTilted) {
        labelHidden = dGeo > 260;
      } else {
        labelHidden = zoom < 15.0;
      }

      const isNear = !labelHidden && followCamera && !isAdminPaused && dRoute >= -15 && dRoute <= 110;

      if (rec.lastCulled !== culled) {
        rec.lastCulled = culled;
        rec.el.classList.toggle('pin-culled', culled);
      }
      if (rec.lastDimmed !== dimmed) {
        rec.lastDimmed = dimmed;
        rec.el.classList.toggle('pin-dimmed', dimmed);
      }
      if (rec.labelEl && rec.lastLabelHidden !== labelHidden) {
        rec.lastLabelHidden = labelHidden;
        rec.labelEl.classList.toggle('label-culled', labelHidden);
      }
      if (rec.lastNear !== isNear) {
        rec.lastNear = isNear;
        rec.el.classList.toggle('is-near', isNear);
      }
    }
  }

  function getStationType(typeId) {
    return STATION_TYPES[typeId] || STATION_TYPES.note;
  }

  function renderPinStickerSvg(typeId, size = 32) {
    const st = getStationType(typeId);
    return `
      <svg width="${size}" height="${Math.round(size * 1.18)}" viewBox="0 0 24 28" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 27s-9.5-7.4-9.5-15A9.5 9.5 0 1 1 21.5 12C21.5 19.6 12 27 12 27Z" fill="${st.color}" stroke="#f8fafc" stroke-width="1.5"/>
        ${st.glyph}
      </svg>`;
  }

  function renderStationBadgeSvg(typeId, size = 28) {
    const st = getStationType(typeId);
    return `
      <svg width="${size}" height="${size}" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <rect x="1.5" y="1.5" width="21" height="21" rx="6.5" fill="${st.color}"/>
        ${st.glyph}
      </svg>`;
  }

  function renderPinMarkerHtml(pin, size = 30) {
    const st = getStationType(pin.type);
    const labelHtml =
      pin.showOnMap !== false
        ? `<div class="pin-map-label" style="--pin-accent:${st.color}">
            <span class="pin-map-label-title">${escapeHtml(pin.title)}</span>
            ${pin.note ? `<span class="pin-map-label-note">${escapeHtml(pin.note)}</span>` : ''}
          </div>`
        : '';
    return `${labelHtml}${renderPinStickerSvg(pin.type, size)}`;
  }

  // --- Geo & Interpolation Math ---
  function haversineMeters(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const dLat = (lat2 - lat1) * DEG2RAD;
    const dLon = (lon2 - lon1) * DEG2RAD;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1 * DEG2RAD) * Math.cos(lat2 * DEG2RAD) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function computeBearing(lat1, lon1, lat2, lon2) {
    const y = Math.sin((lon2 - lon1) * DEG2RAD) * Math.cos(lat2 * DEG2RAD);
    const x =
      Math.cos(lat1 * DEG2RAD) * Math.sin(lat2 * DEG2RAD) -
      Math.sin(lat1 * DEG2RAD) * Math.cos(lat2 * DEG2RAD) * Math.cos((lon2 - lon1) * DEG2RAD);
    return ((Math.atan2(y, x) * RAD2DEG) + 360) % 360;
  }

  function normalizeDeltaAngle(a, b) {
    return ((b - a + 540) % 360) - 180;
  }

  function lerpAngle(a, b, t) {
    return (a + normalizeDeltaAngle(a, b) * t + 360) % 360;
  }

  function offsetLatLon(lat, lon, distanceMeters, bearingDeg) {
    if (!distanceMeters) return { lat, lon };
    const R = 6371000;
    const brng = bearingDeg * DEG2RAD;
    const lat1 = lat * DEG2RAD;
    const lon1 = lon * DEG2RAD;
    const dR = distanceMeters / R;
    const lat2 = Math.asin(
      Math.sin(lat1) * Math.cos(dR) + Math.cos(lat1) * Math.sin(dR) * Math.cos(brng)
    );
    const lon2 =
      lon1 +
      Math.atan2(
        Math.sin(brng) * Math.sin(dR) * Math.cos(lat1),
        Math.cos(dR) - Math.sin(lat1) * Math.sin(lat2)
      );
    return { lat: lat2 * RAD2DEG, lon: lon2 * RAD2DEG };
  }

  function rawPointAtDistance(route, dist) {
    const pts = route.points;
    const clamped = Math.max(0, Math.min(dist, route.totalDistance));
    let lo = 0;
    let hi = pts.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (pts[mid].dist <= clamped) lo = mid;
      else hi = mid;
    }
    const p0 = pts[lo];
    const p1 = pts[Math.min(lo + 1, pts.length - 1)];
    const segLen = p1.dist - p0.dist;
    const t = segLen > 0.001 ? (clamped - p0.dist) / segLen : 0;
    return {
      lat: p0.lat + (p1.lat - p0.lat) * t,
      lon: p0.lon + (p1.lon - p0.lon) * t,
      alt: p0.alt + (p1.alt - p0.alt) * t
    };
  }

  function sampleAtDistance(route, dist) {
    const pts = route.points;
    if (!pts.length) return null;
    const clamped = Math.max(0, Math.min(dist, route.totalDistance));

    let lo = 0;
    let hi = pts.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (pts[mid].dist <= clamped) lo = mid;
      else hi = mid;
    }

    const p0 = pts[lo];
    const p1 = pts[Math.min(lo + 1, pts.length - 1)];
    const segLen = p1.dist - p0.dist;
    const t = segLen > 0.001 ? Math.max(0, Math.min(1, (clamped - p0.dist) / segLen)) : 0;

    const lat = p0.lat + (p1.lat - p0.lat) * t;
    const lon = p0.lon + (p1.lon - p0.lon) * t;
    const alt = p0.alt + (p1.alt - p0.alt) * t;
    const speedKmh = p0.speedKmh + (p1.speedKmh - p0.speedKmh) * t;

    const backPt = rawPointAtDistance(route, Math.max(0, clamped - 6));
    const fwdPt = rawPointAtDistance(route, Math.min(route.totalDistance, clamped + 6));
    const heading =
      haversineMeters(backPt.lat, backPt.lon, fwdPt.lat, fwdPt.lon) > 0.5
        ? computeBearing(backPt.lat, backPt.lon, fwdPt.lat, fwdPt.lon)
        : computeBearing(p0.lat, p0.lon, p1.lat, p1.lon);

    return { lat, lon, alt, speedKmh, heading, dist: clamped, index: lo };
  }

  function findNearestOnRoute(route, lat, lon) {
    const pts = (route && route.points) || [];
    let bestDist = Infinity;
    let bestRouteDist = 0;
    for (let i = 0; i < pts.length; i++) {
      const d = haversineMeters(lat, lon, pts[i].lat, pts[i].lon);
      if (d < bestDist) {
        bestDist = d;
        bestRouteDist = pts[i].dist;
      }
    }
    return { dist: bestRouteDist, offsetMeters: bestDist };
  }

  function findNearestDistOnRoute(route, lat, lon) {
    return findNearestOnRoute(route, lat, lon).dist;
  }

  // --- MapLibre 3D Drone Map Factory ---
  function createDroneMap(containerId, initialCenter = [32.4745, 37.9627]) {
    if (window.pmtiles && !window.__pmtilesRegistered) {
      const protocol = new window.pmtiles.Protocol();
      maplibregl.addProtocol('pmtiles', protocol.tile);
      window.__pmtilesRegistered = true;
    }

    const heightExpr = [
      'case',
      ['has', 'height'], ['get', 'height'],
      ['has', 'num_floors'], ['*', ['get', 'num_floors'], 3.4],
      9.5
    ];

    const fallbackColorExpr = [
      'interpolate',
      ['linear'],
      heightExpr,
      4, '#d6cfc4',
      12, '#dedad2',
      22, '#cfd6df',
      45, '#b8c4d4'
    ];

    const style = {
      version: 8,
      light: {
        anchor: 'map',
        color: '#fff6e8',
        intensity: 0.45,
        position: [1.5, 210, 42]
      },
      sky: {
        'sky-color': '#1e2f4a',
        'sky-horizon-blend': 0.4,
        'horizon-color': '#9fb5cc',
        'horizon-fog-blend': 0.3,
        'fog-color': '#9fb5cc',
        'fog-ground-blend': 0.12
      },
      sources: {
        esriSat: {
          type: 'raster',
          tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
          tileSize: 256,
          maxzoom: 19,
          attribution: 'Esri'
        },
        ...(IS_MOBILE ? {} : {
          esriLabels: {
            type: 'raster',
            tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'],
            tileSize: 256,
            maxzoom: 19
          }
        }),
        terrainDem: {
          type: 'raster-dem',
          tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
          encoding: 'terrarium',
          tileSize: 256,
          maxzoom: 15
        },
        overtureBuildings: {
          type: 'vector',
          url: 'pmtiles://https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/2026-11-18.0/buildings.pmtiles',
          attribution: 'Overture Maps'
        }
      },
      ...(IS_MOBILE ? {} : {
        terrain: {
          source: 'terrainDem',
          exaggeration: 1.35
        }
      }),
      layers: [
        { id: 'layer-esri-sat', type: 'raster', source: 'esriSat' },
        ...(IS_MOBILE ? [] : [{ id: 'layer-esri-labels', type: 'raster', source: 'esriLabels' }]),
        {
          id: '3d-buildings',
          type: 'fill-extrusion',
          source: 'overtureBuildings',
          'source-layer': 'building',
          minzoom: IS_MOBILE ? 14.5 : 14,
          filter: ['all', ['!=', ['get', 'is_underground'], true], ['!=', ['get', 'has_parts'], true]],
          paint: {
            'fill-extrusion-color': ['case', ['has', 'facade_color'], ['to-color', ['get', 'facade_color'], '#dedad2'], fallbackColorExpr],
            'fill-extrusion-height': heightExpr,
            'fill-extrusion-base': ['coalesce', ['get', 'min_height'], 0],
            'fill-extrusion-opacity': 0.84,
            'fill-extrusion-vertical-gradient': true
          }
        },
        {
          id: '3d-building-parts',
          type: 'fill-extrusion',
          source: 'overtureBuildings',
          'source-layer': 'building_part',
          minzoom: IS_MOBILE ? 15 : 14.5,
          filter: ['!=', ['get', 'is_underground'], true],
          paint: {
            'fill-extrusion-color': ['case', ['has', 'facade_color'], ['to-color', ['get', 'facade_color'], '#dedad2'], fallbackColorExpr],
            'fill-extrusion-height': heightExpr,
            'fill-extrusion-base': ['coalesce', ['get', 'min_height'], 0],
            'fill-extrusion-opacity': 0.86,
            'fill-extrusion-vertical-gradient': true
          }
        }
      ]
    };

    const map = new maplibregl.Map({
      container: containerId,
      style,
      center: initialCenter,
      zoom: CAMERA_PRESETS.drone.zoom,
      pitch: CAMERA_PRESETS.drone.pitch,
      bearing: 0,
      maxPitch: 85,
      pixelRatio: IS_MOBILE ? Math.min(window.devicePixelRatio || 1, 1.5) : Math.min(window.devicePixelRatio || 1, 2),
      antialias: !IS_MOBILE,
      fadeDuration: 0
    });

    // Suppress transient tile abort/network chatter while keeping genuine errors
    map.on('error', (e) => {
      if (e && e.error && e.error.name === 'AbortError') return;
      if (e && e.sourceId && (e.sourceId === 'terrainDem' || e.sourceId === 'overtureBuildings')) return;
      if (e && e.error) console.warn('Map warning:', e.error.message || e.error);
    });

    return map;
  }

  function setupRouteLayers(map) {
    map.addSource('route-full', {
      type: 'geojson',
      lineMetrics: true,
      data: { type: 'Feature', geometry: { type: 'LineString', coordinates: [] } }
    });

    const beforeLayer = map.getLayer('3d-buildings') ? '3d-buildings' : undefined;

    map.addLayer(
      {
        id: 'route-casing',
        type: 'line',
        source: 'route-full',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#090d16', 'line-width': 9, 'line-opacity': 0.72 }
      },
      beforeLayer
    );

    map.addLayer(
      {
        id: 'route-remaining',
        type: 'line',
        source: 'route-full',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-gradient': ['interpolate', ['linear'], ['line-progress'], 0, '#f59e0b', 1, '#f59e0b'],
          'line-width': 4.8,
          'line-opacity': 0.92
        }
      },
      beforeLayer
    );
  }

  function updateRouteProgress(map, progressRatio, options = {}) {
    if (!map.getLayer('route-remaining')) return;
    const { hideAhead = false, revealUntilRatio = 0, revealColor = '#f59e0b' } = options;

    if (map.getLayer('route-casing')) {
      map.setLayoutProperty('route-casing', 'visibility', hideAhead ? 'none' : 'visible');
    }

    const r = Math.max(0, Math.min(1, progressRatio || 0));
    let grad;

    if (!hideAhead) {
      if (r <= 0.002) {
        grad = ['interpolate', ['linear'], ['line-progress'], 0, '#f59e0b', 1, '#f59e0b'];
      } else if (r >= 0.998) {
        grad = ['interpolate', ['linear'], ['line-progress'], 0, '#38bdf8', 1, '#38bdf8'];
      } else {
        const p1 = Math.max(0.0005, r - 0.001);
        const p2 = Math.min(0.9995, r + 0.001);
        grad = ['interpolate', ['linear'], ['line-progress'], 0, '#38bdf8', p1, '#38bdf8', p2, '#f59e0b', 1, '#f59e0b'];
      }
    } else {
      const T = 'rgba(0,0,0,0)';
      const rev = Math.max(r, Math.max(0, Math.min(1, revealUntilRatio || 0)));
      if (rev <= 0.002) {
        grad = ['interpolate', ['linear'], ['line-progress'], 0, T, 1, T];
      } else if (r <= 0.002) {
        if (rev >= 0.998) {
          grad = ['interpolate', ['linear'], ['line-progress'], 0, revealColor, 1, revealColor];
        } else {
          const e1 = Math.max(0.0005, rev - 0.001);
          const e2 = Math.min(0.9995, e1 + 0.002);
          grad = ['interpolate', ['linear'], ['line-progress'], 0, revealColor, e1, revealColor, e2, T, 1, T];
        }
      } else if (r >= 0.998) {
        grad = ['interpolate', ['linear'], ['line-progress'], 0, '#38bdf8', 1, '#38bdf8'];
      } else if (rev <= r + 0.003) {
        const p1 = Math.max(0.0005, r - 0.001);
        const p2 = Math.min(0.9995, r + 0.001);
        grad = ['interpolate', ['linear'], ['line-progress'], 0, '#38bdf8', p1, '#38bdf8', p2, T, 1, T];
      } else if (rev >= 0.998) {
        const p1 = Math.max(0.0005, r - 0.001);
        const p2 = Math.min(0.9995, r + 0.001);
        grad = ['interpolate', ['linear'], ['line-progress'], 0, '#38bdf8', p1, '#38bdf8', p2, revealColor, 1, revealColor];
      } else {
        const p1 = Math.max(0.0005, r - 0.001);
        const p2 = Math.min(0.996, Math.max(p1 + 0.001, r + 0.001));
        const p3 = Math.min(0.998, Math.max(p2 + 0.001, rev - 0.001));
        const p4 = Math.min(0.9995, p3 + 0.0015);
        grad = ['interpolate', ['linear'], ['line-progress'], 0, '#38bdf8', p1, '#38bdf8', p2, revealColor, p3, revealColor, p4, T, 1, T];
      }
    }

    map.setPaintProperty('route-remaining', 'line-gradient', grad);
  }

  function setBuildingsVisible(map, visible) {
    const val = visible ? 'visible' : 'none';
    if (map.getLayer('3d-buildings')) map.setLayoutProperty('3d-buildings', 'visibility', val);
    if (map.getLayer('3d-building-parts')) map.setLayoutProperty('3d-building-parts', 'visibility', val);
  }

  function setTerrainEnabled(map, enabled) {
    try {
      if (enabled) {
        map.setTerrain({ source: 'terrainDem', exaggeration: 1.35 });
      } else {
        map.setTerrain(null);
      }
    } catch {
      // Ignore if style is still loading
    }
  }

  function createCarMarker(map, lngLat) {
    const el = document.createElement('div');
    el.className = 'car-marker';
    el.innerHTML = `
      <svg viewBox="0 0 60 84" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="headBeam" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stop-color="#f8fafc" stop-opacity="0.38"/>
            <stop offset="100%" stop-color="#f8fafc" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <polygon points="17,22 43,22 52,0 8,0" fill="url(#headBeam)"/>
        <rect x="14" y="20" width="32" height="52" rx="10" fill="#f8fafc" stroke="#0f172a" stroke-width="2.5"/>
        <rect x="18" y="29" width="24" height="15" rx="4" fill="#1e293b"/>
        <rect x="19" y="54" width="22" height="9" rx="3.5" fill="#334155"/>
        <rect x="17" y="67" width="8" height="2.8" rx="1.4" fill="#dc2626"/>
        <rect x="35" y="67" width="8" height="2.8" rx="1.4" fill="#dc2626"/>
      </svg>`;

    return new maplibregl.Marker({
      element: el,
      rotationAlignment: 'map',
      pitchAlignment: 'map'
    })
      .setLngLat(lngLat)
      .addTo(map);
  }

  function createEndpointMarker(map, label, kind, lngLat) {
    const el = document.createElement('div');
    el.className = `endpoint-marker ${kind}`;
    el.textContent = label;
    return new maplibregl.Marker({ element: el }).setLngLat(lngLat).addTo(map);
  }

  // --- Static pins.json + Local Cache ---
  async function loadPins(pinsUrl = './pins.json') {
    try {
      const res = await fetch(`${pinsUrl}?v=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (Array.isArray(data)) {
        return normalizePins(data);
      }
    } catch {
      // Fallback to local cache when opened via file:// or offline
    }
    return loadLocalCachedPins();
  }

  function loadLocalCachedPins() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(raw) ? normalizePins(raw) : [];
    } catch {
      return [];
    }
  }

  function saveLocalCachedPins(pins) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizePins(pins)));
  }

  function normalizePins(list) {
    return list
      .filter((p) => p && typeof p.lat === 'number' && typeof p.lon === 'number' && p.title)
      .map((p, idx) => ({
        id: p.id || `pin_${idx}_${Math.round(p.dist || 0)}`,
        type: STATION_TYPES[p.type] ? p.type : 'note',
        title: String(p.title),
        note: p.note ? String(p.note) : '',
        lat: Number(p.lat),
        lon: Number(p.lon),
        dist: typeof p.dist === 'number' ? Number(p.dist) : 0,
        routeId: p.routeId === 'route1' || p.routeId === 'route2' || p.routeId === 'all' ? p.routeId : 'all',
        hasExplicitRouteId: Boolean(p.hasExplicitRouteId || p.routeId),
        showOnMap: typeof p.showOnMap === 'boolean' ? p.showOnMap : true
      }))
      .sort((a, b) => a.dist - b.dist);
  }

  function resolvePinsForRoute(allPins, routeId, routeData) {
    if (!Array.isArray(allPins) || !routeData) return [];
    const targetRouteId = routeId === 'route2' ? 'route2' : 'route1';
    const out = [];

    for (const pin of allPins) {
      if (!pin || typeof pin.lat !== 'number' || typeof pin.lon !== 'number' || !pin.title) continue;
      const rId = pin.routeId === 'route1' || pin.routeId === 'route2' || pin.routeId === 'all' ? pin.routeId : 'all';
      if (rId !== 'all' && rId !== targetRouteId) continue;

      const nearest = findNearestOnRoute(routeData, pin.lat, pin.lon);
      if (!pin.hasExplicitRouteId && nearest.offsetMeters > 75) continue;

      let effectiveDist = Number(nearest.dist.toFixed(2));
      const rawDist = typeof pin.dist === 'number' ? Number(pin.dist) : 0;
      if (rId === targetRouteId) {
        effectiveDist = rawDist;
      } else if (rawDist >= 0 && rawDist <= routeData.totalDistance) {
        const ptAtSaved = rawPointAtDistance(routeData, rawDist);
        if (haversineMeters(ptAtSaved.lat, ptAtSaved.lon, pin.lat, pin.lon) <= 30) {
          effectiveDist = rawDist;
        }
      }

      out.push({
        ...pin,
        routeId: rId,
        showOnMap: typeof pin.showOnMap === 'boolean' ? pin.showOnMap : true,
        rawDist,
        dist: effectiveDist
      });
    }

    return out.sort((a, b) => a.dist - b.dist);
  }

  // --- Street View Deep Link ---
  function openStreetView(lat, lon, heading) {
    const url = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lon}&heading=${Math.round(heading)}&pitch=0`;
    window.open(url, '_blank', 'noopener');
  }

  // --- Google Earth 3D Drone Tour (.kml gx:Tour) ---
  function escapeXml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function downloadGoogleEarthTour(route, pins = [], routeId = 'route1') {
    if (!route || !route.points || route.points.length < 2) return;
    const routeLabel = route.label || (routeId === 'route2' ? '2. Rota' : '1. Rota');
    const fileSlug = routeId === 'route2' ? '2-rota' : '1-rota';

    const total = route.totalDistance;
    const step = 28; // sample every ~28m for smooth flight
    const tourItems = [];
    let prevBearing = null;

    for (let d = 0; d <= total; d += step) {
      const s = sampleAtDistance(route, d);
      const look = sampleAtDistance(route, Math.min(total, d + 35));
      const h = haversineMeters(s.lat, s.lon, look.lat, look.lon) > 1
        ? computeBearing(s.lat, s.lon, look.lat, look.lon)
        : s.heading;
      const smoothH = prevBearing === null ? h : lerpAngle(prevBearing, h, 0.55);
      prevBearing = smoothH;

      const duration = d === 0 ? 1.8 : 1.15;
      const flyMode = d === 0 ? 'bounce' : 'smooth';
      tourItems.push(`
      <gx:FlyTo>
        <gx:duration>${duration}</gx:duration>
        <gx:flyToMode>${flyMode}</gx:flyToMode>
        <LookAt>
          <longitude>${s.lon.toFixed(6)}</longitude>
          <latitude>${s.lat.toFixed(6)}</latitude>
          <altitude>0</altitude>
          <heading>${smoothH.toFixed(1)}</heading>
          <tilt>72</tilt>
          <range>52</range>
          <altitudeMode>relativeToGround</altitudeMode>
        </LookAt>
      </gx:FlyTo>`);
    }

    const lineCoords = route.points.map((p) => `${p.lon.toFixed(6)},${p.lat.toFixed(6)},0`).join(' ');
    const pinPlacemarks = pins
      .map((p) => {
        const st = getStationType(p.type);
        const desc = p.note ? `${st.label} — ${p.note}` : st.label;
        return `
    <Placemark>
      <name>${escapeXml(p.title)}</name>
      <description>${escapeXml(desc)}</description>
      <Point>
        <coordinates>${p.lon.toFixed(6)},${p.lat.toFixed(6)},0</coordinates>
      </Point>
    </Placemark>`;
      })
      .join('');

    const kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2">
  <Document>
    <name>${escapeXml(`Ehliyet ${routeLabel}`)} - Drone Turu</name>
    <Style id="routeStyle">
      <LineStyle>
        <color>ff0b9ef5</color>
        <width>5</width>
      </LineStyle>
    </Style>
    <gx:Tour>
      <name>3D Drone Uçuşunu Başlat</name>
      <gx:Playlist>${tourItems.join('')}
      </gx:Playlist>
    </gx:Tour>
    <Placemark>
      <name>Rota Çizgisi</name>
      <styleUrl>#routeStyle</styleUrl>
      <LineString>
        <tessellate>1</tessellate>
        <coordinates>${lineCoords}</coordinates>
      </LineString>
    </Placemark>${pinPlacemarks}
  </Document>
</kml>
`;

    triggerDownload(`ehliyet-${fileSlug}-drone-turu.kml`, kml, 'application/vnd.google-earth.kml+xml');
  }

  function triggerDownload(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(a.href);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  window.RotaCore = {
    IS_MOBILE,
    ICONS,
    STATION_TYPES,
    CAMERA_PRESETS,
    ROUNDABOUTS,
    ROUNDABOUTS_BY_ROUTE,
    getRoundabouts,
    getRouteById,
    getInitialRouteId,
    saveSelectedRouteId,
    getMapLabelsPref,
    setMapLabelsPref,
    getStationType,
    renderPinStickerSvg,
    renderStationBadgeSvg,
    renderPinMarkerHtml,
    haversineMeters,
    computeBearing,
    normalizeDeltaAngle,
    lerpAngle,
    offsetLatLon,
    rawPointAtDistance,
    sampleAtDistance,
    findNearestOnRoute,
    findNearestDistOnRoute,
    createDroneMap,
    setupRouteLayers,
    updateRouteProgress,
    setBuildingsVisible,
    setTerrainEnabled,
    createCarMarker,
    createEndpointMarker,
    loadPins,
    loadLocalCachedPins,
    saveLocalCachedPins,
    normalizePins,
    resolvePinsForRoute,
    updatePinMarkersVisibility,
    openStreetView,
    downloadGoogleEarthTour,
    triggerDownload,
    escapeHtml
  };
})();
