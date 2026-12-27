/** The person's choice to pause the background. Storage can fail, so it is optional. */
const KEY = 'meme-still'

export function isStill() {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export function setStill(still: boolean) {
  document.documentElement.toggleAttribute('data-still', still)
  try {
    localStorage.setItem(KEY, still ? '1' : '0')
  } catch {
    // The choice then lasts until the page is reloaded.
  }
}
