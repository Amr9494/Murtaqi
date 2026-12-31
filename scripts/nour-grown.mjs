// بيكتب صور الكبار من src/components/GrownAvatars.tsx في لعبة التفسير. شغّله بعد أي تعديل فيها: node scripts/nour-grown.mjs
import { build } from 'esbuild'
import { readFileSync, writeFileSync, rmSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const tmp = new URL('../node_modules/.nour-grown.mjs', import.meta.url).pathname
await build({
  stdin: { contents: "export { GROWN } from './src/components/GrownAvatars'; export { renderToStaticMarkup } from 'react-dom/server.node'", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', outfile: tmp, banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" }
})
const { GROWN, renderToStaticMarkup } = await import(pathToFileURL(tmp).href)
rmSync(tmp)
// اللون رمادي 128 مؤقتًا، فأي رمادي في الناتج معناه لون الطالب أفتح أو أغمق
const svg = (a) =>
  renderToStaticMarkup(a.draw('#808080', '#010203')).replaceAll('#010203', '{s}').replace(/#([0-9a-f]{2})\1\1\b/g, (m, h) => {
    const n = parseInt(h, 16) - 128
    return n === 127 ? m : n ? `{c${n > 0 ? '+' : ''}${n}}` : '{c}'
  })
const rows = Object.entries(GROWN).map(([k, a]) => `  ${k}: ${JSON.stringify({ ar: a.ar, en: a.en, human: !!a.human, grown: true, svg: svg(a) })}`)
const file = new URL('../public/nour/characters.js', import.meta.url)
const mark = '\n// صور الكبار (مكتوبة من scripts/nour-grown.mjs)\n'
writeFileSync(file, readFileSync(file, 'utf8').split(mark)[0].trimEnd() + mark + `Object.assign(CHARS, {\n${rows.join(',\n')}\n})\n`)
