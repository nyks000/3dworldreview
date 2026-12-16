import * as FB from '../firebase-client.js?v=9';
import { createCar3DLayer } from '../car3d.js?v=5';

(() => {
  'use strict';

  const C = window.RotaCore;

  const state = {
    activeRouteId: C.getInitialRouteId(),
    route: null,
    allPins: [],
    pins: [],
    endpointMarkers: [],
    unsubPins: null,
    isAdmin: false,
    currentDist: 0,
    isPlaying: false,
    cameraMode: 'drone',
    showMapLabels: C.getMapLabelsPref(),
    followCamera: true,
    mapPinMode: false,
    selectedType: 'parallel',
    pinRouteScope: 'all',
    pinShowOnMap: true,
    editingPinId: null,
    pendingPoint: null,
    camState: { lon: 32.4745, lat: 37.9627, bearing: 0, pitch: 62, zoom: 17.5 },
    lastFrameTime: null,
    lastGradRatio: -1,
    lastHudDistStr: '',
    lastPct: -1,
    lastCarDist: null,
    car3d: null,
    carMarker: null,
    pinMarkers: [],
    pinRecords: [],
    scrubbing: false
  };

  const el = {
    authGate: document.getElementById('authGate'),
    authForm: document.getElementById('authForm'),
    adminPassInput: document.getElementById('adminPassInput'),
    authError: document.getElementById('authError'),
    btnLogin: document.getElementById('btnLogin'),
    icoBack: document.getElementById('icoBack'),
    routeSwitch: document.getElementById('routeSwitch'),
    btnMapPin: document.getElementById('btnMapPin'),
    icoCrosshair: document.getElementById('icoCrosshair'),
    btnPinHere: document.getElementById('btnPinHere'),
    icoPlus: document.getElementById('icoPlus'),
    btnAdminMenu: document.getElementById('btnAdminMenu'),
    adminMenuPopover: document.getElementById('adminMenuPopover'),
    btnDownloadPins: document.getElementById('btnDownloadPins'),
    icoDownload: document.getElementById('icoDownload'),
    btnImportPins: document.getElementById('btnImportPins'),
    icoUpload: document.getElementById('icoUpload'),
    importPinsInput: document.getElementById('importPinsInput'),
    btnGoogleEarth: document.getElementById('btnGoogleEarth'),
    icoEarth: document.getElementById('icoEarth'),
    toggleMapLabels: document.getElementById('toggleMapLabels'),
    btnStreetView: document.getElementById('btnStreetView'),
    icoSv: document.getElementById('icoSv'),
    btnLogout: document.getElementById('btnLogout'),
    icoLogout: document.getElementById('icoLogout'),
    mapPinHint: document.getElementById('mapPinHint'),
    freeCamPill: document.getElementById('freeCamPill'),
    icoLocate: document.getElementById('icoLocate'),
    scrubber: document.getElementById('scrubber'),
    scrubberFill: document.getElementById('scrubberFill'),
    scrubberPins: document.getElementById('scrubberPins'),
    scrubberThumb: document.getElementById('scrubberThumb'),
    btnPlay: document.getElementById('btnPlay'),
    hudDist: document.getElementById('hudDist'),
    hudTotal: document.getElementById('hudTotal'),
    btnCam: document.getElementById('btnCam'),
    icoCam: document.getElementById('icoCam'),
    camLabel: document.getElementById('camLabel'),
    btnStations: document.getElementById('btnStations'),
    icoStations: document.getElementById('icoStations'),
    pinCount: document.getElementById('pinCount'),
    pinsSheet: document.getElementById('pinsSheet'),
    btnCloseSheet: document.getElementById('btnCloseSheet'),
    pinsList: document.getElementById('pinsList'),
    stopsList: document.getElementById('stopsList'),
    pinModal: document.getElementById('pinModal'),
    modalTitle: document.getElementById('modalTitle'),
    btnCloseModal: document.getElementById('btnCloseModal'),
    stickerGrid: document.getElementById('stickerGrid'),
    pinTitleInput: document.getElementById('pinTitleInput'),
    pinNoteInput: document.getElementById('pinNoteInput'),
    pinRouteGroup: document.getElementById('pinRouteGroup'),
    pinShowOnMapToggle: document.getElementById('pinShowOnMapToggle'),
    pinCoordMeta: document.getElementById('pinCoordMeta'),
    btnCancelPin: document.getElementById('btnCancelPin'),
    btnSavePin: document.getElementById('btnSavePin'),
    toast: document.getElementById('toast')
  };

  // Inject SVG icons
  el.icoBack.innerHTML = C.ICONS.arrowLeft;
  el.icoCrosshair.innerHTML = C.ICONS.crosshair;
  el.icoPlus.innerHTML = C.ICONS.plus;
  el.icoDownload.innerHTML = C.ICONS.download;
  el.btnAdminMenu.innerHTML = C.ICONS.more;
  el.icoUpload.innerHTML = C.ICONS.upload;
  el.icoEarth.innerHTML = C.ICONS.globe;
  el.icoSv.innerHTML = C.ICONS.streetView;
  el.icoLogout.innerHTML = C.ICONS.close;
  el.icoLocate.innerHTML = C.ICONS.locate;
  el.btnPlay.innerHTML = C.ICONS.play;
  el.icoCam.innerHTML = C.ICONS.camera;
  el.icoStations.innerHTML = C.ICONS.list;
  el.btnCloseSheet.innerHTML = C.ICONS.close;
  el.btnCloseModal.innerHTML = C.ICONS.close;

  buildStickerGrid();
  el.toggleMapLabels.classList.toggle('on', state.showMapLabels);
  C.setMapLabelsPref(state.showMapLabels);
  syncRouteSwitchUI();

  function syncRouteSwitchUI() {
    if (!el.routeSwitch) return;
    el.routeSwitch.querySelectorAll('.route-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.route === state.activeRouteId);
    });
  }

  const map = C.createDroneMap('map');

  ['dragstart', 'rotatestart', 'pitchstart', 'wheel'].forEach((evt) => {
    map.on(evt, (e) => {
      if (e.originalEvent && state.followCamera && !state.mapPinMode) {
        state.followCamera = false;
        el.freeCamPill.classList.remove('hidden');
        syncPinVisibility();
      }
    });
  });

  map.on('move', () => {
    if (!state.isPlaying || !state.followCamera) syncPinVisibility();
  });

  map.on('click', (e) => {
    if (!state.isAdmin || !state.mapPinMode || !state.route) return;
    const { lng, lat } = e.lngLat;
    const dist = C.findNearestDistOnRoute(state.route, lat, lng);
    toggleMapPinMode(false);
    openPinModal({ lat, lon: lng, dist });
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
    initRoute(C.getRouteById(state.activeRouteId));
    renderStops();
    requestAnimationFrame(tick);
  });

  // Firebase Auth Gate
  FB.onAdminAuthState((user) => {
    state.isAdmin = Boolean(user);
    if (user) {
      el.authGate.classList.add('hidden');
      el.authError.classList.add('hidden');
      el.adminPassInput.value = '';
      if (!state.unsubPins) {
        state.unsubPins = FB.subscribePins(
          (pins) => {
            state.allPins = pins;
            state.pins = C.resolvePinsForRoute(state.allPins, state.activeRouteId, state.route);
            renderPins();
          },
          () => showToast('Veritabanı bağlantısı kurulamadı.')
        );
      }
    } else {
      el.authGate.classList.remove('hidden');
      if (state.unsubPins) {
        state.unsubPins();
        state.unsubPins = null;
      }
      state.allPins = [];
      state.pins = [];
      renderPins();
    }
  });

  el.authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pass = el.adminPassInput.value;
    if (!pass) return;
    el.btnLogin.disabled = true;
    el.authError.classList.add('hidden');
    try {
      await FB.signInAdmin(pass);
    } catch {
      el.authError.textContent = 'Şifre hatalı veya giriş reddedildi.';
      el.authError.classList.remove('hidden');
      el.adminPassInput.select();
    } finally {
      el.btnLogin.disabled = false;
    }
  });

  function initRoute(routeData) {
    state.route = routeData;
    state.currentDist = 0;
    state.lastHudDistStr = '';
    state.lastPct = -1;
    el.hudTotal.textContent = `/ ${(routeData.totalDistance / 1000).toFixed(1)} km`;

    const coords = routeData.points.map((p) => [p.lon, p.lat]);
    map.getSource('route-full').setData({
      type: 'Feature',
      geometry: { type: 'LineString', coordinates: coords }
    });

    state.endpointMarkers.forEach((m) => m.remove());
    state.endpointMarkers = [];
    const p0 = routeData.points[0];
    const pN = routeData.points[routeData.points.length - 1];
    state.endpointMarkers.push(
      C.createEndpointMarker(map, 'A', 'start', [p0.lon, p0.lat]),
      C.createEndpointMarker(map, 'B', 'end', [pN.lon, pN.lat])
    );

    if (state.allPins.length) {
      state.pins = C.resolvePinsForRoute(state.allPins, state.activeRouteId, state.route);
      renderPins();
    }

    const s0 = C.sampleAtDistance(state.route, 0);
    applyCarAndCamera(s0, 1, true);
    updateHUD(s0);
    updateCompletedLine(true);
  }

  function selectRoute(routeId) {
    const nextId = routeId === 'route2' ? 'route2' : 'route1';
    if (nextId === state.activeRouteId && state.route) return;
    state.activeRouteId = nextId;
    C.saveSelectedRouteId(nextId);
    syncRouteSwitchUI();
    setPlaying(false);
    const routeData = C.getRouteById(nextId);
    initRoute(routeData);
    renderStops();
    showToast(`${routeData.label || (nextId === 'route2' ? '2. Rota' : '1. Rota')} seçildi`);
  }

  function buildStickerGrid() {
    el.stickerGrid.innerHTML = '';
    Object.values(C.STATION_TYPES).forEach((st) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sticker-tile';
      btn.dataset.type = st.id;
      btn.innerHTML = `${C.renderStationBadgeSvg(st.id, 28)}<span>${C.escapeHtml(st.label)}</span>`;
      btn.onclick = () => selectStickerType(st.id, true);
      el.stickerGrid.appendChild(btn);
    });
  }

  function selectStickerType(typeId, prefillTitle = false) {
    state.selectedType = typeId;
    el.stickerGrid.querySelectorAll('.sticker-tile').forEach((tile) => {
      tile.classList.toggle('selected', tile.dataset.type === typeId);
    });
    if (prefillTitle) {
      const currentVal = el.pinTitleInput.value.trim();
      const isPreset = Object.values(C.STATION_TYPES).some((s) => s.label === currentVal);
      if (!currentVal || isPreset) {
        el.pinTitleInput.value = C.getStationType(typeId).label;
      }
    }
  }

  function syncPinVisibility(sample = null) {
    if (!map || !state.route || !state.pinRecords.length) return;
    const s = sample || C.sampleAtDistance(state.route, state.currentDist);
    C.updatePinMarkersVisibility(map, state.pinRecords, {
      currentDist: state.currentDist,
      followCamera: state.followCamera,
      isAdminPaused: !state.isPlaying,
      carLat: s ? s.lat : null,
      carLon: s ? s.lon : null
    });
  }

  function renderPins() {
    state.pinMarkers.forEach((m) => m.remove());
    state.pinMarkers = [];
    state.pinRecords = [];
    el.pinCount.textContent = state.pins.length;

    el.scrubberPins.innerHTML = '';
    const total = state.route ? state.route.totalDistance : 1;

    state.pins.forEach((pin) => {
      const st = C.getStationType(pin.type);
      const dot = document.createElement('span');
      dot.className = 'scrubber-pin-dot';
      dot.style.left = `${(pin.dist / total) * 100}%`;
      dot.style.background = st.color;
      el.scrubberPins.appendChild(dot);

      const mEl = document.createElement('div');
      mEl.className = 'pin-sticker-marker';
      mEl.innerHTML = C.renderPinMarkerHtml(pin, 30);

      const popupHtml = `
        <div class="popup-head">
          ${C.renderStationBadgeSvg(pin.type, 24)}
          <div class="popup-title">${C.escapeHtml(pin.title)}</div>
        </div>
        <div class="popup-note">${C.escapeHtml(pin.note || st.label)} • ${(pin.dist / 1000).toFixed(2)} km</div>
        <div class="popup-btns">
          <button class="popup-btn primary" data-act="go">Git</button>
          <button class="popup-btn" data-act="edit">Düzenle</button>
          <button class="popup-btn danger" data-act="del">Sil</button>
        </div>
      `;

      const popup = new maplibregl.Popup({ offset: 18 }).setHTML(popupHtml);
      popup.on('open', () => {
        mEl.classList.add('popup-open');
        const root = popup.getElement();
        root.querySelector('[data-act="go"]').onclick = () => {
          jumpToDist(Math.max(0, pin.dist - 35));
          popup.remove();
        };
        root.querySelector('[data-act="edit"]').onclick = () => {
          popup.remove();
          openPinModal(null, pin);
        };
        root.querySelector('[data-act="del"]').onclick = async () => {
          popup.remove();
          await handleDeletePin(pin.id);
        };
      });
      popup.on('close', () => {
        mEl.classList.remove('popup-open');
      });

      const marker = new maplibregl.Marker({ element: mEl, anchor: 'bottom' })
        .setLngLat([pin.lon, pin.lat])
        .setPopup(popup)
        .addTo(map);
      state.pinMarkers.push(marker);
      state.pinRecords.push({
        pin,
        marker,
        el: mEl,
        labelEl: mEl.querySelector('.pin-map-label'),
        lastCulled: null,
        lastDimmed: null,
        lastLabelHidden: null,
        lastNear: null
      });
    });

    syncPinVisibility();

    if (!state.pins.length) {
      el.pinsList.innerHTML = `
        <div class="empty-box">
          Henüz pin eklenmedi.<br/>
          <strong>Haritadan Pinle</strong> veya <strong>Konuma Pinle</strong> ile istasyonları işaretle — anında canlı yayınlanır.
        </div>`;
      return;
    }

    el.pinsList.innerHTML = '';
    state.pins.forEach((pin) => {
      const st = C.getStationType(pin.type);
      const routeTag = pin.routeId === 'route1' ? '1. Rota' : pin.routeId === 'route2' ? '2. Rota' : '';
      const row = document.createElement('div');
      row.className = 'station-row';
      row.innerHTML = `
        <div style="flex-shrink:0;display:flex;">${C.renderStationBadgeSvg(pin.type, 32)}</div>
        <div class="station-row-main">
          <div class="station-row-top">
            <span class="station-row-title">${C.escapeHtml(pin.title)}</span>
            <span class="station-row-dist">${routeTag ? `${routeTag} • ` : ''}${(pin.dist / 1000).toFixed(2)} km</span>
          </div>
          <div class="station-row-note">${C.escapeHtml(pin.note || st.label)}</div>
        </div>
        <div class="row-actions">
          <button class="mini-icon-btn" data-act="edit" title="Düzenle">${C.ICONS.edit}</button>
          <button class="mini-icon-btn danger" data-act="del" title="Sil">${C.ICONS.trash}</button>
        </div>
      `;
      row.querySelector('.station-row-main').onclick = () => {
        jumpToDist(Math.max(0, pin.dist - 35));
        el.pinsSheet.classList.add('hidden');
      };
      row.querySelector('[data-act="edit"]').onclick = (e) => {
        e.stopPropagation();
        el.pinsSheet.classList.add('hidden');
        openPinModal(null, pin);
      };
      row.querySelector('[data-act="del"]').onclick = async (e) => {
        e.stopPropagation();
        await handleDeletePin(pin.id);
      };
      el.pinsList.appendChild(row);
    });
  }

  function renderStops() {
    const stops = (state.route && state.route.stops) || [];
    if (!stops.length) {
      el.stopsList.innerHTML = '<div class="empty-box">Kayıtta duraklama noktası yok.</div>';
      return;
    }

    el.stopsList.innerHTML = '';
    stops.forEach((s) => {
      const d = C.findNearestDistOnRoute(state.route, s.lat, s.lon);
      const row = document.createElement('div');
      row.className = 'station-row';
      row.innerHTML = `
        <div style="flex-shrink:0;display:flex;">${C.renderStationBadgeSvg('caution', 30)}</div>
        <div class="station-row-main">
          <div class="station-row-top">
            <span class="station-row-title">${C.escapeHtml(s.name)}</span>
            <span class="station-row-dist">${(d / 1000).toFixed(2)} km</span>
          </div>
          <div class="station-row-note">${C.escapeHtml(s.description.replace(/\n/g, ' • '))}</div>
        </div>
        <div class="row-actions">
          <button class="mini-icon-btn" title="Pin Olarak Ekle">${C.ICONS.plus}</button>
        </div>
      `;
      row.querySelector('.station-row-main').onclick = () => {
        jumpToDist(Math.max(0, d - 35));
        el.pinsSheet.classList.add('hidden');
      };
      row.querySelector('.mini-icon-btn').onclick = (e) => {
        e.stopPropagation();
        el.pinsSheet.classList.add('hidden');
        openPinModal({ lat: s.lat, lon: s.lon, dist: d, prefillType: 'parallel', prefillTitle: 'Paralel Park', prefillNote: s.name });
      };
      el.stopsList.appendChild(row);
    });
  }

  function syncPinModalFields() {
    el.pinRouteGroup.querySelectorAll('.seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.route === state.pinRouteScope);
    });
    el.pinShowOnMapToggle.classList.toggle('on', state.pinShowOnMap);
  }

  function detectDefaultRouteScope(lat, lon) {
    const r1 = C.getRouteById('route1');
    const r2 = C.getRouteById('route2');
    if (r1 && r2) {
      const d1 = C.findNearestOnRoute(r1, lat, lon).offsetMeters;
      const d2 = C.findNearestOnRoute(r2, lat, lon).offsetMeters;
      if (d1 <= 45 && d2 <= 45) return 'all';
    }
    return state.activeRouteId;
  }

  function openPinModal(pointInfo, existingPin = null) {
    if (!state.isAdmin) return;
    setPlaying(false);
    if (existingPin) {
      state.editingPinId = existingPin.id;
      state.pendingPoint = { lat: existingPin.lat, lon: existingPin.lon, dist: existingPin.rawDist ?? existingPin.dist };
      el.modalTitle.textContent = 'Pini Düzenle';
      selectStickerType(existingPin.type || 'note', false);
      el.pinTitleInput.value = existingPin.title;
      el.pinNoteInput.value = existingPin.note || '';
      state.pinRouteScope = existingPin.hasExplicitRouteId ? existingPin.routeId : 'all';
      state.pinShowOnMap = existingPin.showOnMap !== false;
    } else {
      state.editingPinId = null;
      state.pendingPoint = pointInfo;
      el.modalTitle.textContent = 'İstasyon Ekle';
      const initialType = pointInfo.prefillType || 'parallel';
      selectStickerType(initialType, false);
      el.pinTitleInput.value = pointInfo.prefillTitle || C.getStationType(initialType).label;
      el.pinNoteInput.value = pointInfo.prefillNote || '';
      state.pinRouteScope = detectDefaultRouteScope(pointInfo.lat, pointInfo.lon);
      state.pinShowOnMap = true;
    }

    syncPinModalFields();
    el.pinCoordMeta.textContent = `Konum: ${state.pendingPoint.lat.toFixed(5)}, ${state.pendingPoint.lon.toFixed(5)} • ${(state.pendingPoint.dist / 1000).toFixed(2)} km`;
    el.pinModal.classList.remove('hidden');
    el.pinTitleInput.focus();
  }

  function closePinModal() {
    el.pinModal.classList.add('hidden');
    state.editingPinId = null;
    state.pendingPoint = null;
  }

  async function savePinFromModal() {
    const title = el.pinTitleInput.value.trim();
    if (!title) {
      showToast('Başlık gerekli.');
      el.pinTitleInput.focus();
      return;
    }
    const note = el.pinNoteInput.value.trim();

    el.btnSavePin.disabled = true;
    try {
      await FB.savePin({
        id: state.editingPinId || undefined,
        type: state.selectedType,
        title,
        note,
        lat: Number(state.pendingPoint.lat.toFixed(7)),
        lon: Number(state.pendingPoint.lon.toFixed(7)),
        dist: Number(state.pendingPoint.dist.toFixed(2)),
        routeId: state.pinRouteScope,
        showOnMap: state.pinShowOnMap
      });
      showToast(state.editingPinId ? 'Pin güncellendi.' : 'Pin canlı yayınlandı.');
      closePinModal();
    } catch (err) {
      console.error(err);
      showToast('Kaydedilemedi (yetki veya ağ hatası).');
    } finally {
      el.btnSavePin.disabled = false;
    }
  }

  async function handleDeletePin(id) {
    try {
      await FB.deletePin(id);
      showToast('Pin silindi.');
    } catch (err) {
      console.error(err);
      showToast('Silinemedi.');
    }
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
        state.currentDist += (effKmh / 3.6) * dt;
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
    syncPinVisibility(sample);
  }

  function setPlaying(play) {
    state.isPlaying = play;
    el.btnPlay.innerHTML = play ? C.ICONS.pause : C.ICONS.play;
    if (state.route && state.car3d) {
      const s = C.sampleAtDistance(state.route, state.currentDist);
      applyCarAndCamera(s, 0.016, true);
    }
    syncPinVisibility();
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

  function toggleMapPinMode(force) {
    state.mapPinMode = typeof force === 'boolean' ? force : !state.mapPinMode;
    el.btnMapPin.classList.toggle('active', state.mapPinMode);
    el.mapPinHint.classList.toggle('hidden', !state.mapPinMode);
    map.getCanvas().style.cursor = state.mapPinMode ? 'crosshair' : '';
  }

  function cycleCameraMode() {
    const order = ['drone', 'top'];
    const next = order[(order.indexOf(state.cameraMode) + 1) % order.length];
    state.cameraMode = next;
    state.followCamera = true;
    el.freeCamPill.classList.add('hidden');
    el.camLabel.textContent = C.CAMERA_PRESETS[next].short;
    syncPinVisibility();
  }

  // Scrubber pointer events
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

  // Actions
  if (el.routeSwitch) {
    el.routeSwitch.addEventListener('click', (e) => {
      const btn = e.target.closest('.route-tab');
      if (!btn || !btn.dataset.route) return;
      selectRoute(btn.dataset.route);
    });
  }

  el.pinRouteGroup.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn || !btn.dataset.route) return;
    state.pinRouteScope = btn.dataset.route;
    syncPinModalFields();
  });

  el.pinShowOnMapToggle.onclick = () => {
    state.pinShowOnMap = !state.pinShowOnMap;
    syncPinModalFields();
  };

  el.toggleMapLabels.onclick = () => {
    state.showMapLabels = !state.showMapLabels;
    el.toggleMapLabels.classList.toggle('on', state.showMapLabels);
    C.setMapLabelsPref(state.showMapLabels);
  };

  el.btnPlay.onclick = () => setPlaying(!state.isPlaying);
  el.btnCam.onclick = cycleCameraMode;
  el.btnMapPin.onclick = () => {
    if (state.isAdmin) toggleMapPinMode();
  };
  el.btnPinHere.onclick = () => {
    if (!state.isAdmin || !state.route) return;
    const s = C.sampleAtDistance(state.route, state.currentDist);
    openPinModal({ lat: s.lat, lon: s.lon, dist: s.dist });
  };

  el.btnDownloadPins.onclick = () => {
    const list = state.allPins.length ? state.allPins : state.pins;
    const json = JSON.stringify(list, null, 2) + '\n';
    C.triggerDownload('pins-yedek.json', json, 'application/json');
    el.adminMenuPopover.classList.add('hidden');
    showToast('Yedek indirildi.');
  };

  el.btnAdminMenu.onclick = (e) => {
    e.stopPropagation();
    el.adminMenuPopover.classList.toggle('hidden');
    el.btnAdminMenu.classList.toggle('active', !el.adminMenuPopover.classList.contains('hidden'));
  };

  document.addEventListener('click', (e) => {
    if (!el.adminMenuPopover.classList.contains('hidden') && !el.adminMenuPopover.contains(e.target) && e.target !== el.btnAdminMenu) {
      el.adminMenuPopover.classList.add('hidden');
      el.btnAdminMenu.classList.remove('active');
    }
  });

  el.btnImportPins.onclick = () => el.importPinsInput.click();
  el.importPinsInput.onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!Array.isArray(parsed)) throw new Error('Invalid JSON');
      const normalized = C.normalizePins(parsed.map((p) => ({
        ...p,
        dist: typeof p.dist === 'number' ? p.dist : C.findNearestDistOnRoute(state.route, p.lat, p.lon)
      })));
      await FB.importPinsBatch(normalized);
      showToast('Pinler veritabanına aktarıldı.');
    } catch {
      showToast('JSON içe aktarılamadı.');
    }
    e.target.value = '';
    el.adminMenuPopover.classList.add('hidden');
  };

  el.btnGoogleEarth.onclick = () => {
    C.downloadGoogleEarthTour(state.route, state.pins, state.activeRouteId);
    el.adminMenuPopover.classList.add('hidden');
    showToast('Google Earth turu indirildi (.kml)');
  };

  el.btnStreetView.onclick = () => {
    if (!state.route) return;
    const s = C.sampleAtDistance(state.route, state.currentDist);
    C.openStreetView(s.lat, s.lon, s.heading);
    el.adminMenuPopover.classList.add('hidden');
  };

  el.btnLogout.onclick = async () => {
    el.adminMenuPopover.classList.add('hidden');
    await FB.signOutAdmin();
  };

  el.freeCamPill.onclick = () => {
    state.followCamera = true;
    el.freeCamPill.classList.add('hidden');
  };

  el.btnStations.onclick = () => el.pinsSheet.classList.remove('hidden');
  el.btnCloseSheet.onclick = () => el.pinsSheet.classList.add('hidden');
  el.pinsSheet.onclick = (e) => {
    if (e.target === el.pinsSheet) el.pinsSheet.classList.add('hidden');
  };

  el.btnSavePin.onclick = savePinFromModal;
  el.btnCancelPin.onclick = closePinModal;
  el.btnCloseModal.onclick = closePinModal;

  window.addEventListener('keydown', (e) => {
    if (!state.isAdmin) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') {
      if (e.key === 'Escape') closePinModal();
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      setPlaying(!state.isPlaying);
    } else if (e.key === 'Escape' && state.mapPinMode) {
      toggleMapPinMode(false);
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
