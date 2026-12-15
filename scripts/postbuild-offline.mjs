import { copyFileSync, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const dist = resolve('dist-offline')
if (!existsSync(dist + '/index.html')) { console.error('dist-offline/index.html missing'); process.exit(1) }
let html = readFileSync(dist + '/index.html', 'utf8')
// 单文件离线版：favicon 也内联，避免 file:// 下任何外部请求。
const fav = readFileSync(resolve('public/favicon.svg'), 'utf8')
const favUri = 'data:image/svg+xml;base64,' + Buffer.from(fav, 'utf8').toString('base64')
html = html.replace(/<link rel="icon"[^>]*>/i, '<link rel="icon" type="image/svg+xml" href="' + favUri + '" />')
if (/<link[^>]+rel="icon"[^>]+favicon\.svg/.test(html)) { console.error('offline postbuild failed: favicon not inlined'); process.exit(1) }
// 品牌/小组信息必须内联在单文件里；hash 历史模式的特征是 vue-router 的 `location.host?` 分支（生产包已压缩，函数名不可依赖）。
const needles = ['驭光 SOLARFLOW', '序号15', 'id="app"', 'location.host?', 'data:image/svg+xml;base64,']
for (const n of needles) if (!html.includes(n)) { console.error('offline postbuild sanity failed: missing ' + n); process.exit(1) }
if (/<script[^>]+src=/.test(html) || /<link[^>]+rel="stylesheet"/.test(html)) { console.error('offline postbuild sanity failed: external script/stylesheet still referenced'); process.exit(1) }
const leftovers = readdirSync(dist).filter((f) => f !== 'index.html' && f !== 'favicon.svg' && f !== 'robots.txt' && f !== '.nojekyll')
if (leftovers.length) { console.error('offline build left external assets: ' + leftovers.join(', ')); process.exit(1) }
const local = resolve('驭光SOLARFLOW_离线单文件版.html')
writeFileSync(local, html, 'utf8')
copyFileSync(local, resolve('../驭光SOLARFLOW_离线单文件版.html'))
console.log('offline postbuild ok: single-file ' + Math.round(statSync(local).size / 1024) + ' KB -> ' + local)
