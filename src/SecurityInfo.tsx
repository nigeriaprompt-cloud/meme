import { ITERATIONS, MIN_PASSCODE } from './vault'

const card = 'mt-4 rounded-3xl border border-lilac bg-white p-5'

const sections: [string, string[]][] = [
  ['Your statements stay on your device', [
    'MEME reads your file in your browser and saves it there. It is not uploaded to us or anyone else.',
    'All calculations and advice are done on your device. No outside AI service sees your figures.',
    'MEME never asks for your bank login, PIN or card details.',
  ]],
  ['Turn on a passcode to encrypt', [
    'The passcode is off until you set one under More. Without it, your data is saved unencrypted in this browser.',
    `With it on, your profiles and transactions are encrypted with AES-256. The key is made from your passcode (at least ${MIN_PASSCODE} characters) using ${ITERATIONS.toLocaleString('en')} rounds of PBKDF2.`,
    'MEME locks when reloaded and after 5 minutes without use.',
    'We cannot recover a forgotten passcode. Keep a backup.',
  ]],
  ['You stay in control', [
    'Delete one file, one profile or everything at any time.',
    'Backup files are encrypted with a password you choose.',
    'Clearing your browser data also removes your MEME data.',
  ]],
  ['What MEME cannot protect you from', [
    'Someone using your unlocked phone or computer, or harmful apps and browser extensions on it.',
    'PDF reports you save are not encrypted. Share them with care.',
    'Our web host, Vercel, can see that your device visited the site, like any website host, but your statements are not sent to it.',
  ]],
]

export default function SecurityInfo() {
  return (
    <>
      <a href="#home" className="mt-2 inline-block py-2 font-medium text-plum">← Back to Home</a>
      {sections.map(([title, points]) => (
        <section key={title} className={card}>
          <h2 className="text-lg font-semibold">{title}</h2>
          <ul className="mt-2 list-disc space-y-2 pl-5 text-sm">
            {points.map((p) => <li key={p}>{p}</li>)}
          </ul>
        </section>
      ))}
      <a href="#more" className="mt-4 block rounded-xl bg-plum py-3 text-center font-semibold text-white">Passcode settings</a>
    </>
  )
}
