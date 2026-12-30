// محتوى اللعبة: كل نص زوج [عربي فصيح، إنجليزي]. مسودة تحت المراجعة
// نص الآيات من ملف مجمع الملك فهد في مُرتقٍ من غير تعديل
const NAME = {
  hear: ['يسمع كل شيء', 'He hears everything', 'هذا معنى اسم الله السميع', 'That is the meaning of As-Samee'],
  provide: ['يرزق جميع الخلق', 'He provides for all creation', 'هذا معنى اسم الله الرزاق', 'That is the meaning of Ar-Razzaq'],
  create: ['خلق كل شيء', 'He created everything', 'هذا معنى اسم الله الخالق', 'That is the meaning of Al-Khaliq'],
  forgive: ['يغفر الذنوب', 'He forgives sins', 'هذا معنى اسم الله الغفور', 'That is the meaning of Al-Ghafoor'],
  know: ['يعلم كل شيء', 'He knows everything', 'هذا معنى اسم الله العليم', 'That is the meaning of Al-Aleem'],
  mercy: ['رحمته واسعة', 'His mercy is vast', 'هذا معنى اسم الله الرحمن', 'That is the meaning of Ar-Rahman']
}
// bad: [المعنى، ليه مش هو]
const bad = (...x) => x.map((v) => { const [a, b, c, d] = typeof v === 'string' ? NAME[v] : v; return { m: [a, b], why: [c, d] } })
const SURAHS = {
  111: {
    name: ["المسد","Al-Masad"], theme: 'climb',
    A: ["تَبَّتۡ يَدَآ أَبِي لَهَبٖ وَتَبَّ ١","مَآ أَغۡنَىٰ عَنۡهُ مَالُهُۥ وَمَا كَسَبَ ٢","سَيَصۡلَىٰ نَارٗا ذَاتَ لَهَبٖ ٣","وَٱمۡرَأَتُهُۥ حَمَّالَةَ ٱلۡحَطَبِ ٤","فِي جِيدِهَا حَبۡلٞ مِّن مَّسَدِۭ ٥"],
    MEAN: [
      ["خسر أبو لهب وهلك؛ لأنه آذى النبي ﷺ","Abu Lahab lost everything, because he hurt the Prophet ﷺ"],
      ["لم ينفعه ماله ولا ولده","His money and his children were no help to him"],
      ["سيدخل نارًا ذات لهب","He will enter a blazing fire"],
      ["ومعه امرأته التي كانت تحمل الشوك وتلقيه في طريق النبي ﷺ","and so will his wife, who carried thorns and threw them in the path of the Prophet ﷺ"],
      ["في عنقها حبل من ليف خشن","Around her neck is a rope of rough palm fibre"]
    ],
    Q: [
      { a: 0, q: ["ما معنى «تبّت»؟","What does “tabbat” mean?"], m: ["خسرت وهلكت","Lost and ruined"], bad: [{ m: ["تابت إلى الله","Repented to Allah"], why: ["«تبّت» غير «تابت»","“Tabbat” is a different word from “tabat”"] }, { m: ["كتبت بالقلم","Wrote with a pen"], why: ["«تبّت» غير «كتبت»","“Tabbat” is a different word from “katabat”"] }] },
      { a: 1, q: ["ماذا نتعلم من هذه الآية؟","What does this ayah teach us?"], m: ["المال لا ينفع من آذى النبي ﷺ ولم يؤمن","Money cannot help someone who hurt the Prophet ﷺ and did not believe"], bad: [{ m: ["المال ينفع في كل شيء","Money can fix everything"], why: ["لم ينفع المال أبا لهب","Money did not help Abu Lahab"] }, { m: ["العمل ممنوع","Working is not allowed"], why: ["السورة لا تنهى عن العمل","The surah does not forbid work"] }] },
      { a: 3, q: ["ماذا كانت امرأة أبي لهب تفعل؟","What did the wife of Abu Lahab do?"], m: ["تلقي الشوك في طريق النبي ﷺ","Threw thorns in the path of the Prophet ﷺ"], bad: [{ m: ["تطعم الفقراء","Fed the poor"], why: ["كانت تؤذي النبي ﷺ","She used to hurt the Prophet ﷺ"] }, { m: ["تسقي الناس الماء","Gave people water"], why: ["كانت تؤذي النبي ﷺ","She used to hurt the Prophet ﷺ"] }] }
    ],
    WORDS: [["أَغۡنَىٰ", ["نفع","Helped"]], ["جِيدِهَا", ["عنقها","Her neck"]], ["مَّسَدِۭ", ["ليف خشن مفتول","Rough twisted palm fibre"]]],
    SIT: [
      { q: ["رأيت زجاجًا مكسورًا في طريق الناس. ماذا تفعل؟","You see broken glass where people walk. What do you do?"], text: [["أخبر شخصًا كبيرًا ليبعده","Tell a grown-up so they can clear it"], ["أتركه وأمشي","Leave it and walk on"], ["أرمي فوقه المزيد","Throw more on top"]] },
      { q: ["سخر زميل من طفل آخر. ماذا تفعل؟","A classmate makes fun of another child. What do you do?"], text: [["أدافع عنه بأدب، وأخبر المعلم","Stand up for them politely and tell the teacher"], ["أضحك مع زميلي","Laugh along"], ["أسخر منه أنا أيضًا","Make fun of them too"]] }
    ],
    TELL: ["اذهب إلى أبيك أو أمك، واشرح بأسلوبك: لماذا لم ينفع أبا لهب ماله؟","Go to Mum or Dad and explain in your own words: why did his money not help Abu Lahab?"],
    T: {
      go: ["اقفز إلى أعلى! حرّك إصبعك يمينًا ويسارًا، وابتعد عن أكياس المال", "Jump up! Move your finger left and right, and stay away from the money bags"],
      how: ["المس الجواب لتقفز إليه", "Tap the answer to jump to it"],
      mid: ["الحِمل ثقيل. هيا نترك أكياس المال","The load is heavy. Let us leave the money bags behind"],
      match: ["صِل كل كلمة بمعناها لتخفف الحِمل","Match each word to its meaning to lighten the load"],
      sit: ["اختر الجواب لتقترب من القمة","Choose the answer to get closer to the top"],
      end: ["وصلت إلى قمة جزيرة المسد!","You reached the top of Al-Masad island!"]
    }
  },
  110: {
    name: ["النصر","An-Nasr"], theme: 'city',
    A: ["إِذَا جَآءَ نَصۡرُ ٱللَّهِ وَٱلۡفَتۡحُ ١","وَرَأَيۡتَ ٱلنَّاسَ يَدۡخُلُونَ فِي دِينِ ٱللَّهِ أَفۡوَاجٗا ٢","فَسَبِّحۡ بِحَمۡدِ رَبِّكَ وَٱسۡتَغۡفِرۡهُۚ إِنَّهُۥ كَانَ تَوَّابَۢا ٣"],
    MEAN: [
      ["إذا تم لك النصر على كفار قريش، وفتح مكة","When you are given victory over the disbelievers of Quraysh, and Makkah is opened"],
      ["ورأيت الناس يدخلون في الإسلام جماعات جماعات","and you see people entering Islam in crowds"],
      ["فأكثر من التسبيح والاستغفار، إن الله كثير التوبة على عباده","then praise Allah often and ask for His forgiveness. He always accepts repentance"]
    ],
    Q: [
      { a: 0, q: ["ما المقصود بـ«الفتح»؟","What is “the opening” in this ayah?"], m: ["فتح مكة","The opening of Makkah"], bad: [{ m: ["فتح باب البيت","Opening the front door"], why: ["المقصود فتح مدينة مكة","It means the city of Makkah was opened"] }, { m: ["بناء الكعبة","Building the Kaaba"], why: ["بنى الكعبة إبراهيم وإسماعيل عليهما السلام قبل ذلك بزمن طويل","Ibrahim and Ismail, peace be upon them, built the Kaaba long before that"] }] },
      { a: 1, q: ["ما معنى «أفواجًا»؟","What does “afwaja” mean?"], m: ["جماعات كثيرة","In large groups"], bad: [{ m: ["واحدًا واحدًا","One by one"], why: ["«أفواجًا» تعني جماعة بعد جماعة","“Afwaja” means group after group"] }, { m: ["في الليل فقط","Only at night"], why: ["«أفواجًا» تصف كثرة الناس، لا الوقت","“Afwaja” tells us how many people came, not when"] }] },
      { a: 2, q: ["ما معنى أن الله «توّاب»؟","What does it mean that Allah is “Tawwab”?"], m: ["يقبل توبة عباده","He accepts the repentance of His servants"], bad: [...bad("provide"), ...bad("hear")] }
    ],
    WORDS: [["نَصۡرُ", ["العون والغلبة","Help and victory"]], ["أَفۡوَاجٗا", ["جماعات كثيرة","In large groups"]], ["وَٱسۡتَغۡفِرۡهُۚ", ["واطلب منه المغفرة","And ask for His forgiveness"]]],
    SIT: [
      { q: ["فزت في المسابقة. ماذا تفعل؟","You win a competition. What do you do?"], text: [["أحمد الله وأتواضع","Thank Allah and stay humble"], ["أسخر من الخاسرين","Make fun of those who lost"], ["أقول: أنا أفضل من الجميع","Say “I am better than everyone”"]] },
      { q: ["أخطأت وندمت. أي آية تذكّرك بالاستغفار؟","You made a mistake and feel sorry. Which ayah reminds you to ask for forgiveness?"], ok: 2, opts: [2,0,1] }
    ],
    TELL: ["اذهب إلى أبيك أو أمك، واشرح بأسلوبك: ماذا أمر الله نبيه ﷺ أن يفعل حين جاء النصر؟","Go to Mum or Dad and explain in your own words: what did Allah tell His Prophet ﷺ to do when victory came?"],
    T: {
      go: ["حرّك إصبعك لتسير، واجمع الناس معك", "Move your finger to walk, and gather the people"],
      how: ["سِر مع الناس إلى باب الجواب", "Lead the people to the gate with the answer"],
      mid: ["وصلنا إلى أبواب المدينة","We have reached the city gates"],
      match: ["صِل كل كلمة بمعناها لتفتح الأبواب","Match each word to its meaning to open the gates"],
      sit: ["اختر الجواب لتنير المدينة","Choose the answer to light up the city"],
      end: ["فُتحت الأبواب وأنارت جزيرة النصر!","The gates are open and An-Nasr island is lit!"]
    }
  },
  109: {
    name: ["الكافرون","Al-Kafirun"], theme: 'horse',
    A: ["قُلۡ يَٰٓأَيُّهَا ٱلۡكَٰفِرُونَ ١","لَآ أَعۡبُدُ مَا تَعۡبُدُونَ ٢","وَلَآ أَنتُمۡ عَٰبِدُونَ مَآ أَعۡبُدُ ٣","وَلَآ أَنَا۠ عَابِدٞ مَّا عَبَدتُّمۡ ٤","وَلَآ أَنتُمۡ عَٰبِدُونَ مَآ أَعۡبُدُ ٥","لَكُمۡ دِينُكُمۡ وَلِيَ دِينِ ٦"],
    MEAN: [
      ["قل أيها الرسول لمن كفروا بالله","Say, O Messenger, to those who do not believe in Allah"],
      ["لا أعبد ما تعبدون من الأصنام","I do not worship the idols you worship"],
      ["ولا أنتم تعبدون الله الذي أعبده","and you do not worship Allah, whom I worship"],
      ["ولا أنا عابد الأصنام التي عبدتموها","I will never worship the idols you have worshipped"],
      ["ولا أنتم عابدون في المستقبل الله الذي أعبده","and you will not worship Allah, whom I worship"],
      ["لكم دينكم، ولي ديني الذي لا أريد غيره","You have your religion, and I have mine. I want no other"]
    ],
    Q: [
      { a: 0, q: ["من الذي أمره الله أن يقول هذا الكلام؟","Who did Allah tell to say these words?"], m: ["النبي محمد ﷺ","The Prophet Muhammad ﷺ"], bad: [{ m: ["نوح عليه السلام","Nuh, peace be upon him"], why: ["نزل القرآن على النبي محمد ﷺ","The Quran was sent down to the Prophet Muhammad ﷺ"] }, { m: ["أبو لهب","Abu Lahab"], why: ["أبو لهب كان من الكافرين","Abu Lahab was one of the disbelievers"] }] },
      { a: 1, q: ["ماذا كان الكافرون من قريش يعبدون؟","What did the disbelievers of Quraysh worship?"], m: ["الأصنام","Idols"], bad: [{ m: ["الله وحده","Allah alone"], why: ["كانوا يعبدون الأصنام مع الله","They worshipped idols alongside Allah"] }, { m: ["لم يعبدوا شيئًا","Nothing at all"], why: ["كانوا يعبدون الأصنام","They worshipped idols"] }] },
      { a: 5, q: ["ماذا نتعلم من هذه الآية؟","What does this ayah teach us?"], m: ["أثبت على ديني، ولا أعبد إلا الله","I hold on to my religion and worship only Allah"], bad: [{ m: ["أغيّر ديني لأرضي الناس","I change my religion to please people"], why: ["السورة تعلمنا الثبات على الدين","The surah teaches us to hold on to our religion"] }, { m: ["أعبد الله أحيانًا","I worship Allah sometimes"], why: ["نعبد الله وحده دائمًا","We always worship Allah alone"] }] }
    ],
    WORDS: [["ٱلۡكَٰفِرُونَ", ["الذين لم يؤمنوا بالله وحده","Those who do not believe in Allah alone"]], ["أَعۡبُدُ", ["أتقرب إليه بالعبادة","I worship"]], ["دِينِ", ["ديني","My religion"]]],
    SIT: [
      { q: ["طلب منك أصحابك أن تترك الصلاة لتلعب معهم. ماذا تفعل؟","Your friends ask you to skip the prayer and play with them. What do you do?"], text: [["أصلي أولًا، ثم ألعب","Pray first, then play"], ["أترك الصلاة هذه المرة","Skip the prayer this time"], ["أقول إنني صليت، وأنا لم أصلِّ","Say I prayed when I did not"]] },
      { q: ["زميلك ليس مسلمًا. كيف تعامله؟","Your classmate is not Muslim. How do you treat them?"], text: [["أعامله بأدب","Be kind to them"], ["أسخر منه","Make fun of them"], ["أترك ديني ليصاحبني","Leave my religion so they will be my friend"]] }
    ],
    TELL: ["اذهب إلى أبيك أو أمك، واشرح بأسلوبك: ما معنى «لكم دينكم ولي دين»؟","Go to Mum or Dad and explain in your own words: what does “You have your religion, and I have mine” mean?"],
    T: {
      go: ["ارسم بإصبعك طريقًا للحصان إلى النور، وابتعد عن الصخور", "Draw a road from the horse to the lights, and keep away from the rocks"],
      how: ["ارسم طريقًا من الحصان إلى الجواب", "Draw a road from the horse to the answer"],
      mid: ["الطريق يتفرع. هيا نضع العلامات","The road splits ahead. Let us put up the signs"],
      match: ["صِل كل كلمة بمعناها لتضع علامات الطريق","Match each word to its meaning to put up the road signs"],
      sit: ["اختر الجواب لتثبت على الطريق","Choose the answer to stay on the path"],
      end: ["ثبتّ على الطريق، وأنارت الجزيرة!","You stayed on the path, and the island is lit!"]
    }
  },
  108: {
    name: ["الكوثر","Al-Kawthar"], theme: 'swim',
    A: ["إِنَّآ أَعۡطَيۡنَٰكَ ٱلۡكَوۡثَرَ ١","فَصَلِّ لِرَبِّكَ وَٱنۡحَرۡ ٢","إِنَّ شَانِئَكَ هُوَ ٱلۡأَبۡتَرُ ٣"],
    MEAN: [
      ["أعطى الله نبيه ﷺ الخير الكثير، ومنه نهر الكوثر في الجنة","Allah gave His Prophet ﷺ so much good, and part of it is the river Al-Kawthar in Paradise"],
      ["فأخلص لربك صلاتك، واذبح ذبيحتك له وحده","So pray only for your Lord, and sacrifice only for Him"],
      ["إن من يبغضك هو المنقطع عن كل خير","The one who hates you is the one cut off from all good"]
    ],
    Q: [
      { a: 0, q: ["ما معنى «الكوثر»؟","What does “Al-Kawthar” mean?"], m: ["الخير الكثير، ومنه نهر في الجنة","So much good, including a river in Paradise"], bad: [{ m: ["بئر في مكة","A well in Makkah"], why: ["البئر التي في مكة هي زمزم","The well in Makkah is Zamzam"] }, { m: ["نهر في مصر","A river in Egypt"], why: ["النهر الذي في مصر هو النيل","The river in Egypt is the Nile"] }] },
      { a: 1, q: ["ماذا نتعلم من هذه الآية؟","What does this ayah teach us?"], m: ["الصلاة والذبح لله وحده","Prayer and sacrifice are for Allah alone"], bad: [{ m: ["نصلي ليمدحنا الناس","We pray so people will praise us"], why: ["نصلي لله وحده، لا للناس","We pray for Allah alone, not for people"] }, { m: ["نصوم يوم عرفة","We fast on the day of Arafah"], why: ["لم تذكر هذه الآية الصيام","This ayah does not mention fasting"] }] },
      { a: 2, q: ["ما معنى «شانئك»؟","What does “shani’aka” mean?"], m: ["من يبغض النبي ﷺ","Someone who hates the Prophet ﷺ"], bad: [{ m: ["من يحب النبي ﷺ","Someone who loves the Prophet ﷺ"], why: ["«الشانئ» هو المبغض، وهو عكس المحب","It means someone who hates, the opposite of someone who loves"] }, { m: ["من يسأل النبي ﷺ","Someone who asks the Prophet ﷺ a question"], why: ["«الشانئ» هو المبغض، لا السائل","It means someone who hates, not someone who asks"] }] }
    ],
    WORDS: [["ٱلۡكَوۡثَرَ", ["الخير الكثير، ومنه نهر في الجنة","So much good, including a river in Paradise"]], ["وَٱنۡحَرۡ", ["واذبح لله","And sacrifice for Allah"]], ["ٱلۡأَبۡتَرُ", ["المنقطع عن كل خير","Cut off from all good"]]],
    SIT: [
      { q: ["أعطاك الله نعمًا كثيرة. كيف تشكره؟","Allah has given you many blessings. How do you thank Him?"], text: [["أصلي له وأحمده","Pray to Him and praise Him"], ["أنسى الشكر","Forget to say thanks"], ["أقول: حصلت عليها وحدي","Say “I got it all by myself”"]] },
      { q: ["أي آية تخبرنا بالخير الكثير الذي أعطاه الله لنبيه ﷺ؟","Which ayah tells us about the great good that Allah gave His Prophet ﷺ?"], ok: 0, opts: [0,1,2] }
    ],
    TELL: ["اذهب إلى أبيك أو أمك، واشرح بأسلوبك: ما الكوثر؟ وكيف نشكر الله على نعمه؟","Go to Mum or Dad and explain in your own words: what is Al-Kawthar, and how do we thank Allah for His blessings?"],
    T: {
      go: ["المس فقاعات النور قبل أن تصعد", "Pop the bubbles of light before they float away"],
      how: ["المس فقاعة الجواب", "Pop the bubble with the answer"],
      mid: ["أمامنا صخور تسد النهر","There are rocks blocking the river"],
      match: ["صِل كل كلمة بمعناها لتفتح الطريق","Match each word to its meaning to clear the way"],
      sit: ["اختر الجواب ليصفو الماء","Choose the answer to make the water clear"],
      end: ["وصلت إلى شاطئ جزيرة الكوثر!","You reached the shore of Al-Kawthar island!"]
    }
  },
  107: {
    name: ["الماعون","Al-Ma’un"], theme: 'bike',
    A: ["أَرَءَيۡتَ ٱلَّذِي يُكَذِّبُ بِٱلدِّينِ ١","فَذَٰلِكَ ٱلَّذِي يَدُعُّ ٱلۡيَتِيمَ ٢","وَلَا يَحُضُّ عَلَىٰ طَعَامِ ٱلۡمِسۡكِينِ ٣","فَوَيۡلٞ لِّلۡمُصَلِّينَ ٤","ٱلَّذِينَ هُمۡ عَن صَلَاتِهِمۡ سَاهُونَ ٥","ٱلَّذِينَ هُمۡ يُرَآءُونَ ٦","وَيَمۡنَعُونَ ٱلۡمَاعُونَ ٧"],
    MEAN: [
      ["أرأيت من يكذّب بالبعث والجزاء؟","Have you seen the one who denies the Day of Judgement?"],
      ["هو الذي يدفع اليتيم بقسوة ويمنعه حقه","He is the one who pushes the orphan away harshly and keeps back what belongs to them"],
      ["ولا يحث الناس على إطعام المسكين","and does not encourage people to feed the poor"],
      ["فعذاب شديد لمصلين هذه صفتهم:","So a severe punishment awaits those who pray but are like this:"],
      ["لاهون عن صلاتهم، لا يؤدونها في وقتها","they are careless about their prayer and do not pray it on time"],
      ["ويعملون الخير ليراهم الناس ويمدحوهم","they do good only so that people will see and praise them"],
      ["ويمنعون إعارة الأشياء اليسيرة، كالأواني","and they refuse to lend small things, like pots and dishes"]
    ],
    Q: [
      { a: 1, q: ["ما معنى «يدعّ اليتيم»؟","What does “yadu‘ul-yateem” mean?"], m: ["يدفعه بقسوة ويمنعه حقه","Pushes the orphan away harshly and keeps back what belongs to them"], bad: [{ m: ["يدعوه إلى الطعام","Invites the orphan to eat"], why: ["«يدعّ» غير «يدعو»","This word means pushing away, not inviting"] }, { m: ["يعلّمه القرآن","Teaches the orphan the Quran"], why: ["هذا إحسان، والآية تذم من يؤذي اليتيم","That is kindness. The ayah is about someone who hurts orphans"] }] },
      { a: 4, q: ["ما معنى «عن صلاتهم ساهون»؟","What does “careless about their prayer” mean?"], m: ["لاهون عنها، ولا يؤدونها في وقتها","They do not care about it or pray it on time"], bad: [{ m: ["يصلّون مع الجماعة","They pray together in the mosque"], why: ["هذا عمل طيب، والآية تذم من يلهو عن صلاته","That is a good deed. The ayah is about people who neglect prayer"] }, { m: ["نسوا مرة، ثم صلّوا حين تذكروا","They forgot once, then prayed when they remembered"], why: ["من نسي ثم صلى حين تذكر فليس مقصودًا هنا","Someone who forgets, then prays on remembering, is not meant here"] }] },
      { a: 6, q: ["ما معنى «الماعون»؟","What does “Al-Ma‘un” mean?"], m: ["الأشياء اليسيرة التي يُعيرها الناس، كالأواني","Small things people lend, like pots and dishes"], bad: [{ m: ["المال الكثير","Lots of money"], why: ["الماعون أشياء يسيرة","Al-Ma‘un means small things"] }, { m: ["البيوت الكبيرة","Big houses"], why: ["الماعون أشياء يسيرة","Al-Ma‘un means small things"] }] }
    ],
    WORDS: [["ٱلۡيَتِيمَ", ["من مات أبوه وهو صغير","A child whose father has died"]], ["يَحُضُّ", ["يحث ويشجع","Encourages"]], ["يُرَآءُونَ", ["يعملون الخير ليمدحهم الناس","They do good so people will praise them"]]],
    SIT: [
      { q: ["طلب منك زميلك قلمًا، وعندك قلم آخر. ماذا تفعل؟","Your classmate asks for a pen, and you have a spare one. What do you do?"], text: [["أعيره القلم وأنا مبتسم","Lend it with a smile"], ["أقول: ليس عندي","Say “I don’t have one”"], ["أضحك عليه","Laugh at them"]] },
      { q: ["سمعت الأذان وأنت تلعب. ماذا تفعل؟","You hear the adhan while you are playing. What do you do?"], text: [["أتوقف، وأصلي في الوقت","Stop and pray on time"], ["ألعب حتى يخرج الوقت","Play until the time is over"], ["أقول إنني صليت، وأنا لم أصلِّ","Say I prayed when I did not"]] }
    ],
    TELL: ["اذهب إلى أبيك أو أمك، واشرح بأسلوبك: كيف نساعد اليتيم والمسكين؟","Go to Mum or Dad and explain in your own words: how can we help orphans and the poor?"],
    T: {
      go: ["أهل البيوت المضيئة ينتظرون الطعام! اضغط أمام الباب لتوصل إليهم السلة", "The homes with lights on are waiting for food! Press in front of the door to deliver a basket"],
      how: ["المس بيت الجواب لتوصل إليه السلة", "Tap the home with the answer to deliver the basket"],
      mid: ["وصلنا إلى بيوت المحتاجين","We have reached the homes of people in need"],
      match: ["صِل كل كلمة بمعناها لتوصل الطعام","Match each word to its meaning to deliver the food"],
      sit: ["اختر الجواب لتنير بيوت القرية","Choose the answer to light up the village homes"],
      end: ["وصل الطعام، وأنارت جزيرة الماعون!","The food has arrived, and Al-Ma’un island is lit!"]
    }
  },
  106: {
    name: ["قريش","Quraysh"], theme: 'camel',
    A: ["لِإِيلَٰفِ قُرَيۡشٍ ١","إِۦلَٰفِهِمۡ رِحۡلَةَ ٱلشِّتَآءِ وَٱلصَّيۡفِ ٢","فَلۡيَعۡبُدُواْ رَبَّ هَٰذَا ٱلۡبَيۡتِ ٣","ٱلَّذِيٓ أَطۡعَمَهُم مِّن جُوعٖ وَءَامَنَهُم مِّنۡ خَوۡفِۭ ٤"],
    MEAN: [
      ["يسّر الله لقريش الأمن وانتظام رحلتيهم","Allah gave Quraysh safety and made their two journeys easy"],
      ["رحلة الشتاء إلى اليمن، ورحلة الصيف إلى الشام","the winter journey to Yemen, and the summer journey to Sham"],
      ["فليعبدوا رب الكعبة وحده وليشكروه","So let them worship only the Lord of the Kaaba and thank Him"],
      ["الذي أطعمهم من جوع شديد، وآمنهم من خوف عظيم","He fed them when they were very hungry, and kept them safe from great fear"]
    ],
    Q: [
      { a: 1, q: ["إلى أين كانت الرحلتان؟","Where did the two journeys go?"], m: ["إلى اليمن شتاءً، وإلى الشام صيفًا","To Yemen in winter, and to Sham in summer"], bad: [{ m: ["إلى مصر شتاءً، وإلى العراق صيفًا","To Egypt in winter, and to Iraq in summer"], why: ["كانت الرحلتان إلى اليمن والشام","The two journeys were to Yemen and Sham"] }, { m: ["إلى البحر لصيد السمك","To the sea to catch fish"], why: ["كانت الرحلتان للتجارة","The two journeys were for trade"] }] },
      { a: 2, q: ["ما المقصود بـ«هذا البيت»؟","What is “this House”?"], m: ["الكعبة","The Kaaba"], bad: [{ m: ["المسجد الأقصى","Al-Aqsa Mosque"], why: ["المسجد الأقصى في القدس، والبيت هنا في مكة","Al-Aqsa Mosque is in Jerusalem. This House is in Makkah"] }, { m: ["بيوت قريش","The houses of Quraysh"], why: ["المقصود بيت الله، لا بيوت الناس","It means the House of Allah, not people’s houses"] }] },
      { a: 3, q: ["بماذا أنعم الله على قريش؟","What blessings did Allah give Quraysh?"], m: ["أطعمهم من جوع، وآمنهم من خوف","He fed them when hungry and kept them safe from fear"], bad: [{ m: ["أعطاهم قصورًا من ذهب","He gave them palaces of gold"], why: ["لم تذكر السورة القصور","The surah does not mention palaces"] }, { m: ["علّمهم صناعة السفن","He taught them to build ships"], why: ["لم تذكر السورة السفن","The surah does not mention ships"] }] }
    ],
    WORDS: [["قُرَيۡشٍ", ["قبيلة النبي ﷺ في مكة","The tribe of the Prophet ﷺ in Makkah"]], ["ٱلۡبَيۡتِ", ["الكعبة","The Kaaba"]], ["وَءَامَنَهُم", ["وجعلهم في أمان","And made them safe"]]],
    SIT: [
      { q: ["أكلت طعامًا طيبًا حتى شبعت. ماذا تفعل؟","You eat a good meal until you are full. What do you do?"], text: [["أحمد الله الذي أطعمني","Thank Allah, who fed me"], ["أقوم ولا أشكر","Get up without giving thanks"], ["أرمي ما بقي","Throw away what is left"]] },
      { q: ["تنام في بيتك آمنًا. أي آية تذكّرك بهذه النعمة؟","You sleep safely at home. Which ayah reminds you of this blessing?"], ok: 3, opts: [3,0,1] }
    ],
    TELL: ["اذهب إلى أبيك أو أمك، واشرح بأسلوبك: ما النعمتان اللتان ذكرهما الله في آخر السورة؟","Go to Mum or Dad and explain in your own words: which two blessings does Allah mention at the end of the surah?"],
    T: {
      go: ["حمّل الجمل للرحلة! ضع كل كيس يمينًا أو يسارًا، وحافظ على التوازن", "Load the camel for the journey! Put each sack on the left or right and keep the balance"],
      how: ["اسحب كيس الجواب إلى الجمل", "Drag the sack with the answer to the camel"],
      mid: ["القافلة عطشى. سنتوقف عند البئر","The caravan is thirsty. We will stop at the well"],
      match: ["صِل كل كلمة بمعناها لتملأ قِرَب الماء","Match each word to its meaning to fill the waterskins"],
      sit: ["اختر الجواب لتقترب القافلة من مكة","Choose the answer to bring the caravan closer to Makkah"],
      end: ["وصلت القافلة إلى جزيرة قريش!","The caravan has reached Quraysh island!"]
    }
  },
  112: {
    name: ['الإخلاص', 'Al-Ikhlas'], theme: 'run',
    A: ['قُلۡ هُوَ ٱللَّهُ أَحَدٌ ١', 'ٱللَّهُ ٱلصَّمَدُ ٢', 'لَمۡ يَلِدۡ وَلَمۡ يُولَدۡ ٣', 'وَلَمۡ يَكُن لَّهُۥ كُفُوًا أَحَدُۢ ٤'],
    MEAN: [
      ['الله واحد لا شريك له', 'Allah is One, with no partner'],
      ['يحتاج إليه الخلق كلهم، ولا يحتاج إلى أحد', 'Everyone needs Him, and He needs no one'],
      ['ليس لله ولد ولا والد', 'Allah has no child and no parent'],
      ['لا مثيل لله ولا شبيه', 'There is no one like Allah']
    ],
    Q: [
      { a: 0, q: ['ما معنى «أحد»؟', 'What does “Ahad” mean?'], m: ['واحد لا شريك له', 'One, with no partner'], bad: bad('hear', 'provide') },
      { a: 1, q: ['ما معنى «الصمد»؟', 'What does “As-Samad” mean?'], m: ['الذي يحتاج إليه الخلق كلهم، ولا يحتاج إلى أحد', 'The One everyone needs, and who needs no one'], bad: bad('create', 'forgive') },
      { a: 2, q: ['ماذا نتعلم من هذه الآية؟', 'What does this ayah teach us?'], m: ['ليس لله ولد ولا والد', 'Allah has no child and no parent'], bad: bad('know', 'mercy') }
    ],
    WORDS: [['أَحَدٌ', ['واحد لا شريك له', 'One, with no partner']], ['ٱلصَّمَدُ', ['يحتاج إليه الخلق كلهم، ولا يحتاج إلى أحد', 'Everyone needs Him, and He needs no one']], ['كُفُوًا', ['مثيلًا أو شبيهًا', 'An equal']]],
    SIT: [
      { q: ['صديقك في مشكلة كبيرة، ولا يعرف ممن يطلب العون. بأي آية تذكّره؟', 'Your friend has a big problem and does not know who to ask for help. Which ayah do you remind them of?'], ok: 1, opts: [1, 2, 3] },
      { q: ['سألتك أختك الصغيرة: هل يشبه اللهَ أحد؟ بأي آية تجيبها؟', 'Your little sister asks: “Is anyone like Allah?” Which ayah answers her?'], ok: 3, opts: [3, 1, 2] }
    ],
    TELL: ['اذهب إلى أبيك أو أمك، واشرح بأسلوبك: ما معنى «الله الصمد»؟', 'Go to Mum or Dad and explain in your own words: what does “Allah, As-Samad” mean?'],
    T: {
      go: ['اجمع النور! المس الطريق الذي تريده', 'Collect the light! Tap the path you want'],
      mid: ['أمامنا نهر، والجسر مكسور', 'There is a river ahead, and the bridge is broken'],
      match: ['صِل كل كلمة بمعناها لتبني الجسر', 'Match each word to its meaning to build the bridge'],
      sit: ['الطريق مظلم. أي آية تنيره؟', 'The path is dark. Which ayah lights it?'],
      end: ['أنارت جزيرة الإخلاص!', 'Al-Ikhlas island is lit!']
    }
  },
  113: {
    name: ['الفلق', 'Al-Falaq'], theme: 'slope',
    A: ['قُلۡ أَعُوذُ بِرَبِّ ٱلۡفَلَقِ ١', 'مِن شَرِّ مَا خَلَقَ ٢', 'وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ ٣', 'وَمِن شَرِّ ٱلنَّفَّٰثَٰتِ فِي ٱلۡعُقَدِ ٤', 'وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ ٥'],
    MEAN: [
      ['ألجأ إلى الله ربّ الصبح وأحتمي به', 'I seek protection with Allah, Lord of the daybreak'],
      ['من شر جميع المخلوقات', 'from the evil of everything He created'],
      ['ومن شر الليل إذا دخل واشتد ظلامه', 'and from the evil of the night when it grows very dark'],
      ['ومن شر السحر وأهله', 'and from the evil of magic and those who do it'],
      ['ومن شر الحاسد الذي يتمنى زوال النعمة', 'and from the evil of an envious person who wishes others would lose their blessings']
    ],
    Q: [
      { a: 0, q: ['ما معنى «الفلق»؟', 'What does “Al-Falaq” mean?'], m: ['الصبح', 'The daybreak'], bad: bad(['الليل', 'The night', 'الليل جاء ذكره في الآية الثالثة', 'The night comes in the third ayah'], ['البحر', 'The sea', 'لم يُذكر البحر في هذه السورة', 'The sea is not mentioned in this surah']) },
      { a: 2, q: ['ما معنى «غاسق إذا وقب»؟', 'What does “ghasiqin idha waqab” mean?'], m: ['الليل إذا دخل واشتد ظلامه', 'The night when it grows very dark'], bad: bad(['الصبح إذا طلع', 'The morning when it breaks', 'الصبح هو معنى «الفلق»', 'The morning is the meaning of “Al-Falaq”'], ['المطر إذا نزل', 'The rain when it falls', 'لم يُذكر المطر في هذه السورة', 'Rain is not mentioned in this surah']) },
      { a: 4, q: ['من هو الحاسد؟', 'What does an envious person do?'], m: ['من يتمنى زوال النعمة عن غيره', 'Wishes others would lose their blessings'], bad: bad(['من يفرح بنعمة غيره', 'Is happy for others', 'من يفرح لغيره قلبه سليم، وليس حاسدًا', 'Someone happy for others has a good heart and is not envious'], ['من يشكر الله على نعمه', 'Thanks Allah for His blessings', 'هذا هو الشاكر، وليس الحاسد', 'That is a thankful person, not an envious one']) }
    ],
    WORDS: [['أَعُوذُ', ['ألجأ وأحتمي', 'I seek protection']], ['ٱلۡفَلَقِ', ['الصبح', 'The daybreak']], ['غَاسِقٍ', ['الليل شديد الظلمة', 'The very dark night']]],
    SIT: [
      { q: ['خفت من ظلام الليل. في أي آية تستعيذ بالله من شره؟', 'You feel afraid of the dark. In which ayah do you ask Allah to protect you from the evil of the night?'], ok: 2, opts: [2, 3, 4] },
      { q: ['حصل صديقك على دراجة جديدة، وتمنيت أن تزول عنه. ماذا تفعل؟', 'Your friend gets a new bike, and you wish they would lose it. What do you do?'], text: [['أدعو له بالبركة، وأسأل الله من فضله', 'Pray that Allah blesses it for them, and ask Allah for His bounty'], ['أقول له إنها ليست جميلة', 'Say it is ugly'], ['أخفيها عنه', 'Hide it from them']] }
    ],
    TELL: ['اذهب إلى أبيك أو أمك، واشرح بأسلوبك: ما معنى «الفلق»؟ ومن هو الحاسد؟', 'Go to Mum or Dad and explain in your own words: what is “Al-Falaq”, and who is an envious person?'],
    T: {
      go: ["حرّك الفانوس بإصبعك، واجمع النور من الظلام", "Move the lantern with your finger and find the lights in the dark"],
      how: ["ابحث عن الجواب بالفانوس", "Find the answer with your lantern"],
      mid: ['أمامنا مصابيح مطفأة، هيا نضيئها', 'There are lanterns ahead. Let us light them'],
      match: ['صِل كل كلمة بمعناها لتضيء المصابيح', 'Match each word to its meaning to light the lanterns'],
      sit: ['اختر الجواب ليقترب الصبح', 'Choose the answer to bring the morning closer'],
      end: ['طلع الصبح على جزيرة الفلق!', 'Morning has come to Al-Falaq island!']
    }
  },
  114: {
    name: ['الناس', 'An-Nas'], theme: 'fly',
    A: ['قُلۡ أَعُوذُ بِرَبِّ ٱلنَّاسِ ١', 'مَلِكِ ٱلنَّاسِ ٢', 'إِلَٰهِ ٱلنَّاسِ ٣', 'مِن شَرِّ ٱلۡوَسۡوَاسِ ٱلۡخَنَّاسِ ٤', 'ٱلَّذِي يُوَسۡوِسُ فِي صُدُورِ ٱلنَّاسِ ٥', 'مِنَ ٱلۡجِنَّةِ وَٱلنَّاسِ ٦'],
    MEAN: [
      ['ألجأ إلى الله ربّ الناس وأحتمي به', 'I seek protection with Allah, Lord of mankind'],
      ['المتصرف في كل شؤونهم، وهو غني عنهم', 'He controls all their affairs and does not need them'],
      ['المعبود بحق وحده', 'The only One who truly deserves worship'],
      ['من شر الشيطان الذي يوسوس عند الغفلة، ويختفي عند ذكر الله', 'from the evil of Shaytan, who whispers when we are heedless and withdraws when we remember Allah'],
      ['يلقي الشر والشك في النفوس', 'He puts evil and doubt into hearts'],
      ['وتأتي الوسوسة من الجن ومن الناس', 'Whispering comes from jinn and from people']
    ],
    Q: [
      { a: 1, q: ['ما معنى «ملك الناس»؟', 'What does “King of mankind” mean?'], m: ['المتصرف في كل شؤونهم، وهو غني عنهم', 'He controls all their affairs and does not need them'], bad: bad('forgive', 'know') },
      { a: 2, q: ['ما معنى «إله الناس»؟', 'What does “God of mankind” mean?'], m: ['المعبود بحق وحده', 'The only One who truly deserves worship'], bad: bad('provide', 'hear') },
      { a: 3, q: ['ما معنى «الوسواس الخناس»؟', 'What does “al-waswas al-khannas” mean?'], m: ['الشيطان: يوسوس عند الغفلة، ويختفي عند ذكر الله', 'Shaytan: he whispers, then withdraws when we remember Allah'], bad: bad(['الليل إذا اشتد ظلامه', 'The night when it grows very dark', 'هذا معنى «غاسق إذا وقب» في سورة الفلق', 'That is “ghasiqin idha waqab” in Al-Falaq'], ['من يتمنى زوال النعمة', 'Someone who wishes others would lose their blessings', 'هذا هو الحاسد في سورة الفلق', 'That is the envious person in Al-Falaq']) }
    ],
    WORDS: [['أَعُوذُ', ['ألجأ وأحتمي', 'I seek protection']], ['يُوَسۡوِسُ', ['يلقي الشر والشك في النفس خفية', 'Whispers evil and doubt']], ['ٱلۡجِنَّةِ', ['الجن', 'The jinn']]],
    SIT: [
      { q: ['كسرت كوبًا، وجاءتك فكرة أن تكذب على أمك. ماذا تفعل؟', 'You broke a cup and thought of lying to your mum. What do you do?'], text: [['أستعيذ بالله، وأقول الصدق', 'Seek refuge in Allah and tell the truth'], ['أكذب هذه المرة فقط', 'Lie just this once'], ['أقول إن أخي كسره', 'Say my brother broke it']] },
      { q: ['أي آية تخبرنا أن الوسوسة تأتي من الجن ومن الناس؟', 'Which ayah tells us that whispering comes from jinn and from people?'], ok: 5, opts: [5, 1, 2] }
    ],
    TELL: ['اذهب إلى أبيك أو أمك، واشرح بأسلوبك: ماذا نفعل إذا جاءنا الوسواس؟', 'Go to Mum or Dad and explain in your own words: what do we do when a bad whisper comes?'],
    T: {
      go: ["حرّك الطائرة بإصبعك، وبدّد الضباب", "Steer the plane with your finger and clear the fog"],
      how: ["طِر إلى سحابة الجواب", "Fly to the cloud with the answer"],
      mid: ['قلّ الوقود، سنهبط بهدوء لنملأ الخزان', 'Fuel is low. We will land gently and fill the tank'],
      match: ['صِل كل كلمة بمعناها لتملأ الخزان', 'Match each word to its meaning to fill the tank'],
      sit: ['الضباب كثيف. اختر الجواب لينقشع', 'The fog is thick. Choose the answer to clear it'],
      end: ['انقشع الضباب عن جزيرة الناس!', 'The fog has cleared over An-Nas island!']
    }
  }
}
// ===== النصف الثاني =====
// Q2: نفس معنى كل سؤال في Q (بنفس الترتيب) بصيغة أخرى وإجابات أخرى. go و how: تعليمات لعبة النصف الثاني
const q2 = (a, q, m, ...b) => ({ a, q, m, bad: b.map((v) => ({ m: [v[0], v[1]], why: [v[2], v[3]] })) })
const HALF2 = {
  114: {
    go: ['العاصفة قادمة! أدر الدرع بإصبعك واحمِ البيت', 'A storm is coming! Turn the shield with your finger and protect the house'],
    how: ['المس الجواب لتوجّه الدرع إليه', 'Tap the answer to point the shield at it'],
    Q2: [
      q2(1, ['من الذي يتصرف في شؤون الناس كلهم؟', 'Who controls the affairs of all people?'], ['الله، ملك الناس', 'Allah, King of mankind'], ['أقوى ملك في الأرض', 'The strongest king on earth', 'ملوك الأرض كلهم يحتاجون إلى الله', 'All the kings on earth need Allah'], ['الناس أنفسهم', 'People themselves', 'أمر الناس كله بيد الله', 'All the affairs of people are in the hands of Allah']),
      q2(2, ['من الذي نعبده وحده؟', 'Who alone do we worship?'], ['الله، إله الناس', 'Allah, God of mankind'], ['الشمس والقمر', 'The sun and the moon', 'الشمس والقمر من خلق الله', 'Allah created the sun and the moon'], ['الملائكة', 'The angels', 'الملائكة عباد الله', 'The angels are servants of Allah']),
      q2(3, ['متى يختفي الوسواس؟', 'When does the whisperer withdraw?'], ['حين نذكر الله', 'When we remember Allah'], ['حين ننسى ذكر الله', 'When we forget to remember Allah', 'يوسوس الشيطان عند الغفلة', 'Shaytan whispers when we are heedless'], ['حين نغضب', 'When we get angry', 'نستعيذ بالله عند الغضب', 'We seek refuge in Allah when we are angry'])
    ]
  },
  113: {
    go: ['اسحب كرة النور إلى الخلف، ثم اتركها لتضيء المصابيح', 'Pull the ball of light back, then let go to light the lanterns'],
    how: ['أطلق النور على الجواب', 'Launch the light at the answer'],
    Q2: [
      q2(0, ['ما النور الذي يأتي بعد الليل، ويسمى «الفلق»؟', 'Which light comes after the night and is called “Al-Falaq”?'], ['نور الصبح', 'The light of the morning'], ['نور القمر', 'The light of the moon', '«الفلق» هو الصبح', '“Al-Falaq” is the daybreak'], ['نور البرق', 'The light of lightning', '«الفلق» هو الصبح', '“Al-Falaq” is the daybreak']),
      q2(2, ['مِن شر ماذا نستعيذ بالله في هذه الآية؟', 'What do we ask Allah to protect us from in this ayah?'], ['شر الليل المظلم', 'The evil of the dark night'], ['شر الحاسد', 'The evil of the envious person', 'جاء ذكر الحاسد في الآية الخامسة', 'The envious person comes in the fifth ayah'], ['شر السحر', 'The evil of magic', 'جاء ذكر السحر في الآية الرابعة', 'Magic comes in the fourth ayah']),
      q2(4, ['نال زميلك جائزة. ماذا يتمنى الحاسد؟', 'Your classmate wins a prize. What does an envious person wish?'], ['أن تضيع الجائزة منه', 'That they would lose the prize'], ['أن يبارك الله له', 'That Allah blesses it for them', 'هذا دعاء صاحب القلب السليم', 'That is the prayer of someone with a good heart'], ['أن ينجح الجميع', 'That everyone does well', 'من يحب الخير للناس ليس حاسدًا', 'Someone who wants good for others is not envious'])
    ]
  },
  112: {
    go: ['اضغط حين يصل نور المنارة إلى القارب', 'Press when the lighthouse beam reaches a boat'],
    how: ['اضغط حين يصل النور إلى الجواب', 'Press when the light reaches the answer'],
    Q2: [
      q2(0, ['أي جملة تشبه في معناها «الله أحد»؟', 'Which sentence is closest in meaning to “Allah is One”?'], ['لا إله إلا الله', 'There is no god but Allah'], ['الله غفور رحيم', 'Allah is Forgiving and Merciful', 'هذا صحيح، ولكن «أحد» تعني أنه واحد لا شريك له', 'That is true, but “Ahad” means He is One, with no partner'], ['الله خالق السماء', 'Allah created the sky', 'هذا صحيح، ولكن «أحد» تعني أنه واحد لا شريك له', 'That is true, but “Ahad” means He is One, with no partner']),
      q2(1, ['إلى من يحتاج الخلق كلهم؟', 'Who does all of creation need?'], ['إلى الله', 'Allah'], ['إلى الأغنياء', 'Rich people', 'الأغنياء أيضًا يحتاجون إلى الله', 'Rich people need Allah too'], ['لا يحتاجون إلى أحد', 'They need no one', 'الله وحده لا يحتاج إلى أحد', 'Only Allah needs no one']),
      q2(2, ['ما معنى «لم يلد»؟', 'What does “lam yalid” mean?'], ['ليس له ولد', 'He has no child'], ['لا ينام', 'He does not sleep', 'هذا صحيح، ولكنه في آية الكرسي', 'That is true, but it is in Ayat al-Kursi'], ['يرزق الجميع', 'He provides for everyone', 'هذا معنى اسم الله الرزاق', 'That is the meaning of Ar-Razzaq'])
    ]
  },
  111: {
    go: ['الشوك يسد الطريق! امسحه بالمكنسة لينجو الناس من الأذى', 'Thorns block the road! Sweep them away to keep people safe'],
    how: ['أزل الشوك من الطريق إلى الجواب', 'Clear the thorns on the way to the answer'],
    Q2: [
      q2(0, ['لماذا خسر أبو لهب وهلك؟', 'Why did Abu Lahab lose everything?'], ['لأنه آذى النبي ﷺ ولم يؤمن', 'He hurt the Prophet ﷺ and did not believe'], ['لأنه كان فقيرًا', 'He was poor', 'كان عنده مال، ولم ينفعه', 'He had money, and it did not help him'], ['لأنه سافر بعيدًا', 'He travelled far away', 'لم تذكر السورة السفر', 'The surah does not mention travelling']),
      q2(1, ['كان لأبي لهب مال وولد. هل نفعاه؟', 'Abu Lahab had money and children. Did they help him?'], ['لا، لم ينفعه مال ولا ولد', 'No, neither helped him'], ['نعم، نفعه ماله', 'Yes, his money did', 'تخبرنا الآية أن ماله لم ينفعه', 'The ayah tells us his money did not help him'], ['نعم، نفعه أولاده', 'Yes, his children did', 'لم ينفعه ماله ولا ولده', 'His money and his children were no help to him']),
      q2(3, ['من هي «حمّالة الحطب»؟', 'Who is “the carrier of firewood”?'], ['امرأة أبي لهب', 'The wife of Abu Lahab'], ['أم أبي لهب', 'The mother of Abu Lahab', 'المقصود زوجته، لا أمه', 'It means his wife, not his mother'], ['امرأة تبيع الحطب', 'A woman who sold wood', 'كانت تحمل الشوك لتؤذي النبي ﷺ', 'She carried thorns to hurt the Prophet ﷺ'])
    ]
  },
  110: {
    go: ['ابنِ البرج! اضغط لتضع الحجر فوق الحجر', 'Build the tower! Press to drop each stone on the last one'],
    how: ['حرّك الرافعة وضع الحجر على الجواب', 'Move the crane and drop the stone on the answer'],
    Q2: [
      q2(0, ['أي مدينة فتحها الله لنبيه ﷺ في هذه الآية؟', 'Which city did Allah open for His Prophet ﷺ in this ayah?'], ['مكة', 'Makkah'], ['المدينة', 'Madinah', 'هاجر النبي ﷺ إلى المدينة قبل فتح مكة', 'The Prophet ﷺ moved to Madinah before Makkah was opened'], ['القدس', 'Jerusalem', 'فُتحت القدس بعد وفاة النبي ﷺ', 'Jerusalem was opened after the Prophet ﷺ passed away']),
      q2(1, ['في أي شيء دخل الناس جماعات؟', 'What did people enter in groups?'], ['في الإسلام', 'Islam'], ['في السوق', 'The market', 'تخبرنا الآية أنهم دخلوا في دين الله', 'The ayah says they entered the religion of Allah'], ['في السفن', 'The ships', 'تخبرنا الآية أنهم دخلوا في دين الله', 'The ayah says they entered the religion of Allah']),
      q2(2, ['بماذا أمر الله نبيه ﷺ بعد النصر؟', 'What did Allah tell His Prophet ﷺ to do after victory?'], ['بالتسبيح والاستغفار', 'Praise Allah and ask forgiveness'], ['ببناء قصر كبير', 'Build a big palace', 'أمره الله بالتسبيح والاستغفار', 'Allah told him to praise Him and ask forgiveness'], ['بترك العبادة', 'Stop worshipping', 'نشكر الله على النصر بالعبادة', 'We thank Allah for victory by worshipping Him'])
    ]
  },
  109: {
    go: ['الحصان يجري! اضغط ليقفز فوق الصخور ويجمع النور', 'The horse is running! Press to jump over rocks and collect the light'],
    how: ['اقفز حين يصل إليك الجواب الصحيح', 'Jump when the right answer reaches you'],
    Q2: [
      q2(0, ['من تنادي هذه الآية؟', 'Who does this ayah call out to?'], ['الكافرين', 'The disbelievers'], ['المؤمنين', 'The believers', 'تنادي الآية الكافرين', 'The ayah calls out to the disbelievers'], ['الأنبياء', 'The prophets', 'تنادي الآية الكافرين', 'The ayah calls out to the disbelievers']),
      q2(1, ['هل يعبد المسلم الأصنام؟', 'Does a Muslim worship idols?'], ['لا، يعبد الله وحده', 'No, only Allah'], ['نعم، يومًا واحدًا', 'Yes, for one day', 'لا يعبد المسلم غير الله أبدًا', 'A Muslim never worships anyone but Allah'], ['نعم، إذا طلب أصحابه', 'Yes, if friends ask', 'نثبت على ديننا مهما طلب الناس', 'We hold on to our religion whatever people ask']),
      q2(5, ['ما معنى «ولي دين»؟', 'What does “and I have mine” mean?'], ['لي ديني، ولا أريد غيره', 'I have my religion and want no other'], ['ليس لي دين', 'I have no religion', 'المعنى: لي ديني، وهو الإسلام', 'It means: I have my religion, which is Islam'], ['كل الأديان ديني', 'Every religion is mine', 'للمسلم دين واحد هو الإسلام', 'A Muslim has one religion, Islam'])
    ]
  },
  108: {
    go: ['أدر القنوات ليصل الماء إلى النخلة', 'Turn the channels so the water reaches the palm tree'],
    how: ['افتح الماء على الجواب', 'Open the water to the answer'],
    Q2: [
      q2(0, ['مَن الذي أعطاه الله الكوثر؟', 'Who did Allah give Al-Kawthar to?'], ['النبي محمد ﷺ', 'The Prophet Muhammad ﷺ'], ['موسى عليه السلام', 'Musa, peace be upon him', 'أعطاه الله للنبي محمد ﷺ', 'Allah gave it to the Prophet Muhammad ﷺ'], ['قبيلة قريش', 'The tribe of Quraysh', 'أعطاه الله للنبي محمد ﷺ', 'Allah gave it to the Prophet Muhammad ﷺ']),
      q2(1, ['لمن نصلي؟ ولمن نذبح؟', 'Who do we pray to and sacrifice for?'], ['لله ربنا وحده', 'Allah, our Lord, alone'], ['للناس ليمدحونا', 'People, so they praise us', 'العبادة لله، لا ليمدحنا الناس', 'Worship is for Allah, not for people to praise us'], ['للأصنام', 'Idols', 'كان الكافرون يذبحون للأصنام، ونحن نذبح لله', 'The disbelievers sacrificed for idols. We sacrifice for Allah']),
      q2(2, ['من هو «الأبتر» في هذه الآية؟', 'Who is “cut off” in this ayah?'], ['من يبغض النبي ﷺ', 'Whoever hates the Prophet ﷺ'], ['من يحب الصلاة', 'Whoever loves prayer', 'من يحب الصلاة قريب من الخير', 'Someone who loves prayer is close to good'], ['من يتصدق', 'Whoever gives charity', 'من يتصدق يعمل الخير', 'Someone who gives charity does good'])
    ]
  },
  107: {
    go: ['الطعام يتساقط! حرّك السلة لتجمعه، وابتعد عن الحجارة', 'Food is falling! Move the basket to catch it, and avoid the stones'],
    how: ['المس الجواب ليسقط في سلتك', 'Tap the answer to drop it into your basket'],
    Q2: [
      q2(1, ['ولد يدفع يتيمًا ويأخذ لعبته. ما رأيك؟', 'A boy pushes an orphan and takes their toy. What do you think?'], ['هذا ظلم، واليتيم نرحمه', 'That is unfair. We are kind to orphans'], ['لا بأس إن كان غاضبًا', 'It is fine if he is angry', 'الغضب لا يبيح أذى اليتيم', 'Being angry does not make it right to hurt an orphan'], ['لا بأس إن كان أكبر منه', 'It is fine if he is older', 'الكبير يرحم الصغير ولا يؤذيه', 'Older ones are kind to younger ones']),
      q2(4, ['متى نؤدي الصلاة؟', 'When do we pray each prayer?'], ['في وقتها', 'On time'], ['بعد أن يخرج وقتها', 'After its time is over', 'تذم الآية من يؤخر الصلاة عن وقتها', 'The ayah warns people who delay prayer past its time'], ['مرة في الأسبوع', 'Once a week', 'نصلي خمس مرات كل يوم', 'We pray five times every day']),
      q2(6, ['من الذي «يمنع الماعون»؟', 'Who “refuses Al-Ma‘un”?'], ['من يرفض إعارة إناء لا يحتاج إليه', 'Someone who will not lend a pot they do not need'], ['من يعير قلمه', 'Someone who lends a pen', 'هذا يعطي ولا يمنع', 'That person gives and does not refuse'], ['من يطعم المسكين', 'Someone who feeds the poor', 'هذا يعطي ولا يمنع', 'That person gives and does not refuse'])
    ]
  },
  106: {
    go: ['صِل النجوم بالترتيب لترى الشكل الذي كان يهدي المسافرين', 'Join the stars in order to see the shape that guided travellers'],
    how: ['ارسم خطًا من النجمة إلى الجواب', 'Draw a line from the star to the answer'],
    Q2: [
      q2(1, ['متى كانت قريش تسافر إلى الشام؟', 'When did Quraysh travel to Sham?'], ['في الصيف', 'In summer'], ['في الشتاء', 'In winter', 'كانت رحلة الشتاء إلى اليمن', 'The winter journey was to Yemen'], ['لم تسافر إليها', 'They never did', 'كانت رحلة الصيف إلى الشام', 'The summer journey was to Sham']),
      q2(2, ['من الذي أمر الله قريشًا أن يعبدوه؟', 'Who did Allah tell Quraysh to worship?'], ['رب الكعبة وحده', 'Only the Lord of the Kaaba'], ['الكعبة نفسها', 'The Kaaba itself', 'نعبد رب الكعبة، ولا نعبد الكعبة', 'We worship the Lord of the Kaaba, not the Kaaba'], ['الأصنام', 'Idols', 'العبادة لله وحده', 'Worship is for Allah alone']),
      q2(3, ['من الذي رزق قريشًا الطعام والأمان؟', 'Who gave Quraysh food and safety?'], ['الله', 'Allah'], ['تجارتهم وحدها', 'Only their trade', 'التجارة سبب، والرزق من الله', 'Trade is a means. Provision comes from Allah'], ['ملك اليمن', 'The king of Yemen', 'النعم كلها من الله', 'All blessings come from Allah'])
    ]
  }
}
for (const n in HALF2) Object.assign(SURAHS[n], { Q2: HALF2[n].Q2 }), Object.assign(SURAHS[n].T, { go2: HALF2[n].go, how2: HALF2[n].how })
