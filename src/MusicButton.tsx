import { useSyncExternalStore } from 'react'
import { isOn, subscribe, toggleMusic } from './sound'

export default function MusicButton({ className = '' }: { className?: string }) {
  const playing = useSyncExternalStore(subscribe, isOn)
  return (
    <button type="button" data-music onClick={toggleMusic} aria-pressed={playing} aria-label="Background music"
      title={playing ? 'Stop music' : 'Play music'}
      className={`flex size-11 items-center justify-center rounded-full border border-plum/15 shadow-md print:hidden ${playing ? 'bg-plum text-white' : 'bg-white text-plum'} ${className}`}>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 18V5l11-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zm11-2a3 3 0 11-6 0 3 3 0 016 0z" />
        {!playing && <path d="M3 3l18 18" />}
      </svg>
    </button>
  )
}
