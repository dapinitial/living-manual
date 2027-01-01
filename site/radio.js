// The radio in the middle of the dash: the factory one, and the owner's Alpine iLX-107 with wireless CarPlay.
// The Alpine's face is 178 x 100 mm, the standard double size, with a 7 inch screen. Where its buttons go follows a published
// review. The picture on the screen is our own drawing of a song playing, not a copy of anyone's screen or cover art.
const FACE = { wide: 178, tall: 100, screen: { wide: 152, tall: 91 } };
const PX = 8; // pixels for each mm
const SANS = '"Helvetica Neue", Arial, sans-serif';

const rounded = (c, x, y, w, h, r, fill) => {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
};
const write = (c, text, x, y, size, fill = '#fff', weight = 500, align = 'left') => {
  c.font = `${weight} ${size}px ${SANS}`;
  c.textAlign = align;
  c.fillStyle = fill;
  c.fillText(text, x, y);
};
const wedge = (c, x, y, size, fill) => {
  c.beginPath();
  c.moveTo(x - size * 0.5, y - size * 0.6);
  c.lineTo(x + size * 0.5, y);
  c.lineTo(x - size * 0.5, y + size * 0.6);
  c.fillStyle = fill;
  c.fill();
};
// three arcs over a dot
function wifi(c, x, y, size, color) {
  c.strokeStyle = c.fillStyle = color;
  c.lineWidth = size * 0.16;
  c.beginPath();
  c.arc(x, y, size * 0.12, 0, Math.PI * 2);
  c.fill();
  for (const r of [0.4, 0.7, 1]) {
    c.beginPath();
    c.arc(x, y, r * size, -Math.PI * 0.75, -Math.PI * 0.25);
    c.stroke();
  }
}
function phone(c, x, y) {
  c.strokeStyle = '#fff';
  c.lineWidth = 13;
  c.beginPath();
  c.arc(x + 20, y - 20, 42, Math.PI * 0.55, Math.PI * 0.95);
  c.stroke();
  for (const [a, b] of [
    [-22, -8],
    [14, 24],
  ])
    rounded(c, x + a - 9, y + b - 11, 20, 22, 7, '#fff');
}
function note(c, x, y) {
  c.fillStyle = c.strokeStyle = '#fff';
  c.lineWidth = 8;
  for (const dx of [-16, 20]) {
    c.beginPath();
    c.ellipse(x + dx - 7, y + 22, 11, 8, -0.3, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(x + dx, y + 22);
    c.lineTo(x + dx, y - 24);
    c.stroke();
  }
  c.fillRect(x - 20, y - 30, 44, 13);
}
function arrow(c, x, y) {
  c.beginPath();
  for (const [a, b] of [
    [0, -32],
    [24, 26],
    [0, 12],
    [-24, 26],
  ])
    c.lineTo(x + a, y + b);
  c.fillStyle = '#fff';
  c.fill();
}

function playing(c, w, h) {
  const ground = c.createLinearGradient(0, 0, w, h);
  ground.addColorStop(0, '#3d2a10');
  ground.addColorStop(1, '#0c1a1c');
  c.fillStyle = ground;
  c.fillRect(0, 0, w, h);
  // the bar down the side: the time, the wireless link and three apps
  c.fillStyle = 'rgba(0, 0, 0, 0.45)';
  c.fillRect(0, 0, 150, h);
  write(c, '9:41', 75, 62, 42, '#fff', 600, 'center');
  wifi(c, 75, 116, 30, '#fff');
  for (const [i, [color, icon]] of [
    ['#35b558', phone],
    ['#2f7de1', arrow],
    ['#e0405e', note],
  ].entries()) {
    rounded(c, 27, 158 + i * 128, 96, 96, 22, color);
    icon(c, 75, 206 + i * 128);
  }
  rounded(c, 38, h - 84, 74, 54, 14, 'rgba(255, 255, 255, 0.85)');
  write(c, 'Now Playing', 196, 66, 34, 'rgba(255, 255, 255, 0.75)');
  write(c, 'Wireless CarPlay', w - 40, 66, 34, 'rgba(255, 255, 255, 0.95)', 600, 'right');
  // a plain cover with sound waves on it
  rounded(c, 196, 118, 290, 290, 18, '#c98a1f');
  c.fillStyle = '#123034';
  for (let i = 0; i < 11; i++) {
    const tall = 50 + 170 * Math.abs(Math.sin(i * 1.9 + 0.6));
    c.fillRect(226 + i * 21.5, 263 - tall / 2, 12, tall);
  }
  write(c, 'Lebanese Blonde', 530, 226, 74, '#fff', 700);
  write(c, 'Thievery Corporation', 530, 304, 56, 'rgba(255, 255, 255, 0.8)');
  rounded(c, 196, 458, w - 240, 10, 5, 'rgba(255, 255, 255, 0.3)');
  rounded(c, 196, 458, (w - 240) * 0.38, 10, 5, '#fff');
  const mid = 196 + (w - 240) / 2;
  for (const s of [-1, 1])
    for (const d of [150, 184]) {
      c.save();
      c.translate(mid + s * d, 570);
      c.scale(s, 1);
      wedge(c, 0, 0, 40, '#fff');
      c.restore();
    }
  for (const s of [-1, 1]) rounded(c, mid + s * 22 - 10, 532, 20, 76, 5, '#fff'); // pause, because it is playing
}

function picture(THREE, mat) {
  const face = mat(0xffffff, 0.1, 0.25);
  if (typeof document === 'undefined') return face;
  const canvas = document.createElement('canvas'),
    [w, h] = [FACE.wide * PX, FACE.tall * PX],
    [sw, sh] = [FACE.screen.wide * PX, FACE.screen.tall * PX],
    low = h - 34;
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');
  c.fillStyle = '#08090a';
  c.fillRect(0, 0, w, h);
  write(c, 'ALPINE', w / 2, 26, 22, '#c9cdd0', 700, 'center');
  c.save();
  c.translate((w - sw) / 2, 36);
  c.beginPath();
  c.rect(0, 0, sw, sh);
  c.clip();
  playing(c, sw, sh);
  c.restore();
  // touch volume on the left, the Siri and screen buttons in the middle, touch seek on the right
  write(c, '−', 150, h - 16, 44, '#dfe3e6', 500, 'center');
  write(c, '+', 250, h - 16, 44, '#dfe3e6', 500, 'center');
  write(c, 'Siri', w / 2 - 70, h - 18, 30, '#dfe3e6', 500, 'center');
  rounded(c, w / 2 + 46, h - 42, 44, 26, 6, '#dfe3e6');
  for (const s of [-1, 1]) {
    c.save();
    c.translate(w - 200 + s * 50, low + 6);
    c.scale(s, 1);
    wedge(c, 0, 0, 24, '#dfe3e6');
    c.fillRect(12, -14, 5, 28);
    c.restore();
  }
  face.map = new THREE.CanvasTexture(canvas);
  face.map.colorSpace = THREE.SRGBColorSpace;
  face.map.anisotropy = 8;
  face.map.userData = { sharp: true };
  // the screen gives off its own light
  face.emissive = new THREE.Color(0xffffff);
  face.emissiveMap = face.map;
  face.emissiveIntensity = 0.55;
  return face;
}

// at(id) gives a group that lies on the middle of the dash, with its front toward the seats
export function buildRadio(THREE, { add, mat }, { deep, dark, screen, silver }, { named, plate, knob }, at) {
  const old = at('radio');
  named(plate(old, 212, 124, 6, deep, 0, 52, -28, 6), 'radio');
  plate(old, 124, 78, 3, screen, 0, 62, -33, 3);
  for (const s of [-1, 1]) {
    for (const y of [84, 62, 40]) plate(old, 30, 16, 5, dark, s * 84, y, -33, 4);
    knob(old, 10, 12, silver, s * 84, 12, -38, 24);
  }
  const now = at('radio-alpine');
  add(now, new THREE.BoxGeometry(212, 124, 6), deep, 0, 52, -28);
  add(now, new THREE.BoxGeometry(FACE.wide + 2, FACE.tall + 2, 5), dark, 0, 52, -33);
  const face = add(
    now,
    new THREE.PlaneGeometry(FACE.wide, FACE.tall).rotateY(Math.PI),
    picture(THREE, mat),
    0,
    52,
    -36,
  );
  named(face, 'face').userData.face = FACE;
}
