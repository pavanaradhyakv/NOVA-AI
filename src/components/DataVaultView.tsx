import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Download,
  Edit3,
  FileUp,
  Loader2,
  MessageSquare,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { KnowledgeCategory, KnowledgeRecord } from '../types';
import { parseDocumentOnServer } from '../engine/aiClient';

interface DataVaultViewProps {
  records: KnowledgeRecord[];
  onSaveRecord: (input: {
    title?: string;
    content: string;
    category?: KnowledgeCategory;
    tags?: string[];
    source?: 'vault' | 'upload';
  }) => Promise<void>;
  onUpdateRecord: (
    id: string,
    patch: Partial<Pick<KnowledgeRecord, 'title' | 'content' | 'category' | 'tags'>>
  ) => Promise<void>;
  onDeleteRecord: (id: string) => Promise<void>;
  onImportRecords: (
    records: Array<{ title?: string; content: string; category?: KnowledgeCategory; tags?: string[] }>
  ) => Promise<void>;
  onAskAboutRecord: (prompt: string) => void;
}

const CATEGORIES: Array<{ id: KnowledgeCategory; label: string }> = [
  { id: 'personal', label: 'Personal / Fact' },
  { id: 'notes', label: 'Notes' },
  { id: 'document', label: 'Document' },
  { id: 'code', label: 'Code / Spec' },
  { id: 'fact', label: 'Reference' },
  { id: 'general', label: 'General' },
];

export const DataVaultView: React.FC<DataVaultViewProps> = ({
  records,
  onSaveRecord,
  onUpdateRecord,
  onDeleteRecord,
  onImportRecords,
  onAskAboutRecord,
}) => {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<KnowledgeCategory>('personal');
  const [tagsInput, setTagsInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState<'all' | KnowledgeCategory>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editCategory, setEditCategory] = useState<KnowledgeCategory>('general');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (filterCat !== 'all' && r.category !== filterCat) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.content.toLowerCase().includes(q) ||
        r.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [records, search, filterCat]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || saving) return;
    setSaving(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      await onSaveRecord({
        title: title.trim() || undefined,
        content: content.trim(),
        category,
        tags,
        source: 'vault',
      });
      setTitle('');
      setContent('');
      setTagsInput('');
      setStatusMsg('Data stored in Nova Vault. Ask Nova anytime to get it back.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not store data.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadFile = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      let savedCount = 0;
      for (const file of Array.from(files).slice(0, 3)) {
        const parsed = await parseDocumentOnServer(file);
        const extracted = parsed.extractedText?.trim();
        if (!extracted) {
          setErrorMsg(`No readable text found in "${file.name}". Try TXT, PDF, DOCX, CSV, JSON, or code files.`);
          continue;
        }
        await onSaveRecord({
          title: file.name,
          content: extracted,
          category: parsed.kind === 'code' ? 'code' : 'document',
          tags: [file.name.toLowerCase(), parsed.kind],
          source: 'upload',
        });
        savedCount += 1;
      }
      if (savedCount > 0) {
        setStatusMsg(`Stored ${savedCount} file${savedCount > 1 ? 's' : ''} in Data Vault.`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not import file into vault.');
    } finally {
      setUploading(false);
    }
  };

  const handleImportJson = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { records?: unknown } | unknown[];
      const arr = Array.isArray(parsed)
        ? parsed
        : Array.isArray((parsed as { records?: unknown }).records)
          ? ((parsed as { records: unknown[] }).records)
          : [];
      const valid = arr
        .filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === 'object')
        .map((x) => ({
          title: typeof x.title === 'string' ? x.title : undefined,
          content: typeof x.content === 'string' ? x.content : '',
          category: (typeof x.category === 'string' ? x.category : 'general') as KnowledgeCategory,
          tags: Array.isArray(x.tags) ? x.tags.map(String) : undefined,
        }))
        .filter((x) => x.content.trim().length > 0);
      if (valid.length === 0) {
        setErrorMsg('No valid data records found in JSON file.');
        return;
      }
      await onImportRecords(valid);
      setStatusMsg(`Imported ${valid.length} stored record${valid.length > 1 ? 's' : ''}.`);
    } catch {
      setErrorMsg('Invalid JSON backup file.');
    }
  };

  const startEdit = (rec: KnowledgeRecord) => {
    setEditingId(rec.id);
    setEditTitle(rec.title);
    setEditContent(rec.content);
    setEditCategory(rec.category);
  };

  const commitEdit = async (id: string) => {
    if (!editContent.trim()) return;
    await onUpdateRecord(id, {
      title: editTitle.trim(),
      content: editContent.trim(),
      category: editCategory,
    });
    setEditingId(null);
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1400);
    });
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto px-4 py-5 pb-24 sm:px-6 md:pb-8">
      <div className="mx-auto w-full max-w-5xl space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-slate-950 dark:text-white">
              <Database className="h-5 w-5 text-[#5b6bff]" />
              Nova Data Vault
            </h1>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-[#9aa6c4]">
              Store any information, notes, or files here—or just tell Nova “Remember that…” in Chat or Live Voice—and Nova will return it accurately whenever you ask.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="/api/knowledge/export"
              download="nova-knowledge-vault.json"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#5b6bff] dark:border-[#243052] dark:bg-[#111729] dark:text-[#cbd5e1]"
            >
              <Download className="h-3.5 w-3.5" /> Export JSON
            </a>
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#5b6bff] dark:border-[#243052] dark:bg-[#111729] dark:text-[#cbd5e1]"
            >
              <Upload className="h-3.5 w-3.5" /> Import JSON
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                handleImportJson(e.target.files);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        {/* Store New Data Card */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-xs dark:border-[#1f2944] dark:bg-[#0e1425]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-[#8c98b8]">
              Store New Data
            </div>
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#5b6bff]/40 bg-[#5b6bff]/10 px-2.5 py-1 text-xs font-semibold text-[#5b6bff] hover:bg-[#5b6bff]/20 dark:text-[#93a0ff]"
            >
              {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />}
              Upload File to Store
            </button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".txt,.md,.csv,.json,.pdf,.docx,.pptx,.py,.js,.ts,.cpp,.c,.java,.kt,.html,.css,.sql,.v,.sv,.vhd"
              className="hidden"
              onChange={(e) => {
                handleUploadFile(e.target.files);
                e.target.value = '';
              }}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Label / Topic (e.g., My Roll Number, Project Specs)"
              className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 outline-none focus:border-[#5b6bff] dark:border-[#243052] dark:bg-[#111729] dark:text-white"
            />
            <select
              aria-label="Data category"
              value={category}
              onChange={(e) => setCategory(e.target.value as KnowledgeCategory)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 outline-none focus:border-[#5b6bff] dark:border-[#243052] dark:bg-[#111729] dark:text-white"
            >
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <textarea
            rows={3}
            required
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Paste or type any data you want Nova to remember and give back whenever you ask…"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-950 outline-none focus:border-[#5b6bff] dark:border-[#243052] dark:bg-[#111729] dark:text-white"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="Optional tags (comma-separated: college, exam, pinout)"
              className="min-w-[200px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-950 outline-none focus:border-[#5b6bff] dark:border-[#243052] dark:bg-[#111729] dark:text-white"
            />
            <button
              type="submit"
              disabled={saving || !content.trim()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#5b6bff] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4e5df0] disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              Save to Data Vault
            </button>
          </div>

          {statusMsg && (
            <p className="rounded-lg bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              {statusMsg}
            </p>
          )}
          {errorMsg && (
            <p className="rounded-lg bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">
              {errorMsg}
            </p>
          )}
        </form>

        {/* Search & Filter */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${records.length} stored item${records.length === 1 ? '' : 's'}…`}
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-950 outline-none focus:border-[#5b6bff] dark:border-[#243052] dark:bg-[#0e1425] dark:text-white"
            />
          </div>
          <div className="flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-200/70 p-1 dark:bg-[#111729]">
            <button
              type="button"
              onClick={() => setFilterCat('all')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                filterCat === 'all'
                  ? 'bg-white text-slate-950 shadow-xs dark:bg-[#232e4f] dark:text-white'
                  : 'text-slate-600 dark:text-[#94a0be]'
              }`}
            >
              All ({records.length})
            </button>
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setFilterCat(c.id)}
                className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium ${
                  filterCat === c.id
                    ? 'bg-white text-slate-950 shadow-xs dark:bg-[#232e4f] dark:text-white'
                    : 'text-slate-600 dark:text-[#94a0be]'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {/* Stored Records List */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center dark:border-[#243052] dark:bg-[#0c1120]/70">
            <Database className="mx-auto h-8 w-8 text-slate-400 dark:text-[#64749c]" />
            <h3 className="mt-2 text-sm font-bold text-slate-800 dark:text-white">
              {records.length === 0 ? 'No stored data yet' : 'No matching records'}
            </h3>
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 dark:text-[#8c98b8]">
              {records.length === 0
                ? 'Add data above, upload a document, or simply tell Nova in Chat/Voice: “Remember that my team name is Cosmos” — Nova stores it automatically and returns it whenever you ask.'
                : 'Try a different search keyword or category filter.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {filtered.map((rec) => {
              const isEditing = editingId === rec.id;
              return (
                <div
                  key={rec.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-[#1f2944] dark:bg-[#0e1425]"
                >
                  {isEditing ? (
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm font-semibold text-slate-950 outline-none focus:border-[#5b6bff] dark:border-[#243052] dark:bg-[#111729] dark:text-white"
                      />
                      <select
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value as KnowledgeCategory)}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-950 dark:border-[#243052] dark:bg-[#111729] dark:text-white"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <textarea
                        rows={4}
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-950 outline-none focus:border-[#5b6bff] dark:border-[#243052] dark:bg-[#111729] dark:text-white"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:border-[#243052] dark:text-[#9aa6c4]"
                        >
                          <X className="h-3.5 w-3.5" /> Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => commitEdit(rec.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#5b6bff] px-3 py-1 text-xs font-semibold text-white"
                        >
                          <Check className="h-3.5 w-3.5" /> Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="truncate text-sm font-bold text-slate-950 dark:text-white">
                              {rec.title}
                            </h3>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] font-medium text-slate-500 dark:text-[#7f8cb0]">
                              <span className="uppercase">{rec.category}</span>
                              <span>·</span>
                              <span>Saved via {rec.source}</span>
                              <span>·</span>
                              <span>{new Date(rec.updatedAt).toLocaleDateString()}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleCopy(rec.id, rec.content)}
                              title="Copy stored data"
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-[#1a233d] dark:hover:text-white"
                            >
                              {copiedId === rec.id ? (
                                <Check className="h-3.5 w-3.5 text-emerald-500" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => startEdit(rec)}
                              title="Edit stored data"
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-[#1a233d] dark:hover:text-white"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteRecord(rec.id)}
                              title="Delete stored data"
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <p className="mt-2.5 whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-2.5 text-xs leading-relaxed text-slate-700 max-h-40 overflow-y-auto dark:bg-[#090d18] dark:text-[#dce2f5]">
                          {rec.content}
                        </p>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2 pt-1">
                        <div className="truncate text-[11px] text-slate-400 dark:text-[#6f7ca0]">
                          {rec.tags.length > 0 ? rec.tags.map((t) => `#${t}`).join(' ') : 'Ready for recall'}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onAskAboutRecord(`Tell me the exact stored data for "${rec.title}".`)
                          }
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#5b6bff]/35 bg-[#5b6bff]/10 px-2.5 py-1 text-[11px] font-semibold text-[#5b6bff] hover:bg-[#5b6bff]/20 dark:text-[#93a0ff]"
                        >
                          <MessageSquare className="h-3 w-3" /> Recall in Chat
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
