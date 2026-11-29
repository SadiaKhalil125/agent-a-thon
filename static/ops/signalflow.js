/* CompanyTwin — 3D Signal Flow banner for the Live signals (webhook) page.
   A small persistent WebGL scene: an external system streams events through a
   security gate into the company twin. Reacts to verify (green pass) and
   tamper (red block). No-op fallback when WebGL / reduced motion. */
(function () {
  "use strict";

  var reduced = false;
  try { reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  function webglOK() { try { var c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl") || c.getContext("experimental-webgl"))); } catch (e) { return false; } }

  var API = { available: false, mount: function () {}, setState: function () {}, pulse: function () {}, refreshTheme: function () {} };
  window.SignalFlow = API;
  if (reduced || !window.THREE || !webglOK()) return;
  API.available = true;
  var THREE = window.THREE;

  function cssVar(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim() || "#888"; }
  function hex(n) { var v = cssVar(n).replace("#", ""); return parseInt(v.length === 3 ? v.replace(/(.)/g, "$1$1") : v, 16); }
  var STATECOL = { idle: "--soft", active: "--accent", done: "--green", bad: "--red" };

  var inited = false, root, overlay, renderer, scene, camera, GLOW, clock, raf = 0;
  var src, gate, gateGlow, twin, twinWire, twinGlow, beamA, beamB, packets = [], labels = [], stage = "idle", ambient = 0, flashT = 0, flashCol;
  var SX = -12, GX = 0, TX = 12;

  function glowTex() { var c = document.createElement("canvas"); c.width = c.height = 128; var x = c.getContext("2d");
    var g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,255,255,.9)"); g.addColorStop(.3, "rgba(255,255,255,.45)"); g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); }
  function glowSprite(color, size) { var m = new THREE.SpriteMaterial({ map: GLOW, color: color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }); var s = new THREE.Sprite(m); s.scale.set(size, size, 1); return s; }

  function ensureInit() {
    if (inited) return; inited = true;
    root = document.createElement("div"); root.className = "signalflow-root"; root.style.cssText = "position:absolute;inset:0;overflow:hidden";
    overlay = document.createElement("div"); overlay.className = "signalflow-overlay"; overlay.style.cssText = "position:absolute;inset:0;pointer-events:none";
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    root.appendChild(renderer.domElement); root.appendChild(overlay);
    scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(hex("--bg"), 0.03);
    camera = new THREE.PerspectiveCamera(50, 3, 0.1, 100); camera.position.set(0, 0.7, 8.6); camera.lookAt(0, 0, 0);
    scene.add(new THREE.AmbientLight(0xfff0e0, 0.85));
    var key = new THREE.PointLight(0xffe9cf, 0.55, 120); key.position.set(6, 10, 10); scene.add(key);
    GLOW = glowTex();

    // source system — ring + orb
    src = new THREE.Group(); src.position.set(SX, 0, 0); scene.add(src);
    var ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.07, 10, 40), new THREE.MeshBasicMaterial({ color: hex("--line2"), transparent: true, opacity: .6 }));
    var orb = new THREE.Mesh(new THREE.SphereGeometry(0.66, 24, 24), new THREE.MeshStandardMaterial({ color: hex("--surface2"), emissive: hex("--accent2"), emissiveIntensity: .35, roughness: .5 }));
    var sg = glowSprite(hex("--accent2"), 4.8); sg.material.opacity = .22; src.add(ring, orb, sg); src.userData = { ring: ring };

    // security gate — octahedron shield
    gate = new THREE.Group(); gate.position.set(GX, 0, 0); scene.add(gate);
    var oct = new THREE.Mesh(new THREE.OctahedronGeometry(1.4, 0), new THREE.MeshStandardMaterial({ color: hex("--surface2"), emissive: hex("--soft"), emissiveIntensity: .3, metalness: .3, roughness: .5, flatShading: true }));
    var oct2 = new THREE.Mesh(new THREE.OctahedronGeometry(1.75, 0), new THREE.MeshBasicMaterial({ color: hex("--soft"), wireframe: true, transparent: true, opacity: .35 }));
    gateGlow = glowSprite(hex("--soft"), 5.8); gateGlow.material.opacity = .22; gate.add(oct, oct2, gateGlow); gate.userData = { core: oct, wire: oct2 };

    // company twin — icosahedron
    twin = new THREE.Group(); twin.position.set(TX, 0, 0); scene.add(twin);
    var ico = new THREE.Mesh(new THREE.IcosahedronGeometry(1.18, 1), new THREE.MeshStandardMaterial({ color: hex("--surface2"), emissive: hex("--accent"), emissiveIntensity: .2, metalness: .4, roughness: .5, flatShading: true }));
    twinWire = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 1), new THREE.MeshBasicMaterial({ color: hex("--accent"), wireframe: true, transparent: true, opacity: .3 }));
    twinGlow = glowSprite(hex("--accent"), 5.2); twinGlow.material.opacity = .2; twin.add(ico, twinWire, twinGlow); twin.userData = { core: ico };

    // beams (positions set in layout)
    beamA = mkBeam(); beamB = mkBeam();

    // overlay labels
    addLabel(SX, "External system", "events arrive");
    addLabel(GX, "Security check", "signature verified");
    addLabel(TX, "Company twin", "state updated");

    clock = new THREE.Clock();
    if (window.ResizeObserver) new ResizeObserver(size).observe(root);
    window.addEventListener("resize", size);
    loop();
  }
  function mkBeam() {
    var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
    var l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: hex("--line2"), transparent: true, opacity: .25 })); scene.add(l); return l;
  }
  function setBeam(l, x1, x2) { var a = l.geometry.attributes.position.array; a[0] = x1; a[1] = 0; a[2] = 0; a[3] = x2; a[4] = 0; a[5] = 0; l.geometry.attributes.position.needsUpdate = true; }
  function layout() {
    if (!inited) return; var W = root.clientWidth || 600, H = root.clientHeight || 190;
    var t = Math.tan(camera.fov * Math.PI / 360), hw = Math.abs(camera.position.z) * t * (W / H);
    TX = Math.min(hw * 0.6, 22); SX = -TX; GX = 0;
    src.position.x = SX; gate.position.x = GX; twin.position.x = TX;
    setBeam(beamA, SX + 1.5, GX - 1.7); setBeam(beamB, GX + 1.7, TX - 1.5);
    if (labels[0]) labels[0].pos.x = SX; if (labels[1]) labels[1].pos.x = GX; if (labels[2]) labels[2].pos.x = TX;
  }
  function addLabel(x, name, sub) {
    var el = document.createElement("div"); el.className = "signalflow-label";
    el.innerHTML = '<div class="sf-name">' + name + '</div><div class="sf-sub">' + sub + '</div>';
    overlay.appendChild(el); labels.push({ el: el, pos: new THREE.Vector3(x, -1.95, 0) });
  }
  function size() { if (!root || !root.clientWidth) return; var W = root.clientWidth, H = root.clientHeight || 190; renderer.setSize(W, H); camera.aspect = W / H; camera.updateProjectionMatrix(); layout(); }
  function project(v) { var W = root.clientWidth, H = root.clientHeight || 190, p = v.clone().project(camera); return { x: (p.x * .5 + .5) * W, y: (-p.y * .5 + .5) * H, vis: p.z < 1 }; }

  function spawn(pts, colorHex, size2, speed) {
    var head = glowSprite(colorHex, size2 || 1.3); head.material.opacity = .9; scene.add(head);
    var tn = 12, tg = new THREE.BufferGeometry(), tp = new Float32Array(tn * 3); tg.setAttribute("position", new THREE.BufferAttribute(tp, 3));
    var trail = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: .45 })); scene.add(trail);
    packets.push({ pts: pts, head: head, trail: trail, tn: tn, tp: tp, s: 0, sp: speed || 0.5 });
  }
  function along(pts, t) { // t in 0..1 across whole polyline
    var seg = (pts.length - 1) * t, i = Math.min(pts.length - 2, Math.floor(seg)), f = seg - i;
    return pts[i].clone().lerp(pts[i + 1], f);
  }
  var P_SRC = function () { return new THREE.Vector3(SX, 0, 0); }, P_GATE = function () { return new THREE.Vector3(GX, 0, 0); }, P_TWIN = function () { return new THREE.Vector3(TX, 0, 0); };

  function applyStage() {
    if (!inited) return;
    var c = hex(STATECOL[stage] || "--soft");
    gate.userData.core.material.emissive.set(c); gate.userData.wire.material.color.set(c); gateGlow.material.color.set(c);
    gateGlow.material.opacity = stage === "idle" ? .22 : .4;
    if (stage === "done") { twin.userData.core.material.emissive.set(hex("--green")); twinWire.material.color.set(hex("--green")); twinGlow.material.color.set(hex("--green")); }
    else { twin.userData.core.material.emissive.set(hex("--accent")); twinWire.material.color.set(hex("--accent")); twinGlow.material.color.set(hex("--accent")); }
  }

  function loop() {
    raf = requestAnimationFrame(loop);
    if (!root || !root.isConnected || !root.clientWidth) return;
    var dt = Math.min(clock.getDelta(), 0.05), tm = clock.elapsedTime;
    src.userData.ring.rotation.z += dt * 0.6; src.rotation.y = Math.sin(tm * .6) * .2;
    gate.rotation.y += dt * 0.5; gate.userData.wire.rotation.x += dt * 0.3;
    twin.rotation.y += dt * 0.4; twinWire.rotation.y -= dt * 0.5;
    gateGlow.material.opacity = (stage === "idle" ? .22 : .4) + Math.sin(tm * 2) * .05;
    // flash
    if (flashT > 0) { flashT = Math.max(0, flashT - dt * 1.5); gate.userData.core.material.emissive.set(flashCol); gateGlow.material.color.set(flashCol); gateGlow.material.opacity = .4 + flashT * .5; if (flashT === 0) applyStage(); }
    // ambient incoming events
    ambient -= dt; if (ambient <= 0) { ambient = 1.1 + Math.random() * .6; spawn([P_SRC(), P_GATE()], hex("--accent2"), 1.0, 0.6); }
    for (var i = packets.length - 1; i >= 0; i--) {
      var p = packets[i]; p.s += dt * p.sp; var s = Math.min(1, p.s), pt = along(p.pts, s); p.head.position.copy(pt);
      p.head.material.opacity = .9 * (1 - Math.max(0, (p.s - 1) / 0.25));
      for (var k = 0; k < p.tn; k++) { var ts = Math.max(0, s - k * 0.04), q = along(p.pts, ts); p.tp[k * 3] = q.x; p.tp[k * 3 + 1] = q.y; p.tp[k * 3 + 2] = q.z; }
      p.trail.geometry.attributes.position.needsUpdate = true; p.trail.material.opacity = .45 * (1 - Math.max(0, (p.s - 1) / 0.25));
      if (p.s > 1.25) { scene.remove(p.head); scene.remove(p.trail); packets.splice(i, 1); }
    }
    labels.forEach(function (L) { var pr = project(L.pos); L.el.style.left = pr.x + "px"; L.el.style.top = pr.y + "px"; L.el.style.opacity = pr.vis ? 1 : 0; });
    renderer.render(scene, camera);
  }

  API.mount = function (el) { if (!el) return; ensureInit(); if (root.parentNode !== el) el.appendChild(root); size(); applyStage(); };
  API.setState = function (s) { stage = s || "idle"; applyStage(); };
  API.pulse = function (ok) {
    ensureInit();
    if (ok) { spawn([P_SRC(), P_GATE(), P_TWIN()], hex("--green"), 1.5, 0.45); stage = "done"; applyStage(); twinGlow.material.opacity = .55; }
    else { spawn([P_SRC(), P_GATE()], hex("--red"), 1.5, 0.7); flashT = 1; flashCol = new THREE.Color(hex("--red")); stage = "bad"; }
  };
  API.refreshTheme = function () {
    if (!inited) return; scene.fog = new THREE.FogExp2(hex("--bg"), 0.03);
    twinWire.material.color.set(hex("--accent")); applyStage();
  };
})();
