import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

export type Lang = 'ar' | 'en'

export const APP_NAME = { ar: 'مُرْتَقٍ', en: 'Murtaqi' }

// كل مفتاح: [عربي، إنجليزي]
const DICT = {
  tagline: ['اقرأ وارتقِ ورتّل', 'Read, rise and recite'],
  hadith: [
    '«يُقالُ لصاحبِ القرآنِ: اقرأْ وارتقِ ورتِّلْ كما كنتَ ترتِّلُ في الدنيا، فإنَّ منزلَك عند آخرِ آيةٍ تقرؤها»',
    '“It will be said to the companion of the Quran: Read, rise and recite as you used to recite in the world, for your rank is at the last verse you recite.”'
  ],
  hadithRef: ['رواه أبو داود والترمذي', 'Abu Dawud & Tirmidhi'],
  login: ['دخول', 'Log in'],
  logout: ['خروج', 'Log out'],
  signup: ['حساب جديد', 'Sign up'],
  username: ['اسم المستخدم', 'Username'],
  usernameHint: ['حروف عربي أو إنجليزي وأرقام، من غير مسافات', 'Letters & numbers, no spaces'],
  teacherCode: ['كود المدرس', 'Teacher code'],
  codeHint: ['اطلبه من المدرس بتاعك (المدرسين: اكتبوا كلمة السر هنا)', 'Ask your teacher (teachers: type your password here)'],
  loginHelp: ['أول مرة؟ اكتب اسم مستخدم جديد من اختيارك وكود المدرس، والحساب هيتعمل لوحده ويستنى موافقة المدرس.', 'First time? Pick a new username and enter your teacher code; your account waits for teacher approval.'],
  enter: ['ادخل', 'Enter'],
  teacherSignup: ['تسجيل مدرس جديد', 'New teacher sign-up'],
  teacherSignupHint: ['حساب المدرس بيحتاج موافقة الإدارة قبل ما يشتغل.', 'Teacher accounts need admin approval.'],
  backToLogin: ['رجوع للدخول', 'Back to login'],
  err_invalid_username: ['اسم المستخدم لازم يكون من 3 لـ 24 حرف أو رقم، من غير مسافات أو رموز', 'Username: 3-24 letters/numbers, no spaces'],
  err_missing_code: ['اكتب الكود', 'Enter the code'],
  err_username_taken: ['اسم المستخدم ده مستخدم قبل كده، اختار اسم تاني', 'Username taken, choose another'],
  err_password_short: ['كلمة السر لازم تبقى 6 حروف أو أرقام على الأقل', 'Password must be at least 6 characters'],
  err_wrong_code: ['اسم المستخدم ده موجود، بس الكود مش كود المدرس بتاعه. لو ده مش حسابك اختار اسم تاني.', 'This username exists but the code does not match its teacher. If it is not yours, pick another name.'],
  err_unknown_code: ['الكود ده مش صحيح، اتأكد منه مع المدرس', 'Code not found, check with your teacher'],
  err_bad_login: ['اسم المستخدم أو كلمة السر غلط', 'Wrong username or password'],
  err_server_error: ['مش قادر أوصل للسيرفر، جرّب تاني', 'Cannot reach the server, try again'],
  err_server_not_configured: ['السيرفر لسه مش متظبط (متغيرات Vercel ناقصة، شوف README)', 'Server not configured (see README)'],
  pendingFamilyWait: ['طلبك وصل لـ {name}. أول ما يوافق هتقدر تضيف أولادك وتبدأ.', 'Your request reached {name}. Once approved you can add your kids.'],
  myCode: ['كود الدعوة بتاعك', 'Your invite code'],
  codeShareHint: ['ابعته لأولياء الأمور: يدخلوا باسم مستخدم من اختيارهم + الكود ده، وهتلاقي طلبهم هنا.', 'Share it with parents: they enter any username + this code, then you approve them here.'],
  newCode: ['كود جديد', 'New code'],
  newCodeWarn: ['الكود القديم هيبطل، وكل أسرك هيدخلوا بالكود الجديد. متأكد؟', 'The old code will stop working; all your families will use the new one. Sure?'],
  copy: ['نسخ', 'Copy'],
  copied: ['اتنسخ ✓', 'Copied ✓'],
  shareMsg: ['السلام عليكم 🌙\nادخل على تطبيق مُرْتَقٍ: {url}\nاكتب اسم مستخدم من اختيارك، والكود ده: {code}', 'Join Murtaqi: {url}\nPick a username and use this code: {code}'],
  share: ['مشاركة', 'Share'],
  code: ['الكود', 'Code'],
  password: ['كلمة السر', 'Password'],
  passwordHint: ['6 حروف أو أرقام على الأقل', 'At least 6 characters'],
  displayName: ['الاسم اللي يظهر', 'Display name'],
  badLogin: ['الإيميل أو كلمة السر غلط', 'Wrong email or password'],
  passwordChanged: ['تم تغيير كلمة السر ✓', 'Password changed ✓'],
  changePassword: ['تغيير كلمة السر', 'Change password'],
  newPassword: ['كلمة السر الجديدة', 'New password'],
  needServerKey: ['لازم تضيف SUPABASE_SERVICE_ROLE_KEY في Vercel الأول (شوف README)', 'Add SUPABASE_SERVICE_ROLE_KEY in Vercel first (see README)'],
  notConfigured: ['التطبيق لسه مش متوصل بـ Supabase. شوف ملف README.', 'App is not connected to Supabase yet. See README.'],
  pendingTitle: ['حسابك مستني الموافقة', 'Your account is awaiting approval'],
  pendingBody: ['أول ما الإدارة توافق على حسابك كمدرس هتقدر تدخل وتشوف طلابك.', 'Once the admin approves you, you can see your students.'],
  familyRequests: ['أسر جديدة مستنية موافقتك', 'New families awaiting approval'],
  pendingFamilies: ['أسر مستنية موافقة', 'Pending families'],
  requestedTeacher: ['المدرس المطلوب', 'Requested teacher'],
  account: ['الحسابات', 'Accounts'],
  rejectedBody: ['للأسف الطلب ده اترفض. كلّم الإدارة.', 'This request was rejected. Contact the admin.'],
  refresh: ['تحديث', 'Refresh'],
  whoIsReading: ['مين هيقرأ النهارده؟', "Who's reading today?"],
  parent: ['ولي الأمر', 'Parent'],
  addChild: ['إضافة طفل', 'Add child'],
  editChild: ['تعديل بيانات الطفل', 'Edit child'],
  childName: ['اسم الطفل', "Child's name"],
  chooseAvatar: ['اختار شخصيتك', 'Choose your character'],
  chooseWorld: ['اختار عالمك', 'Choose your world'],
  chooseTeacher: ['اختار المدرس', 'Choose teacher'],
  noTeacher: ['بدون مدرس دلوقتي', 'No teacher for now'],
  direction: ['اتجاه الرحلة', 'Journey direction'],
  dirDesc: ['من الناس للفاتحة (جزء عمّ الأول)', 'From An-Nas upward (Juz Amma first)'],
  dirAsc: ['من الفاتحة للناس', 'From Al-Fatihah onward'],
  save: ['حفظ', 'Save'],
  saved: ['اتحفظ ✓', 'Saved ✓'],
  cancel: ['إلغاء', 'Cancel'],
  delete: ['حذف', 'Delete'],
  confirmDelete: ['متأكد إنك عايز تحذف؟', 'Are you sure you want to delete?'],
  back: ['رجوع', 'Back'],
  next: ['التالي', 'Next'],
  close: ['إغلاق', 'Close'],
  edit: ['تعديل', 'Edit'],
  loading: ['لحظة...', 'Loading...'],
  error: ['حصلت مشكلة', 'Something went wrong'],
  waitingTeacher: ['مستني موافقة المدرس', 'Waiting for teacher'],
  enterPin: ['اكتب رقم ولي الأمر السري', 'Enter parent PIN'],
  wrongPin: ['الرقم غلط', 'Wrong PIN'],
  setPin: ['رقم سري لولي الأمر (اختياري)', 'Parent PIN (optional)'],
  pinHint: ['عشان الأطفال ما يدخلوش صفحة ولي الأمر. سيبه فاضي لو مش عايز.', 'Keeps kids out of the parent area. Leave empty to disable.'],
  // kid
  hello: ['أهلاً يا', 'Hi'],
  journey: ['رحلتي', 'My journey'],
  newHifz: ['الحفظ الجديد', 'New memorization'],
  review: ['المراجعة', 'Review'],
  tajweed: ['التجويد', 'Tajweed'],
  me: ['أنا', 'Me'],
  myRank: ['منزلتك دلوقتي', 'Your rank now'],
  ayah: ['آية', 'Ayah'],
  ayahs: ['آيات', 'Ayahs'],
  juz: ['الجزء', 'Juz'],
  memorized: ['محفوظة', 'Memorized'],
  inProgress: ['جاري حفظها', 'In progress'],
  notStarted: ['لسه', 'Not started'],
  stumbles: ['مرات التعثر', 'Stumbles'],
  stumblesShort: ['تعثر', 'slips'],
  sessionsCount: ['عدد الحلقات', 'Sessions'],
  lastReview: ['آخر مراجعة', 'Last review'],
  never: ['لسه ما اتراجعتش', 'Never'],
  daysAgo: ['من {n} يوم', '{n} days ago'],
  today: ['النهارده', 'Today'],
  strength: ['قوة الحفظ', 'Memory strength'],
  needsReview: ['محتاجة مراجعة', 'Needs review'],
  reviewSuggest: ['اقتراحات المراجعة', 'Suggested reviews'],
  noMemorizedYet: ['لما تحفظ سور هتظهر هنا عشان تراجعها 🌱', 'Memorized surahs will show up here 🌱'],
  level: ['المستوى', 'Level'],
  points: ['نقطة', 'pts'],
  badges: ['الأوسمة', 'Badges'],
  stars: ['نجوم', 'Stars'],
  changeWorld: ['غيّر العالم', 'Change world'],
  exitKid: ['تغيير الطفل', 'Switch child'],
  surahProgress: ['التقدم في السورة', 'Progress in surah'],
  history: ['السجل', 'History'],
  noSessions: ['لسه مافيش حلقات متسجلة', 'No sessions yet'],
  teacherNote: ['ملاحظة المدرس', "Teacher's note"],
  score: ['الدرجة', 'Score'],
  mistakes: ['أخطاء الحفظ', 'Memorization mistakes'],
  tajweedMistakes: ['أخطاء التجويد', 'Tajweed mistakes'],
  from: ['من آية', 'From'],
  to: ['إلى آية', 'To'],
  date: ['التاريخ', 'Date'],
  kind: ['النوع', 'Type'],
  surahWord: ['السورة', 'Surah'],
  // parent
  parentArea: ['صفحة ولي الأمر', 'Parent area'],
  notes: ['الملاحظات', 'Notes'],
  writeNote: ['اكتب ملاحظة أو رد للمدرس...', 'Write a note for the teacher...'],
  send: ['إرسال', 'Send'],
  quickReplies: ['حاضر|إن شاء الله هنراجعها|تمام، شكرًا|هنحاول أكتر الأسبوع ده', 'OK|We will review it|Thanks!|We will try harder'],
  latest: ['آخر الحلقات', 'Latest sessions'],
  thisWeek: ['الأسبوع ده', 'This week'],
  avgScore: ['متوسط الدرجة', 'Average score'],
  surahsMemorized: ['سور محفوظة', 'Surahs memorized'],
  ayahsMemorized: ['آيات محفوظة', 'Ayahs memorized'],
  openKid: ['افتح كطفل', 'Open as child'],
  settings: ['الإعدادات', 'Settings'],
  teacherLabel: ['المدرس', 'Teacher'],
  // teacher
  myStudents: ['طلابي', 'My students'],
  requests: ['طلبات انضمام', 'Join requests'],
  accept: ['قبول', 'Accept'],
  reject: ['رفض', 'Reject'],
  noStudents: ['لسه مافيش طلاب. اطلب من أولياء الأمور يختاروك وهما بيضيفوا أولادهم.', 'No students yet. Ask parents to pick you when adding their kids.'],
  addSession: ['تسجيل حلقة', 'Record session'],
  editSession: ['تعديل الحلقة', 'Edit session'],
  markMemorized: ['علّم السورة كمحفوظة', 'Mark surah memorized'],
  unmarkMemorized: ['شيل علامة الحفظ', 'Unmark memorized'],
  lastSession: ['آخر حلقة', 'Last session'],
  family: ['الأسرة', 'Family'],
  search: ['بحث...', 'Search...'],
  teaching: ['التدريس', 'Teaching'],
  myFamily: ['أسرتي', 'My family'],
  // admin
  admin: ['الإدارة', 'Admin'],
  teachers: ['المدرسين', 'Teachers'],
  pendingTeachers: ['مدرسين مستنيين موافقة', 'Pending teachers'],
  approve: ['موافقة', 'Approve'],
  allStudents: ['كل الطلاب', 'All students'],
  families: ['الأسر', 'Families'],
  stats: ['أرقام', 'Stats'],
  reassign: ['نقل لمدرس', 'Move to teacher'],
  tajweedContent: ['محتوى التجويد', 'Tajweed content'],
  // tajweed
  tuhfa: ['رحلة تحفة الأطفال', 'Tuhfat al-Atfal journey'],
  verses: ['الأبيات', 'Verses'],
  versesSoon: ['الأبيات هتتضاف قريب إن شاء الله', 'Verses coming soon'],
  iMemorizedVerses: ['حفظت الأبيات ✓', 'I memorized the verses ✓'],
  play: ['العب', 'Play'],
  whatRule: ['إيه الحكم هنا؟', "What's the rule here?"],
  listen: ['اسمع الشيخ', 'Listen'],
  correct: ['صح! برافو 🎉', 'Correct! 🎉'],
  wrong: ['مش مظبوط، الصح:', 'Not quite, the answer is:'],
  yourScore: ['نتيجتك', 'Your score'],
  playAgain: ['العب تاني', 'Play again'],
  noQuestions: ['لسه مافيش أسئلة للدرس ده', 'No questions for this lesson yet'],
  locked: ['مقفول — خلّص اللي قبله', 'Locked — finish the previous one'],
  lesson: ['الدرس', 'Lesson'],
  questions: ['الأسئلة', 'Questions'],
  addLesson: ['إضافة درس', 'Add lesson'],
  addQuestion: ['إضافة سؤال', 'Add question'],
  prompt: ['المثال (الكلمة)', 'Example (word)'],
  audioUrl: ['رابط الصوت (اختياري)', 'Audio URL (optional)'],
  choices: ['الاختيارات (كل واحد في سطر)', 'Choices (one per line)'],
  rightAnswer: ['رقم الإجابة الصح', 'Correct choice #'],
  explanation: ['الشرح', 'Explanation'],
  titleAr: ['العنوان بالعربي', 'Arabic title'],
  titleEn: ['العنوان بالإنجليزي', 'English title'],
  summaryAr: ['الشرح بالعربي', 'Arabic summary'],
  summaryEn: ['الشرح بالإنجليزي', 'English summary'],
  versesHint: ['كل بيت في سطر، وبين الشطرين علامة *', 'One verse per line, halves separated by *'],
  position: ['الترتيب', 'Order'],
  install: ['ثبّت التطبيق', 'Install app'],
  iosInstall: ['على الآيفون: من Safari دوس على زرار المشاركة ⬆️ وبعدين «إضافة إلى الشاشة الرئيسية»', 'On iPhone: in Safari tap Share ⬆️ then “Add to Home Screen”'],
  language: ['English', 'العربية']
} as const

export type TKey = keyof typeof DICT

interface I18nCtx {
  lang: Lang
  dir: 'rtl' | 'ltr'
  t: (k: TKey, vars?: Record<string, string | number>) => string
  setLang: (l: Lang) => void
  toggle: () => void
}

const Ctx = createContext<I18nCtx>(null as unknown as I18nCtx)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      return (localStorage.getItem('murtaqi.lang') as Lang) || 'ar'
    } catch {
      return 'ar'
    }
  })
  const dir = lang === 'ar' ? 'rtl' : 'ltr'

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = dir
    try {
      localStorage.setItem('murtaqi.lang', lang)
    } catch {}
  }, [lang, dir])

  const t = (k: TKey, vars?: Record<string, string | number>) => {
    let s: string = DICT[k]?.[lang === 'ar' ? 0 : 1] ?? k
    if (vars) for (const [key, v] of Object.entries(vars)) s = s.replace(`{${key}}`, String(v))
    return s
  }

  return (
    <Ctx.Provider value={{ lang, dir, t, setLang: setLangState, toggle: () => setLangState(lang === 'ar' ? 'en' : 'ar') }}>
      {children}
    </Ctx.Provider>
  )
}

export const useI18n = () => useContext(Ctx)
