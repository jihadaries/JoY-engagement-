import "@fontsource/noto-naskh-arabic/400.css";
import "@fontsource/noto-naskh-arabic/600.css";
import "@fontsource/cormorant-garamond/500.css";
import "@fontsource/source-serif-4/400.css";
import "./styles.css";
import type { Lang, PublicEventConfig } from "../shared/types";
import { loadInvite, tokenFromLocation } from "./api";
import { injectArt } from "./art";
import { downloadIcs } from "./calendar";
import { glideTo } from "./glide";
import { digits, formatDate, formatTime, t, tagline, venueLine, type CopyKey } from "./i18n";
import { createProgress } from "./progress";
import { createRsvp, type RsvpController } from "./rsvp";
import { createStory, type StoryEngine } from "./scroll";

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
document.documentElement.classList.add("js");

let lang: Lang = "ar";
let displayName = "";
let event: PublicEventConfig | null = null;
let rsvp: RsvpController | null = null;
let story: StoryEngine | null = null;
let progress: { update: () => void } | null = null;

function applyLanguage() {
  const html = document.documentElement;
  html.lang = lang;
  html.dir = lang === "ar" ? "rtl" : "ltr";
  document.title = t(lang, "pageTitle");
  document.querySelectorAll<HTMLElement>("[data-i18n]").forEach((el) => {
    el.textContent = t(lang, el.dataset.i18n as CopyKey);
  });
  const toggle = $<HTMLButtonElement>("#language");
  toggle.textContent = t(lang, "switchLang");
  toggle.lang = lang === "ar" ? "en" : "ar";
  toggle.setAttribute("aria-label", t(lang, "switchLangLabel"));
  $("#open").setAttribute("aria-label", t(lang, "open"));
  $("#story").setAttribute("aria-label", lang === "ar" ? "حكايتنا" : "Our story");
  $(".brand").setAttribute("aria-label", t(lang, "names"));
  $(".botanical-signature").setAttribute("aria-label", t(lang, "names"));
  if (displayName) $("#welcome").textContent = displayName;
  renderTagline();
  renderEvent();
  rsvp?.render(lang);
  story?.remeasure();
  fitEnvelope();
  progress?.update();
}

// The whole envelope should be on screen when the page opens, under the name, date and hint,
// whatever the phone and however long the guest's name. So it takes the height left over,
// between a floor that keeps it recognisable and its usual size.
let fittedWidth = 0;
function fitEnvelope() {
  const cover = $("#cover");
  const envelope = $("#open");
  const style = getComputedStyle(cover);
  const others = $(".cover-inner").offsetHeight - envelope.offsetHeight;
  const room = innerHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) - others;
  const usual = Math.min(document.documentElement.clientWidth * 0.49, 225);
  cover.style.setProperty("--env-h", `${Math.round(Math.max(118, Math.min(usual, room)))}px`);
  fittedWidth = document.documentElement.clientWidth;
}

// The story animates these two line elements, so only their contents are replaced.
function renderTagline() {
  document.querySelectorAll<HTMLElement>(".tagline-line").forEach((line, i) => {
    const [before, word, after] = tagline[lang][i];
    const name = document.createElement("span");
    name.className = i === 0 ? "tg-jihad" : "tg-yusr";
    name.textContent = word;
    line.replaceChildren(before, name, after);
  });
}

function renderEvent() {
  $("#eventDay").textContent = digits(lang, 22);
  if (!event) return;
  // The time on its own line, with "(provisional)" underneath, so neither wraps awkwardly.
  const time = $("#eventTime");
  time.textContent = formatTime(lang, event.startTime);
  if (!event.timeIsFinal) {
    const note = document.createElement("span");
    note.className = "provisional";
    note.textContent = t(lang, "provisional");
    time.append(note);
  }
  // The venue's first comma starts a second line: «قاعة ماجيك» / «دار ضباط المهندسين بحلوان».
  const venue = venueLine(lang, event).match(/^([^،,]+)[،,]\s*(.+)$/) ?? [null, venueLine(lang, event)];
  $("#eventVenue").replaceChildren(
    ...venue.slice(1).filter(Boolean).map((part) => {
      const line = document.createElement("span");
      line.textContent = part!;
      return line;
    }),
  );
  const map = $("#eventMap");
  map.hidden = !event.mapUrl;
  if (event.mapUrl) $<HTMLAnchorElement>("#eventMapLink").href = event.mapUrl;
  const replyBy = $("#replyBy");
  replyBy.hidden = !event.rsvpDeadline;
  if (event.rsvpDeadline) replyBy.textContent = t(lang, "replyBy", { date: formatDate(lang, event.rsvpDeadline) });
}

// Opening the envelope: the card rises, the guest has a moment to see the names on it, then
// the page glides slowly down to the story.
function goToStory(delay: number) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const go = () => {
    const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const target = $("#story").getBoundingClientRect().top + scrollY - pad;
    if (reduced) scrollTo(0, target);
    else glideTo(target, Math.min(3000, Math.max(2000, 1500 + Math.abs(target - scrollY))));
  };
  if (reduced || !delay) go();
  else setTimeout(go, delay);
}

function openInvitation() {
  const envelope = $("#open");
  if (envelope.classList.contains("opened")) {
    goToStory(0);
    return;
  }
  envelope.classList.add("opened");
  $("#cover").classList.add("is-opened");
  rememberOpened();
  goToStory(1100);
}

// After a guest has opened the invitation once, the cover offers a shortcut to the details.
const OPENED_KEY = "jy-opened";
function rememberOpened() {
  try {
    localStorage.setItem(OPENED_KEY, "1");
  } catch {
    /* private mode: the shortcut just won't appear */
  }
}
function openedBefore() {
  try {
    return localStorage.getItem(OPENED_KEY) === "1";
  } catch {
    return false;
  }
}

function showInvalid(kind: "invalid" | "error") {
  document.body.classList.remove("is-loading");
  document.body.classList.add("is-invalid");
  $("#invalid").hidden = false;
  const title = $("#invalidTitle");
  const body = $("#invalidBody");
  title.dataset.i18n = kind === "invalid" ? "invalidTitle" : "loadError";
  body.dataset.i18n = kind === "invalid" ? "invalidBody" : "";
  if (kind === "error") delete body.dataset.i18n;
  body.textContent = "";
  $("#retry").hidden = kind !== "error";
  applyLanguage();
}

async function boot() {
  injectArt();
  const saved = sessionStorage.getItem("jy-lang");
  if (saved === "ar" || saved === "en") lang = saved;
  applyLanguage();

  $("#language").addEventListener("click", () => {
    lang = lang === "ar" ? "en" : "ar";
    sessionStorage.setItem("jy-lang", lang);
    applyLanguage();
  });
  $("#open").addEventListener("click", openInvitation);
  $("#openText").addEventListener("click", openInvitation);
  $("#retry").addEventListener("click", () => location.reload());
  document.querySelectorAll("[data-calendar]").forEach((b) => b.addEventListener("click", () => event && downloadIcs(lang, event)));
  $("#skipDetails").addEventListener("click", rememberOpened);

  const token = tokenFromLocation();
  if (!token) return showInvalid("invalid");
  // The link code lives after the #. In-page links (#rsvp, #invitation) replace it as they scroll;
  // put it straight back, so reloading or saving the page keeps the guest's own invitation.
  if (location.hash === `#${token}`)
    addEventListener("hashchange", () => {
      if (location.hash !== `#${token}`) history.replaceState(history.state, "", `${location.pathname}${location.search}#${token}`);
    });

  const result = await loadInvite(token);
  if (!result.ok) return showInvalid(result.kind === "not_found" ? "invalid" : "error");

  const data = result.data;
  displayName = data.invitation.displayName;
  event = data.event;
  if (!saved) lang = data.invitation.language;
  document.body.classList.remove("is-loading");
  rsvp = createRsvp({ token, displayName, existing: data.rsvp, household: data.household ?? [], includedBy: data.includedBy ?? null, getLang: () => lang });
  story = createStory($("#story"));
  progress = createProgress();
  // Phones change height as their toolbars show and hide; only a new width re-fits the envelope.
  addEventListener("resize", () => {
    if (document.documentElement.clientWidth !== fittedWidth) fitEnvelope();
  });
  void document.fonts?.ready.then(fitEnvelope);
  $("#skipDetails").hidden = !openedBefore();
  new IntersectionObserver((entries, obs) => {
    if (entries.some((e) => e.isIntersecting)) {
      rememberOpened();
      obs.disconnect();
    }
  }).observe($("#invitation"));
  applyLanguage();
}

void boot();
