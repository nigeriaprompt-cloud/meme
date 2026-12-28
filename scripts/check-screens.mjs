// Opens the built app at phone size with the invented samples and checks every screen.
// Runs in GitHub Actions (.github/workflows/check.yml).
import AxeBuilder from '@axe-core/playwright'
import { chromium } from 'playwright'

const base = 'http://localhost:4173/'
const problems = []
const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, reducedMotion: 'reduce' })
let page = await context.newPage()
page.setDefaultTimeout(15_000)
page.on('pageerror', (e) => problems.push(`page error: ${e.message}`))
page.on('console', (m) => m.type() === 'error' && problems.push(`console error: ${m.text()}`))
page.on('request', (r) => {
  if (!r.url().startsWith(base) && !/^(data|blob):/.test(r.url())) problems.push(`outside request: ${r.url()}`)
})
page.on('dialog', (d) => d.accept())

async function check(name) {
  await page.waitForTimeout(400)
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  if (wide > 0) problems.push(`${name}: page scrolls sideways by ${wide}px`)
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('button, select, summary, input:not([type=file])')]
      .map((el) => ({ el, box: (el.type === 'checkbox' || el.type === 'radio' ? el.closest('label') ?? el : el).getBoundingClientRect() }))
      .filter(({ el, box }) => box.width > 1 && box.height > 1 && !el.classList.contains('sr-only') && (box.width < 24 || box.height < 24))
      .map(({ el, box }) => `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent).trim().slice(0, 30)}" ${Math.round(box.width)}x${Math.round(box.height)}`))
  if (small.length) problems.push(`${name}: ${small.length} small tap targets, e.g. ${small[0]}`)
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  for (const v of violations) {
    problems.push(`${name}: ${v.id} (${v.nodes.length}) ${v.nodes[0].target.join(' ')} | ${v.nodes[0].failureSummary.replace(/\s+/g, ' ').slice(0, 200)}`)
  }
  console.log(`checked ${name}`)
}

const go = async (hash) => {
  await page.goto(`${base}#${hash}`)
  await page.locator('main').waitFor()
}

async function importSample(file, label) {
  await go('upload')
  await page.locator('input[type=file]').setInputFiles(`public/samples/${file}`)
  await page.getByRole('button', { name: /^Save \d+ transactions/ }).waitFor()
  // Save must be on screen as soon as the file is read, and stay there while scrolling.
  const save = page.getByRole('button', { name: /^Save \d+ transactions/ })
  for (const scroll of [0, 250]) {
    await page.mouse.wheel(0, scroll)
    await page.waitForTimeout(300)
    const box = await save.boundingBox()
    if (!box || box.y < 0 || box.y + box.height > 740 - 70) problems.push(`${label}: Save button off screen at y=${box?.y}`)
  }
  await check(`${label} column check`)
  await page.getByRole('button', { name: /^Save \d+ transactions/ }).click()
  await page.getByText(/^Saved \d+ transactions/).waitFor()
}

async function createProfile(name, mode) {
  await page.getByLabel('Profile name').fill(name)
  await page.getByText(mode, { exact: true }).click()
  await page.getByRole('button', { name: 'Create profile' }).click()
}

async function screens(label) {
  for (const hash of ['home', 'upload', 'transactions', 'insights', 'more', 'report-2026', 'whatif-2026', 'milestones-2026']) {
    await go(hash)
    await page.waitForTimeout(500)
    await check(`${label} ${hash}`)
  }
  await go('milestones-2026')
  await page.getByLabel('Show amounts on cards').check()
  await check(`${label} milestones with amounts`)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: /^Share:/ }).first().click()
  await download
  await page.locator('main li button').first().click()
  await check(`${label} milestone story`)
  const fromStory = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Share to status' }).click()
  await fromStory
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await go('transactions')
  await page.locator('main li button').first().click()
  await check(`${label} transaction opened`)
  await go('insights')
  for (const view of ['Timing', 'Charges', 'Advice']) {
    await page.getByRole('button', { name: view, exact: true }).click()
    await check(`${label} insights ${view}`)
  }
  await page.getByRole('button', { name: 'Where did my money go?' }).click()
  for (const summary of await page.locator('summary').all()) await summary.click()
  await check(`${label} insights opened`)
  await go('wrapped-2026')
  const slidePicture = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Share to status' }).click()
  await slidePicture
  for (let i = 1; i <= 12; i++) {
    await check(`${label} wrapped slide ${i}`)
    const next = page.getByRole('button', { name: 'Next' })
    if (!(await next.count())) break
    await next.click()
  }
}

try {
  let bytes = 0
  const count = async (r) => { bytes += (await r.request().sizes()).responseBodySize }
  page.on('response', count)
  await page.goto(base, { waitUntil: 'networkidle' })
  page.off('response', count)
  console.log(`first load: ${Math.round(bytes / 1024)} kB of response bodies`)

  await check('first visit')
  const guestContext = await browser.newContext({ viewport: { width: 360, height: 740 }, reducedMotion: 'reduce' })
  const first = page
  page = await guestContext.newPage()
  await page.goto(base)
  await page.getByRole('button', { name: 'Continue as guest' }).click()
  await page.getByText('Nothing to show yet').waitFor()
  await check('guest home')
  await go('security')
  await page.getByText('Turn on a passcode to encrypt').waitFor()
  await check('security page')
  await guestContext.close()

  const walletContext = await browser.newContext({ viewport: { width: 360, height: 740 }, reducedMotion: 'reduce' })
  page = await walletContext.newPage()
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`))
  await page.goto(base)
  await page.getByRole('button', { name: 'Continue as guest' }).click()
  await page.getByText('Nothing to show yet').waitFor()
  await importSample('opay-two-accounts-2026.xlsx', 'wallet and savings')
  await go('home')
  await page.getByText('Who you paid, day by day').waitFor()
  await page.getByRole('button', { name: 'Previous month' }).click()
  await check('wallet and savings home')
  await walletContext.close()

  const onlyContext = await browser.newContext({ viewport: { width: 360, height: 740 }, reducedMotion: 'reduce' })
  page = await onlyContext.newPage()
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`))
  await page.goto(base)
  await page.getByRole('button', { name: 'Continue as guest' }).click()
  await page.getByText('Nothing to show yet').waitFor()
  await go('upload')
  await page.locator('input[type=file]').setInputFiles('public/samples/opay-wallet-only-2026.xlsx')
  await page.getByText('Savings account detected').waitFor()
  await page.getByText('Reconciled ✓').waitFor()
  await check('wallet only detection')
  await page.getByRole('button', { name: /^Save 3 transactions/ }).click()
  await page.getByText(/^Saved 3 transactions/).waitFor()
  await go('home')
  await page.getByText('Who you paid, day by day').waitFor()
  await check('wallet only home')
  await onlyContext.close()
  page = first
  await createProfile('Sample Ada', 'Personal')
  await page.getByText('Nothing to show yet').waitFor()
  await check('empty home')
  await importSample('personal-2026.csv', 'personal')
  await screens('personal')
  await go('home')
  await page.getByRole('button', { name: '↓ Money in' }).click()
  await page.getByText('Who paid you, day by day').waitFor()
  await check('personal money in')

  await go('home')
  await page.getByRole('heading', { level: 1, name: 'Year 2026' }).waitFor()
  const music = page.getByRole('button', { name: 'Background music' })
  const on = page.locator('button[aria-label="Background music"][aria-pressed="true"]')
  const off = page.locator('button[aria-label="Background music"][aria-pressed="false"]')
  await on.waitFor() // music is on until someone turns it off
  await check('music on')
  await music.click()
  await off.waitFor()
  await page.reload()
  await off.waitFor() // the choice is remembered
  await music.click()
  await on.waitFor()

  await go('more')
  await page.getByRole('button', { name: 'Add a profile' }).click()
  await createProfile('Sample Shop', 'Business')
  await page.getByText('Sample Shop').first().waitFor()
  await importSample('business-2026.xlsx', 'business')
  await screens('business')
  await go('home')
  await page.getByRole('button', { name: '↑ Money out' }).click()
  await page.getByText('Where the money went').waitFor()
  await page.getByText('Who you paid, day by day').waitFor()
  await check('business money out')
  await page.getByRole('button', { name: '↓ Money in' }).click()
  await page.getByText('Who paid you, day by day').waitFor()
  await check('business money in')
  await importSample('opay-style-2026.csv', 'opay')
  await go('insights')
  await check('opay people')

  await importSample('palmpay-business.csv', 'palmpay business')
  await importSample('palmpay-consumer.csv', 'palmpay')
  await importSample('moniepoint-terminal.csv', 'moniepoint terminal')
  await importSample('moniepoint-standard.csv', 'moniepoint standard')
  await go('upload')
  await page.locator('input[type=file]').setInputFiles('public/samples/moniepoint-summary.csv')
  await page.getByText('nothing will be imported').waitFor()
  if (await page.getByRole('button', { name: /^Save/ }).count()) problems.push('summary report offers to save')
  await check('moniepoint summary')
  await importSample('kuda-style.csv', 'kuda')
  await go('home')
  await page.getByText(/need your answer/).waitFor()
  await check('to confirm notice')
  await go('transactions')
  const questions = page.getByRole('combobox', { name: /^What was/ })
  await questions.first().waitFor()
  await check('to confirm list')
  const before = await questions.count()
  await questions.first().selectOption('Sales')
  await page.waitForFunction((n) => document.querySelectorAll('select[aria-label^="What was"]').length !== n || n === 10, before)

  await go('more')
  await page.locator('footer').scrollIntoViewIfNeeded()
  await page.waitForTimeout(600)
  console.log(`SHOT footer ${(await page.screenshot({ type: 'jpeg', quality: 50 })).toString('base64')}`)
  await page.getByLabel('New passcode').fill('sample passcode')
  await page.getByLabel('Repeat passcode').fill('sample passcode')
  await page.getByRole('button', { name: 'Set passcode' }).click()
  await page.getByText('Passcode set.').waitFor()
  await check('passcode on')
  await page.reload()
  await page.getByRole('button', { name: 'Unlock' }).waitFor()
  await check('lock screen')
  await page.getByLabel('Passcode').fill('sample passcode')
  await page.getByRole('button', { name: 'Unlock' }).click()
  await page.getByRole('navigation').waitFor()
  await go('home')
  await page.getByText('Who sends you the most').waitFor()
} catch (e) {
  problems.push(`a step failed: ${e.message.split('\n').slice(0, 4).join(' / ')}`)
}

await browser.close()
console.log(problems.length ? `PROBLEMS (${problems.length})\n${[...new Set(problems)].join('\n')}` : 'ALL SCREENS PASSED')
process.exit(problems.length ? 1 : 0)
