// homepage.js: the simpler home page, shown for now only at ?home=new. Search and repairs come first. Everything you can do to the
// truck is one button away, in Explore. app.js makes the buttons, and homepage.css lays them out.
export const asked = (search) => new URLSearchParams(search).get('home') === 'new';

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
