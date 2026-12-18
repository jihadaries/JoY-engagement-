import "@fontsource/noto-naskh-arabic/400.css";
import "@fontsource/noto-naskh-arabic/600.css";
import "@fontsource/cormorant-garamond/500.css";
import "@fontsource/source-serif-4/400.css";
import "./styles.css";
import type { Lang, PublicEventConfig } from "../shared/types";
import { loadInvite, tokenFromLocation } from "./api";
import { injectArt } from "./art";
import { formatDate, t, timeLine, venueLine, type CopyKey } from "./i18n";
import { createRsvp, type RsvpController } from "./rsvp";
import { createStory, type StoryEngine } from "./scroll";

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
document.documentElement.classList.add("js");

let lang: Lang = "ar";
let displayName = "";
let event: PublicEventConfig | null = null;
let rsvp: RsvpController | null = null;
let story: StoryEngine | null = null;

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
  renderEvent();
  rsvp?.render(lang);
  story?.remeasure();
}

function renderEvent() {
  if (!event) return;
  $("#eventTime").textContent = timeLine(lang, event);
  $("#eventVenue").textContent = venueLine(lang, event);
  const map = $("#eventMap");
  map.hidden = !event.mapUrl;
  if (event.mapUrl) $<HTMLAnchorElement>("#eventMapLink").href = event.mapUrl;
  const replyBy = $("#replyBy");
  replyBy.hidden = !event.rsvpDeadline;
  if (event.rsvpDeadline) replyBy.textContent = t(lang, "replyBy", { date: formatDate(lang, event.rsvpDeadline) });
}

function openInvitation() {
  const envelope = $("#open");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (envelope.classList.contains("opened")) {
    $("#story").scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
    return;
  }
  envelope.classList.add("opened");
  setTimeout(() => $("#story").scrollIntoView({ behavior: reduced ? "auto" : "smooth" }), reduced ? 0 : 650);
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

  const token = tokenFromLocation();
  if (!token) return showInvalid("invalid");

  const result = await loadInvite(token);
  if (!result.ok) return showInvalid(result.kind === "not_found" ? "invalid" : "error");

  const data = result.data;
  displayName = data.invitation.displayName;
  event = data.event;
  if (!saved) lang = data.invitation.language;
  document.body.classList.remove("is-loading");
  rsvp = createRsvp({ token, displayName, existing: data.rsvp, getLang: () => lang });
  story = createStory($("#story"));
  applyLanguage();
}

void boot();
