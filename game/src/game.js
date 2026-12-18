// game.js — MOONPAW HEIST core: prowl, detection, moonbeam & eclipse, scoring.
"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
  const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const shot = new URLSearchParams(location.search).get("shot");

  // ---------- renderer / scene ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  $("stage").appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1d2760);
  scene.fog = new THREE.Fog(0x1d2760, 46, 95);
  const camera = new THREE.PerspectiveCamera(41, innerWidth / innerHeight, 0.1, 220);
  const camBase = new THREE.Vector3(0, 15.2, 19.2);
  camera.position.copy(camBase); camera.lookAt(0, 0.6, -1.1);
  const alertLight = new THREE.PointLight(0xff3b30, 0, 34);
  alertLight.position.set(0, 6.5, 0); scene.add(alertLight);
  const hemi = new THREE.HemisphereLight(0xaebfff, 0x2c2060, 1.3); scene.add(hemi);
  const moonLight = new THREE.DirectionalLight(0xdfe9ff, 1.6);
  moonLight.position.set(11, 20, 7); moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(2048, 2048);
  Object.assign(moonLight.shadow.camera, { left: -16, right: 16, top: 14, bottom: -14, far: 60 });
  moonLight.shadow.bias = -0.0004;
  scene.add(moonLight);
  const warm = new THREE.PointLight(0xffb340, 0.55, 30); warm.position.set(0, 6.5, 3); scene.add(warm);
  MoonpawWorld.buildHall(scene);
  addEventListener("resize", () => {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  // ---------- state ----------
  const save = JSON.parse(localStorage.getItem("moonpaw") || '{"unlocked":0,"ranks":{}}');
  let mode = "title"; // title | map | play | pause | win
  let levelIdx = 0, level = null, world = null;
  let cat = null, guards = [], cams = [], dogs = [];
  const P = { x: 0, z: 0, angle: 0, speed: 0, sneak: false, hasGem: false, moving: false };
  let alarms = 0, seen = 0, lootGot = 0, elapsed = 0, detectMax = 0;
  let nearMissT = 0, nearMissPct = 0, prevDetect = 0;
  let escapeT = -1, tickT = 0; // lockdown countdown after the sapphire is stolen
  let eclipseT = 24, eclipseOn = false, beamX = 0, inBeam = false;
  let pebble = null, rings = [], laserCooldown = 0, stepT = 0, guardStepT = 0, toastT = 0;
  const keys = {};
  let aim = { x: 3, z: 0 };

  function toast(msg) {
    const el = $("toast"); el.textContent = msg; el.classList.add("show"); toastT = 2.4;
  }
  let mapGroup = null, mapDoors = [], mapHover = -1;
  function clearLevel() {
    if (mapGroup) { scene.remove(mapGroup); mapGroup = null; mapDoors = []; }
    MoonpawAudio.stopTheftAlarm();
    $("mapTitle").style.display = "none";
    $("mapBack2Btn").style.display = "none";
    $("mapTip").style.display = "none";
    if (world) scene.remove(world.group);
    guards.concat(cams, dogs).forEach(a => scene.remove(a.model));
    if (cat) scene.remove(cat);
    rings.forEach(r => scene.remove(r.mesh)); rings = [];
    if (pebble) { scene.remove(pebble.mesh); pebble = null; }
    guards = []; cams = []; dogs = [];
  }
  function startLevel(idx) {
    clearLevel();
    levelIdx = idx; level = MoonpawLevels.levels[idx];
    world = MoonpawWorld.buildLevel(scene, level);
    cat = MoonpawActors.buildCat(); cat.userData.baseScale = 1.55; scene.add(cat);
    P.x = level.start.x; P.z = level.start.z; P.angle = Math.PI / 2; P.hasGem = false;
    cat.userData.sack.visible = false;
    guards = level.guards.map(gd => {
      const model = MoonpawActors.buildGuard(gd.type); model.userData.baseScale = 1.34; scene.add(model);
      return { kind: "guard", type: gd.type, model, path: gd.path, wp: 1 % gd.path.length,
        x: gd.path[0][0], z: gd.path[0][1], angle: 0, detect: 0, state: "patrol",
        wait: 0, tx: 0, tz: 0, phase: Math.random() * 9, speedMul: gd.speed, saidQ: false };
    });
    cams = level.cams.map(cd => {
      const model = MoonpawActors.buildOwlCam();
      model.position.set(cd.x, 3.15, cd.z); scene.add(model);
      return { kind: "cam", model, x: cd.x, z: cd.z, base: cd.base, sweep: cd.sweep,
        angle: cd.base, detect: 0, phase: Math.random() * 9, saidQ: false };
    });
    dogs = level.dogs.map(dd => {
      const model = MoonpawActors.buildDog(); model.userData.baseScale = 1.45; scene.add(model);
      return { kind: "dog", type: "hound", model, path: dd.path, wp: 1 % dd.path.length,
        x: dd.path[0][0], z: dd.path[0][1], angle: 0, detect: 0, state: "patrol",
        wait: 0, tx: 0, tz: 0, phase: Math.random() * 9, speedMul: dd.speed, barked: false };
    });
    alarms = 0; seen = 0; lootGot = 0; elapsed = 0; detectMax = 0; escapeT = -1;
    MoonpawAudio.stopTheftAlarm();
    eclipseOn = false; eclipseT = Math.min(24, level.eclipseEvery);
    $("levelSub").innerHTML = "Heist " + (idx + 1) + " · " + level.name + " · <b>GHOST</b>";
    setObjective("Steal the <b>Star Sapphire</b>, then slip out the <b>teal arch</b>.");
    mode = "play"; showScreen(null);
  }
  function setObjective(html) { $("objective").innerHTML = html; }
  function showScreen(id) {
    ["titleScreen", "mapScreen", "winScreen", "pauseScreen", "overScreen"].forEach(s =>
      $(s).classList.toggle("on", s === id));
  }
  function textSprite(lines, colors, w) {
    const c = document.createElement("canvas"); c.width = 512; c.height = 160;
    const g = c.getContext("2d");
    g.textAlign = "center";
    lines.forEach((line, i) => {
      g.font = (i === 0 ? "900 44px" : "700 34px") + " Nunito, sans-serif";
      g.lineWidth = 9; g.strokeStyle = "#101736";
      const y = 52 + i * 52;
      g.strokeText(line, 256, y); g.fillStyle = colors[i]; g.fillText(line, 256, y);
    });
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    sp.scale.set(w, w * 0.3125, 1);
    return sp;
  }
  // Immersive stage map: the museum wings as glowing 3D doors you click.
  function buildMap() {
    clearLevel();
    mode = "map"; showScreen(null);
    $("mapTitle").style.display = "block";
    $("mapBack2Btn").style.display = "block";
    $("mapTitle").innerHTML =
      "<div style='font-family:Fredoka;font-weight:700;font-size:30px;color:#fff;letter-spacing:1px'>" +
      "THE <span style='color:#ffb340'>HEIST MAP</span></div>" +
      "<div style='font-size:13px;font-weight:700;color:#bcd2ff'>Walk the museum wings — click a glowing door to start that heist</div>";
    setObjective("Eight wings, twenty-four doors. <b>Click a door</b> to begin that heist.");
    mapGroup = new THREE.Group();
    const wingColors = [0x93355a, 0x14666b, 0x3a4a8f, 0xa97e2f, 0x7c4a9e, 0x2e7d6b, 0xb3542a, 0xc9a24d];
    const wingNames = ["VELVET WING", "PORTRAIT WING", "ARMOR WING", "CROWN WING"];
    const rankColors = { S: 0x2ee6c8, A: 0x7fd8ff, B: 0xffb340, C: 0xff6b57 };
    const M = MoonpawActors.material, mesh = MoonpawActors.mesh;
    // Cat statue watching over the map.
    const catStatue = MoonpawActors.buildCat();
    catStatue.scale.setScalar(1.25); catStatue.position.set(-10.1, 0, 6.2);
    catStatue.rotation.y = Math.PI;
    mapGroup.add(catStatue);
    const plinth = mesh(new THREE.CylinderGeometry(0.9, 1.12, 0.5, 8), M(0x39468c), -10.1, 0.25, 6.2);
    mapGroup.add(plinth);
    catStatue.position.y = 0.5;
    MoonpawLevels.levels.forEach((lv, i) => {
      const row = Math.floor(i / 6), col = i % 6;
      const x = -8.75 + col * 3.5, z = -5.3 + row * 3.55;
      const locked = i > save.unlocked;
      const wing = Math.floor(i / 3);
      const door = new THREE.Group(); door.position.set(x, 0, z);
      const frameMat = M(locked ? 0x2b3050 : wingColors[wing],
        locked ? {} : { emissive: wingColors[wing], emissiveIntensity: 0.34 });
      [-0.72, 0.72].forEach(dx =>
        door.add(mesh(new THREE.BoxGeometry(0.3, 2.7, 0.36), frameMat, dx, 1.35, 0)));
      const arch = mesh(new THREE.TorusGeometry(0.72, 0.17, 8, 20, Math.PI), frameMat, 0, 2.7, 0);
      door.add(arch);
      const portal = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.85),
        new THREE.MeshBasicMaterial({ color: locked ? 0x1a2040 : wingColors[wing],
          transparent: true, opacity: locked ? 0.55 : 0.4, side: THREE.DoubleSide,
          depthWrite: false, blending: THREE.AdditiveBlending }));
      portal.position.y = 1.42; portal.renderOrder = 3;
      portal.userData.levelIdx = i;
      door.add(portal);
      door.add(mesh(new THREE.BoxGeometry(1.9, 0.24, 0.9), M(0xc9a24d, { metalness: 0.5 }), 0, 0.12, 0.1));
      const rank = save.ranks[i];
      const gem = mesh(new THREE.OctahedronGeometry(0.3),
        M(rank ? rankColors[rank] : 0x5766b8,
          { emissive: rank ? rankColors[rank] : 0x2b3568, emissiveIntensity: rank ? 1.0 : 0.35 }),
        0, 3.55, 0);
      gem.scale.y = 1.45; gem.castShadow = false; gem.name = "spin";
      door.add(gem);
      if (locked) {
        const lock = mesh(new THREE.BoxGeometry(0.52, 0.62, 0.18), M(0x8b93b8, { metalness: 0.6 }), 0, 1.5, 0.24);
        door.add(lock);
        const shackle = mesh(new THREE.TorusGeometry(0.2, 0.055, 6, 14, Math.PI), M(0x8b93b8, { metalness: 0.6 }), 0, 1.82, 0.24);
        door.add(shackle);
      }
      const label = textSprite(
        ["HEIST " + (i + 1) + (rank ? " · " + rank : locked ? " · LOCKED" : ""), lv.name],
        ["#9fd8e8", locked ? "#8b93b8" : "#ffffff"], 2.9);
      label.position.y = 4.35;
      door.add(label);
      // Paw-print path stones linking the doors in order.
      const stone = mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.12, 8),
        M(locked ? 0x2b3050 : 0x2ee6c8, locked ? {} : { emissive: 0x2ee6c8, emissiveIntensity: 0.4 }),
        0, 0.06, 1.35);
      door.add(stone);
      door.scale.setScalar(0.8);
      door.userData = { idx: i, portal, locked };
      mapGroup.add(door); mapDoors.push(door);
    });
    scene.add(mapGroup);
  }

  // ---------- geometry helpers ----------
  function losBlocked(ax, az, bx, bz) {
    for (const c of level.cover) {
      const hw = c.w / 2 + 0.08, hd = c.d / 2 + 0.08;
      // Segment vs AABB (slab test).
      const dx = bx - ax, dz = bz - az;
      let t0 = 0, t1 = 1, ok = true;
      [[ax, dx, c.x - hw, c.x + hw], [az, dz, c.z - hd, c.z + hd]].forEach(([p, d, lo, hi]) => {
        if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) ok = false; }
        else {
          let ta = (lo - p) / d, tb = (hi - p) / d;
          if (ta > tb) [ta, tb] = [tb, ta];
          t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
          if (t0 > t1) ok = false;
        }
      });
      if (ok && t1 > 0.04 && t0 < 0.96) return true;
    }
    return false;
  }
  function collide(x, z, r) {
    x = clamp(x, -10.35, 10.35); z = clamp(z, -6.85, 6.85);
    for (const c of level.cover) {
      const hw = c.w / 2 + r, hd = c.d / 2 + r;
      if (Math.abs(x - c.x) < hw && Math.abs(z - c.z) < hd) {
        const px = hw - Math.abs(x - c.x), pz = hd - Math.abs(z - c.z);
        if (px < pz) x = c.x + (x > c.x ? hw : -hw); else z = c.z + (z > c.z ? hd : -hd);
      }
    }
    return [x, z];
  }
  function segDist(px, pz, x1, z1, x2, z2) {
    const dx = x2 - x1, dz = z2 - z1, L2 = dx * dx + dz * dz;
    const t = L2 ? clamp(((px - x1) * dx + (pz - z1) * dz) / L2, 0, 1) : 0;
    return dist2(px, pz, x1 + dx * t, z1 + dz * t);
  }


  // ---------- gallery: your stolen sapphires on museum pedestals ----------
  function buildGallery() {
    clearLevel();
    mode = "gallery"; showScreen(null);
    $("mapTitle").style.display = "block";
    $("mapBack2Btn").style.display = "block";
    const done = Object.keys(save.ranks).length;
    const ghosts = Object.values(save.ranks).filter(r => r === "S").length;
    const relics = Object.values(save.loot || {}).reduce((a, b) => a + b, 0);
    $("mapTitle").innerHTML =
      "<div style='font-family:Fredoka;font-weight:700;font-size:30px;color:#fff;letter-spacing:1px'>" +
      "THE <span style='color:#2ee6c8'>GALLERY</span></div>" +
      "<div style='font-size:13px;font-weight:700;color:#bcd2ff'>" + done + "/24 sapphires stolen · " +
      ghosts + " ghost S-ranks · " + relics + "/64 relics pocketed</div>";
    setObjective("Every pedestal is a heist. <b>Empty ones are still waiting</b>, little thief.");
    mapGroup = new THREE.Group();
    const rankColors = { S: 0x2ee6c8, A: 0x7fd8ff, B: 0xffb340, C: 0xff6b57 };
    const M = MoonpawActors.material, mesh = MoonpawActors.mesh;
    const catStatue = MoonpawActors.buildCat();
    catStatue.scale.setScalar(1.25); catStatue.position.set(-10.1, 0.5, 6.2);
    catStatue.rotation.y = Math.PI;
    mapGroup.add(catStatue);
    mapGroup.add(mesh(new THREE.CylinderGeometry(0.9, 1.12, 0.5, 8), M(0x39468c), -10.1, 0.25, 6.2));
    MoonpawLevels.levels.forEach((lv, i) => {
      const row = Math.floor(i / 6), col = i % 6;
      const x = -8.75 + col * 3.5, z = -5.3 + row * 3.55;
      const rank = save.ranks[i];
      const item = new THREE.Group(); item.position.set(x, 0, z);
      item.add(mesh(new THREE.CylinderGeometry(0.62, 0.82, 1.15, 8), M(rank ? 0x2c2560 : 0x1e2247), 0, 0.58, 0));
      item.add(mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.13, 8),
        M(rank ? 0xc9a24d : 0x39468c, { metalness: 0.55 }), 0, 1.2, 0));
      const gem = mesh(new THREE.OctahedronGeometry(rank ? 0.46 : 0.34),
        rank ? M(rankColors[rank], { emissive: rankColors[rank], emissiveIntensity: 0.95, roughness: 0.15 })
             : M(0x2b3568, { transparent: true, opacity: 0.45, roughness: 0.9 }),
        0, 1.95, 0);
      gem.scale.y = 1.5; gem.castShadow = false; gem.name = "spin";
      gem.userData.levelIdx = i;
      item.add(gem);
      if (rank) {
        const glow = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.92, 28),
          new THREE.MeshBasicMaterial({ color: rankColors[rank], transparent: true, opacity: 0.55,
            side: THREE.DoubleSide, depthWrite: false }));
        glow.rotation.x = -Math.PI / 2; glow.position.y = 0.06; glow.renderOrder = 2;
        item.add(glow);
      }
      const label = textSprite(
        ["HEIST " + (i + 1) + (rank ? " · " + rank : " · —"), lv.name],
        ["#9fd8e8", rank ? "#ffffff" : "#8b93b8"], 2.9);
      label.position.y = 3.1;
      item.add(label);
      item.scale.setScalar(0.85);
      item.userData = { idx: i, portal: gem, locked: !rank };
      mapGroup.add(item); mapDoors.push(item);
    });
    scene.add(mapGroup);
  }

  // ---------- input ----------
  addEventListener("keydown", e => {
    keys[e.code] = true;
    if (["Space", "ArrowUp", "ArrowDown"].includes(e.code)) e.preventDefault();
    MoonpawAudio.ensure();
    if (mode === "play") {
      if (e.code === "Space") tossPebble();
      if (e.code === "KeyE") interact();
      if (e.code === "KeyR") startLevel(levelIdx);
      if (e.code === "KeyP" || e.code === "Escape") { mode = "pause"; showScreen("pauseScreen"); MoonpawAudio.stopTheftAlarm(); }
    } else if (mode === "tutorial" && e.code === "Escape") endTutorial(true);
    else if (mode === "pause" && (e.code === "KeyP" || e.code === "Escape")) {
      mode = "play"; showScreen(null);
      if (P.hasGem) MoonpawAudio.startTheftAlarm();
    } else if (mode === "title" && (e.code === "Enter" || e.code === "Space")) startLevel(Math.min(save.unlocked, 23));
  });
  addEventListener("keyup", e => keys[e.code] = false);
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  addEventListener("pointermove", e => {
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = new THREE.Vector3();
    if (ray.ray.intersectPlane(floorPlane, hit)) aim = { x: clamp(hit.x, -10.4, 10.4), z: clamp(hit.z, -6.9, 6.9) };
  });
  renderer.domElement.addEventListener("pointerdown", () => {
    MoonpawAudio.ensure();
    if (mode === "play") tossPebble();
    if (mode === "map" && mapHover >= 0 && mapHover <= save.unlocked) startLevel(mapHover);
  });
  addEventListener("pointermove", e => {
    if ((mode !== "map" && mode !== "gallery") || !mapDoors.length) return;
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(mapDoors.map(d => d.userData.portal));
    mapHover = hits.length ? hits[0].object.userData.levelIdx : -1;
    mapDoors.forEach(d => {
      const on = d.userData.idx === mapHover;
      d.scale.setScalar(on ? (mode === "gallery" ? 0.93 : 0.87) : (mode === "gallery" ? 0.85 : 0.8));
      d.userData.portal.material.opacity = d.userData.locked ? 0.55 : on ? 0.75 : 0.4;
    });
    const tip = $("mapTip");
    if (mapHover >= 0) {
      const lv = MoonpawLevels.levels[mapHover];
      const locked = mapHover > save.unlocked;
      const gal = mode === "gallery";
      tip.innerHTML = "<b style='font-family:Fredoka;font-size:17px;color:#fff'>Heist " + (mapHover + 1) +
        " · " + lv.name + "</b><br><span style='font-size:13px;font-weight:700;color:#bcd2ff'>" + lv.desc +
        "</span><br><b style='color:#ffb340;font-size:13px'>" +
        (gal ? (save.ranks[mapHover] ? "Sapphire stolen · Rank " + save.ranks[mapHover] +
            " · relics " + ((save.loot || {})[mapHover] || 0) + "/" + lv.loot.length
          : "Pedestal empty — not yet stolen")
        : locked ? "Locked — finish the wing before" : save.ranks[mapHover] ? "Rank " + save.ranks[mapHover] + " · click to replay" : "Click to start") + "</b>";
      tip.style.display = "block";
      tip.style.left = Math.min(e.clientX + 18, innerWidth - 300) + "px";
      tip.style.top = (e.clientY + 16) + "px";
      renderer.domElement.style.cursor = (mode === "gallery" || locked) ? "default" : "pointer";
    } else { tip.style.display = "none"; renderer.domElement.style.cursor = "default"; }
  });
  $("playBtn").onclick = () => { MoonpawAudio.ensure(); startLevel(Math.min(save.unlocked, 23)); };
  $("trainBtn").onclick = () => { MoonpawAudio.ensure(); startTutorial(); };
  $("skipBtn").onclick = () => endTutorial(true);
  $("mapBtn").onclick = () => { MoonpawAudio.ensure(); buildMap(); };
  $("galleryBtn").onclick = () => { MoonpawAudio.ensure(); buildGallery(); };
  $("winGalleryBtn").onclick = () => buildGallery();
  $("mapBackBtn").onclick = () => { mode = "title"; showScreen("titleScreen"); };
  $("mapBack2Btn").onclick = () => { clearLevel(); startLevel(0); mode = "title"; showScreen("titleScreen"); };
  $("winMapBtn").onclick = () => buildMap();
  $("pauseMapBtn").onclick = () => buildMap();
  $("overRetryBtn").onclick = () => startLevel(levelIdx);
  $("overMapBtn").onclick = () => buildMap();
  $("resumeBtn").onclick = () => { mode = "play"; showScreen(null); if (P.hasGem) MoonpawAudio.startTheftAlarm(); };
  $("nextBtn").onclick = () => startLevel(Math.min(levelIdx + 1, 23));

  function tossPebble() {
    if (pebble || (mode !== "play" && mode !== "tutorial")) return;
    const d = dist2(P.x, P.z, aim.x, aim.z), max = 7.5;
    const tx = P.x + (aim.x - P.x) * Math.min(1, max / Math.max(d, 0.01));
    const tz = P.z + (aim.z - P.z) * Math.min(1, max / Math.max(d, 0.01));
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 7),
      new THREE.MeshStandardMaterial({ color: 0xcfd6e8, roughness: 0.5 }));
    m.castShadow = true; scene.add(m);
    pebble = { mesh: m, x0: P.x, z0: P.z, x1: tx, z1: tz, t: 0 };
    MoonpawAudio.pebble();
  }
  function noiseRing(x, z, color) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 36),
      new THREE.MeshBasicMaterial({ color: color || 0x2ee6c8, transparent: true, opacity: 0.85,
        side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.08, z); m.renderOrder = 4;
    scene.add(m); rings.push({ mesh: m, t: 0 });
  }
  function interact() {
    if (!P.hasGem && dist2(P.x, P.z, level.gem.x, level.gem.z) < 1.9) {
      P.hasGem = true; world.gem.visible = false; cat.userData.sack.visible = true;
      MoonpawAudio.gem();
      escapeT = Math.max(28, 46 - levelIdx); tickT = 0;
      setTimeout(() => { if (mode === "play" && P.hasGem) MoonpawAudio.startTheftAlarm(); }, 350);
      toast("THEFT ALARM! The museum wakes — lockdown in " + Math.round(escapeT) + "s!");
      setObjective("Alarm bells ringing! Reach the <b>teal arch</b> before <span class='warn'>lockdown</span>.");
      noiseRing(level.gem.x, level.gem.z, 0xff6b57);
      guards.concat(dogs).forEach(g => investigate(g, level.gem.x, level.gem.z));
      dogs.forEach(d => MoonpawAudio.bark(dist2(d.x, d.z, P.x, P.z)));
    }
  }
  function investigate(a, x, z) {
    if (a.state === "chase") return;
    a.state = "investigate"; a.tx = x; a.tz = z; a.wait = 0;
  }
  function raiseAlarm(why) {
    alarms++; seen++;
    MoonpawAudio.alarm();
    if (alarms >= 3) {
      toast("Three alarms — the wing is sealed. Try again, ghost.");
      setTimeout(() => { if (mode === "play") startLevel(levelIdx); }, 900);
      alarms = 0;
    } else toast(why + " Alarm " + alarms + " of 3.");
  }
  function caught(by) {
    MoonpawAudio.spotted();
    raiseAlarm(by === "dog" ? "The hound has your scent!" : "Caught by the scruff!");
    P.x = level.start.x; P.z = level.start.z;
    guards.concat(dogs).forEach(a => { a.state = "patrol"; a.detect = 0; });
    cams.forEach(c => c.detect = 0);
    noiseRing(P.x, P.z, 0xff6b57);
  }
  function gameOver() {
    mode = "over";
    MoonpawAudio.stopTheftAlarm();
    MoonpawAudio.alarm();
    $("timerPlaque").style.display = "none";
    showScreen("overScreen");
  }
  function win() {
    mode = "win"; MoonpawAudio.stopTheftAlarm(); MoonpawAudio.win();
    // Rank canon: ghost + par time. S = unseen inside par, A = unseen or
    // nearly, inside 1.5x par; slow ghosts drop to A, loud runs to B/C.
    const par = 80 + levelIdx * 4;
    const ghost = seen === 0 && alarms === 0;
    const rank = ghost && elapsed <= par ? "S"
      : alarms === 0 && elapsed <= par * 1.5 ? "A"
      : alarms <= 1 ? "B" : "C";
    const score = Math.max(400, 10000 - Math.round(elapsed) * 22 - seen * 900 - alarms * 1400 + lootGot * 650);
    $("rankBig").textContent = rank;
    $("rankBig").style.color = rank === "S" ? "#2ee6c8" : rank === "A" ? "#7fd8ff" : "#ffb340";
    $("winTitle").innerHTML = rank === "S" ? "GHOST <span>GETAWAY</span>" : "CLEAN <span>GETAWAY</span>";
    $("winLine").textContent = rank === "S" ? "Ghost, inside par. Not a whisker was seen."
      : ghost ? "A ghost, but slower than par (" + Math.floor(par / 60) + ":" + String(par % 60).padStart(2, "0") + ")."
      : rank === "A" ? "Nearly a ghost — one shadow too many."
      : "Out with the sapphire, if not with your dignity.";
    $("stTime").textContent = Math.floor(elapsed / 60) + ":" + String(Math.floor(elapsed % 60)).padStart(2, "0") +
      " / par " + Math.floor(par / 60) + ":" + String(par % 60).padStart(2, "0");
    $("stSeen").textContent = seen;
    $("stLoot").textContent = lootGot + "/" + level.loot.length;
    $("stScore").textContent = score.toLocaleString("en-US");
    $("nextBtn").textContent = levelIdx >= 23 ? "Replay the throne" : "Next heist";
    const order = { S: 4, A: 3, B: 2, C: 1 };
    if (!save.ranks[levelIdx] || order[rank] > order[save.ranks[levelIdx]]) save.ranks[levelIdx] = rank;
    save.unlocked = Math.max(save.unlocked, Math.min(levelIdx + 1, 23));
    save.loot = save.loot || {};
    save.loot[levelIdx] = Math.max(save.loot[levelIdx] || 0, lootGot);
    localStorage.setItem("moonpaw", JSON.stringify(save));
    showScreen("winScreen");
  }

  // ---------- simulation ----------
  function moveActor(a, tx, tz, speed, dt) {
    const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz);
    if (d < 0.18) return true;
    const want = Math.atan2(dx, dz);
    a.angle += clamp(angDiff(want, a.angle), -3.4 * dt, 3.4 * dt);
    const step = Math.min(d, speed * dt);
    [a.x, a.z] = collide(a.x + Math.sin(a.angle) * step, a.z + Math.cos(a.angle) * step, 0.42);
    a.moving = true;
    return d < 0.42;
  }
  function updatePatrol(a, dt, chaseSpeed) {
    a.moving = false;
    const st = a.model.userData.style;
    if (a.state === "chase") {
      moveActor(a, P.x, P.z, chaseSpeed, dt);
      if (dist2(a.x, a.z, P.x, P.z) < 0.78) caught(a.kind);
      if (a.detect <= 0) a.state = "patrol";
    } else if (a.state === "investigate") {
      if (moveActor(a, a.tx, a.tz, st.pace * 1.25 * a.speedMul, dt)) {
        a.wait += dt; a.angle += Math.sin(elapsed * 1.7 + a.phase) * 1.5 * dt;
        if (a.wait > 2.6) a.state = "patrol";
      }
    } else if (a.state === "suspicious") {
      const want = Math.atan2(P.x - a.x, P.z - a.z);
      a.angle += clamp(angDiff(want, a.angle), -2.6 * dt, 2.6 * dt);
      if (a.detect < 0.12) a.state = "patrol";
    } else if (a.path.length > 1) {
      const [tx, tz] = a.path[a.wp];
      if (moveActor(a, tx, tz, st.pace * a.speedMul, dt)) {
        a.wait += dt;
        if (a.wait > 0.7) { a.wait = 0; a.wp = (a.wp + 1) % a.path.length; }
      }
    } else { // watcher: slow sweeping gaze
      a.angle = Math.sin(elapsed * 0.42 + a.phase) * 1.15 + 2.6;
    }
  }
  function sense(a, range, half, rateMul, dt) {
    const d = dist2(a.x, a.z, P.x, P.z);
    let visible = false;
    if (d < range) {
      const toP = Math.atan2(P.x - a.x, P.z - a.z);
      if (Math.abs(angDiff(toP, a.angle)) < half && !losBlocked(a.x, a.z, P.x, P.z)) visible = true;
    }
    if (visible) {
      let rate = rateMul * (1.55 - d / range);
      if (P.sneak) rate *= 0.52;
      if (!P.moving) rate *= 0.62;
      if (inBeam && !eclipseOn) rate *= 1.65;
      if (eclipseOn) rate *= 0.34;
      a.detect = clamp(a.detect + rate * dt, 0, 1);
    } else a.detect = clamp(a.detect - dt * (a.state === "chase" ? 0.1 : 0.34), 0, 1);
    return visible;
  }
  // Loot pickup burst: gold sparks fountain where the relic was taken.
  const sparks = [];
  function burst(x, z, color) {
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.09),
        new THREE.MeshBasicMaterial({ color, transparent: true }));
      m.position.set(x, 0.8, z);
      const a = Math.random() * Math.PI * 2, v = 1.2 + Math.random() * 1.6;
      sparks.push({ m, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 2.4 + Math.random() * 1.8, t: 0 });
      scene.add(m);
    }
  }
  function updateSparks(dt) {
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]; s.t += dt;
      s.vy -= 6.5 * dt;
      s.m.position.x += s.vx * dt; s.m.position.z += s.vz * dt;
      s.m.position.y = Math.max(0.12, s.m.position.y + s.vy * dt);
      s.m.rotation.y += dt * 9;
      s.m.material.opacity = Math.max(0, 1 - s.t / 0.9);
      if (s.t > 0.9) { scene.remove(s.m); sparks.splice(i, 1); }
    }
  }
  function paintCone(a) {
    const u = a.model.userData.cone.userData;
    const hot = a.detect;
    u.flat.color.setHSL(0.11 - hot * 0.11, 0.95, 0.6);
    u.flat.opacity = 0.42 + hot * 0.32;
    u.shaft.opacity = 0.05 + hot * 0.08;
    a.model.userData.q.visible = hot > 0.3 && hot < 1;
    a.model.userData.bang.visible = hot >= 1 || a.state === "chase";
    const ring = a.model.userData.ring;
    if (ring) {
      ring.material.opacity = hot > 0.05 ? 0.35 + hot * 0.6 : 0;
      ring.material.color.setHSL(0.11 - hot * 0.11, 0.95, 0.55);
      const pulse = a.state === "chase" ? 1.25 + Math.sin(clock * 10) * 0.12 : 0.7 + hot * 0.6;
      ring.scale.set(pulse, pulse, 1);
    }
    // Chase lunge: the whole guard leans into the pursuit.
    a.model.rotation.x = a.state === "chase" ? 0.22 : hot > 0.3 ? 0.08 : 0;
  }
  function update(dt) {
    elapsed += dt;
    // Lockdown countdown once the sapphire is in the sack.
    if (escapeT > 0 && mode === "play" && !tut) {
      escapeT -= dt;
      if (escapeT <= 10 && escapeT > 0) {
        tickT -= dt;
        if (tickT <= 0) { tickT = 1; MoonpawAudio.tick(); }
      }
      if (escapeT <= 0) gameOver();
    }
    // Eclipse cycle + sweeping moonbeam.
    eclipseT -= dt;
    if (eclipseT <= 0) {
      eclipseOn = !eclipseOn;
      eclipseT = eclipseOn ? 8 : level.eclipseEvery;
      if (eclipseOn) { MoonpawAudio.eclipse(); toast("Eclipse — the hall goes dark. Move!"); }
    }
    beamX = Math.sin(elapsed * level.beamSpeed * Math.PI * 2 * 0.28) * 7.6;
    world.beamGroup.position.x = beamX * Math.cos(0.42);
    world.beamGroup.position.z = -beamX * Math.sin(0.42);
    const u = P.x * Math.cos(0.42) - P.z * Math.sin(0.42);
    inBeam = Math.abs(u - beamX) < 2.3;
    const dim = eclipseOn ? 0.32 : 1;
    hemi.intensity += (1.3 * dim - hemi.intensity) * dt * 2.2;
    moonLight.intensity += (1.6 * (eclipseOn ? 0.22 : 1) - moonLight.intensity) * dt * 2.2;
    world.bandMat.opacity += ((eclipseOn ? 0.015 : 0.13) - world.bandMat.opacity) * dt * 2.2;
    world.shaftMat.opacity = world.bandMat.opacity * 0.27;

    // Player movement.
    let mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    let mz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
    P.sneak = !!(keys.ShiftLeft || keys.ShiftRight);
    P.moving = !!(mx || mz);
    if (P.moving) {
      const L = Math.hypot(mx, mz); mx /= L; mz /= L;
      const speed = P.sneak ? 2.15 : 4.35;
      [P.x, P.z] = collide(P.x + mx * speed * dt, P.z + mz * speed * dt, 0.4);
      const want = Math.atan2(mx, mz);
      P.angle += clamp(angDiff(want, P.angle), -11 * dt, 11 * dt);
      stepT -= dt;
      if (stepT <= 0) { MoonpawAudio.paw(P.sneak); stepT = P.sneak ? 0.42 : 0.27; }
      if (!P.sneak) dogs.forEach(dg => {
        if (dist2(dg.x, dg.z, P.x, P.z) < 4.6 && dg.state === "patrol") investigate(dg, P.x, P.z);
      });
    }
    // Pebble flight + noise.
    if (pebble) {
      pebble.t += dt * 1.9;
      const t = Math.min(pebble.t, 1);
      pebble.mesh.position.set(
        pebble.x0 + (pebble.x1 - pebble.x0) * t,
        0.8 + Math.sin(t * Math.PI) * 1.5,
        pebble.z0 + (pebble.z1 - pebble.z0) * t);
      if (t >= 1) {
        noiseRing(pebble.x1, pebble.z1);
        guards.concat(dogs).forEach(a => {
          if (dist2(a.x, a.z, pebble.x1, pebble.z1) < 6.4) investigate(a, pebble.x1, pebble.z1);
        });
        scene.remove(pebble.mesh); pebble = null;
      }
    }
    rings = rings.filter(r => {
      r.t += dt; const s = 1 + r.t * 7;
      r.mesh.scale.set(s, s, 1); r.mesh.material.opacity = Math.max(0, 0.85 - r.t * 1.15);
      if (r.t > 0.78) { scene.remove(r.mesh); return false; } return true;
    });
    // Guards, cameras, dogs.
    detectMax = 0;
    guards.forEach(g => {
      const st = g.model.userData.style;
      const was = g.detect;
      sense(g, st.range, st.half, 0.62 * st.detect, dt);
      if (g.detect > 0.3 && was <= 0.3 && g.state === "patrol") {
        g.state = "suspicious";
        if (!g.saidQ) { MoonpawAudio.suspicious(); g.saidQ = true; setTimeout(() => g.saidQ = false, 4000); }
      }
      if (g.detect >= 1 && g.state !== "chase") {
        g.state = "chase"; seen++; MoonpawAudio.spotted();
        toast("Spotted! Break the line of sight!");
      }
      updatePatrol(g, dt, 3.55 * g.speedMul * (P.hasGem ? 1.22 : 1));
      detectMax = Math.max(detectMax, g.detect);
      paintCone(g);
    });
    cams.forEach(c => {
      c.angle = c.base + Math.sin(elapsed * 0.55 + c.phase) * c.sweep;
      c.model.rotation.y = c.angle;
      const was = c.detect;
      sense(c, 6.4, 0.44, 0.5, dt);
      if (c.detect > 0.3 && was <= 0.3 && !c.saidQ) {
        MoonpawAudio.suspicious(); c.saidQ = true; setTimeout(() => c.saidQ = false, 4000);
      }
      if (c.detect >= 1) {
        c.detect = 0.45; raiseAlarm("The owl cam screeches!");
        guards.forEach(g => investigate(g, P.x, P.z));
      }
      detectMax = Math.max(detectMax, c.detect);
      paintCone(c);
    });
    dogs.forEach(dg => {
      const d = dist2(dg.x, dg.z, P.x, P.z);
      const scentR = P.sneak ? 1.5 : 2.45;
      if (d < scentR && !losBlocked(dg.x, dg.z, P.x, P.z)) {
        dg.detect = clamp(dg.detect + dt * (eclipseOn ? 0.55 : 1.15), 0, 1);
        if (!dg.barked) { MoonpawAudio.bark(d); dg.barked = true; setTimeout(() => dg.barked = false, 3500); }
      } else dg.detect = clamp(dg.detect - dt * 0.3, 0, 1);
      if (dg.detect >= 1 && dg.state !== "chase") { dg.state = "chase"; seen++; toast("The hound has your scent — run!"); }
      updatePatrol(dg, dt, 3.8);
      dg.model.userData.bang.visible = dg.state === "chase";
      dg.model.userData.scent.material.opacity = 0.18 + dg.detect * 0.45;
      detectMax = Math.max(detectMax, dg.detect);
    });
    // Guard footsteps tell you where they are.
    guardStepT -= dt;
    if (guardStepT <= 0) {
      guardStepT = 0.46;
      let nearest = 99;
      guards.forEach(g => { if (g.moving) nearest = Math.min(nearest, dist2(g.x, g.z, P.x, P.z)); });
      if (nearest < 11) MoonpawAudio.guardStep(nearest);
    }
    // Lasers.
    laserCooldown = Math.max(0, laserCooldown - dt);
    level.lasers.forEach((l, i) => {
      const on = ((elapsed + l.phase) % 4) < 3.1;
      world.laserMeshes[i].userData.beam.visible = on;
      if (on && !P.sneak && laserCooldown <= 0 &&
          segDist(P.x, P.z, l.x1, l.z1, l.x2, l.z2) < 0.34) {
        laserCooldown = 2.2; MoonpawAudio.laser();
        raiseAlarm("Laser tripped!");
        guards.forEach(g => investigate(g, P.x, P.z));
      }
    });
    // Loot + exit.
    world.lootMeshes.forEach(lg => {
      if (!lg.userData.taken && dist2(P.x, P.z, lg.userData.x, lg.userData.z) < 0.95) {
        lg.userData.taken = true; lg.visible = false; lootGot++;
        burst(lg.userData.x, lg.userData.z, 0xffd97a);
        MoonpawAudio.loot(); toast("Relic pocketed (" + lootGot + "/" + level.loot.length + ")");
      }
    });
    if (P.hasGem && dist2(P.x, P.z, level.exit.x, level.exit.z) < 1.35) win();
    updateSparks(dt);
    // Near miss: suspicion peaked above 55% then broke off without a chase.
    nearMissT = Math.max(0, nearMissT - dt);
    if (prevDetect > 0.55 && detectMax < 0.3 && nearMissT <= 0) {
      nearMissPct = Math.round(prevDetect * 100); nearMissT = 2.2;
    }
    if (detectMax > prevDetect || detectMax < 0.3) prevDetect = detectMax;
    else prevDetect = Math.max(prevDetect, detectMax);
    // HUD.
    $("alarmFill").style.width = (detectMax * 100).toFixed(0) + "%";
    const banner = $("stateBanner");
    if (mode === "play" && detectMax > 0.3) {
      banner.style.display = "block";
      const pct = Math.round(detectMax * 100);
      if (detectMax >= 1) { banner.textContent = "SPOTTED !"; banner.style.background = "#ff6b57"; banner.style.color = "#2a0d08"; }
      else { banner.textContent = "SUSPICIOUS ? " + pct + "%"; banner.style.background = "#ffc233"; banner.style.color = "#2a1c05"; }
    } else if (mode === "play" && nearMissT > 0) {
      banner.style.display = "block";
      banner.textContent = "NEAR MISS " + nearMissPct + "%";
      banner.style.background = "#101736"; banner.style.color = "#ffe9a8";
      banner.style.border = "2px solid #ffc233";
    } else banner.style.display = "none";
    $("alarmLab").textContent = detectMax >= 1 ? "SPOTTED" : detectMax > 0.3 ? "SUSPICIOUS ?" :
      P.hasGem ? "THEFT ALARM" :
      alarms ? "ALARMS " + alarms + "/3" : (inBeam && !eclipseOn ? "IN MOONLIGHT" : "UNSEEN");
    const tp = $("timerPlaque");
    if (mode === "play") {
      tp.style.display = "block";
      const fmt = t => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
      if (P.hasGem && escapeT > 0) {
        $("timerLab").textContent = "LOCKDOWN IN";
        $("timerLab").style.color = "#ff8a7a";
        $("timerVal").textContent = fmt(Math.max(0, escapeT));
        $("timerVal").style.color = escapeT <= 10 ? "#ff6b57" : "#ffb340";
      } else {
        const par = 80 + levelIdx * 4;
        $("timerLab").textContent = "HEIST TIME · PAR " + fmt(par);
        $("timerLab").style.color = elapsed > par ? "#ffb340" : "#9fd8e8";
        $("timerVal").textContent = fmt(elapsed);
        $("timerVal").style.color = elapsed > par ? "#ffb340" : "#fff";
      }
    } else tp.style.display = "none";
    $("eclipseLab").textContent = eclipseOn ? "ECLIPSE!" : "ECLIPSE IN";
    $("eclipseTime").textContent = "0:" + String(Math.ceil(eclipseT)).padStart(2, "0");
    $("eclipseFill").style.width = (eclipseOn ? eclipseT / 8 * 100 :
      (1 - eclipseT / level.eclipseEvery) * 100).toFixed(0) + "%";
  }


  // ---------- training simulation: an animated ghost run to learn from ----------
  let tut = null;
  const tutSteps = [
    { dur: 2.6, cap: "Training simulation — watch the ghost cat" },
    { dur: 3.4, cap: "1 · WASD prowls. Yellow cones are guard vision — stay out", to: [0.2, 5.6], speed: 3.4 },
    { dur: 2.8, cap: "2 · Mouse aims, Space tosses a pebble. Guards chase the sound", action: "pebble" },
    { dur: 2.6, cap: "While they look away — run!", to: [8.6, 5.6], speed: 4.35 },
    { dur: 3.2, cap: "3 · Shift sneaks: slow, quiet, under lasers", to: [8.6, 0.6], speed: 2.15, sneak: true },
    { dur: 2.4, cap: "4 · The sweeping moonbeam makes you easier to spot", to: [8.6, -3.6], speed: 3.6 },
    { dur: 2.2, cap: "5 · E steals the Star Sapphire", to: [7.3, -4.5], speed: 3.2, action: "steal" },
    { dur: 3.4, cap: "6 · Escape through the teal arch, unseen = GHOST S-rank", to: [9.4, 4.7], speed: 4.35 },
    { dur: 2.4, cap: "Your turn — same hall, for real. Good hunting!" },
  ];
  function startTutorial() {
    startLevel(0);
    mode = "tutorial";
    tut = { step: -1, t: 0 };
    $("caption").style.display = "block";
    $("skipBtn").style.display = "block";
    setObjective("Training simulation — <b>watch, then play</b>.");
  }
  function endTutorial(skipped) {
    tut = null;
    $("caption").style.display = "none";
    $("skipBtn").style.display = "none";
    startLevel(0);
    if (!skipped) toast("Your turn, little thief!");
  }
  function updateTutorial(dt) {
    elapsed += dt;
    eclipseT = Math.max(1, eclipseT - dt);
    beamX = Math.sin(elapsed * level.beamSpeed * Math.PI * 2 * 0.28) * 7.6;
    world.beamGroup.position.x = beamX * Math.cos(0.42);
    world.beamGroup.position.z = -beamX * Math.sin(0.42);
    guards.concat(dogs).forEach(a => { a.detect = 0; updatePatrol(a, dt, 0); if (a.model.userData.cone) paintCone(a); });
    if (pebble) {
      pebble.t += dt * 1.9;
      const t = Math.min(pebble.t, 1);
      pebble.mesh.position.set(pebble.x0 + (pebble.x1 - pebble.x0) * t,
        0.8 + Math.sin(t * Math.PI) * 1.5, pebble.z0 + (pebble.z1 - pebble.z0) * t);
      if (t >= 1) {
        noiseRing(pebble.x1, pebble.z1);
        guards.forEach(g => { if (dist2(g.x, g.z, pebble.x1, pebble.z1) < 7) investigate(g, pebble.x1, pebble.z1); });
        scene.remove(pebble.mesh); pebble = null;
      }
    }
    rings = rings.filter(r => {
      r.t += dt; const sc = 1 + r.t * 7;
      r.mesh.scale.set(sc, sc, 1); r.mesh.material.opacity = Math.max(0, 0.85 - r.t * 1.15);
      if (r.t > 0.78) { scene.remove(r.mesh); return false; } return true;
    });
    tut.t += dt;
    const step = tutSteps[tut.step];
    if (!step || tut.t >= step.dur) {
      tut.step++; tut.t = 0;
      const next = tutSteps[tut.step];
      if (!next) { endTutorial(false); return; }
      $("caption").textContent = next.cap;
      P.sneak = !!next.sneak;
      if (next.action === "pebble") { aim = { x: -2.2, z: 1.6 }; tossPebble(); }
      if (next.action === "steal") setTimeout(() => { if (mode === "tutorial") interact(); }, 900);
    }
    const cur = tutSteps[tut.step];
    P.moving = false;
    if (cur && cur.to) {
      const dx = cur.to[0] - P.x, dz = cur.to[1] - P.z, d = Math.hypot(dx, dz);
      if (d > 0.15) {
        P.moving = true;
        const want = Math.atan2(dx, dz);
        P.angle += clamp(angDiff(want, P.angle), -8 * dt, 8 * dt);
        [P.x, P.z] = collide(P.x + Math.sin(P.angle) * cur.speed * dt,
                              P.z + Math.cos(P.angle) * cur.speed * dt, 0.4);
      }
    }
  }

  // ---------- animation / render ----------
  function animateActor(model, x, z, angle, moving, t, crouch) {
    model.position.set(x, moving && !reduced ? Math.abs(Math.sin(t * 9)) * 0.07 : 0, z);
    model.rotation.y = angle;
    const bs = model.userData.baseScale || 1; model.scale.set(bs, bs * (crouch ? 0.8 : 1), bs);
    model.traverse(o => {
      if (o.name === "leg1" || o.name === "leg-1") o.rotation.x = moving ? Math.sin(t * 9 + (o.name === "leg1" ? 0 : Math.PI)) * 0.62 : 0;
      if (o.name === "arm1" || o.name === "arm-1") o.rotation.x = moving ? Math.sin(t * 9 + (o.name === "arm1" ? Math.PI : 0)) * 0.5 : 0;
      if (o.name === "tail") o.rotation.y = Math.sin(t * 2.6) * 0.22;
    });
  }
  let last = performance.now(), clock = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05); last = now; clock += dt;
    if (mode === "play" && !shot) update(dt);
    if (mode === "tutorial") updateTutorial(dt);
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) $("toast").classList.remove("show"); }
    if (cat) {
      animateActor(cat, P.x, P.z, P.angle, P.moving && mode !== "title", clock, P.sneak);
      cat.userData.ring.material.opacity = inBeam && !eclipseOn ? 0.25 : 0.75;
      cat.userData.ring.material.color.set(inBeam && !eclipseOn ? 0xffb340 : 0x2ee6c8);
    }
    guards.forEach(g => animateActor(g.model, g.x, g.z, g.angle, g.moving, clock + g.phase, false));
    dogs.forEach(dg => animateActor(dg.model, dg.x, dg.z, dg.angle, dg.moving, clock + dg.phase, false));
    if (world) {
      if (world.gem.visible) {
        world.gem.rotation.y += dt * 1.6;
        world.gem.position.y = 1.72 + Math.sin(clock * 2.2) * 0.09;
      }
      world.lootMeshes.forEach(lg => { lg.userData.relic.rotation.y += dt * 2.2; });
      world.portal.material.opacity = 0.24 + Math.sin(clock * 3) * 0.09;
      world.group.traverse(o => { if (o.name === "spin") o.rotation.y += dt * 0.9; });
    }
    alertLight.intensity = (mode === "play" && P.hasGem)
      ? 26 + Math.sin(clock * 9) * 22 : Math.max(0, alertLight.intensity - dt * 60);
    if (mode === "map" || mode === "gallery") {
      const a = Math.sin(clock * 0.11) * 0.34;
      camera.position.set(Math.sin(a) * 25, 16.5 + Math.sin(clock * 0.07) * 1.2, Math.cos(a) * 25);
      camera.lookAt(0, 1.1, -0.6);
      if (mapGroup) mapGroup.traverse(o => { if (o.name === "spin") o.rotation.y += dt * 1.8; });
    } else {
      const followX = mode === "play" ? P.x * 0.1 : Math.sin(clock * 0.07) * 1.6;
      camera.position.set(camBase.x + followX, camBase.y, camBase.z);
      camera.lookAt(followX * 0.7, 0.6, -1.1);
    }
    renderer.render(scene, camera);
  }

  // ---------- boot + screenshot staging ----------
  startLevel(0); mode = "title"; showScreen("titleScreen");
  if (shot) {
    const n = parseInt(shot, 10);
    if (n === 1) { // cover: vault wing, mid-prowl in the statue's shadow
      startLevel(5);
      P.x = -2.6; P.z = 2.4; P.angle = 2.2; P.sneak = true;
      guards[0].x = 1.8; guards[0].z = -3.4; guards[0].angle = 2.6; guards[0].detect = 0.68;
      guards[1].x = 5.2; guards[1].z = 3.2; guards[1].angle = -1.9;
      if (guards[2]) { guards[2].x = 8.4; guards[2].z = -1.4; guards[2].angle = 3.4; }
      elapsed = 8.4; eclipseT = 12; update(0.016); guards[0].detect = 0.68; detectMax = 0.68; update(0.0001); guards.forEach(paintCone);
      toast("Near miss — break line of sight!"); burst(-2.6, 2.4, 0xffd97a); updateSparks(0.18);
    } else if (n === 2) { // hounds + lasers, alarm rising
      startLevel(9);
      P.x = 2.8; P.z = 4.4; P.angle = -0.7; P.hasGem = true;
      world.gem.visible = false; cat.userData.sack.visible = true;
      guards[0].x = 0.4; guards[0].z = 1.2; guards[0].angle = 0.9; guards[0].detect = 1; guards[0].state = "chase";
      if (dogs[0]) { dogs[0].x = 5.6; dogs[0].z = 5.2; dogs[0].angle = -2.2; dogs[0].detect = 1; dogs[0].state = "chase"; dogs[0].model.userData.bang.visible = true; }
      alarms = 1; elapsed = 47; eclipseT = 5;
      setObjective("Sapphire in the sack. Reach the <b>teal arch</b> — <span class='warn'>the hound is close</span>.");
      update(0.016);
      guards[0].detect = 1; guards[0].state = "chase"; guards.forEach(paintCone);
      const bn = $("stateBanner");
      bn.style.display = "block"; bn.textContent = "SPOTTED !";
      bn.style.background = "#ff6b57"; bn.style.color = "#2a0d08";
      $("alarmLab").textContent = "SPOTTED"; $("alarmFill").style.width = "100%";
    } else if (n === 4) {
      startLevel(2); save.unlocked = Math.max(save.unlocked, 15);
      save.ranks = { 0: "S", 1: "S", 2: "A", 3: "S", 4: "B", 5: "A", 6: "S", 7: "A", 8: "S", 9: "B", 10: "A", 11: "S", 12: "A", 13: "S" };
      buildMap();
    } else if (n === 6) { // theft alarm + lockdown countdown
      startLevel(4); mode = "play"; showScreen(null);
      P.x = 3.4; P.z = -2.2; P.angle = 2.6; P.hasGem = true;
      world.gem.visible = false; cat.userData.sack.visible = true;
      escapeT = 31; elapsed = 58; alarms = 0;
      guards.forEach(g => investigate(g, level.gem.x, level.gem.z));
      $("timerPlaque").style.display = "block";
      $("timerLab").textContent = "LOCKDOWN IN"; $("timerLab").style.color = "#ff8a7a";
      $("timerVal").textContent = "0:31"; $("timerVal").style.color = "#ffb340";
      $("alarmLab").textContent = "THEFT ALARM";
      setObjective("Alarm bells ringing! Reach the <b>teal arch</b> before <span class='warn'>lockdown</span>.");
    } else if (n === 3) {
      startLevel(2); save.unlocked = 15;
      save.ranks = { 0: "S", 1: "S", 2: "A", 3: "S", 4: "B", 5: "A", 6: "S", 7: "A", 8: "S", 9: "B", 10: "A", 11: "S", 12: "A", 13: "S" };
      save.loot = { 0: 2, 1: 2, 2: 1, 3: 3, 4: 2, 5: 3, 6: 2, 7: 3, 8: 2, 9: 3, 10: 2, 11: 3, 12: 2, 13: 3 };
      buildGallery();
    } else if (n === 5) {
      startLevel(5); elapsed = 42; seen = 0; alarms = 0; lootGot = level.loot.length;
      P.hasGem = true; win();
    }
  }
  requestAnimationFrame(frame);
})();
