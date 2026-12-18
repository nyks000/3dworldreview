import * as FB from './firebase-client.js?v=9';
import { createCar3DLayer } from './car3d.js?v=5';

(() => {
  'use strict';

  const C = window.RotaCore;

  const state = {
    activeRouteId: C.getInitialRouteId(),
    route: null,
    allPins: [],
    pins: [],
    endpointMarkers: [],
    currentDist: 0,
    isPlaying: false,
    speedMultiplier: 1,
    cameraMode: 'drone',
    showMapLabels: C.getMapLabelsPref(),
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
    pinRecords: [],
    scrubbing: false,
    quizMode: false,
    activeQuiz: null,
    quizAnswered: {},
    quizRevealUntilDist: 0,
    quizRevealColor: '#f59e0b',
    quizFeedbackTimer: null,
    quizSummaryShown: false,
    lastQuizHudText: ''
  };

  const el = {
    routeSwitch: document.getElementById('routeSwitch'),
    hudDist: document.getElementById('hudDist'),
    hudTotal: document.getElementById('hudTotal'),
    btnCam: document.getElementById('btnCam'),
    icoCam: document.getElementById('icoCam'),
    camLabel: document.getElementById('camLabel'),
    btnStreetView: document.getElementById('btnStreetView'),
    btnMenu: document.getElementById('btnMenu'),
    menuPopover: document.getElementById('menuPopover'),
    toggleMapLabels: document.getElementById('toggleMapLabels'),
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
    btnQuiz: document.getElementById('btnQuiz'),
    icoQuiz: document.getElementById('icoQuiz'),
    quizHudBar: document.getElementById('quizHudBar'),
    quizHudStep: document.getElementById('quizHudStep'),
    quizHudScore: document.getElementById('quizHudScore'),
    quizHudNext: document.getElementById('quizHudNext'),
    btnSkipNextRb: document.getElementById('btnSkipNextRb'),
    icoSkipNext: document.getElementById('icoSkipNext'),
    skipNextLabel: document.getElementById('skipNextLabel'),
    quizCard: document.getElementById('quizCard'),
    quizCardBadge: document.getElementById('quizCardBadge'),
    quizCardName: document.getElementById('quizCardName'),
    quizCardScore: document.getElementById('quizCardScore'),
    quizQuestion: document.getElementById('quizQuestion'),
    quizOptions: document.getElementById('quizOptions'),
    quizFeedback: document.getElementById('quizFeedback'),
    quizFeedbackTitle: document.getElementById('quizFeedbackTitle'),
    quizFeedbackHint: document.getElementById('quizFeedbackHint'),
    btnQuizContinue: document.getElementById('btnQuizContinue'),
    quizSummary: document.getElementById('quizSummary'),
    btnCloseSummary: document.getElementById('btnCloseSummary'),
    quizSummaryScore: document.getElementById('quizSummaryScore'),
    quizSummarySub: document.getElementById('quizSummarySub'),
    quizSummarySeq: document.getElementById('quizSummarySeq'),
    btnExitQuiz: document.getElementById('btnExitQuiz'),
    btnRetryQuiz: document.getElementById('btnRetryQuiz'),
    welcomeModal: document.getElementById('welcomeModal'),
    btnWelcomeClose: document.getElementById('btnWelcomeClose'),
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
  el.icoQuiz.innerHTML = C.ICONS.roundabout;
  el.icoSkipNext.innerHTML = C.ICONS.skipNext;
  el.btnCloseSummary.innerHTML = C.ICONS.close;
  el.toggleTerrain.classList.toggle('on', state.showTerrain);
  el.toggleMapLabels.classList.toggle('on', state.showMapLabels);
  C.setMapLabelsPref(state.showMapLabels);
  syncRouteSwitchUI();

  function getActiveRoundabouts() {
    return C.getRoundabouts(state.activeRouteId);
  }

  function syncRouteSwitchUI() {
    if (!el.routeSwitch) return;
    el.routeSwitch.querySelectorAll('.route-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.route === state.activeRouteId);
    });
  }

  function syncQuizHudBodyClass() {
    const vis = Boolean(state.quizMode && !state.activeQuiz && !el.quizHudBar.classList.contains('hidden'));
    document.body.classList.toggle('quiz-hud-visible', vis);
  }

  const map = C.createDroneMap('map');

  ['dragstart', 'rotatestart', 'pitchstart', 'wheel'].forEach((evt) => {
    map.on(evt, (e) => {
      if (e.originalEvent && state.followCamera) {
        state.followCamera = false;
        el.freeCamPill.classList.remove('hidden');
        syncPinVisibility();
      }
    });
  });

  map.on('move', () => {
    syncPinVisibility();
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
    FB.subscribePins(
      (pins) => {
        state.allPins = pins;
        state.pins = C.resolvePinsForRoute(state.allPins, state.activeRouteId, state.route);
        renderPins();
      },
      async () => {
        state.allPins = await C.loadPins('./pins.json');
        state.pins = C.resolvePinsForRoute(state.allPins, state.activeRouteId, state.route);
        renderPins();
      }
    );
    setPlaying(true);
    requestAnimationFrame(tick);
  });

  function initRoute(routeData) {
    state.route = routeData;
    state.currentDist = 0;
    state.lastHudDistStr = '';
    state.lastPct = -1;
    state.lastBannerPinId = null;
    state.lastBannerDistText = '';
    el.pinBanner.classList.add('hidden');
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

  function selectRoute(routeId, autoPlay = true) {
    const nextId = routeId === 'route2' ? 'route2' : 'route1';
    if (nextId === state.activeRouteId && state.route) return;
    state.activeRouteId = nextId;
    C.saveSelectedRouteId(nextId);
    syncRouteSwitchUI();

    clearTimeout(state.quizFeedbackTimer);
    state.quizFeedbackTimer = null;
    state.activeQuiz = null;
    state.quizAnswered = {};
    state.quizRevealUntilDist = 0;
    state.quizRevealColor = '#f59e0b';
    state.quizSummaryShown = false;
    state.lastQuizHudText = '';
    el.quizCard.classList.add('hidden');
    el.quizSummary.classList.add('hidden');
    el.quizHudBar.classList.toggle('hidden', !state.quizMode);
    syncQuizHudBodyClass();

    const routeData = C.getRouteById(nextId);
    initRoute(routeData);
    renderScrubberMarkers();
    if (state.quizMode) {
      updateQuizHud();
    }
    setPlaying(autoPlay);
    showToast(`${routeData.label || (nextId === 'route2' ? '2. Rota' : '1. Rota')} seçildi`);
  }

  function renderScrubberMarkers() {
    el.scrubberPins.innerHTML = '';
    const total = state.route ? state.route.totalDistance : 1;

    state.pins.forEach((pin) => {
      const st = C.getStationType(pin.type);
      const dot = document.createElement('span');
      dot.className = 'scrubber-pin-dot';
      dot.style.left = `${(pin.dist / total) * 100}%`;
      dot.style.background = st.color;
      el.scrubberPins.appendChild(dot);
    });

    if (state.quizMode) {
      getActiveRoundabouts().forEach((rb) => {
        const dot = document.createElement('span');
        const ans = state.quizAnswered[rb.id];
        dot.className = `scrubber-rb-dot${ans ? (ans.correct ? ' correct' : ' wrong') : ''}`;
        dot.style.left = `${(rb.triggerDist / total) * 100}%`;
        el.scrubberPins.appendChild(dot);
      });
    }
  }

  function syncPinVisibility() {
    if (!map || !state.pinRecords.length) return;
    C.updatePinMarkersVisibility(map, state.pinRecords);
  }

  function renderPins() {
    state.pinMarkers.forEach((m) => m.remove());
    state.pinMarkers = [];
    state.pinRecords = [];
    el.stationCount.textContent = state.pins.length;

    renderScrubberMarkers();
    state.pins.forEach((pin) => {
      const st = C.getStationType(pin.type);

      // Map sticker marker (+ optional GTA/RDR2 floating callout label)
      const mEl = document.createElement('div');
      mEl.className = 'pin-sticker-marker';
      mEl.dataset.pinId = pin.id;
      mEl.innerHTML = C.renderPinMarkerHtml(pin, 30);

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
        mEl.classList.add('popup-open');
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
      popup.on('close', () => {
        mEl.classList.remove('popup-open');
      });

      const marker = new maplibregl.Marker({
        element: mEl,
        anchor: 'bottom',
        pitchAlignment: 'viewport',
        rotationAlignment: 'viewport'
      })
        .setLngLat([pin.lon, pin.lat])
        .setPopup(popup)
        .addTo(map);
      state.pinMarkers.push(marker);
      state.pinRecords.push({
        pin,
        marker,
        el: mEl,
        labelEl: mEl.querySelector('.pin-map-label'),
        lastLabelHidden: null
      });
    });

    syncPinVisibility();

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
    const total = state.route.totalDistance;
    const ratio = total > 0 ? state.currentDist / total : 0;
    if (!force && Math.abs(ratio - state.lastGradRatio) < 0.002) return;
    state.lastGradRatio = ratio;
    const revealUntilRatio = total > 0 && state.quizRevealUntilDist > 0 ? state.quizRevealUntilDist / total : 0;
    C.updateRouteProgress(map, ratio, {
      hideAhead: state.quizMode,
      revealUntilRatio,
      revealColor: state.quizRevealColor
    });
  }

  function getCameraTarget(sample) {
    if (state.activeQuiz) {
      const rb = state.activeQuiz;
      const targetBearing =
        state.cameraMode === 'top'
          ? 0
          : C.computeBearing(sample.lat, sample.lon, rb.centerLat, rb.centerLon);
      const targetCenter = {
        lon: sample.lon + (rb.centerLon - sample.lon) * 0.62,
        lat: sample.lat + (rb.centerLat - sample.lat) * 0.62
      };
      const targetPitch = state.cameraMode === 'top' ? 0 : 46;
      const targetZoom =
        state.cameraMode === 'top'
          ? (rb.isLarge ? 16.0 : 16.7)
          : (rb.isLarge ? 16.35 : 17.0);
      return { targetCenter, targetBearing, targetPitch, targetZoom };
    }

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
    return {
      targetCenter,
      targetBearing,
      targetPitch: preset.pitch,
      targetZoom: preset.zoom
    };
  }

  function isCameraSettled(sample) {
    if (!state.followCamera) return true;
    const { targetCenter, targetBearing, targetPitch, targetZoom } = getCameraTarget(sample);
    const dBearing = Math.abs((((targetBearing - state.camState.bearing) + 540) % 360) - 180);
    return (
      Math.abs(targetCenter.lon - state.camState.lon) < 1e-7 &&
      Math.abs(targetCenter.lat - state.camState.lat) < 1e-7 &&
      dBearing < 0.08 &&
      Math.abs(targetPitch - state.camState.pitch) < 0.03 &&
      Math.abs(targetZoom - state.camState.zoom) < 0.01
    );
  }

  function tick(now) {
    if (state.lastFrameTime === null) state.lastFrameTime = now;
    const dt = Math.min(0.1, (now - state.lastFrameTime) / 1000);
    state.lastFrameTime = now;

    if (state.route) {
      if (state.isPlaying) {
        const prevDist = state.currentDist;
        const cur = C.sampleAtDistance(state.route, state.currentDist);
        const effKmh = Math.max(18, cur.speedKmh || 0);
        state.currentDist += (effKmh / 3.6) * state.speedMultiplier * dt;

        if (state.quizMode && !state.activeQuiz) {
          const rbs = getActiveRoundabouts();
          const triggerRb = rbs.find((rb) => {
            if (state.quizAnswered[rb.id]) return false;
            return (
              (prevDist < rb.triggerDist && state.currentDist >= rb.triggerDist) ||
              (state.currentDist >= rb.triggerDist && state.currentDist <= rb.enterDist + 10)
            );
          });

          if (triggerRb) {
            state.currentDist = triggerRb.triggerDist;
            const sTrig = C.sampleAtDistance(state.route, state.currentDist);
            applyCarAndCamera(sTrig, dt, false);
            updateHUD(sTrig);
            updateCompletedLine(true);
            openQuizForRoundabout(triggerRb);
            requestAnimationFrame(tick);
            return;
          }

          if (state.quizRevealUntilDist > 0 && state.currentDist >= state.quizRevealUntilDist) {
            state.quizRevealUntilDist = 0;
            updateCompletedLine(true);
          }
        }

        if (state.currentDist >= state.route.totalDistance) {
          state.currentDist = state.route.totalDistance;
          setPlaying(false);
        }

        const sample = C.sampleAtDistance(state.route, state.currentDist);
        applyCarAndCamera(sample, dt, false);
        updateHUD(sample);
        updateCompletedLine(false);

        if (state.quizMode && !state.activeQuiz && !state.quizSummaryShown) {
          const rbs = getActiveRoundabouts();
          const allAnswered = Object.keys(state.quizAnswered).length === rbs.length;
          const lastRb = rbs[rbs.length - 1];
          if (allAnswered && (state.currentDist >= lastRb.exitDist + 25 || state.currentDist >= state.route.totalDistance)) {
            state.quizSummaryShown = true;
            setPlaying(false);
            showQuizSummary();
          }
        }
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

    const { targetCenter, targetBearing, targetPitch, targetZoom } = getCameraTarget(sample);

    if (instant) {
      state.camState.lon = targetCenter.lon;
      state.camState.lat = targetCenter.lat;
      state.camState.bearing = targetBearing;
      state.camState.pitch = targetPitch;
      state.camState.zoom = targetZoom;
    } else {
      const kPos = 1 - Math.exp(-5.8 * dt);
      const kRot = 1 - Math.exp(-3.8 * dt);
      const kZoom = 1 - Math.exp(-4.2 * dt);
      state.camState.lon += (targetCenter.lon - state.camState.lon) * kPos;
      state.camState.lat += (targetCenter.lat - state.camState.lat) * kPos;
      state.camState.bearing = C.lerpAngle(state.camState.bearing, targetBearing, kRot);
      state.camState.pitch += (targetPitch - state.camState.pitch) * kZoom;
      state.camState.zoom += (targetZoom - state.camState.zoom) * kZoom;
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

    if (state.activeQuiz) {
      if (state.lastBannerPinId !== null) {
        state.lastBannerPinId = null;
        state.lastBannerDistText = '';
        el.pinBanner.classList.add('hidden');
      }
      return;
    }

    if (state.quizMode) {
      updateQuizHud();
    }

    const nearPin = state.pins.find((p) => p.dist >= sample.dist - 15 && p.dist - sample.dist <= 110);
    syncPinVisibility();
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
    syncPinVisibility();
  }

  // --- Kavşak Test Modu ---
  function getQuizStats() {
    const rbs = getActiveRoundabouts();
    const entries = Object.values(state.quizAnswered);
    const correct = entries.filter((a) => a.correct).length;
    const wrong = entries.length - correct;
    return { total: rbs.length, answered: entries.length, correct, wrong };
  }

  function getNextUnansweredRoundabout() {
    const rbs = getActiveRoundabouts();
    const ahead = rbs.find((rb) => !state.quizAnswered[rb.id] && rb.triggerDist >= state.currentDist - 5);
    return ahead || rbs.find((rb) => !state.quizAnswered[rb.id]) || null;
  }

  function updateQuizHud() {
    if (!state.quizMode) return;
    const st = getQuizStats();
    const nextRb = getNextUnansweredRoundabout();
    let nextStr = 'Bitti';
    if (nextRb) {
      const rem = Math.max(0, Math.round(nextRb.triggerDist - state.currentDist));
      nextStr = rem >= 1000 ? `Sonraki: ${(rem / 1000).toFixed(1)} km` : `Sonraki: ${rem} m`;
    }
    const key = `${st.answered}|${st.correct}|${st.wrong}|${nextStr}`;
    if (key === state.lastQuizHudText) return;
    state.lastQuizHudText = key;

    el.quizHudStep.textContent = `${st.answered}/${st.total}`;
    el.quizHudScore.textContent = `${st.correct}D ${st.wrong}Y`;
    el.quizHudNext.textContent = nextStr;
    el.skipNextLabel.textContent = nextRb ? 'Kavşağa Git' : 'Sonuç';
  }

  function toggleQuizMode(enable) {
    state.quizMode = enable;
    clearTimeout(state.quizFeedbackTimer);
    state.quizFeedbackTimer = null;
    state.activeQuiz = null;
    state.quizAnswered = {};
    state.quizRevealUntilDist = 0;
    state.quizRevealColor = '#f59e0b';
    state.quizSummaryShown = false;
    state.lastQuizHudText = '';

    el.btnQuiz.classList.toggle('active', enable);
    el.quizCard.classList.add('hidden');
    el.quizSummary.classList.add('hidden');
    el.quizHudBar.classList.toggle('hidden', !enable);
    syncQuizHudBodyClass();

    renderScrubberMarkers();

    if (enable) {
      jumpToDist(0, true);
      updateQuizHud();
      setPlaying(true);
      showToast('Test Modu açık: kavşaklarda çıkış sorulacak');
    } else {
      updateCompletedLine(true);
      showToast('Test Modu kapatıldı');
    }
  }

  function openQuizForRoundabout(rb) {
    clearTimeout(state.quizFeedbackTimer);
    state.quizFeedbackTimer = null;
    state.activeQuiz = rb;
    state.followCamera = true;
    state.quizRevealUntilDist = 0;

    el.freeCamPill.classList.add('hidden');
    el.pinBanner.classList.add('hidden');
    state.lastBannerPinId = null;
    el.quizHudBar.classList.add('hidden');
    syncQuizHudBodyClass();

    setPlaying(false);

    const rbs = getActiveRoundabouts();
    const st = getQuizStats();
    el.quizCardBadge.textContent = `Kavşak ${rb.id} / ${rbs.length}`;
    el.quizCardName.textContent = rb.name;
    el.quizCardScore.textContent = `${st.correct}D ${st.wrong}Y`;
    el.quizQuestion.textContent = 'Kaçıncı çıkıştan çıkıyoruz?';

    el.quizOptions.style.setProperty('--exit-count', rb.exitCount);
    el.quizOptions.innerHTML = '';
    for (let i = 1; i <= rb.exitCount; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quiz-opt-btn';
      btn.dataset.exit = String(i);
      btn.innerHTML = `${i}<span>çıkış</span>`;
      btn.onclick = () => submitQuizAnswer(i);
      el.quizOptions.appendChild(btn);
    }

    el.quizFeedback.classList.add('hidden');
    el.quizFeedback.classList.remove('is-correct', 'is-wrong');
    el.quizCard.classList.remove('hidden');
    updateCompletedLine(true);
  }

  function submitQuizAnswer(chosenExit) {
    const rb = state.activeQuiz;
    if (!rb || state.quizAnswered[rb.id]) return;

    const isCorrect = chosenExit === rb.correctExit;
    state.quizAnswered[rb.id] = { chosen: chosenExit, correct: isCorrect };

    el.quizOptions.querySelectorAll('.quiz-opt-btn').forEach((btn) => {
      const val = Number(btn.dataset.exit);
      btn.disabled = true;
      if (val === rb.correctExit) btn.classList.add('correct');
      else if (val === chosenExit && !isCorrect) btn.classList.add('wrong');
    });

    el.quizFeedback.classList.remove('hidden', 'is-correct', 'is-wrong');
    el.quizFeedback.classList.add(isCorrect ? 'is-correct' : 'is-wrong');
    el.quizFeedbackTitle.textContent = isCorrect
      ? `Doğru — ${rb.correctExit}. çıkış`
      : `Yanlış — Doğrusu ${rb.correctExit}. çıkış`;
    el.quizFeedbackHint.textContent = rb.hint;

    const st = getQuizStats();
    el.quizCardScore.textContent = `${st.correct}D ${st.wrong}Y`;

    state.quizRevealUntilDist = rb.exitDist + 35;
    state.quizRevealColor = isCorrect ? '#22c55e' : '#f59e0b';
    updateCompletedLine(true);
    renderScrubberMarkers();

    clearTimeout(state.quizFeedbackTimer);
    state.quizFeedbackTimer = setTimeout(resumeAfterQuiz, isCorrect ? 1300 : 2300);
  }

  function resumeAfterQuiz() {
    clearTimeout(state.quizFeedbackTimer);
    state.quizFeedbackTimer = null;
    if (!state.activeQuiz) return;

    state.activeQuiz = null;
    state.followCamera = true;
    el.freeCamPill.classList.add('hidden');
    el.quizCard.classList.add('hidden');
    if (state.quizMode) {
      el.quizHudBar.classList.remove('hidden');
      state.lastQuizHudText = '';
      updateQuizHud();
    }
    syncQuizHudBodyClass();
    setPlaying(true);
  }

  function skipToNextRoundabout() {
    if (!state.quizMode || state.activeQuiz) return;
    const nextRb = getNextUnansweredRoundabout();
    if (!nextRb) {
      showQuizSummary();
      return;
    }
    state.quizRevealUntilDist = 0;
    const targetDist = nextRb.triggerDist - state.currentDist <= 90
      ? Math.max(0, nextRb.triggerDist - 12)
      : Math.max(0, nextRb.triggerDist - 85);
    jumpToDist(targetDist, true);
    updateQuizHud();
    setPlaying(true);
  }

  function showQuizSummary() {
    clearTimeout(state.quizFeedbackTimer);
    state.quizFeedbackTimer = null;
    state.activeQuiz = null;
    setPlaying(false);

    el.quizCard.classList.add('hidden');
    el.quizHudBar.classList.add('hidden');
    syncQuizHudBodyClass();

    const rbs = getActiveRoundabouts();
    const seqStr = (state.route && state.route.quizSeqLabel) || '3-2-2-2-1-3-2-3-3';
    const st = getQuizStats();
    el.quizSummaryScore.textContent = `${st.correct} / ${st.total} Doğru`;
    el.quizSummarySub.textContent =
      st.wrong === 0
        ? `Tüm kavşaklar hatasız (${seqStr}).`
        : `${st.wrong} kavşakta hata yapıldı. Doğru dizi: ${seqStr}`;

    el.quizSummarySeq.innerHTML = '';
    rbs.forEach((rb) => {
      const ans = state.quizAnswered[rb.id];
      const chip = document.createElement('div');
      chip.className = `quiz-seq-chip${ans ? (ans.correct ? ' correct' : ' wrong') : ''}`;
      chip.title = `${rb.id}. ${rb.name}: ${rb.correctExit}. çıkış`;
      chip.innerHTML = `
        <span class="quiz-seq-idx">#${rb.id}</span>
        <span class="quiz-seq-val">${rb.correctExit}</span>
        ${ans && !ans.correct ? `<span class="quiz-seq-chosen">${ans.chosen}</span>` : ''}
      `;
      el.quizSummarySeq.appendChild(chip);
    });

    el.quizSummary.classList.remove('hidden');
  }

  // Scrubber pointer events (touch + mouse)
  function scrubAtClientX(clientX) {
    if (!state.route) return;
    const rect = el.scrubber.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const targetDist = ratio * state.route.totalDistance;

    if (state.quizMode) {
      clearTimeout(state.quizFeedbackTimer);
      state.quizFeedbackTimer = null;
      state.activeQuiz = null;
      state.quizRevealUntilDist = 0;
      state.quizSummaryShown = false;
      state.lastQuizHudText = '';
      el.quizCard.classList.add('hidden');
      el.quizSummary.classList.add('hidden');
      el.quizHudBar.classList.remove('hidden');
      syncQuizHudBodyClass();

      getActiveRoundabouts().forEach((rb) => {
        if (rb.triggerDist > targetDist + 20) {
          delete state.quizAnswered[rb.id];
        }
      });
      renderScrubberMarkers();
    }

    jumpToDist(targetDist, false);
    if (state.quizMode) updateQuizHud();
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
  if (el.routeSwitch) {
    el.routeSwitch.addEventListener('click', (e) => {
      const btn = e.target.closest('.route-tab');
      if (!btn || !btn.dataset.route) return;
      selectRoute(btn.dataset.route, true);
    });
  }

  el.btnPlay.onclick = () => {
    if (state.activeQuiz) {
      if (state.quizAnswered[state.activeQuiz.id]) resumeAfterQuiz();
      else showToast('Önce kavşak çıkışını seç');
      return;
    }
    setPlaying(!state.isPlaying);
  };
  el.btnCam.onclick = cycleCameraMode;
  el.btnQuiz.onclick = () => toggleQuizMode(!state.quizMode);
  el.btnSkipNextRb.onclick = skipToNextRoundabout;
  el.btnQuizContinue.onclick = resumeAfterQuiz;
  el.btnCloseSummary.onclick = () => {
    el.quizSummary.classList.add('hidden');
    if (state.quizMode) el.quizHudBar.classList.remove('hidden');
    syncQuizHudBodyClass();
  };
  el.btnExitQuiz.onclick = () => toggleQuizMode(false);
  el.btnRetryQuiz.onclick = () => toggleQuizMode(true);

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

  el.toggleMapLabels.onclick = () => {
    state.showMapLabels = !state.showMapLabels;
    el.toggleMapLabels.classList.toggle('on', state.showMapLabels);
    C.setMapLabelsPref(state.showMapLabels);
  };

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
    C.downloadGoogleEarthTour(state.route, state.pins, state.activeRouteId);
    el.menuPopover.classList.add('hidden');
    el.btnMenu.classList.remove('active');
    showToast('Google Earth turu indirildi (.kml)');
  };

  el.freeCamPill.onclick = () => {
    state.followCamera = true;
    el.freeCamPill.classList.add('hidden');
    syncPinVisibility();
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

  function closeWelcomeModal() {
    if (el.welcomeModal) el.welcomeModal.classList.add('hidden');
  }

  if (el.btnWelcomeClose) el.btnWelcomeClose.onclick = closeWelcomeModal;
  if (el.welcomeModal) {
    el.welcomeModal.onclick = (e) => {
      if (e.target === el.welcomeModal) closeWelcomeModal();
    };
  }

  window.addEventListener('keydown', (e) => {
    if (el.welcomeModal && !el.welcomeModal.classList.contains('hidden')) {
      if (e.key === 'Escape' || e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        closeWelcomeModal();
      }
      return;
    }

    if (state.activeQuiz && ['1', '2', '3', '4', '5'].includes(e.key)) {
      const num = Number(e.key);
      if (num <= state.activeQuiz.exitCount && !state.quizAnswered[state.activeQuiz.id]) {
        e.preventDefault();
        submitQuizAnswer(num);
      }
      return;
    }

    if (e.code === 'Space') {
      e.preventDefault();
      if (state.activeQuiz) {
        if (state.quizAnswered[state.activeQuiz.id]) resumeAfterQuiz();
        else showToast('Önce kavşak çıkışını seç');
        return;
      }
      setPlaying(!state.isPlaying);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      jumpToDist(state.currentDist + 25, true);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      jumpToDist(state.currentDist - 25, true);
    } else if (e.key.toLowerCase() === 'c') {
      cycleCameraMode();
    } else if (e.key.toLowerCase() === 't') {
      toggleQuizMode(!state.quizMode);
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
