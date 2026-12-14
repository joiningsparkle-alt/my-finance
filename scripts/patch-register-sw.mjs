import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const version = Date.now().toString(36)

const regPath = path.resolve(process.cwd(), 'dist/registerSW.js')
let reg = await readFile(regPath, 'utf8')
reg = reg.replace(/sw\.js(?!\?)/, `sw.js?v=${version}`)
await writeFile(regPath, reg)

const htmlPath = path.resolve(process.cwd(), 'dist/index.html')
let html = await readFile(htmlPath, 'utf8')
const unreg =
  `<script>if('serviceWorker' in navigator){navigator.serviceWorker.getRegistrations().then(function(rs){` +
  `rs.forEach(function(r){if(r.active&&r.active.scriptURL.indexOf('sw.js?v=')===-1){r.unregister()}})})}</script>`
html = html.replace('</head>', `${unreg}</head>`)
await writeFile(htmlPath, html)

console.log('patched sw registration, version', version)
