// homepage.js: the home page. Search and repairs come first. Everything you can do to the truck is one button away, in Explore.
// app.js makes the buttons, and homepage.css lays them out.

// the repairs listed on the home page; the rest are one tap away
export const POPULAR = ['oil-change', 'alternator', 'center-bearing'];

// on a phone, which headings of the menu each button opens
export const TRAYS = { Open: ['Open'], Look: ['Angles'], Gear: ['Gear'], More: ['Take off', 'Try it'] };

// where the camera puts the truck when words cover some of the screen. Edges are in pixels; side and drop are shares of the screen.
export function room({ left, right, top, bottom }, w, h) {
  const across = Math.max(1, w - left - right),
    down = Math.max(1, h - top - bottom);
  return {
    side: (left - right) / 2 / w,
    drop: (bottom - top) / 2 / h,
    // as close as the width or the height allows, whichever runs out first
    far: Math.max((0.74 * h) / down, ((w <= 760 ? 1.1 : 1.35) * h) / across),
  };
}

// The pages behind this one, for the back button. was is the page being left and now is the page being opened.
export function trail(behind, was, now) {
  if (now === 'home') return [];
  if (now === behind.at(-1)) return behind.slice(0, -1);
  const typing = was.startsWith('find/') && now.startsWith('find/'); // a search changes with every letter
  return was === 'home' || was === now || typing ? behind : [...behind, was];
}
