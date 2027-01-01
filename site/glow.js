// glow.js: how much light a material gives off by itself. stage.js asks on every frame, because a picked part turns orange.
// dark marks what glows in the dark: nothing by day, and full strength in a dark room.
export const shineOf = (material) => {
  const c = material.emissive;
  if (!c || c.r + c.g + c.b === 0 || !material.emissiveIntensity) return null;
  return { color: c.clone(), strength: material.emissiveIntensity, dark: !!material.userData.glow };
};
// mix is how far the color goes toward the orange of a picked part
export const emits = (own, hot, dark) => {
  if (!own) return { mix: 1, strength: hot * 0.1 };
  const strength = own.strength * (own.dark ? dark : 1);
  return { mix: hot, strength: strength * (1 - hot) + 0.1 * hot };
};
