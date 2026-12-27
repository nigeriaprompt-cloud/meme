/**
 * The adventure theme: D minor, 138 beats a minute, eight bars that loop for ever.
 * step() schedules one sixteenth note, so it can play live or be rendered to a file.
 */
export const STEP = 60 / 138 / 4 // seconds per sixteenth
export const LOOP = 8 * 16

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
// Dm, Dm, Bb, C, Dm, F, Gm, A (MIDI note numbers: bass root, then the chord)
const CHORDS = [
  [38, 62, 65, 69], [38, 62, 65, 69], [34, 62, 65, 70], [36, 64, 67, 72],
  [38, 62, 65, 69], [41, 65, 69, 72], [43, 62, 67, 70], [33, 61, 64, 69],
]
// Lead melody per bar as [step, note, length in steps]
const TUNE: [number, number, number][][] = [
  [[0, 74, 6], [6, 69, 2], [8, 74, 4], [12, 76, 4]], [[0, 77, 10], [12, 76, 2], [14, 74, 2]],
  [[0, 77, 6], [6, 74, 2], [8, 77, 4], [12, 79, 4]], [[0, 79, 8], [8, 76, 4], [12, 72, 4]],
  [[0, 74, 6], [6, 69, 2], [8, 74, 4], [12, 77, 4]], [[0, 81, 10], [12, 79, 2], [14, 77, 2]],
  [[0, 79, 4], [4, 82, 4], [8, 81, 4], [12, 79, 4]], [[0, 81, 8], [8, 85, 4], [12, 76, 4]],
]

function tone(ctx: BaseAudioContext, out: AudioNode, type: OscillatorType, from: number, start: number, length: number, volume: number, to = from) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, start)
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, start + length)
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(volume, start + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.001, start + length)
  osc.connect(gain).connect(out)
  osc.start(start)
  osc.stop(start + length)
}

const noises = new WeakMap<BaseAudioContext, AudioBuffer>()

/** A short burst of hiss: cymbal or snare, depending on the filter. */
function hiss(ctx: BaseAudioContext, out: AudioNode, start: number, length: number, volume: number, above: number) {
  let buffer = noises.get(ctx)
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    noises.set(ctx, buffer)
  }
  const source = ctx.createBufferSource()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  source.buffer = buffer
  filter.type = 'highpass'
  filter.frequency.value = above
  gain.gain.setValueAtTime(volume, start)
  gain.gain.exponentialRampToValueAtTime(0.001, start + length)
  source.connect(filter).connect(gain).connect(out)
  source.start(start)
  source.stop(start + length)
}

export function step(ctx: BaseAudioContext, out: AudioNode, index: number, time: number) {
  const bar = Math.floor(index / 16) % 8
  const at = index % 16
  const [root, ...chord] = CHORDS[bar]
  // Galloping bass
  if (at % 4 !== 1) tone(ctx, out, 'sawtooth', hz(root + (at === 14 ? 12 : 0)), time, STEP * 0.9, at % 4 === 0 ? 0.11 : 0.065)
  // Big drum, snare and cymbal
  if (at === 0 || at === 6 || at === 8 || (bar === 7 && at > 11)) tone(ctx, out, 'sine', 130, time, 0.22, 0.45, 42)
  if (at === 4 || at === 12) hiss(ctx, out, time, 0.14, 0.14, 1500)
  if (at % 2 === 0) hiss(ctx, out, time, 0.04, at % 4 === 2 ? 0.07 : 0.035, 7000)
  // Short string stabs
  if (at % 3 === 0) chord.forEach((n) => tone(ctx, out, 'triangle', hz(n), time, STEP * 1.6, 0.04))
  for (const [s, note, length] of TUNE[bar]) {
    if (s !== at) continue
    tone(ctx, out, 'square', hz(note), time, STEP * length, 0.05)
    tone(ctx, out, 'sawtooth', hz(note - 12) * 1.003, time, STEP * length, 0.04)
  }
}
