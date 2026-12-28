/** Draws a milestone as a picture, entirely on the device, then shares or downloads it. */
export async function shareCard(title: string, headline: string, amount: string | undefined, year: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This browser cannot make pictures.')

  const background = ctx.createLinearGradient(0, 0, 1080, 1350)
  background.addColorStop(0, '#6d2e8c')
  background.addColorStop(1, '#3f1656')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, 1080, 1350)
  ctx.fillStyle = 'rgba(224,102,154,0.35)'
  for (const [x, y, r] of [[960, 160, 260], [80, 1220, 300]]) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.textAlign = 'center'
  ctx.fillStyle = '#fff'

  /** Writes wrapped, centred text and returns the y below it. */
  function write(text: string, size: number, y: number, weight = 700) {
    ctx!.font = `${weight} ${size}px system-ui, sans-serif`
    let line = ''
    for (const word of text.split(' ')) {
      const next = line ? `${line} ${word}` : word
      if (line && ctx!.measureText(next).width > 920) {
        ctx!.fillText(line, 540, y)
        y += size * 1.25
        line = word
      } else line = next
    }
    ctx!.fillText(line, 540, y, 920)
    return y + size * 1.25
  }

  write('MEME', 54, 150, 800)
  let y = write(title.toUpperCase(), 44, 470, 600)
  y = write(headline, 82, y + 50, 800)
  if (amount) write(amount, 52, y + 50, 600)
  write(`${year} · Your Money. Understood.`, 36, 1270, 500)

  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'))
  if (!blob) throw new Error('Could not make the picture.')
  const file = new File([blob], `meme-milestone-${year}.png`, { type: 'image/png' })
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
  return 'Picture saved to your downloads.'
}
