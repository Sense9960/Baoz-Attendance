// Ref callback for a fixed top bar: pads <body> by the bar's height so it covers nothing
// at the top of the page. The padding animates, so the page does not jump.
export function reserveTopSpace(bar: HTMLElement | null): (() => void) | undefined {
  if (!bar) return;
  const { body } = document;
  body.classList.add("transition-[padding]", "motion-reduce:transition-none");
  const observer = new ResizeObserver(() => {
    body.style.paddingTop = `${bar.offsetHeight}px`;
  });
  observer.observe(bar);
  return () => {
    observer.disconnect();
    body.style.paddingTop = "";
  };
}
