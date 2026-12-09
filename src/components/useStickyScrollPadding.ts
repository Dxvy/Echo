import { useEffect, useRef } from 'react';

// Breathing room left between a revealed element and the bar that covered it
const MARGIN = 8;

/**
 * Keeps the keyboard focus visible below a sticky top bar and above a fixed bottom bar
 * (WCAG 2.2, 2.4.11 Focus Not Obscured).
 * - scroll-padding, from the bars' real height measured live (text size, zoom, wrapping):
 *   Chromium and Firefox honor it when scrolling a focused element into view.
 * - WebKit (Safari) ignores it for focus: a focusin listener then scrolls just enough to
 *   uncover the focused element.
 */
export function useStickyScrollPadding<Top extends HTMLElement, Bottom extends HTMLElement>() {
  const top = useRef<Top>(null);
  const bottom = useRef<Bottom>(null);

  useEffect(() => {
    const root = document.documentElement;
    const update = () => {
      // offsetHeight is 0 when a bar is hidden (the bottom bar on desktop)
      root.style.scrollPaddingTop = `${String(top.current?.offsetHeight ?? 0)}px`;
      root.style.scrollPaddingBottom = `${String(bottom.current?.offsetHeight ?? 0)}px`;
    };

    const reveal = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (top.current?.contains(target) || bottom.current?.contains(target)) return;
      const box = target.getBoundingClientRect();
      const topBar = top.current?.getBoundingClientRect();
      // The top bar only covers content once it is stuck at the top of the viewport
      const topEdge = topBar && topBar.height > 0 && topBar.top <= 0 ? topBar.bottom : 0;
      const bottomBar = bottom.current?.getBoundingClientRect();
      const bottomEdge = bottomBar && bottomBar.height > 0 ? bottomBar.top : window.innerHeight;
      if (box.top < topEdge) window.scrollBy({ top: box.top - topEdge - MARGIN });
      else if (box.bottom > bottomEdge) window.scrollBy({ top: box.bottom - bottomEdge + MARGIN });
    };

    update();
    // Older browsers without ResizeObserver still get the padding, updated on window resize
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(update);
    for (const element of [top.current, bottom.current]) if (element) observer?.observe(element);
    window.addEventListener('resize', update);
    document.addEventListener('focusin', reveal);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', update);
      document.removeEventListener('focusin', reveal);
      root.style.scrollPaddingTop = '';
      root.style.scrollPaddingBottom = '';
    };
  }, []);

  return { top, bottom };
}
