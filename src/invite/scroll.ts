// Scroll-driven botanical story.
//
// One SVG spans the whole story in CSS pixels (viewBox = story width x height), so the vines,
// letters and the chapter text share one coordinate system. Geometry is measured from the real
// chapter boxes and recomputed on resize, font load, orientation and language changes.
//
// The choreography:
// 1. Two main vines (Jihad = sage on the left, Yasser = olive on the right) grow down the page
//    with the guest's scroll. Each has a curling tip, leaves that open behind it, side twigs and a
//    thinner strand that twines around it.
// 2. In each person's chapter a tendril leaves their vine and writes their letter in one stroke;
//    the calligraphic ink fills in right behind the tip.
// 3. At "Until their paths crossed..." the two vines wrap the phrase and braid together below it.
// 4. The braid carries both letters into the monogram, and the vine ends become its two branches.
//    The tagline then appears beneath it, line by line.
//
// The vines lean a little with scroll speed and spring back, and breathe very slowly while the
// story is on screen. With reduced motion everything is shown fully grown and still.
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
const f1 = (n: number) => Math.round(n * 10) / 10;
const f2 = (n: number) => Math.round(n * 100) / 100;

// Each letter's pen route in the A5 master's 344 x 303 space. The ink masks in invite.html trace
// the same routes, so the ink fills in exactly behind the writing tip.
const J_ROUTE = [155, 169, 166, 143, 187, 147, 203, 152, 217, 155, 224, 151, 228, 145, 216, 161, 180, 164, 163, 186, 143, 215, 168, 239, 197, 226, 212, 219, 221, 210, 226, 198];
const Y_ROUTE = [191, 44, 183, 76, 212, 108, 241, 145, 264, 176, 267, 210, 241, 234, 218, 257, 180, 258, 155, 248, 128, 239, 114, 220, 118, 197, 121, 162, 172, 115, 180, 87];
// Where each branch of the A5 artwork starts, and the direction its stem leaves in (A5 space).
const SAGE_BASE = { x: 151, y: 290, dx: -0.8, dy: -0.6 };
const OLIVE_BASE = { x: 269, y: 143, dx: -0.05, dy: -1 };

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
const setOpacity = (el: Element, v: number) => el.setAttribute("opacity", String(f2(clamp(v))));
function transformAround(el: Element, dx: number, dy: number, scale: number, cx: number, cy: number) {
  el.setAttribute("transform", `translate(${dx} ${dy}) translate(${cx} ${cy}) scale(${scale}) translate(${-cx} ${-cy})`);
}

type Species = "sage" | "olive";
type Point = { x: number; y: number };
/** Sideways offset of a vine at a given height: the lean and the breathing. */
type Offset = (y: number) => number;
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
  baseY?: number;
}
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
}
/** A vine kept as evenly spaced points (about every 9 px), so it can bend and grow cheaply. */
interface Line {
  xs: Float32Array;
  ys: Float32Array;
  n: number;
}
interface Rail {
  side: Species;
  stem: Stem;
  line: Line;
  strand: { path: SVGPathElement; line: Line; start: number; leaves: { el: SVGGElement; i: number; rot: number; size: number }[] };
  tip: SVGGElement;
  breath: number;
}
interface Letter {
  group: SVGGElement;
  stalk: Stem;
  pen: SVGPathElement;
  nib: SVGGElement;
  penSampler: PathSampler;
  route: number[];
  anchor: Point;
  inward: number;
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
  const mark = $<HTMLElement>(".last-chapter .static-mark");
  const taglineLines = [...root.querySelectorAll<HTMLElement>(".tagline-line")];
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

  function leaf(type: Species, i: number, parent?: Element): SVGGElement {
    const g = svgNode("g", { opacity: 0 });
    // Only every other leaf sways, to keep repaint cost down on phones.
    const motion = svgNode("g", i % 2 ? {} : { class: "leaf-motion" });
    motion.style.animationDelay = `${-0.63 * i}s`;
    motion.style.animationDuration = `${4.9 + (i % 5) * 0.47}s`;
    motion.append(svgNode("use", { href: `#${type}Sprite${(i % 2) + 1}` }));
    g.append(motion);
    parent?.append(g);
    return g;
  }
  function stem(layer: Element, type: Species, color: string, width: number, count: number, dashed = true): Stem {
    const g = svgNode("g");
    const path = svgNode("path", { class: "long-stem", stroke: color, "stroke-width": width });
    if (dashed) {
      path.setAttribute("pathLength", "1");
      path.setAttribute("stroke-dasharray", "1 1");
      path.setAttribute("stroke-dashoffset", "1");
    }
    g.append(path);
    const leaves = Array.from({ length: count }, (_, i) => leaf(type, i, g));
    layer.append(g);
    return { g, path, leaves, anchors: [] };
  }
  // A curling tendril at each growing tip: a small spiral and a bud.
  function tipCurl(type: Species, color: string): SVGGElement {
    const g = svgNode("g", { opacity: 0 });
    g.append(svgNode("path", { class: "long-stem", stroke: color, "stroke-width": 1.3, d: "M 0 0 C 7 0 13 -3 14 -9 C 15 -14 10 -17 7 -14 C 4 -11 7 -7 10 -9" }));
    const bud = leaf(type, 1, g);
    bud.setAttribute("opacity", "1");
    bud.setAttribute("transform", "translate(-2 1) rotate(150) scale(0.5)");
    return g;
  }

  // Jihad = sage, physical left. Yasser = olive, physical right. Never swapped by language.
  const emptyLine = (): Line => ({ xs: new Float32Array(0), ys: new Float32Array(0), n: 0 });
  function rail(side: Species, color: string, strandColor: string, breath: number): Rail {
    const st = stem(rails, side, color, 2.6, 46, false);
    const strandPath = svgNode("path", { class: "long-stem", stroke: strandColor, "stroke-width": 1.2 });
    st.g.insertBefore(strandPath, st.path);
    const leaves = Array.from({ length: 7 }, (_, i) => ({ el: leaf(side, i + 3, st.g), i: 0, rot: 0, size: 0 }));
    const tip = tipCurl(side, color);
    st.g.append(tip);
    return { side, stem: st, line: emptyLine(), strand: { path: strandPath, line: emptyLine(), start: 0, leaves }, tip, breath };
  }
  const sage = rail("sage", "#78947F", "#96aa8e", 0);
  const olive = rail("olive", "#436d50", "#72865e", 2.1);
  const twigs: { side: Species; i: number; stem: Stem }[] = [];
  for (const side of ["sage", "olive"] as Species[]) {
    for (let i = 0; i < 8; i++) {
      const color = side === "sage" ? ["#779481", "#96aa8e", "#607e67"][i % 3] : ["#496e4d", "#72865e", "#185844"][i % 3];
      twigs.push({ side, i, stem: stem(rails, side, color, 1.5, 4 + (i % 3)) });
    }
  }
  const sageBraid = stem(weave, "sage", "#78947F", 2.5, 18);
  const oliveBraid = stem(weave, "olive", "#2f6248", 2.4, 18);

  function letter(groupSel: string, penSel: string, nibSel: string, type: Species, color: string, route: number[], anchor: Point, inward: number): Letter {
    const group = $<SVGGElement>(groupSel);
    const pen = $<SVGPathElement>(penSel);
    const stalk = stem(group, type, color, 2.6, 5, false);
    group.insertBefore(stalk.g, group.firstChild);
    const d = makePath(route);
    pen.setAttribute("d", d);
    pen.setAttribute("pathLength", "1");
    pen.setAttribute("stroke-dasharray", "1 1");
    const nib = leaf(type, 0, $(nibSel));
    return { group, stalk, pen, nib, penSampler: new PathSampler(d, 16), route, anchor, inward };
  }
  const J = letter("#jeemGroup", "#pathJ", "#jPathLeaves", "sage", "#78947F", J_ROUTE, { x: 190, y: 190 }, 1);
  const Y = letter("#yaaGroup", "#pathY", "#yPathLeaves", "olive", "#436d50", Y_ROUTE, { x: 186, y: 152 }, -1);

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
  function paintLeaves(s: Stem, growth: number, off?: Offset) {
    for (const a of s.anchors) {
      const unfurl = phase(growth, a.t - 0.075, a.t + 0.026);
      const x = off ? a.x + off(a.y) : a.x;
      a.el.setAttribute("transform", `translate(${f1(x)} ${f1(a.y)}) rotate(${f1(a.rotation)}) scale(${f2(a.size * lerp(0.2, 1, unfurl))})`);
      setOpacity(a.el, unfurl);
    }
  }
  function paintStem(s: Stem, growth: number, alpha = 1) {
    s.path.setAttribute("stroke-dashoffset", String(1 - clamp(growth)));
    setOpacity(s.g, alpha);
    paintLeaves(s, growth);
  }
  function makeStem(s: Stem, d: string, scale: number) {
    s.path.setAttribute("d", d);
    s.sampler = new PathSampler(d, 16);
    cacheAnchors(s, scale);
  }

  /** Sample a path into evenly spaced points. */
  function toLine(d: string, spacing: number): Line {
    const sampler = new PathSampler(d, 40);
    const n = Math.max(2, Math.ceil(sampler.length / spacing));
    const xs = new Float32Array(n + 1);
    const ys = new Float32Array(n + 1);
    for (let k = 0; k <= n; k++) {
      const p = sampler.pointAt((k / n) * sampler.length);
      xs[k] = p.x;
      ys[k] = p.y;
    }
    return { xs, ys, n };
  }
  const lineX = (line: Line, k: number) => {
    const i = clamp(Math.floor(k), 0, line.n - 1);
    return lerp(line.xs[i], line.xs[i + 1], k - i);
  };
  const lineY = (line: Line, k: number) => {
    const i = clamp(Math.floor(k), 0, line.n - 1);
    return lerp(line.ys[i], line.ys[i + 1], k - i);
  };
  /** Path data for a line from one index up to a fractional index, shifted sideways by `off`. */
  function lineD(line: Line, from: number, upTo: number, off: Offset): string {
    const end = Math.min(upTo, line.n);
    if (end <= from) return "";
    const last = Math.floor(end);
    let d = `M${f1(line.xs[from] + off(line.ys[from]))} ${f1(line.ys[from])}`;
    for (let k = from + 1; k <= last; k++) d += `L${f1(line.xs[k] + off(line.ys[k]))} ${f1(line.ys[k])}`;
    if (end - last > 0.01) {
      const y = lineY(line, end);
      d += `L${f1(lineX(line, end) + off(y))} ${f1(y)}`;
    }
    return d;
  }
  /** The (fractional) index where a downward-running line reaches a height. */
  function lineAtY(line: Line, y: number): number {
    if (y <= line.ys[0]) return 0;
    if (y >= line.ys[line.n]) return line.n;
    let lo = 0;
    let hi = line.n;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (line.ys[mid] < y) lo = mid;
      else hi = mid;
    }
    return lo + (y - line.ys[lo]) / (line.ys[hi] - line.ys[lo] || 1);
  }

  function boxLocal(el: Element, storyTop: number): Box {
    const b = el.getBoundingClientRect();
    return { x: b.left, y: b.top - storyTop, w: b.width, h: b.height, cx: b.left + b.width / 2, cy: b.top - storyTop + b.height / 2 };
  }

  interface Geometry {
    W: number;
    H: number;
    V: number;
    top: number;
    mobile: boolean;
    j: Box;
    y: Box;
    cross: Box;
    final: Box;
    leafScale: number;
    endL: Point;
    endR: Point;
  }
  let geom: Geometry | null = null;
  let measureKey = "";

  function measureRail(r: Rail, d: string, leafScale: number, mobile: boolean) {
    r.line = toLine(d, 9);
    r.stem.sampler = new PathSampler(d, 24);
    cacheAnchors(r.stem, leafScale);
    // The strand twines around its vine, crossing from one side to the other every ~100-130 px.
    const { xs, ys, n } = r.line;
    const sx = new Float32Array(n + 1);
    const sy = new Float32Array(n + 1);
    const amp = mobile ? 6 : 9;
    const period = mobile ? 200 : 260;
    const twist = r.side === "sage" ? 0 : Math.PI;
    for (let k = 0; k <= n; k++) {
      const a = Math.max(0, k - 1);
      const b = Math.min(n, k + 1);
      const tx = xs[b] - xs[a];
      const ty = ys[b] - ys[a];
      const len = Math.hypot(tx, ty) || 1;
      const taper = clamp((k - 0.05 * n) / 20) * clamp((n - k) / 25);
      const w = amp * taper * Math.sin((2 * Math.PI * k * 9) / period + twist);
      sx[k] = xs[k] - (ty / len) * w;
      sy[k] = ys[k] + (tx / len) * w;
    }
    const strand = r.strand;
    strand.line = { xs: sx, ys: sy, n };
    strand.start = Math.floor(0.05 * n);
    strand.leaves.forEach((lf, i) => {
      const k = Math.round(lerp(0.12, 0.92, i / (strand.leaves.length - 1)) * n);
      const a = Math.max(0, k - 1);
      const b = Math.min(n, k + 1);
      lf.i = k;
      lf.rot = (Math.atan2(sy[b] - sy[a], sx[b] - sx[a]) * 180) / Math.PI + 90 + (i % 2 ? -1 : 1) * 48;
      lf.size = leafScale * 0.62;
    });
  }

  function measure() {
    const rect = root.getBoundingClientRect();
    const W = root.clientWidth;
    const H = root.offsetHeight;
    const V = innerHeight;
    const mobile = W <= 760;
    const top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--top")) || 54;
    const [intro, j, y, cross] = chapters.map((c) => boxLocal(c, rect.top));
    const final = boxLocal(mark, rect.top);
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
    sage.stem.path.setAttribute("stroke-width", String(mobile ? 1.8 : 2.65));
    olive.stem.path.setAttribute("stroke-width", String(mobile ? 1.8 : 2.45));
    for (const r of [sage, olive]) r.strand.path.setAttribute("stroke-width", String(mobile ? 0.95 : 1.35));
    measureRail(sage, sageD, leafScale, mobile);
    measureRail(olive, oliveD, leafScale * 0.96, mobile);
    // Lateral twigs start on their parent stem and spread outward or toward the centre.
    for (const { side, i, stem: st } of twigs) {
      const r = side === "sage" ? sage : olive;
      const t = [0.07, 0.16, 0.29, 0.38, 0.51, 0.63, 0.75, 0.88][i];
      const pt = { x: lineX(r.line, t * r.line.n), y: lineY(r.line, t * r.line.n) };
      const sign = side === "sage" ? 1 : -1;
      const outward = i % 3 === 0 ? -1 : 1;
      const span = W * (mobile ? 0.042 : 0.057) * (i % 2 ? 1.05 : 1.25);
      const stretch = (mobile ? 65 : 95) + (i % 3) * 16;
      const dx = sign * outward * span;
      const d = `M ${pt.x} ${pt.y} C ${pt.x + dx * 0.68} ${pt.y - stretch * 0.05} ${pt.x + dx * 1.23} ${pt.y - stretch * 0.52} ${pt.x + dx * 0.87} ${pt.y - stretch}`;
      st.path.setAttribute("stroke-width", String(mobile ? 1 : 1.6));
      makeStem(st, d, leafScale * (i % 2 ? 0.84 : 0.96));
      st.revealT = t;
      st.baseY = pt.y;
    }
    geom = { W, H, V, top, mobile, j, y, cross, final, leafScale, endL, endR };
  }

  function paintRail(r: Rail, growth: number, off: Offset, still: boolean) {
    const { line, stem: st, strand, tip } = r;
    const upTo = growth * line.n;
    st.path.setAttribute("d", lineD(line, 0, upTo, off));
    setOpacity(st.g, 0.95);
    paintLeaves(st, growth, off);
    // The strand trails just behind the tip.
    const sUp = upTo - 14;
    strand.path.setAttribute("d", lineD(strand.line, strand.start, sUp, off));
    for (const lf of strand.leaves) {
      const open = clamp((sUp - lf.i) / 10);
      const sy = strand.line.ys[lf.i];
      lf.el.setAttribute("transform", `translate(${f1(strand.line.xs[lf.i] + off(sy))} ${f1(sy)}) rotate(${f1(lf.rot)}) scale(${f2(lf.size * lerp(0.2, 1, open))})`);
      setOpacity(lf.el, open);
    }
    // The curling tip, while the vine is still growing.
    const show = still ? 0 : phase(growth, 0, 0.01) * (1 - phase(growth, 0.96, 0.995));
    setOpacity(tip, show);
    if (show > 0) {
      const k = Math.min(upTo, line.n);
      const a = Math.max(0, k - 2);
      const y = lineY(line, k);
      const x = lineX(line, k) + off(y);
      const ay = lineY(line, a);
      const angle = (Math.atan2(y - ay, x - lineX(line, a) - off(ay)) * 180) / Math.PI;
      // Each tip curls toward the middle of the page.
      const flip = r.side === "sage" ? 1 : -1;
      const s = (geom!.mobile ? 0.85 : 1.2) * lerp(0.6, 1, show);
      tip.setAttribute("transform", `translate(${f1(x)} ${f1(y)}) rotate(${f1(angle)}) scale(${f2(s)} ${f2(s * flip)})`);
    }
  }

  /** One letter: a tendril leaves the vine and writes the letter; the ink follows the tip. */
  function paintLetter(L: Letter, r: Rail, off: Offset, cx: number, cy: number, s: number, reach: number, write: number, stalkAlpha: number) {
    const { anchor, route, stalk, pen, nib, penSampler } = L;
    const { V, W, mobile, leafScale } = geom!;
    const tx = cx - anchor.x * s;
    const ty = cy - anchor.y * s;
    L.group.setAttribute("transform", `translate(${f1(tx)} ${f1(ty)}) scale(${Math.round(s * 1000) / 1000})`);
    // The pen's start and first direction, in page coordinates.
    const P = { x: tx + route[0] * s, y: ty + route[1] * s };
    const dl = Math.hypot(route[2] - route[0], route[3] - route[1]) || 1;
    const dx = (route[2] - route[0]) / dl;
    const dy = (route[3] - route[1]) / dl;
    // The tendril leaves the vine a little above the letter, swings toward the middle of the page
    // and arrives already heading the way the pen starts.
    const k = lineAtY(r.line, P.y - V * 0.34);
    const ry = lineY(r.line, k);
    const R = { x: lineX(r.line, k) + off(ry), y: ry };
    const gap = Math.hypot(P.x - R.x, P.y - R.y);
    const bulge = W * (mobile ? 0.17 : 0.09) * L.inward;
    const c1 = { x: R.x + bulge, y: R.y + (P.y - R.y) * 0.3 };
    const c2 = { x: P.x - dx * gap * 0.4 + bulge * 0.4, y: P.y - dy * gap * 0.4 };
    const local = (p: Point) => `${f1((p.x - tx) / s)} ${f1((p.y - ty) / s)}`;
    makeStem(stalk, `M ${local(R)} C ${local(c1)} ${local(c2)} ${local(P)}`, (leafScale * 0.95) / s);
    stalk.path.setAttribute("stroke-width", String(f1((mobile ? 1.7 : 2.4) / s)));
    stalk.path.setAttribute("stroke-dasharray", `${f1(stalk.sampler!.length * reach)} 99999`);
    paintLeaves(stalk, reach);
    setOpacity(stalk.g, stalkAlpha);
    // Writing: the stroke leads, the ink fills in behind it, then the stroke melts into the ink.
    pen.setAttribute("stroke-dashoffset", String(1 - write));
    pen.setAttribute("stroke-width", String(f1((mobile ? 2.2 : 3) / s)));
    setOpacity(pen, reach > 0.99 ? 1 - phase(write, 0.82, 1) : 0);
    const at = penSampler.pointAt(write * penSampler.length);
    const back = penSampler.pointAt(write * penSampler.length - 3);
    const rot = (Math.atan2(at.y - back.y, at.x - back.x) * 180) / Math.PI + 90;
    nib.setAttribute("transform", `translate(${f1(at.x)} ${f1(at.y)}) rotate(${f1(rot)}) scale(${f2((leafScale / s) * 0.7)})`);
    setOpacity(nib, phase(write, 0, 0.06) * (1 - phase(write, 0.85, 1)));
  }

  /**
   * The braid: each vine continues from its rail end, wraps the meeting phrase, twists around the
   * other one twice below it, and (as `u` goes to 1) unwinds into its branch of the monogram.
   * Both shapes have the same number of curve points, so one can blend into the other.
   */
  function braidPath(side: Species, start: Point, frame: { l: number; r: number; t: number; b: number; cy: number }, u: number, fx: number, fy: number, fs: number, off: Offset): string {
    const { W, V } = geom!;
    const xC = W * 0.5;
    const s = side === "sage" ? 1 : -1;
    const at = (x: number, y: number) => ({ x: fx + x * fs, y: fy + y * fs });
    const base = side === "sage" ? SAGE_BASE : OLIVE_BASE;
    const b = at(base.x, base.y);
    const into = { x: b.x - base.dx * 8 * fs, y: b.y - base.dy * 8 * fs };
    const tw = W * 0.09;
    const y1 = frame.b + V * 0.05;
    const y2 = frame.b + V * 0.13;
    const sideX = s > 0 ? frame.l : frame.r;
    // At the meeting: around the phrase, under it, first crossing, out, second crossing, tail.
    const meet = [
      start,
      { x: start.x - s * W * 0.03, y: frame.t - 40 }, { x: sideX - s * W * 0.03, y: frame.t - 30 }, { x: sideX + s * 6, y: frame.t + 6 },
      { x: sideX - s * W * 0.05, y: frame.cy }, { x: sideX + s * W * 0.01, y: frame.b - 20 }, { x: xC - s * W * 0.06, y: frame.b + 4 },
      { x: xC - s * W * 0.02, y: frame.b + 10 }, { x: xC - s * tw * 0.4, y: y1 - 14 }, { x: xC, y: y1 },
      { x: xC + s * tw * 0.4, y: y1 + 14 }, { x: xC + s * tw, y: lerp(y1, y2, 0.25) }, { x: xC + s * tw * 0.8, y: (y1 + y2) / 2 },
      { x: xC + s * tw * 0.55, y: lerp(y1, y2, 0.75) }, { x: xC + s * tw * 0.3, y: y2 - 12 }, { x: xC, y: y2 },
      { x: xC - s * tw * 0.35, y: y2 + 14 }, { x: xC - s * tw * 0.75, y: y2 + V * 0.03 }, { x: xC - s * tw * 0.6, y: y2 + V * 0.06 },
    ];
    // In the monogram: down its own side, around beneath, and hooking up into its branch.
    const settle =
      side === "sage"
        ? [
            start,
            { x: start.x - W * 0.02, y: lerp(start.y, fy, 0.4) }, at(-30, -40), at(-6, 60),
            at(-16, 120), at(-14, 200), at(6, 250),
            at(26, 290), at(70, 330), at(130, 338),
            at(180, 345), at(228, 342), at(236, 326),
            at(240, 318), at(216, 304), at(196, 298),
            at(178, 296), into, b,
          ]
        : [
            start,
            { x: start.x + W * 0.02, y: lerp(start.y, fy, 0.4) }, at(380, -50), at(350, 0),
            at(366, 50), at(360, 110), at(344, 160),
            at(332, 196), at(326, 236), at(306, 240),
            at(292, 243), at(288, 226), at(289, 204),
            at(290, 186), at(287, 170), at(280, 158),
            at(276, 152), into, b,
          ];
    const n = meet.length - 1;
    let d = "";
    for (let i = 0; i <= n; i++) {
      const y = lerp(meet[i].y, settle[i].y, u);
      // It bends with the rail near its start, and not at all where it meets the branch.
      const x = lerp(meet[i].x, settle[i].x, u) + off(y) * (1 - i / n);
      d += i === 0 ? `M ${f1(x)} ${f1(y)}` : `${(i - 1) % 3 === 0 ? " C" : ""} ${f1(x)} ${f1(y)}`;
    }
    return d;
  }

  // Scroll speed drives a damped spring, so the vines lean a little and settle back.
  let lastY = scrollY;
  let lastScrollAt = 0;
  let target = 0;
  let sway = 0;
  let swayV = 0;
  let lastFrame = 0;
  let rafId = 0;
  let timer = 0;
  let onscreen = true;

  function draw(now: number) {
    rafId = 0;
    const rect = root.getBoundingClientRect();
    const W = root.clientWidth;
    const H = root.offsetHeight;
    const V = innerHeight;
    const key = `${W}:${H}:${V}`;
    if (!geom || key !== measureKey) {
      measure();
      measureKey = key;
    }
    const { mobile, j, y, cross, final, leafScale, endL, endR, top } = geom!;
    const viewTop = top - rect.top;
    const viewY = top + (V - top) * 0.5 - rect.top;
    // The growing tips stay in view, about four fifths of the way down the screen.
    const tipY = top + (V - top) * 0.8 - rect.top;
    const still = reduced.matches;

    // The spring: lean with scroll speed, then settle with a little overshoot.
    const dt = clamp((now - (lastFrame || now)) / 1000, 0, 0.05);
    lastFrame = now;
    if (now - lastScrollAt > 90) target *= 0.6;
    swayV += (34 * (target - sway) - 5.2 * swayV) * dt;
    sway += swayV * dt;
    const swayAmp = still ? 0 : mobile ? 13 : 21;
    const breathAmp = still ? 0 : mobile ? 2.2 : 3.4;
    const time = now / 1000;
    const offFor =
      (r: Rail): Offset =>
      (py: number) =>
        -swayAmp * sway * Math.sin(Math.PI * clamp((py - viewTop + V * 0.2) / (V * 1.4))) + breathAmp * Math.sin((time * 2 * Math.PI) / 7 + py / 240 + r.breath);
    const offL = offFor(sage);
    const offR = offFor(olive);

    // Long stems grow with the visitor down the page.
    const grL = still ? 1 : lineAtY(sage.line, tipY) / sage.line.n;
    const grR = still ? 1 : lineAtY(olive.line, tipY - V * 0.03) / olive.line.n;
    paintRail(sage, grL, offL, still);
    paintRail(olive, grR, offR, still);
    for (const { side, stem: st } of twigs) {
      const gr = side === "sage" ? grL : grR;
      const off = side === "sage" ? offL : offR;
      st.g.setAttribute("transform", `translate(${f1(off(st.baseY!))} 0)`);
      paintStem(st, still ? 1 : phase(gr, st.revealT! - 0.025, st.revealT! + 0.09), 0.87);
    }

    // The meeting: the phrase holds while sage and olive curl around it and braid below,
    // then it softens and the letters settle into the monogram.
    const crossText = boxLocal(crossInner, rect.top);
    const approach = still ? (viewY >= cross.y ? 1 : 0) : phase(viewY, cross.y - V * 0.36, cross.y + V * 0.35);
    const dissolve = still ? 0 : phase(viewY, cross.y + V * 0.67, cross.y + V * 1.19);
    const union = still ? (viewY >= final.y ? 1 : 0) : phase(viewY, cross.y + V * 0.76, final.cy);
    const cy = crossText.cy;
    const frame = {
      l: Math.max(W * 0.045, crossText.x - (mobile ? 26 : 58)),
      r: Math.min(W * 0.955, crossText.x + crossText.w + (mobile ? 26 : 58)),
      t: cy - crossText.h * 0.5 - (mobile ? 30 : 60),
      b: cy + crossText.h * 0.5 + (mobile ? 34 : 66),
      cy,
    };
    const fs = final.w / 344;
    const fx = final.x;
    const fy = final.y;
    const startL = { x: endL.x + offL(endL.y), y: endL.y };
    const startR = { x: endR.x + offR(endR.y), y: endR.y };
    makeStem(sageBraid, braidPath("sage", startL, frame, union, fx, fy, fs, offL), leafScale);
    makeStem(oliveBraid, braidPath("olive", startR, frame, union, fx, fy, fs, offR), leafScale * 0.96);
    // After the union the braid stays as the stems that feed the two branches.
    paintStem(sageBraid, approach, lerp(0.97, 0.85, union));
    paintStem(oliveBraid, approach, lerp(0.97, 0.85, union));
    crossInner.style.opacity = String(1 - dissolve);
    crossInner.style.transform = `translateY(${-8 * dissolve}px)`;

    // Letters are written beside their own chapter, travel beside the meeting phrase, then nest exactly.
    const startJX = mobile ? W * 0.163 : W * 0.255;
    const startYX = mobile ? W * 0.832 : W * 0.745;
    const jS = mobile ? Math.min(0.99, W / 385) : Math.min(2.27, W / 525);
    const yS = mobile ? Math.min(0.72, W / 555) : Math.min(1.67, W / 730);
    const jReach = still ? 1 : phase(viewY, j.cy - V * 0.52, j.cy - V * 0.24);
    const jWrite = still ? 1 : phase(viewY, j.cy - V * 0.24, j.cy + V * 0.06);
    const yReach = still ? 1 : phase(viewY, y.cy - V * 0.52, y.cy - V * 0.24);
    const yWrite = still ? 1 : phase(viewY, y.cy - V * 0.24, y.cy + V * 0.06);
    const jTravel = phase(viewY, j.cy + V * 0.18, cross.y + V * 0.38);
    const yTravel = phase(viewY, y.cy + V * 0.2, cross.y + V * 0.38);
    // Keep the travelling letters clear of the phrase: they sit outside the text frame.
    const jFrameX = mobile ? Math.min(W * 0.075, frame.l - 6) : frame.l - W * 0.045;
    const yFrameX = mobile ? Math.max(W * 0.925, frame.r + 6) : frame.r + W * 0.045;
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
    const stalkAlpha = 1 - phase(union, 0.1, 0.55);
    paintLetter(J, sage, offL, lerp(jx, fx + 190 * fs, union), lerp(jy, fy + 190 * fs, union), lerp(js, fs, union), jReach, jWrite, stalkAlpha);
    paintLetter(Y, olive, offR, lerp(yx, fx + 186 * fs, union), lerp(yy, fy + 152 * fs, union), lerp(ys, fs, union), yReach, yWrite, stalkAlpha);
    setOpacity(jInk, phase(jWrite, 0, 0.2));
    setOpacity(yInk, phase(yWrite, 0, 0.2));
    jTrace.setAttribute("stroke-dashoffset", String(1 - jWrite));
    yTrace.setAttribute("stroke-dashoffset", String(1 - yWrite));
    setOpacity(jFull, phase(jWrite, 0.91, 1));
    setOpacity(yFull, phase(yWrite, 0.91, 1));
    // The single jeem dot, then the two yaa dots.
    const dot = (el: SVGGElement, v: number, x: number, py: number) => {
      setOpacity(el, v);
      transformAround(el, 0, lerp(5, 0, v), lerp(0.72, 1, v), x, py);
    };
    dot(jDot, phase(jWrite, 0.63, 1), 201, 190);
    dot(yDot1, phase(yWrite, 0.62, 0.91), 171, 277);
    dot(yDot2, phase(yWrite, 0.72, 1), 199, 277);
    setOpacity(J.group, Math.max(union, clamp(jTravelFade) * lerp(1, mobile ? 0.7 : 0.89, approach)));
    setOpacity(Y.group, Math.max(union, clamp(yTravelFade) * lerp(1, mobile ? 0.68 : 0.88, approach)));
    branches.setAttribute("transform", `translate(${f1(fx)} ${f1(fy)}) scale(${Math.round(fs * 1000) / 1000})`);
    setOpacity(branches, still ? union : phase(union, 0.72, 1));

    // The tagline, line by line, once the monogram has formed.
    taglineLines.forEach((el, i) => {
      const v = still ? 1 : phase(viewY, final.cy + V * (0.01 + i * 0.07), final.cy + V * (0.13 + i * 0.07));
      el.style.opacity = String(f2(v));
      el.style.transform = v >= 1 ? "" : `translateY(${f1((1 - v) * 10)}px)`;
    });

    // The landscape drifts gently behind the chapters and softens at the union.
    if (!still) {
      const bg = clamp(viewY / geom!.H);
      landscape.style.transform = `translate3d(${lerp(-2.2, 2.2, bg)}%, ${lerp(1.7, -1.5, bg)}%, 0) scale(${lerp(1.045, 1.1, bg)})`;
      landscape.style.filter = `saturate(${lerp(1, 0.83, approach)}) blur(${lerp(0, 1.05, union)}px)`;
    }
    focus.style.opacity = String(lerp(0.2, 0.62, approach));

    // Keep animating while the spring moves; at rest the breathing needs only ~30 frames a second.
    if (!still && onscreen && document.visibilityState === "visible") {
      const moving = Math.abs(sway) > 0.002 || Math.abs(swayV) > 0.002 || Math.abs(target) > 0.002;
      if (moving) schedule();
      else if (!timer)
        timer = window.setTimeout(() => {
          timer = 0;
          schedule();
        }, 30);
    }
  }

  function schedule() {
    if (!rafId) rafId = requestAnimationFrame(draw);
  }
  function remeasure() {
    measureKey = "";
    schedule();
  }
  function onScroll() {
    const now = performance.now();
    const v = (scrollY - lastY) / Math.max(8, now - lastScrollAt);
    target = lerp(target, clamp(v / 2.4, -1, 1), 0.5);
    lastY = scrollY;
    lastScrollAt = now;
    schedule();
  }

  // Pause leaf sway and breathing while the story is off screen or the tab is hidden.
  const visibility = new IntersectionObserver(([entry]) => {
    onscreen = entry.isIntersecting;
    root.classList.toggle("is-offscreen", !onscreen);
    if (onscreen) schedule();
  });
  visibility.observe(root);
  const resize = new ResizeObserver(remeasure);
  resize.observe(root);
  const onVisibility = () => {
    if (document.visibilityState === "visible") schedule();
  };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", remeasure);
  addEventListener("orientationchange", remeasure);
  document.addEventListener("visibilitychange", onVisibility);
  reduced.addEventListener?.("change", remeasure);
  document.fonts?.ready.then(remeasure);
  schedule();

  return {
    remeasure,
    destroy() {
      visibility.disconnect();
      resize.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
      clearTimeout(timer);
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", remeasure);
      removeEventListener("orientationchange", remeasure);
      document.removeEventListener("visibilitychange", onVisibility);
    },
  };
}
