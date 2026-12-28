/** Draws one story as a 9:16 picture, the shape of a WhatsApp status, entirely on the device. */
export interface StoryPicture {
  label: string
  big: string
  note: string
  emoji: string
}

/** Background colours, dark enough for white text. Used on screen and in the picture. */
export const THEMES = [
  ['#6d2e8c', '#2a0f3d'], ['#a8285a', '#3d0f27'], ['#0f6b57', '#052821'],
  ['#9a4a0f', '#361904'], ['#2f3f9e', '#10153a'], ['#4a2458', '#1c0f24'],
]
export const theme = (index: number) => THEMES[index % THEMES.length]

const W = 1080
const H = 1920

export async function shareStory(story: StoryPicture, index: number, year: number) {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This browser cannot make pictures.')

  const [top, bottom] = theme(index)
  const background = ctx.createLinearGradient(0, 0, W * 0.4, H)
  background.addColorStop(0, top)
  background.addColorStop(1, bottom)
  ctx.fillStyle = background
  ctx.fillRect(0, 0, W, H)

  // The same circles and rings as on screen.
  ctx.fillStyle = 'rgba(255,255,255,0.09)'
  for (const [x, y, r] of [[1000, 250, 330], [40, 1650, 380]]) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'
  ctx.lineWidth = 36
  for (const [x, y, r] of [[60, 420, 130], [980, 1430, 170]]) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.stroke()
  }

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#fff'
  const font = (size: number, weight: number) => `${weight} ${size}px system-ui, sans-serif`

  /** Wraps the text, shrinking it until the longest word fits. */
  function lines(text: string, size: number, weight: number) {
    const words = text.split(' ')
    ctx!.font = font(size, weight)
    while (size > 30 && Math.max(...words.map((w) => ctx!.measureText(w).width)) > 900) {
      size -= 4
      ctx!.font = font(size, weight)
    }
    const out: string[] = []
    for (const word of words) {
      const next = out.length ? `${out[out.length - 1]} ${word}` : word
      if (out.length && ctx!.measureText(next).width <= 900) out[out.length - 1] = next
      else out.push(word)
    }
    return { out, size, weight }
  }

  const blocks = [
    lines(story.emoji, 220, 400),
    lines(story.label, 52, 600),
    lines(story.big, 140, 800),
    ...(story.note ? [lines(story.note, 48, 400)] : []),
  ]
  const gap = 56
  const height = blocks.reduce((s, b) => s + b.out.length * b.size * 1.2 + gap, -gap)
  let y = (H - height) / 2
  for (const b of blocks) {
    ctx.font = font(b.size, b.weight)
    for (const line of b.out) {
      ctx.fillText(line, W / 2, y + b.size * 0.6)
      y += b.size * 1.2
    }
    y += gap
  }
  ctx.font = font(60, 800)
  ctx.fillText('MEME', W / 2, 140)
  ctx.font = font(36, 500)
  ctx.fillText(`${year} · Your Money. Understood.`, W / 2, H - 120)

  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'))
  if (!blob) throw new Error('Could not make the picture.')
  const file = new File([blob], `meme-story-${year}.png`, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'Shared.'
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return ''
    }
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
  return 'Picture saved. Add it to your status from your gallery.'
}
