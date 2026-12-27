/** Draws a milestone as a picture on this device, then shares or downloads it. */
export async function shareCard(title: string, detail: string, name: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const c = canvas.getContext('2d')
  if (!c) throw new Error('This browser cannot draw pictures.')
  const fill = c.createLinearGradient(0, 0, 1080, 1350)
  fill.addColorStop(0, '#6d2e8c')
  fill.addColorStop(1, '#2a1b2e')
  c.fillStyle = fill
  c.fillRect(0, 0, 1080, 1350)
  c.strokeStyle = 'rgba(255,255,255,0.12)'
  c.lineWidth = 46
  for (const [x, y, r] of [[930, 190, 230], [80, 1180, 280]]) {
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.stroke()
  }
  c.textAlign = 'center'
  c.fillStyle = '#ffffff'

  // Draws text centred, wrapping and shrinking so that nothing runs off the picture.
  const write = (text: string, y: number, size: number, weight: string) => {
    c.font = `${weight} ${size}px Georgia, serif`
    while (size > 24 && text.split(' ').some((w) => c.measureText(w).width > 920)) c.font = `${weight} ${(size -= 4)}px Georgia, serif`
    let line = ''
    for (const word of text.split(' ')) {
      const next = line ? `${line} ${word}` : word
      if (line && c.measureText(next).width > 920) {
        c.fillText(line, 540, y)
        y += size * 1.2
        line = word
      } else line = next
    }
    c.fillText(line, 540, y)
    return y + size * 1.2
  }

  write('MEME', 180, 52, 'bold')
  if (name) write(name, 290, 46, 'normal')
  const after = write(title, 560, 100, 'bold')
  write(detail, after + 50, 48, 'normal')
  write('My financial milestone', 1260, 36, 'normal')

  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'))
  if (!blob) throw new Error('The picture could not be made.')
  const file = new File([blob], 'meme-milestone.png', { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return 'cancelled'
    }
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
  return 'saved'
}
