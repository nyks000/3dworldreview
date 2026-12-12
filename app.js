import * as FB from './firebase-client.js?v=4';
import { createCar3DLayer } from './car3d.js?v=5';

(() => {
  'use strict';

  const C = window.RotaCore;

  const state = {
    route: null,
    pins: [],
    currentDist: 0,
    isPlaying: false,
    speedMultiplier: 1,
    cameraMode: 'drone',
    showBuildings: true,
    showTerrain: !C.IS_MOBILE,
    followCamera: true,
    camState: { lon: 32.4745, lat: 37.9627, bearing: 0, pitch: 62, zoom: 17.5 },
    lastFrameTime: null,
    lastGradRatio: -1,
    lastHudDistStr: '',
    lastPct: -1,
    lastBannerPinId: null,
    lastBannerDistText: '',
    lastCarDist: null,
    car3d: null,
    carMarker: null,
    pinMarkers: [],
    scrubbing: false
  };

  const el = {
    hudDist: document.getElementById('hudDist'),
    hudTotal: document.getElementById('hudTotal'),
    btnCam: document.getElementById('btnCam'),
    icoCam: document.getElementById('icoCam'),
    camLabel: document.getElementById('camLabel'),
    btnStreetView: document.getElementById('btnStreetView'),
    btnMenu: document.getElementById('btnMenu'),
    menuPopover: document.getElementById('menuPopover'),
    toggleBuildings: document.getElementById('toggleBuildings'),
    toggleTerrain: document.getElementById('toggleTerrain'),
    btnGoogleEarth: document.getElementById('btnGoogleEarth'),
    icoEarth: document.getElementById('icoEarth'),
    pinBanner: document.getElementById('pinBanner'),
    pinBannerIcon: document.getElementById('pinBannerIcon'),
    pinBannerTitle: document.getElementById('pinBannerTitle'),
    pinBannerNote: document.getElementById('pinBannerNote'),
    pinBannerDist: document.getElementById('pinBannerDist'),
    freeCamPill: document.getElementById('freeCamPill'),
    icoLocate: document.getElementById('icoLocate'),
    scrubber: document.getElementById('scrubber'),
    scrubberFill: document.getElementById('scrubberFill'),
    scrubberPins: document.getElementById('scrubberPins'),
    scrubberThumb: document.getElementById('scrubberThumb'),
    btnPlay: document.getElementById('btnPlay'),
    speedGroup: document.getElementById('speedGroup'),
    btnStations: document.getElementById('btnStations'),
    icoStations: document.getElementById('icoStations'),
    stationCount: document.getElementById('stationCount'),
    stationsSheet: document.getElementById('stationsSheet'),
    btnCloseSheet: document.getElementById('btnCloseSheet'),
    stationsList: document.getElementById('stationsList'),
    toast: document.getElementById('toast')
  };

  // Inject crisp SVG icons
  el.icoCam.innerHTML = C.ICONS.camera;
  el.btnStreetView.innerHTML = C.ICONS.streetView;
  el.btnMenu.innerHTML = C.ICONS.layers;
  el.icoEarth.innerHTML = C.ICONS.globe;
  el.icoLocate.innerHTML = C.ICONS.locate;
  el.btnPlay.innerHTML = C.ICONS.play;
  el.icoStations.innerHTML = C.ICONS.list;
  el.btnCloseSheet.innerHTML = C.ICONS.close;
  el.toggleTerrain.classList.toggle('on', state.showTerrain);

  const map = C.createDroneMap('map');

  ['dragstart', 'rotatestart', 'pitchstart', 'wheel'].forEach((evt) => {
    map.on(evt, (e) => {
      if (e.originalEvent && state.followCamera) {
        state.followCamera = false;
        el.freeCamPill.classList.remove('hidden');
      }
    });
  });

  map.on('load', () => {
    C.setupRouteLayers(map);
    try {
      state.car3d = createCar3DLayer(map);
      map.addLayer(state.car3d.layer);
    } catch (err) {
      console.warn('3D car fallback:', err);
      state.car3d = null;
      state.carMarker = C.createCarMarker(map, [32.4745, 37.9627]);
    }
    initRoute(window.DEFAULT_ROUTE);
    FB.subscribePins(
      (pins) => {
        state.pins = pins;
        renderPins();
      },
      async () => {
        state.pins = await C.loadPins('./pins.json');
        renderPins();
      }
    );
    setPlaying(true);
    requestAnimationFrame(tick);
  });

  function initRoute(routeData) {
    state.route = routeData;
    state.currentDist = 0;
    el.hudTotal.textContent = `/ ${(routeData.totalDistance / 1000).toFixed(1)} km`;

    const coords = routeData.points.map((p) => [p.lon, p.lat]);
    map.getSource('route-full').setData({
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: coords }
    });

    const p0 = routeData.points[0];
    const pN = routeData.points[routeData.points.length - 1];
    C.createEndpointMarker(map, 'A', 'start', [p0.lon, p0.lat]);
    C.createEndpointMarker(map, 'B', 'end', [pN.lon, pN.lat]);

    const s0 = C.sampleAtDistance(state.route, 0);
    applyCarAndCamera(s0, 1, true);
    updateHUD(s0);
    updateCompletedLine(true);
  }

  function renderPins() {
    state.pinMarkers.forEach((m) => m.remove());
    state.pinMarkers = [];
    el.stationCount.textContent = state.pins.length;

    // Scrubber pin dots
    el.scrubberPins.innerHTML = '';
    const total = state.route ? state.route.totalDistance : 1;
    state.pins.forEach((pin) => {
      const st = C.getStationType(pin.type);
      const dot = document.createElement('span');
      dot.className = 'scrubber-pin-dot';
      dot.style.left = `${(pin.dist / total) * 100}%`;
      dot.style.background = st.color;
      el.scrubberPins.appendChild(dot);

      // Map sticker marker
      const mEl = document.createElement('div');
      mEl.className = 'pin-sticker-marker';
      mEl.innerHTML = C.renderPinStickerSvg(pin.type, 30);

      const popupHtml = `
        <div class="popup-head">
          ${C.renderStationBadgeSvg(pin.type, 24)}
          <div class="popup-title">${C.escapeHtml(pin.title)}</div>
        </div>
        <div class="popup-note">${C.escapeHtml(pin.note || st.label)} • ${(pin.dist / 1000).toFixed(2)} km</div>
        <div class="popup-btns">
          <button class="popup-btn primary" data-act="go">Buraya Git</button>
          <button class="popup-btn" data-act="sv">Sokak</button>
        </div>
      `;

      const popup = new maplibregl.Popup({ offset: 18 }).setHTML(popupHtml);
      popup.on('open', () => {
        const root = popup.getElement();
        root.querySelector('[data-act="go"]').onclick = () => {
          jumpToDist(Math.max(0, pin.dist - 35));
          popup.remove();
        };
        root.querySelector('[data-act="sv"]').onclick = () => {
          const s = C.sampleAtDistance(state.route, pin.dist);
          C.openStreetView(pin.lat, pin.lon, s ? s.heading : 0);
        };
      });

      const marker = new maplibregl.Marker({ element: mEl, anchor: 'bottom' })
        .setLngLat([pin.lon, pin.lat])
        .setPopup(popup)
        .addTo(map);
      state.pinMarkers.push(marker);
    });

    // Bottom sheet list
    if (!state.pins.length) {
      el.stationsList.innerHTML = `
        <div class="empty-box">
          Henüz işaretli istasyon yok.<br/>
          Eğitmen <strong>/admin</strong> üzerinden park ve manevra noktalarını eklediğinde burada listelenecek.
        </div>`;
      return;
    }

    el.stationsList.innerHTML = '';
    state.pins.forEach((pin) => {
      const st = C.getStationType(pin.type);
      const row = document.createElement('div');
      row.className = 'station-row';
      row.innerHTML = `
        <div style="flex-shrink:0;display:flex;">${C.renderStationBadgeSvg(pin.type, 32)}</div>
        <div class="station-row-main">
          <div class="station-row-top">
            <span class="station-row-title">${C.escapeHtml(pin.title)}</span>
            <span class="station-row-dist">${(pin.dist / 1000).toFixed(2)} km</span>
          </div>
          ${pin.note ? `<div class="station-row-note">${C.escapeHtml(pin.note)}</div>` : `<div class="station-row-note">${C.escapeHtml(st.label)}</div>`}
        </div>
        <div class="row-actions">
          <button class="mini-icon-btn" title="Sokak Görünümü">${C.ICONS.streetView}</button>
        </div>
      `;
      row.querySelector('.station-row-main').onclick = () => {
        jumpToDist(Math.max(0, pin.dist - 35));
        el.stationsSheet.classList.add('hidden');
      };
      row.querySelector('.mini-icon-btn').onclick = (e) => {
        e.stopPropagation();
        const s = C.sampleAtDistance(state.route, pin.dist);
        C.openStreetView(pin.lat, pin.lon, s ? s.heading : 0);
      };
      el.stationsList.appendChild(row);
    });
  }

  function updateCompletedLine(force = false) {
    if (!state.route) return;
    const ratio = state.route.totalDistance > 0 ? state.currentDist / state.route.totalDistance : 0;
    if (!force && Math.abs(ratio - state.lastGradRatio) < 0.002) return;
    state.lastGradRatio = ratio;
    C.updateRouteProgress(map, ratio);
  }

  function isCameraSettled(sample) {
    if (!state.followCamera) return true;
    const preset = C.CAMERA_PRESETS[state.cameraMode];
    const p1 = C.rawPointAtDistance(state.route, Math.min(state.route.totalDistance, sample.dist + 10));
    const p2 = C.rawPointAtDistance(state.route, Math.min(state.route.totalDistance, sample.dist + 42));
    const targetBearing =
      state.cameraMode === 'top'
        ? 0
        : C.haversineMeters(p1.lat, p1.lon, p2.lat, p2.lon) > 1
          ? C.computeBearing(p1.lat, p1.lon, p2.lat, p2.lon)
          : sample.heading;
    const targetCenter = C.offsetLatLon(sample.lat, sample.lon, preset.lookAhead, targetBearing);
    const dBearing = Math.abs((((targetBearing - state.camState.bearing) + 540) % 360) - 180);
    return (
      Math.abs(targetCenter.lon - state.camState.lon) < 1e-7 &&
      Math.abs(targetCenter.lat - state.camState.lat) < 1e-7 &&
      dBearing < 0.08 &&
      Math.abs(preset.pitch - state.camState.pitch) < 0.03 &&
      Math.abs(preset.zoom - state.camState.zoom) < 0.01
    );
  }

  function tick(now) {
    if (state.lastFrameTime === null) state.lastFrameTime = now;
    const dt = Math.min(0.1, (now - state.lastFrameTime) / 1000);
    state.lastFrameTime = now;

    if (state.route) {
      if (state.isPlaying) {
        const cur = C.sampleAtDistance(state.route, state.currentDist);
        const effKmh = Math.max(18, cur.speedKmh || 0);
        state.currentDist += (effKmh / 3.6) * state.speedMultiplier * dt;

        if (state.currentDist >= state.route.totalDistance) {
          state.currentDist = state.route.totalDistance;
          setPlaying(false);
        }

        const sample = C.sampleAtDistance(state.route, state.currentDist);
        applyCarAndCamera(sample, dt, false);
        updateHUD(sample);
        updateCompletedLine(false);
      } else {
        const sample = C.sampleAtDistance(state.route, state.currentDist);
        if (!isCameraSettled(sample)) {
          applyCarAndCamera(sample, dt, false);
        }
      }
    }

    requestAnimationFrame(tick);
  }

  function applyCarAndCamera(sample, dt, instant) {
    if (state.car3d) {
      const a1 = C.rawPointAtDistance(state.route, Math.min(state.route.totalDistance, sample.dist + 8));
      const a2 = C.rawPointAtDistance(state.route, Math.min(state.route.totalDistance, sample.dist + 26));
      const headingAhead =
        C.haversineMeters(a1.lat, a1.lon, a2.lat, a2.lon) > 1
          ? C.computeBearing(a1.lat, a1.lon, a2.lat, a2.lon)
          : sample.heading;
      const turnDeltaDeg = C.normalizeDeltaAngle(sample.heading, headingAhead);
      const targetSteerRad = Math.max(-0.48, Math.min(0.48, ((turnDeltaDeg * Math.PI) / 180) * 0.85));
      const rawDelta = state.lastCarDist === null || instant ? 0 : sample.dist - state.lastCarDist;
      const deltaDist = Math.abs(rawDelta) > 80 ? 0 : rawDelta;
      state.lastCarDist = sample.dist;
      state.car3d.update({
        lon: sample.lon,
        lat: sample.lat,
        heading: sample.heading,
        targetSteerRad,
        deltaDist,
        isPlaying: state.isPlaying,
        dt
      });
    } else if (state.carMarker) {
      state.carMarker.setLngLat([sample.lon, sample.lat]);
      state.carMarker.setRotation(sample.heading);
    }
    if (!state.followCamera) return;

    const preset = C.CAMERA_PRESETS[state.cameraMode];
    const p1 = C.rawPointAtDistance(state.route, Math.min(state.route.totalDistance, sample.dist + 10));
    const p2 = C.rawPointAtDistance(state.route, Math.min(state.route.totalDistance, sample.dist + 42));
    const targetBearing =
      state.cameraMode === 'top'
        ? 0
        : C.haversineMeters(p1.lat, p1.lon, p2.lat, p2.lon) > 1
          ? C.computeBearing(p1.lat, p1.lon, p2.lat, p2.lon)
          : sample.heading;

    const targetCenter = C.offsetLatLon(sample.lat, sample.lon, preset.lookAhead, targetBearing);

    if (instant) {
      state.camState.lon = targetCenter.lon;
      state.camState.lat = targetCenter.lat;
      state.camState.bearing = targetBearing;
      state.camState.pitch = preset.pitch;
      state.camState.zoom = preset.zoom;
    } else {
      const kPos = 1 - Math.exp(-5.8 * dt);
      const kRot = 1 - Math.exp(-3.8 * dt);
      const kZoom = 1 - Math.exp(-4.2 * dt);
      state.camState.lon += (targetCenter.lon - state.camState.lon) * kPos;
      state.camState.lat += (targetCenter.lat - state.camState.lat) * kPos;
      state.camState.bearing = C.lerpAngle(state.camState.bearing, targetBearing, kRot);
      state.camState.pitch += (preset.pitch - state.camState.pitch) * kZoom;
      state.camState.zoom += (preset.zoom - state.camState.zoom) * kZoom;
    }

    map.jumpTo({
      center: [state.camState.lon, state.camState.lat],
      bearing: state.camState.bearing,
      pitch: state.camState.pitch,
      zoom: state.camState.zoom
    });
  }

  function updateHUD(sample) {
    const distStr = (sample.dist / 1000).toFixed(1);
    if (distStr !== state.lastHudDistStr) {
      state.lastHudDistStr = distStr;
      el.hudDist.textContent = distStr;
    }

    const pct = state.route.totalDistance > 0 ? (sample.dist / state.route.totalDistance) * 100 : 0;
    if (Math.abs(pct - state.lastPct) >= 0.05) {
      state.lastPct = pct;
      el.scrubberFill.style.width = `${pct}%`;
      el.scrubberThumb.style.left = `${pct}%`;
    }

    const nearPin = state.pins.find((p) => p.dist >= sample.dist - 15 && p.dist - sample.dist <= 110);
    if (nearPin) {
      const d = Math.max(0, Math.round(nearPin.dist - sample.dist));
      const dText = d === 0 ? 'Şimdi' : `${d} m`;
      if (state.lastBannerPinId !== nearPin.id) {
        state.lastBannerPinId = nearPin.id;
        el.pinBannerIcon.innerHTML = C.renderStationBadgeSvg(nearPin.type, 30);
        el.pinBannerTitle.textContent = nearPin.title;
        el.pinBannerNote.textContent = nearPin.note || C.getStationType(nearPin.type).label;
        el.pinBanner.classList.remove('hidden');
      }
      if (state.lastBannerDistText !== dText) {
        state.lastBannerDistText = dText;
        el.pinBannerDist.textContent = dText;
      }
    } else if (state.lastBannerPinId !== null) {
      state.lastBannerPinId = null;
      state.lastBannerDistText = '';
      el.pinBanner.classList.add('hidden');
    }
  }

  function setPlaying(play) {
    state.isPlaying = play;
    el.btnPlay.innerHTML = play ? C.ICONS.pause : C.ICONS.play;
    if (state.route && state.car3d) {
      const s = C.sampleAtDistance(state.route, state.currentDist);
      applyCarAndCamera(s, 0.016, true);
    }
  }

  function jumpToDist(dist, lockCamera = true) {
    if (!state.route) return;
    state.currentDist = Math.max(0, Math.min(state.route.totalDistance, dist));
    if (lockCamera) {
      state.followCamera = true;
      el.freeCamPill.classList.add('hidden');
    }
    const s = C.sampleAtDistance(state.route, state.currentDist);
    applyCarAndCamera(s, 1, lockCamera);
    updateHUD(s);
    updateCompletedLine(true);
  }

  function cycleCameraMode() {
    const order = ['drone', 'top'];
    const next = order[(order.indexOf(state.cameraMode) + 1) % order.length];
    state.cameraMode = next;
    state.followCamera = true;
    el.freeCamPill.classList.add('hidden');
    el.camLabel.textContent = C.CAMERA_PRESETS[next].short;
  }

  // Scrubber pointer events (touch + mouse)
  function scrubAtClientX(clientX) {
    if (!state.route) return;
    const rect = el.scrubber.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    jumpToDist(ratio * state.route.totalDistance, false);
  }

  el.scrubber.addEventListener('pointerdown', (e) => {
    state.scrubbing = true;
    el.scrubber.setPointerCapture(e.pointerId);
    scrubAtClientX(e.clientX);
  });
  el.scrubber.addEventListener('pointermove', (e) => {
    if (state.scrubbing) scrubAtClientX(e.clientX);
  });
  el.scrubber.addEventListener('pointerup', () => { state.scrubbing = false; });
  el.scrubber.addEventListener('pointercancel', () => { state.scrubbing = false; });

  // Button Events
  el.btnPlay.onclick = () => setPlaying(!state.isPlaying);
  el.btnCam.onclick = cycleCameraMode;

  el.btnStreetView.onclick = () => {
    if (!state.route) return;
    const s = C.sampleAtDistance(state.route, state.currentDist);
    C.openStreetView(s.lat, s.lon, s.heading);
  };

  el.btnMenu.onclick = (e) => {
    e.stopPropagation();
    el.menuPopover.classList.toggle('hidden');
    el.btnMenu.classList.toggle('active', !el.menuPopover.classList.contains('hidden'));
  };

  document.addEventListener('click', (e) => {
    if (!el.menuPopover.classList.contains('hidden') && !el.menuPopover.contains(e.target) && e.target !== el.btnMenu) {
      el.menuPopover.classList.add('hidden');
      el.btnMenu.classList.remove('active');
    }
  });

  el.toggleBuildings.onclick = () => {
    state.showBuildings = !state.showBuildings;
    el.toggleBuildings.classList.toggle('on', state.showBuildings);
    C.setBuildingsVisible(map, state.showBuildings);
  };

  el.toggleTerrain.onclick = () => {
    state.showTerrain = !state.showTerrain;
    el.toggleTerrain.classList.toggle('on', state.showTerrain);
    C.setTerrainEnabled(map, state.showTerrain);
  };

  el.btnGoogleEarth.onclick = () => {
    C.downloadGoogleEarthTour(state.route, state.pins);
    el.menuPopover.classList.add('hidden');
    el.btnMenu.classList.remove('active');
    showToast('Google Earth turu indirildi (.kml)');
  };

  el.freeCamPill.onclick = () => {
    state.followCamera = true;
    el.freeCamPill.classList.add('hidden');
  };

  el.speedGroup.addEventListener('click', (e) => {
    const btn = e.target.closest('.speed-btn');
    if (!btn) return;
    state.speedMultiplier = parseFloat(btn.dataset.speed);
    el.speedGroup.querySelectorAll('.speed-btn').forEach((b) => b.classList.toggle('active', b === btn));
  });

  el.btnStations.onclick = () => el.stationsSheet.classList.remove('hidden');
  el.btnCloseSheet.onclick = () => el.stationsSheet.classList.add('hidden');
  el.stationsSheet.onclick = (e) => {
    if (e.target === el.stationsSheet) el.stationsSheet.classList.add('hidden');
  };

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      setPlaying(!state.isPlaying);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      jumpToDist(state.currentDist + 25, true);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      jumpToDist(state.currentDist - 25, true);
    } else if (e.key.toLowerCase() === 'c') {
      cycleCameraMode();
    } else if (e.key.toLowerCase() === 'v') {
      const s = C.sampleAtDistance(state.route, state.currentDist);
      C.openStreetView(s.lat, s.lon, s.heading);
    }
  });

  let toastTimer = null;
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.add('hidden'), 2600);
  }
})();
