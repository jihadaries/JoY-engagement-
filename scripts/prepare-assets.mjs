// Generates web-optimized assets from the approved developer handoff.
// Run with `npm run assets`. Outputs are committed so normal builds don't need sharp.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = (...p) => path.join(root, "developer-assets", ...p);
const gen = path.join(root, "src", "assets", "gen");
const pub = path.join(root, "public");
// A new name when the picture changes, so WhatsApp fetches it afresh. Also in invite.html (og:image).
const OG_IMAGE = "og-card.jpg";
await mkdir(gen, { recursive: true });
await mkdir(pub, { recursive: true });

const IVORY = { r: 0xf2, g: 0xeb, b: 0xdd, alpha: 1 };

// Landscape background: two widths, WebP (universally supported on current iOS/Android).
for (const width of [800, 1536]) {
  await sharp(src("botanicals", "mediterranean-landscape-original.png"))
    .resize({ width })
    .webp({ quality: width > 1000 ? 74 : 70, effort: 6 })
    .toFile(path.join(gen, `landscape-${width}.webp`));
}

// Leaf sprites and branch accents keep their alpha channel.
for (const name of ["sage-leaf-1", "sage-leaf-2", "olive-leaf-1", "olive-leaf-2"]) {
  await sharp(src("botanicals", `${name}.png`)).webp({ quality: 88, alphaQuality: 95, effort: 6 }).toFile(path.join(gen, `${name}.webp`));
}
for (const name of ["A5-sage-branch", "A5-olive-branch", "B2-sage-branch", "B2-olive-branch"]) {
  await sharp(src("botanicals", `${name}.png`)).webp({ quality: 86, alphaQuality: 92, effort: 6 }).toFile(path.join(gen, `${name.toLowerCase()}.webp`));
}

// Finished compositions: keep the approved layout exactly, but swap the embedded
// base64 PNGs for placeholders that the app replaces with optimized WebP URLs.
async function composition(file, out) {
  let svg = await readFile(src("svg", file), "utf8");
  svg = svg
    .replace(/(<image id="sage-branch"[^>]*?)xlink:href="data:[^"]+"/, '$1href="%SAGE%"')
    .replace(/(<image id="olive-branch"[^>]*?)xlink:href="data:[^"]+"/, '$1href="%OLIVE%"')
    .replace(/<title[^>]*>.*?<\/title>\s*/s, "")
    .replace(/<desc[^>]*>.*?<\/desc>\s*/s, "")
    .replace(/ role="img" aria-labelledby="title description"/, "")
    .replace(/ id="(sage-branch|olive-branch|a5-lettering|b2-lettering)"/g, ' class="$1"')
    .replace(/ id="[^"]+"/g, ""); // inline copies must not collide with page IDs
  if (svg.includes("base64")) throw new Error(`${file}: embedded image not replaced`);
  await writeFile(path.join(gen, out), svg);
}
await composition("A5-botanical-watercolor.svg", "a5-watercolor.svg");
await composition("B2-botanical-watercolor.svg", "b2-watercolor.svg");

// Plain two-tone mark for the top bar, seal and letter (no IDs, no title).
const plain = (await readFile(src("svg", "A5-monogram-two-tone.svg"), "utf8"))
  .replace(/<title[^>]*>.*?<\/title>\s*/s, "")
  .replace(/<desc[^>]*>.*?<\/desc>\s*/s, "")
  .replace(/ role="img" aria-labelledby="title description"/, "")
  .replace(/ id="[^"]+"/g, "");
await writeFile(path.join(gen, "a5-two-tone.svg"), plain);
await writeFile(path.join(pub, "favicon.svg"), plain);

// Social preview (the card WhatsApp shows under each link): generic, never personalised.
// 1200x630, from the couple's invitation card: its paper, its lettering (headline to date) and,
// along the bottom, the Mediterranean landscape the card ends with, fading up into the paper.
const CARD = src("whatsapp", "whatsapp-invitation-card.png");
const PAINTING = src("botanicals", "mediterranean-landscape-original.png");
const OG = { width: 1200, height: 630 };
const { width: cardW } = await sharp(CARD).metadata();
const PAPER = "#f8e9d8";
// Paper: the card's outer margin (only paper), repeated and mirrored so the seams don't show.
const STRIP = 140;
const strip = (flop) => sharp(CARD).extract({ left: 0, top: 8, width: STRIP, height: OG.height }).flop(flop).toBuffer();
const paperTiles = [];
for (let x = 0, i = 0; x < OG.width; x += STRIP, i++) paperTiles.push({ input: await strip(i % 2 === 0), left: x, top: 0 });
// Landscape: the painting's sea, village and olive terraces, as wide as the preview.
const scene = await sharp(PAINTING).extract({ left: 0, top: 440, width: 1536, height: 460 }).resize({ width: OG.width }).toBuffer();
const sceneH = (await sharp(scene).metadata()).height;
const FADE = 120;
const fade = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${OG.width}" height="${sceneH}"><defs><linearGradient id="f" x1="0" y1="0" x2="0" y2="1">` +
    `<stop offset="0" stop-opacity="0"/><stop offset="${(FADE / sceneH) * 0.5}" stop-opacity="0.25"/><stop offset="${FADE / sceneH}" stop-opacity="1"/></linearGradient></defs>` +
    `<rect width="100%" height="100%" fill="url(#f)"/></svg>`,
);
const fadedScene = await sharp(scene).ensureAlpha().composite([{ input: fade, blend: "dest-in" }]).png().toBuffer();
// Lettering: the card's centre, with its paper taken out so only the ink and leaves remain.
const SCALE = 0.52;
const letters = await sharp(CARD).extract({ left: 150, top: 8, width: cardW - 300, height: 924 }).resize({ width: Math.round((cardW - 300) * SCALE) }).toBuffer();
const lettersMeta = await sharp(letters).metadata();
const ink = await sharp(letters).greyscale().linear(-4, 236 * 4).blur(0.6).toColourspace("b-w").raw().toBuffer();
const lettering = await sharp(letters).joinChannel(ink, { raw: { width: lettersMeta.width, height: lettersMeta.height, channels: 1 } }).png().toBuffer();
const TOP = 6;
// A soft glow of paper behind the lower lines, so they read over the sea.
const cw = lettersMeta.width * 1.15;
const glow = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${OG.width}" height="${OG.height}"><filter id="b"><feGaussianBlur stdDeviation="40"/></filter>` +
    `<ellipse cx="${OG.width / 2}" cy="${TOP + lettersMeta.height * 0.835}" rx="${cw / 2}" ry="${lettersMeta.height * 0.285}" fill="${PAPER}" fill-opacity="0.82" filter="url(#b)"/></svg>`,
);
await sharp({ create: { ...OG, channels: 3, background: PAPER } })
  .composite([
    ...paperTiles,
    { input: fadedScene, left: 0, top: OG.height - sceneH },
    { input: glow, left: 0, top: 0 },
    { input: lettering, left: Math.round((OG.width - lettersMeta.width) / 2), top: TOP },
  ])
  .jpeg({ quality: 86, progressive: true, mozjpeg: true })
  .toFile(path.join(pub, OG_IMAGE));
const touchMark = await sharp(src("previews", "A5-monogram-two-tone.png")).resize({ width: 150, height: 150, fit: "inside" }).toBuffer();
await sharp({ create: { width: 180, height: 180, channels: 4, background: IVORY } })
  .composite([{ input: touchMark, gravity: "center" }])
  .png()
  .toFile(path.join(pub, "apple-touch-icon.png"));

console.log("Assets written to src/assets/gen and public/");
