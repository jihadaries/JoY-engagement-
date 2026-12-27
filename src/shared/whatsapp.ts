import type { Lang } from "./types";

// WhatsApp message wording, approved by the couple on 18 Dec 2026.
export function whatsappMessage(guest: { displayName: string; language: Lang; link: string }): string {
  const byLang: Record<Lang, string> = {
    ar: `السلام عليكم ${guest.displayName} 🌿\nيسعدنا أن ندعوك لمشاركتنا فرحة خطوبتنا.\nهذه دعوتك الخاصة:\n${guest.link}\n\nجهاد وياسر`,
    en: `Dear ${guest.displayName} 🌿\nWe would love for you to join us in celebrating our engagement.\nHere is your personal invitation:\n${guest.link}\n\nJihad & Yasser`,
  };
  return byLang[guest.language];
}

/** A wa.me link that opens WhatsApp with the message ready; with no phone, WhatsApp asks whom to send it to. */
export function whatsappUrl(guest: { displayName: string; language: Lang; link: string; phone: string | null }): string {
  const text = encodeURIComponent(whatsappMessage(guest));
  return guest.phone ? `https://wa.me/${guest.phone}?text=${text}` : `https://wa.me/?text=${text}`;
}
