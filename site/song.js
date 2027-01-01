// song.js: the slow tune for the evening in the back, as a list of notes. It was written for this page, and no recording is used.
// Times are in beats, and midi is the pitch: 60 is middle C.
const CHORDS = [
  [41, [57, 60, 64, 67]], // F
  [40, [55, 59, 62, 67]], // E minor
  [38, [53, 57, 60, 64]], // D minor
  [43, [53, 57, 60, 64]], // G
  [41, [57, 60, 64, 67]], // F
  [40, [55, 59, 62, 67]], // E minor
  [45, [55, 59, 60, 64]], // A minor
  [45, [55, 60, 62, 64]], // A minor, held open to lead back to the start
];
// [beat, how long, pitch]
const LEAD = [
  [5.5, 0.5, 71],
  [6, 1.5, 74],
  [7.5, 0.5, 72],
  [8, 3, 69],
  [13, 0.5, 67],
  [13.5, 0.5, 69],
  [14, 1.75, 72],
  [18.5, 0.5, 76],
  [19, 0.5, 74],
  [19.5, 0.5, 72],
  [20, 2.5, 71],
  [23, 0.5, 67],
  [23.5, 0.5, 69],
  [24, 3.5, 72],
  [29, 0.5, 74],
  [29.5, 0.5, 72],
  [30, 1.9, 69],
];
export function song() {
  const notes = [];
  const play = (voice, at, long, loud, midi) => notes.push({ voice, at, long, loud, midi });
  CHORDS.forEach(([root, chord], bar) => {
    const b = bar * 4;
    play('bass', b, 1.6, 0.9, root);
    play('bass', b + 2.5, 1.2, 0.6, root + (bar % 2 ? 0 : 12));
    for (const [i, midi] of chord.entries()) {
      play('keys', b + i * 0.03, 2.3, 0.5, midi); // rolled a little, like a hand would
      play('keys', b + 2.5 + i * 0.02, 1.3, 0.34, midi);
    }
    for (const beat of [0, 2.5]) play('kick', b + beat, 0.4, beat ? 0.5 : 0.8);
    for (const beat of [1, 3]) play('brush', b + beat, 0.5, 0.7);
    for (let i = 0; i < 8; i++) play('brush', b + i / 2 + (i % 2 ? 0.08 : 0), 0.12, i % 2 ? 0.2 : 0.28);
  });
  for (const [at, long, midi] of LEAD) play('lead', at, long, 0.5, midi);
  return { beat: 60 / 66, beats: CHORDS.length * 4, notes: notes.sort((a, b) => a.at - b.at) };
}
