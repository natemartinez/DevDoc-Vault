import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Image as ImageIcon, Loader2, Trash2, UploadCloud } from 'lucide-react';
import { uploadAttachmentApi } from '../../lib/api';

interface ImageBlockProps {
  src: string;
  alt?: string;
  documentId?: string;
  isRenderMode?: boolean;
  onChange: (src: string, meta?: Record<string, any>) => void;
}

const MAX_FILE_SIZE = 25 * 1024 * 1024;
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

export const ImageBlock: React.FC<ImageBlockProps> = ({
  src,
  alt,
  documentId,
  isRenderMode = false,
  onChange,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Use a PNG, JPG, WebP, or GIF image.');
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setError('Image exceeds the 25 MB upload limit.');
      return;
    }

    setUploading(true);
    try {
      const result = await uploadAttachmentApi(file, documentId);
      const fallbackAlt = file.name.replace(/\.[^.]+$/, '');
      onChange(result.file_path, { alt: (alt || '').trim() || fallbackAlt });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  if (isRenderMode) {
    if (!src.trim()) return null;
    return (
      <figure className="my-2">
        {failed ? (
          <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
            <AlertTriangle className="h-4 w-4 flex-shrink-0" />
            <span>Image could not be loaded: {src}</span>
          </div>
        ) : (
          <img
            src={src}
            alt={alt || ''}
            loading="lazy"
            onError={() => setFailed(true)}
            className="mx-auto max-h-[70vh] w-auto max-w-full rounded-lg border border-zinc-200 object-contain dark:border-zinc-800"
          />
        )}
      </figure>
    );
  }

  return (
    <div className="space-y-2">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />

      {src.trim() ? (
        <div className="relative rounded-lg border border-zinc-200 bg-zinc-50/60 p-2 dark:border-zinc-800 dark:bg-zinc-900/40">
          {failed ? (
            <div className="flex items-center gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
              <AlertTriangle className="h-4 w-4 flex-shrink-0" />
              <span>Preview unavailable. Check the image URL.</span>
            </div>
          ) : (
            <img
              src={src}
              alt={alt || ''}
              onError={() => setFailed(true)}
              className="mx-auto max-h-80 w-auto max-w-full rounded object-contain"
            />
          )}
          <div className="mt-2 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2 py-1 text-[0.6875rem] font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
            >
              {uploading ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <UploadCloud className="h-3 w-3" />
              )}
              <span>{uploading ? 'Uploading...' : 'Replace'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onChange('', { alt });
                setError(null);
              }}
              className="flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-2 py-1 text-[0.6875rem] font-medium text-zinc-600 transition hover:border-rose-200 hover:text-rose-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:border-rose-900/60 dark:hover:text-rose-400"
            >
              <Trash2 className="h-3 w-3" />
              <span>Remove</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            void handleFile(e.dataTransfer.files?.[0]);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-6 transition ${
            isDragging
              ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/30'
              : 'border-zinc-300 bg-zinc-50/60 hover:bg-zinc-100/60 dark:border-zinc-700 dark:bg-zinc-900/40 dark:hover:bg-zinc-800/40'
          }`}
        >
          {uploading ? (
            <div className="flex flex-col items-center text-indigo-600 dark:text-indigo-400">
              <Loader2 className="mb-1.5 h-6 w-6 animate-spin" />
              <span className="text-xs font-medium">Uploading to /vault_assets/...</span>
            </div>
          ) : (
            <div className="flex flex-col items-center text-center">
              <ImageIcon className="mb-1.5 h-6 w-6 text-zinc-400" />
              <p className="text-xs font-medium text-zinc-700 dark:text-zinc-200">
                Drop a PNG here or <span className="text-indigo-600 underline dark:text-indigo-400">browse</span>
              </p>
              <p className="mt-0.5 text-[0.625rem] text-zinc-400">
                PNG, JPG, WebP, or GIF · 25 MB max
              </p>
            </div>
          )}
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block">
          <span className="mb-0.5 block text-[0.625rem] font-semibold uppercase tracking-wide text-zinc-500">
            Image URL
          </span>
          <input
            type="text"
            value={src}
            onChange={(e) => onChange(e.target.value, { alt })}
            placeholder="/vault_assets/example.png"
            className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-800 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
          />
        </label>
        <label className="block">
          <span className="mb-0.5 block text-[0.625rem] font-semibold uppercase tracking-wide text-zinc-500">
            Alt text
          </span>
          <input
            type="text"
            value={alt || ''}
            onChange={(e) => onChange(src, { alt: e.target.value })}
            placeholder="Describe the image"
            className="w-full rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-800 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
          />
        </label>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
          <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};
