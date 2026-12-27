/**
 * Background music, on unless the person has turned it off. Browsers only allow sound after
 * a tap or key press, so it starts with the first one.
 */
import { LOOP, STEP, step } from './theme'

const KEY = 'meme-music-off'
const AHEAD = 0.3 // seconds of music queued in advance

let wanted = readWanted()
let context: AudioContext | undefined
let timer: number | undefined
const listeners = new Set<() => void>()

function readWanted() {
  try {
    return localStorage.getItem(KEY) !== '1'
  } catch {
    return true
  }
}

export const isOn = () => wanted

export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function start() {
  if (context || typeof AudioContext === 'undefined') return
  const ctx = new AudioContext()
  const out = ctx.createDynamicsCompressor() // keeps the peaks comfortable
  const volume = ctx.createGain()
  volume.gain.value = 0.6
  out.connect(volume).connect(ctx.destination)
  context = ctx
  let next = ctx.currentTime + 0.05
  let index = 0
  timer = window.setInterval(() => {
    next = Math.max(next, ctx.currentTime) // never try to catch up on missed notes
    while (next < ctx.currentTime + AHEAD) {
      step(ctx, out, index, next)
      index = (index + 1) % LOOP
      next += STEP
    }
  }, 50)
}

function stop() {
  window.clearInterval(timer)
  void context?.close()
  context = undefined
}

function wake() {
  if (!wanted || document.hidden) return
  start()
  if (context && context.state !== 'running') void context.resume()
}

export function toggleMusic() {
  // Still waiting for permission to make sound: this tap starts it instead of turning it off.
  if (wanted && context?.state !== 'running') return wake()
  wanted = !wanted
  if (wanted) wake()
  else stop()
  try {
    localStorage.setItem(KEY, wanted ? '0' : '1')
  } catch {
    // The choice then lasts until the page is reloaded.
  }
  listeners.forEach((l) => l())
}

export function initMusic() {
  wake() // works at once where the browser already allows sound
  const onGesture = (e: Event) => {
    // The music button handles its own taps.
    if (!(e.target instanceof Element && e.target.closest('[data-music]'))) wake()
  }
  for (const type of ['pointerup', 'touchend', 'keydown']) addEventListener(type, onGesture, { capture: true, passive: true })
  // Stay quiet while the app is in the background.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void context?.suspend()
    else wake()
  })
}
