import "./admin.css";
import { toCsv, parseCsv } from "../shared/csv";
import { findDuplicates, type DuplicateFlag } from "../shared/names";
import { headcount, LIMITS } from "../shared/rsvp";
import type { AdminInvitation, PublicEventConfig } from "../shared/types";
import { attendeeRows, download, linkRows, statusOf, summaryRows, whatsappUrl } from "./exports";
import { buildXlsx } from "./xlsx";

// ---------- tiny DOM helper (text only, never innerHTML with data) ----------
type Child = Node | string | number | null | undefined | false;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v as EventListener);
    else if (k === "class") el.className = String(v);
    else if (k in el && typeof v !== "string") (el as any)[k] = v;
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children) if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : String(c));
  return el;
}
const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;

// ---------- API ----------
async function api<T = any>(method: string, path: string, body?: unknown): Promise<{ ok: boolean; status: number; data: T }> {
  const res = await fetch(`/api/admin/${path}`, {
    method,
    headers: { "Content-Type": "application/json", "X-JY-Admin": "1" },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "same-origin",
    cache: "no-store",
  });
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    /* no body */
  }
  return { ok: res.ok, status: res.status, data };
}

// ---------- state ----------
interface Overview {
  email: string;
  config: PublicEventConfig & { updatedAt: string | null; updatedBy: string | null };
  invitations: AdminInvitation[];
  duplicates: DuplicateFlag[];
}
let data: Overview | null = null;
const filters = { side: "all", status: "all", q: "" };

function toast(message: string) {
  const el = $("#toast");
  el.textContent = message;
  el.hidden = false;
  clearTimeout((toast as any).t);
  (toast as any).t = setTimeout(() => (el.hidden = true), 3200);
}

async function load() {
  const res = await api<Overview>("GET", "overview");
  if (!res.ok) {
    $("#app").replaceChildren(
      h("p", { class: "status error" }, res.status === 403 ? "You don't have access to the organizer view. Sign in with an organizer account." : "Couldn't load data. Please reload."),
    );
    return;
  }
  data = res.data;
  data.duplicates = findDuplicates(data.invitations);
  $("#who").textContent = data.email;
  render();
}

// ---------- rendering ----------
const fmtDate = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Cairo" }) : "");
const SIDE_LABEL = { jihad: "Jihad", yasser: "Yasser", both: "Both" };

function visible(): AdminInvitation[] {
  const q = filters.q.trim().toLowerCase();
  return data!.invitations.filter((inv) => {
    if (filters.side !== "all" && inv.hostSide !== filters.side) return false;
    if (filters.status !== "all" && statusOf(inv).toLowerCase() !== filters.status) return false;
    if (q && !`${inv.displayName} ${inv.household ?? ""} ${inv.phone ?? ""}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

function stats(list: AdminInvitation[]) {
  const active = list.filter((i) => i.status === "active");
  const yes = active.filter((i) => i.rsvp?.attendance === "yes");
  const no = active.filter((i) => i.rsvp?.attendance === "no");
  return {
    invited: active.length,
    yes: yes.length,
    no: no.length,
    pending: active.length - yes.length - no.length,
    people: active.reduce((n, i) => n + headcount(i.rsvp), 0),
  };
}

function render() {
  if (!data) return;
  const s = stats(filters.side === "all" ? data.invitations : data.invitations.filter((i) => i.hostSide === filters.side));
  const dupIds = new Set(data.duplicates.flatMap((d) => [d.addedByInvitationId, ...d.matches.map((m) => m.invitationId)]));

  const card = (label: string, value: number, note?: string) => h("div", { class: "stat" }, h("span", { class: "stat-value" }, value), h("span", { class: "stat-label" }, label), note && h("span", { class: "stat-note" }, note));

  const toolbar = h(
    "div",
    { class: "toolbar" },
    h("input", { type: "search", placeholder: "Search name, household, phone", value: filters.q, "aria-label": "Search", oninput: (e: Event) => ((filters.q = (e.target as HTMLInputElement).value), renderTable()) }),
    select("Side", filters.side, [["all", "All sides"], ["jihad", "Jihad's side"], ["yasser", "Yasser's side"], ["both", "Both"]], (v) => ((filters.side = v), render())),
    select("Status", filters.status, [["all", "All statuses"], ["attending", "Attending"], ["declined", "Declined"], ["pending", "Pending"], ["revoked", "Revoked"]], (v) => ((filters.status = v), renderTable())),
    h("span", { class: "spacer" }),
    h("button", { type: "button", onclick: () => guestDialog() }, "Add guest"),
    h("button", { type: "button", onclick: importDialog }, "Import CSV"),
    h("button", { type: "button", onclick: exportDialog }, "Export"),
    h("button", { type: "button", onclick: configDialog }, "Event details"),
  );

  const cfg = data.config;
  const eventNote = h(
    "p",
    { class: "event-note" },
    `Event: Friday 22 January 2027, ${cfg.startTime}${cfg.timeIsFinal ? "" : " (provisional)"} · Venue: ${cfg.venueIsFinal ? cfg.venueEn || cfg.venueAr : "to be confirmed"} · Reply by: ${cfg.rsvpDeadline ?? "none"}`,
  );

  const dupPanel = data.duplicates.length
    ? h(
        "details",
        { class: "dupes", open: true },
        h("summary", {}, `Possibly counted twice (${data.duplicates.length})`),
        h(
          "ul",
          {},
          ...data.duplicates.map((d) =>
            h("li", {}, `“${d.attendeeName}” was added by ${d.addedByName}, and `, d.matches.map((m) => (m.kind === "own_invitation" ? `has their own invitation (${m.name})` : `was also added by ${m.name}`)).join("; "), "."),
          ),
        ),
        h("p", { class: "hint" }, "Nothing is changed automatically. If it's the same person, edit one of the replies to remove them."),
      )
    : null;

  $("#app").replaceChildren(
    h("section", { class: "stats" }, card("Invited", s.invited), card("Attending replies", s.yes), card("Declined", s.no), card("Pending", s.pending), card("People coming", s.people, "expected meals")),
    eventNote,
    dupPanel ?? "",
    toolbar,
    h("div", { id: "tableWrap", class: "table-wrap" }),
    h(
      "section",
      { class: "danger" },
      h("h2", {}, "Delete all guest data"),
      h("p", {}, "Removes every invitation, reply, attendee and word permanently. Event details are kept. Download a final export first."),
      h("button", { type: "button", class: "danger-btn", onclick: deleteAllDialog }, "Delete all guest data…"),
    ),
  );
  renderTable(dupIds);
}

function select(label: string, value: string, options: [string, string][], onChange: (v: string) => void) {
  return h("select", { "aria-label": label, onchange: (e: Event) => onChange((e.target as HTMLSelectElement).value) }, ...options.map(([v, text]) => h("option", { value: v, selected: v === value }, text)));
}

function renderTable(dupIds?: Set<string>) {
  if (!data) return;
  dupIds ??= new Set(data.duplicates.flatMap((d) => [d.addedByInvitationId, ...d.matches.map((m) => m.invitationId)]));
  const list = visible();
  const rows = list.map((inv) => {
    const status = statusOf(inv);
    const people = inv.rsvp?.attendance === "yes" ? inv.rsvp.attendees.filter((a) => a.attending).map((a) => a.name) : [];
    return h(
      "tr",
      { class: inv.status === "revoked" ? "revoked" : "" },
      h("td", {}, h("strong", {}, inv.displayName), inv.household && h("div", { class: "sub" }, inv.household), dupIds!.has(inv.id) && h("div", { class: "flag" }, "Check: possible duplicate")),
      h("td", {}, SIDE_LABEL[inv.hostSide], h("div", { class: "sub" }, inv.language === "ar" ? "Arabic" : "English")),
      h(
        "td",
        {},
        h("span", { class: `pill ${status.toLowerCase()}` }, status === "Attending" ? `Attending · ${headcount(inv.rsvp)}` : status),
        people.length > 0 && h("div", { class: "sub" }, people.join(", ")),
        inv.rsvp?.attendance === "yes" && !inv.rsvp.attendees[0]?.attending && h("div", { class: "sub" }, "Main guest not attending"),
        inv.rsvp?.source === "organizer" && h("div", { class: "sub" }, `Entered by ${inv.rsvp.updatedBy ?? "organizer"}`),
      ),
      h("td", { class: "sub" }, fmtDate(inv.rsvp?.updatedAt)),
      h(
        "td",
        {},
        h(
          "div",
          { class: "actions" },
          inv.link ? h("button", { type: "button", onclick: () => copyLink(inv) }, "Copy link") : h("span", { class: "sub" }, "Link unavailable: use More… → Issue new link"),
          inv.status === "active" && inv.link && h("a", { class: "button", href: whatsappUrl(inv), target: "_blank", rel: "noopener noreferrer" }, "WhatsApp"),
          h("button", { type: "button", onclick: () => rsvpDialog(inv) }, inv.rsvp ? "Edit reply" : "Add reply"),
          h("button", { type: "button", onclick: () => guestDialog(inv) }, "More…"),
        ),
      ),
    );
  });
  $("#tableWrap").replaceChildren(
    list.length
      ? h("table", {}, h("thead", {}, h("tr", {}, h("th", {}, "Guest"), h("th", {}, "Side"), h("th", {}, "Reply"), h("th", {}, "Updated (Cairo)"), h("th", {}, h("span", { class: "sr-only" }, "Actions")))), h("tbody", {}, ...rows))
      : h("p", { class: "status" }, data.invitations.length ? "No guests match these filters." : "No guests yet. Add one or import a CSV."),
  );
}

async function copyLink(inv: AdminInvitation) {
  try {
    await navigator.clipboard.writeText(inv.link);
    toast(`Link for ${inv.displayName} copied`);
  } catch {
    prompt("Copy this link:", inv.link);
  }
}

// ---------- dialogs ----------
function openDialog(title: string, body: Node[], actions: { label: string; primary?: boolean; danger?: boolean; onClick: () => Promise<boolean | void> | boolean | void }[]) {
  const dialog = $<HTMLDialogElement>("#dialog");
  const error = h("p", { class: "dialog-error", role: "alert", hidden: true });
  const buttons = actions.map((a) =>
    h(
      "button",
      {
        type: "button",
        class: a.primary ? "primary" : a.danger ? "danger-btn" : "",
        onclick: async (e: Event) => {
          const btn = e.currentTarget as HTMLButtonElement;
          btn.disabled = true;
          error.hidden = true;
          try {
            const keepOpen = await a.onClick();
            if (keepOpen !== true) dialog.close();
          } catch (err) {
            error.textContent = err instanceof Error ? err.message : String(err);
            error.hidden = false;
          } finally {
            btn.disabled = false;
          }
        },
      },
      a.label,
    ),
  );
  $("#dialogForm").replaceChildren(
    h("h2", {}, title),
    ...body,
    error,
    h("div", { class: "dialog-actions" }, h("button", { type: "button", onclick: () => dialog.close() }, "Cancel"), ...buttons),
  );
  dialog.showModal();
}

function labelled(label: string, input: HTMLElement, hint?: string) {
  return h("label", { class: "field" }, h("span", {}, label), input, hint && h("small", {}, hint));
}

function guestDialog(inv?: AdminInvitation) {
  const name = h("input", { type: "text", value: inv?.displayName ?? "", required: true, maxlength: 80, dir: "auto" });
  const lang = select("Language", inv?.language ?? "ar", [["ar", "Arabic"], ["en", "English"]], () => {});
  const side = select("Side", inv?.hostSide ?? "both", [["jihad", "Jihad's side"], ["yasser", "Yasser's side"], ["both", "Both"]], () => {});
  const household = h("input", { type: "text", value: inv?.household ?? "", maxlength: 80, dir: "auto" });
  const phone = h("input", { type: "tel", value: inv?.phone ? `+${inv.phone}` : "", placeholder: "+20 10…" });
  const notes = h("input", { type: "text", value: inv?.notes ?? "", maxlength: 300, dir: "auto" });
  const fields = () => ({ displayName: name.value, language: lang.value, hostSide: side.value, household: household.value, phone: phone.value, notes: notes.value });
  const failure = (res: { data: any }) => {
    const errs = res.data?.detail?.fieldErrors ?? {};
    throw new Error(Object.keys(errs).length ? `Please check: ${Object.keys(errs).join(", ")}` : "Couldn't save. Please try again.");
  };
  const body = [
    labelled("Name shown on the invitation", name),
    labelled("Invitation language", lang),
    labelled("Host side", side),
    labelled("Household (optional, only you see it)", household, "Used to group family members in your lists."),
    labelled("WhatsApp number (optional)", phone, "International format, e.g. +20 10 1234 5678. Egyptian 01… numbers are converted automatically."),
    labelled("Private notes (optional)", notes),
  ];
  if (!inv) {
    return openDialog("Add guest", body, [
      {
        label: "Add guest",
        primary: true,
        onClick: async () => {
          const res = await api("POST", "invitations", fields());
          if (!res.ok) failure(res);
          toast("Guest added");
          await load();
        },
      },
    ]);
  }
  openDialog(`Guest: ${inv.displayName}`, [...body, h("p", { class: "hint" }, inv.link ? `Link: ${inv.link}` : "This link can't be shown (the link key was changed). Issue a new link and send it.")], [
    {
      label: inv.status === "active" ? "Revoke link" : "Restore link",
      onClick: async () => {
        if (inv.status === "active" && !confirm(`Revoke ${inv.displayName}'s link? It will stop working until restored.`)) return true;
        const res = await api("PATCH", `invitations/${inv.id}`, { ...fields(), status: inv.status === "active" ? "revoked" : "active" });
        if (!res.ok) failure(res);
        await load();
      },
    },
    {
      label: "Issue new link",
      onClick: async () => {
        if (!confirm(`Create a new link for ${inv.displayName}? The old link stops working immediately; their reply is kept.`)) return true;
        const res = await api("POST", `invitations/${inv.id}/new-link`, {});
        if (!res.ok) throw new Error("Couldn't create a new link.");
        toast("New link created. Remember to send it.");
        await load();
      },
    },
    {
      label: "Save",
      primary: true,
      onClick: async () => {
        const res = await api("PATCH", `invitations/${inv.id}`, { ...fields(), status: inv.status });
        if (!res.ok) failure(res);
        toast("Saved");
        await load();
      },
    },
  ]);
}

function rsvpDialog(inv: AdminInvitation) {
  let attendance: "yes" | "no" | "" = inv.rsvp?.attendance ?? "";
  type P = { name: string; attending: boolean; y: string; j: string; primary: boolean };
  let people: P[] =
    inv.rsvp?.attendance === "yes"
      ? inv.rsvp.attendees.map((a) => ({ name: a.name, attending: a.attending, y: a.wordForYasser ?? "", j: a.wordForJihad ?? "", primary: a.isPrimary }))
      : [{ name: inv.displayName, attending: true, y: "", j: "", primary: true }];
  const requestId = crypto.randomUUID();
  const list = h("div", { class: "people" });
  const radios = h(
    "div",
    { class: "radios" },
    ...(["yes", "no"] as const).map((v) =>
      h("label", {}, h("input", { type: "radio", name: "att", value: v, checked: attendance === v, onchange: () => ((attendance = v), draw()) }), v === "yes" ? " Attending" : " Not attending"),
    ),
  );
  function draw() {
    list.replaceChildren();
    if (attendance !== "yes") return;
    people.forEach((p, i) => {
      const row = h(
        "fieldset",
        { class: "person-edit" },
        h("legend", {}, p.primary ? `${inv.displayName} (main guest)` : `Additional person ${i}`),
        !p.primary && labelled("Name", h("input", { type: "text", value: p.name, dir: "auto", maxlength: LIMITS.nameMax, oninput: (e: Event) => (p.name = (e.target as HTMLInputElement).value) })),
        p.primary && h("label", { class: "check" }, h("input", { type: "checkbox", checked: p.attending, onchange: (e: Event) => ((p.attending = (e.target as HTMLInputElement).checked), draw()) }), " Attending in person"),
        (!p.primary || p.attending) && labelled("Word for Yasser", h("input", { type: "text", value: p.y, dir: "auto", maxlength: LIMITS.wordMax, oninput: (e: Event) => (p.y = (e.target as HTMLInputElement).value) })),
        (!p.primary || p.attending) && labelled("Word for Jihad", h("input", { type: "text", value: p.j, dir: "auto", maxlength: LIMITS.wordMax, oninput: (e: Event) => (p.j = (e.target as HTMLInputElement).value) })),
        !p.primary && h("button", { type: "button", onclick: () => (people.splice(i, 1), draw()) }, "Remove"),
      );
      list.append(row);
    });
    list.append(h("button", { type: "button", onclick: () => (people.push({ name: "", attending: true, y: "", j: "", primary: false }), draw()) }, "Add another person"));
  }
  draw();
  const actions: Parameters<typeof openDialog>[2] = [];
  if (inv.rsvp)
    actions.push({
      label: "Clear reply",
      danger: true,
      onClick: async () => {
        if (!confirm(`Clear ${inv.displayName}'s reply? They will show as pending.`)) return true;
        const res = await api("DELETE", `invitations/${inv.id}/rsvp`);
        if (!res.ok) throw new Error("Couldn't clear the reply.");
        await load();
      },
    });
  actions.push({
    label: "Save reply",
    primary: true,
    onClick: async () => {
      if (!attendance) throw new Error("Choose attending or not attending.");
      const res = await api("PUT", `invitations/${inv.id}/rsvp`, {
        requestId,
        expectedVersion: inv.rsvp?.version ?? 0,
        attendance,
        attendees: attendance === "yes" ? people.map((p) => ({ name: p.name, attending: p.attending, wordForYasser: p.y, wordForJihad: p.j })) : [],
      });
      if (res.status === 409) throw new Error("This reply changed while you were editing. Close and reopen it to see the latest version.");
      if (!res.ok) {
        const d = res.data?.detail;
        throw new Error(d?.formError === "nobody_attending" ? "At least one person must be attending, or choose not attending." : d?.fieldErrors ? "Every additional person needs a name." : "Couldn't save.");
      }
      toast("Reply saved");
      await load();
    },
  });
  openDialog(`Reply: ${inv.displayName}`, [h("p", { class: "hint" }, "Use this to correct a reply or record one received by phone. Changes are logged with your email."), radios, list], actions);
}

function importDialog() {
  const file = h("input", { type: "file", accept: ".csv,text/csv" });
  const preview = h("div", { class: "import-preview" });
  let rows: Record<string, string>[] = [];
  const HEADERS: Record<string, string> = {
    display_name: "displayName",
    name: "displayName",
    "الاسم": "displayName",
    language: "language",
    lang: "language",
    "اللغة": "language",
    host_side: "hostSide",
    side: "hostSide",
    "الطرف": "hostSide",
    household: "household",
    "العائلة": "household",
    phone: "phone",
    whatsapp: "phone",
    "الهاتف": "phone",
    notes: "notes",
    "ملاحظات": "notes",
  };
  file.addEventListener("change", async () => {
    const text = await file.files![0].text();
    const table = parseCsv(text);
    const header = (table[0] ?? []).map((c) => HEADERS[c.trim().toLowerCase().replace(/\s+/g, "_")] ?? "");
    if (!header.includes("displayName")) {
      preview.replaceChildren(h("p", { class: "dialog-error" }, "The first row must contain a 'display_name' column. Use “Download template” for the expected layout."));
      rows = [];
      return;
    }
    rows = table.slice(1).map((r) => Object.fromEntries(header.map((key, i) => [key, r[i] ?? ""]).filter(([k]) => k)));
    const res = await api("POST", "import", { rows, dryRun: true });
    if (!res.ok && !res.data?.results) {
      preview.replaceChildren(h("p", { class: "dialog-error" }, "Couldn't check the file."));
      return;
    }
    const results: any[] = res.data.results;
    const bad = results.filter((r) => !r.ok);
    const warn = results.filter((r) => r.ok && r.warnings.length);
    preview.replaceChildren(
      h("p", {}, `${results.length} rows · ${bad.length} with errors · ${warn.length} warnings`),
      h(
        "ul",
        {},
        ...bad.map((r) => h("li", { class: "dialog-error" }, `Row ${r.index + 2}: ${Object.entries(r.errors).map(([k, v]) => `${k} ${v}`).join(", ")}`)),
        ...warn.map((r) => h("li", {}, `Row ${r.index + 2} (${r.value.displayName}): ${r.warnings.map((w: string) => (w === "already_invited" ? "already invited" : "appears twice in this file")).join(", ")}`)),
      ),
    );
  });
  openDialog(
    "Import guests from CSV",
    [
      h("p", { class: "hint" }, "Columns: display_name, language (ar/en), host_side (jihad/yasser/both), household, phone, notes. One row per person. Nothing is sent to guests."),
      h("button", { type: "button", onclick: () => download("guest-import-template.csv", toCsv(IMPORT_TEMPLATE), "text/csv;charset=utf-8") }, "Download template"),
      file,
      preview,
    ],
    [
      {
        label: "Import",
        primary: true,
        onClick: async () => {
          if (!rows.length) throw new Error("Choose a CSV file first.");
          const res = await api("POST", "import", { rows });
          if (!res.ok) throw new Error("Some rows have errors. Fix them in the file and try again.");
          toast(`${res.data.created} guests imported`);
          await load();
        },
      },
    ],
  );
}

// Fictional example rows; same as guides/guest-import-template.csv.
const IMPORT_TEMPLATE = [
  ["display_name", "language", "host_side", "household", "phone", "notes"],
  ["نور", "ar", "jihad", "عائلة نور", "01000000001", ""],
  ["Alex", "en", "yasser", "", "", "Colleague"],
  ["سارة", "ar", "both", "بيت سارة وعمر", "01000000003", ""],
  ["عمر", "ar", "both", "بيت سارة وعمر", "01000000004", ""],
];

function exportDialog() {
  const all = data!.invitations;
  const dupIds = new Set(data!.duplicates.flatMap((d) => [d.addedByInvitationId, ...d.matches.map((m) => m.invitationId)]));
  const stamp = new Date().toISOString().slice(0, 10);
  const xlsx = () =>
    download(
      `jy-rsvp-${stamp}.xlsx`,
      buildXlsx([
        { name: "Attendees", rows: attendeeRows(all) },
        { name: "All invitations", rows: summaryRows(all, dupIds) },
      ]) as BlobPart,
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
  const csv = (name: string, rows: (string | number)[][]) => download(`${name}-${stamp}.csv`, toCsv(rows), "text/csv;charset=utf-8");
  openDialog(
    "Export",
    [
      h("p", { class: "hint" }, "Exports include private answers. Store them somewhere safe."),
      h(
        "div",
        { class: "export-list" },
        h("button", { type: "button", onclick: xlsx }, "Excel workbook (attendees + all invitations)"),
        h("button", { type: "button", onclick: () => csv("jy-attendees", attendeeRows(all)) }, "Attendees CSV (one row per person coming, with words)"),
        h("button", { type: "button", onclick: () => csv("jy-invitations", summaryRows(all, dupIds)) }, "All invitations CSV (attending, declined, pending)"),
        h("button", { type: "button", onclick: () => csv("jy-whatsapp-links", linkRows(all)) }, "WhatsApp links CSV (name, phone, link, message)"),
      ),
    ],
    [],
  );
}

function configDialog() {
  const c = data!.config;
  const time = h("input", { type: "time", value: c.startTime, required: true });
  const timeFinal = h("input", { type: "checkbox", checked: c.timeIsFinal });
  const venueAr = h("input", { type: "text", value: c.venueAr ?? "", dir: "rtl", maxlength: 200 });
  const venueEn = h("input", { type: "text", value: c.venueEn ?? "", maxlength: 200 });
  const venueFinal = h("input", { type: "checkbox", checked: c.venueIsFinal });
  const map = h("input", { type: "url", value: c.mapUrl ?? "", placeholder: "https://maps.app.goo.gl/…" });
  const deadline = h("input", { type: "date", value: c.rsvpDeadline ?? "" });
  openDialog(
    "Event details",
    [
      h("p", { class: "hint" }, "Guests see the time as provisional and the venue as 'to be confirmed' until you tick the boxes below. The map link is only shown with a confirmed venue. In the venue, the first comma starts a second line on the guest page."),
      labelled("Start time (Cairo)", time),
      h("label", { class: "check" }, timeFinal, " Time is final"),
      labelled("Venue (Arabic)", venueAr),
      labelled("Venue (English)", venueEn),
      h("label", { class: "check" }, venueFinal, " Venue is confirmed"),
      labelled("Map link", map),
      labelled("Reply by", deadline, "Shown to guests. Late replies are still accepted."),
      h("p", { class: "hint" }, c.updatedAt ? `Last changed ${fmtDate(c.updatedAt)} by ${c.updatedBy}` : ""),
    ],
    [
      {
        label: "Save",
        primary: true,
        onClick: async () => {
          const res = await api("PUT", "config", {
            startTime: time.value,
            timeIsFinal: timeFinal.checked,
            venueAr: venueAr.value,
            venueEn: venueEn.value,
            venueIsFinal: venueFinal.checked,
            mapUrl: map.value,
            rsvpDeadline: deadline.value,
          });
          if (!res.ok) throw new Error(res.data?.detail?.field === "mapUrl" ? "The map link must start with https://" : "Please check the values.");
          toast("Event details saved");
          await load();
        },
      },
    ],
  );
}

function deleteAllDialog() {
  const phrase = "DELETE ALL GUEST DATA";
  const input = h("input", { type: "text", autocomplete: "off" });
  openDialog(
    "Delete all guest data",
    [h("p", {}, "This permanently removes every invitation, reply and word. All guest links stop working. It cannot be undone."), labelled(`Type ${phrase} to confirm`, input)],
    [
      {
        label: "Delete everything",
        danger: true,
        onClick: async () => {
          if (input.value.trim() !== phrase) throw new Error(`Type ${phrase} exactly.`);
          const res = await api("POST", "delete-all", { confirm: phrase });
          if (!res.ok) throw new Error("Couldn't delete.");
          toast("All guest data deleted");
          await load();
        },
      },
    ],
  );
}

void load();
