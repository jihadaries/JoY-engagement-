import type { Lang, PublicEventConfig } from "../shared/types";

// Copy from the developer brief (prototype baseline), plus strings added during the build that
// the couple approved on 18 Dec 2026. Any new string added later needs their review before launch.
export const copy = {
  ar: {
    pageTitle: "حين التقى الجهادُ باليُسر | J & Y",
    switchLang: "EN",
    switchLangLabel: "Switch to English",
    invitation: "دعوة خاصة إلى",
    coverSub: "لنا حكاية نودّ أن نشارككم إياها",
    open: "افتح الدعوة",
    bismillah: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
    title: "حين التقى الجهادُ باليُسر",
    intro: "لعلّ في أسمائنا شيئًا من حكاياتنا التي لم تُروَ بعد...",
    jihad: "جهاد",
    jihadStory: "كانت جهاد تمضي في طريقها، تستعين بالله في كل خطوة، وترجو رفيقًا يهون معه المسير، وسكنًا.",
    yasser: "ياسر",
    yasserStory: "وكان ياسر يمضي في طريقه، يستعين بالله في كل خطوة، ويرجو قلبًا يأنس به، وروحًا يجد في قربها سكنًا.",
    crossing: "حتى التقى الطريقان...",
    meeting: "فوجدت جهاد في ياسر يُسرًا، ووجد ياسر في جهاد سَكَنًا.",
    today: "واليوم، نحتفل بخطوةٍ جديدةٍ في حكايتنا، بقلوبٍ ممتنّة وآمالٍ جميلة، سائلين الله أن يبارك لنا فيما هو آتٍ.",
    celebration: "فرحة خطوبتنا",
    invite: "وبكل الحب، يسعدنا أن تشاركونا فرحتنا.",
    friday: "الجمعة",
    month: "يناير ٢٠٢٧",
    provisional: "(موعد مبدئي)",
    venueTbc: "المكان سيُعلن لاحقًا",
    map: "عرض الموقع على الخريطة",
    replyBy: "نرجو التأكيد قبل {date}",
    rsvpCta: "أخبرونا إن كنتم ستشاركوننا",
    rsvpLabel: "ننتظركم",
    rsvpTitle: "هل ستشاركوننا فرحتنا؟",
    attendanceLegend: "الحضور",
    yes: "يسعدنا الحضور",
    no: "لن نتمكن من الحضور",
    // The surprise word: the couple's wording of 27 December 2026.
    surprise: "حرفين، وحكاية واحدة",
    surpriseQuestion: "اختار كلمة واحدة تبدأ بحرف «ج» أو «ي»... وسيب الباقي علينا!",
    surpriseNote: "إجابتك ليها دور في مفاجأة مستنياك يوم خطوبتنا!",
    add: "إضافة شخص آخر",
    householdTitle: "من أهل بيتكم، اختاروا من سيحضر معكم:",
    memberReplied: "تم الرد",
    memberWith: "مع {name}",
    includedNote: "اسمكم ضمن ردّ {name} 🌿 يمكنكم الرد بأنفسكم، وسيُعتمد ردّكم.",
    submit: "تأكيد الرد",
    submitting: "جارٍ الإرسال…",
    submittingSlow: "لحظات، نحفظ ردّكم…",
    submitSlowHint: "قد يستغرق الحفظ بضع ثوانٍ، أبقوا الصفحة مفتوحة من فضلكم.",
    thankYou: "شكرًا من قلوبنا!",
    edit: "تعديل الرد",
    names: "جهاد وياسر",
    person: "بياناتك",
    guest: "شخص آخر",
    guestName: "الاسم",
    wordLabel: "كلمة تبدأ بحرف «ج» أو «ي»",
    wordPlaceholder: "مثلاً: جزيرة، ياسمين، جرس، يمامة",
    wordOk: "كلمة جميلة! مستنيين نشوفها يوم الحفلة.",
    errWordLetter: "الكلمة لازم تبدأ بحرف «ج» أو «ي».",
    errWordMultiple: "اختار كلمة واحدة بس.",
    errWordChars: "اكتب الكلمة بالعربي من فضلك.",
    namePlaceholder: "الاسم",
    remove: "إزالة",
    confirmedYes: "متحمّسين نشوفكم ونشارككم فرحتنا!",
    confirmedNo: "هنفتقد وجودكم، وشكرًا لمشاركتنا الفرحة من بعيد.",
    count: "عدد المشاركين: {n}",
    selfAttending: "سأحضر بنفسي",
    selfNotAttending: "لن نحسبك ضمن الحضور. أضف من سيحضر.",
    errName: "من فضلك اكتب الاسم.",
    errLong: "النص أطول من المسموح.",
    errChoose: "من فضلك اختر إن كنت ستحضر.",
    errNobody: "أضف شخصًا واحدًا على الأقل سيحضر، أو اختر «لن نتمكن من الحضور».",
    errNetwork: "تعذّر إرسال الرد. تأكد من الاتصال وحاول مرة أخرى؛ لم يضِع شيء مما كتبته.",
    errConflict: "تم تحديث ردك من جهاز آخر. عرضنا لك أحدث نسخة؛ راجعها ثم أكّد الرد.",
    errBusy: "محاولات كثيرة في وقت قصير. انتظر دقيقة ثم حاول مرة أخرى.",
    invalidTitle: "عذرًا، هذا الرابط غير صالح",
    invalidBody: "تأكد من فتح الرابط كاملًا كما وصلك. وإذا استمرت المشكلة، تواصل مع من أرسل إليك الدعوة.",
    loadError: "تعذّر تحميل الدعوة. تأكد من الاتصال ثم أعد تحميل الصفحة.",
    retry: "إعادة المحاولة",
    coverDate: "الجمعة ٢٢ يناير ٢٠٢٧",
    skipToDetails: "الانتقال إلى التفاصيل والتأكيد",
    scrollHint: "مرّر لتكمل الحكاية",
    addToCalendar: "أضِف إلى التقويم",
    calendarTitle: "خطوبة جهاد وياسر",
    calendarProvisional: "الموعد مبدئي وقد يتغيّر.",
    calendarInvite: "دعوتك: {url}",
    joining: "الحضور: {names}",
  },
  en: {
    pageTitle: "When Struggle Met Ease | J & Y",
    switchLang: "عربي",
    switchLangLabel: "التبديل إلى العربية",
    invitation: "A personal invitation for",
    coverSub: "We have a story we would love to share with you",
    open: "Open your invitation",
    bismillah: "In the name of Allah, the Most Gracious, the Most Merciful.",
    title: "When Struggle Met Ease",
    intro: "Perhaps the names we carry hold a little of the traits of the stories we are yet to live...",
    jihad: "Jihad",
    jihadStory: "Jihad was walking her own path, trusting Allah with every step, hoping for a companion with whom the journey would feel lighter and more tranquil.",
    yasser: "Yasser",
    yasserStory: "Yasser was walking his own path, trusting Allah with every step, hoping to find a kindred heart and a soul whose presence would bring him serenity.",
    crossing: "Until their paths crossed...",
    meeting: "In Yasser, Jihad found serenity. In Jihad, Yasser found sanctuary.",
    today: "Today, we celebrate a new step in our story, with grateful hearts and beautiful hopes, praying that Allah blesses what lies ahead.",
    celebration: "Our engagement",
    invite: "With love and joy, we invite you to share in the celebration of our bliss.",
    friday: "Friday",
    month: "January 2027",
    provisional: "(provisional)",
    venueTbc: "Venue to be confirmed",
    map: "Open in Maps",
    replyBy: "Kindly confirm by {date}",
    rsvpCta: "Let us know if you can be there",
    rsvpLabel: "We look forward to seeing you",
    rsvpTitle: "Will you celebrate with us?",
    attendanceLegend: "Attendance",
    yes: "Joyfully attending",
    no: "Unable to attend",
    // Approved by the couple on 30 December 2026: English guests choose a word starting with J or Y.
    surprise: "Two letters, one story",
    surpriseQuestion: "Choose one word that starts with J or Y… and leave the rest to us!",
    surpriseNote: "Your answer plays a part in a surprise waiting for you on our engagement day!",
    add: "Add another person",
    householdTitle: "From your household, choose who is coming with you:",
    memberReplied: "Already replied",
    memberWith: "With {name}",
    includedNote: "{name} has already included you in their reply 🌿 You can reply yourself, and your own answer will count.",
    submit: "Confirm response",
    submitting: "Sending…",
    submittingSlow: "Almost there, saving your reply…",
    submitSlowHint: "Saving can take a few seconds. Please keep this page open.",
    thankYou: "Thank you from our hearts!",
    edit: "Edit response",
    names: "Jihad & Yasser",
    person: "Your details",
    guest: "Additional person",
    guestName: "Name",
    wordLabel: "A word starting with J or Y",
    wordPlaceholder: "e.g. Journey, Jasmine, Yellow, Yacht",
    wordOk: "Lovely word! We can't wait to see it at the celebration.",
    errWordLetter: "The word must start with J or Y.",
    errWordMultiple: "Please choose just one word.",
    errWordChars: "Please use letters only.",
    namePlaceholder: "Name",
    remove: "Remove",
    confirmedYes: "We can't wait to see you and celebrate together!",
    confirmedNo: "We'll miss your presence, and thank you for sharing our joy from afar.",
    count: "People joining: {n}",
    selfAttending: "I'll be attending",
    selfNotAttending: "You won't be counted. Add the people who will attend.",
    errName: "Please enter a name.",
    errLong: "This is longer than allowed.",
    errChoose: "Please choose whether you can attend.",
    errNobody: "Add at least one person who will attend, or choose “Unable to attend”.",
    errNetwork: "We couldn't send your response. Please check your connection and try again; nothing you entered was lost.",
    errConflict: "Your response was updated on another device. We've loaded the latest version; please review it and confirm again.",
    errBusy: "Too many attempts in a short time. Please wait a minute and try again.",
    invalidTitle: "Sorry, this invitation link isn't valid",
    invalidBody: "Please make sure you opened the full link as you received it. If the problem continues, contact the person who sent you the invitation.",
    loadError: "We couldn't load the invitation. Please check your connection and reload the page.",
    retry: "Try again",
    coverDate: "Friday, 22 January 2027",
    skipToDetails: "Skip to details and confirm",
    scrollHint: "Scroll to continue the story",
    addToCalendar: "Add to calendar",
    calendarTitle: "Jihad & Yasser's engagement",
    calendarProvisional: "The time is provisional and may change.",
    calendarInvite: "Your invitation: {url}",
    joining: "Joining: {names}",
  },
} satisfies Record<Lang, Record<string, string>>;

export type CopyKey = keyof (typeof copy)["ar"];

/**
 * The tagline, in two lines. The middle part of each line is the word that echoes a name
 * (Jihad, Yusr/Yasser): it is shown in that person's vine colour.
 */
export const tagline: Record<Lang, [string, string, string][]> = {
  ar: [
    ["معه يهونُ ", "الجهاد", "،"],
    ["ومعها يكتملُ ", "اليُسر", "."],
  ],
  en: [
    ["With him, the ", "struggle", " softens."],
    ["With her, ", "tranquility", " becomes full."],
  ],
};

export function t(lang: Lang, key: CopyKey, vars: Record<string, string | number> = {}): string {
  return copy[lang][key].replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
}

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
export function digits(lang: Lang, value: string | number): string {
  const s = String(value);
  return lang === "ar" ? s.replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)]) : s;
}

/** "نور، ليلى" / "Nour, Layla" */
export function listNames(lang: Lang, names: string[]): string {
  return names.join(lang === "ar" ? "، " : ", ");
}

export function formatTime(lang: Lang, hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const mm = String(m).padStart(2, "0");
  if (lang === "ar") return `${digits("ar", h12)}:${digits("ar", mm)} ${h >= 12 ? "مساءً" : "صباحًا"}`;
  return `${h12}:${mm} ${h >= 12 ? "PM" : "AM"}`;
}

const MONTHS = {
  ar: ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};
export function formatDate(lang: Lang, ymd: string): string {
  const [, m, d] = ymd.split("-").map(Number);
  return `${digits(lang, d)} ${MONTHS[lang][m - 1]}`;
}


export function venueLine(lang: Lang, c: PublicEventConfig): string {
  const venue = lang === "ar" ? c.venueAr ?? c.venueEn : c.venueEn ?? c.venueAr;
  return c.venueIsFinal && venue ? venue : t(lang, "venueTbc");
}
