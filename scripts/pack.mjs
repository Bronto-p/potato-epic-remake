import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { extname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { unzipSync, zipSync } from 'fflate'

const root = fileURLToPath(new URL('../', import.meta.url))
const dist = resolve(root, 'dist')
const destination = resolve(root, 'release/potato-epic-remake-toy.zip')
const extensions = new Set([
  '.html',
  '.css',
  '.js',
  '.json',
  '.wasm',
  '.woff2',
  '.woff',
  '.png',
  '.webp',
  '.jpg',
  '.svg',
  '.mp3',
  '.ogg',
  '.wav',
  '.glb',
])
const files = {}
async function collect(dir = '') {
  const entries = await readdir(resolve(dist, dir), { withFileTypes: true })
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
    const name = dir + entry.name
    if (entry.name.startsWith('.') || entry.isSymbolicLink() || !/^[-_a-zA-Z0-9.]+$/.test(entry.name))
      throw Error('Unexpected path: ' + name)
    if (entry.isDirectory()) {
      await collect(name + '/')
      continue
    }
    if (name !== 'THREE-LICENSE.txt' && !extensions.has(extname(entry.name)))
      throw Error('Unsupported asset: ' + name)
    files[name] = new Uint8Array(await readFile(resolve(dist, name)))
  }
}
await collect()
if (Object.keys(files).length >= 2000 || !files['index.html']) throw Error('Entry or asset count rejected')
const doc = Buffer.from(files['index.html']).toString()
const sdk = '//s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js'
const injected = [...doc.matchAll(/<script\b[^>]*>/gi)].filter(
  ([s]) => s.includes(sdk) && /\basync\b/.test(s),
)
if (injected.length !== 1) throw Error('Missing async Toy SDK')
for (const [, url] of doc.matchAll(/(?:src|href)="([^"]+)"/g)) {
  if (url === sdk) continue
  if (url === '#wp-title' && doc.includes('id="wp-title"')) continue
  if (!url.startsWith('./') || !files[url.slice(2)]) throw Error('Unsafe or absent relative asset: ' + url)
}
if (!files['harbor.mp3'] || !files['mark.svg']) throw Error('Missing runtime asset')
const notice = await readFile(resolve(root, 'node_modules/three/LICENSE'))
if (!files['THREE-LICENSE.txt'] || !notice.equals(files['THREE-LICENSE.txt']))
  throw Error('Missing or out-of-date Three.js notice')
// The preview host fetches the game document and each subresource separately.
// Keep the SDK tag asynchronous and inline only our single, self-contained entry.
const moduleTag = /<script type="module"[^>]* src="\.\/(assets\/[-\w.]+\.js)"><\/script>/
const styleTag = /<link rel="stylesheet"[^>]* href="\.\/(assets\/[-\w.]+\.css)">/
const script = doc.match(moduleTag)?.[1]
const style = doc.match(styleTag)?.[1]
if (!script || !style || Object.keys(files).filter((k) => /\.(js|css)$/.test(k)).length !== 2)
  throw Error('Expected one script and one stylesheet')
const js = Buffer.from(files[script]).toString()
const css = Buffer.from(files[style]).toString()
if (/<\/script|<!--|import\.meta/i.test(js) || /<\/style|@import|url\(/i.test(css))
  throw Error('Entry contains an embedded end tag or a relative dependency')
const badge = 'data:image/svg+xml;base64,' + Buffer.from(files['mark.svg']).toString('base64')
const entry = doc
  .replace(moduleTag, () => '<script type="module">' + js + '</script>')
  .replace(styleTag, () => '<style>' + css + '</style>')
  .replaceAll('./mark.svg', badge)
files['index.html'] = Buffer.from(entry)
delete files[script]
delete files[style]
delete files['mark.svg']
const list = Object.keys(files)
const bytes = zipSync(files, { level: 9, mtime: new Date(2020, 0, 1) })
if (bytes.byteLength >= 50_000_000) throw Error('ZIP exceeds 50 MB')
await mkdir(resolve(root, 'release'), { recursive: true })
await writeFile(destination, bytes)
const checked = unzipSync(new Uint8Array(await readFile(destination)))
if (
  Object.keys(checked).length !== list.length ||
  list.some((key) => !Buffer.from(checked[key]).equals(files[key]))
)
  throw Error('ZIP readback failed')
console.log(
  JSON.stringify(
    {
      files: list,
      expanded: list.reduce((sum, key) => sum + files[key].length, 0),
      bytes: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
    },
    null,
    2,
  ),
)
