import type { Lang } from './i18n'

export interface TourStep {
  id: string
  /** CSS selector للعنصر المستهدف (لو غير موجود يظهر الشرح في منتصف الشاشة) */
  target?: string
  icon: string
  title: Record<Lang, string>
  body: Record<Lang, string>
  /** إجراء اختياري قبل عرض الخطوة (مثل فتح تبويب معيّن) */
  before?: () => void
}

export const TOUR_UI: Record<string, Record<Lang, string>> = {
  btn: { ar: 'جولة', en: 'Tour', fi: 'Opastus' },
  welcomeTitle: { ar: 'مرحبًا بك في مُرْتَقٍ!', en: 'Welcome to Murtaqi!', fi: 'Tervetuloa Murtaqiin!' },
  welcomeBody: {
    ar: 'هل تريد أخذ جولة سريعة للتعرّف على كل المزايا خطوة بخطوة؟',
    en: 'Would you like a quick guided tour to see how everything works?',
    fi: 'Haluatko lyhyen opastuksen, joka näyttää miten kaikki toimii?'
  },
  startFull: { ar: 'ابدأ الجولة كاملة', en: 'Start full tour', fi: 'Aloita koko opastus' },
  later: { ar: 'لاحقًا', en: 'Not now', fi: 'Ei nyt' },
  menuTitle: { ar: 'دليل الصفحة السريع', en: 'Quick Page Guide', fi: 'Sivun pikaopas' },
  menuSub: {
    ar: 'ابدأ الجولة كاملة أو اضغط على أي نقطة تريد معرفتها مباشرة:',
    en: 'Take the full tour, or tap any topic to jump straight to it:',
    fi: 'Käy läpi koko opastus tai valitse suoraan haluamasi aihe:'
  },
  next: { ar: 'التالي', en: 'Next', fi: 'Seuraava' },
  prev: { ar: 'السابق', en: 'Back', fi: 'Edellinen' },
  done: { ar: 'تم ✓', en: 'Done ✓', fi: 'Valmis ✓' },
  topics: { ar: 'كل النقاط', en: 'All topics', fi: 'Kaikki aiheet' }
}

export const TEACHER_HOME_STEPS: TourStep[] = [
  {
    id: 'code',
    target: '[data-tour="t-code"]',
    icon: '🔑',
    title: { ar: 'رمز الدعوة وطلبات الأسر', en: 'Invite Code & Family Requests', fi: 'Kutsukoodi ja perhepyynnöt' },
    body: {
      ar: 'شارك رمزك مع أولياء الأمور ليسجلوا به، ثم وافق على طلباتهم هنا ليظهر طلابهم في قائمتك.',
      en: 'Share your invite code with parents so they can sign up, then approve their requests here.',
      fi: 'Jaa kutsukoodisi vanhemmille rekisteröitymistä varten ja hyväksy heidän pyyntönsä täällä.'
    }
  },
  {
    id: 'live',
    target: '[data-tour="t-live"]',
    icon: '🎥',
    title: { ar: 'غرفة الحلقة المباشرة', en: 'Live Classroom', fi: 'Videotunti' },
    body: {
      ar: 'عند موعد الحلقة افتح الغرفة من هنا؛ أدخل الطالب من قاعة الانتظار أو استدعِه، وشارك المصحف معه لحظيًا.',
      en: 'Open the live room at session time to admit waiting students, invite them directly, and share the Mushaf.',
      fi: 'Avaa videotunti tunnin alkaessa, päästä oppilas odotushuoneesta sisään ja jaa Koraani.'
    }
  },
  {
    id: 'cal',
    target: '[data-tour="t-cal"]',
    icon: '📅',
    title: { ar: 'المواعيد والتقويم والمشاركة', en: 'Schedule & Shared Calendar', fi: 'Aikataulu ja jaettu kalenteri' },
    body: {
      ar: 'نظّم مواعيد حلقاتك أسبوعيًا أو شهريًا، وشارك تقويمك مع المدرسين المساعدين ليحضروا معك بضغطة.',
      en: 'Manage your session schedule and share your calendar with assistant teachers so they can join with one tap.',
      fi: 'Hallitse tuntiaikatauluasi ja jaa kalenterisi apuopettajille.'
    }
  },
  {
    id: 'students',
    target: '[data-tour="t-students"]',
    icon: '👨‍🎓',
    title: { ar: 'قائمة طلابك', en: 'Your Students', fi: 'Oppilaasi' },
    body: {
      ar: 'اضغط على أي طالب لفتح صفحته: تحديد السور المحفوظة، تسجيل التسميع والواجب، تظليل المصحف، والشهادات.',
      en: 'Tap any student to open their page for memorization tracking, live grading, Mushaf notes, and certificates.',
      fi: 'Napauta oppilasta avataksesi hänen sivunsa arviointia, läksyjä, Koraanin merkintöjä ja kunniakirjoja varten.'
    }
  }
]

export const TEACHER_STUDENT_STEPS: TourStep[] = [
  {
    id: 'session',
    target: '[data-tour="ts-start"]',
    icon: '📝',
    title: { ar: 'تسميع وتسجيل (بدء الحلقة)', en: 'Start Session & Grade', fi: 'Aloita tunti ja arvioi' },
    body: {
      ar: 'الحفظ الجديد والمراجعة والتجويد في مكان واحد: ضع الدرجة والأخطاء، وحدّد واجب المرة القادمة (بالآيات أو بالأرباع)، وأهدِ ملصقًا، واكتب رسالة لولي الأمر وموعد الحلقة القادمة.',
      en: 'New memorization, review, and tajweed in one flow: grade the homework, assign next time (by ayahs or quarters), gift a sticker, message the parent, and set the next date.',
      fi: 'Uusi ulkoa opittu, kertaus ja tajweed yhdessä paikassa: arvioi läksy, anna seuraava läksy, anna tarra ja kirjoita vanhemmalle.'
    }
  },
  {
    id: 'live',
    target: '[data-tour="ts-live"]',
    icon: '🎥',
    title: { ar: 'فتح غرفة الحلقة المباشرة', en: 'Open Live Classroom', fi: 'Avaa videotunti' },
    body: {
      ar: 'انتقل مباشرةً إلى غرفة الحلقة الأونلاين من صفحة أي طالب دون العودة للخلف.',
      en: 'Jump straight into the live video classroom from any student page.',
      fi: 'Siirry suoraan videotuntiin miltä tahansa oppilassivulta.'
    }
  },
  {
    id: 'bulk',
    target: '[data-tour="ts-bulk"]',
    icon: '🏆',
    title: { ar: 'طالب جديد؟ حدّد محفوظه دفعة واحدة', en: 'New Student? Mark Memorized Surahs', fi: 'Uusi oppilas? Merkitse opitut suurat kerralla' },
    body: {
      ar: 'اختر أجزاء كاملة أو عدة سور دفعة واحدة لتسجيل كل ما يحفظه الطالب مسبقًا في ثوانٍ.',
      en: 'Select whole juz or multiple surahs at once to record everything a new student already knows.',
      fi: 'Valitse kokonaisia osia tai useita suuria kerralla merkitäksesi aiemmin opitut.'
    }
  },
  {
    id: 'mushaf',
    target: '[data-tour="ts-tab-mushaf"]',
    icon: '📖',
    title: { ar: 'المصحف وتظليل الأخطاء', en: 'Mushaf & Word Highlights', fi: 'Koraani ja sanakorostukset' },
    body: {
      ar: 'افتح المصحف وظلّل الكلمات التي أخطأ فيها الطالب (أحمر حفظ، أزرق تجويد، بني تشكيل) لتبقى محفوظة في صفحته للمراجعة.',
      en: 'Highlight mistakes word by word (red memorization, blue tajweed, brown tashkeel) so they stay saved on the student’s page.',
      fi: 'Korosta virhesanat väreittäin (punainen ulkoa oppiminen, sininen tajweed, ruskea vokalisaatio) oppilaan kertausta varten.'
    }
  },
  {
    id: 'book',
    target: '[data-tour="ts-tab-sessions"]',
    icon: '📒',
    title: { ar: 'دفتر الحلقات وتعديل الدرجات', en: 'Session Book & Editing', fi: 'Tuntivihko ja muokkaus' },
    body: {
      ar: 'بعد الحلقة تجد كل شيء مرتبًا هنا. نسيت درجة؟ سجّلها. أخطأت في درجة؟ عدّلها بسهولة.',
      en: 'Everything from past sessions is organized here. Forgot or mistyped a score? Add or edit it anytime.',
      fi: 'Kaikki menneet tunnit löytyvät täältä. Unohditko tai kirjoititko väärän arvosanan? Lisää tai muokkaa helposti.'
    }
  },
  {
    id: 'rewards',
    target: '[data-tour="ts-tab-rewards"]',
    icon: '📜',
    title: { ar: 'الشهادات والملصقات', en: 'Certificates & Stickers', fi: 'Kunniakirjat ja tarrat' },
    body: {
      ar: 'شهادات السور والأجزاء جاهزة باسم الطالب بألوان متعددة وحجم A4 للتنزيل والمشاركة مع أهله، مع ألبوم الملصقات.',
      en: 'Surah and juz certificates are ready in A4 with custom themes to download or share with family, plus the sticker album.',
      fi: 'Suura- ja osakunniakirjat ovat valmiina ladattaviksi ja jaettaviksi perheelle, sekä tarra-albumi.'
    }
  }
]

export const CLASSROOM_STEPS: TourStep[] = [
  {
    id: 'wait',
    target: '[data-tour="tl-wait"]',
    icon: '⏳',
    title: { ar: 'قاعة الانتظار والاستدعاء', en: 'Waiting Room & Direct Invite', fi: 'Odotushuone ja kutsu' },
    body: {
      ar: 'الطالب الذي يدخل الانتظار يظهر هنا فتدخله بضغطة، وإن تأخر يمكنك استدعاؤه من «بقية طلابي» فيصله تنبيه فوري.',
      en: 'Waiting students appear here to admit with one tap. If someone is late, invite them directly from “Other students”.',
      fi: 'Odottavat oppilaat näkyvät täällä yhdellä napautuksella sisään päästettäviksi, tai voit kutsua heidät suoraan.'
    }
  },
  {
    id: 'call',
    target: '[data-tour="tl-call"]',
    icon: '📖',
    title: { ar: 'المصحف والمشاركة والتظليل', en: 'Mushaf, Live Share & Highlights', fi: 'Koraani, jakaminen ja korostus' },
    body: {
      ar: 'اضغط «المصحف» لفتحه وعرضه أمام الطالب، ثم فعّل «تظليل الأخطاء» لتعليم أي كلمة فيراها الطالب لحظيًا وتُحفظ في صفحته.',
      en: 'Tap “Quran” to open and share it with the student, then enable “Highlight mistakes” to mark words live.',
      fi: 'Avaa ja jaa Koraani oppilaalle napauttamalla ”Koraani”, ja korosta virhesanat reaaliajassa.'
    }
  },
  {
    id: 'grade',
    target: '[data-tour="tl-call"]',
    icon: '🔔',
    title: { ar: 'التسجيل وتنبيه الطالب أثناء الحلقة', en: 'Grade & Alert During Call', fi: 'Arviointi ja huomautus tunnilla' },
    body: {
      ar: 'داخل المكالمة يمكنك الضغط على «تسميع وتسجيل» لوضع الدرجات والواجب، أو «تنبيه الطالب» لإصدار نغمة ولفت انتباهه عند الخطأ.',
      en: 'During the call, tap “Grade now” to score and assign homework, or “Alert student” to gently get their attention.',
      fi: 'Puhelun aikana voit arvioida läksyt ”Kuuntele ja arvioi” -painikkeella tai huomauttaa oppilasta kellolla.'
    }
  },
  {
    id: 'team',
    target: '[data-tour="tl-team"]',
    icon: '👥',
    title: { ar: 'المعلم المساعد', en: 'Assistant Teacher', fi: 'Apuopettaja' },
    body: {
      ar: 'طلابك كثيرون؟ أضف معلمًا مساعدًا هنا، ثم أرسل إليه الطالب للمراجعة بضغطة واحدة وأنت داخل الغرفة.',
      en: 'Have many students? Add an assistant teacher here and transfer students to their room for review in one tap.',
      fi: 'Lisää apuopettaja täällä ja siirrä oppilaita hänen huoneeseensa kertausta varten yhdellä napautuksella.'
    }
  }
]

export const KID_STEPS: TourStep[] = [
  {
    id: 'next',
    target: '[data-tour="k-next"]',
    icon: '📌',
    title: { ar: 'موعد الحلقة والواجب', en: 'Next Session & Homework', fi: 'Seuraava tunti ja läksy' },
    body: {
      ar: 'هنا يظهر موعد حلقتك القادمة وزر دخول الغرفة المباشرة، وتحته واجبك؛ اضغط على كل سورة بعد مراجعتها ✓.',
      en: 'See your next session time, join the live room, and tick off each homework surah once you revise it ✓.',
      fi: 'Näet seuraavan tuntisi ajan, liityt videotuntiin ja merkitset kerratut suurat tehdyiksi ✓.'
    }
  },
  {
    id: 'journey',
    target: '[data-tour="k-tab-journey"]',
    icon: '🗺️',
    title: { ar: 'خريطة رحلتي', en: 'My Journey Map', fi: 'Matkakartta' },
    body: {
      ar: 'كل سورة تحفظها تضيء على خريطة عالمك وتزيد نجومك ومستواك!',
      en: 'Every surah you memorize lights up on your world map and grows your stars and level!',
      fi: 'Jokainen ulkoa opittu suura syttyy kartallesi ja kasvattaa tähtiäsi ja tasoasi!'
    }
  },
  {
    id: 'review',
    target: '[data-tour="k-tab-review"]',
    icon: '🔁',
    title: { ar: 'المراجعة وملاحظات المصحف', en: 'Review & Mushaf Notes', fi: 'Kertaus ja Koraanin merkinnät' },
    body: {
      ar: 'هنا تجد السور التي تحتاج مراجعة، وكذلك المصحف بالكلمات التي ظلّلها لك المدرس بالألوان لتنتبه لها.',
      en: 'Find surahs ready for revision plus the Mushaf with your teacher’s color-coded word highlights.',
      fi: 'Löydät kerrattavat suurat sekä Koraanin opettajan värikoodatuilla merkinnöillä.'
    }
  },
  {
    id: 'tafsir',
    target: '[data-tour="k-tab-tafsir"]',
    icon: '💡',
    title: { ar: 'التفسير والألعاب', en: 'Tafsir & Games', fi: 'Tafsir ja pelit' },
    body: {
      ar: 'اقرأ معاني السور التي حفظتها، ثم العب الألعاب الممتعة واجمع النقاط!',
      en: 'Read the meaning of the surahs you memorized, play fun games, and collect points!',
      fi: 'Lue oppimiesi suurien merkitys, pelaa hauskoja pelejä ja kerää pisteitä!'
    }
  },
  {
    id: 'tajweed',
    target: '[data-tour="k-tab-tajweed"]',
    icon: '🎧',
    title: { ar: 'التجويد (تحفة الأطفال)', en: 'Tajweed (Tuhfat al-Atfal)', fi: 'Tajweed' },
    body: {
      ar: 'استمع للأبيات مع التكرار واحفظها، واضغط «حفظت الأبيات» ليعتمدها مدرسك. الأسئلة اختيارية لنجوم إضافية.',
      en: 'Listen and repeat the verses to memorize them, then tap “I memorized” for teacher approval. Quizzes are optional.',
      fi: 'Kuuntele ja toista säkeet oppiaksesi ne ulkoa. Kysymykset ovat valinnaisia lisätähtiä varten.'
    }
  },
  {
    id: 'rewards',
    target: '[data-tour="k-tab-rewards"]',
    icon: '🎁',
    title: { ar: 'جوائزي وشهاداتي', en: 'Rewards & Certificates', fi: 'Palkinnot ja kunniakirjat' },
    body: {
      ar: 'ألبوم ملصقاتك وشهادات تقديرك هنا! ويمكنك اختيار الملصق الذي تحبّه وطلبه من المدرس.',
      en: 'Your sticker album and certificates live here — and you can wish for your favorite sticker from your teacher!',
      fi: 'Tarra-albumisi ja kunniakirjasi ovat täällä — voit myös toivoa lempitarraasi opettajalta!'
    }
  }
]

export const STUDENT_STEPS: TourStep[] = [
  {
    id: 'next',
    target: '[data-tour="s-next"]',
    icon: '📌',
    title: { ar: 'موعد الحلقة والواجب', en: 'Next Session & Homework', fi: 'Seuraava tunti ja läksy' },
    body: {
      ar: 'تابع موعد حلقتك القادمة وادخل الغرفة المباشرة عند بدئها، وعلّم على السور التي أتممت مراجعتها.',
      en: 'Check your upcoming session, join the live room, and mark homework surahs as revised.',
      fi: 'Tarkista tuleva tuntisi, liity videotuntiin ja merkitse kerratut suurat.'
    }
  },
  {
    id: 'surahs',
    target: '[data-tour="s-tab-surahs"]',
    icon: '📖',
    title: { ar: 'السور والأجزاء', en: 'Surahs & Juz', fi: 'Suurat ja osat' },
    body: {
      ar: 'استعرض جميع الأجزاء وتفاصيل تقدمك في كل سورة محفوظة.',
      en: 'Browse all juz and view your detailed progress in every surah.',
      fi: 'Selaa kaikkia osia ja katso edistymisesi jokaisessa suurassa.'
    }
  },
  {
    id: 'review',
    target: '[data-tour="s-tab-review"]',
    icon: '🔁',
    title: { ar: 'المراجعة وملاحظات المصحف', en: 'Review & Mushaf Notes', fi: 'Kertaus ja Koraanin merkinnät' },
    body: {
      ar: 'راجع السور المقترحة وافتح المصحف لمراجعة الكلمات التي ظلّلها المدرس في الحفظ والتجويد والتشكيل.',
      en: 'Revise suggested surahs and view the Mushaf with your teacher’s highlighted words.',
      fi: 'Kertaa ehdotetut suurat ja katso opettajan korostamat sanat Koraanissa.'
    }
  },
  {
    id: 'calendar',
    target: '[data-tour="s-tab-calendar"]',
    icon: '📅',
    title: { ar: 'المواعيد واقتراح وقت', en: 'Schedule & Propose Time', fi: 'Aikataulu ja aikaehdotukset' },
    body: {
      ar: 'اطّلع على جدول حلقاتك واقترح مواعيد جديدة على مدرسك ليوافق عليها أو يقترح وقتًا بديلًا.',
      en: 'View your schedule and propose new lesson times for your teacher to approve.',
      fi: 'Katso aikataulusi ja ehdota opettajalle uusia tuntiaikoja.'
    }
  },
  {
    id: 'tajweed',
    target: '[data-tour="s-tab-tajweed"]',
    icon: '🎧',
    title: { ar: 'التجويد والإحصائيات', en: 'Tajweed & Statistics', fi: 'Tajweed ja tilastot' },
    body: {
      ar: 'احفظ أبيات تحفة الأطفال وتابع إحصائيات مستواك وشهاداتك في أي وقت.',
      en: 'Study Tuhfat al-Atfal and track your statistics and certificates anytime.',
      fi: 'Opiskele Tuhfat al-Atfal -runoa ja seuraa tilastojasi ja kunniakirjojasi.'
    }
  }
]
