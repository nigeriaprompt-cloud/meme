import { useEffect, useRef, useState, type ReactNode } from 'react'
import MusicButton from './MusicButton'
import { shareStory, theme, type StoryPicture } from './storyImage'

export interface StoryItem extends StoryPicture {
  id: string
  /** The picture that gets shared, when it differs from the screen. */
  shared?: StoryPicture
  action?: ReactNode
}

const bigSize = (text: string) =>
  text.length <= 8 ? 'text-6xl' : text.length <= 12 ? 'text-5xl' : text.length <= 22 ? 'text-4xl' : 'text-3xl'

/**
 * A full-screen story, like a WhatsApp status: it moves on by itself, tap the left or right side
 * to move, hold to pause. With reduced motion it waits for a tap.
 */
export default function Story({ items, year, start = 0, onClose, controls }: {
  items: StoryItem[]
  year: number
  start?: number
  onClose: () => void
  controls?: ReactNode
}) {
  const [at, setAt] = useState(start)
  const [paused, setPaused] = useState(false)
  const [held, setHeld] = useState(false)
  const [note, setNote] = useState('')
  const pressed = useRef(0)
  const index = Math.min(at, items.length - 1)
  const item = items[index]
  const last = index === items.length - 1
  const [top, bottom] = theme(index)

  const go = (to: number) => {
    setNote('')
    setAt(Math.max(0, Math.min(to, items.length - 1)))
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(index + 1)
      if (e.key === 'ArrowLeft') go(index - 1)
      if (e.key === 'Escape') onClose()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  async function share() {
    setPaused(true)
    try {
      setNote(await shareStory(item.shared ?? item, index, year))
    } catch (error) {
      setNote(error instanceof Error ? error.message : 'Could not share.')
    }
  }

  // A long press only pauses; a short one moves.
  const press = {
    onPointerDown: () => { pressed.current = Date.now(); setHeld(true) },
    onPointerUp: () => setHeld(false),
    onPointerLeave: () => setHeld(false),
    onPointerCancel: () => setHeld(false),
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
  }
  const tap = (to: number) => () => {
    const long = pressed.current && Date.now() - pressed.current > 350
    pressed.current = 0
    if (!long) go(to)
  }
  const zone = 'absolute inset-y-0 cursor-pointer select-none'

  return (
    <div style={{ background: `linear-gradient(170deg, ${top}, ${bottom})` }}
      className="fixed inset-0 z-30 flex flex-col overflow-y-auto px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] text-white transition-colors">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <span className="absolute -top-20 -right-24 size-64 rounded-full bg-white/10" />
        <span className="absolute -bottom-24 -left-28 size-72 rounded-full bg-white/10" />
        <span className="absolute top-32 -left-10 size-24 rounded-full border-[10px] border-white/15" />
        <span className="absolute right-[-2rem] bottom-40 size-32 rounded-full border-[10px] border-white/15" />
      </div>
      <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col">
        <div aria-hidden="true" className="flex gap-1">
          {items.map((s, i) => (
            <span key={s.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
              {i <= index && (
                <span onAnimationEnd={() => i === index && !last && go(index + 1)}
                  style={{ animationPlayState: paused || held ? 'paused' : 'running' }}
                  className={`block h-full origin-left bg-white ${i === index ? 'animate-story' : ''}`} />
              )}
            </span>
          ))}
        </div>
        <div className="flex items-center gap-2 py-2">
          <p className="mr-auto font-display font-bold tracking-[0.2em]">MEME</p>
          <button type="button" aria-pressed={paused} aria-label="Pause story" onClick={() => setPaused(!paused)}
            className="size-11 rounded-full bg-black/30 motion-reduce:hidden">{paused ? '▶' : '❚❚'}</button>
          <MusicButton />
          <button type="button" autoFocus aria-label="Close" onClick={onClose} className="size-11 rounded-full bg-black/30 text-xl">✕</button>
        </div>

        <div className="relative flex min-h-80 flex-1 flex-col justify-center">
          <div key={item.id} aria-live="polite" className="py-4 text-center">
            <p aria-hidden="true" className="animate-pop text-7xl">{item.emoji}</p>
            <p className="mt-5 animate-rise text-sm font-semibold tracking-widest uppercase [animation-delay:80ms]">{item.label}</p>
            <p className={`mt-4 animate-rise font-display font-bold break-words [animation-delay:160ms] ${bigSize(item.big)}`}>{item.big}</p>
            {item.note && <p className="mx-auto mt-4 max-w-xs animate-rise text-lg [animation-delay:240ms]">{item.note}</p>}
          </div>
          <button type="button" aria-label="Back" disabled={index === 0} onClick={tap(index - 1)} {...press} className={`${zone} left-0 w-1/3`} />
          <button type="button" aria-label={last ? 'Play again' : 'Next'} onClick={tap(last ? 0 : index + 1)} {...press} className={`${zone} right-0 w-2/3`} />
        </div>

        <div className="flex flex-col items-center gap-2 text-center">
          {item.action}
          {controls}
          <p role="status" className="text-sm font-medium">{note}</p>
          <button type="button" onClick={share} className="w-full rounded-full bg-white py-3 font-semibold text-plum">
            Share to status
          </button>
        </div>
      </div>
    </div>
  )
}
