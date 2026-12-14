import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, before, test } from 'node:test'
import { chromium } from 'playwright'

const storageKey = 'retomadia.v1'
const portable = new URL('../dist/index.html', import.meta.url).href
let browser

before(async () => { browser = await chromium.launch() })
after(async () => { await browser?.close() })

async function agenda(t) {
  const context = await browser.newContext()
  t.after(() => context.close())
  const page = await context.newPage()
  await page.goto(portable)
  await page.locator('#create').click()
  await page.locator('#client').fill('Cliente de teste')
  await page.locator('#service').fill('Serviço inicial')
  await page.getByRole('button', { name: 'Salvar retorno' }).click()
  await page.waitForFunction(key => !!localStorage.getItem(key), storageKey)
  return { context, page }
}

async function edit(page, service) {
  await page.getByRole('button', { name: 'Editar', exact: true }).click()
  await page.locator('#service').fill(service)
  await page.getByRole('button', { name: 'Salvar retorno' }).click()
}

function savedAgenda(page) {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key)), storageKey)
}

async function holdWrites(page) {
  await page.evaluate(key => new Promise((resolve, reject) => {
    navigator.locks.request(key, () => new Promise(release => {
      window.releaseTestLock = release
      resolve()
    })).catch(reject)
  }), storageKey)
  return () => page.evaluate(() => { window.releaseTestLock() })
}

test('duas abas disputam o salvamento e a edição da perdedora fica no backup', { timeout: 30000 }, async t => {
  const { context, page: first } = await agenda(t)
  const second = await context.newPage()
  await second.goto(portable)
  const release = await holdWrites(first)
  try {
    await Promise.all([edit(first, 'Edição da aba 1'), edit(second, 'Edição da aba 2')])
    assert.equal((await savedAgenda(first)).records[0].service, 'Serviço inicial', 'Nenhuma aba deve gravar enquanto a agenda estiver bloqueada')
    await first.waitForFunction(async key => {
      const { pending } = await navigator.locks.query()
      return pending.filter(lock => lock.name === key).length === 2
    }, storageKey, { timeout: 5000 })
  } finally {
    await release()
  }

  const loser = await Promise.race([first, second].map(async page => {
    await page.locator('#warning').waitFor({ state: 'visible' })
    return page
  }))
  const winner = loser === first ? second : first
  const winnerText = winner === first ? 'Edição da aba 1' : 'Edição da aba 2'
  const loserText = loser === first ? 'Edição da aba 1' : 'Edição da aba 2'
  assert.match(await loser.locator('#warning').textContent(), /Outra aba alterou a agenda/)
  assert.equal(await loser.locator('#list .info p').textContent(), loserText)
  assert.equal((await savedAgenda(winner)).records[0].service, winnerText)

  await loser.getByRole('button', { name: 'Backup', exact: true }).click()
  const [download] = await Promise.all([
    loser.waitForEvent('download'),
    loser.getByRole('button', { name: 'Exportar JSON' }).click()
  ])
  const backup = JSON.parse(await readFile(await download.path(), 'utf8'))
  assert.equal(backup.records[0].service, loserText)

  await winner.reload()
  assert.equal(await winner.locator('#list .info p').textContent(), winnerText)
})

test('dois salvamentos na mesma aba persistem na ordem em que foram feitos', { timeout: 30000 }, async t => {
  const { page } = await agenda(t)
  const release = await holdWrites(page)
  try {
    await edit(page, 'Primeira edição')
    await edit(page, 'Última edição')
    assert.equal((await savedAgenda(page)).records[0].service, 'Serviço inicial')
  } finally {
    await release()
  }
  await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).records[0].service === 'Última edição', storageKey)
  await page.reload()
  assert.equal(await page.locator('#list .info p').textContent(), 'Última edição')
})

test('sem Web Locks, a edição fica na aba e os dados anteriores são preservados', { timeout: 30000 }, async t => {
  const { context } = await agenda(t)
  const page = await context.newPage()
  await page.addInitScript(() => { Object.defineProperty(navigator, 'locks', { value: undefined }) })
  await page.goto(portable)
  await edit(page, 'Edição temporária')
  await page.locator('#warning').waitFor({ state: 'visible' })
  assert.match(await page.locator('#warning').textContent(), /não permite coordenar o salvamento/)
  assert.equal(await page.locator('#list .info p').textContent(), 'Edição temporária')
  assert.equal((await savedAgenda(page)).records[0].service, 'Serviço inicial')
})
