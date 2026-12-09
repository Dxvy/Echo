import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Icon } from './Icon.tsx';

interface SheetProps {
  title: string;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
}

// Panel opened over the current screen without leaving it: a native modal dialog (focus trap,
// Escape closes, focus returns to the opener). Bottom sheet on mobile, side panel on desktop.
export function Sheet({ title, closeLabel, onClose, children }: SheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => {
      element?.close();
    };
  }, []);

  const close = () => {
    dialog.current?.close();
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      // A click on the backdrop (the dialog element itself, outside its content) closes it
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-[1.5rem] bg-bg p-0 text-text backdrop:bg-black/60 lg:mt-0 lg:ml-auto lg:h-dvh lg:max-h-none lg:w-[32rem] lg:rounded-none"
    >
      <div className="flex flex-col gap-6 px-4 pt-4 pb-8 lg:px-6">
        <div className="flex items-center justify-between gap-4">
          <h2 id={titleId} className="text-3xl font-bold">
            {title}
          </h2>
          <button
            type="button"
            aria-label={closeLabel}
            onClick={close}
            className="flex size-touch items-center justify-center rounded-control bg-surface hover:bg-fan-tint"
          >
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
