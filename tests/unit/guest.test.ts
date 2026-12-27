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
    expect(ar).toBe("السلام عليكم نور 🌿\nيسعدنا أن ندعوك لمشاركتنا فرحة خطوبتنا.\nهذه دعوتك الخاصة:\nhttps://x.test/#abc\n\nجهاد وياسر");
    const url = whatsappUrl({ displayName: "Alex", language: "en", link: "https://x.test/#abc", phone: "447700900123" });
    expect(url.startsWith("https://wa.me/447700900123?text=Dear%20Alex")).toBe(true);
    expect(decodeURIComponent(url)).toContain("https://x.test/#abc");
    expect(whatsappUrl({ displayName: "A", language: "en", link: "l", phone: null }).startsWith("https://wa.me/?text=")).toBe(true);
  });
});
