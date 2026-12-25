// Đóng gói thành một file index.html duy nhất trong docs/ (GitHub Pages đọc thư mục này).
import { build, transform } from 'esbuild'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const dev = process.argv.includes('--dev')
const opts = {
  entryPoints: ['src/main.js'], bundle: true, minify: !dev, write: false, format: 'esm', target: 'es2022', charset: 'utf8',
  loader: { '.css': 'text', '.woff2': 'dataurl' }, define: { __DEV__: String(dev) }, legalComments: 'none'
}
const font = (sub, w) => `data:font/woff2;base64,${readFileSync(`node_modules/@fontsource/be-vietnam-pro/files/be-vietnam-pro-${sub}-${w}-normal.woff2`).toString('base64')}`
const VN = 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB'
const faces = [500, 700, 900].map(w => `@font-face{font-family:"Be Vietnam Pro";font-weight:${w};font-display:swap;src:url(${font('latin', w)}) format("woff2")}@font-face{font-family:"Be Vietnam Pro";font-weight:${w};font-display:swap;src:url(${font('vietnamese', w)}) format("woff2");unicode-range:${VN}}`).join('')
const r = await build(opts)
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script')
const css = (await transform(readFileSync('src/style.css', 'utf8'), { loader: 'css', minify: !dev, charset: 'utf8' })).code
const html = readFileSync('src/index.html', 'utf8').replace('/*FONTS*/', () => faces).replace('/*CSS*/', () => css).replace('/*JS*/', () => js)
mkdirSync('docs', { recursive: true })
writeFileSync('docs/index.html', html); writeFileSync('docs/.nojekyll', '')
console.log('docs/index.html', (html.length / 1024).toFixed(0) + ' KB')
// Giấy phép của các thư viện được đóng gói kèm
const libs = ['three', 'trystero', '@trystero-p2p/core', '@trystero-p2p/nostr', '@noble/secp256k1', '@noble/hashes', '@noble/curves', 'qrcode-generator', '@fontsource/be-vietnam-pro']
const lic = libs.map(l => { for (const f of ['LICENSE', 'LICENSE.md', 'LICENSE.txt']) try { return `===== ${l} =====\n${readFileSync(`node_modules/${l}/${f}`, 'utf8')}` } catch {} try { const p = JSON.parse(readFileSync(`node_modules/${l}/package.json`, 'utf8')); return `===== ${l} =====\n${p.license} - ${p.author && (p.author.name || p.author) || ''} - ${p.homepage || ''}` } catch { return '' } }).filter(Boolean).join('\n\n')
writeFileSync('docs/licenses.txt', lic)
