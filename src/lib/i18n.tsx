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
  usernameHint: ['ده اللي هتدخل بيه كل مرة، فاحفظه. من غير مسافات', 'You log in with this, so remember it. No spaces'],
  teacherCode: ['كود المدرس', 'Teacher code'],
  codeHint: ['المدرس بيبعتهولك، ومحتاجه أول مرة بس', 'Your teacher sends it. Needed the first time only'],
  imTeacher: ['أنا مدرس', "I'm a teacher"],
  imParent: ['أنا ولي أمر', "I'm a parent"],
  imTeacherSub: ['أسجّل الحلقات وأتابع طلابي', 'Record sessions and follow students'],
  imParentSub: ['أتابع أولادي وتقدمهم', "Follow my kids' progress"],
  teacherLogin: ['دخول المدرس', 'Teacher login'],
  parentLogin: ['دخول ولي الأمر', 'Parent login'],
  firstTime: ['أول مرة؟ اعمل حساب جديد', 'First time? Create an account'],
  haveAccount: ['عندي حساب، دخول', 'I have an account'],
  createAccount: ['اعمل الحساب', 'Create account'],
  forgotParent: ['نسيت كلمة السر؟ كلّم المدرس يعملك واحدة جديدة.', 'Forgot it? Ask your teacher to set a new one.'],
  forgotTeacher: ['نسيت كلمة السر؟ كلّم الإدارة تعملك واحدة جديدة.', 'Forgot it? Ask the admin to set a new one.'],
  enter: ['ادخل', 'Enter'],
  teacherSignup: ['حساب مدرس جديد', 'New teacher account'],
  parentSignup: ['حساب ولي أمر جديد', 'New parent account'],
  parentSignupHint: ['بعد ما تعمل الحساب، المدرس بيوافق عليه وبعدها تضيف أولادك.', 'After sign-up the teacher approves you, then you add your kids.'],
  teacherSignupHint: ['حساب المدرس بيحتاج موافقة الإدارة قبل ما يشتغل.', 'Teacher accounts need admin approval.'],
  err_invalid_username: ['اسم المستخدم لازم يكون من 3 لـ 24 حرف أو رقم، من غير مسافات أو رموز', 'Username: 3-24 letters/numbers, no spaces'],
  err_missing_code: ['اكتب كود المدرس', 'Enter the teacher code'],
  err_missing_password: ['اكتب كلمة السر', 'Enter your password'],
  err_username_taken: ['اسم المستخدم ده محجوز لحد تاني. اختار اسم تاني، وده مش هيغيّر اسمك اللي بيظهر للناس.', 'That username is taken. Pick another; your displayed name stays the same.'],
  err_full_name: ['اكتب الاسم الثنائي، مثلاً: عبد الله محمود', 'Enter first and last name'],
  fullName: ['الاسم الثنائي', 'Full name'],
  fullNameHint: ['ده اللي بيظهر للناس، مثلاً: عبد الله محمود', 'This is what others see, e.g. Omar Hassan'],
  useName: ['استخدم الاسم ده:', 'Use this one:'],
  err_password_short: ['كلمة السر لازم تبقى 6 حروف أو أرقام على الأقل', 'Password must be at least 6 characters'],
  err_needs_password: ['حسابك لسه مالوش كلمة سر. دوس «أول مرة؟ اعمل حساب جديد»، واكتب نفس اسم المستخدم وكلمة سر جديدة وكود المدرس بتاعك، وهتلاقي أولادك زي ما هم.', 'Your account has no password yet. Tap “First time?”, enter the same username, a new password and your teacher code. Your kids will still be there.'],
  err_too_many: ['محاولات كتير غلط. استنى 5 دقايق وجرّب تاني.', 'Too many tries. Wait 5 minutes and try again.'],
  err_unknown_code: ['الكود ده مش صحيح، اتأكد منه مع المدرس', 'Code not found, check with your teacher'],
  err_bad_login: ['اسم المستخدم أو كلمة السر غلط', 'Wrong username or password'],
  err_server_error: ['مش قادر أوصل للسيرفر، جرّب تاني', 'Cannot reach the server, try again'],
  err_server_not_configured: ['السيرفر لسه مش متظبط (متغيرات Vercel ناقصة، شوف README)', 'Server not configured (see README)'],
  pendingFamilyWait: ['طلبك وصل لـ {name}. أول ما يوافق هتقدر تضيف أولادك وتبدأ.', 'Your request reached {name}. Once approved you can add your kids.'],
  myCode: ['كود الدعوة بتاعك', 'Your invite code'],
  codeShareHint: ['ابعته لأولياء الأمور: يكتبوه مرة واحدة وهما بيعملوا الحساب، وهتلاقي طلبهم هنا.', 'Send it to parents: they enter it once when signing up, then you approve them here.'],
  newCode: ['كود جديد', 'New code'],
  newCodeWarn: ['الكود القديم هيبطل، وأي ولي أمر جديد هيحتاج الكود الجديد. الأسر المسجلة مش هتتأثر. متأكد؟', 'The old code stops working for new sign-ups. Families with a password are not affected. Sure?'],
  copy: ['نسخ', 'Copy'],
  copied: ['اتنسخ ✓', 'Copied ✓'],
  shareMsg: ['السلام عليكم 🌙\nادخل على تطبيق مُرْتَقٍ: {url}\nدوس «أنا ولي أمر» وبعدين «أول مرة؟ اعمل حساب جديد»\nكود المدرس: {code}', 'Join Murtaqi: {url}\nTap “I\'m a parent”, then “First time?”\nTeacher code: {code}'],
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
  rewards: ['جوائزي', 'Rewards'],
  rewardsAdult: ['الملصقات والشهادات', 'Stickers & certificates'],
  stickers: ['الملصقات', 'Stickers'],
  certificates: ['الشهادات', 'Certificates'],
  stickerAlbum: ['ألبوم الملصقات', 'Sticker album'],
  stickerGive: ['ملصق هدية (اختياري)', 'Gift sticker (optional)'],
  stickerGiveNow: ['إديله ملصق', 'Give a sticker'],
  stickerFail: ['الحلقة اتسجلت، بس الملصق ما اتبعتش. جرّب تديهوله من صفحة الطالب.', 'Session saved, but the sticker was not sent. Try again from the student page.'],
  stickerMine: ['الملصق ده معاك!', 'You have this one!'],
  stickerWant: ['نفسك في الملصق ده؟', 'Want this sticker?'],
  askTeacher: ['اطلبه من المدرس', 'Ask your teacher'],
  askAgain: ['عايز واحد كمان', 'I want another one'],
  wishSent: ['طلبته من المدرس. شد حيلك في الحلقة الجاية!', 'You asked for this one. Do your best next time!'],
  wishTeacher: ['الطفل نفسه في الملصق ده', 'The child asked for this one'],
  giftTitle: ['المدرس بعتلك هدية!', 'A gift from your teacher!'],
  giftOpen: ['افتح الهدية', 'Open the gift'],
  stickerYours: ['ما شاء الله! ده بقى بتاعك', 'Well done! It is yours'],
  yay: ['الحمد لله 🎉', 'Hooray 🎉'],
  certNew: ['مبارك! عندك شهادة جديدة', 'You earned a certificate!'],
  certMore: ['معاك {n} شهادات جديدة، هتلاقيهم كلهم في «جوائزي».', 'You have {n} new certificates. Find them in Rewards.'],
  certName: ['الاسم على الشهادة', 'Name on certificate'],
  certNameHint: ['بيتغير على كل شهادات الطفل، واسمه في التطبيق بيفضل زي ما هو.', "Applies to all this child's certificates only."],
  noCerts: ['أول ما سورة تتحفظ، شهادتها هتظهر هنا 📜', 'Certificates appear here after the first surah 📜'],
  rewardsSetup: ['الملصقات لسه محتاجة تتفعّل من الإدارة.', 'Stickers still need to be enabled by the admin.'],
  download: ['تنزيل', 'Download'],
  playAll: ['شغّل الكل', 'Play all'],
  pause: ['وقّف', 'Pause'],
  repeat: ['عدد مرات التكرار', 'Repeat'],
  slow: ['أبطأ', 'Slow'],
  verseTip: ['دوس على أي بيت تسمعه لوحده. و🔁 كام مرة يتعاد عشان تحفظه.', 'Tap any verse to hear it alone. 🔁 sets how many times it repeats.'],
  audioError: ['الصوت مش راضي يشتغل. اتأكد من النت وجرّب تاني.', 'The audio could not play. Check your connection and try again.'],
  versesFixed: ['أبيات الدرس ده متظبطة مع صوت القراءة، فمش بتتعدل من هنا.', 'These verses are synced to the recitation and are not edited here.'],
  tuhfaMemorized: ['حفظ التحفة', 'Tuhfa progress'],
  saysMemorized: ['الطالب علّم إنه حفظ', 'Marked as memorized'],
  notMemorizedYet: ['لسه ما حفظش', 'Not yet'],
  stickerSent: ['اتبعت ✓', 'Sent ✓'],
  bulkTitle: ['السور المحفوظة', 'Memorized surahs'],
  bulkButton: ['علّم سور كتير مرة واحدة', 'Mark many surahs at once'],
  bulkHint: ['اختار جزء كامل أو دوس على السور اللي حافظها. تقدر تتنقل بين الأجزاء وتحفظ مرة واحدة في الآخر.', 'Pick a whole juz or tap surahs. Switch between juz freely, then save once.'],
  selectJuz: ['اختار جزء {n} كله', 'Select all of juz {n}'],
  clearJuz: ['شيل اختيار جزء {n} كله', 'Clear juz {n}'],
  bulkSave: ['حفظ · سور جديدة: {n}', 'Save · {n} new'],
  bulkRemoving: ['سور هتتشال منها علامة الحفظ: {n}', 'Surahs that will be unmarked: {n}'],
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
