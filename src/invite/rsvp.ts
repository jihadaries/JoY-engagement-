// The RSVP form. State lives here, outside the DOM, so switching language only re-renders labels
// and never loses what the guest typed.
import { checkWord, headcount, LIMITS, validateRsvp, type FieldError, type RsvpRecord } from "../shared/rsvp";
import type { HouseholdMember, Lang } from "../shared/types";
import { submitRsvp, warmUp } from "./api";
import { digits, listNames, t, type CopyKey } from "./i18n";

interface Person {
  key: number;
  name: string;
  attending: boolean;
  word: string;
  /** Whether the guest has typed in the word field yet: no feedback before that. */
  wordTyped: boolean;
  primary: boolean;
  /** A household member picked from the list: their Guest ID. Their name is fixed. */
  guestId: string | null;
}

interface State {
  attendance: "" | "yes" | "no";
  people: Person[];
  submitted: boolean;
  version: number;
  saving: boolean;
  /** Saving has taken more than a few seconds: say so, so nobody gives up or taps again. */
  slow: boolean;
  formError: CopyKey | null;
  fieldErrors: Record<string, FieldError>;
  requestId: string | null;
  household: HouseholdMember[];
}

export interface RsvpController {
  render(lang: Lang): void;
}

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;

export function createRsvp(opts: {
  token: string;
  displayName: string;
  existing: RsvpRecord | null;
  household: HouseholdMember[];
  includedBy: string | null;
  getLang: () => Lang;
}): RsvpController {
  let nextKey = 1;
  const primary = (): Person => ({ key: nextKey++, name: opts.displayName, attending: true, word: "", wordTyped: false, primary: true, guestId: null });

  const state: State = {
    attendance: "",
    people: [primary()],
    submitted: false,
    version: 0,
    saving: false,
    slow: false,
    formError: null,
    fieldErrors: {},
    requestId: null,
    household: opts.household,
  };
  loadRecord(opts.existing);

  function loadRecord(r: RsvpRecord | null) {
    if (!r) return;
    state.attendance = r.attendance;
    state.version = r.version;
    state.submitted = true;
    if (r.attendance === "yes" && r.attendees.length) {
      state.people = r.attendees.map((a) => ({
        key: nextKey++,
        name: a.isPrimary ? opts.displayName : a.name,
        attending: a.attending,
        word: a.word ?? "",
        wordTyped: false,
        primary: a.isPrimary,
        guestId: a.guestId ?? null,
      }));
      if (!state.people[0]?.primary) state.people.unshift(primary());
    } else {
      state.people = [primary()];
    }
  }

  const form = $<HTMLFormElement>("#rsvpForm");
  const peopleRoot = $("#people");

  // Any change invalidates a pending retry id: an edited form is a new submission.
  const touched = () => {
    state.requestId = null;
  };

  form.querySelectorAll<HTMLInputElement>("[name=attendance]").forEach((radio) =>
    radio.addEventListener("change", () => {
      state.attendance = radio.value as "yes" | "no";
      state.formError = null;
      warmUp();
      touched();
      render();
    }),
  );
  $("#add").addEventListener("click", () => {
    if (state.people.length >= LIMITS.peopleMax) return;
    state.people.push({ key: nextKey++, name: "", attending: true, word: "", wordTyped: false, primary: false, guestId: null });
    touched();
    renderPeople();
    peopleRoot.querySelector<HTMLInputElement>(`#p${state.people.at(-1)!.key}-name`)?.focus();
  });
  $("#edit").addEventListener("click", () => {
    state.submitted = false;
    render();
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    void submit();
  });

  function lang() {
    return opts.getLang();
  }

  function errorText(err: FieldError): CopyKey {
    if (err === "name_required") return "errName";
    if (err === "word_letter") return "errWordLetter";
    if (err === "word_multiple") return "errWordMultiple";
    // "word_not_arabic" is the name an earlier version of the sheet's script gives it.
    if (err === "word_chars" || (err as string) === "word_not_arabic") return "errWordChars";
    return "errLong";
  }

  /** The added person's name. */
  function nameField(person: Person, index: number): HTMLElement[] {
    const L = lang();
    const id = `p${person.key}-name`;
    const label = document.createElement("label");
    label.htmlFor = id;
    label.textContent = t(L, "guestName");
    const input = document.createElement("input");
    input.id = id;
    input.type = "text";
    input.dir = "auto";
    input.value = person.name;
    input.autocomplete = "name";
    input.placeholder = t(L, "namePlaceholder");
    input.maxLength = LIMITS.nameMax;
    input.required = true;
    const key = `${index}.name`;
    input.addEventListener("input", () => {
      person.name = input.value;
      touched();
      renderCount();
      // Clear this field's error as soon as the guest edits it (without re-rendering, to keep focus).
      if (state.fieldErrors[key]) {
        delete state.fieldErrors[key];
        input.removeAttribute("aria-invalid");
        input.removeAttribute("aria-describedby");
        document.getElementById(`${id}-error`)?.remove();
      }
    });
    const err = state.fieldErrors[key];
    const out: HTMLElement[] = [label, input];
    if (err) {
      const msg = document.createElement("p");
      msg.className = "field-error";
      msg.id = `${id}-error`;
      msg.textContent = t(L, errorText(err));
      input.setAttribute("aria-invalid", "true");
      input.setAttribute("aria-describedby", msg.id);
      out.push(msg);
    }
    return out;
  }

  /**
   * The surprise word, checked as the guest types: an error or a word of thanks right under it.
   * Nothing shows before they start typing. The same check runs again on submit and in the sheet.
   */
  function wordField(person: Person, index: number): HTMLElement[] {
    const id = `p${person.key}-word`;
    const key = `${index}.word`;
    const L = lang();
    const label = document.createElement("label");
    label.htmlFor = id;
    label.textContent = t(L, "wordLabel");
    const input = document.createElement("input");
    input.id = id;
    input.type = "text";
    input.className = "word-input";
    // Arabic words on the Arabic page; on the English page the field follows what is typed.
    input.dir = L === "ar" ? "rtl" : "auto";
    input.lang = L;
    input.value = person.word;
    input.autocomplete = "off";
    input.spellcheck = false;
    input.setAttribute("autocapitalize", "off");
    input.setAttribute("enterkeyhint", "done");
    input.placeholder = t(L, "wordPlaceholder");
    input.maxLength = LIMITS.wordMax;
    const feedback = document.createElement("p");
    feedback.id = `${id}-feedback`;
    feedback.className = "word-feedback";
    feedback.setAttribute("aria-live", "polite");
    input.setAttribute("aria-describedby", feedback.id);

    const show = () => {
      // Re-checked on every render too, so removing someone above doesn't hide this person's error.
      const live = person.wordTyped ? checkWord(person.word) : null;
      const err = state.fieldErrors[key] ?? (live && !live.ok ? live.error : undefined);
      const ok = !err && person.wordTyped && person.word.trim() !== "";
      feedback.textContent = err ? t(L, errorText(err)) : ok ? t(L, "wordOk") : "";
      feedback.classList.toggle("is-error", !!err);
      feedback.classList.toggle("is-ok", ok);
      input.classList.toggle("is-valid", ok);
      if (err) input.setAttribute("aria-invalid", "true");
      else input.removeAttribute("aria-invalid");
    };
    input.addEventListener("input", () => {
      person.word = input.value;
      person.wordTyped = true;
      touched();
      const checked = checkWord(input.value);
      if (checked.ok) delete state.fieldErrors[key];
      else state.fieldErrors[key] = checked.error;
      show();
    });
    show();
    return [label, input, feedback];
  }

  function renderPeople() {
    const L = lang();
    peopleRoot.replaceChildren();
    state.people.forEach((person, index) => {
      const card = document.createElement("section");
      card.className = "person";
      card.setAttribute("aria-label", person.primary ? opts.displayName : person.guestId ? person.name : `${t(L, "guest")} ${digits(L, index)}`);
      const head = document.createElement("div");
      head.className = "person-head";
      const title = document.createElement("strong");
      // The invited guest's own name, and a household member's, are fixed by the sheet: a heading, not a field.
      title.textContent = person.primary ? opts.displayName : person.guestId ? person.name : t(L, "guest");
      head.append(title);
      if (!person.primary) {
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "remove";
        remove.textContent = t(L, "remove");
        remove.setAttribute("aria-label", `${t(L, "remove")} ${person.name || t(L, "guest")}`);
        remove.addEventListener("click", () => {
          state.people.splice(index, 1);
          state.fieldErrors = {};
          touched();
          renderPeople();
          $("#add").focus();
        });
        head.append(remove);
      }
      card.append(head);
      if (!person.primary && !person.guestId) card.append(...nameField(person, index));

      if (person.primary) {
        // A guest may answer for others without attending themselves.
        const sw = document.createElement("label");
        sw.className = "self-switch";
        const box = document.createElement("input");
        box.type = "checkbox";
        box.setAttribute("role", "switch");
        box.checked = person.attending;
        box.addEventListener("change", () => {
          person.attending = box.checked;
          state.formError = null;
          touched();
          renderPeople();
          peopleRoot.querySelector<HTMLInputElement>(".self-switch input")?.focus();
        });
        const text = document.createElement("span");
        text.textContent = t(L, "selfAttending");
        sw.append(box, text);
        card.append(sw);
        if (!person.attending) {
          const hint = document.createElement("p");
          hint.className = "self-hint";
          hint.textContent = t(L, "selfNotAttending");
          card.append(hint);
        }
      }
      if (!person.primary || person.attending) card.append(...wordField(person, index));
      peopleRoot.append(card);
    });
    $<HTMLButtonElement>("#add").hidden = state.people.length >= LIMITS.peopleMax;
    renderHousehold();
    renderCount();
  }

  /**
   * The guest's household as buttons: tap a name to include them, tap again to take them out.
   * Someone who replied themselves, or is with another relative, can't be picked.
   */
  function renderHousehold() {
    const L = lang();
    const root = $("#householdMembers");
    root.replaceChildren();
    $("#household").hidden = state.household.length === 0;
    for (const m of state.household) {
      const included = state.people.some((p) => p.guestId === m.id);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "member";
      const name = document.createElement("span");
      name.className = "member-name";
      name.textContent = m.name;
      button.append(name);
      const taken = !included && m.state !== "open";
      if (taken) {
        button.disabled = true;
        const note = document.createElement("span");
        note.className = "member-state";
        note.textContent = m.state === "replied" ? t(L, "memberReplied") : t(L, "memberWith", { name: m.withName ?? "" });
        button.append(note);
      } else {
        button.setAttribute("aria-pressed", String(included));
        button.addEventListener("click", () => {
          const at = state.people.findIndex((p) => p.guestId === m.id);
          if (at >= 0) {
            state.people.splice(at, 1);
            state.fieldErrors = {};
          } else {
            if (state.people.length >= LIMITS.peopleMax) return;
            state.people.push({ key: nextKey++, name: m.name, attending: true, word: "", wordTyped: false, primary: false, guestId: m.id });
          }
          touched();
          renderPeople();
          root.querySelector<HTMLButtonElement>(`[data-id="${m.id}"]`)?.focus();
        });
      }
      button.dataset.id = m.id;
      root.append(button);
    }
  }

  /** Household names by Guest ID, for checking the reply before it is sent. */
  const members = () => new Map(state.household.map((m) => [m.id, m.name]));

  function attendingCount() {
    return state.people.filter((p) => p.attending).length;
  }
  function renderCount() {
    $("#guestCount").textContent = t(lang(), "count", { n: digits(lang(), attendingCount()) });
    renderSubmitLabel();
  }
  /** "تأكيد الرد (٢)": the headcount on the button catches a forgotten person before sending. */
  function renderSubmitLabel(L = lang()) {
    const n = state.attendance === "yes" ? attendingCount() : 0;
    $("#submitLabel").textContent = state.saving ? t(L, state.slow ? "submittingSlow" : "submitting") : n > 0 ? `${t(L, "submit")} (${digits(L, n)})` : t(L, "submit");
  }

  function render(newLang?: Lang) {
    const L = newLang ?? lang();
    // A relative included this guest; shown until the guest replies themselves.
    const note = $("#includedNote");
    note.hidden = !opts.includedBy || state.version > 0;
    note.textContent = opts.includedBy ? t(L, "includedNote", { name: opts.includedBy }) : "";
    form.querySelectorAll<HTMLInputElement>("[name=attendance]").forEach((r) => (r.checked = r.value === state.attendance));
    const attending = $("#attending");
    attending.hidden = state.attendance !== "yes";
    if (state.attendance === "yes") renderPeople();
    else peopleRoot.replaceChildren();

    const error = $("#formError");
    error.hidden = !state.formError;
    error.textContent = state.formError ? t(L, state.formError) : "";

    const submitBtn = $<HTMLButtonElement>("#submit");
    submitBtn.disabled = state.saving;
    submitBtn.setAttribute("aria-busy", String(state.saving));
    renderSubmitLabel(L);
    const hint = $("#submitHint");
    hint.hidden = !(state.saving && state.slow);
    hint.textContent = t(L, "submitSlowHint");

    form.hidden = state.submitted;
    const confirmation = $("#confirmation");
    confirmation.hidden = !state.submitted;
    $("#confirmationMessage").textContent = t(L, state.attendance === "yes" ? "confirmedYes" : "confirmedNo");
    const coming = state.attendance === "yes" ? state.people.filter((p) => p.attending).map((p) => p.name.trim()) : [];
    $("#confirmationNames").textContent = coming.length ? t(L, "joining", { names: listNames(L, coming) }) : "";
    $("#confirmationCount").textContent =
      state.attendance === "yes" ? t(L, "count", { n: digits(L, headcount({ attendance: "yes", attendees: state.people })) }) : "";
    $("#confirmCalendar").hidden = state.attendance !== "yes";
  }

  async function submit() {
    if (state.saving) return;
    const L = lang();
    if (!state.attendance) {
      state.formError = "errChoose";
      render();
      return;
    }
    const attendees = state.people.map((p) => ({ name: p.name, attending: p.attending, word: p.word, ...(p.guestId ? { guestId: p.guestId } : {}) }));
    const check = validateRsvp({ attendance: state.attendance, attendees }, opts.displayName, members());
    state.fieldErrors = check.fieldErrors;
    state.formError = check.formError === "nobody_attending" ? "errNobody" : check.formError === "attendance_required" ? "errChoose" : null;
    if (!check.ok) {
      render();
      peopleRoot.querySelector<HTMLInputElement>("[aria-invalid=true]")?.focus();
      return;
    }

    state.saving = true;
    state.requestId ??= crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    render();
    const slowTimer = setTimeout(() => {
      state.slow = true;
      render();
    }, 4000);
    const result = await submitRsvp({
      token: opts.token,
      requestId: state.requestId,
      expectedVersion: state.version,
      attendance: state.attendance,
      attendees: state.attendance === "yes" ? attendees : [],
    });
    clearTimeout(slowTimer);
    state.saving = false;
    state.slow = false;

    if (result.data?.household) state.household = result.data.household;
    if (result.ok) {
      loadRecord(result.data.rsvp);
      state.requestId = null;
      state.formError = null;
      state.fieldErrors = {};
      render();
      $("#confirmation").focus({ preventScroll: true });
      $("#confirmation").scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (result.kind === "conflict") {
      // Another device saved first: show the latest saved answer for review.
      loadRecord(result.data?.rsvp ?? null);
      state.submitted = false;
      state.requestId = null;
      state.formError = "errConflict";
    } else if (result.kind === "invalid") {
      state.fieldErrors = result.data?.detail?.fieldErrors ?? {};
      state.formError = result.data?.detail?.formError === "nobody_attending" ? "errNobody" : null;
    } else if (result.kind === "not_found") {
      // The link was revoked or replaced while the page was open.
      state.formError = "invalidBody";
    } else if (result.kind === "rate_limited") {
      state.formError = "errBusy";
    } else {
      // Network failure: everything stays as typed and the same request id is reused on retry.
      state.formError = "errNetwork";
    }
    render(L);
  }

  render();
  return { render };
}
