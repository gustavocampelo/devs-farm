import { Children, useLayoutEffect, useRef, type ReactNode } from 'react';

// Keep native swiping, focus and tab order. The arrows page through long lists.
export function FilterStrip({
  label,
  children,
  selected,
}: {
  label: string;
  children: ReactNode;
  selected: string | number;
}) {
  const row = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = row.current!;
    const strip = el.parentElement!;
    const edges = () => {
      const overflow = el.scrollWidth - el.clientWidth;
      (strip.firstElementChild as HTMLButtonElement).disabled =
        el.scrollLeft <= 1;
      (strip.lastElementChild as HTMLButtonElement).disabled =
        el.scrollLeft >= overflow - 1;
      strip.toggleAttribute('data-last', el.scrollLeft >= overflow - 1);
    };
    const update = () => {
      const last = el.lastElementChild as HTMLElement | null;
      strip.toggleAttribute(
        'data-scroll',
        !!last && last.offsetLeft + last.offsetWidth > strip.clientWidth + 1,
      );
      edges();
    };
    const observer = new ResizeObserver(update);
    observer.observe(strip);
    for (const child of el.children) observer.observe(child);
    el.addEventListener('scroll', edges, { passive: true });
    update();
    return () => {
      observer.disconnect();
      el.removeEventListener('scroll', edges);
    };
  }, [Children.count(children)]);
  useLayoutEffect(() => {
    const el = row.current!;
    const active = el.querySelector<HTMLElement>('[aria-pressed=true]');
    if (!active) return;
    const x = active.offsetLeft - el.scrollLeft;
    if (x < 0 || x + active.offsetWidth > el.clientWidth)
      el.scrollLeft =
        active.offsetLeft - (el.clientWidth - active.offsetWidth) / 2;
  }, [selected]);
  function page(direction: number) {
    const el = row.current!;
    el.scrollBy({ left: direction * Math.max(60, el.clientWidth - 64) });
  }
  return (
    <div className="strip" role="group" aria-label={label}>
      <button
        className="pageStrip"
        aria-label={'Anteriores · ' + label}
        onClick={() => page(-1)}
      >
        ‹
      </button>
      <div ref={row} className="filters">
        {children}
      </div>
      <button
        className="pageStrip"
        aria-label={'Próximos · ' + label}
        onClick={() => page(1)}
      >
        ›
      </button>
    </div>
  );
}
