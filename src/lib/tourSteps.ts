import type { Lang } from './i18n'

export interface TourStep {
  id: string
  /** المسار الذي يجب الانتقال إليه تلقائيًا (مثل /teacher أو /teacher/live أو /teacher/s/:id) */
  route?: string
  /** اسم القسم للعرض في فهرس النقاط */
  section?: Record<Lang, string>
  /** إجراء اختياري على الصفحة (مثل فتح تبويب معيّن) يُبث عبر حدث murtaqi:tour-action */
  action?: string
  /** CSS selector للعنصر المستهدف */
  target?: string
  icon: string
  title: Record<Lang, string>
  body: Record<Lang, string>
}

export const TOUR_UI: Record<string, Record<Lang, string>> = {
  btn: { ar: 'جولة', en: 'Tour', fi: 'Opastus' },
  welcomeTitle: { ar: 'مرحبًا بك في مُرْتَقٍ!', en: 'Welcome to Murtaqi!', fi: 'Tervetuloa Murtaqiin!' },
  welcomeBody: {
    ar: 'هل تريد أخذ جولة سريعة تأخذك في كل صفحات التطبيق خطوة بخطوة؟',
    en: 'Would you like a quick guided tour that walks you through every page step by step?',
    fi: 'Haluatko lyhyen opastuksen, joka käy läpi kaikki sivut vaihe vaiheelta?'
  },
  startFull: { ar: 'ابدأ الجولة كاملة', en: 'Start full tour', fi: 'Aloita koko opastus' },
  later: { ar: 'لاحقًا', en: 'Not now', fi: 'Ei nyt' },
  menuTitle: { ar: 'دليل مُرْتَقٍ الكامل', en: 'Complete Murtaqi Guide', fi: 'Murtaqin täysi opas' },
  menuSub: {
    ar: 'ابدأ الجولة كاملة لتتنقّل بك بين الصفحات، أو اضغط على أي نقطة للانتقال إليها مباشرة:',
    en: 'Start the full walkthrough across all pages, or tap any topic to jump straight there:',
    fi: 'Aloita koko kierros tai valitse suoraan haluamasi aihe:'
  },
  next: { ar: 'التالي', en: 'Next', fi: 'Seuraava' },
  prev: { ar: 'السابق', en: 'Back', fi: 'Edellinen' },
  done: { ar: 'إنهاء الجولة ✓', en: 'Finish tour ✓', fi: 'Lopeta opastus ✓' },
  topics: { ar: 'كل النقاط', en: 'All topics', fi: 'Kaikki aiheet' }
}

const SEC_HOME = { ar: 'الصفحة الرئيسية', en: 'Home', fi: 'Etusivu' }
const SEC_LIVE = { ar: 'غرفة الحلقة المباشرة', en: 'Live Classroom', fi: 'Videotunti' }
const SEC_STUDENT = { ar: 'صفحة الطالب', en: 'Student Page', fi: 'Oppilassivu' }

/** جولة المدرس الكاملة عبر جميع الصفحات (الرئيسية ← الغرفة المباشرة ← صفحة الطالب) */
export const TEACHER_TOUR_STEPS: TourStep[] = [
  {
    id: 't-code',
    route: '/teacher',
    section: SEC_HOME,
    action: 'teacher-home:students',
    target: '[data-tour="t-code"]',
    icon: '🔑',
    title: { ar: '1. رمز الدعوة وطلبات الأسر', en: '1. Invite Code & Requests', fi: '1. Kutsukoodi ja pyynnöt' },
    body: {
      ar: 'أول خطوة: انسخ رمز الدعوة وأرسله لأولياء الأمور على واتساب. عندما يسجّلون به تظهر طلباتهم هنا لتوافق عليها فيظهر طلابهم في قائمتك.',
      en: 'First step: share your invite code with parents. When they sign up, their requests appear here for you to approve.',
      fi: 'Ensimmäinen askel: jaa kutsukoodi vanhemmille. Kun he rekisteröityvät, hyväksy pyynnöt täällä.'
    }
  },
  {
    id: 't-cal',
    route: '/teacher',
    section: SEC_HOME,
    action: 'teacher-home:calendar',
    target: '[data-tour="t-cal"]',
    icon: '📅',
    title: { ar: '2. المواعيد والتقويم المشترك', en: '2. Calendar & Sharing', fi: '2. Kalenteri ja jakaminen' },
    body: {
      ar: 'هنا جدول مواعيدك بالكامل (شهري وأسبوعي). وعندما تحدد تاريخًا في واجب أي طالب يُضاف هنا تلقائيًا، ويمكنك مشاركة تقويمك مع المدرسين المساعدين.',
      en: 'Your full schedule (month/week). Any homework due date is added here automatically, and you can share your calendar with assistant teachers.',
      fi: 'Koko tuntiaikataulusi. Läksyjen päivät lisätään tänne automaattisesti, ja voit jakaa kalenterin apuopettajille.'
    }
  },
  {
    id: 'tl-wait',
    route: '/teacher/live',
    section: SEC_LIVE,
    target: '[data-tour="tl-wait"]',
    icon: '⏳',
    title: { ar: '3. غرفة الحلقة: الانتظار والاستدعاء', en: '3. Live Room: Waiting & Invite', fi: '3. Videotunti: Odotushuone' },
    body: {
      ar: 'عند موعد الحلقة افتح الغرفة المباشرة. الطالب الذي يدخل الانتظار يظهر هنا فتُدخله بضغطة، وإن تأخّر استدعِه من «بقية طلابي» فيصله تنبيه فوري.',
      en: 'Open the live room at lesson time. Admit waiting students with one tap, or invite late students directly from “Other students”.',
      fi: 'Avaa videotunti tunnin alkaessa. Päästä odottavat oppilaat sisään tai kutsu heidät suoraan.'
    }
  },
  {
    id: 'tl-mushaf',
    route: '/teacher/live',
    section: SEC_LIVE,
    target: '[data-tour="tl-call"]',
    icon: '📖',
    title: { ar: '4. عرض المصحف وتظليل الأخطاء لحظيًا', en: '4. Live Mushaf & Word Highlights', fi: '4. Koraani ja virhekorostukset' },
    body: {
      ar: 'داخل الغرفة اضغط «المصحف» لفتحه وعرضه أمام الطالب، وفعّل «تظليل الأخطاء» لتعليم الكلمة (أحمر حفظ، أزرق تجويد، بني تشكيل) فيراها لحظيًا وتُحفظ في صفحته.',
      en: 'Tap “Quran” to share it with the student, then enable “Highlight mistakes” (red memorization, blue tajweed, brown tashkeel) — they see it live and it stays saved.',
      fi: 'Avaa ja jaa Koraani oppilaalle ja korosta virhesanat väreittäin reaaliajassa.'
    }
  },
  {
    id: 'tl-team',
    route: '/teacher/live',
    section: SEC_LIVE,
    target: '[data-tour="tl-team"]',
    icon: '👥',
    title: { ar: '5. إضافة معلم مساعد وإرسال الطلاب', en: '5. Assistant Teacher Handoff', fi: '5. Apuopettaja' },
    body: {
      ar: 'طلابك كثيرون؟ أضف معلمًا مساعدًا هنا، ثم أرسل إليه الطالب للمراجعة بضغطة واحدة وأنت داخل الغرفة.',
      en: 'Have many students? Add an assistant teacher here and transfer a student to their room for review in one tap.',
      fi: 'Lisää apuopettaja täällä ja siirrä oppilas hänen huoneeseensa kertausta varten.'
    }
  },
  {
    id: 'ts-bulk',
    route: '/teacher/s/:studentId',
    section: SEC_STUDENT,
    action: 'teacher-student:journey',
    target: '[data-tour="ts-bulk"]',
    icon: '🏆',
    title: { ar: '6. طالب جديد؟ حدّد محفوظه دفعة واحدة', en: '6. New Student? Mark Surahs at Once', fi: '6. Uusi oppilas? Merkitse suurat kerralla' },
    body: {
      ar: 'الآن انتقلنا لصفحة الطالب. إذا كان طالبًا جديدًا، اضغط هنا لتحديد كل الأجزاء أو السور التي يحفظها مسبقًا دفعة واحدة.',
      en: 'Now we are on a student page. For a new student, tap here to mark all juz or surahs they already memorized at once.',
      fi: 'Nyt olemme oppilassivulla. Merkitse uuden oppilaan aiemmin opitut osat ja suurat kerralla täältä.'
    }
  },
  {
    id: 'ts-start',
    route: '/teacher/s/:studentId',
    section: SEC_STUDENT,
    action: 'teacher-student:journey',
    target: '[data-tour="ts-start"]',
    icon: '📝',
    title: { ar: '7. بدء الحلقة: التسميع والواجب والموعد', en: '7. Start Session: Grade, Homework & Date', fi: '7. Aloita tunti: arviointi ja läksy' },
    body: {
      ar: 'من هنا تدير الحلقة كاملة: الحفظ الجديد في صفحة والمراجعة في صفحة (وفي كل منهما الواجب السابق). ضع الدرجة والأخطاء واضغط تأكيد، وتحتها مباشرةً حدّد واجب المرة القادمة (بالآيات أو بالأرباع) وموعد الحلقة فيُضاف تلقائيًا للتقويم، ثم اعتمد التجويد وأهدِ ملصقًا واكتب لولي الأمر.',
      en: 'Run the whole session here: grade previous new & review homework, assign next homework (by ayahs or quarters), set the next date (auto-added to calendar), approve tajweed, gift a sticker, and message the parent.',
      fi: 'Hoida koko tunti täältä: arvioi uusi ja kertaus, anna seuraava läksy, aseta päivä (lisätään kalenteriin), hyväksy tajweed ja anna tarra.'
    }
  },
  {
    id: 'ts-mushaf',
    route: '/teacher/s/:studentId',
    section: SEC_STUDENT,
    action: 'teacher-student:mushaf',
    target: '[data-tour="ts-tab-mushaf"]',
    icon: '🖍️',
    title: { ar: '8. ملاحظات المصحف وتظليل الكلمات', en: '8. Mushaf Word Highlights', fi: '8. Koraanin sanakorostukset' },
    body: {
      ar: 'هنا تجد كل السور التي ظلّلت فيها كلمات خطأ للطالب، وتستطيع فتح أي سورة وتظليل أو مسح الكلمات في أي وقت.',
      en: 'View all surahs with highlighted mistakes for this student, and add or clear highlights anytime.',
      fi: 'Katso kaikki korostetut suurat ja muokkaa sanamerkintöjä milloin tahansa.'
    }
  },
  {
    id: 'ts-book',
    route: '/teacher/s/:studentId',
    section: SEC_STUDENT,
    action: 'teacher-student:sessions',
    target: '[data-tour="ts-tab-sessions"]',
    icon: '📒',
    title: { ar: '9. دفتر الحلقات وتعديل الدرجات', en: '9. Session Book & Editing', fi: '9. Tuntivihko ja muokkaus' },
    body: {
      ar: 'بعد الحلقة تجد كل شيء مرتبًا هنا. نسيت درجة؟ سجّلها. أخطأت في درجة؟ عدّلها مباشرةً من الدفتر.',
      en: 'Everything from past sessions lives here. Forgot a score or made a typo? Add or edit it right from the book.',
      fi: 'Kaikki menneet tunnit löytyvät täältä. Voit lisätä puuttuvan arvosanan tai muokata sitä helposti.'
    }
  },
  {
    id: 'ts-rewards',
    route: '/teacher/s/:studentId',
    section: SEC_STUDENT,
    action: 'teacher-student:rewards',
    target: '[data-tour="ts-tab-rewards"]',
    icon: '📜',
    title: { ar: '10. الشهادات والملصقات', en: '10. Certificates & Stickers', fi: '10. Kunniakirjat ja tarrat' },
    body: {
      ar: 'شهادات الطالب للسور والأجزاء جاهزة باسمه بحجم A4 وألوان متعددة لتنزيلها ومشاركتها مع أهله، مع ألبوم الملصقات.',
      en: 'A4 certificates for surahs and juz are ready with custom themes to download or share with family, plus the sticker album.',
      fi: 'A4-kunniakirjat suuroista ja osista ovat valmiina ladattaviksi ja jaettaviksi, sekä tarra-albumi.'
    }
  }
]

/** جولة الطالب الصغير (تتنقّل بين التبويبات تلقائيًا) */
export const KID_TOUR_STEPS: TourStep[] = [
  {
    id: 'k-next',
    action: 'kid:journey',
    target: '[data-tour="k-next"]',
    icon: '📌',
    title: { ar: '1. موعد الحلقة والواجب', en: '1. Next Session & Homework', fi: '1. Seuraava tunti ja läksy' },
    body: {
      ar: 'هنا يظهر موعد حلقتك القادمة وزر دخول الغرفة المباشرة، وتحته واجبك؛ اضغط على كل سورة بعد مراجعتها ✓.',
      en: 'See your next session time, join the live room, and tick off each homework surah once you revise it ✓.',
      fi: 'Näet seuraavan tuntisi ajan, liityt videotuntiin ja merkitset kerratut suurat tehdyiksi ✓.'
    }
  },
  {
    id: 'k-journey',
    action: 'kid:journey',
    target: '[data-tour="k-tab-journey"]',
    icon: '🗺️',
    title: { ar: '2. خريطة رحلتي', en: '2. My Journey Map', fi: '2. Matkakartta' },
    body: {
      ar: 'كل سورة تحفظها تضيء على خريطة عالمك وتزيد نجومك ومستواك!',
      en: 'Every surah you memorize lights up on your world map and grows your stars and level!',
      fi: 'Jokainen ulkoa opittu suura syttyy kartallesi ja kasvattaa tähtiäsi ja tasoasi!'
    }
  },
  {
    id: 'k-review',
    action: 'kid:review',
    target: '[data-tour="k-tab-review"]',
    icon: '📒',
    title: { ar: '3. الحلقات وملاحظات المصحف', en: '3. Sessions & Mushaf Notes', fi: '3. Tunnit ja Koraanin merkinnät' },
    body: {
      ar: 'هنا تجد جميع حلقاتك في الحفظ الجديد والمراجعة مع فلاتر حسب النوع والشهر، بالإضافة إلى المصحف بالكلمات التي ظلّلها لك المدرس.',
      en: 'Find all your New Memorization and Review sessions with type and month filters, plus the Mushaf with your teacher’s highlights.',
      fi: 'Löydät kaikki uuden opettelun ja kertauksen tuntisi suodattimilla sekä Koraanin opettajan merkinnöillä.'
    }
  },
  {
    id: 'k-tafsir',
    action: 'kid:tafsir',
    target: '[data-tour="k-tab-tafsir"]',
    icon: '💡',
    title: { ar: '4. التفسير والألعاب', en: '4. Tafsir & Games', fi: '4. Tafsir ja pelit' },
    body: {
      ar: 'اقرأ معاني السور التي حفظتها، ثم العب الألعاب الممتعة واجمع النقاط!',
      en: 'Read the meaning of the surahs you memorized, play fun games, and collect points!',
      fi: 'Lue oppimiesi suurien merkitys, pelaa hauskoja pelejä ja kerää pisteitä!'
    }
  },
  {
    id: 'k-tajweed',
    action: 'kid:tajweed',
    target: '[data-tour="k-tab-tajweed"]',
    icon: '🎧',
    title: { ar: '5. التجويد (تحفة الأطفال)', en: '5. Tajweed (Tuhfat al-Atfal)', fi: '5. Tajweed' },
    body: {
      ar: 'استمع للأبيات مع التكرار واحفظها، واضغط «حفظت الأبيات» ليعتمدها مدرسك. الأسئلة اختيارية لنجوم إضافية.',
      en: 'Listen and repeat the verses to memorize them, then tap “I memorized” for teacher approval. Quizzes are optional.',
      fi: 'Kuuntele ja toista säkeet oppiaksesi ne ulkoa. Kysymykset ovat valinnaisia lisätähtiä varten.'
    }
  },
  {
    id: 'k-rewards',
    action: 'kid:rewards',
    target: '[data-tour="k-tab-rewards"]',
    icon: '🎁',
    title: { ar: '6. جوائزي وشهاداتي', en: '6. Rewards & Certificates', fi: '6. Palkinnot ja kunniakirjat' },
    body: {
      ar: 'ألبوم ملصقاتك وشهادات تقديرك هنا! ويمكنك اختيار الملصق الذي تحبّه وطلبه من المدرس.',
      en: 'Your sticker album and certificates live here — and you can wish for your favorite sticker from your teacher!',
      fi: 'Tarra-albumisi ja kunniakirjasi ovat täällä — voit myös toivoa lempitarraasi opettajalta!'
    }
  }
]

/** جولة الطالب الكبير (+15) وتتنقّل بين التبويبات تلقائيًا */
export const STUDENT_TOUR_STEPS: TourStep[] = [
  {
    id: 's-next',
    action: 'student:home',
    target: '[data-tour="s-next"]',
    icon: '📌',
    title: { ar: '1. موعد الحلقة والواجب', en: '1. Next Session & Homework', fi: '1. Seuraava tunti ja läksy' },
    body: {
      ar: 'تابع موعد حلقتك القادمة وادخل الغرفة المباشرة عند بدئها، وعلّم على السور التي أتممت مراجعتها.',
      en: 'Check your upcoming session, join the live room, and mark homework surahs as revised.',
      fi: 'Tarkista tuleva tuntisi, liity videotuntiin ja merkitse kerratut suurat.'
    }
  },
  {
    id: 's-surahs',
    action: 'student:surahs',
    target: '[data-tour="s-tab-surahs"]',
    icon: '📖',
    title: { ar: '2. السور والأجزاء', en: '2. Surahs & Juz', fi: '2. Suurat ja osat' },
    body: {
      ar: 'استعرض جميع الأجزاء وتفاصيل تقدمك في كل سورة محفوظة.',
      en: 'Browse all juz and view your detailed progress in every surah.',
      fi: 'Selaa kaikkia osia ja katso edistymisesi jokaisessa suurassa.'
    }
  },
  {
    id: 's-review',
    action: 'student:review',
    target: '[data-tour="s-tab-review"]',
    icon: '📒',
    title: { ar: '3. الحلقات وملاحظات المصحف', en: '3. Sessions & Mushaf Notes', fi: '3. Tunnit ja Koraanin merkinnät' },
    body: {
      ar: 'استعرض سجل حلقاتك في الجديد والمراجعة مع فلاتر حسب النوع والشهر، وافتح المصحف لمراجعة الكلمات التي ظلّلها المدرس.',
      en: 'Browse all your New & Review sessions filtered by type and month, and check your teacher’s highlighted words in the Mushaf.',
      fi: 'Selaa uuden opettelun ja kertauksen tuntejasi tyypin ja kuukauden mukaan sekä katso opettajan merkinnät Koraanissa.'
    }
  },
  {
    id: 's-tafsir',
    action: 'student:tafsir',
    target: '[data-tour="s-tab-tafsir"]',
    icon: '💡',
    title: { ar: '4. التفسير', en: '4. Tafsir', fi: '4. Tafsir' },
    body: {
      ar: 'اقرأ معاني السور المحفوظة واختبر فهمك في لعبة التفسير.',
      en: 'Read the meaning of memorized surahs and test your understanding.',
      fi: 'Lue oppimiesi suurien merkitys ja testaa ymmärryksesi.'
    }
  },
  {
    id: 's-calendar',
    action: 'student:calendar',
    target: '[data-tour="s-tab-calendar"]',
    icon: '📅',
    title: { ar: '5. المواعيد واقتراح وقت', en: '5. Schedule & Propose Time', fi: '5. Aikataulu ja aikaehdotukset' },
    body: {
      ar: 'اطّلع على جدول حلقاتك واقترح مواعيد جديدة على مدرسك ليوافق عليها أو يقترح وقتًا بديلًا.',
      en: 'View your schedule and propose new lesson times for your teacher to approve.',
      fi: 'Katso aikataulusi ja ehdota opettajalle uusia tuntiaikoja.'
    }
  },
  {
    id: 's-tajweed',
    action: 'student:tajweed',
    target: '[data-tour="s-tab-tajweed"]',
    icon: '🎧',
    title: { ar: '6. التجويد والإحصائيات', en: '6. Tajweed & Statistics', fi: '6. Tajweed ja tilastot' },
    body: {
      ar: 'احفظ أبيات تحفة الأطفال وتابع إحصائيات مستواك وشهاداتك في أي وقت.',
      en: 'Study Tuhfat al-Atfal and track your statistics and certificates anytime.',
      fi: 'Opiskele Tuhfat al-Atfal -runoa ja seuraa tilastojasi ja kunniakirjojasi.'
    }
  }
]
