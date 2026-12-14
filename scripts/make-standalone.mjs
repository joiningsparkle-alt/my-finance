import { readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const dist = path.resolve(process.cwd(), 'dist')
let html = await readFile(path.join(dist, 'index.html'), 'utf8')
const assets = await readdir(path.join(dist, 'assets'))

for (const file of assets) {
  const content = await readFile(path.join(dist, 'assets', file), 'utf8')
  if (file.endsWith('.css')) {
    html = html.replace(/<link rel="stylesheet"[^>]*>/, '')
    html = html.replace('</head>', `<style>\n${content}\n</style>\n</head>`)
  } else if (file.endsWith('.js')) {
    const safe = content.replaceAll('</script', '<\\/script')
    html = html.replace(/<script type="module"[^>]*src="[^"]*"[^>]*><\/script>/, () => `<script type="module">\n${safe}\n</script>`)
  }
}

html = html.replace(/<script[^>]*registerSW[^>]*><\/script>/, '')
html = html.replace(/<link rel="manifest"[^>]*>/, '')

const svg = await readFile(path.join(process.cwd(), 'public', 'favicon.svg'))
const dataUri = 'data:image/svg+xml;base64,' + svg.toString('base64')
html = html.replaceAll('src:`/favicon.svg`', `src:\`${dataUri}\``)
html = html.replaceAll('href="/favicon.svg"', `href="${dataUri}"`)

const out = path.resolve(process.cwd(), 'my-finance.html')
await writeFile(out, html)
console.log('written', out, html.length, 'bytes')
