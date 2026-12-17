// world.js — the 3D museum diorama: hall, cover props, vault, exit, moonbeam.
"use strict";
const MoonpawWorld = (() => {
  const M = MoonpawActors.material, mesh = MoonpawActors.mesh;
  function canvasTexture(w, h, draw) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 4; t.encoding = THREE.sRGBEncoding;
    return t;
  }
  function floorTexture() {
    return canvasTexture(512, 320, (g, w, h) => {
      const cell = 64;
      for (let y = 0; y < h / cell; y++) for (let x = 0; x < w / cell; x++) {
        g.fillStyle = (x + y) % 2 ? "#33418c" : "#5766b8";
        g.fillRect(x * cell, y * cell, cell, cell);
        g.strokeStyle = "rgba(160,180,255,.16)"; g.lineWidth = 2;
        g.strokeRect(x * cell + 1, y * cell + 1, cell - 2, cell - 2);
        g.strokeStyle = "rgba(255,255,255,.07)";
        g.beginPath(); g.moveTo(x * cell + 8, y * cell + cell - 10);
        g.quadraticCurveTo(x * cell + 30, y * cell + 22, x * cell + cell - 8, y * cell + 12); g.stroke();
      }
      g.fillStyle = "#7c2749"; g.fillRect(w / 2 - 52, 0, 104, h);
      g.fillStyle = "#9c3862"; g.fillRect(w / 2 - 40, 0, 80, h);
      g.strokeStyle = "#e8c877"; g.lineWidth = 4;
      g.strokeRect(w / 2 - 52, 4, 104, h - 8);
      g.fillStyle = "rgba(232,200,119,.5)";
      for (let y = 26; y < h; y += 52) { g.beginPath(); g.arc(w / 2, y, 9, 0, 7); g.fill(); }
    });
  }
  function paintingTexture(kind) {
    return canvasTexture(160, 200, (g, w, h) => {
      const skies = ["#5e1626", "#0d3b4c", "#2a1e4f", "#3a2b12"];
      g.fillStyle = skies[kind % 4]; g.fillRect(0, 0, w, h);
      if (kind % 4 === 0) { // portrait of a stern curator
        g.fillStyle = "#f2c49b"; g.beginPath(); g.arc(80, 74, 30, 0, 7); g.fill();
        g.fillStyle = "#2a1e4f"; g.fillRect(44, 34, 72, 22);
        g.fillStyle = "#14666b"; g.beginPath(); g.moveTo(28, 200); g.quadraticCurveTo(80, 108, 132, 200); g.fill();
        g.fillStyle = "#e8c877"; g.beginPath(); g.arc(80, 140, 10, 0, 7); g.fill();
      } else if (kind % 4 === 1) { // seascape with moon
        g.fillStyle = "#ffe9a8"; g.beginPath(); g.arc(118, 46, 20, 0, 7); g.fill();
        g.fillStyle = "#2e7d6b"; g.beginPath(); g.moveTo(0, 200); g.quadraticCurveTo(50, 96, 96, 140);
        g.quadraticCurveTo(130, 170, 160, 150); g.lineTo(160, 200); g.fill();
        g.strokeStyle = "#9fd8e8"; g.lineWidth = 5;
        g.beginPath(); g.moveTo(8, 168); g.quadraticCurveTo(80, 146, 152, 168); g.stroke();
      } else if (kind % 4 === 2) { // cat ancestor, obviously
        g.fillStyle = "#f7e8b0"; g.beginPath(); g.arc(80, 82, 42, 0, 7); g.fill();
        g.fillStyle = skies[2]; g.beginPath(); g.arc(98, 72, 36, 0, 7); g.fill();
        g.fillStyle = "#101736"; g.beginPath(); g.ellipse(66, 128, 26, 34, 0, 0, 7); g.fill();
        g.beginPath(); g.moveTo(48, 104); g.lineTo(42, 78); g.lineTo(62, 94); g.fill();
        g.beginPath(); g.moveTo(84, 104); g.lineTo(90, 78); g.lineTo(70, 94); g.fill();
      } else { // still life: goblet and gems
        g.fillStyle = "#e8c877"; g.beginPath(); g.moveTo(52, 60); g.lineTo(108, 60);
        g.quadraticCurveTo(104, 116, 80, 120); g.quadraticCurveTo(56, 116, 52, 60); g.fill();
        g.fillRect(74, 120, 12, 34); g.fillRect(54, 154, 52, 10);
        g.fillStyle = "#4fc3ff"; g.beginPath(); g.moveTo(80, 24); g.lineTo(98, 44); g.lineTo(80, 62); g.lineTo(62, 44); g.fill();
      }
    });
  }
  function buildHall(scene) {
    const g = new THREE.Group();
    // Platform slab the diorama sits on.
    const slab = mesh(new THREE.BoxGeometry(23.4, 1.1, 16.4), M(0x1e1850), 0, -0.56, 0);
    slab.castShadow = false; g.add(slab);
    const trimMat = M(0xc9a24d, { metalness: 0.5, roughness: 0.4 });
    [[0, -8.2, 23.7, 0.34], [0, 8.2, 23.7, 0.34], [-11.7, 0, 0.34, 16.7], [11.7, 0, 0.34, 16.7]]
      .forEach(([x, z, w, d]) => {
        const trim = mesh(new THREE.BoxGeometry(w, 0.24, d), trimMat, x, -0.04, z);
        trim.castShadow = false; g.add(trim);
      });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(22, 15),
      new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.55, metalness: 0.08 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
    // Back + side walls with wainscot and gold trim.
    const wallMat = M(0x2c2560), wallMat2 = M(0x241d52);
    const back = mesh(new THREE.BoxGeometry(22.6, 7.4, 0.6), wallMat, 0, 3.7, -7.8); g.add(back);
    const left = mesh(new THREE.BoxGeometry(0.6, 7.4, 15.6), wallMat2, -11.3, 3.7, 0); g.add(left);
    const right = mesh(new THREE.BoxGeometry(0.6, 7.4, 15.6), wallMat2, 11.3, 3.7, 0); g.add(right);
    [[0, 7.15, -7.45, 22.6, 0.34, 0.2], [-10.95, 7.15, 0, 0.2, 0.34, 15.6], [10.95, 7.15, 0, 0.2, 0.34, 15.6],
     [0, 1.5, -7.45, 22.6, 0.18, 0.16]].forEach(([x, y, z, w, h, d]) =>
      g.add(mesh(new THREE.BoxGeometry(w, h, d), M(0xc9a24d, { metalness: 0.5, roughness: 0.4 }), x, y, z)));
    // Arched windows glowing with night.
    const winMat = M(0x31519e, { emissive: 0x27407e, emissiveIntensity: 0.85 });
    [-7.6, 7.6].forEach(x => {
      const win = mesh(new THREE.BoxGeometry(2.3, 4.6, 0.18), winMat, x, 4.1, -7.44);
      win.castShadow = false; g.add(win);
      const arch = mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.18, 18, 1, false, 0, Math.PI), winMat, x, 6.4, -7.44);
      arch.rotation.x = Math.PI / 2; arch.rotation.z = Math.PI / 2; arch.castShadow = false; g.add(arch);
      g.add(mesh(new THREE.BoxGeometry(0.12, 4.6, 0.24), M(0xc9a24d), x, 4.1, -7.4));
      g.add(mesh(new THREE.BoxGeometry(2.3, 0.12, 0.24), M(0xc9a24d), x, 4.1, -7.4));
    });
    // Paintings in brass frames.
    [-3.9, 0, 3.9].forEach((x, i) => {
      g.add(mesh(new THREE.BoxGeometry(2.15, 2.7, 0.16), M(0xa97e2f, { metalness: 0.55, roughness: 0.35 }), x, 4.35, -7.42));
      const art = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 2.4),
        new THREE.MeshStandardMaterial({ map: paintingTexture(i + 1), roughness: 0.85 }));
      art.position.set(x, 4.35, -7.32); g.add(art);
    });
    // Columns.
    [-10.1, 10.1].forEach(x => [-5.4, 5.6].forEach(z => {
      const col = mesh(new THREE.CylinderGeometry(0.36, 0.44, 7.2, 10), M(0x4a548c), x, 3.6, z); g.add(col);
      g.add(mesh(new THREE.BoxGeometry(1.15, 0.4, 1.15), M(0xc9a24d), x, 7.0, z));
      g.add(mesh(new THREE.BoxGeometry(1.25, 0.5, 1.25), M(0x39468c), x, 0.25, z));
    }));
    // Whale skeleton hanging from the dome.
    const bone = M(0xe8e2cc, { roughness: 0.9 });
    const spinePts = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      spinePts.push(new THREE.Vector3(-5.4 + t * 11.4, 7.5 - Math.sin(t * Math.PI) * 0.45, -4.4));
    }
    g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spinePts), 24, 0.13, 7), bone));
    for (let i = 1; i < 11; i++) {
      const p = spinePts[i], rib = mesh(new THREE.TorusGeometry(1.05 - Math.abs(i - 5.5) * 0.09, 0.06, 6, 18, Math.PI), bone, p.x, p.y, p.z);
      rib.rotation.y = Math.PI / 2; rib.rotation.x = Math.PI; g.add(rib);
    }
    const skull = mesh(new THREE.SphereGeometry(0.58, 10, 8), bone, -6.1, 7.35, -4.4);
    skull.scale.set(1.5, 0.85, 0.9); g.add(skull);
    [-3.4, 0.4, 4.2].forEach(x => {
      const wire = mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.4, 5), M(0x8b93b8), x, 8.7, -4.4);
      wire.castShadow = false; g.add(wire);
    });
    // Night sky: stars + crescent moon sprite.
    const starGeo = new THREE.BufferGeometry(), sp = [];
    for (let i = 0; i < 420; i++) sp.push((Math.random() - 0.5) * 130, 9 + Math.random() * 42, -34 - Math.random() * 30);
    starGeo.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    g.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.16, transparent: true, opacity: 0.9 })));
    const moonTex = canvasTexture(160, 160, (c) => {
      c.fillStyle = "#f9ecc0"; c.beginPath(); c.arc(80, 80, 58, 0, 7); c.fill();
      c.globalCompositeOperation = "destination-out";
      c.beginPath(); c.arc(108, 62, 50, 0, 7); c.fill();
    });
    const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, transparent: true, depthWrite: false }));
    moon.scale.set(9, 9, 1); moon.position.set(17, 17.5, -36); g.add(moon);
    scene.add(g);
    return g;
  }
  function coverProp(c) {
    const g = new THREE.Group(); g.position.set(c.x, 0, c.z);
    if (c.type === "case") {
      g.add(mesh(new THREE.BoxGeometry(c.w, 0.85, c.d), M(0x173a5e), 0, 0.43, 0));
      const glass = mesh(new THREE.BoxGeometry(c.w * 0.96, 0.72, c.d * 0.96),
        M(0x9fd8e8, { transparent: true, opacity: 0.3, roughness: 0.12, metalness: 0.2 }), 0, 1.2, 0);
      glass.castShadow = false; g.add(glass);
      g.add(mesh(new THREE.BoxGeometry(c.w + 0.1, 0.1, c.d + 0.1), M(0xc9a24d, { metalness: 0.5 }), 0, 1.6, 0));
      const treasure = mesh(new THREE.OctahedronGeometry(0.34),
        M(0xf2c14e, { emissive: 0xa97e2f, emissiveIntensity: 0.55, metalness: 0.6, roughness: 0.25 }), 0, 1.18, 0);
      treasure.name = "spin"; g.add(treasure);
    } else if (c.type === "statue") {
      g.add(mesh(new THREE.BoxGeometry(c.w, 0.9, c.d), M(0x39468c), 0, 0.45, 0));
      g.add(mesh(new THREE.BoxGeometry(c.w + 0.16, 0.16, c.d + 0.16), M(0xc9a24d), 0, 0.95, 0));
      const stone = M(0xcfd6e8, { roughness: 0.85 });
      const robe = mesh(new THREE.ConeGeometry(0.52, 1.7, 9), stone, 0, 1.9, 0); g.add(robe);
      g.add(mesh(new THREE.SphereGeometry(0.3, 10, 8), stone, 0, 2.95, 0));
      const arm = mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.05, 7), stone, 0.52, 2.35, 0.14);
      arm.rotation.z = -0.85; g.add(arm);
      const orb = mesh(new THREE.SphereGeometry(0.19, 10, 8),
        M(0x7fd8ff, { emissive: 0x2e7fe0, emissiveIntensity: 0.7 }), 0.94, 2.72, 0.14);
      orb.name = "spin"; g.add(orb);
    } else if (c.type === "armor") {
      g.add(mesh(new THREE.BoxGeometry(c.w, 0.42, c.d), M(0x4a548c), 0, 0.21, 0));
      const steel = M(0x9aa6c8, { metalness: 0.72, roughness: 0.32 });
      g.add(mesh(new THREE.CylinderGeometry(0.4, 0.5, 1.15, 9), steel, 0, 1.15, 0));
      g.add(mesh(new THREE.SphereGeometry(0.33, 10, 8), steel, 0, 2.02, 0));
      g.add(mesh(new THREE.BoxGeometry(0.44, 0.09, 0.1), M(0x141b3d), 0, 2.04, 0.3));
      const plume = mesh(new THREE.ConeGeometry(0.15, 0.62, 7), M(0xa52a3a), 0, 2.48, -0.06);
      plume.rotation.x = -0.45; g.add(plume);
      const spear = mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.7, 6), M(0x8a5a33), 0.56, 1.5, 0.1);
      g.add(spear);
      g.add(mesh(new THREE.ConeGeometry(0.1, 0.34, 6), steel, 0.56, 3.0, 0.1));
    } else if (c.type === "sarcophagus") {
      const gold = M(0xc9a24d, { metalness: 0.55, roughness: 0.35 });
      g.add(mesh(new THREE.BoxGeometry(c.w, 0.55, c.d), M(0x14666b), 0, 0.28, 0));
      g.add(mesh(new THREE.BoxGeometry(c.w * 0.94, 0.62, c.d * 0.88), gold, 0, 0.86, 0));
      const lid = mesh(new THREE.CylinderGeometry(c.d * 0.44, c.d * 0.44, c.w * 0.9, 10, 1, false, 0, Math.PI), M(0xe8c877, { metalness: 0.5 }), 0, 1.17, 0);
      lid.rotation.z = Math.PI / 2; lid.rotation.y = Math.PI / 2; g.add(lid);
      g.add(mesh(new THREE.SphereGeometry(0.3, 10, 8), gold, -c.w * 0.34, 1.42, 0));
      [-0.14, 0.14].forEach(z => g.add(mesh(new THREE.SphereGeometry(0.055, 7, 6), M(0x141b3d), -c.w * 0.34 - 0.24, 1.5, z)));
      g.add(mesh(new THREE.ConeGeometry(0.16, 0.5, 7), M(0x2e7fe0, { emissive: 0x1e5fb0, emissiveIntensity: 0.5 }), -c.w * 0.34, 1.86, 0));
      [-0.2, 0.05, 0.3].forEach(x => g.add(mesh(new THREE.BoxGeometry(0.13, 0.5, c.d * 0.92), M(0x2e7fe0), x * c.w, 0.9, 0)));
    } else if (c.type === "globe") {
      g.add(mesh(new THREE.CylinderGeometry(0.52, 0.66, 0.5, 9), M(0x4a2c17), 0, 0.25, 0));
      g.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.75, 7), M(0xc9a24d, { metalness: 0.55 }), 0, 0.85, 0));
      const ball = mesh(new THREE.SphereGeometry(0.82, 16, 12), M(0x1e6f8e, { roughness: 0.45 }), 0, 1.95, 0);
      ball.rotation.z = 0.41; ball.name = "spin"; g.add(ball);
      [[0.45, 2.35, 0.55, 0.34], [-0.5, 1.8, 0.5, 0.28], [0.1, 1.45, 0.68, 0.24], [-0.25, 2.5, -0.45, 0.3]].forEach(([x, y, z, r]) => {
        const land = mesh(new THREE.SphereGeometry(r, 9, 7), M(0x3f9e5f, { roughness: 0.8 }), x, y, z);
        land.scale.set(1, 0.75, 0.45); g.add(land);
      });
      const ring = mesh(new THREE.TorusGeometry(0.92, 0.045, 6, 26), M(0xc9a24d, { metalness: 0.6 }), 0, 1.95, 0);
      ring.rotation.y = 0.5; ring.rotation.x = 0.41; g.add(ring);
    } else if (c.type === "telescope") {
      const brass = M(0xc98d4b, { metalness: 0.65, roughness: 0.3 });
      g.add(mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.34, 9), M(0x39468c), 0, 0.17, 0));
      for (let i = 0; i < 3; i++) {
        const leg = mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.35, 6), M(0x4a2c17), Math.cos(i * 2.1) * 0.34, 0.85, Math.sin(i * 2.1) * 0.34);
        leg.rotation.z = Math.cos(i * 2.1) * 0.42; leg.rotation.x = -Math.sin(i * 2.1) * 0.42; g.add(leg);
      }
      const tube = mesh(new THREE.CylinderGeometry(0.21, 0.3, 2.1, 11), brass, 0.18, 1.95, 0);
      tube.rotation.z = 1.02; g.add(tube);
      const rim = mesh(new THREE.TorusGeometry(0.3, 0.06, 6, 14), M(0xe8c877, { metalness: 0.6 }), 1.06, 2.5, 0);
      rim.rotation.y = Math.PI / 2; rim.rotation.x = 0.55; g.add(rim);
      const lens = mesh(new THREE.CircleGeometry(0.26, 14), M(0x7fd8ff, { emissive: 0x2e7fe0, emissiveIntensity: 0.9 }), 1.07, 2.51, 0);
      lens.rotation.y = Math.PI / 2; lens.rotation.x = 0.55; lens.castShadow = false; g.add(lens);
      const eye = mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.42, 8), M(0x2a1e4f), -0.78, 1.42, 0);
      eye.rotation.z = 1.02; g.add(eye);
    } else if (c.type === "clock") {
      g.add(mesh(new THREE.BoxGeometry(0.95, 2.75, 0.62), M(0x4a2c17), 0, 1.38, 0));
      g.add(mesh(new THREE.BoxGeometry(1.12, 0.3, 0.74), M(0xc9a24d, { metalness: 0.5 }), 0, 2.9, 0));
      g.add(mesh(new THREE.BoxGeometry(1.12, 0.26, 0.74), M(0x6b4423), 0, 0.13, 0));
      const face = mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.09, 18), M(0xf7e8b0, { emissive: 0x8a7433, emissiveIntensity: 0.35 }), 0, 2.32, 0.33);
      face.rotation.x = Math.PI / 2; g.add(face);
      const rim = mesh(new THREE.TorusGeometry(0.4, 0.045, 6, 20), M(0xc9a24d, { metalness: 0.6 }), 0, 2.32, 0.38); g.add(rim);
      [[0, 2.44, 0.05, 0.3], [0.13, 2.32, 0.36, 0.05]].forEach(([x, y, w, h]) =>
        g.add(mesh(new THREE.BoxGeometry(w, h, 0.04), M(0x141b3d), x, y, 0.39)));
      g.add(mesh(new THREE.BoxGeometry(0.52, 1.25, 0.05), M(0x9fd8e8, { transparent: true, opacity: 0.3 }), 0, 1.15, 0.33));
      const pend = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.95, 5), M(0xc9a24d, { metalness: 0.6 }), 0.14, 1.25, 0.3);
      pend.rotation.z = 0.28; g.add(pend);
      g.add(mesh(new THREE.SphereGeometry(0.14, 9, 7), M(0xe8c877, { metalness: 0.6 }), 0.27, 0.82, 0.3));
    } else if (c.type === "harp") {
      const gold = M(0xc9a24d, { metalness: 0.55, roughness: 0.35 });
      g.add(mesh(new THREE.BoxGeometry(1.25, 0.3, 0.6), M(0x6b4423), 0, 0.15, 0));
      g.add(mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.35, 8), gold, -0.52, 1.45, 0));
      const neck = mesh(new THREE.TorusGeometry(0.78, 0.09, 7, 16, Math.PI * 0.62), gold, 0.08, 2.02, 0);
      neck.rotation.z = 2.25; g.add(neck);
      const board = mesh(new THREE.BoxGeometry(0.16, 2.0, 0.42), M(0x8a5a33), 0.5, 1.28, 0);
      board.rotation.z = 0.34; g.add(board);
      for (let i = 0; i < 7; i++) {
        const t = i / 6, top = 2.58 - t * 0.95;
        const str = mesh(new THREE.CylinderGeometry(0.012, 0.012, top - 0.32, 4),
          M(0xf7e8b0, { emissive: 0x8a7433, emissiveIntensity: 0.5 }), -0.4 + t * 0.78, (top + 0.32) / 2, 0);
        str.castShadow = false; g.add(str);
      }
      g.add(mesh(new THREE.SphereGeometry(0.15, 9, 7), gold, -0.52, 2.72, 0));
    } else if (c.type === "fossil") {
      const bone = M(0xe8e2cc, { roughness: 0.9 });
      g.add(mesh(new THREE.BoxGeometry(c.w, 0.42, c.d), M(0x39468c), 0, 0.21, 0));
      const pts = [];
      for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector3(-c.w * 0.42 + t * c.w * 0.84, 1.05 + Math.sin(t * Math.PI) * 0.55, 0)); }
      g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.075, 6), bone));
      for (let i = 1; i < 8; i++) {
        const p = pts[i], rib = mesh(new THREE.TorusGeometry(0.52 - Math.abs(i - 4) * 0.05, 0.04, 5, 14, Math.PI), bone, p.x, p.y, 0);
        rib.rotation.y = Math.PI / 2; rib.rotation.x = Math.PI; g.add(rib);
        g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, p.y - 0.42, 5), M(0x8b93b8), p.x, (p.y + 0.42) / 2, 0));
      }
      const skull = mesh(new THREE.SphereGeometry(0.34, 10, 8), bone, -c.w * 0.5, 1.18, 0);
      skull.scale.set(1.45, 0.8, 0.85); g.add(skull);
      g.add(mesh(new THREE.ConeGeometry(0.09, 0.85, 6), bone, c.w * 0.52, 1.25, 0)).children;
      const tail = g.children[g.children.length - 1]; tail.rotation.z = -1.15;
      [-0.13, 0.13].forEach(z => g.add(mesh(new THREE.SphereGeometry(0.07, 7, 6), M(0x141b3d), -c.w * 0.56, 1.26, z)));
    } else if (c.type === "cannon") {
      const iron = M(0x2c3248, { metalness: 0.65, roughness: 0.4 });
      g.add(mesh(new THREE.BoxGeometry(1.5, 0.34, 0.85), M(0x6b4423), -0.1, 0.5, 0));
      const barrel = mesh(new THREE.CylinderGeometry(0.19, 0.27, 1.95, 11), iron, 0.12, 1.02, 0);
      barrel.rotation.z = Math.PI / 2 - 0.24; g.add(barrel);
      const muzzle = mesh(new THREE.TorusGeometry(0.21, 0.055, 6, 14), M(0xc9a24d, { metalness: 0.55 }), 1.05, 1.25, 0);
      muzzle.rotation.y = Math.PI / 2; muzzle.rotation.x = 0.24; g.add(muzzle);
      g.add(mesh(new THREE.SphereGeometry(0.17, 9, 7), iron, -0.85, 0.82, 0));
      [-0.48, 0.48].forEach(z => {
        const wheel = mesh(new THREE.TorusGeometry(0.44, 0.09, 7, 16), M(0x8a5a33), -0.25, 0.46, z);
        g.add(wheel);
        for (let i = 0; i < 3; i++) {
          const spoke = mesh(new THREE.BoxGeometry(0.8, 0.07, 0.06), M(0xc98d4b), -0.25, 0.46, z);
          spoke.rotation.z = i * Math.PI / 3; g.add(spoke);
        }
      });
      [[-0.75, 0.72], [-0.45, 0.72], [-0.6, 1.02]].forEach(([x, y]) =>
        g.add(mesh(new THREE.SphereGeometry(0.19, 9, 7), iron, x - 0.35, y - 0.55, 0.62)));
    } else if (c.type === "totem") {
      const cols = [0xa52a3a, 0x14666b, 0xe8a33d, 0x2a4d8f];
      g.add(mesh(new THREE.CylinderGeometry(0.58, 0.7, 0.36, 9), M(0x4a2c17), 0, 0.18, 0));
      for (let i = 0; i < 4; i++) {
        const y = 0.72 + i * 0.62;
        g.add(mesh(new THREE.CylinderGeometry(0.42 - i * 0.03, 0.45 - i * 0.03, 0.6, 9), M(cols[i]), 0, y, 0));
        [-0.16, 0.16].forEach(x => g.add(mesh(new THREE.SphereGeometry(0.085, 8, 6),
          M(0xf7e8b0, { emissive: 0x8a7433, emissiveIntensity: 0.45 }), x, y + 0.1, 0.4 - i * 0.03)));
        g.add(mesh(new THREE.BoxGeometry(0.3, 0.07, 0.06), M(0xf7e8b0), 0, y - 0.14, 0.42 - i * 0.03));
        if (i % 2 === 0) [-0.55, 0.55].forEach(x => {
          const wing = mesh(new THREE.BoxGeometry(0.5, 0.16, 0.08), M(cols[(i + 1) % 4]), x, y + 0.18, 0);
          wing.rotation.z = x > 0 ? 0.5 : -0.5; g.add(wing);
        });
      }
      g.add(mesh(new THREE.ConeGeometry(0.2, 0.55, 7), M(0xe8c877, { metalness: 0.5 }), 0, 3.32, 0));
    } else { // crate
      g.add(mesh(new THREE.BoxGeometry(c.w, 1.25, c.d), M(0x7a4a26), 0, 0.63, 0));
      g.add(mesh(new THREE.BoxGeometry(c.w * 0.72, 0.85, c.d * 0.8), M(0x8a5a33), 0.18, 1.68, 0));
      [[0, 0.63], [0.18, 1.68]].forEach(([x, y], i) => {
        const w = i ? c.w * 0.72 : c.w;
        const band = mesh(new THREE.BoxGeometry(w + 0.06, 0.14, (i ? c.d * 0.8 : c.d) + 0.06), M(0xc98d4b), x, y, 0);
        g.add(band);
      });
    }
    if (c.d > c.w * 1.25) g.rotation.y = Math.PI / 2;
    return g;
  }
  function buildLevel(scene, level) {
    const g = new THREE.Group();
    level.cover.forEach(c => g.add(coverProp(c)));
    // Vault pedestal + Star Sapphire under glass.
    const ped = new THREE.Group(); ped.position.set(level.gem.x, 0, level.gem.z);
    ped.add(mesh(new THREE.CylinderGeometry(0.78, 0.98, 1.05, 8), M(0x241a44), 0, 0.53, 0));
    ped.add(mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.14, 8), M(0xc9a24d, { metalness: 0.55 }), 0, 1.1, 0));
    const gem = mesh(new THREE.OctahedronGeometry(0.68),
      M(0x4fc3ff, { emissive: 0x1e7fe0, emissiveIntensity: 0.95, metalness: 0.25, roughness: 0.12 }), 0, 1.72, 0);
    gem.scale.y = 1.45; gem.castShadow = false; ped.add(gem);
    const dome = mesh(new THREE.SphereGeometry(0.78, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      M(0x9fd8e8, { transparent: true, opacity: 0.2, roughness: 0.08 }), 0, 1.14, 0);
    dome.castShadow = false; ped.add(dome);
    const gemLight = new THREE.PointLight(0x4fc3ff, 1.15, 6.5); gemLight.position.set(0, 2.0, 0); ped.add(gemLight);
    g.add(ped);
    // Exit arch, teal and unmistakable.
    const exit = new THREE.Group(); exit.position.set(level.exit.x, 0, level.exit.z);
    exit.rotation.y = -Math.PI / 2; exit.scale.setScalar(1.28);
    const archMat = M(0x0b3f46, { emissive: 0x0e5a63, emissiveIntensity: 0.55 });
    [-0.85, 0.85].forEach(x => exit.add(mesh(new THREE.BoxGeometry(0.34, 2.9, 0.4), archMat, x, 1.45, 0)));
    const archTop = mesh(new THREE.TorusGeometry(0.85, 0.19, 8, 20, Math.PI), archMat, 0, 2.9, 0);
    exit.add(archTop);
    const portal = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 3.1),
      new THREE.MeshBasicMaterial({ color: 0x2ee6c8, transparent: true, opacity: 0.3,
        side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    portal.position.y = 1.55; portal.renderOrder = 3; exit.add(portal);
    const exitLight = new THREE.PointLight(0x2ee6c8, 1.0, 6); exitLight.position.set(0, 1.8, 0.6); exit.add(exitLight);
    const exitSignTex = canvasTexture(256, 96, (c) => {
      c.fillStyle = "#0b3d34"; c.fillRect(0, 0, 256, 96);
      c.strokeStyle = "#2ee6c8"; c.lineWidth = 6; c.strokeRect(4, 4, 248, 88);
      c.fillStyle = "#a7fff0"; c.font = "900 52px Fredoka, sans-serif";
      c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("EXIT", 128, 52);
    });
    const exitSign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.56),
      new THREE.MeshBasicMaterial({ map: exitSignTex, transparent: false }));
    exitSign.position.set(0, 3.35, 0.25); exit.add(exitSign);
    g.add(exit);
    // Loot: little gold relics on plinths.
    const lootMeshes = level.loot.map(l => {
      const lg = new THREE.Group(); lg.position.set(l.x, 0, l.z);
      lg.add(mesh(new THREE.CylinderGeometry(0.3, 0.38, 0.62, 8), M(0x39468c), 0, 0.31, 0));
      const relic = mesh(new THREE.OctahedronGeometry(0.27),
        M(0xf2c14e, { emissive: 0xa97e2f, emissiveIntensity: 0.8, metalness: 0.65, roughness: 0.22 }), 0, 1.0, 0);
      relic.scale.y = 1.4; relic.castShadow = false; lg.add(relic);
      lg.userData = { relic, taken: false, x: l.x, z: l.z };
      g.add(lg); return lg;
    });
    // Laser tripwires between brass emitters.
    const laserMeshes = level.lasers.map(l => {
      const lg = new THREE.Group();
      [[l.x1, l.z1], [l.x2, l.z2]].forEach(([x, z]) => {
        lg.add(mesh(new THREE.CylinderGeometry(0.13, 0.17, 1.15, 8), M(0xa97e2f, { metalness: 0.55 }), x, 0.58, z));
        const eye = mesh(new THREE.SphereGeometry(0.11, 8, 7),
          M(0xff4d6d, { emissive: 0xff4d6d, emissiveIntensity: 1.4 }), x, 1.08, z);
        eye.castShadow = false; lg.add(eye);
      });
      const a = new THREE.Vector3(l.x1, 1.08, l.z1), b = new THREE.Vector3(l.x2, 1.08, l.z2);
      const len = a.distanceTo(b);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, len, 6),
        new THREE.MeshBasicMaterial({ color: 0xff4d6d, transparent: true, opacity: 0.92, depthWrite: false }));
      beam.position.copy(a).add(b).multiplyScalar(0.5);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      beam.renderOrder = 4; lg.add(beam);
      lg.userData = { beam, phase: l.phase };
      g.add(lg); return lg;
    });
    // The sweeping moonbeam: a slanted volume + bright band on the floor.
    const beamGroup = new THREE.Group();
    const band = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 15.4),
      new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.13,
        depthWrite: false, blending: THREE.AdditiveBlending }));
    band.rotation.x = -Math.PI / 2; band.position.y = 0.045; band.renderOrder = 1;
    beamGroup.add(band);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(3.5, 13, 15.4),
      new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.028,
        depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    shaft.position.y = 6.4; shaft.rotation.z = 0.3; shaft.renderOrder = 1;
    beamGroup.add(shaft);
    beamGroup.rotation.y = 0.42;
    g.add(beamGroup);
    scene.add(g);
    return { group: g, gem, gemLight, portal, lootMeshes, laserMeshes, beamGroup, bandMat: band.material, shaftMat: shaft.material };
  }
  return { buildHall, buildLevel };
})();
