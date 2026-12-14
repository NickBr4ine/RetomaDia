export const categories = Object.freeze(['atrasado', 'hoje', 'proximo', 'encerrado'])
export const states = Object.freeze({ aberto: 'Em aberto', ganho: 'Ganho', perdido: 'Perdido' })
export const capacity = 1000

export function localDate(now = new Date(), offset = 0) {
  const date = new Date(now)
  date.setDate(date.getDate() + offset)
  const pad = n => String(n).padStart(2, '0')
  return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-')
}

export function validDate(value) {
  return typeof value === 'string' && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(value) &&
    localDate(new Date(value + 'T12:00:00')) === value
}

export function parseAmount(text) {
  const value = text.trim()
  if (!value) return null
  if (!/^\d{1,7}([,.]\d{1,2})?$/.test(value)) {
    throw new Error('Digite até 7 algarismos e 2 casas decimais, sem separar os milhares.')
  }
  const [whole, fraction = ''] = value.split(/[.,]/)
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}

function validText(value, limit) {
  return typeof value === 'string' && value.length > 0 && value.length <= limit &&
    value === value.trim() && !/[\u0000-\u001f]/.test(value)
}

export function validate(records) {
  if (!Array.isArray(records) || records.length > capacity) {
    throw new Error('A agenda aceita até 1.000 retornos.')
  }
  const ids = new Set()
  for (const [index, record] of records.entries()) {
    if (!record || Object.keys(record).length !== 6 ||
        !Number.isInteger(record.id) || record.id < 1 || record.id > 1e9 || ids.has(record.id) ||
        !validText(record.client, 60) || !validText(record.service, 100) ||
        !validDate(record.date) || typeof record.status !== 'string' || !Object.hasOwn(states, record.status) ||
        !(record.cents === null || (Number.isInteger(record.cents) && record.cents >= 0 && record.cents <= 999999999))) {
      throw new Error(`Retorno ${index + 1} inválido. Confira apelido, serviço, data, valor e situação.`)
    }
    ids.add(record.id)
  }
  return records
}

export function encode(records) {
  return JSON.stringify({ format: 'retomadia', version: 1, records: validate(records) })
}

export function decode(text) {
  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('Arquivo inválido. Escolha um backup JSON do RetomaDia.')
  }
  if (data?.format !== 'retomadia' || data.version !== 1 || Object.keys(data).length !== 3) {
    throw new Error('Formato incompatível. Escolha um backup do RetomaDia, versão 1.')
  }
  return validate(data.records)
}

export function category(record, today) {
  if (record.status !== 'aberto') return 'encerrado'
  if (record.date < today) return 'atrasado'
  return record.date === today ? 'hoje' : 'proximo'
}

export function triage(records, today = localDate()) {
  if (!Array.isArray(records) || records.length > capacity) throw new Error('Informe até 1.000 retornos.')
  if (!validDate(today)) throw new Error('Data de referência inválida.')
  return Array.from(records, (record, index) => {
    if (!record || !validDate(record.date) || typeof record.status !== 'string' || !Object.hasOwn(states, record.status)) {
      throw new Error(`Retorno ${index + 1} com data ou situação inválida.`)
    }
    return { ...record, category: category(record, today) }
  }).sort((a, b) => categories.indexOf(a.category) - categories.indexOf(b.category) || a.date.localeCompare(b.date))
}

export function upsert(records, data, id = null) {
  if (id !== null) {
    if (!records.some(r => r.id === id)) throw new Error('Retorno não encontrado.')
    return validate(records.map(r => r.id === id ? { ...r, ...data, id } : r))
  }
  const ids = new Set(records.map(r => r.id))
  let next = 1
  while (ids.has(next)) next++
  return validate([...records, { status: 'aberto', ...data, id: next }])
}

export function message(record) {
  if (!record || !validText(record.client, 60) || !validText(record.service, 100)) {
    throw new Error('Apelido ou serviço inválido.')
  }
  return `Olá, ${record.client}! Tudo bem? Queria saber se você conseguiu avaliar o orçamento de ${record.service}. Se tiver alguma dúvida, estou à disposição!`
}

export function examples(now = new Date()) {
  return [
    ['Ateliê Ipê', 'Pintura da fachada', -2, 128000, 'aberto'],
    ['Café do Pátio', 'Fotos para o cardápio', 0, 48000, 'aberto'],
    ['Estúdio Luar', 'Instalação de luminárias', 0, null, 'aberto'],
    ['Oficina Norte', 'Manutenção do portão', 3, 32550, 'aberto'],
    ['Casa do Jardim', 'Projeto de irrigação', -6, 92000, 'ganho']
  ].map(([client, service, offset, cents, status], i) =>
    ({ id: i + 1, client, service, date: localDate(now, offset), cents, status }))
}
