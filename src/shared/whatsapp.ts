import type { Lang } from "./types";

// WhatsApp message wording, from the couple on 31 Dec 2026 (sent from 7 Jan, so it opens with New Year wishes).
export function whatsappMessage(guest: { displayName: string; language: Lang; link: string }): string {
  const byLang: Record<Lang, string[]> = {
    ar: [
      `السلام عليكم يا ${guest.displayName} 🌿`,
      "كل سنة وأنتم بخير، يا رب السنة الجديدة تكون بداية لكل حاجة حلوة، وربنا يرزقكم فيها الخير والرضا والسكينة.",
      "لكل حكاية لحظات حلوة، ولكل فرحة ناس بيخلّوها أحلى.",
      "ولأن ليكم في حكايتنا مكان، حبّينا نشارككم فرحة خطوبتنا.",
      "لنا حكاية نفسنا نشاركها معاكم:",
      guest.link,
      "بكل الحب،",
      "جهاد وياسر",
    ],
    en: [
      `Dear ${guest.displayName} 🌿`,
      "Happy New Year! May Allah make this year the beginning of beautiful things and bless you with goodness, contentment and peace.",
      "Every story has its beautiful moments, and every celebration has people who make it even more special.",
      "Because you have a place in our story, we'd love to share our engagement celebration with you.",
      "We have a story we'd love to share with you:",
      guest.link,
      "With love,",
      "Jihad & Yasser",
    ],
  };
  return byLang[guest.language].join("\n");
}

/** A wa.me link that opens WhatsApp with the message ready; with no phone, WhatsApp asks whom to send it to. */
export function whatsappUrl(guest: { displayName: string; language: Lang; link: string; phone: string | null }): string {
  const text = encodeURIComponent(whatsappMessage(guest));
  return guest.phone ? `https://wa.me/${guest.phone}?text=${text}` : `https://wa.me/?text=${text}`;
}
