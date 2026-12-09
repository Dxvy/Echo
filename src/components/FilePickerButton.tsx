import { useRef, type ReactNode } from 'react';
import { buttonClass, type ButtonVariant } from './button.ts';

interface FilePickerButtonProps {
  onFiles: (files: File[]) => void;
  children: ReactNode;
  variant?: ButtonVariant;
  className?: string;
}

const ACCEPT = '.zip,.json,application/zip,application/json';

// A real button (keyboard and screen reader friendly) that opens the native file picker
export function FilePickerButton({
  onFiles,
  children,
  variant = 'primary',
  className,
}: FilePickerButtonProps) {
  const input = useRef<HTMLInputElement>(null);

  return (
    <>
      <button
        type="button"
        className={buttonClass(variant, className)}
        onClick={() => input.current?.click()}
      >
        {children}
      </button>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        multiple
        hidden
        data-testid="file-input"
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          // Reset so that choosing the same file again still triggers a change
          event.target.value = '';
          if (files.length > 0) onFiles(files);
        }}
      />
    </>
  );
}
