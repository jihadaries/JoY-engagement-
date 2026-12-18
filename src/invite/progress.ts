// A thin vine-coloured line under the top bar shows how far through the invitation the guest is,
// and a quiet "scroll to continue" hint appears at the start of the story until they reach the
// first chapter. Both are decorative (aria-hidden) and cost one rAF per scroll.
export function createProgress() {
  const story = document.getElementById("story")!;
  const rsvp = document.getElementById("rsvp")!;
  const firstChapter = story.querySelector<HTMLElement>('.chapter[data-phase="1"]')!;

  const bar = document.createElement("div");
  bar.className = "progress";
  bar.setAttribute("aria-hidden", "true");
  bar.append(document.createElement("span"));

  const hint = document.createElement("div");
  hint.className = "scroll-hint";
  hint.setAttribute("aria-hidden", "true");
  hint.innerHTML = '<span data-i18n="scrollHint"></span><span class="arrow">↓</span>';

  document.body.append(bar, hint);

  // Page-relative top (offsetTop is relative to the nearest positioned ancestor, not the page).
  const top = (el: HTMLElement) => el.getBoundingClientRect().top + scrollY;

  let hintDone = false;
  let queued = false;
  const update = () => {
    queued = false;
    const y = scrollY;
    const vh = innerHeight;
    const storyTop = top(story);
    const chapterTop = top(firstChapter);
    const start = storyTop - vh * 0.4;
    const end = top(rsvp) + rsvp.offsetHeight - vh;
    const p = Math.min(1, Math.max(0, (y - start) / Math.max(1, end - start)));
    bar.style.setProperty("--p", String(p));
    bar.classList.toggle("is-visible", y > storyTop - vh * 0.5);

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
  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", schedule);
  update();
  return { update: schedule };
}
