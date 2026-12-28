/** Recognises which bank a statement came from, using only its file name, sheet names and title lines. */
import { titles } from './moniepoint'
import type { Cell } from './parse'

const NAMES: [string, RegExp][] = [
  ['GTBank', /\bgt ?bank\b|\bgtco\b|guaranty trust/], ['UBA', /\buba\b|united bank for africa/],
  ['Access Bank', /\baccess bank\b/], ['Zenith Bank', /\bzenith bank\b/], ['First Bank', /\bfirst ?bank\b/],
  ['Fidelity Bank', /\bfidelity bank\b/], ['FCMB', /\bfcmb\b|first city monument/], ['Stanbic IBTC', /\bstanbic\b/],
  ['Sterling Bank', /\bsterling bank\b/], ['Union Bank', /\bunion bank\b/], ['Wema / ALAT', /\bwema\b|\balat\b/],
  ['Polaris Bank', /\bpolaris\b/], ['Ecobank', /\becobank\b/], ['Keystone Bank', /\bkeystone bank\b/],
  ['Providus Bank', /\bprovidus\b/], ['Jaiz Bank', /\bjaiz\b/],
]

export function bankName(sections: { name: string; rows: Cell[][] }[], fileName: string) {
  const text = titles(sections, fileName)
  return NAMES.find(([, re]) => re.test(text))?.[0]
}
