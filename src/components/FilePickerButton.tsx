import { useRef, type ReactNode } from 'react';
import { buttonClass, type ButtonVariant } from './button.ts';

interface FilePickerButtonProps {
  onFiles: (files: File[]) => void;
  children: ReactNode;
  variant?: ButtonVariant;
  className?: string;
  /** File types offered by the picker; defaults to an Instagram export (ZIP or JSON) */
  accept?: string;
  /** Several files at once (the followers and following JSON files) */
  multiple?: boolean;
  /** Lets tests and e2e specs target the hidden input */
  inputTestId?: string;
}

const EXPORT_TYPES = '.zip,.json,application/zip,application/json';

// A real button (keyboard and screen reader friendly) that opens the native file picker
export function FilePickerButton({
  onFiles,
  children,
  variant = 'primary',
  className,
  accept = EXPORT_TYPES,
  multiple = true,
  inputTestId = 'file-input',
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
        accept={accept}
        multiple={multiple}
        hidden
        data-testid={inputTestId}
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
