import React, { useState, useEffect, useRef } from 'react';
import {
  Tag,
  Plus,
  X,
  Edit2,
  Check,
  Sparkles,
  Database,
  Hash,
  Info,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { fetchProjectTags } from '../lib/api';
import { sanitizeTag } from '../lib/frontmatter';
import type { DocumentFrontmatter } from '@/types/vault';

interface TagManagerProps {
  tags: string[];
  onTagsChange: (newTags: string[]) => void;
  projectId: string;
  isSaving?: boolean;
  frontmatter?: DocumentFrontmatter;
}

export const TagManager: React.FC<TagManagerProps> = ({
  tags,
  onTagsChange,
  projectId,
  isSaving = false,
  frontmatter,
}) => {
  const [newTagInput, setNewTagInput] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const [projectTags, setProjectTags] = useState<{ tag: string; count: number }[]>([]);
  const [isLoadingProjectTags, setIsLoadingProjectTags] = useState(false);
  const [inputError, setInputError] = useState<string | null>(null);
  const [editingError, setEditingError] = useState<string | null>(null);

  const addInputRef = useRef<HTMLInputElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);

  // Load project-wide tags for instant suggestions
  useEffect(() => {
    let isMounted = true;
    if (!projectId) return;

    const loadProjectTags = async () => {
      setIsLoadingProjectTags(true);
      try {
        const available = await fetchProjectTags(projectId);
        if (isMounted) {
          setProjectTags(available);
        }
      } catch (err) {
        console.error('Failed to load project tags:', err);
      } finally {
        if (isMounted) {
          setIsLoadingProjectTags(false);
        }
      }
    };

    loadProjectTags();
    return () => {
      isMounted = false;
    };
  }, [projectId, tags]);

  // Focus inline edit input when entering edit mode
  useEffect(() => {
    if (editingIndex !== null && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingIndex]);

  const handleAddTag = (tagToAdd?: string) => {
    const raw = tagToAdd !== undefined ? tagToAdd : newTagInput;
    const clean = sanitizeTag(raw);

    if (!clean) {
      setInputError('Tag cannot be empty');
      return;
    }

    if (tags.map((t) => t.toLowerCase()).includes(clean.toLowerCase())) {
      setInputError(`"${clean}" already exists on this document`);
      return;
    }

    setInputError(null);
    const updated = [...tags, clean];
    onTagsChange(updated);
    setNewTagInput('');
    if (tagToAdd === undefined && addInputRef.current) {
      addInputRef.current.focus();
    }
  };

  const handleStartEdit = (index: number, currentVal: string) => {
    setEditingIndex(index);
    setEditingValue(currentVal);
    setEditingError(null);
  };

  const handleSaveEdit = (index: number) => {
    const clean = sanitizeTag(editingValue);

    if (!clean) {
      setEditingError('Tag name cannot be empty');
      return;
    }

    // Check if new tag name collides with another tag in the list
    const otherTags = tags.filter((_, i) => i !== index);
    if (otherTags.map((t) => t.toLowerCase()).includes(clean.toLowerCase())) {
      setEditingError(`"${clean}" already exists`);
      return;
    }

    setEditingError(null);
    const updated = [...tags];
    updated[index] = clean;
    onTagsChange(updated);
    setEditingIndex(null);
    setEditingValue('');
  };

  const handleCancelEdit = () => {
    setEditingIndex(null);
    setEditingValue('');
    setEditingError(null);
  };

  const handleRemoveTag = (tagToRemove: string) => {
    const updated = tags.filter((t) => t !== tagToRemove);
    onTagsChange(updated);
    if (editingIndex !== null) {
      handleCancelEdit();
    }
  };

  // Suggestions: Project tags not currently on this document
  const currentTagsSet = new Set(tags.map((t) => t.toLowerCase()));
  const suggestions = projectTags.filter(
    (pt) => !currentTagsSet.has(pt.tag.toLowerCase())
  );

  return (
    <div className="flex flex-col gap-4 text-xs" id="tag-manager-ui">
      {/* Tag Manager Header */}
      <div className="flex items-center justify-between pb-2 border-b border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-zinc-100">
          <Tag className="w-3.5 h-3.5 text-indigo-500" />
          <span>Frontmatter Tags</span>
          <span className="ml-1 px-1.5 py-0.2 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 text-[0.625rem] font-mono">
            {tags.length}
          </span>
        </div>

        <div className="flex items-center gap-1 text-[0.625rem] text-zinc-400">
          <Database className="w-3 h-3 text-emerald-500" />
          <span className="hidden sm:inline">Searchable DB</span>
        </div>
      </div>

      <p className="text-[0.6875rem] text-zinc-500 dark:text-zinc-400 leading-relaxed -mt-2">
        Manage taxonomy tags directly inside the Markdown frontmatter header. Tags are indexed in SQLite WAL for instant full-text and taxonomy search.
      </p>

      {/* Active Tags Pill List */}
      <div className="flex flex-col gap-2">
        <span className="text-[0.6875rem] font-medium text-zinc-700 dark:text-zinc-300">
          Active Document Tags ({tags.length})
        </span>

        {tags.length === 0 ? (
          <div className="p-3 rounded-lg border border-dashed border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/30 text-center text-zinc-400">
            <Hash className="w-5 h-5 mx-auto mb-1 opacity-40 text-zinc-500" />
            <p className="text-[0.6875rem]">No tags assigned yet.</p>
            <p className="text-[0.625rem] text-zinc-500 mt-0.5">
              Add tags below or select from project suggestions.
            </p>
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5" id="active-tags-container">
            {tags.map((tag, idx) => {
              const isEditing = editingIndex === idx;

              if (isEditing) {
                return (
                  <div
                    key={`edit-${idx}`}
                    className="flex items-center gap-1 px-2 py-1 rounded-md bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-300 dark:border-indigo-700 shadow-2xs"
                  >
                    <span className="text-indigo-500 text-[0.6875rem] font-mono">#</span>
                    <input
                      ref={editInputRef}
                      type="text"
                      value={editingValue}
                      onChange={(e) => {
                        setEditingValue(e.target.value);
                        setEditingError(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSaveEdit(idx);
                        } else if (e.key === 'Escape') {
                          e.preventDefault();
                          handleCancelEdit();
                        }
                      }}
                      className="w-24 bg-white dark:bg-zinc-900 px-1 py-0.5 rounded text-[0.6875rem] font-medium text-zinc-900 dark:text-zinc-100 border border-zinc-200 dark:border-zinc-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(idx)}
                      className="p-1 rounded hover:bg-indigo-100 dark:hover:bg-indigo-900/80 text-emerald-600 dark:text-emerald-400 transition"
                      title="Save tag (Enter)"
                    >
                      <Check className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      className="p-1 rounded hover:bg-indigo-100 dark:hover:bg-indigo-900/80 text-zinc-500 transition"
                      title="Cancel (Esc)"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              }

              return (
                <div
                  key={`${tag}-${idx}`}
                  className="group flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-md bg-zinc-100 dark:bg-zinc-800/80 hover:bg-zinc-200/80 dark:hover:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border border-zinc-200/80 dark:border-zinc-700/80 transition shadow-2xs"
                >
                  <span className="text-zinc-400 font-mono text-[0.625rem]">#</span>
                  <span className="font-medium text-[0.6875rem]">{tag}</span>

                  <div className="flex items-center gap-0.5 ml-0.5">
                    {/* Inline Edit Trigger */}
                    <button
                      type="button"
                      onClick={() => handleStartEdit(idx, tag)}
                      className="p-0.5 rounded text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 opacity-70 group-hover:opacity-100 transition"
                      title={`Edit tag "${tag}"`}
                      aria-label={`Edit tag ${tag}`}
                    >
                      <Edit2 className="w-2.5 h-2.5" />
                    </button>

                    {/* Remove Tag Trigger */}
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      className="p-0.5 rounded text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 opacity-70 group-hover:opacity-100 transition"
                      title={`Remove tag "${tag}"`}
                      aria-label={`Remove tag ${tag}`}
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {editingError && (
          <div className="flex items-center gap-1 text-[0.6875rem] text-rose-500">
            <AlertCircle className="w-3 h-3" />
            <span>{editingError}</span>
          </div>
        )}
      </div>

      {/* Add New Tag Form */}
      <div className="flex flex-col gap-1.5 pt-2 border-t border-zinc-100 dark:border-zinc-800/60">
        <label
          htmlFor="add-new-tag-input"
          className="text-[0.6875rem] font-medium text-zinc-700 dark:text-zinc-300"
        >
          Add New Tag
        </label>
        <div className="flex items-center gap-1.5">
          <div className="relative flex-1">
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400 font-mono text-[0.6875rem]">
              #
            </span>
            <input
              id="add-new-tag-input"
              ref={addInputRef}
              type="text"
              value={newTagInput}
              onChange={(e) => {
                setNewTagInput(e.target.value);
                setInputError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTag();
                }
              }}
              placeholder="e.g. adr, storage, wal..."
              className="w-full pl-6 pr-2 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 text-xs placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
          <button
            type="button"
            onClick={() => handleAddTag()}
            disabled={!newTagInput.trim()}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-medium text-xs shadow-2xs transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </div>

        {inputError && (
          <div className="flex items-center gap-1 text-[0.6875rem] text-rose-500 mt-0.5">
            <AlertCircle className="w-3 h-3" />
            <span>{inputError}</span>
          </div>
        )}
      </div>

      {/* Suggested Tags from Project */}
      {suggestions.length > 0 && (
        <div className="flex flex-col gap-1.5 pt-2 border-t border-zinc-100 dark:border-zinc-800/60">
          <div className="flex items-center justify-between">
            <span className="text-[0.6875rem] font-medium text-zinc-700 dark:text-zinc-300 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-500" />
              <span>Project Suggestions</span>
            </span>
            <span className="text-[0.625rem] text-zinc-400">Click to add</span>
          </div>

          <div className="flex flex-wrap gap-1">
            {suggestions.map(({ tag, count }) => (
              <button
                key={tag}
                type="button"
                onClick={() => handleAddTag(tag)}
                className="flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-50 dark:bg-zinc-900 border border-dashed border-zinc-300 dark:border-zinc-700 hover:border-indigo-400 dark:hover:border-indigo-600 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30 text-zinc-600 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 text-[0.625rem] transition"
                title={`Add tag "${tag}" (used in ${count} document${count > 1 ? 's' : ''})`}
              >
                <Plus className="w-2.5 h-2.5" />
                <span>#{tag}</span>
                <span className="text-[0.5625rem] opacity-60 font-mono">({count})</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Frontmatter YAML Snippet Preview */}
      <div className="mt-2 p-2.5 rounded-lg bg-zinc-900 text-zinc-300 border border-zinc-800 font-mono text-[0.625rem]">
        <div className="flex items-center justify-between mb-1 pb-1 border-b border-zinc-800 text-zinc-500 text-[0.5625rem] uppercase tracking-wider">
          <span>Frontmatter YAML Output</span>
          <span className="flex items-center gap-1 text-emerald-400">
            <CheckCircle2 className="w-2.5 h-2.5" />
            <span>Synced</span>
          </span>
        </div>
        <div className="text-zinc-400">---</div>
        {frontmatter?.title && (
          <div>
            <span className="text-indigo-400">title:</span> {frontmatter.title}
          </div>
        )}
        {frontmatter?.status && (
          <div>
            <span className="text-indigo-400">status:</span> {frontmatter.status}
          </div>
        )}
        <div>
          <span className="text-indigo-400">tags:</span>{' '}
          <span className="text-amber-300">[{tags.join(', ')}]</span>
        </div>
        {frontmatter?.version && (
          <div>
            <span className="text-indigo-400">version:</span> "{frontmatter.version}"
          </div>
        )}
        <div className="text-zinc-400">---</div>
      </div>
    </div>
  );
};
