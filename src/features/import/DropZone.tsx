import { useEffect, useState, type DragEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { FilePickerButton } from '../../components/FilePickerButton.tsx';
import { Icon } from '../../components/Icon.tsx';

interface DropZoneProps {
  onFiles: (files: File[]) => void;
}

export function DropZone({ onFiles }: DropZoneProps) {
  const { t } = useTranslation();
  const [dragging, setDragging] = useState(false);

  // A file dropped next to the zone must not make the browser navigate away to it
  useEffect(() => {
    const block = (event: globalThis.DragEvent) => {
      event.preventDefault();
    };
    window.addEventListener('dragover', block);
    window.addEventListener('drop', block);
    return () => {
      window.removeEventListener('dragover', block);
      window.removeEventListener('drop', block);
    };
  }, []);

  const onDragOver = (event: DragEvent) => {
    event.preventDefault();
    setDragging(true);
  };

  const onDragLeave = (event: DragEvent<HTMLDivElement>) => {
    // Ignore moves between children of the zone
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    const files = [...event.dataTransfer.files];
    if (files.length > 0) onFiles(files);
  };

  return (
    <div
      data-testid="drop-zone"
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={`flex flex-col items-center gap-3 rounded-card border-(length:--border-width) border-dashed px-6 py-10 text-center transition-colors ${
        dragging ? 'border-primary bg-primary-tint' : 'border-border bg-surface'
      }`}
    >
      <span className="flex size-20 items-center justify-center rounded-full bg-primary-tint text-primary">
        <Icon name="upload" className="size-8" />
      </span>
      <p className="text-xl font-bold">{dragging ? t('home.dropActive') : t('home.dropTitle')}</p>
      <p className="text-muted">{t('home.dropHint')}</p>
      <FilePickerButton onFiles={onFiles} className="mt-2 px-10">
        {t('home.chooseFile')}
      </FilePickerButton>
    </div>
  );
}
