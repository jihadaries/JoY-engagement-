// Approved artwork, inlined so the SVG can be styled and addressed from script.
import a5TwoTone from "../assets/gen/a5-two-tone.svg?raw";
import a5Watercolor from "../assets/gen/a5-watercolor.svg?raw";
import b2Watercolor from "../assets/gen/b2-watercolor.svg?raw";
import a5Animation from "../../developer-assets/svg/A5-animation-ready.svg?raw";
import a5Sage from "../assets/gen/a5-sage-branch.webp";
import a5Olive from "../assets/gen/a5-olive-branch.webp";
import b2Sage from "../assets/gen/b2-sage-branch.webp";
import b2Olive from "../assets/gen/b2-olive-branch.webp";
import sageLeaf1 from "../assets/gen/sage-leaf-1.webp";
import sageLeaf2 from "../assets/gen/sage-leaf-2.webp";
import oliveLeaf1 from "../assets/gen/olive-leaf-1.webp";
import oliveLeaf2 from "../assets/gen/olive-leaf-2.webp";

export const leafSprites = { sage: [sageLeaf1, sageLeaf2], olive: [oliveLeaf1, oliveLeaf2] };
export const a5Branches = { sage: a5Sage, olive: a5Olive };

const svgSources: Record<string, string> = {
  a5: a5TwoTone,
  "a5-mono": a5TwoTone.replace(/fill="#[0-9A-Fa-f]{6}"/g, 'fill="currentColor"'),
  "a5-watercolor": a5Watercolor.replace("%SAGE%", a5Sage).replace("%OLIVE%", a5Olive),
  b2: b2Watercolor.replace("%SAGE%", b2Sage).replace("%OLIVE%", b2Olive),
};

const parser = new DOMParser();
function parseSvg(source: string): SVGSVGElement {
  return parser.parseFromString(source, "image/svg+xml").documentElement as unknown as SVGSVGElement;
}

/** Fill every [data-art] placeholder with its (decorative) inline SVG. */
export function injectArt(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>("[data-art]").forEach((el) => {
    const source = svgSources[el.dataset.art ?? ""];
    if (!source || el.firstElementChild) return;
    const svg = document.importNode(parseSvg(source), true);
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    el.append(svg);
  });
}

/**
 * The A5 letter bodies and dots from the approved animation-ready master, as transformable
 * groups in the prototype's 344 x 303 coordinate space.
 */
export function letterParts(): Record<"yaa" | "jeem" | "jeemDot" | "yaaDotLeft" | "yaaDotRight", Element> {
  const doc = parseSvg(a5Animation);
  const take = (id: string): Element => {
    const g = doc.querySelector(`#${id}`);
    if (!g) throw new Error(`A5 artwork is missing #${id}`);
    const inner = document.importNode(g, true);
    inner.removeAttribute("id");
    inner.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
    return inner;
  };
  return {
    yaa: take("yaa-body"),
    jeem: take("jeem-body"),
    jeemDot: take("jeem-dot"),
    yaaDotLeft: take("yaa-dot-left"),
    yaaDotRight: take("yaa-dot-right"),
  };
}
