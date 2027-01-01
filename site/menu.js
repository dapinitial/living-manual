// menu.js: the headings of the menu beside the truck. app.js makes the buttons.
export const HEADINGS = ['Angles', 'Open', 'Take off', 'Gear', 'Try it'];
// under is { heading: [{ on(), ... }] }
export function sections(under) {
  for (const name of Object.keys(under)) if (!HEADINGS.includes(name)) throw Error(`no heading named ${name}`);
  return HEADINGS.filter((name) => under[name]?.length).map((name) => ({
    name,
    items: under[name],
    on: under[name].filter((i) => i.on?.()).length,
  }));
}
// which heading is open after a press. With nothing pressed, an open heading that is gone becomes the first one.
export const turnTo = (now, pressed, names) => {
  if (pressed) return pressed === now ? '' : pressed;
  return !now || names.includes(now) ? now : names[0];
};
