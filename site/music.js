// music.js: plays song.js with sounds the browser makes itself. It starts only from a press, and it stops when the page is hidden.
import { song } from './song.js';

const pitch = (midi) => 440 * 2 ** ((midi - 69) / 12);

// the instruments, and the room they play in
export function band(ctx, out) {
  const room = ctx.createConvolver(),
    wet = ctx.createGain(),
    hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate),
    tail = ctx.createBuffer(2, ctx.sampleRate * 1.8, ctx.sampleRate);
  const noise = hiss.getChannelData(0);
  for (let i = 0; i < noise.length; i++) noise[i] = Math.random() * 2 - 1;
  for (const c of [0, 1]) {
    const d = tail.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  }
  room.buffer = tail;
  wet.gain.value = 0.3;
  room.connect(wet).connect(out);
  // a note that comes up in `up` seconds, falls to `hold` of itself, and is gone at the end
  const voice = (at, long, loud, { up, hold, cut, send }) => {
    const level = ctx.createGain(),
      soft = ctx.createBiquadFilter(),
      end = at + long;
    soft.type = 'lowpass';
    soft.frequency.value = cut;
    level.gain.setValueAtTime(0, at);
    level.gain.linearRampToValueAtTime(loud, at + up);
    level.gain.setTargetAtTime(loud * hold, at + up, long / 3);
    level.gain.setTargetAtTime(0, end, 0.09);
    soft.connect(level).connect(out);
    if (send) level.connect(room);
    return { into: soft, end: end + 0.6 };
  };
  const tone = (type, hz, at, v, amount = 1) => {
    const o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = type;
    o.frequency.value = hz;
    g.gain.value = amount;
    o.connect(g).connect(v.into);
    o.start(at);
    o.stop(v.end);
    return o;
  };
  const PLAY = {
    bass(at, long, loud, midi) {
      const v = voice(at, long, loud * 0.34, { up: 0.02, hold: 0.5, cut: 420 });
      tone('triangle', pitch(midi), at, v);
    },
    // an electric piano: a soft tone with a little bell at the front
    keys(at, long, loud, midi) {
      const v = voice(at, long, loud * 0.15, { up: 0.012, hold: 0.25, cut: 2200, send: true });
      tone('sine', pitch(midi), at, v);
      tone('triangle', pitch(midi) * 1.003, at, v, 0.4);
      const bell = voice(at, 0.25, loud * 0.02, { up: 0.004, hold: 0.05, cut: 6000, send: true });
      tone('sine', pitch(midi) * 4, at, bell);
    },
    // breathy, and it starts to waver once the note is held
    lead(at, long, loud, midi) {
      const v = voice(at, long, loud * 0.2, { up: 0.09, hold: 0.75, cut: 1500, send: true }),
        o = tone('sawtooth', pitch(midi), at, v, 0.55),
        waver = ctx.createOscillator(),
        deep = ctx.createGain();
      tone('sine', pitch(midi), at, v, 0.6);
      waver.frequency.value = 5;
      deep.gain.setValueAtTime(0, at);
      deep.gain.linearRampToValueAtTime(pitch(midi) * 0.008, at + Math.min(long, 0.9));
      waver.connect(deep).connect(o.frequency);
      waver.start(at);
      waver.stop(v.end);
    },
    kick(at, _, loud) {
      const v = voice(at, 0.16, loud * 0.4, { up: 0.004, hold: 0.1, cut: 300 }),
        o = tone('sine', 90, at, v);
      o.frequency.setValueAtTime(95, at);
      o.frequency.exponentialRampToValueAtTime(44, at + 0.12);
    },
    brush(at, long, loud) {
      const v = voice(at, long * 0.3, loud * 0.045, { up: 0.015, hold: 0.2, cut: 7000, send: true }),
        s = ctx.createBufferSource(),
        high = ctx.createBiquadFilter();
      s.buffer = hiss;
      s.loop = true;
      high.type = 'highpass';
      high.frequency.value = 2200;
      s.connect(high).connect(v.into);
      s.start(at, (at * 7.3) % 1);
      s.stop(v.end);
    },
  };
  return (note, at, beat) => PLAY[note.voice](at, note.long * beat, note.loud, note.midi);
}

export function buildMusic() {
  const { beat, beats, notes } = song();
  let now = null;
  const hush = () => {
    if (!now) return;
    if (document.hidden) now.ctx.suspend();
    else now.ctx.resume();
  };
  document.addEventListener('visibilitychange', hush);
  return {
    isOn: () => !!now,
    start() {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (now || !Context) return;
      const ctx = new Context(),
        out = ctx.createGain(),
        limit = ctx.createDynamicsCompressor();
      out.gain.setValueAtTime(0, ctx.currentTime);
      out.gain.linearRampToValueAtTime(0.8, ctx.currentTime + 2.5);
      out.connect(limit).connect(ctx.destination);
      const play = band(ctx, out),
        from = ctx.currentTime + 0.3;
      let next = 0; // counts on through every time around
      // a short way ahead at a time, so stopping leaves little behind
      const ahead = () => {
        for (;;) {
          const note = notes[next % notes.length],
            at = from + (note.at + Math.floor(next / notes.length) * beats) * beat;
          if (at > ctx.currentTime + 1.5) return;
          play(note, Math.max(at, ctx.currentTime), beat);
          next++;
        }
      };
      ahead();
      now = { ctx, out, timer: setInterval(ahead, 400) };
      hush();
    },
    stop() {
      if (!now) return;
      const { ctx, out, timer } = now;
      now = null;
      clearInterval(timer);
      out.gain.cancelScheduledValues(ctx.currentTime);
      out.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
      setTimeout(() => ctx.close(), 1200);
    },
  };
}
