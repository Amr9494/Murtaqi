import type { Lang } from './i18n'
import type { Browser, OS } from './device'

// خطوات التثبيت والإشعارات والميكروفون لكل جهاز ومتصفح: [عربي، إنجليزي، فنلندي]
type T3 = readonly [string, string, string]
const IDX: Record<Lang, 0 | 1 | 2> = { ar: 0, en: 1, fi: 2 }
const pick = (xs: T3[], lang: Lang) => xs.map((x) => x[IDX[lang]])

const S = {
  inapp: ['اضغط على قائمة النقاط ⋯ أو ⋮ واختر «فتح في المتصفح»، ثم أعد المحاولة من هناك', 'Tap the ⋯ or ⋮ menu and choose “Open in browser”, then try again there', 'Paina ⋯- tai ⋮-valikkoa, valitse ”Avaa selaimessa” ja yritä siellä uudelleen'],
  iosShare: ['اضغط على زر المشاركة ⬆️ بجانب العنوان. إن لم تجده فاضغط على ⋯ أولًا', 'Tap the Share button ⬆️ next to the address. If you don’t see it, tap ⋯ first', 'Paina Jaa-painiketta ⬆️ osoitteen vieressä. Jos sitä ei näy, paina ensin ⋯'],
  iosAdd: ['انزل في القائمة واختر «إضافة إلى الشاشة الرئيسية»، ثم «إضافة»', 'Scroll down, choose “Add to Home Screen”, then “Add”', 'Vieritä alas, valitse ”Lisää Koti-valikkoon” ja sitten ”Lisää”'],
  iosNoAdd: ['إن لم تجد هذا الخيار فافتح الرابط في Safari', 'If that option is missing, open the link in Safari', 'Jos vaihtoehtoa ei ole, avaa linkki Safarissa'],
  openIcon: ['افتح مُرْتَقٍ من أيقونته الجديدة، وسجّل الدخول', 'Open Murtaqi from its new icon and log in', 'Avaa Murtaqi uudesta kuvakkeesta ja kirjaudu sisään'],
  menuAndroid: ['اضغط على القائمة ⋮ في المتصفح', 'Tap the ⋮ menu in the browser', 'Paina selaimen ⋮-valikkoa'],
  addAndroid: ['اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»', 'Choose “Install app” or “Add to Home screen”', 'Valitse ”Asenna sovellus” tai ”Lisää aloitusnäyttöön”'],
  menuSamsung: ['اضغط على القائمة ☰ أسفل الشاشة', 'Tap the ☰ menu at the bottom', 'Paina alareunan ☰-valikkoa'],
  addSamsung: ['اختر «إضافة الصفحة إلى» ثم «الشاشة الرئيسية»', 'Choose “Add page to”, then “Home screen”', 'Valitse ”Lisää sivu” ja sitten ”Aloitusnäyttö”'],
  deskChrome: ['اضغط على أيقونة التثبيت في آخر شريط العنوان، أو القائمة ⋮ ثم «البث والحفظ والمشاركة» ثم «تثبيت الصفحة كتطبيق»', 'Click the install icon at the end of the address bar, or ⋮ → “Cast, save and share” → “Install page as app”', 'Napsauta osoiterivin lopussa olevaa asennuskuvaketta tai valitse ⋮ → ”Striimaa, tallenna ja jaa” → ”Asenna sivu sovelluksena”'],
  deskEdge: ['اضغط على القائمة ⋯ ثم «التطبيقات» ثم «تثبيت هذا الموقع كتطبيق»', 'Click ⋯ → “Apps” → “Install this site as an app”', 'Valitse ⋯ → ”Sovellukset” → ”Asenna tämä sivusto sovelluksena”'],
  deskBrave: ['اضغط على أيقونة التثبيت في شريط العنوان، أو القائمة ☰ ثم «الحفظ والمشاركة» ثم «تثبيت»', 'Click the install icon in the address bar, or ☰ → “Save and share” → “Install”', 'Napsauta osoiterivin asennuskuvaketta tai valitse ☰ → ”Tallenna ja jaa” → ”Asenna”'],
  macSafari: ['من شريط القوائم اختر «ملف» ثم «إضافة إلى Dock»', 'In the menu bar choose File → “Add to Dock”', 'Valitse valikkoriviltä Arkisto → ”Lisää Dockiin”'],
  deskOther: ['متصفحك لا يثبّت التطبيقات. افتح الرابط في Chrome أو Edge', 'Your browser can’t install apps. Open the link in Chrome or Edge', 'Selaimesi ei voi asentaa sovelluksia. Avaa linkki Chromessa tai Edgessä'],

  siteIcon: ['اضغط على الأيقونة التي بجانب عنوان الموقع في أعلى الصفحة', 'Click the icon next to the site address at the top', 'Napsauta sivuston osoitteen vieressä olevaa kuvaketta'],
  siteIconAndroid: ['اضغط على الأيقونة التي بجانب عنوان الموقع، ثم «الأذونات»', 'Tap the icon next to the site address, then “Permissions”', 'Paina osoitteen vieressä olevaa kuvaketta ja valitse ”Käyttöoikeudet”'],
  allowNotif: ['اجعل «الإشعارات»: سماح، ثم أعد تحميل الصفحة', 'Set “Notifications” to Allow, then reload the page', 'Aseta ”Ilmoitukset”: Salli ja lataa sivu uudelleen'],
  allowMic: ['اجعل «الميكروفون»: سماح، ثم أعد تحميل الصفحة', 'Set “Microphone” to Allow, then reload the page', 'Aseta ”Mikrofoni”: Salli ja lataa sivu uudelleen'],
  appInfo: ['اضغط مطوّلًا على أيقونة مُرْتَقٍ ثم «معلومات التطبيق» ⓘ', 'Press and hold the Murtaqi icon, then tap “App info” ⓘ', 'Paina Murtaqi-kuvaketta pitkään ja valitse ”Sovelluksen tiedot” ⓘ'],
  appInfoNotif: ['افتح «الإشعارات» وفعّلها، ثم افتح التطبيق من جديد', 'Open “Notifications”, turn them on, then reopen the app', 'Avaa ”Ilmoitukset”, ota ne käyttöön ja avaa sovellus uudelleen'],
  iosNotif: ['افتح إعدادات الجهاز ثم «الإشعارات» ثم مُرْتَقٍ، وفعّل «السماح بالإشعارات»', 'Open Settings → Notifications → Murtaqi and turn on “Allow Notifications”', 'Avaa Asetukset → Ilmoitukset → Murtaqi ja ota käyttöön ”Salli ilmoitukset”'],
  macSafariNotif: ['من قائمة Safari اختر «الإعدادات» ثم «مواقع الويب» ثم «الإشعارات»، واسمح لموقع مُرْتَقٍ', 'Safari menu → Settings → Websites → Notifications, and allow Murtaqi', 'Safari-valikko → Asetukset → Verkkosivustot → Ilmoitukset, ja salli Murtaqi'],
  macSafariMic: ['من قائمة Safari اختر «الإعدادات» ثم «مواقع الويب» ثم «الميكروفون»، واسمح لموقع مُرْتَقٍ', 'Safari menu → Settings → Websites → Microphone, and allow Murtaqi', 'Safari-valikko → Asetukset → Verkkosivustot → Mikrofoni, ja salli Murtaqi'],
  brave1: ['في Brave: اكتب brave://settings/privacy في شريط العنوان وافتحه', 'In Brave, open brave://settings/privacy from the address bar', 'Avaa Bravessa osoiteriviltä brave://settings/privacy'],
  brave2: ['فعّل «Use Google services for push messaging»، ثم أغلق Brave وافتحه من جديد', 'Turn on “Use Google services for push messaging”, then close and reopen Brave', 'Ota käyttöön ”Use Google services for push messaging” ja käynnistä Brave uudelleen'],
  androidBattery: ['في إعدادات الهاتف ← «التطبيقات» ← متصفحك (أو مُرْتَقٍ): فعّل «الإشعارات»، واجعل «توفير البطارية» بلا قيود (مهم جدًا في هواتف شاومي وغيرها)', 'In Phone Settings → Apps → your browser (or Murtaqi): turn on “Notifications” and set “Battery saver” to “No restrictions” (important on Xiaomi and Android phones)', 'Puhelimen Asetukset → Sovellukset → selaimesi (tai Murtaqi): ota ”Ilmoitukset” käyttöön ja aseta virransäästöksi ”Ei rajoituksia”'],
  androidOpenBrowser: ['افتح الرابط من داخل متصفحك مباشرةً (Chrome أو Edge أو Firefox أو Samsung)، واضغط على أيقونة الإعدادات بجانب العنوان ← «الأذونات» ← «الإشعارات» ← «السماح»', 'Open the link directly in your browser (Chrome, Edge, Firefox, or Samsung), tap the icon next to the address → “Permissions” → “Notifications” → “Allow”', 'Avaa linkki suoraan selaimessa (Chrome, Edge, Firefox tai Samsung), paina osoitteen vieressä olevaa kuvaketta → ”Käyttöoikeudet” → ”Ilmoitukset” → ”Salli”'],
  edgeNotif: ['في Edge: اضغط على أيقونة القفل بجانب العنوان ← «أذونات هذا الموقع» ← اجعل «الإشعارات»: سماح، ثم أعد تحميل الصفحة', 'In Edge: click the lock icon next to the address → “Permissions for this site” → set “Notifications” to Allow, then reload', 'Edgessä: napsauta osoitteen vieressä olevaa lukkokuvaketta → ”Sivuston käyttöoikeudet” → aseta ”Ilmoitukset”: Salli ja lataa sivu uudelleen'],
  firefoxNotif: ['في Firefox: اضغط على أيقونة القفل بجانب العنوان، أزل حظر «الإشعارات» إن وجد، ثم أعد تحميل الصفحة واضغط «السماح»', 'In Firefox: click the lock icon next to the address, clear any block on “Notifications”, then reload and click Allow', 'Firefoxissa: napsauta osoitteen vieressä olevaa lukkokuvaketta, poista ”Ilmoitukset”-esto, lataa sivu uudelleen ja valitse Salli'],
  samsungNotif: ['في Samsung Internet: اضغط على أيقونة القفل بجانب العنوان ← «الأذونات» ← فعّل «الإشعارات»، ثم أعد تحميل الصفحة', 'In Samsung Internet: tap the lock icon next to the address → “Permissions” → turn on “Notifications”, then reload', 'Samsung Internetissä: paina osoitteen vieressä olevaa lukkokuvaketta → ”Käyttöoikeudet” → ota ”Ilmoitukset” käyttöön ja lataa sivu uudelleen'],
  winNotif: ['تأكد أيضًا من إعدادات Windows ← «النظام» ← «الإشعارات» أن الإشعارات مفعّلة لمتصفحك', 'Also check Windows Settings → System → Notifications that notifications are enabled for your browser', 'Tarkista myös Windowsin Asetukset → Järjestelmä → Ilmoitukset, että selaimesi ilmoitukset ovat käytössä'],
  macNotif: ['تأكد أيضًا من إعدادات النظام (System Settings) ← «الإشعارات» أن الإشعارات مفعّلة لمتصفحك', 'Also check macOS System Settings → Notifications that notifications are enabled for your browser', 'Tarkista myös Macin Järjestelmäasetukset → Ilmoitukset, että selaimesi ilmoitukset ovat käytössä'],
  netVpn: ['تأكد من استقرار الإنترنت (يُفضّل Wi-Fi)، وأوقف أي VPN أو Private DNS أو مانع إعلانات مؤقتًا ثم أعد المحاولة', 'Check your internet connection (Wi-Fi recommended), temporarily disable any VPN, Private DNS, or ad-blocker, then try again', 'Tarkista verkkoyhteys (Wi-Fi suositeltava), poista VPN, Private DNS tai mainosten esto tilapäisesti käytöstä ja yritä uudelleen'],
  blockedOther: ['تأكد من الاتصال بالإنترنت، ثم أعد المحاولة أو جرّب متصفح Chrome', 'Check your connection and try again, or use Chrome', 'Tarkista verkkoyhteys ja yritä uudelleen tai käytä Chromea'],
  unsupported: ['حدّث المتصفح والجهاز إلى آخر إصدار، أو افتح الرابط في Chrome', 'Update your browser and device, or open the link in Chrome', 'Päivitä selain ja laite tai avaa linkki Chromessa'],

  iosMic: ['افتح إعدادات الجهاز ثم «التطبيقات» ثم Safari ثم «الميكروفون»، واختر «السماح»', 'Open Settings → Apps → Safari → Microphone and choose Allow', 'Avaa Asetukset → Apit → Safari → Mikrofoni ja valitse Salli'],
  iosMicOther: ['افتح إعدادات الجهاز ثم «التطبيقات»، واختر متصفحك وفعّل «الميكروفون»', 'Open Settings → Apps, pick your browser and turn on Microphone', 'Avaa Asetukset → Apit, valitse selaimesi ja ota Mikrofoni käyttöön'],
  reopen: ['أغلق مُرْتَقٍ تمامًا وافتحه من جديد، واضغط «السماح» عندما يسألك', 'Close Murtaqi fully, reopen it, and tap Allow when asked', 'Sulje Murtaqi kokonaan, avaa se uudelleen ja paina Salli kysyttäessä'],
  androidMic: ['إن استمرت المشكلة: إعدادات الجهاز ثم «التطبيقات» ثم متصفحك ثم «الأذونات»، واسمح بالميكروفون', 'Still stuck? Phone Settings → Apps → your browser → Permissions, and allow the microphone', 'Jos ongelma jatkuu: puhelimen Asetukset → Sovellukset → selaimesi → Luvat, ja salli mikrofoni'],
  winMic: ['إن استمرت المشكلة: إعدادات Windows ثم «الخصوصية والأمان» ثم «الميكروفون»، واسمح لتطبيقات سطح المكتب', 'Still stuck? Windows Settings → Privacy & security → Microphone, and allow desktop apps', 'Jos ongelma jatkuu: Windowsin Asetukset → Tietosuoja ja suojaus → Mikrofoni, ja salli työpöytäsovellukset'],
  macMic: ['إن استمرت المشكلة: إعدادات النظام ثم «الخصوصية والأمن» ثم «الميكروفون»، وفعّل متصفحك', 'Still stuck? System Settings → Privacy & Security → Microphone, and turn on your browser', 'Jos ongelma jatkuu: Järjestelmäasetukset → Tietosuoja ja suojaus → Mikrofoni, ja salli selaimesi'],
  busy: ['أغلق أي برنامج يستخدم الميكروفون، مثل واتساب أو Zoom أو Teams، ثم أعد المحاولة', 'Close anything using the microphone (WhatsApp, Zoom, Teams), then try again', 'Sulje mikrofonia käyttävät ohjelmat (WhatsApp, Zoom, Teams) ja yritä uudelleen'],
  none: ['لم نجد ميكروفونًا. وصّل سماعة بها ميكروفون، ثم أعد المحاولة', 'No microphone found. Plug in a headset with a mic, then try again', 'Mikrofonia ei löytynyt. Liitä mikrofonilliset kuulokkeet ja yritä uudelleen'],
  silent: ['لا يصل أي صوت من الميكروفون. تأكد أنه غير مكتوم من السماعة أو الجهاز، أو اختر ميكروفونًا آخر', 'No sound is coming from the microphone. Check it isn’t muted on the headset or device, or pick another one', 'Mikrofonista ei tule ääntä. Tarkista, ettei sitä ole mykistetty, tai valitse toinen mikrofoni']
} satisfies Record<string, T3>

type Dev = { os: OS; browser: Browser }

/** null = المتصفح ده مفيهوش تثبيت أصلًا، فمش هنلح عليه */
export const canInstall = ({ os, browser }: Dev) => browser === 'inapp' || os === 'ios' || os === 'android' || !(browser === 'firefox' || (browser === 'safari' && os !== 'mac'))

export function installSteps({ os, browser }: Dev, lang: Lang) {
  if (browser === 'inapp') return pick([S.inapp], lang)
  if (os === 'ios') return pick([S.iosShare, S.iosAdd, ...(browser === 'safari' ? [] : [S.iosNoAdd]), S.openIcon], lang)
  if (os === 'android') return pick([...(browser === 'samsung' ? [S.menuSamsung, S.addSamsung] : [S.menuAndroid, S.addAndroid]), S.openIcon], lang)
  if (browser === 'firefox') return pick([S.deskOther], lang)
  if (browser === 'safari') return pick([S.macSafari, S.openIcon], lang)
  return pick([browser === 'edge' ? S.deskEdge : browser === 'brave' ? S.deskBrave : S.deskChrome, S.openIcon], lang)
}

export function notifDeniedSteps({ os, browser }: Dev, standalone: boolean, lang: Lang) {
  if (browser === 'inapp') return pick([S.inapp], lang)
  if (os === 'ios') return pick([S.iosNotif], lang)
  if (os === 'android') {
    if (standalone) return pick([S.appInfo, S.appInfoNotif, S.androidBattery], lang)
    const site = browser === 'samsung' ? [S.samsungNotif] : browser === 'firefox' ? [S.firefoxNotif] : browser === 'edge' ? [S.edgeNotif] : [S.siteIconAndroid, S.allowNotif]
    return pick([...site, S.androidBattery], lang)
  }
  if (browser === 'safari') return pick([S.macSafariNotif, S.macNotif], lang)
  if (browser === 'edge') return pick([S.edgeNotif, ...(os === 'windows' ? [S.winNotif] : os === 'mac' ? [S.macNotif] : [])], lang)
  if (browser === 'firefox') return pick([S.firefoxNotif, ...(os === 'windows' ? [S.winNotif] : os === 'mac' ? [S.macNotif] : [])], lang)
  return pick([S.siteIcon, S.allowNotif, ...(os === 'windows' ? [S.winNotif] : os === 'mac' ? [S.macNotif] : [])], lang)
}

export function notifHelpSteps({ os, browser }: Dev, standalone: boolean, reason: 'dismissed' | 'timeout' | 'blocked', lang: Lang) {
  if (browser === 'inapp') return pick([S.inapp], lang)
  if (browser === 'brave' && reason !== 'dismissed') return pick([S.brave1, S.brave2], lang)
  if (os === 'ios') return pick([S.iosNotif, S.reopen], lang)
  if (os === 'android') {
    const steps: T3[] = standalone
      ? [S.appInfo, S.appInfoNotif, S.androidBattery, S.androidOpenBrowser]
      : browser === 'samsung'
        ? [S.samsungNotif, S.androidBattery]
        : browser === 'firefox'
          ? [S.firefoxNotif, S.androidBattery]
          : browser === 'edge'
            ? [S.edgeNotif, S.androidBattery]
            : [S.siteIconAndroid, S.allowNotif, S.androidBattery]
    if (reason !== 'dismissed') steps.push(S.netVpn)
    return pick(steps, lang)
  }
  const desk: T3[] =
    browser === 'safari'
      ? [S.macSafariNotif]
      : browser === 'edge'
        ? [S.edgeNotif]
        : browser === 'firefox'
          ? [S.firefoxNotif]
          : [S.siteIcon, S.allowNotif]
  if (os === 'windows') desk.push(S.winNotif)
  else if (os === 'mac') desk.push(S.macNotif)
  if (reason !== 'dismissed') desk.push(S.netVpn)
  return pick(desk, lang)
}

export const notifBlockedSteps = ({ browser }: Dev, lang: Lang) => pick(browser === 'brave' ? [S.brave1, S.brave2] : [S.blockedOther], lang)
export const notifUnsupportedSteps = ({ browser }: Dev, lang: Lang) => pick([browser === 'inapp' ? S.inapp : S.unsupported], lang)

export function micSteps({ os, browser }: Dev, problem: 'denied' | 'busy' | 'none' | 'silent', lang: Lang) {
  if (problem !== 'denied') return pick([S[problem]], lang)
  if (browser === 'inapp') return pick([S.inapp], lang)
  if (os === 'ios') return pick([browser === 'safari' ? S.iosMic : S.iosMicOther, S.reopen], lang)
  if (os === 'android') return pick([S.siteIconAndroid, S.allowMic, S.androidMic], lang)
  if (browser === 'safari') return pick([S.macSafariMic, S.macMic], lang)
  return pick([S.siteIcon, S.allowMic, ...(os === 'mac' ? [S.macMic] : os === 'windows' ? [S.winMic] : [])], lang)
}
