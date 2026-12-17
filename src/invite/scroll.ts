// Scroll-driven botanical story.
//
// One SVG spans the whole story in CSS pixels (viewBox = story width x height), so the vines,
// letters and the chapter text share one coordinate system. Geometry is measured from the real
// chapter boxes and recomputed on resize, font load, orientation and language changes. Each frame
// only writes attributes/transforms; nothing during scroll reads layout except the story's rect.
//
// Ported from the approved prototype (J-and-Y-private-invitation-prototype.html v4), with the
// raster letters replaced by the approved vector A5 master.
import { a5Branches, leafSprites, letterParts } from "./art";

const svgNS = "http://www.w3.org/2000/svg";
const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, n));
const smooth = (x: number) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const phase = (p: number, a: number, b: number) => smooth((p - a) / (b - a));

// Stroke paths that morph from a growing twig into each letter's pen route (prototype values).
const J_START = [174, 49, 160, 65, 151, 85, 167, 113, 182, 139, 200, 154, 188, 179, 175, 205, 156, 209, 165, 232, 169, 244, 188, 258, 196, 270, 202, 279, 202, 286, 203, 291];
const J_END = [155, 169, 166, 143, 187, 147, 203, 152, 217, 155, 224, 151, 228, 145, 216, 161, 180, 164, 163, 186, 143, 215, 168, 239, 197, 226, 212, 219, 221, 210, 226, 198];
const Y_START = [181, 28, 196, 54, 211, 65, 214, 93, 215, 119, 194, 138, 190, 166, 185, 196, 204, 213, 216, 229, 224, 241, 215, 259, 195, 273, 181, 281, 178, 285, 179, 291];
const Y_END = [191, 44, 183, 76, 212, 108, 241, 145, 264, 176, 267, 210, 241, 234, 218, 257, 180, 258, 155, 248, 128, 239, 114, 220, 118, 197, 121, 162, 172, 115, 180, 87];

function makePath(arr: number[]): string {
  let d = "M " + arr.slice(0, 2).join(" ");
  for (let i = 2; i < arr.length; i += 6) d += " C " + arr.slice(i, i + 6).join(" ");
  return d;
}
/**
 * Arc-length sampler for the "M x y C ..." paths built here. Measuring in script (rather than
 * SVGPathElement.getPointAtLength) avoids forced style/layout work per frame and never reads a
 * stale path in browsers that defer geometry updates.
 */
class PathSampler {
  private segs: number[][] = [];
  private cum: number[] = [0];
  private pts: { x: number; y: number }[] = [];
  readonly length: number;
  constructor(d: string, steps = 24) {
    const n = (d.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) ?? []).map(Number);
    let x = n[0] ?? 0;
    let y = n[1] ?? 0;
    this.pts.push({ x, y });
    for (let i = 2; i + 5 < n.length; i += 6) {
      const seg = [x, y, n[i], n[i + 1], n[i + 2], n[i + 3], n[i + 4], n[i + 5]];
      this.segs.push(seg);
      for (let k = 1; k <= steps; k++) {
        const t = k / steps;
        const u = 1 - t;
        const px = u * u * u * seg[0] + 3 * u * u * t * seg[2] + 3 * u * t * t * seg[4] + t * t * t * seg[6];
        const py = u * u * u * seg[1] + 3 * u * u * t * seg[3] + 3 * u * t * t * seg[5] + t * t * t * seg[7];
        const prev = this.pts[this.pts.length - 1];
        this.cum.push(this.cum[this.cum.length - 1] + Math.hypot(px - prev.x, py - prev.y));
        this.pts.push({ x: px, y: py });
      }
      x = n[i + 4];
      y = n[i + 5];
    }
    this.length = this.cum[this.cum.length - 1];
  }
  pointAt(L: number): { x: number; y: number } {
    const target = clamp(L, 0, this.length);
    let lo = 0;
    let hi = this.cum.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (this.cum[mid] < target) lo = mid;
      else hi = mid;
    }
    const span = this.cum[hi] - this.cum[lo] || 1;
    const f = (target - this.cum[lo]) / span;
    const a = this.pts[lo];
    const b = this.pts[hi];
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
  }
}

function svgNode<K extends keyof SVGElementTagNameMap>(tag: K, attr: Record<string, string | number> = {}): SVGElementTagNameMap[K] {
  const n = document.createElementNS(svgNS, tag);
  for (const [k, v] of Object.entries(attr)) n.setAttribute(k, String(v));
  return n;
}
const setOpacity = (el: Element, v: number) => el.setAttribute("opacity", String(clamp(v)));
function transformAround(el: Element, dx: number, dy: number, scale: number, cx: number, cy: number) {
  el.setAttribute("transform", `translate(${dx} ${dy}) translate(${cx} ${cy}) scale(${scale}) translate(${-cx} ${-cy})`);
}
const posGroup = (el: Element, cx: number, cy: number, scale: number, lx: number, ly: number) =>
  el.setAttribute("transform", `translate(${cx - lx * scale} ${cy - ly * scale}) scale(${scale})`);

type Species = "sage" | "olive";
interface Anchor {
  el: SVGGElement;
  x: number;
  y: number;
  t: number;
  rotation: number;
  size: number;
}
interface Stem {
  g: SVGGElement;
  path: SVGPathElement;
  leaves: SVGGElement[];
  anchors: Anchor[];
  sampler?: PathSampler;
  revealT?: number;
}
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
}

export interface StoryEngine {
  remeasure(): void;
  destroy(): void;
}

export function createStory(root: HTMLElement): StoryEngine {
  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;
  const svg = $<SVGSVGElement>("#journey");
  const defs = $<SVGDefsElement>("#journeyDefs");
  const rails = $<SVGGElement>("#fullVineStems");
  const weave = $<SVGGElement>("#wovenMeeting");
  const branches = $<SVGGElement>("#botanicalBranches");
  const pJ = $<SVGPathElement>("#pathJ");
  const pY = $<SVGPathElement>("#pathY");
  const J = $<SVGGElement>("#jeemGroup");
  const Y = $<SVGGElement>("#yaaGroup");
  const jTrace = $<SVGPathElement>("#jInkTrace");
  const yTrace = $<SVGPathElement>("#yInkTrace");
  const jInk = $<SVGGElement>("#jInk");
  const yInk = $<SVGGElement>("#yInk");
  const jFull = $<SVGRectElement>("#jFullInk");
  const yFull = $<SVGRectElement>("#yFullInk");
  const jDot = $<SVGGElement>("#jDot");
  const yDot1 = $<SVGGElement>("#yDot1");
  const yDot2 = $<SVGGElement>("#yDot2");
  const landscape = $<HTMLElement>(".scene-landscape");
  const focus = $<HTMLElement>(".scene-focus");
  const crossInner = $<HTMLElement>(".crossing .chapter-inner");
  const chapters = [...root.querySelectorAll<HTMLElement>(".chapter")];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  // Leaf sprites (two per species) and the vector letters.
  for (const species of ["sage", "olive"] as Species[]) {
    leafSprites[species].forEach((href, i) => {
      defs.append(svgNode("image", { id: `${species}Sprite${i + 1}`, href, x: -10, y: -27, width: 20, height: 28 }));
    });
  }
  const parts = letterParts();
  yInk.append(parts.yaa);
  jInk.append(parts.jeem);
  jDot.append(parts.jeemDot);
  yDot1.append(parts.yaaDotLeft);
  yDot2.append(parts.yaaDotRight);
  branches.append(
    svgNode("image", { x: 0, y: 0, width: 344, height: 303, href: a5Branches.olive }),
    svgNode("image", { x: 0, y: 0, width: 344, height: 303, href: a5Branches.sage }),
  );

  function leaf(type: Species, i: number): SVGGElement {
    const g = svgNode("g", { opacity: 0 });
    // Only every other leaf sways, to keep repaint cost down on phones.
    const motion = svgNode("g", i % 2 ? {} : { class: "leaf-motion" });
    motion.style.animationDelay = `${-0.63 * i}s`;
    motion.style.animationDuration = `${4.9 + (i % 5) * 0.47}s`;
    motion.append(svgNode("use", { href: `#${type}Sprite${(i % 2) + 1}` }));
    g.append(motion);
    return g;
  }
  function stem(layer: SVGGElement, type: Species, color: string, width: number, count: number): Stem {
    const g = svgNode("g");
    const path = svgNode("path", { class: "long-stem", stroke: color, "stroke-width": width, pathLength: 1, "stroke-dasharray": "1 1", "stroke-dashoffset": 1 });
    g.append(path);
    const leaves = Array.from({ length: count }, (_, i) => {
      const el = leaf(type, i);
      g.append(el);
      return el;
    });
    layer.append(g);
    return { g, path, leaves, anchors: [] };
  }

  // Jihad = sage, physical left. Yasser = olive, physical right. Never swapped by language.
  const sageRail = stem(rails, "sage", "#78947F", 2.6, 48);
  const oliveRail = stem(rails, "olive", "#436d50", 2.5, 48);
  const twigs: { side: Species; i: number; stem: Stem }[] = [];
  for (const side of ["sage", "olive"] as Species[]) {
    for (let i = 0; i < 8; i++) {
      const color = side === "sage" ? ["#779481", "#96aa8e", "#607e67"][i % 3] : ["#496e4d", "#72865e", "#185844"][i % 3];
      twigs.push({ side, i, stem: stem(rails, side, color, 1.5, 4 + (i % 3)) });
    }
  }
  const sageEmbrace = stem(weave, "sage", "#78947F", 2.5, 20);
  const oliveEmbrace = stem(weave, "olive", "#185844", 2.4, 20);
  const jPathLeaves = Array.from({ length: 8 }, (_, i) => $("#jPathLeaves").appendChild(leaf("sage", i)));
  const yPathLeaves = Array.from({ length: 10 }, (_, i) => $("#yPathLeaves").appendChild(leaf("olive", i)));

  function cacheAnchors(s: Stem, scale = 1) {
    const sampler = s.sampler!;
    const length = sampler.length;
    s.anchors = [];
    if (!length) return;
    s.leaves.forEach((el, i) => {
      const t = (i + 1) / (s.leaves.length + 1);
      const L = t * length;
      const po = sampler.pointAt(L);
      const a = sampler.pointAt(L - 0.6);
      const b = sampler.pointAt(L + 0.6);
      const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
      const side = i % 2 ? -1 : 1;
      const rotation = angle + 90 + side * (36 + (i % 4) * 11);
      const size = scale * (0.78 + 0.37 * Math.sin((i + 1) * 1.17) ** 2);
      s.anchors.push({ el, x: po.x, y: po.y, t, rotation, size });
    });
  }
  function paintStem(s: Stem, growth: number, alpha = 1) {
    s.path.setAttribute("stroke-dashoffset", String(1 - clamp(growth)));
    setOpacity(s.g, alpha);
    for (const a of s.anchors) {
      const unfurl = phase(growth, a.t - 0.075, a.t + 0.026);
      a.el.setAttribute("transform", `translate(${a.x} ${a.y}) rotate(${a.rotation}) scale(${a.size * lerp(0.2, 1, unfurl)})`);
      setOpacity(a.el, unfurl);
    }
  }
  function makeStem(s: Stem, d: string, scale: number) {
    s.path.setAttribute("d", d);
    s.sampler = new PathSampler(d);
    cacheAnchors(s, scale);
  }
  function movingLeaves(d: string, leaves: SVGGElement[], growth: number, fade: number, scale: number) {
    const sampler = new PathSampler(d, 12);
    const length = sampler.length;
    if (!length) return;
    leaves.forEach((el, i) => {
      const frac = (i + 1) / (leaves.length + 1);
      const v = (1 - frac) * length;
      const q = sampler.pointAt(v);
      const a = sampler.pointAt(v - 0.3);
      const b = sampler.pointAt(v + 0.3);
      const rot = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI + 270 + (i % 2 ? 1 : -1) * (47 + (i % 3) * 12);
      const u = phase(growth, frac - 0.12, frac + 0.07);
      el.setAttribute("transform", `translate(${q.x} ${q.y}) rotate(${rot}) scale(${scale * lerp(0.2, 1, u)})`);
      setOpacity(el, u * fade);
    });
  }
  function strokeForm(path: SVGPathElement, start: number[], end: number[], morph: number, ink: number, inkGroup: SVGGElement, trace: SVGPathElement, full: SVGRectElement): string {
    const d = makePath(start.map((v, i) => lerp(v, end[i], morph)));
    path.setAttribute("d", d);
    path.setAttribute("stroke-width", String(lerp(2.6, 5.0, morph)));
    setOpacity(path, 1 - phase(ink, 0.12, 0.72));
    setOpacity(inkGroup, phase(ink, 0, 0.28));
    trace.setAttribute("stroke-dashoffset", String(1 - ink));
    setOpacity(full, phase(ink, 0.91, 1));
    return d;
  }
  function dot(el: SVGGElement, v: number, x: number, y: number) {
    setOpacity(el, v);
    transformAround(el, 0, lerp(5, 0, v), lerp(0.72, 1, v), x, y);
  }

  function boxLocal(el: Element, storyTop: number): Box {
    const b = el.getBoundingClientRect();
    return { x: b.left, y: b.top - storyTop, w: b.width, h: b.height, cx: b.left + b.width / 2, cy: b.top - storyTop + b.height / 2 };
  }

  interface Geometry {
    W: number;
    H: number;
    V: number;
    mobile: boolean;
    j: Box;
    y: Box;
    cross: Box;
    last: Box;
    intro: Box;
    leafScale: number;
    endL: { x: number; y: number };
    endR: { x: number; y: number };
  }
  let geom: Geometry | null = null;
  let measureKey = "";

  function measure() {
    const rect = root.getBoundingClientRect();
    const W = root.clientWidth;
    const H = root.offsetHeight;
    const V = innerHeight;
    const mobile = W <= 760;
    const [intro, j, y, cross, last] = chapters.map((c) => boxLocal(c, rect.top));
    const L = W * (mobile ? 0.105 : 0.145);
    const R = W - L;
    const leafScale = mobile ? 0.77 : 1.33;
    const endL = { x: W * 0.105, y: cross.y + V * 0.08 };
    const endR = { x: W * 0.895, y: cross.y + V * 0.06 };
    // The two long stems wander down the whole story with natural, non-mirrored bends.
    const sageD =
      `M ${L * 0.6} -35 C ${L * 0.45} ${intro.cy * 0.28} ${L + W * 0.045} ${intro.cy * 0.65} ${L + W * 0.008} ${intro.cy}` +
      ` C ${L - W * 0.03} ${intro.y + intro.h * 0.78} ${L + W * 0.065} ${j.y + j.h * 0.22} ${L + W * 0.078} ${j.cy}` +
      ` C ${L + W * 0.1} ${j.y + j.h * 0.79} ${L - W * 0.055} ${y.y + y.h * 0.21} ${L - W * 0.045} ${y.cy}` +
      ` C ${L - W * 0.028} ${y.y + y.h * 0.93} ${endL.x - W * 0.037} ${endL.y - 80} ${endL.x} ${endL.y}`;
    const oliveD =
      `M ${R + W * 0.07} -25 C ${R + W * 0.03} ${intro.cy * 0.22} ${R - W * 0.055} ${intro.cy * 0.6} ${R - W * 0.015} ${intro.cy}` +
      ` C ${R + W * 0.012} ${intro.y + intro.h * 0.92} ${R + W * 0.045} ${j.y + j.h * 0.22} ${R + W * 0.036} ${j.cy}` +
      ` C ${R + W * 0.01} ${j.y + j.h * 0.88} ${R - W * 0.095} ${y.y + y.h * 0.22} ${R - W * 0.066} ${y.cy}` +
      ` C ${R - W * 0.064} ${y.y + y.h * 0.84} ${endR.x + W * 0.035} ${endR.y - 100} ${endR.x} ${endR.y}`;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("preserveAspectRatio", "none");
    sageRail.path.setAttribute("stroke-width", String(mobile ? 1.7 : 2.65));
    oliveRail.path.setAttribute("stroke-width", String(mobile ? 1.7 : 2.45));
    makeStem(sageRail, sageD, leafScale);
    makeStem(oliveRail, oliveD, leafScale * 0.96);
    // Lateral twigs start on their parent stem and spread outward or toward the centre.
    for (const { side, i, stem: st } of twigs) {
      const rail = side === "sage" ? sageRail : oliveRail;
      const t = [0.07, 0.16, 0.29, 0.38, 0.51, 0.63, 0.75, 0.88][i];
      const pt = rail.sampler!.pointAt(t * rail.sampler!.length);
      const sign = side === "sage" ? 1 : -1;
      const outward = i % 3 === 0 ? -1 : 1;
      const span = W * (mobile ? 0.042 : 0.057) * (i % 2 ? 1.05 : 1.25);
      const stretch = (mobile ? 65 : 95) + (i % 3) * 16;
      const dx = sign * outward * span;
      const d = `M ${pt.x} ${pt.y} C ${pt.x + dx * 0.68} ${pt.y - stretch * 0.05} ${pt.x + dx * 1.23} ${pt.y - stretch * 0.52} ${pt.x + dx * 0.87} ${pt.y - stretch}`;
      st.path.setAttribute("stroke-width", String(mobile ? 1 : 1.6));
      makeStem(st, d, leafScale * (i % 2 ? 0.84 : 0.96));
      st.revealT = t;
    }
    geom = { W, H, V, mobile, j, y, cross, last, intro, leafScale, endL, endR };
  }

  let ticking = false;
  function draw() {
    ticking = false;
    const rect = root.getBoundingClientRect();
    const W = root.clientWidth;
    const H = root.offsetHeight;
    const V = innerHeight;
    const key = `${W}:${H}:${V}`;
    if (!geom || key !== measureKey) {
      measure();
      measureKey = key;
    }
    const { mobile, j, y, cross, last, leafScale, endL, endR } = geom!;
    const top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--top")) || 54;
    const viewY = top + (V - top) * 0.5 - rect.top;
    const tipY = top + (V - top) * 0.93 - rect.top;
    const still = reduced.matches;

    // Long stems grow with the visitor down the page.
    const grL = clamp((tipY + V * 0.13) / (endL.y + 30));
    const grR = clamp((tipY + V * 0.1) / (endR.y + 30));
    paintStem(sageRail, still ? 1 : grL, 0.95);
    paintStem(oliveRail, still ? 1 : grR, 0.95);
    for (const { side, stem: st } of twigs) {
      const gr = side === "sage" ? grL : grR;
      paintStem(st, still ? 1 : phase(gr, st.revealT! - 0.025, st.revealT! + 0.09), 0.87);
    }

    // Each twig curves into its letter alongside that person's paragraph.
    const jm = still ? 1 : phase(viewY, j.cy - V * 0.42, j.cy - V * 0.06);
    const ji = still ? 1 : phase(viewY, j.cy - V * 0.2, j.cy + V * 0.06);
    const ym = still ? 1 : phase(viewY, y.cy - V * 0.42, y.cy - V * 0.06);
    const yi = still ? 1 : phase(viewY, y.cy - V * 0.2, y.cy + V * 0.06);
    const dJ = strokeForm(pJ, J_START, J_END, jm, ji, jInk, jTrace, jFull);
    const dY = strokeForm(pY, Y_START, Y_END, ym, yi, yInk, yTrace, yFull);
    movingLeaves(dJ, jPathLeaves, lerp(0.65, 1, jm), 1 - phase(jm, 0.18, 0.96), 1.05);
    movingLeaves(dY, yPathLeaves, lerp(0.65, 1, ym), 1 - phase(ym, 0.18, 0.96), 1.04);
    // The single jeem dot, then the two yaa dots.
    dot(jDot, phase(ji, 0.63, 1), 201, 190);
    dot(yDot1, phase(yi, 0.62, 0.91), 171, 277);
    dot(yDot2, phase(yi, 0.72, 1), 199, 277);

    // The meeting: the phrase holds while sage and olive curl around it and cross below,
    // then it softens and the letters settle into the monogram.
    const crossText = boxLocal(crossInner, rect.top);
    const approach = still ? (viewY >= cross.y ? 1 : 0) : phase(viewY, cross.y - V * 0.36, cross.y + V * 0.35);
    const dissolve = still ? 0 : phase(viewY, cross.y + V * 0.67, cross.y + V * 1.19);
    const union = still ? (viewY >= last.y ? 1 : 0) : phase(viewY, cross.y + V * 0.76, last.y + last.h * 0.38);
    const cy = crossText.cy;
    const xC = W * 0.5;
    const extra = mobile ? 26 : 58;
    const frameL = Math.max(W * 0.045, crossText.x - extra);
    const frameR = Math.min(W * 0.955, crossText.x + crossText.w + extra);
    const frameT = cy - crossText.h * 0.5 - (mobile ? 30 : 60);
    const frameB = cy + crossText.h * 0.5 + (mobile ? 34 : 66);
    const finalScale = Math.min((mobile ? W * 0.72 : W * 0.4) / 344, mobile ? 1.3 : 1.7);
    const finalCy = last.y + last.h * 0.37;
    const targetX = W * 0.5 - 172 * finalScale;
    const targetY = finalCy - 151.5 * finalScale;
    const exitY = lerp(frameB + V * 0.13, finalCy + 112 * finalScale, union);
    const centerShift = lerp(cy, finalCy, union);
    const eLeft = lerp(frameL, xC - finalScale * 145, union);
    const eRight = lerp(frameR, xC + finalScale * 145, union);
    const et = lerp(frameT, centerShift - finalScale * 110, union);
    const eb = lerp(frameB, centerShift + finalScale * 122, union);
    // Both stems continue from where the long rails end, around the phrase, crossing below it.
    const dS =
      `M ${endL.x} ${endL.y} C ${endL.x - W * 0.035} ${et - 45} ${eLeft - W * 0.024} ${et - 38} ${eLeft + 10} ${et + 4}` +
      ` C ${eLeft - W * 0.05} ${cy - 15} ${eLeft + W * 0.02} ${eb - 32} ${xC - W * 0.035} ${eb + 4}` +
      ` C ${xC + W * 0.1} ${eb + 29} ${eRight - W * 0.05} ${exitY - 18} ${xC + finalScale * 92} ${exitY}`;
    const dO =
      `M ${endR.x} ${endR.y} C ${endR.x + W * 0.025} ${et - 68} ${eRight + W * 0.018} ${et - 15} ${eRight - 12} ${et + 4}` +
      ` C ${eRight + W * 0.038} ${cy + 7} ${eRight - W * 0.046} ${eb - 22} ${xC + W * 0.026} ${eb + 7}` +
      ` C ${xC - W * 0.13} ${eb + 37} ${eLeft + W * 0.04} ${exitY - 15} ${xC - finalScale * 105} ${exitY}`;
    makeStem(sageEmbrace, dS, leafScale);
    makeStem(oliveEmbrace, dO, leafScale * 0.96);
    const embraceAlpha = (1 - phase(union, 0.78, 1)) * 0.97;
    paintStem(sageEmbrace, approach, embraceAlpha);
    paintStem(oliveEmbrace, approach, embraceAlpha);
    crossInner.style.opacity = String(1 - dissolve);
    crossInner.style.transform = `translateY(${-8 * dissolve}px)`;

    // Letters grow on their own side, travel beside the meeting phrase, then nest exactly.
    const startJX = mobile ? W * 0.163 : W * 0.255;
    const startYX = mobile ? W * 0.832 : W * 0.745;
    const jS = mobile ? Math.min(0.99, W / 385) : Math.min(2.27, W / 525);
    const yS = mobile ? Math.min(0.72, W / 555) : Math.min(1.67, W / 730);
    const jTravel = phase(viewY, j.cy + V * 0.18, cross.y + V * 0.38);
    const yTravel = phase(viewY, y.cy + V * 0.2, cross.y + V * 0.38);
    // Keep the travelling letters clear of the phrase: they sit outside the text frame.
    const jFrameX = mobile ? Math.min(W * 0.075, frameL - 6) : frameL - W * 0.045;
    const yFrameX = mobile ? Math.max(W * 0.925, frameR + 6) : frameR + W * 0.045;
    const jArrivalS = mobile ? 0.46 : 1.18;
    const yArrivalS = mobile ? 0.34 : 0.88;
    const jx = lerp(startJX, jFrameX, jTravel);
    const jy = lerp(j.cy, cy, jTravel);
    const js = lerp(jS, jArrivalS, jTravel);
    const yx = lerp(startYX, yFrameX, yTravel);
    const yy = lerp(y.cy, cy, yTravel);
    const ys = lerp(yS, yArrivalS, yTravel);
    // While the other person's chapter is being read, the travelling letter retreats into the foliage.
    const jTravelFade = 1 - phase(jTravel, 0.07, 0.3) + phase(jTravel, 0.72, 0.99);
    const yTravelFade = 1 - phase(yTravel, 0.07, 0.3) + phase(yTravel, 0.72, 0.99);
    const jEndX = targetX + 190 * finalScale;
    const jEndY = targetY + 190 * finalScale;
    const yEndX = targetX + 186 * finalScale;
    const yEndY = targetY + 152 * finalScale;
    posGroup(J, lerp(jx, jEndX, union), lerp(jy, jEndY, union), lerp(js, finalScale, union), 190, 190);
    posGroup(Y, lerp(yx, yEndX, union), lerp(yy, yEndY, union), lerp(ys, finalScale, union), 186, 152);
    setOpacity(J, Math.max(union, clamp(jTravelFade) * lerp(1, mobile ? 0.63 : 0.89, approach)));
    setOpacity(Y, Math.max(union, clamp(yTravelFade) * lerp(1, mobile ? 0.61 : 0.88, approach)));
    branches.setAttribute("transform", `translate(${targetX} ${targetY}) scale(${finalScale})`);
    setOpacity(branches, still ? union : phase(union, 0.68, 1));

    // The landscape drifts gently behind the chapters and softens at the union.
    if (!still) {
      const bg = clamp(viewY / geom!.H);
      landscape.style.transform = `translate3d(${lerp(-2.2, 2.2, bg)}%, ${lerp(1.7, -1.5, bg)}%, 0) scale(${lerp(1.045, 1.1, bg)})`;
      landscape.style.filter = `saturate(${lerp(1, 0.83, approach)}) blur(${lerp(0, 1.05, union)}px)`;
    }
    focus.style.opacity = String(lerp(0.2, 0.62, approach));
  }

  function schedule() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(draw);
    }
  }
  function remeasure() {
    measureKey = "";
    schedule();
  }

  // Pause leaf sway while the story is off screen.
  const visibility = new IntersectionObserver(([entry]) => root.classList.toggle("is-offscreen", !entry.isIntersecting));
  visibility.observe(root);
  const resize = new ResizeObserver(remeasure);
  resize.observe(root);
  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", remeasure);
  addEventListener("orientationchange", remeasure);
  reduced.addEventListener?.("change", remeasure);
  document.fonts?.ready.then(remeasure);
  schedule();

  return {
    remeasure,
    destroy() {
      visibility.disconnect();
      resize.disconnect();
      removeEventListener("scroll", schedule);
      removeEventListener("resize", remeasure);
      removeEventListener("orientationchange", remeasure);
    },
  };
}
