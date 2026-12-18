// actors.js — low-poly 3D models: the cat burglar, five guard types, owl cams.
"use strict";
const MoonpawActors = (() => {
  const M = (color, opts) => new THREE.MeshStandardMaterial(
    Object.assign({ color, roughness: 0.72, metalness: 0.05, flatShading: true }, opts || {}));
  function mesh(geo, mat, x, y, z) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  function labelSprite(text, color) {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d");
    g.font = "900 92px Nunito, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.lineWidth = 14; g.strokeStyle = "#101736"; g.strokeText(text, 64, 68);
    g.fillStyle = color; g.fillText(text, 64, 68);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    sp.scale.set(1.35, 1.35, 1); sp.visible = false;
    return sp;
  }
  // Flat vision sector on the floor; colour shifts amber -> coral as detection fills.
  function visionCone(range, halfAngle) {
    const seg = 26, pos = [0, 0, 0], idx = [];
    for (let i = 0; i <= seg; i++) {
      const a = -halfAngle + (2 * halfAngle * i) / seg;
      pos.push(Math.sin(a) * range, 0, Math.cos(a) * range);
      if (i < seg) idx.push(0, i + 1, i + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const mat = new THREE.MeshBasicMaterial({ color: 0xffc233, transparent: true,
      opacity: 0.72, depthWrite: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(geo, mat);
    m.position.y = 0.07; m.renderOrder = 2;
    // Volumetric shaft from the lantern down into the sector.
    const shaft = new THREE.Mesh(
      new THREE.ConeGeometry(range * Math.tan(halfAngle), range, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffd97a, transparent: true, opacity: 0.13,
        depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    shaft.rotation.x = -Math.PI / 2 - 0.16;
    shaft.position.set(0, 0.85, range / 2);
    shaft.renderOrder = 3;
    // Hard edge so the danger sector parses at a glance, not as a light wash.
    const edgePts = [new THREE.Vector3(0, 0.09, 0)];
    for (let i = 0; i <= seg; i++) {
      const a = -halfAngle + (2 * halfAngle * i) / seg;
      edgePts.push(new THREE.Vector3(Math.sin(a) * range, 0.09, Math.cos(a) * range));
    }
    edgePts.push(new THREE.Vector3(0, 0.09, 0));
    const edge = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(edgePts),
      new THREE.LineBasicMaterial({ color: 0xff9d1c, transparent: true, opacity: 0.95 }));
    edge.renderOrder = 4;
    const group = new THREE.Group(); group.add(m); group.add(shaft); group.add(edge);
    group.userData = { flat: mat, shaft: shaft.material, edge: edge.material };
    return group;
  }
  function buildCat() {
    const g = new THREE.Group();
    const fur = M(0xf3e2c2), cloak = M(0x0f5a63), cloakD = M(0x0b454e), dark = M(0x141b3d);
    const body = mesh(new THREE.SphereGeometry(0.42, 10, 8), cloak, 0, 0.52, 0);
    body.scale.set(1, 1.18, 0.92); g.add(body);
    const cape = mesh(new THREE.ConeGeometry(0.46, 0.95, 9), cloakD, 0, 0.55, -0.3);
    cape.rotation.x = 0.34; g.add(cape);
    const chest = mesh(new THREE.ConeGeometry(0.24, 0.62, 8), M(0x93355a), 0, 0.5, 0.3);
    chest.rotation.x = Math.PI; g.add(chest);
    const head = mesh(new THREE.SphereGeometry(0.36, 12, 10), fur, 0, 1.18, 0.05); g.add(head);
    [-1, 1].forEach(s => {
      const ear = mesh(new THREE.ConeGeometry(0.15, 0.34, 6), fur, s * 0.22, 1.52, 0.02);
      ear.rotation.z = -s * 0.24; g.add(ear);
      const inner = mesh(new THREE.ConeGeometry(0.08, 0.2, 6), M(0xe88ca0), s * 0.22, 1.5, 0.1);
      inner.rotation.z = -s * 0.24; g.add(inner);
      const eye = mesh(new THREE.SphereGeometry(0.055, 8, 8),
        M(0x2ee6c8, { emissive: 0x2ee6c8, emissiveIntensity: 0.9 }), s * 0.14, 1.22, 0.38);
      eye.castShadow = false; g.add(eye);
      const leg = mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.34, 7), cloakD, s * 0.18, 0.17, 0.08);
      leg.name = "leg" + s; g.add(leg);
    });
    const mask = mesh(new THREE.BoxGeometry(0.62, 0.2, 0.3), dark, 0, 1.26, 0.24);
    mask.rotation.x = -0.1; g.add(mask);
    const nose = mesh(new THREE.SphereGeometry(0.05, 8, 8), M(0xe88ca0), 0, 1.1, 0.4); g.add(nose);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.42, -0.38), new THREE.Vector3(0.34, 0.34, -0.72),
      new THREE.Vector3(0.52, 0.72, -0.86), new THREE.Vector3(0.4, 1.08, -0.7)]);
    const tail = mesh(new THREE.TubeGeometry(tailCurve, 14, 0.085, 7), fur); tail.name = "tail"; g.add(tail);
    const sack = mesh(new THREE.SphereGeometry(0.26, 9, 8), M(0x5e4a2f), 0.44, 0.42, -0.24);
    sack.scale.set(1, 1.12, 1); sack.name = "sack"; sack.visible = false; g.add(sack);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 28),
      new THREE.MeshBasicMaterial({ color: 0x2ee6c8, transparent: true, opacity: 0.75,
        side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; ring.renderOrder = 2; g.add(ring);
    g.userData = { head, body, tail, sack, ring };
    return g;
  }
  const guardStyles = {
    lantern: { coat: 0xa52a3a, hat: 0x5e1626, range: 5.6, half: 0.52, detect: 1.0, pace: 1.55 },
    captain: { coat: 0x7c1e2e, hat: 0x2a1e4f, range: 6.2, half: 0.56, detect: 1.45, pace: 1.5 },
    runner:  { coat: 0xc2542a, hat: 0x5e2a16, range: 5.0, half: 0.46, detect: 0.95, pace: 2.5 },
    watcher: { coat: 0x3a4a8f, hat: 0x1d2a5e, range: 7.0, half: 0.72, detect: 1.15, pace: 0 },
    hound:   { coat: 0x8a5a33, hat: 0x5e3d20, range: 3.4, half: 0.9, detect: 1.2, pace: 1.9 },
  };
  function buildGuard(type) {
    const st = guardStyles[type], g = new THREE.Group();
    const coat = M(st.coat), dark = M(0x3a2440), skin = M(0xf2c49b), gold = M(0xe8c877, { metalness: 0.55, roughness: 0.35 });
    [-1, 1].forEach(s => {
      const leg = mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.78, 7), dark, s * 0.16, 0.39, 0);
      leg.name = "leg" + s; leg.geometry.translate(0, -0.3, 0); leg.position.y = 0.72; g.add(leg);
      const arm = mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.66, 7), coat, s * 0.42, 1.18, 0);
      arm.name = "arm" + s; arm.geometry.translate(0, -0.26, 0); arm.position.y = 1.42; g.add(arm);
    });
    const torso = mesh(new THREE.CylinderGeometry(0.34, 0.44, 0.82, 9), coat, 0, 1.16, 0); g.add(torso);
    const belt = mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.12, 9), gold, 0, 0.92, 0); g.add(belt);
    if (type === "captain") {
      const plume = mesh(new THREE.ConeGeometry(0.16, 0.5, 7), M(0x2ee6c8), 0, 2.16, -0.05);
      plume.rotation.x = -0.4; g.add(plume);
      [-1, 1].forEach(s => g.add(mesh(new THREE.SphereGeometry(0.15, 8, 7), gold, s * 0.42, 1.52, 0)));
    }
    const head = mesh(new THREE.SphereGeometry(0.27, 11, 9), skin, 0, 1.82, 0); g.add(head);
    const cap = mesh(new THREE.CylinderGeometry(0.29, 0.31, 0.2, 10), M(st.hat), 0, 2.02, 0); g.add(cap);
    const brim = mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 12), gold, 0, 1.94, 0.06); g.add(brim);
    const nose = mesh(new THREE.SphereGeometry(0.06, 7, 7), skin, 0, 1.78, 0.27); g.add(nose);
    const lantern = mesh(new THREE.SphereGeometry(0.15, 10, 8),
      M(0xffd97a, { emissive: 0xffb340, emissiveIntensity: 1.6 }), 0.52, 0.92, 0.3);
    lantern.castShadow = false; g.add(lantern);
    const cage = mesh(new THREE.TorusGeometry(0.16, 0.028, 6, 14), gold, 0.52, 0.92, 0.3);
    cage.rotation.x = Math.PI / 2; g.add(cage);
    const cone = visionCone(st.range, st.half); g.add(cone);
    const q = labelSprite("?", "#ffb340"); q.position.y = 2.7; g.add(q);
    const bang = labelSprite("!", "#ff6b57"); bang.position.y = 2.7; g.add(bang);
    // Detection ring under the guard: fills amber -> red as suspicion rises,
    // so cause and effect read in a single frozen frame.
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 32),
      new THREE.MeshBasicMaterial({ color: 0xffb340, transparent: true, opacity: 0,
        side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; ring.renderOrder = 3; g.add(ring);
    g.userData = { style: st, cone, q, bang, lantern, ring };
    return g;
  }
  function buildDog() {
    const g = new THREE.Group();
    const fur = M(0x8a5a33), furL = M(0xa06a3c);
    const body = mesh(new THREE.SphereGeometry(0.42, 10, 8), fur, 0, 0.52, 0);
    body.scale.set(0.82, 0.78, 1.25); g.add(body);
    const head = mesh(new THREE.SphereGeometry(0.27, 10, 8), furL, 0, 0.72, 0.52); g.add(head);
    const snout = mesh(new THREE.BoxGeometry(0.24, 0.18, 0.3), M(0x5e3d20), 0, 0.64, 0.78); g.add(snout);
    [-1, 1].forEach(s => {
      const ear = mesh(new THREE.ConeGeometry(0.11, 0.3, 6), fur, s * 0.16, 0.98, 0.44);
      ear.rotation.z = -s * 0.3; g.add(ear);
      [[s * 0.2, 0.34], [s * 0.2, -0.36]].forEach(([x, z]) => {
        const leg = mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.42, 6), fur, x, 0.21, z);
        leg.name = "leg"; g.add(leg);
      });
    });
    const tail = mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.5, 6), fur, 0, 0.78, -0.58);
    tail.rotation.x = -0.9; tail.name = "tail"; g.add(tail);
    const collar = mesh(new THREE.TorusGeometry(0.24, 0.05, 6, 14), M(0xa52a3a), 0, 0.68, 0.42);
    collar.rotation.x = 1.1; g.add(collar);
    const scent = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.34, 40),
      new THREE.MeshBasicMaterial({ color: 0x2ee6c8, transparent: true, opacity: 0.3,
        side: THREE.DoubleSide, depthWrite: false }));
    scent.rotation.x = -Math.PI / 2; scent.position.y = 0.05; scent.renderOrder = 2; g.add(scent);
    const bang = labelSprite("!", "#ff6b57"); bang.position.y = 1.5; g.add(bang);
    g.userData = { style: guardStyles.hound, bang, scent, tail };
    return g;
  }
  function buildOwlCam() {
    const g = new THREE.Group();
    const mount = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.7, 7), M(0x8b93b8), 0, 0.45, 0); g.add(mount);
    const body = mesh(new THREE.SphereGeometry(0.34, 11, 9), M(0x5e4a2f), 0, 0, 0);
    body.scale.set(1, 1.12, 0.95); g.add(body);
    [-1, 1].forEach(s => {
      const eye = mesh(new THREE.SphereGeometry(0.115, 9, 8),
        M(0xffe9a8, { emissive: 0xffb340, emissiveIntensity: 1.1 }), s * 0.14, 0.08, 0.29);
      eye.castShadow = false; g.add(eye);
      const pupil = mesh(new THREE.SphereGeometry(0.05, 8, 7), M(0x141b3d), s * 0.14, 0.08, 0.39);
      pupil.castShadow = false; g.add(pupil);
      const tuft = mesh(new THREE.ConeGeometry(0.09, 0.26, 6), M(0x5e4a2f), s * 0.22, 0.4, 0);
      tuft.rotation.z = -s * 0.35; g.add(tuft);
    });
    const beak = mesh(new THREE.ConeGeometry(0.09, 0.2, 6), M(0xf2a03c), 0, -0.08, 0.34);
    beak.rotation.x = Math.PI / 2; g.add(beak);
    const cone = visionCone(6.4, 0.44);
    cone.children.forEach(c => { c.material.color.set(0xff8a6b); });
    cone.position.y = -2.9; g.add(cone);
    const q = labelSprite("?", "#ffb340"); q.position.y = 0.85; g.add(q);
    const bang = labelSprite("!", "#ff6b57"); bang.position.y = 0.85; g.add(bang);
    g.userData = { cone, q, bang };
    return g;
  }
  return { buildCat, buildGuard, buildDog, buildOwlCam, guardStyles, material: M, mesh };
})();
