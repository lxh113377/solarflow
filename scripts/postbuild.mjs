import { copyFileSync, existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
const dist = resolve('dist')
if (!existsSync(dist + '/index.html')) { console.error('dist/index.html missing'); process.exit(1) }
copyFileSync(dist + '/index.html', dist + '/404.html')
const html = readFileSync(dist + '/index.html', 'utf8')
const needles = ['驭光 SOLARFLOW', 'assets/index-']
for (const n of needles) if (!html.includes(n)) { console.error('postbuild sanity failed: missing ' + n); process.exit(1) }
console.log('postbuild ok: 404.html copied, dist sanity passed')
