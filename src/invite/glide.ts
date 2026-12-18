// A slow, eased scroll for the moment after the envelope opens. The browser's own smooth scroll
// is quick and its speed can't be set; this one takes about two to three seconds and eases in
// and out. Any touch, wheel, key or pointer press from the guest stops it at once.
const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

export function glideTo(targetY: number, duration: number): void {
  const root = document.documentElement;
  const startY = scrollY;
  const distance = targetY - startY;
  if (Math.abs(distance) < 2) return;
  // CSS smooth scrolling would smooth every step again, so it is paused while gliding.
  const previous = root.style.scrollBehavior;
  root.style.scrollBehavior = "auto";
  const interrupts = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
  let frame = 0;
  const finish = () => {
    cancelAnimationFrame(frame);
    interrupts.forEach((type) => removeEventListener(type, finish));
    root.style.scrollBehavior = previous;
  };
  interrupts.forEach((type) => addEventListener(type, finish, { passive: true }));
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / duration);
    scrollTo(0, startY + distance * easeInOutSine(t));
    if (t < 1) frame = requestAnimationFrame(step);
    else finish();
  };
  frame = requestAnimationFrame(step);
}
