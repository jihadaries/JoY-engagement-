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

// Social preview: generic, never personalised. 1200x630 ivory card with the A5 composition.
const mark = await sharp(src("previews", "A5-botanical-watercolor.png")).resize({ height: 500, fit: "inside" }).toBuffer();
await sharp({ create: { width: 1200, height: 630, channels: 4, background: IVORY } })
  .composite([{ input: mark, gravity: "center" }])
  .jpeg({ quality: 84 })
  .toFile(path.join(pub, "og.jpg"));
const touchMark = await sharp(src("previews", "A5-monogram-two-tone.png")).resize({ width: 150, height: 150, fit: "inside" }).toBuffer();
await sharp({ create: { width: 180, height: 180, channels: 4, background: IVORY } })
  .composite([{ input: touchMark, gravity: "center" }])
  .png()
  .toFile(path.join(pub, "apple-touch-icon.png"));

console.log("Assets written to src/assets/gen and public/");
