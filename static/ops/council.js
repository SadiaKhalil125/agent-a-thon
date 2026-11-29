/* CompanyTwin — 3D Agent Council.
   A persistent WebGL scene that visualises the recovery agents as avatar
   characters working together. Driven imperatively by live SSE events so it
   survives the room's innerHTML re-renders. Falls back to the 2D team view
   when WebGL is unavailable or the viewer prefers reduced motion. */
(function () {
  "use strict";

  // 8 avatar faces — identical to room.js avatar() variants, indexed by role variant.
  var FACES = [
    '<rect x="9" y="12" width="30" height="25" rx="9"/><path d="M24 12V7m-4 0h8M9 21H5v7h4m30-7h4v7h-4"/>',
    '<path d="M10 16 24 8l14 8v18l-14 8-14-8Z"/><path d="M12 15 24 22l12-7m-12 7v-7"/>',
    '<rect x="8" y="10" width="32" height="28" rx="5"/><path d="M4 17h4m-4 7h4m-4 7h4m32-14h4m-4 7h4m-4 7h4"/>',
    '<path d="M10 24c0-11 6-16 14-16s14 5 14 16-6 16-14 16-14-5-14-16Z"/><path d="M15 12c-4 3-7 7-7 12m25-12c4 3 7 7 7 12"/>',
    '<path d="M10 12h28v24H10Z"/><path d="M16 12V8h16v4M14 18h20M14 33h20"/>',
    '<circle cx="24" cy="24" r="16"/><path d="M24 8v4m0 24v4M8 24h4m24 0h4"/>',
    '<path d="m24 6 15 7v13c0 9-15 16-15 16S9 35 9 26V13l15-7Z"/><path d="m20 31 3 3 6-7"/>',
    '<circle cx="24" cy="24" r="15"/><path d="M17 35c1-6 13-6 14 0"/>'
  ];

  var reduced = false;
  try { reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  function webglOK() {
    try { var c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl") || c.getContext("experimental-webgl"))); }
    catch (e) { return false; }
  }

  var API = {
    available: false, onAgent: null,
    begin: function () {}, mount: function () {}, unmount: function () {},
    feed: function () {}, finish: function () {}, refreshTheme: function () {}
  };
  window.Council = API;

  if (reduced || !window.THREE || !webglOK()) { return; }  // leave no-op API → 2D fallback
  API.available = true;
  var THREE = window.THREE;

  function cssVar(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim() || "#888"; }
  function hex(n) { var v = cssVar(n).replace("#", ""); return parseInt(v.length === 3 ? v.replace(/(.)/g, "$1$1") : v, 16); }
  var STATECOL = { ready: "--soft", active: "--accent", done: "--green", reject: "--red", revise: "--amber", fail: "--red" };
  function statusToState(s) {
    return ({ idle: "ready", active: "active", tool: "active", complete: "done", rejected: "reject", revised: "revise", failed: "fail" })[s] || "ready";
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  // Escape first, then allow only bold / italic / code, so model text can never inject markup.
  function rich(s) {
    return esc(s)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\*)/g, "$1<em>$2</em>")
      .replace(/\*\*|`/g, "");
  }
  // Drop block-level markdown (headings, bullets, tables, citation tags) and flatten to one line.
  function plain(text) {
    return String(text || "").replace(/\r/g, "")
      .replace(/^\s*#{1,6}\s+/gm, "")
      .replace(/^\s*(?:[-*\u2022]|\d+[.)])\s+/gm, "")
      .replace(/^\s*\|?\s*:?-{2,}[-|:\s]*$/gm, "")
      .replace(/\|/g, " ")
      .replace(/\[c\d+\]/g, "")
      .replace(/\s*\n\s*/g, " ").replace(/\s{2,}/g, " ").trim();
  }
  function distill(text) {
    if (!text) return "";
    var s = plain(text), m = s.match(/^[\s\S]*?[.!?](\s|$)/);
    var t = m ? m[0].trim() : s;
    if (t.length > 120) t = t.slice(0, 117).replace(/\s+\S*$/, "") + "…";
    return t;
  }

  // ---- lazy singletons ----
  var inited = false, root, overlay, renderer, scene, camera, grid, core, coreMesh, coreWire, coreGlow, GLOW;
  var cam = { az: 0, el: 0.28, r: 21, tAz: 0, tEl: 0.28, tR: 21 };
  var nodes = [], IDX = {}, order = [], packets = [], labels = [], bubbleEl = null, bubbleNode = null, raf = 0;
  var clock, cfg = { flow: "chain" };

  function glowTex() {
    var c = document.createElement("canvas"); c.width = c.height = 128; var x = c.getContext("2d");
    var g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,.9)"); g.addColorStop(.3, "rgba(255,255,255,.45)"); g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
  }
  function glowSprite(color, size) {
    var m = new THREE.SpriteMaterial({ map: GLOW, color: color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    var s = new THREE.Sprite(m); s.scale.set(size, size, 1); return s;
  }
  function drawAvatar(ctx, variant, stroke, border) {
    var S = 256; ctx.clearRect(0, 0, S, S);
    ctx.beginPath(); ctx.arc(128, 128, 112, 0, 7); ctx.fillStyle = cssVar("--surface2"); ctx.fill();
    ctx.save(); ctx.clip();
    var sheen = ctx.createLinearGradient(0, 18, 0, 236);
    sheen.addColorStop(0, "rgba(255,255,255,0.11)"); sheen.addColorStop(0.45, "rgba(255,255,255,0.01)"); sheen.addColorStop(1, "rgba(0,0,0,0.10)");
    ctx.fillStyle = sheen; ctx.fillRect(0, 0, 256, 256); ctx.restore();
    ctx.lineWidth = 7; ctx.strokeStyle = border; ctx.stroke();
    ctx.save();
    var sc = 3.35, ox = 128 - 24 * sc, oy = 128 - 24 * sc; ctx.translate(ox, oy); ctx.scale(sc, sc);
    ctx.strokeStyle = stroke; ctx.fillStyle = stroke; ctx.lineWidth = 1.9; ctx.lineJoin = "round"; ctx.lineCap = "round";
    (FACES[variant] || FACES[6]).split(/(?=<)/).forEach(function (seg) {
      var d = seg.match(/d="([^"]+)"/); if (d) { try { ctx.stroke(new Path2D(d[1])); } catch (e) {} return; }
      var r = seg.match(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"(?: rx="([\d.]+)")?/);
      if (r) { var x = +r[1], y = +r[2], w = +r[3], h = +r[4], rx = +(r[5] || 0); ctx.beginPath();
        if (rx) { ctx.moveTo(x + rx, y); ctx.arcTo(x + w, y, x + w, y + h, rx); ctx.arcTo(x + w, y + h, x, y + h, rx); ctx.arcTo(x, y + h, x, y, rx); ctx.arcTo(x, y, x + w, y, rx); }
        else ctx.rect(x, y, w, h); ctx.stroke(); return; }
      var cc = seg.match(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/);
      if (cc) { ctx.beginPath(); ctx.arc(+cc[1], +cc[2], +cc[3], 0, 7); ctx.stroke(); }
    });
    ctx.beginPath(); ctx.arc(19, 24, 2, 0, 7); ctx.arc(29, 24, 2, 0, 7); ctx.fill();
    try { ctx.stroke(new Path2D("M21 29q3 3 6 0")); } catch (e) {}
    ctx.restore();
  }

  function ensureInit() {
    if (inited) return; inited = true;
    root = document.createElement("div"); root.className = "council-root";
    root.style.cssText = "position:absolute;inset:0;overflow:hidden";
    overlay = document.createElement("div"); overlay.className = "council-overlay";
    overlay.style.cssText = "position:absolute;inset:0;pointer-events:none";
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    root.appendChild(renderer.domElement); root.appendChild(overlay);
    scene = new THREE.Scene(); applySceneColors();
    camera = new THREE.PerspectiveCamera(50, 1.6, 0.1, 200);
    scene.add(new THREE.AmbientLight(0xfff0e0, 0.8));
    var key = new THREE.PointLight(0xffe9cf, 0.65, 160); key.position.set(10, 18, 12); scene.add(key);
    grid = new THREE.GridHelper(60, 60, hex("--grid"), hex("--grid"));
    grid.position.y = -3; grid.material.transparent = true; grid.material.opacity = 0.45; scene.add(grid);
    GLOW = glowTex();
    core = new THREE.Group(); scene.add(core);
    coreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1.35, 1),
      new THREE.MeshStandardMaterial({ color: hex("--surface2"), emissive: hex("--accent"), emissiveIntensity: 0.18, metalness: .7, roughness: .28, flatShading: true }));
    coreWire = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 1),
      new THREE.MeshBasicMaterial({ color: hex("--accent"), wireframe: true, transparent: true, opacity: .26 }));
    coreGlow = glowSprite(hex("--accent"), 6); coreGlow.material.opacity = .24; core.add(coreMesh, coreWire, coreGlow);
    clock = new THREE.Clock();
    if (window.ResizeObserver) { new ResizeObserver(size).observe(root); }
    window.addEventListener("resize", size);
    // orbit drag
    var drag = false, px = 0, py = 0;
    renderer.domElement.addEventListener("pointerdown", function (e) { drag = true; px = e.clientX; py = e.clientY; });
    window.addEventListener("pointerup", function () { drag = false; });
    window.addEventListener("pointermove", function (e) {
      if (!drag) return; cam.tAz -= (e.clientX - px) * 0.005; cam.tEl += (e.clientY - py) * 0.004;
      cam.tEl = Math.max(0.1, Math.min(1.1, cam.tEl)); px = e.clientX; py = e.clientY;
    });
    root._drag = function () { return drag; };
    loop();
  }
  function applySceneColors() { if (!scene) return; scene.fog = new THREE.FogExp2(hex("--bg"), 0.02); }
  function size() {
    if (!root || !root.clientWidth) return;
    var W = root.clientWidth, H = root.clientHeight || 340;
    renderer.setSize(W, H); camera.aspect = W / H; camera.updateProjectionMatrix();
  }
  function placeCamera() {
    var ce = Math.cos(cam.el), se = Math.sin(cam.el);
    camera.position.set(Math.sin(cam.az) * cam.r * ce, se * cam.r, Math.cos(cam.az) * cam.r * ce);
    camera.lookAt(0, 0.2, 0);
  }

  function buildNodes(agents) {
    nodes.forEach(function (n) { scene.remove(n.grp); scene.remove(n.line); });
    nodes = []; IDX = {}; order = agents.map(function (a) { return a.id; });
    labels.forEach(function (l) { l.remove(); }); labels = [];
    var R = 10.0;
    agents.forEach(function (a, i) {
      var ang = -Math.PI / 2 + i * (Math.PI * 2 / agents.length);
      var pos = new THREE.Vector3(Math.cos(ang) * R, 0, Math.sin(ang) * R);
      var grp = new THREE.Group(); grp.position.copy(pos); scene.add(grp);
      var glow = glowSprite(hex("--accent"), 4); glow.material.opacity = 0; grp.add(glow);
      var c = document.createElement("canvas"); c.width = c.height = 256; var ctx = c.getContext("2d");
      var tex = new THREE.CanvasTexture(c); tex.anisotropy = 4;
      var av = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
      av.scale.set(2.4, 2.4, 1); grp.add(av);
      var lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), pos.clone()]);
      var line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: hex("--line2"), transparent: true, opacity: .2 }));
      scene.add(line);
      var nd = { id: a.id, variant: a.variant, grp: grp, glow: glow, av: av, ctx: ctx, tex: tex, line: line, pos: pos, state: "ready", cur: 0, target: 0, pulse: 0 };
      IDX[a.id] = i; nodes.push(nd); paint(nd);
      // overlay label
      var el = document.createElement("div"); el.className = "council-label";
      el.innerHTML = '<div class="cl-name">' + a.name + '</div><div class="cl-role">' + a.role + '</div><span class="cl-chip" data-st="ready">Ready</span>';
      el.style.cursor = "pointer"; el.style.pointerEvents = "auto";
      el.onclick = function () { if (API.onAgent) API.onAgent(a.id); };
      overlay.appendChild(el); labels.push(el);
    });
  }
  function paint(nd) {
    var col = nd.state === "ready" ? cssVar("--mute") : cssVar(STATECOL[nd.state]);
    var border = nd.state === "ready" ? cssVar("--line2") : cssVar(STATECOL[nd.state]);
    drawAvatar(nd.ctx, nd.variant, col, border); nd.tex.needsUpdate = true;
  }
  function setChip(id, label, st) {
    var i = IDX[id]; if (i == null || !labels[i]) return;
    var chip = labels[i].querySelector(".cl-chip"); if (chip) { chip.textContent = label; chip.setAttribute("data-st", st); }
  }
  var CHIP = { ready: "Ready", active: "Working…", done: "Done", reject: "Pushing back", revise: "Revised", fail: "Stopped" };
  function setState(nd, st, pulse) { nd.state = st; nd.target = st === "ready" ? 0 : (st === "done" ? .4 : 1); nd.pulse = pulse || 0; paint(nd); setChip(nd.id, CHIP[st] || st, st); }

  function firePacket(fromPos, toPos, colorHex, arc) {
    var mid = fromPos.clone().add(toPos).multiplyScalar(.5); mid.y += (arc || 2.2);
    var curve = new THREE.QuadraticBezierCurve3(fromPos.clone(), mid, toPos.clone());
    var head = glowSprite(colorHex, 1.9); head.material.opacity = .95; scene.add(head);
    var tn = 16, tg = new THREE.BufferGeometry(), tp = new Float32Array(tn * 3); tg.setAttribute("position", new THREE.BufferAttribute(tp, 3));
    var trail = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: .5 }));
    scene.add(trail); packets.push({ curve: curve, head: head, trail: trail, tn: tn, tp: tp, s: 0 });
  }

  function showBubble(id, who, text, facts, cls) {
    var i = IDX[id]; if (i == null) return;
    if (bubbleEl) bubbleEl.remove();
    bubbleEl = document.createElement("div"); bubbleEl.className = "council-bubble" + (cls ? " " + cls : "");
    var f = (facts && facts.length) ? '<div class="cb-facts">' + facts.map(function (x) {
      var label = typeof x === "string" ? x : (x.value != null ? x.value : x.label); return '<span class="cb-fact">' + esc(label) + '</span>';
    }).join("") + '</div>' : "";
    bubbleEl.innerHTML = (who ? '<div class="cb-who">' + esc(who) + '</div>' : "") + text + f;
    overlay.appendChild(bubbleEl); bubbleNode = i;
    requestAnimationFrame(function () { if (bubbleEl) bubbleEl.classList.add("show"); });
  }
  function clearBubble() { if (bubbleEl) { var b = bubbleEl; b.classList.remove("show"); setTimeout(function () { b.remove(); }, 300); bubbleEl = null; bubbleNode = null; } }

  function project(v) {
    var W = root.clientWidth, H = root.clientHeight || 340, p = v.clone().project(camera);
    return { x: (p.x * .5 + .5) * W, y: (-p.y * .5 + .5) * H, vis: p.z < 1 };
  }

  function loop() {
    raf = requestAnimationFrame(loop);
    if (!root || !root.isConnected || !root.clientWidth) return;   // paused while detached
    var dt = Math.min(clock.getDelta(), 0.05), tm = clock.elapsedTime;
    if (!(root._drag && root._drag())) cam.tAz += dt * 0.05;
    cam.az += (cam.tAz - cam.az) * .08; cam.el += (cam.tEl - cam.el) * .08; cam.r += (cam.tR - cam.r) * .08; placeCamera();
    core.rotation.y += dt * 0.25; coreWire.rotation.y -= dt * 0.35; coreWire.rotation.x += dt * 0.1;
    var cf = core.userData.flash || 0; core.userData.flash = Math.max(0, cf - dt * 1.3);
    var cs = 1 + Math.sin(tm * 1.6) * 0.03 + cf * 0.2; coreMesh.scale.setScalar(cs); coreWire.scale.setScalar(cs);
    coreGlow.material.opacity = 0.2 + Math.sin(tm * 1.6) * 0.05 + cf * 0.35;
    nodes.forEach(function (n) {
      n.cur += (n.target - n.cur) * 0.1;
      n.grp.position.y = Math.sin(tm * 1.3 + n.pos.z) * 0.1 + n.cur * 0.22;
      n.av.scale.setScalar(2.4 + n.cur * 0.3 + Math.sin(tm * 3 + n.pos.x) * 0.04 * n.pulse);
      n.glow.material.color.set(n.state === "ready" ? cssVar("--soft") : cssVar(STATECOL[n.state]));
      n.glow.material.opacity = n.cur * 0.7 * (0.8 + Math.sin(tm * 4 + n.pos.x) * 0.15 * n.pulse);
    });
    for (var i = packets.length - 1; i >= 0; i--) {
      var p = packets[i]; p.s += dt * 0.55; var s = Math.min(1, p.s), pt = p.curve.getPoint(s);
      p.head.position.copy(pt); p.head.material.opacity = 0.95 * (1 - Math.max(0, (p.s - 1) / 0.3));
      for (var k = 0; k < p.tn; k++) { var ts = Math.max(0, s - k * 0.03), q = p.curve.getPoint(ts); p.tp[k * 3] = q.x; p.tp[k * 3 + 1] = q.y; p.tp[k * 3 + 2] = q.z; }
      p.trail.geometry.attributes.position.needsUpdate = true; p.trail.material.opacity = 0.5 * (1 - Math.max(0, (p.s - 1) / 0.3));
      if (p.s > 1.3) { scene.remove(p.head); scene.remove(p.trail); packets.splice(i, 1); }
    }
    nodes.forEach(function (n, i) {
      var pr = project(n.grp.position.clone().add(new THREE.Vector3(0, 1.6, 0))), L = labels[i];
      if (L) { L.style.left = pr.x + "px"; L.style.top = Math.max(pr.y, 34) + "px"; L.style.opacity = pr.vis ? 1 : 0; }
    });
    if (bubbleEl && bubbleNode != null && nodes[bubbleNode]) {
      var bp = project(nodes[bubbleNode].grp.position.clone().add(new THREE.Vector3(0, 1.6, 0)));
      bubbleEl.style.left = bp.x + "px"; bubbleEl.style.top = Math.max(bp.y, 52) + "px"; bubbleEl.style.opacity = bp.vis ? "" : 0;
    }
    renderer.render(scene, camera);
  }

  // ---------- public API ----------
  API.mount = function (el, agents, nodeStates) {
    if (!el) return; ensureInit();
    var sameAgents = agents && agents.length === order.length && agents.every(function (a, i) { return a.id === order[i]; });
    if (!sameAgents && agents) { buildNodes(agents); clearBubble(); packets.forEach(function (p) { scene.remove(p.head); scene.remove(p.trail); }); packets = []; }
    if (root.parentNode !== el) el.appendChild(root);
    size();
    if (nodeStates) nodes.forEach(function (n) {   // silent state sync (no packets/bubbles) on re-render
      var st = statusToState((nodeStates[n.id] || {}).status || "idle"); setState(n, st, st === "active" ? 1 : 0);
    });
  };
  API.unmount = function () { if (inited && root && root.parentNode) root.parentNode.removeChild(root); };
  API.begin = function (agents, opts) {
    ensureInit(); buildNodes(agents); clearBubble();
    packets.forEach(function (p) { scene.remove(p.head); scene.remove(p.trail); }); packets = [];
    nodes.forEach(function (n) { setState(n, "ready", 0); });
    cfg = { flow: (opts && opts.flow) || "chain", hub: opts && opts.hub, sink: opts && opts.sink };
    core.userData.flash = 1;
  };
  API.feed = function (type, d) {
    if (!inited || !d) return;
    if (type === "node_started") {
      var n = nodes[IDX[d.node]]; if (!n) return; setState(n, "active", 1); showBubble(d.node, "", "Looking into it…", null, null);
      if (cfg.flow === "hub" && cfg.hub && d.node !== cfg.hub && nodes[IDX[cfg.hub]]) firePacket(nodes[IDX[cfg.hub]].pos, n.pos, hex("--accent"), 2.4);
    } else if (type === "node_completed") {
      var n2 = nodes[IDX[d.node]]; if (!n2) return;
      var st = d.status === "rejected" ? "reject" : d.status === "revised" ? "revise" : "done";
      setState(n2, st, st === "done" ? .5 : 1);
      showBubble(d.node, d.role || "", rich(distill(d.output)) || "—", d.derivedFacts, st);
      if (cfg.flow === "hub") {
        if (st === "done" && cfg.sink && d.node !== cfg.sink && d.node !== cfg.hub && nodes[IDX[cfg.sink]]) firePacket(n2.pos, nodes[IDX[cfg.sink]].pos, hex("--accent"), 2.4);
      } else {
        var to = null, col = hex("--accent"), arc = 2.4;
        if (st === "done") { var oi = order.indexOf(d.node); if (oi >= 0 && oi < order.length - 1) to = order[oi + 1]; }
        else if (st === "reject") { to = "planner"; col = hex("--red"); arc = 3.2; if (nodes[IDX["planner"]]) setChip("planner", "Reworking…", "revise"); }
        else if (st === "revise") { to = "verifier"; col = hex("--amber"); arc = 2.6; }
        if (to && nodes[IDX[to]]) firePacket(n2.pos, nodes[IDX[to]].pos, col, arc);
      }
    } else if (type === "failed") {
      var n3 = nodes[IDX[d.node]]; if (n3) setState(n3, "fail", 0);
    } else if (type === "done") { core.userData.flash = 1; }
  };
  API.finish = function () { if (inited) core.userData.flash = 1; };
  API.refreshTheme = function () {
    if (!inited) return; applySceneColors();
    grid.material.color.set(hex("--grid"));
    coreMesh.material.color.set(hex("--surface2")); coreMesh.material.emissive.set(hex("--accent"));
    coreWire.material.color.set(hex("--accent")); coreGlow.material.color.set(hex("--accent"));
    nodes.forEach(function (n) { n.line.material.color.set(hex("--line2")); paint(n); });
  };
})();
