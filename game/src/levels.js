// levels.js — the twenty-four heists: layouts, patrols, cameras, dogs, lasers, loot.
// Arena coordinates: x in [-10, 10], z in [-6.5, 6.5]. Cover blocks sight lines.
"use strict";
const MoonpawLevels = (() => {
  const C = (x, z, w, d, type) => ({ x, z, w, d, type: type || "case" });
  const G = (type, path, speed) => ({ type, path, speed: speed || 1 });
  const baseCover = [
    C(-6.4, -2.6, 2.6, 1.3, "case"), C(-6.4, 2.8, 2.6, 1.3, "case"),
    C(-1.8, -4.2, 1.5, 1.5, "statue"), C(2.2, 3.9, 2.4, 1.2, "crate"),
    C(5.6, -3.4, 1.5, 1.5, "armor"), C(0.4, 0.4, 2.8, 1.2, "case"),
  ];
  const names = [
    ["The Velvet Wing", "Two lanterns, one sapphire. Learn the cones."],
    ["Portrait Gallery", "The paintings watch. So does the captain."],
    ["Hall of Armor", "Steel suits make fine shadows."],
    ["The Whale Room", "Bones above, dogs below. Mind the scent."],
    ["Clockwork Annex", "Owl cams sweep on clockwork time."],
    ["The Sapphire Vault", "Lasers hum. Sneak low, little thief."],
    ["Moonlit Rotunda", "The beam never rests here. Neither do they."],
    ["The Gilded Maze", "Cases upon cases. Every shadow is earned."],
    ["Houndmaster's Wing", "Three noses. Your pebbles are your friends."],
    ["Laser Conservatory", "A garden of red thread. Crawl, don't run."],
    ["The Eclipse Gallery", "Wait for the dark. Then take everything."],
    ["Crown of the Museum", "Every guard, every eye. The perfect ghost run."],
    ["The Ivory Stair", "A second museum above the first. Richer, warier."],
    ["Astronomer's Dome", "Star charts, owl cams, and one bright beam."],
    ["The Flooded Vault", "Wet paws are loud paws. Sneak or swim."],
    ["Hall of Mirrors", "Every cone has a twin. Trust the floor."],
    ["The Silent Bells", "One wrong step rings the whole wing."],
    ["Orchid Conservatory", "Glass, green, and lasers between the leaves."],
    ["The Cartographer's Den", "Maps of everywhere except the way out."],
    ["Vault of the Nine Cats", "Your ancestors stole here. Honour them."],
    ["The Gilded Observatory", "The moonbeam spins faster under the dome."],
    ["Houndmaster's Revenge", "He remembers your scent, little thief."],
    ["The Eclipse Engine", "They built a machine to steal the dark."],
    ["Throne of the Moonpaw", "The final sapphire. The perfect ghost run."],
  ];

  // Each wing dresses its cover slots in its own museum props, so no two
  // wings hide behind the same furniture.
  const wingProps = [
    ["case", "sarcophagus", "statue", "harp", "armor", "globe", "clock", "totem", "case", "fossil", "cannon"],
    ["fossil", "clock", "globe", "telescope", "armor", "case", "sarcophagus", "harp", "totem", "cannon", "statue"],
    ["globe", "telescope", "case", "totem", "statue", "sarcophagus", "harp", "fossil", "cannon", "clock", "armor"],
    ["totem", "case", "fossil", "cannon", "harp", "globe", "sarcophagus", "statue", "telescope", "clock", "armor"],
    ["sarcophagus", "statue", "clock", "case", "totem", "harp", "globe", "armor", "fossil", "telescope", "cannon"],
    ["telescope", "globe", "harp", "fossil", "case", "clock", "armor", "sarcophagus", "totem", "cannon", "statue"],
    ["clock", "case", "totem", "sarcophagus", "cannon", "statue", "fossil", "globe", "harp", "armor", "telescope"],
    ["harp", "fossil", "sarcophagus", "globe", "totem", "case", "cannon", "telescope", "clock", "statue", "armor"],
  ];
  function build(i) {
    const t = i; // 0..11 difficulty tier
    const cover = baseCover.map(c => ({ ...c }));
    if (t >= 3) cover.push(C(-3.6, 4.6, 2.2, 1.1, "crate"), C(7.6, 2.2, 1.4, 1.4, "statue"));
    if (t >= 12) cover.push(C(-5.2, 0.6, 1.3, 1.3, "statue"), C(6.6, 4.9, 2.0, 1.1, "crate"));
    if (t >= 7) cover.push(C(-8.2, 0.2, 1.3, 2.6, "case"), C(3.4, -1.6, 1.4, 1.4, "armor"), C(-0.6, -1.8, 1.2, 1.2, "crate"));
    const props = wingProps[Math.floor(t / 3) % 8];
    cover.forEach((c, k) => { c.type = props[k % props.length]; });
    const guards = [
      G("lantern", [[-4.5, -4.6], [3.5, -4.6], [3.5, -0.8], [-4.5, -0.8]], 1),
      G("lantern", [[6.8, 4.8], [-2.5, 4.8], [-2.5, 1.8], [6.8, 1.8]], 0.92),
    ];
    if (t >= 1) guards.push(G("captain", [[8.6, -5.2], [8.6, 0.6], [4.6, 0.6]], 0.85));
    if (t >= 2) guards.push(G("watcher", [[-8.6, -5.4]], 1));
    if (t >= 4) guards.push(G("runner", [[-8.8, 5.6], [8.8, 5.6]], 1.45));
    if (t >= 6) guards.push(G("lantern", [[0.2, -5.8], [0.2, 5.8]], 1.05));
    if (t >= 9) guards.push(G("captain", [[-8.8, -0.6], [-1.2, -0.6], [-1.2, -5.6]], 0.95));
    if (t >= 11) guards.push(G("runner", [[8.8, -5.8], [-8.8, -5.8]], 1.3));
    if (t >= 14) guards.push(G("watcher", [[8.7, 5.7]], 1));
    if (t >= 17) guards.push(G("captain", [[-8.8, 2.6], [0.4, 2.6], [0.4, -3.4]], 1.0));
    if (t >= 20) guards.push(G("runner", [[-8.8, -2.8], [8.8, -2.8]], 1.5));
    if (t >= 23) guards.push(G("lantern", [[5.2, 5.8], [5.2, -5.8]], 1.15));
    const cams = [];
    if (t >= 4) cams.push({ x: -9.4, z: -6.1, base: 0.7, sweep: 0.85 });
    if (t >= 5) cams.push({ x: 9.4, z: -6.1, base: 2.45, sweep: 0.85 });
    if (t >= 10) cams.push({ x: 0, z: -6.2, base: 1.57, sweep: 1.05 });
    if (t >= 16) cams.push({ x: -9.4, z: 6.1, base: -0.7, sweep: 0.9 });
    if (t >= 21) cams.push({ x: 9.4, z: 6.1, base: -2.45, sweep: 0.9 });
    const dogs = [];
    if (t >= 3) dogs.push({ path: [[4.8, 5.4], [-5.8, 5.4]], speed: 1.1 });
    if (t >= 8) dogs.push({ path: [[-7.8, -4.8], [1.8, -4.8]], speed: 1.2 });
    if (t >= 11) dogs.push({ path: [[8.4, 3.4], [8.4, -3.4]], speed: 1.25 });
    if (t >= 18) dogs.push({ path: [[-4.2, 5.6], [4.2, 5.6]], speed: 1.3 });
    const lasers = [];
    if (t >= 5) lasers.push({ x1: 4.2, z1: -6.4, x2: 4.2, z2: -1.2, phase: 0 });
    if (t >= 9) lasers.push({ x1: -4.6, z1: 6.4, x2: -4.6, z2: 1.4, phase: 2.1 },
                               { x1: 1.2, z1: -6.4, x2: 1.2, z2: -2.4, phase: 4.0 });
    if (t >= 11) lasers.push({ x1: 7.4, z1: 6.4, x2: 7.4, z2: 1.8, phase: 1.2 });
    if (t >= 19) lasers.push({ x1: -7.6, z1: -6.4, x2: -7.6, z2: -1.6, phase: 0.7 });
    const lootSpots = [[-8.8, -5.6], [-8.8, 5.8], [8.9, 5.8], [0.2, -5.9], [-3.2, 0.2], [6.2, 0.4]];
    const lootCount = t < 8 ? 2 : 3; // 64 relics + 24 sapphires = 88 loot
    return {
      name: names[t][0], desc: names[t][1], tier: t,
      start: { x: -9.2, z: 5.6 }, gem: { x: 6.4 + (t % 3) * 0.9, z: -4.6 + (t % 2) * 1.1 },
      exit: { x: 9.5, z: 4.9 }, cover, guards, cams, dogs, lasers,
      loot: lootSpots.slice(0, lootCount).map(([x, z]) => ({ x, z })),
      beamSpeed: 0.16 + Math.min(t, 18) * 0.012, eclipseEvery: 34 - Math.min(10, t),
    };
  }
  const levels = names.map((_, i) => build(i));
  const totalLoot = levels.reduce((s, l) => s + l.loot.length, 0) + levels.length; // loot + 12 sapphires
  return { levels, totalLoot };
})();
