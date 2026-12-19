// Reading progress as a vine along the bottom edge of the top bar: it is there from the first
// moment (just a bud), grows with the scroll from the top of the page to the end of the reply
// form, and unfolds a pair of leaves as each part of the page arrives. A quiet "scroll to
// continue" hint also appears at the start of the story until the guest reaches the first chapter.
// Both are decorative (aria-hidden) and cost one rAF per scroll.
const SVG = "http://www.w3.org/2000/svg";
const H = 18; // SVG height in px; the stem runs along its middle
const LEAF = "M0 0C2.6-3 6.4-3.4 9.5-0.6C6.6 2.4 2.8 2.3 0 0Z";

export function createProgress() {
  const story = document.getElementById("story")!;
  const rsvp = document.getElementById("rsvp")!;
  const firstChapter = story.querySelector<HTMLElement>('.chapter[data-phase="1"]')!;
  // The parts of the page that each bring a pair of leaves.
  const parts = [...story.querySelectorAll<HTMLElement>(".chapter"), document.getElementById("invitation")!, rsvp];

  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("class", "vine-progress");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const stem = document.createElementNS(SVG, "path");
  stem.setAttribute("class", "vine-stem");
  const leaves = document.createElementNS(SVG, "g");
  const bud = document.createElementNS(SVG, "circle");
  bud.setAttribute("class", "vine-bud");
  bud.setAttribute("r", "2.3");
  svg.append(stem, leaves, bud);

  const hint = document.createElement("div");
  hint.className = "scroll-hint";
  hint.setAttribute("aria-hidden", "true");
  hint.innerHTML = '<span data-i18n="scrollHint"></span><span class="arrow">↓</span>';

  document.body.append(svg, hint);

  // Page-relative top (offsetTop is relative to the nearest positioned ancestor, not the page).
  const top = (el: HTMLElement) => el.getBoundingClientRect().top + scrollY;
  const end = () => Math.max(1, top(rsvp) + rsvp.offsetHeight - innerHeight);

  // The stem: a gentle wave across the width, as points with their running length.
  let xs: number[] = [];
  let ys: number[] = [];
  let lens: number[] = [];
  let total = 1;
  let width = 0;
  let pairs: { at: number; els: SVGGElement[] }[] = [];

  const build = () => {
    width = document.documentElement.clientWidth;
    svg.setAttribute("viewBox", `0 0 ${width} ${H}`);
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(H));
    xs = [];
    ys = [];
    lens = [];
    const waves = Math.max(2, Math.round(width / 150));
    for (let x = 0; x <= width + 0.1; x += 4) {
      xs.push(x);
      ys.push(H / 2 + 2.2 * Math.sin((x / width) * Math.PI * 2 * waves + 0.6));
    }
    let run = 0;
    lens = xs.map((x, i) => (i ? (run += Math.hypot(x - xs[i - 1], ys[i] - ys[i - 1])) : 0));
    total = run;
    stem.setAttribute("d", xs.map((x, i) => `${i ? "L" : "M"}${x.toFixed(1)} ${ys[i].toFixed(2)}`).join(""));
    stem.style.strokeDasharray = `${total} ${total + 10}`;
    placeLeaves();
  };

  // One pair per part of the page, at the point of the vine where that part comes into view.
  const placeLeaves = () => {
    const e = end();
    leaves.replaceChildren();
    let last = -Infinity;
    pairs = parts.map((part, i) => {
      let f = Math.min(0.96, Math.max(0.05, (top(part) - innerHeight * 0.55) / e));
      if (f - last < 0.07) f = Math.min(0.97, last + 0.07); // keep pairs from bunching up
      last = f;
      const k = Math.min(xs.length - 1, Math.round((f * width) / 4));
      const pair = [-1, 1].map((side) => {
        const g = document.createElementNS(SVG, "g");
        const angle = side * (side < 0 ? 52 : 46) + (i % 2 ? 6 : -6);
        g.setAttribute("transform", `translate(${xs[k].toFixed(1)} ${ys[k].toFixed(2)}) rotate(${angle})`);
        const leaf = document.createElementNS(SVG, "path");
        leaf.setAttribute("d", LEAF);
        leaf.setAttribute("class", side < 0 ? "vine-leaf" : "vine-leaf vine-leaf-olive");
        g.append(leaf);
        leaves.append(g);
        return g;
      });
      return { at: lens[k], els: pair };
    });
  };

  let hintDone = false;
  let queued = false;
  const update = () => {
    queued = false;
    const y = scrollY;
    const vh = innerHeight;
    const p = Math.min(1, Math.max(0, y / end()));
    const grown = p * total;
    stem.style.strokeDashoffset = String(total - grown);
    let k = 0;
    while (k < lens.length - 1 && lens[k + 1] <= grown) k++;
    bud.setAttribute("cx", xs[k].toFixed(1));
    bud.setAttribute("cy", ys[k].toFixed(2));
    for (const pair of pairs) for (const el of pair.els) el.classList.toggle("is-open", grown >= pair.at);

    const storyTop = top(story);
    const chapterTop = top(firstChapter);
    if (!hintDone && y > chapterTop - vh * 0.5) hintDone = true;
    const inStory = y > storyTop - vh * 0.3 && y < chapterTop - vh * 0.5;
    hint.classList.toggle("is-visible", !hintDone && inStory);
  };
  const schedule = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  };
  // Leaves follow the layout: rebuild when the width changes and once fonts and images settle.
  let lastWidth = 0;
  let lastEnd = 0;
  const relayout = () => {
    const w = document.documentElement.clientWidth;
    const e = Math.round(end());
    if (w !== lastWidth) build();
    else if (Math.abs(e - lastEnd) > 40) placeLeaves();
    lastWidth = w;
    lastEnd = e;
    schedule();
  };
  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", relayout);
  addEventListener("load", relayout);
  void document.fonts?.ready.then(relayout);
  relayout();
  return { update: relayout };
}
