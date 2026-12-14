import { readFile, writeFile, mkdir } from 'node:fs/promises'

const read = path => readFile(path, 'utf8')
const shell = await read('index.html')
const notice = '<!--\n' + (await read('LICENSE')).trimEnd() + '\n-->'
const css = await read('src/style.css')
const domain = (await read('src/agenda.mjs')).replace(/^export /gm, '')
const ui = (await read('src/app.mjs')).replace(/^import .* from '.\/agenda.mjs'$/m, '')
const html = shell
  .replace('</head>', () => notice + '\n</head>')
  .replace('<link rel="stylesheet" href="src/style.css">', () => '<style>\n' + css + '</style>')
  .replace('<script type="module" src="src/app.mjs"></script>', () => '<script type="module">\n' + domain + ui + '</script>')
if (/\bimport\s|\bsrc="src\/|\bhref="src\//.test(html)) throw new Error('Dependência externa no HTML.')
await mkdir('dist', { recursive: true })
await writeFile('dist/index.html', html)

// Keep a download ready for people who do not use Node.js.
if (process.argv.includes('--portable')) {
  await mkdir('docs', { recursive: true })
  await writeFile('docs/RetomaDia.html', await read('dist/index.html'))
}
