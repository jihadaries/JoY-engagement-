import { describe, expect, it } from "vitest";
import { normalizePhone, parseLanguage, parseSide } from "../../src/shared/guest";
import { whatsappMessage, whatsappUrl } from "../../src/shared/whatsapp";

describe("normalizePhone", () => {
  it("adds Egypt's code to local mobiles and strips formatting", () => {
    expect(normalizePhone("010 1234 5678")).toBe("201012345678");
    expect(normalizePhone("+20 101 234 5678")).toBe("201012345678");
    expect(normalizePhone("0044 7700 900123")).toBe("447700900123");
    expect(normalizePhone("--")).toBeNull();
    expect(normalizePhone("")).toBeNull();
  });
  it("puts back the 0 a spreadsheet drops from a number", () => {
    expect(normalizePhone(1012345678)).toBe("201012345678");
    expect(normalizePhone("1512345678")).toBe("201512345678");
  });
});

describe("language and side", () => {
  it("accept Arabic and English words and default sensibly", () => {
    expect(["عربي", "Arabic", "", null, "fr"].map(parseLanguage)).toEqual(["ar", "ar", "ar", "ar", "ar"]);
    expect(["English", "en", "إنجليزي"].map(parseLanguage)).toEqual(["en", "en", "en"]);
    expect(["جهاد", "Bride", "ياسر", "groom", "", "Both"].map(parseSide)).toEqual(["jihad", "jihad", "yasser", "yasser", "both", "both"]);
  });
});

describe("WhatsApp", () => {
  it("uses the approved wording with the guest's own link", () => {
    const ar = whatsappMessage({ displayName: "نور", language: "ar", link: "https://x.test/#abc" });
    expect(ar).toBe(
      "السلام عليكم يا نور 🌿\n\n" +
        "كل سنة وأنتم بخير، يا رب السنة الجديدة تكون بداية لكل حاجة حلوة، وربنا يرزقكم فيها الخير والرضا والسكينة.\n\n" +
        "لكل حكاية لحظات حلوة، ولكل فرحة ناس بيخلّوها أحلى.\n\n" +
        "ولأن ليكم في حكايتنا مكان، حبّينا نشارككم فرحة خطوبتنا.\n\n" +
        "التفاصيل في رابط الدعوة:\n" +
        "https://x.test/#abc\n\n" +
        "بكل الحب،\n" +
        "جهاد وياسر",
    );
    const en = whatsappMessage({ displayName: "Alex", language: "en", link: "https://x.test/#abc" });
    expect(en).toBe(
      "Dear Alex 🌿\n\n" +
        "Happy New Year! May Allah make this year the beginning of beautiful things and bless you with goodness, contentment and peace.\n\n" +
        "Every story has its beautiful moments, and every celebration has people who make it even more special.\n\n" +
        "Because you have a place in our story, we'd love to share our engagement celebration with you.\n\n" +
        "Details in your invitation link:\n" +
        "https://x.test/#abc\n\n" +
        "With love,\n" +
        "Jihad & Yasser",
    );
    const url = whatsappUrl({ displayName: "Alex", language: "en", link: "https://x.test/#abc", phone: "447700900123" });
    expect(url.startsWith("https://wa.me/447700900123?text=Dear%20Alex")).toBe(true);
    expect(decodeURIComponent(url)).toContain("https://x.test/#abc");
    expect(whatsappUrl({ displayName: "A", language: "en", link: "l", phone: null }).startsWith("https://wa.me/?text=")).toBe(true);
  });
});
