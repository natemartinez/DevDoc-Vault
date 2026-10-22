import React, { useRef, useState } from 'react';
import { UploadCloud, Paperclip, Check, Copy, Trash2, Loader2, AlertTriangle } from 'lucide-react';
import { uploadAttachmentApi, deleteAttachmentApi } from '../lib/api';
import type { Attachment, UploadAttachmentResult } from '@/types/vault';

interface AttachmentUploaderProps {
  documentId?: string;
  attachments?: Attachment[];
  onAttachmentUploaded?: (attachment: UploadAttachmentResult) => void;
  onInsertMarkdown?: (markdownTag: string) => void;
  onAttachmentDeleted?: (id: string) => void;
}

export const AttachmentUploader: React.FC<AttachmentUploaderProps> = ({
  documentId,
  attachments = [],
  onAttachmentUploaded,
  onInsertMarkdown,
  onAttachmentDeleted,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    setUploading(true);

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const res = await uploadAttachmentApi(file, documentId);
        if (onAttachmentUploaded) {
          onAttachmentUploaded(res);
        }
        if (onInsertMarkdown) {
          onInsertMarkdown(res.markdown_tag);
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    await handleFiles(e.dataTransfer.files);
  };

  const handleCopyLink = (fileUrl: string, id: string) => {
    navigator.clipboard.writeText(fileUrl);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteAttachmentApi(id);
      if (onAttachmentDeleted) {
        onAttachmentDeleted(id);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete attachment');
    }
  };

  return (
    <div className="space-y-4">
      {/* Drag and Drop Zone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`relative flex flex-col items-center justify-center p-5 rounded-xl border-2 border-dashed cursor-pointer transition-all ${
          isDragging
            ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/20'
            : 'border-zinc-300 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-900/30 hover:bg-zinc-100/50 dark:hover:bg-zinc-800/30'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          multiple
          onChange={(e) => handleFiles(e.target.files)}
        />

        {uploading ? (
          <div className="flex flex-col items-center text-indigo-600 dark:text-indigo-400 py-1">
            <Loader2 className="w-6 h-6 animate-spin mb-1.5" />
            <span className="text-xs font-medium">Uploading to ./public/vault_assets/...</span>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center py-1">
            <UploadCloud className="w-7 h-7 text-zinc-400 dark:text-zinc-500 mb-1.5" />
            <p className="text-xs font-medium text-zinc-700 dark:text-zinc-200">
              Drag and drop files here or <span className="text-indigo-600 dark:text-indigo-400 underline">browse</span>
            </p>
            <p className="text-[0.6875rem] text-zinc-400 dark:text-zinc-500 mt-0.5">
              Saved locally to <code className="text-[0.625rem] bg-zinc-200 dark:bg-zinc-800 px-1 rounded">/vault_assets/</code> • Auto-inserts markdown links
            </p>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-xs text-rose-700 dark:text-rose-300">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Attachments List */}
      {attachments.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-500">
            <Paperclip className="w-3.5 h-3.5" />
            <span>Attached Assets ({attachments.length})</span>
          </div>
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800/60 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden text-xs">
            {attachments.map((att) => {
              const isImage = att.mime_type.startsWith('image/');
              const markdownSnippet = isImage
                ? `![${att.filename}](${att.file_path})`
                : `[${att.filename}](${att.file_path})`;

              return (
                <div
                  key={att.id}
                  className="flex items-center justify-between p-2.5 hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0 pr-2">
                    {isImage ? (
                      <img
                        src={att.file_path}
                        alt={att.filename}
                        className="w-7 h-7 rounded object-cover border border-zinc-200 dark:border-zinc-700 flex-shrink-0"
                      />
                    ) : (
                      <Paperclip className="w-4 h-4 text-zinc-400 flex-shrink-0" />
                    )}
                    <div className="truncate">
                      <p className="font-medium text-zinc-800 dark:text-zinc-200 truncate">
                        {att.filename}
                      </p>
                      <p className="text-[0.625rem] text-zinc-400">
                        {(att.byte_size / 1024).toFixed(1)} KB • {att.mime_type}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {onInsertMarkdown && (
                      <button
                        type="button"
                        onClick={() => onInsertMarkdown(markdownSnippet)}
                        className="px-2 py-1 rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:text-indigo-600 text-[0.6875rem] font-medium transition"
                        title="Insert markdown tag into editor"
                      >
                        Insert
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCopyLink(att.file_path, att.id)}
                      className="p-1 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition"
                      title="Copy URL"
                    >
                      {copiedId === att.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(att.id)}
                      className="p-1 rounded text-zinc-400 hover:text-rose-600 transition"
                      title="Delete asset"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
