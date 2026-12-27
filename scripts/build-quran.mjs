// يقسم نص مجمع الملك فهد (حفص v18) لملف لكل سورة، من غير أي تغيير في حروف النص.
//   node scripts/build-quran.mjs <hafsData_v18.json>   → بيبني public/quran
//   node scripts/build-quran.mjs                       → بيتأكد إن الملفات ما اتغيرتش (بيشتغل قبل كل build)
import fs from 'node:fs'
import { createHash } from 'node:crypto'

const DIR = new URL('../public/quran/', import.meta.url)
const SHA = '8deaa8d012a265b60bf216ed57be089b20f08d21338741c4f210b423da750596'
const src = process.argv[2]
if (src) {
  const rows = JSON.parse(fs.readFileSync(src, 'utf8'))
  for (let n = 1; n <= 114; n++) {
    const v = rows.filter((r) => r.sora === n).map((r) => [r.page, r.aya_text])
    fs.writeFileSync(new URL(`${n}.json`, DIR), JSON.stringify(v))
  }
}
const h = createHash('sha256')
let ayahs = 0
for (let n = 1; n <= 114; n++) {
  const text = fs.readFileSync(new URL(`${n}.json`, DIR), 'utf8')
  ayahs += JSON.parse(text).length
  h.update(text)
}
const got = h.digest('hex')
if (ayahs !== 6236 || (got !== SHA && !src)) {
  console.error('نص المصحف اتغيّر عن الأصل. رجّع public/quran من git.', ayahs, got)
  process.exit(1)
}
console.log(`quran ok: ${ayahs} ayahs ${got}`)
