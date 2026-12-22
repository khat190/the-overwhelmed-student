// 20x30 student sprite: 3 directions x 3 steps, plus sitting at the desk.
function body(r, dir, step, sit) {
  const hair = '#3b2430', hi = '#5c3a48', skin = '#e3a67e', shade = '#c4825f', top = '#e8a13c', dark = '#bd7528', jean = '#3d5685', shoe = '#f4e9cd';
  const lift = sit ? 0 : step === 1 ? [1, 0] : step === 2 ? [0, 1] : [0, 0];
  if (!sit) [[6, lift[0]], [11, lift[1]]].forEach(([x, u]) => { r(x, 21, 3, 6 - u, jean); r(x - (dir === 'side'), 27 - u, 4, 2, shoe); });
  r(5, 13, 10, 9, top); r(12, 14, 3, 8, dark);
  const swing = step === 1 ? 1 : step === 2 ? -1 : 0;
  if (dir === 'side') { r(8 + swing * 2, 14, 3, 7, dark); r(8 + swing * 2, 21, 3, 2, skin); }
  else [[3, swing], [15, -swing]].forEach(([x, w]) => { r(x, 14 + w, 2, 6, dark); r(x, 20 + w, 2, 2, skin); });
  r(5, 2, 10, 11, skin); r(4, 1, 12, 4, hair); r(6, 0, 8, 2, hair); r(7, 1, 4, 1, hi);
  if (dir === 'up') { r(4, 4, 12, 8, hair); r(7, 5, 2, 4, hi); r(6, 14, 8, 7, '#6fa8a0'); r(8, 16, 4, 1, shoe); }
  else if (dir === 'side') { r(10, 4, 6, 6, hair); r(6, 7, 1, 2, '#1d1b2a'); r(4, 8, 1, 2, skin); r(6, 11, 3, 1, shade); r(14, 14, 3, 7, '#6fa8a0'); }
  else { r(4, 4, 2, 6, hair); r(14, 4, 2, 6, hair); r(6, 4, 4, 2, hair); r(7, 7, 2, 2, '#1d1b2a'); r(12, 7, 2, 2, '#1d1b2a'); r(7, 7, 1, 1, '#fff'); r(12, 7, 1, 1, '#fff'); [6, 11].forEach(x => { r(x, 6, 4, 1, '#2f7f86'); r(x, 9, 4, 1, '#2f7f86'); r(x, 7, 1, 2, '#2f7f86'); r(x + 3, 7, 1, 2, '#2f7f86'); }); r(10, 7, 1, 1, '#2f7f86'); [6, 13].forEach(x => r(x, 16, 1, 6, '#fff1c9')); r(9, 11, 3, 1, '#8a3f45'); r(6, 10, 1, 1, '#e9837a'); r(14, 10, 1, 1, '#e9837a'); r(8, 13, 4, 2, '#fff1c9'); r(9, 15, 1, 4, '#fff1c9'); r(11, 15, 1, 4, '#fff1c9'); }
  if (sit) { r(4, 17, 12, 9, '#8c3f4c'); r(5, 18, 10, 2, '#b04a5a'); r(9, 26, 2, 2, '#2b2a3a'); r(5, 28, 10, 1, '#2b2a3a'); }
}
export function makeKid(scene) {
  const make = (key, dir, step, sit) => {
    const t = scene.textures.createCanvas(key, 22, 32), g = t.getContext();
    body((x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x + 1, y + 1, w, h); }, dir, step, sit);
    const px = g.getImageData(0, 0, 22, 32).data, on = (x, y) => x >= 0 && x < 22 && y >= 0 && y < 32 && px[(y * 22 + x) * 4 + 3] > 0;
    g.fillStyle = '#1d1230';
    for (let y = 0; y < 32; y++) for (let x = 0; x < 22; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) g.fillRect(x, y, 1, 1);
    t.refresh();
  };
  for (const d of ['down', 'up', 'side']) {
    [0, 1, 2].forEach(n => make(d + n, d, n));
    scene.anims.create({ key: d, frames: [1, 0, 2, 0].map(n => ({ key: d + n })), frameRate: 8, repeat: -1 });
  }
  make('sit', 'up', 0, true);
}
