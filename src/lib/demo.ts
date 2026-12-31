// الطالب التجريبي: نفس صفحات التطبيق الحقيقية، بس بياناته في الذاكرة ومفيش حاجة منها بتوصل لقاعدة البيانات.
// supabase.ts بيحوّل أي طلب فيه DEMO_ID لهنا، وبيرجع زي الأول مع تحديث الصفحة.
export const DEMO_ID = 'mrtq-demo-kid'
const PREFIX = 'mrtq-demo-'
export const isDemo = (id?: string | null) => id === DEMO_ID

type Row = Record<string, unknown>
const ago = (days: number) => new Date(Date.now() - days * 86400000).toISOString()
const day = (days: number) => ago(days).slice(0, 10)

const KEYS: Record<string, string[]> = {
  surah_status: ['learner_id', 'surah'],
  sticker_wishes: ['learner_id'],
  certificate_names: ['learner_id'],
  homework: ['learner_id', 'kind'],
  homework_ticks: ['learner_id', 'kind', 'surah'],
  tajweed_progress: ['learner_id', 'lesson_id'],
  tajweed_homework: ['learner_id', 'lesson_id'],
  tajweed_checks: ['learner_id', 'lesson_id'],
  learner_rooms: ['learner_id'],
  session_plans: ['learner_id', 'started_at']
}

function seed(): Record<string, Row[]> {
  const session = (n: number, days: number, kind: string, surah: number, to_ayah: number, score: number, mistakes = 0, teacher_note: string | null = null, tajweed_mistakes = 0): Row => ({
    id: `${PREFIX}s${n}`, learner_id: DEMO_ID, teacher_id: `${PREFIX}teacher`, session_date: day(days), created_at: ago(days),
    kind, surah, from_ayah: 1, to_ayah, score, mistakes, tajweed_mistakes, teacher_note
  })
  // مراجعة كذا سورة في حلقة واحدة = نفس وقت التسجيل
  const review = [114, 113, 112, 111].map((s, i) => ({ ...session(20 + i, 3, 'review', s, [6, 5, 4, 5][i], [10, 9, 10, 7][i], i === 3 ? 2 : 0, i === 3 ? 'راجع آخر آيتين' : null), created_at: ago(3) }))
  // سجل 6 شهور عشان الإحصائيات يبقى فيها حاجة تتشاف: بداية كويسة، نزول، انقطاع، وبعدين تحسّن
  const scores = [7, 8, 7, 8, 9, 8, 9, 8, 9, 6, 5, 6, 5, 7, 7, 8, 8, 9, 9, 10]
  const history = scores.map((sc, i) => session(100 + i, 175 - i * 8 - (i >= 13 ? 0 : 6), i % 3 ? 'review' : 'new', 114 - (i % 7), 3, sc, Math.max(0, 9 - sc)))
  return {
    learners: [{ id: DEMO_ID, family_id: `${PREFIX}family`, teacher_id: `${PREFIX}teacher`, name: 'يوسف', avatar: 'hero-0-2', world: 'space', juz_worlds: {}, direction: 'desc', status: 'active', created_at: ago(60) }],
    profiles: [
      { id: `${PREFIX}family`, username: 'demo', display_name: 'أسرة تجريبية', role: 'family', status: 'active', requested_teacher_id: `${PREFIX}teacher` },
      { id: `${PREFIX}teacher`, username: 'demo', display_name: 'الشيخ أحمد', role: 'teacher', status: 'active', requested_teacher_id: null }
    ],
    surah_status: [114, 113, 112, 111, 110, 109, 108, 107, 106].map((surah, i) => ({ learner_id: DEMO_ID, surah, status: 'memorized', updated_at: ago(45 - i * 4) })),
    sessions: [
      session(1, 1, 'new', 105, 5, 9, 1, 'ما شاء الله، حفظ ممتاز', 1),
      ...review,
      session(2, 8, 'new', 106, 4, 8, 1),
      session(3, 12, 'new', 107, 7, 7, 3, null, 1),
      session(4, 15, 'review', 110, 3, 9),
      ...history
    ],
    notes: [
      { id: `${PREFIX}n1`, learner_id: DEMO_ID, session_id: null, author_id: `${PREFIX}teacher`, author_name: 'الشيخ أحمد', author_role: 'teacher', body: 'مستوى يوسف في تحسّن، شجّعوه على المراجعة يوميًا.', created_at: ago(3) }
    ],
    learner_stickers: ['🏎️', '🚀', '🏎️', '🦁', '🌟'].map((sticker, i) => ({ id: `${PREFIX}k${i}`, learner_id: DEMO_ID, sticker, created_at: ago(1 + i * 4) })),
    sticker_wishes: [{ learner_id: DEMO_ID, sticker: '🚁', created_at: ago(1) }],
    certificate_names: [],
    homework: [
      { learner_id: DEMO_ID, kind: 'review', surahs: [110, 109, 108, 107], note: 'ركّز على مخارج الحروف', due_date: day(-3), updated_at: ago(1) },
      { learner_id: DEMO_ID, kind: 'new', surahs: [104], note: null, due_date: day(-3), updated_at: ago(1) }
    ],
    session_plans: [
      { learner_id: DEMO_ID, started_at: ago(1), assigned: { new: [104], ranges: { 104: [1, 5] }, review: [110, 109, 108, 107], notes: { review: 'ركّز على مخارج الحروف' }, done: true } },
      { learner_id: DEMO_ID, started_at: ago(8), assigned: { new: [105], review: [114, 113, 112, 111], notes: {}, done: true } }
    ],
    call_log: [1, 3, 8].map((days, i) => ({ id: `${PREFIX}c${i}`, learner_id: DEMO_ID, started_at: ago(days), last_at: new Date(Date.now() - days * 86400000 + [15, 22, 9][i] * 60000).toISOString() })),
    homework_ticks: [110, 109].map((surah) => ({ learner_id: DEMO_ID, kind: 'review', surah })),
    tajweed_progress: []
  }
}

let db = seed()
export const resetDemo = () => {
  db = seed()
}

/** شكل صفحة الطالب التجريبي: أطفال ولا كبار */
export const setDemoGrown = (grown: boolean) => {
  Object.assign(db.learners[0], { juz_worlds: grown ? { _look: 'grown' } : {} })
}

/** بيرجّع رد لو الطلب بتاع الطالب التجريبي، و null لو طلب حقيقي */
export function demoFetch(input: RequestInfo | URL, init?: RequestInit): Response | null {
  const url = new URL(input instanceof Request ? input.url : String(input))
  const table = url.pathname.match(/\/rest\/v1\/(\w+)$/)?.[1]
  if (!table) return null
  const method = (init?.method ?? 'GET').toUpperCase()
  const body: Row | Row[] | null = typeof init?.body === 'string' ? JSON.parse(init.body) : null
  const ours = (v: unknown) => typeof v === 'string' && v.startsWith(PREFIX)
  const list = body == null ? [] : Array.isArray(body) ? body : [body]

  const filters: [string, string[]][] = []
  for (const [k, v] of url.searchParams) {
    if (v.startsWith('eq.')) filters.push([k, [v.slice(3)]])
    else if (v.startsWith('in.(')) filters.push([k, v.slice(4, -1).split(',').map((x) => x.replace(/^"|"$/g, ''))])
  }
  const isOurs = filters.some(([, v]) => v.some(ours)) || (method === 'POST' && list.some((r) => ours(r.learner_id)))
  if (!isOurs) return null

  const rows = (db[table] ??= [])
  const hit = (r: Row) => filters.every(([k, v]) => v.includes(String(r[k])))
  const json = (status: number, data?: unknown) => new Response(data === undefined ? null : JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })

  if (method === 'GET') {
    const found = rows.filter(hit)
    const by = (url.searchParams.get('order') ?? '').split(',').filter(Boolean).map((o) => o.split('.'))
    found.sort((a, b) => {
      for (const [k, dir] of by) {
        const d = String(a[k]).localeCompare(String(b[k])) * (dir === 'desc' ? -1 : 1)
        if (d) return d
      }
      return 0
    })
    if (new Headers(init?.headers).get('Accept')?.includes('vnd.pgrst.object')) return found[0] ? json(200, found[0]) : json(406, { code: 'PGRST116', details: '0 rows', message: '' })
    const offset = Number(url.searchParams.get('offset') ?? 0)
    return json(200, found.slice(offset, offset + Number(url.searchParams.get('limit') ?? 1000)))
  }
  if (method === 'POST') {
    const created_at = new Date().toISOString()
    const out: Row[] = []
    for (const r of list) {
      const keys = KEYS[table]
      const i = keys ? rows.findIndex((x) => keys.every((k) => x[k] === r[k])) : -1
      const row = i >= 0 ? { ...rows[i], ...r } : { id: PREFIX + crypto.randomUUID(), created_at, ...r }
      i >= 0 ? (rows[i] = row) : rows.push(row)
      out.push(row)
    }
    return json(201, new Headers(init?.headers).get('Accept')?.includes('vnd.pgrst.object') ? out[0] : out)
  }
  if (method === 'PATCH') {
    const found = rows.filter(hit)
    found.forEach((r) => Object.assign(r, body))
    return json(200, found)
  }
  if (method === 'DELETE') db[table] = rows.filter((r) => !hit(r))
  return json(200, [])
}
