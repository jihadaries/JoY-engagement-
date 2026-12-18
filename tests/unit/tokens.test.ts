import { describe, expect, it } from "vitest";
import { decryptToken, encryptToken, generateToken, hashToken, isWellFormedToken, newLinkToken } from "../../src/server/tokens";

// TOKEN_KEY is 32 random bytes, base64. These are test-only values.
const KEY = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));
const OTHER = btoa(String.fromCharCode(...new Uint8Array(32).fill(9)));

describe("tokens", () => {
  it("generates 128-bit url-safe tokens that are unique", () => {
    const a = generateToken();
    expect(isWellFormedToken(a)).toBe(true);
    expect(a).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(new Set(Array.from({ length: 200 }, generateToken)).size).toBe(200);
  });
  it("rejects malformed tokens", () => {
    for (const t of ["", "short", "x".repeat(23), "a".repeat(21) + "/", 42, null]) expect(isWellFormedToken(t)).toBe(false);
  });
  it("hashes deterministically", async () => {
    expect(await hashToken("demoNourArabic00000001")).toBe(await hashToken("demoNourArabic00000001"));
    expect(await hashToken("demoNourArabic00000001")).not.toBe(await hashToken("demoNourArabic00000002"));
  });
  it("encrypts with a fresh IV and decrypts back; a wrong key fails", async () => {
    const t = generateToken();
    const e1 = await encryptToken(t, KEY);
    const e2 = await encryptToken(t, KEY);
    expect(e1).not.toBe(e2);
    expect(await decryptToken(e1, KEY)).toBe(t);
    await expect(decryptToken(e1, OTHER)).rejects.toThrow();
  });
  it("refuses a key that is not 32 bytes", async () => {
    await expect(encryptToken("x", btoa("short"))).rejects.toThrow(/32 bytes/);
  });
  it("newLinkToken returns matching token, hash and ciphertext", async () => {
    const { token, hash, encrypted } = await newLinkToken(KEY);
    expect(hash).toBe(await hashToken(token));
    expect(await decryptToken(encrypted, KEY)).toBe(token);
  });
});
