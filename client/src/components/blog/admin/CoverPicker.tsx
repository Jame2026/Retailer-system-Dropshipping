import React, { useId, useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';

/** Matches MAX_COVER_LENGTH on the server (about 600 KB once decoded). */
const MAX_DATA_URL_LENGTH = 820_000;
const MAX_WIDTH = 1600;
const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif';

/** Scale to at most MAX_WIDTH and re-encode, stepping quality down until it fits the limit. */
async function shrinkImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_WIDTH / bitmap.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (const quality of [0.85, 0.75, 0.65, 0.5]) {
    const webp = canvas.toDataURL('image/webp', quality);
    // Browsers without WebP encoding hand back PNG; JPEG is the fallback then.
    const url = webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', quality);
    if (url.length <= MAX_DATA_URL_LENGTH) return url;
  }
  throw new Error('This image is too detailed to fit. Try a smaller or simpler one.');
}

export interface CoverPickerProps {
  /** What to show now: a new upload (data URL) or the saved cover's address. */
  preview: string | null;
  alt: string;
  onPick: (dataUrl: string) => void;
  onRemove: () => void;
  onAltChange: (alt: string) => void;
}

export const CoverPicker: React.FC<CoverPickerProps> = ({ preview, alt, onPick, onRemove, onAltChange }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const altId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    if (!ACCEPT.split(',').includes(file.type)) {
      setError('Use a PNG, JPEG, WebP or GIF image.');
      return;
    }
    setBusy(true);
    try {
      onPick(await shrinkImage(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read that image.');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-3">
      <span className="block text-sm font-semibold text-slate-700">Cover image</span>
      {preview ? (
        <div className="relative overflow-hidden rounded-xl border border-slate-200">
          <img src={preview} alt="" className="aspect-[16/9] w-full object-cover" />
          <div className="absolute right-2 top-2 flex gap-2">
            <button type="button" onClick={() => inputRef.current?.click()} className="rounded-lg bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-800 shadow hover:bg-white">
              Replace
            </button>
            <button type="button" onClick={onRemove} aria-label="Remove cover image" className="rounded-lg bg-white/95 p-1.5 text-rose-600 shadow hover:bg-white">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="flex aspect-[16/9] w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-sm text-slate-500 transition-colors hover:border-primary hover:text-primary-dark disabled:opacity-60"
        >
          <ImagePlus className="h-7 w-7" />
          {busy ? 'Preparing image…' : 'Add a cover image'}
          <span className="text-xs text-slate-400">PNG, JPEG, WebP or GIF. Large photos are resized for you.</span>
        </button>
      )}
      <input ref={inputRef} type="file" accept={ACCEPT} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => handleFile(e.target.files?.[0])} />
      {error && <p role="alert" className="text-xs font-medium text-rose-600">{error}</p>}

      {preview && (
        <div>
          <label htmlFor={altId} className="block text-xs font-semibold text-slate-600">Describe the image (for screen readers)</label>
          <input
            id={altId}
            value={alt}
            maxLength={200}
            onChange={(e) => onAltChange(e.target.value)}
            placeholder="e.g. Two humidifiers on a wooden table"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-primary focus:outline-none"
          />
        </div>
      )}
    </div>
  );
};
