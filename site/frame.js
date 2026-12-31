// frame.js: where the camera looks, and from how far, so a box of parts fills the picture. In meters.
const FAR = 13;

export function frameOf({ min, max }) {
  const size = Math.hypot(max.x - min.x, max.y - min.y, max.z - min.z);
  return {
    x: (min.x + max.x) / 2,
    y: (min.y + max.y) / 2,
    z: (min.z + max.z) / 2,
    r: Math.min(FAR, Math.max(0.6, size * 2.35)),
  };
}
