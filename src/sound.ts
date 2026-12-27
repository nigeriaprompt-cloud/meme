/** Soft background music made by the browser, so there is no file to download. Off until tapped. */
const CHORDS = [ // frequencies in Hz: Cmaj7, Am7, Fmaj7, G6
  [130.81, 196, 246.94, 329.63], [110, 164.81, 196, 261.63],
  [87.31, 174.61, 220, 329.63], [98, 196, 246.94, 329.63],
]
const BAR = 6 // seconds per chord

let context: AudioContext | undefined
let timer: number | undefined
const listeners = new Set<() => void>()

export const isPlaying = () => !!context

export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function note(ctx: AudioContext, frequency: number, start: number, length: number, volume: number) {
  const tone = ctx.createOscillator()
  const gain = ctx.createGain()
  tone.frequency.value = frequency
  gain.gain.setValueAtTime(0, start)
  gain.gain.linearRampToValueAtTime(volume, start + length * 0.3)
  gain.gain.linearRampToValueAtTime(0, start + length)
  tone.connect(gain).connect(ctx.destination)
  tone.start(start)
  tone.stop(start + length)
}

function play() {
  const ctx = new AudioContext()
  context = ctx
  let next = ctx.currentTime + 0.05
  let bar = 0
  const schedule = () => {
    // Queue a little ahead, so a busy or slowed timer leaves no gap.
    while (next < ctx.currentTime + BAR) {
      const chord = CHORDS[bar++ % CHORDS.length]
      chord.forEach((f) => note(ctx, f, next, BAR + 1.5, 0.035))
      chord.slice(1).forEach((f, i) => note(ctx, f * 2, next + 1 + i * 1.4, 2.2, 0.02))
      next += BAR
    }
  }
  schedule()
  timer = window.setInterval(schedule, 1000)
}

function stop() {
  window.clearInterval(timer)
  void context?.close()
  context = undefined
}

export function toggleMusic() {
  if (context) stop()
  else play()
  listeners.forEach((l) => l())
}

// Stay quiet while the app is in the background.
document.addEventListener('visibilitychange', () => {
  if (context) void (document.hidden ? context.suspend() : context.resume())
})
