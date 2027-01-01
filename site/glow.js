// glow.js: how much light a material gives off by itself. stage.js asks on every frame, because a picked part turns orange.
// dark marks what glows in the dark: nothing by day, and full strength in a dark room.
export const shineOf = (material) => {
  const c = material.emissive;
  if (!c || c.r + c.g + c.b === 0 || !material.emissiveIntensity) return null;
  return { color: c.clone(), strength: material.emissiveIntensity, dark: !!material.userData.glow };
};
// mix is how far the color goes toward the orange of a picked part, and keep is how much of the material's own color is left:
// in the dark, what glows shows its glow and not the lamps on it
export const emits = (own, hot, dark) => {
  if (!own) return { mix: 1, strength: hot * 0.1, keep: 1 };
  const strength = own.strength * (own.dark ? dark : 1);
  return { mix: hot, strength: strength * (1 - hot) + 0.1 * hot, keep: own.dark ? 1 - 0.85 * dark * (1 - hot) : 1 };
};
