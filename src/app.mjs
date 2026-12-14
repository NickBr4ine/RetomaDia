import { localDate, states, parseAmount, triage, upsert, message, examples, encode, decode } from './agenda.mjs'

const el = id => document.getElementById(id)
const storageKey = 'retomadia.v1'
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const labels = { todos: 'Todos', atrasado: 'Atrasados', hoje: 'Hoje', proximo: 'Próximos', encerrado: 'Encerrados' }
const badges = { atrasado: 'Atrasado', hoje: 'Hoje', proximo: 'Próximo', encerrado: 'Encerrado' }

let personal = []
let demo = null
let filter = 'todos'
let editing = null
let today = localDate()
let snapshot = null
let temporary = false
let writes = Promise.resolve()

function warnBeforeLeaving(event) {
  event.preventDefault()
  event.returnValue = true
}

function warn(text) {
  temporary = true
  el('warning').textContent = text + ' As novas alterações ficam só nesta aba. Exporte um backup antes de sair.'
  el('warning').hidden = false
}

try {
  snapshot = localStorage.getItem(storageKey)
  if (snapshot !== null) personal = decode(snapshot)
} catch {
  warn('Não foi possível ler a agenda local. Os dados anteriores foram preservados.')
}

const active = () => demo ?? personal

async function persist(records) {
  if (temporary) return
  try {
    const locks = navigator.locks
    if (locks) {
      const saved = await locks.request(storageKey, () => {
        if (localStorage.getItem(storageKey) !== snapshot) return false
        const text = encode(records)
        localStorage.setItem(storageKey, text)
        snapshot = text
        return true
      })
      if (saved) {
        if (personal === records) window.removeEventListener('beforeunload', warnBeforeLeaving)
        return
      }
      warn('Outra aba alterou a agenda. Suas mudanças não vão sobrescrever a outra versão.')
    } else {
      warn('Este navegador não permite coordenar o salvamento entre abas.')
    }
  } catch {
    warn('O navegador não permitiu salvar a agenda.')
  }
  render()
}

function save(records) {
  if (demo !== null) {
    demo = records
  } else {
    personal = records
    window.addEventListener('beforeunload', warnBeforeLeaving)
    if (!temporary) writes = writes.then(() => persist(records))
  }
  render()
}

function row(record) {
  const item = el('entry').content.firstElementChild.cloneNode(true)
  const find = selector => item.querySelector(selector)
  const [year, month, day] = record.date.split('-')
  const stamp = find('time')
  stamp.dateTime = record.date
  if (!today.startsWith(year)) stamp.dataset.year = year
  stamp.textContent = day + '/' + month + (today.startsWith(year) ? '' : '/' + year)
  item.className = record.category
  find('.stamp span').textContent = badges[record.category]
  find('h3').textContent = record.client
  find('.info p').textContent = record.service
  find('strong').textContent = record.cents === null ? '' : currency.format(record.cents / 100)

  const status = find('select')
  status.setAttribute('aria-label', 'Situação do orçamento de ' + record.client)
  for (const [value, label] of Object.entries(states)) status.add(new Option(label, value))
  status.value = record.status
  status.onchange = () => {
    save(upsert(active(), { status: status.value }, record.id))
    document.getElementById('status-' + record.id)?.focus()
  }
  status.id = 'status-' + record.id
  find('.edit').onclick = () => edit(record)
  find('.message').onclick = () => {
    el('content').value = message(record)
    el('copyResult').textContent = ''
    el('contact').showModal()
    el('content').select()
  }
  return item
}

function render() {
  today = localDate()
  el('today').textContent = new Date(today + 'T12:00:00').toLocaleDateString('pt-BR', { dateStyle: 'full' })
  const sample = demo !== null
  document.querySelector('h1').textContent = sample ? 'Agenda de exemplo' : 'Minha agenda'
  el('mode').textContent = sample ? 'Sair da demonstração' : 'Ver demonstração'
  el('modeText').textContent = sample ? 'Demonstração com dados fictícios. Alterações serão descartadas.' :
    temporary ? 'Agenda temporária. Exporte um backup antes de fechar.' :
    'Seus orçamentos ficam só neste navegador. Faça backups regulares.'
  el('backupBtn').disabled = sample

  const sorted = triage(active(), today)
  const tabs = el('tabs')
  tabs.replaceChildren()
  for (const [key, label] of Object.entries(labels)) {
    const tab = document.createElement('button')
    const count = document.createElement('span')
    count.textContent = sorted.filter(r => key === 'todos' || r.category === key).length
    tab.textContent = label + ' '
    tab.append(count)
    tab.setAttribute('aria-pressed', filter === key)
    tab.onclick = () => {
      filter = key
      render()
      tabs.querySelector('[aria-pressed=true]').focus()
    }
    tabs.append(tab)
  }
  const visible = sorted.filter(r => filter === 'todos' || r.category === filter)
  el('list').replaceChildren(...visible.map(row))
  el('empty').hidden = !!sorted.length
  el('filtered').hidden = !sorted.length || !!visible.length
}

function edit(record = null) {
  editing = record?.id ?? null
  el('editorTitle').textContent = editing ? 'Editar retorno' : 'Novo retorno'
  el('remove').hidden = !editing
  el('client').value = record?.client ?? ''
  el('service').value = record?.service ?? ''
  el('date').value = record?.date ?? localDate()
  el('value').value = record?.cents == null ? '' : (record.cents / 100).toFixed(2).replace('.', ',')
  el('formError').textContent = ''
  el('editor').showModal()
}

el('create').onclick = el('first').onclick = () => edit()
el('fields').onsubmit = event => {
  event.preventDefault()
  try {
    const records = upsert(active(), {
      client: el('client').value.trim(),
      service: el('service').value.trim(),
      date: el('date').value,
      cents: parseAmount(el('value').value)
    }, editing)
    filter = 'todos'
    save(records)
    el('editor').close()
  } catch (error) {
    el('formError').textContent = error.message
  }
}

el('remove').onclick = () => {
  if (!confirm('Excluir este retorno da agenda? Esta ação não pode ser desfeita.')) return
  save(active().filter(r => r.id !== editing))
  el('editor').close()
}

el('mode').onclick = () => {
  demo = demo === null ? examples() : null
  filter = 'todos'
  render()
}

el('copy').onclick = async () => {
  const field = el('content')
  field.select()
  try {
    await navigator.clipboard.writeText(field.value)
    el('copyResult').textContent = 'Mensagem copiada. Nada foi enviado.'
  } catch {
    field.focus()
    field.select()
    el('copyResult').textContent = 'Cópia automática bloqueada. Use Ctrl+C, ⌘+C ou toque no texto selecionado e escolha Copiar.'
  }
}

el('backupBtn').onclick = () => {
  el('file').value = ''
  el('fileError').textContent = ''
  el('files').showModal()
}

el('download').onclick = () => {
  const link = document.createElement('a')
  link.download = 'retomadia-' + localDate() + '.json'
  link.href = URL.createObjectURL(new Blob([encode(personal)], { type: 'application/json' }))
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

el('restore').onclick = async () => {
  el('fileError').textContent = ''
  const file = el('file').files[0]
  if (!file || file.size > 2 * 1024 * 1024) {
    el('fileError').textContent = 'Selecione um backup JSON com até 2 MB.'
    return
  }
  el('restore').disabled = true
  try {
    const records = decode(await file.text())
    if (!el('files').open || file !== el('file').files[0]) return
    if (!confirm(`Substituir os ${personal.length} retornos atuais pelos ${records.length} do backup?`)) return
    filter = 'todos'
    save(records)
    el('files').close()
  } catch (error) {
    el('fileError').textContent = error.message
  } finally {
    el('restore').disabled = false
  }
}

for (const button of document.querySelectorAll('.close')) {
  button.onclick = () => button.closest('dialog').close()
}
const refresh = () => { if (localDate() !== today) render() }
window.addEventListener('focus', refresh)
setInterval(refresh, 60000)
render()
