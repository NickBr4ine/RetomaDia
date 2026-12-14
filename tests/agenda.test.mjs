import test from 'node:test'
import assert from 'node:assert/strict'
import { triage, message, localDate, validDate, parseAmount, examples, encode, decode, upsert } from 'retomadia'

const today = '2028-02-29'
const quote = { client: 'Ateliê Ipê', service: 'pintura', date: today, cents: 25050 }

test('uses calendar dates at both ends of the local day and across year boundaries', () => {
  assert.equal(localDate(new Date(2028, 1, 29, 0, 1)), today)
  assert.equal(localDate(new Date(2028, 1, 29, 23, 59)), today)
  assert.equal(localDate(new Date(2027, 11, 31), 1), '2028-01-01')
  assert.equal(localDate(new Date(2028, 2, 1), -1), today)
  assert.ok(validDate(today))
  for (const bad of ['2027-02-29', '2028-04-31', '2028-1-02', '2027-13-01', ' ', null]) {
    assert.equal(validDate(bad), false)
  }
})

test('triages an external ERP array without ids or agenda fields and preserves input order on ties', () => {
  const records = Object.freeze([
    { ref: 'A', date: '2028-02-20', status: 'perdido' },
    { ref: 'B', date: today, status: 'aberto' },
    { ref: 'C', date: '2028-03-05', status: 'aberto' },
    { ref: 'D', date: '2028-02-18', status: 'aberto' },
    { ref: 'E', date: '2028-01-02', status: 'aberto' },
    { ref: 'F', date: today, status: 'aberto' },
    { ref: 'G', date: '2028-02-19', status: 'ganho' }
  ].map(Object.freeze))
  const result = triage(records, today)
  assert.deepEqual(result.map(row => row.ref), ['E', 'D', 'B', 'F', 'C', 'G', 'A'])
  assert.deepEqual(result.map(row => row.category),
    ['atrasado', 'atrasado', 'hoje', 'hoje', 'proximo', 'encerrado', 'encerrado'])
  assert.deepEqual(result[2], { ...records[1], category: 'hoje' })
  assert.equal(records[1].category, undefined)
  assert.deepEqual(triage([], today), [])
})

test('rejects invalid external records, dates and unknown statuses', () => {
  const item = { date: today, status: 'aberto' }
  for (const input of [null, {}, [null], [{}], [{ ...item, status: 'toString' }],
    [{ ...item, date: '2028-02-30' }], [{ ...item, status: 'aberta' }], Array(1001).fill(item)]) {
    assert.throws(() => triage(input, today))
  }
  assert.throws(() => triage([], '29/02/2028'))
  assert.equal(triage(Array(1000).fill(item), today).length, 1000)
})

test('formats a message from only an alias and service', () => {
  assert.equal(message({ client: 'Ateliê Ipê', service: 'pintura' }),
    'Olá, Ateliê Ipê! Tudo bem? Queria saber se você conseguiu avaliar o orçamento de pintura. Se tiver alguma dúvida, estou à disposição!')
  assert.throws(() => message({ client: '', service: 'pintura' }))
  assert.throws(() => message({ client: 'Loja', service: 'x'.repeat(101) }))
})

test('parses optional decimal amounts as integer cents', () => {
  assert.equal(parseAmount(''), null)
  assert.equal(parseAmount('0'), 0)
  assert.equal(parseAmount('250,5'), 25050)
  assert.equal(parseAmount('0.01'), 1)
  assert.equal(parseAmount('9999999,99'), 999999999)
  for (const value of ['1.050,30', '-1', '1,234', '1e2', '10000000']) {
    assert.throws(() => parseAmount(value))
  }
})

test('adds, reschedules, closes and reopens without mutating previous records', () => {
  const first = upsert([], quote)
  assert.equal(first[0].status, 'aberto')
  const second = upsert(first, { date: '2028-03-01' }, first[0].id)
  assert.equal(first[0].date, today)
  for (const status of ['ganho', 'perdido']) {
    const closed = upsert(second, { status }, first[0].id)
    assert.equal(triage(closed, today)[0].category, 'encerrado')
    const reopened = upsert(closed, { status: 'aberto' }, first[0].id)
    assert.equal(triage(reopened, today)[0].category, 'proximo')
  }
  assert.throws(() => upsert(first, { date: today }, 999))
})

test('validates a complete backup before replacing any records', () => {
  const data = upsert([], quote)
  assert.deepEqual(decode(encode(data)), data)
  const backup = records => JSON.stringify({ format: 'retomadia', version: 1, records })
  for (const patch of [{ id: 0 }, { date: '2028-11-31' }, { client: ' ' }, { status: 'ok' },
    { cents: -1 }, { cents: 1.5 }, { other: true }, { service: 'x'.repeat(101) }]) {
    assert.throws(() => decode(backup([{ ...data[0], ...patch }])))
  }
  assert.throws(() => decode(backup([...data, ...data])))
  assert.throws(() => decode('{"format":"retomadia","version":2,"records":[]}'))
  assert.throws(() => decode('{"format":'))
})

test('sample records stay independent and use dates relative to the chosen day', () => {
  const now = new Date(2028, 1, 29)
  const demo = examples(now)
  const copy = decode(encode(demo))
  assert.deepEqual(copy, demo)
  assert.deepEqual(triage(copy, today).map(row => row.category),
    ['atrasado', 'hoje', 'hoje', 'proximo', 'encerrado'])
  demo.pop()
  assert.deepEqual(examples(now), copy)
})
