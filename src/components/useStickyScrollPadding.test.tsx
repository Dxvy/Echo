import { render } from '@testing-library/react';
import { useStickyScrollPadding } from './useStickyScrollPadding.ts';

// jsdom has no layout: the bars' heights are given by hand
function Bars({ top, bottom }: { top: number; bottom: number }) {
  const { top: topBar, bottom: bottomBar } = useStickyScrollPadding<HTMLDivElement, HTMLElement>();
  return (
    <>
      <div ref={topBar} data-height={top} />
      <nav ref={bottomBar} data-height={bottom} />
    </>
  );
}

const root = document.documentElement;
// A layout box from its top and bottom edges
const box = (top: number, bottom: number) => new DOMRect(0, top, 100, bottom - top);

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return Number(this.dataset.height ?? 0);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useStickyScrollPadding', () => {
  it('reserves the measured height of the sticky and fixed bars', () => {
    render(<Bars top={72} bottom={64} />);
    expect(root.style.scrollPaddingTop).toBe('72px');
    expect(root.style.scrollPaddingBottom).toBe('64px');
  });

  it('follows a change of size, like a larger text', () => {
    const { rerender } = render(<Bars top={72} bottom={64} />);
    rerender(<Bars top={110} bottom={96} />);
    window.dispatchEvent(new Event('resize'));
    expect(root.style.scrollPaddingTop).toBe('110px');
    expect(root.style.scrollPaddingBottom).toBe('96px');
  });

  it('reserves nothing for a hidden bar, and cleans up when the screen goes away', () => {
    const { unmount } = render(<Bars top={72} bottom={0} />);
    expect(root.style.scrollPaddingBottom).toBe('0px');
    unmount();
    expect(root.style.scrollPaddingTop).toBe('');
    expect(root.style.scrollPaddingBottom).toBe('');
  });

  it('scrolls just enough to uncover a focused element hidden by a bar (WebKit)', () => {
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => undefined);
    // Bars: the top one stuck from 0 to 72, the bottom one from 700 to 764 (viewport 764)
    const rects: Record<string, DOMRect> = {
      top: box(0, 72),
      bottom: box(700, 764),
      behindTop: box(20, 60),
      behindBottom: box(710, 750),
      visible: box(300, 340),
    };
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      return rects[this.dataset.rect ?? 'visible'] ?? box(0, 0);
    });
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(764);

    function Page() {
      const { top: topBar, bottom: bottomBar } = useStickyScrollPadding<
        HTMLDivElement,
        HTMLElement
      >();
      return (
        <>
          <div ref={topBar} data-rect="top">
            <button type="button">in the bar</button>
          </div>
          <button type="button" data-rect="behindTop">
            a
          </button>
          <button type="button" data-rect="behindBottom">
            b
          </button>
          <button type="button" data-rect="visible">
            c
          </button>
          <nav ref={bottomBar} data-rect="bottom" />
        </>
      );
    }
    render(<Page />);

    document.querySelector<HTMLElement>('[data-rect="behindTop"]')?.focus();
    expect(scrollBy).toHaveBeenLastCalledWith({ top: 20 - 72 - 8 });
    document.querySelector<HTMLElement>('[data-rect="behindBottom"]')?.focus();
    expect(scrollBy).toHaveBeenLastCalledWith({ top: 750 - 700 + 8 });

    scrollBy.mockClear();
    document.querySelector<HTMLElement>('[data-rect="visible"]')?.focus();
    document.querySelector<HTMLElement>('[data-rect="top"] button')?.focus();
    expect(scrollBy).not.toHaveBeenCalled();
  });

  it('leaves elements alone while the top bar is not stuck yet', () => {
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => undefined);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      // The bar sits 300px down the page; the focused element is above it
      return this.dataset.rect === 'bar' ? box(300, 372) : box(100, 140);
    });
    function Page() {
      const { top: topBar } = useStickyScrollPadding<HTMLDivElement, HTMLElement>();
      return (
        <>
          <button type="button">above</button>
          <div ref={topBar} data-rect="bar" />
        </>
      );
    }
    render(<Page />);
    document.querySelector('button')?.focus();
    expect(scrollBy).not.toHaveBeenCalled();
  });
});
