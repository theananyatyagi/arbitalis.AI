import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Cpu,
  Download,
  FileText,
  Loader2,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type {
  CaseDocument,
  DatabaseState,
  DocumentAnalysisOption,
  ExecutionMode,
  LiveDocumentAnalysisResult,
  LiveFindingItem,
} from '../types/arbitalis';
import { downloadLiveDocumentPdfReport } from '../utils/pdfReport';
import { VerificationLabel } from './StatusBadge';

interface DocumentIntelligenceViewProps {
  db: DatabaseState;
  onUploadFiles: (files: FileList | File[]) => Promise<void>;
  onDeleteUpload: (docId: string) => Promise<void>;
  onAnalyzeDocuments: (
    documentIds: string[],
    analysisOption: DocumentAnalysisOption,
    mode?: ExecutionMode
  ) => Promise<LiveDocumentAnalysisResult>;
  onOpenDocument: (docId: string, pageNumber?: number, highlight?: string) => void;
}

type FindingsTab =
  | 'executive'
  | 'keyFindings'
  | 'clauses'
  | 'contradictions'
  | 'investigation';

const ANALYSIS_OPTIONS: Array<{
  id: DocumentAnalysisOption;
  title: string;
  description: string;
}> = [
  {
    id: 'document_intelligence',
    title: 'Option A · Document Intelligence',
    description:
      'Generate executive summary, key clauses, party obligations, commercial risks, ambiguities, and source-grounded citations.',
  },
  {
    id: 'contradiction_analysis',
    title: 'Option B · Contradiction Analysis',
    description:
      'Detect internal inconsistencies, conflicting dates, timeline discrepancies, and mismatched factual assertions across uploaded text.',
  },
  {
    id: 'legal_intelligence',
    title: 'Option C · Legal Intelligence',
    description:
      'Identify contractual obligations, statutory triggers, applicable Indian legal principles, and evidentiary gaps requiring proof.',
  },
];

const FINDING_TABS: Array<{ id: FindingsTab; label: string }> = [
  { id: 'executive', label: 'Executive Summary' },
  { id: 'keyFindings', label: 'Key Findings' },
  { id: 'clauses', label: 'Important Clauses' },
  { id: 'contradictions', label: 'Issues & Contradictions' },
  { id: 'investigation', label: 'Further Investigation' },
];

export function DocumentIntelligenceView({
  db,
  onUploadFiles,
  onDeleteUpload,
  onAnalyzeDocuments,
  onOpenDocument,
}: DocumentIntelligenceViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [analysisOption, setAnalysisOption] = useState<DocumentAnalysisOption>(
    'document_intelligence'
  );
  const [expandedPreviewId, setExpandedPreviewId] = useState<string | null>(null);
  const [activeAnalysisId, setActiveAnalysisId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<FindingsTab>('executive');

  const uploads = db.liveUploads;
  const activeAnalysis =
    db.liveAnalyses.find((a) => a.id === activeAnalysisId) ||
    db.liveAnalyses[0] ||
    null;

  const effectiveSelectedIds =
    selectedDocIds.length > 0
      ? selectedDocIds.filter((id) => uploads.some((u) => u.id === id))
      : uploads.map((u) => u.id);

  const handleFilesSelected = async (files: FileList | File[]) => {
    if (!files || files.length === 0) return;
    setErrorMsg(null);
    setUploading(true);
    try {
      await onUploadFiles(files);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to upload document.'
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await handleFilesSelected(e.dataTransfer.files);
    }
  };

  const toggleDocSelection = (docId: string) => {
    setSelectedDocIds((prev) => {
      const base =
        prev.length === 0 ? uploads.map((u) => u.id) : [...prev];
      if (base.includes(docId)) {
        const next = base.filter((id) => id !== docId);
        return next.length === 0 ? [] : next;
      }
      return [...base, docId];
    });
  };

  const handleAnalyze = async () => {
    if (uploads.length === 0) {
      setErrorMsg('Upload at least one PDF, DOCX, or TXT document first.');
      return;
    }
    setErrorMsg(null);
    setAnalyzing(true);
    try {
      const result = await onAnalyzeDocuments(
        effectiveSelectedIds,
        analysisOption,
        db.settings.preferredMode
      );
      setActiveAnalysisId(result.id);
      setActiveTab('executive');
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Document analysis failed.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const renderFindingList = (items: LiveFindingItem[], emptyLabel: string) => {
    if (items.length === 0) {
      return (
        <div className="p-6 border border-[#DFD6C7] rounded-sm text-center text-xs text-[#6B5F56] bg-[#FBF9F5]">
          {emptyLabel}
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {items.map((item) => (
          <article
            key={item.id}
            className="bg-white border border-[#DFD6C7] rounded-sm p-5 space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-2.5 border-b border-[#EFE9DF]">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#6B5F56]">
                  <span className="text-[#231A16] font-semibold">
                    {item.distinctionType}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{item.sourceDocumentName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#70262D] font-semibold">
                    {item.pageOrSection}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-[#231A16]">
                  {item.title}
                </h3>
              </div>
              <VerificationLabel status={item.verificationStatus} />
            </div>

            <p className="text-xs sm:text-[13px] text-[#3A302A] leading-relaxed">
              {item.explanation}
            </p>

            {item.supportingExcerpt && (
              <button
                type="button"
                onClick={() =>
                  onOpenDocument(
                    item.sourceDocumentId,
                    item.pageNumber || 1,
                    item.supportingExcerpt
                  )
                }
                className="w-full text-left p-3 bg-[#FBF9F5] hover:bg-[#F7F3EC] border border-[#DFD6C7] rounded-sm text-xs transition-colors cursor-pointer"
              >
                <div className="text-[11px] font-mono text-[#70262D] mb-1 font-medium">
                  Inspect Source Passage ({item.sourceDocumentName}, p.{' '}
                  {item.pageNumber || 1})
                </div>
                <div className="font-serif italic text-[#231A16] leading-relaxed">
                  &ldquo;{item.supportingExcerpt}&rdquo;
                </div>
              </button>
            )}
          </article>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="pb-5 border-b border-[#DFD6C7] flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="text-xs font-semibold text-[#70262D]">
            Live Document Intelligence
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#231A16]">
            Turn Legal Documents into Legal Intelligence.
          </h1>
          <p className="text-sm text-[#3A302A]">
            Upload your own contracts, pleadings, notices, or exhibits. Arbitalis AI extracts the actual document text, runs grounded multi-agent analysis, and separates verified source provisions from AI-generated inferences.
          </p>
        </div>

        <div className="text-xs font-mono text-[#6B5F56] shrink-0">
          {db.settings.preferredMode === 'live_gemini'
            ? 'Engine: Live Gemini AI'
            : 'Engine: Grounded Deterministic Extraction'}
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 bg-[#FBF2F3] border border-[#70262D]/30 rounded-sm text-xs text-[#70262D] flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Upload & Analysis Configuration Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Drag-and-Drop Uploader + Uploaded Document Queue */}
        <div className="lg:col-span-6 space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                fileInputRef.current?.click();
              }
            }}
            className={`border-2 border-dashed rounded-sm p-8 text-center transition-colors cursor-pointer bg-white ${
              dragActive
                ? 'border-[#70262D] bg-[#FBF2F3]'
                : 'border-[#CFC4B2] hover:border-[#231A16]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) handleFilesSelected(e.target.files);
              }}
            />
            <div className="mx-auto w-11 h-11 rounded-sm bg-[#231A16] text-[#F7F3EC] flex items-center justify-center mb-3">
              {uploading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Upload className="w-5 h-5 text-[#D99DA3]" />
              )}
            </div>
            <div className="text-sm font-semibold text-[#231A16]">
              {uploading
                ? 'Extracting and indexing document pages...'
                : 'Drag & drop legal documents here, or browse files'}
            </div>
            <p className="text-xs text-[#6B5F56] mt-1">
              Supports PDF, DOCX, and TXT files (max 12 MB per file, up to 10 documents).
            </p>
          </div>

          {/* Uploaded Documents List */}
          <div className="bg-white border border-[#DFD6C7] rounded-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-[#DFD6C7] bg-[#FBF9F5] flex items-center justify-between">
              <span className="text-xs font-semibold text-[#231A16]">
                Uploaded Documents ({uploads.length})
              </span>
              <span className="text-[11px] font-mono text-[#6B5F56]">
                {effectiveSelectedIds.length} selected for analysis
              </span>
            </div>

            {uploads.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#6B5F56]">
                No live documents uploaded yet. Upload a contract, notice, or pleading above to begin real document analysis.
              </div>
            ) : (
              <div className="divide-y divide-[#EFE9DF]">
                {uploads.map((doc: CaseDocument) => {
                  const isSelected = effectiveSelectedIds.includes(doc.id);
                  const isExpanded = expandedPreviewId === doc.id;
                  const previewText = doc.pages[0]?.text || '';
                  return (
                    <div key={doc.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <label className="flex items-start gap-2.5 min-w-0 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleDocSelection(doc.id)}
                            className="mt-1 accent-[#70262D]"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#231A16] truncate">
                              {doc.fileName}
                            </div>
                            <div className="text-[11px] font-mono tabular-nums text-[#6B5F56] mt-0.5">
                              {doc.fileType} · {doc.pageCount}{' '}
                              {doc.pageCount === 1 ? 'page' : 'pages'} · Status:{' '}
                              <span className="text-[#70262D] font-semibold">
                                {doc.processingStatus}
                              </span>
                            </div>
                          </div>
                        </label>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedPreviewId(isExpanded ? null : doc.id)
                            }
                            className="px-2 py-1 text-[11px] border border-[#DFD6C7] rounded-sm text-[#231A16] hover:bg-[#FBF9F5] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span>Preview</span>
                            {isExpanded ? (
                              <ChevronUp className="w-3 h-3" />
                            ) : (
                              <ChevronDown className="w-3 h-3" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenDocument(doc.id, 1)}
                            className="px-2 py-1 text-[11px] border border-[#DFD6C7] rounded-sm text-[#231A16] hover:border-[#70262D] inline-flex items-center gap-1 cursor-pointer"
                            title="Inspect full extracted pages"
                          >
                            <FileText className="w-3 h-3 text-[#70262D]" />
                            <span>Inspect</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteUpload(doc.id)}
                            className="p-1 text-[#6B5F56] hover:text-[#70262D] rounded-sm cursor-pointer"
                            aria-label={`Remove ${doc.fileName}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="p-3 bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm text-[11px] font-serif text-[#231A16] max-h-40 overflow-y-auto whitespace-pre-wrap">
                          {previewText.slice(0, 1200)}
                          {previewText.length > 1200 ? '...' : ''}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Analysis Mode Options + Trigger */}
        <div className="lg:col-span-6 bg-white border border-[#DFD6C7] rounded-sm p-6 space-y-5">
          <div className="pb-3 border-b border-[#DFD6C7]">
            <h2 className="text-sm font-semibold text-[#231A16]">
              Select Analysis Workflow
            </h2>
            <p className="text-xs text-[#6B5F56] mt-0.5">
              Choose how ARIA and the specialist agents examine the uploaded text.
            </p>
          </div>

          <div className="space-y-3">
            {ANALYSIS_OPTIONS.map((opt) => {
              const selected = analysisOption === opt.id;
              return (
                <label
                  key={opt.id}
                  className={`block p-4 rounded-sm border transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#70262D] bg-[#FBF9F5]'
                      : 'border-[#DFD6C7] hover:border-[#B7AA98] bg-white'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="radio"
                      name="analysisOption"
                      checked={selected}
                      onChange={() => setAnalysisOption(opt.id)}
                      className="mt-1 accent-[#70262D]"
                    />
                    <div>
                      <div className="text-xs font-semibold text-[#231A16]">
                        {opt.title}
                      </div>
                      <p className="text-xs text-[#3A302A] mt-1 leading-relaxed">
                        {opt.description}
                      </p>
                    </div>
                  </div>
                </label>
              );
            })}
          </div>

          <button
            type="button"
            disabled={analyzing || uploads.length === 0}
            onClick={handleAnalyze}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#70262D] hover:bg-[#581D23] disabled:opacity-50 text-white text-sm font-medium rounded-sm transition-colors cursor-pointer"
          >
            {analyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-[#F7F3EC]" />
                <span>ARIA Analysing Uploaded Document...</span>
              </>
            ) : (
              <>
                <Cpu className="w-4 h-4 text-[#F7F3EC]" />
                <span>Analyse Document with ARIA</span>
              </>
            )}
          </button>

          <p className="text-[11px] text-[#6B5F56] leading-relaxed">
            Findings are generated strictly from the text extracted from your uploaded files. Unverified legal principles or external authorities are clearly separated from document provisions.
          </p>
        </div>
      </div>

      {/* Live Document Intelligence Results Workspace */}
      {activeAnalysis && (
        <section className="bg-white border border-[#DFD6C7] rounded-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-[#3D312B] bg-[#231A16] text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="text-[11px] font-mono text-[#D99DA3]">
                LIVE DOCUMENT ANALYSIS ·{' '}
                {activeAnalysis.mode === 'live_gemini'
                  ? 'LIVE GEMINI AI'
                  : 'GROUNDED EXTRACTION'}
              </div>
              <h2 className="text-base font-semibold mt-0.5">
                {activeAnalysis.documentTitles.join(', ')}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {db.liveAnalyses.length > 1 && (
                <select
                  value={activeAnalysis.id}
                  onChange={(e) => setActiveAnalysisId(e.target.value)}
                  aria-label="Select previous document analysis"
                  className="bg-[#1A1310] border border-[#4D3E36] text-white text-xs rounded-sm px-2.5 py-1.5"
                >
                  {db.liveAnalyses.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.documentTitles[0]} ({a.analysisOption.replace('_', ' ')})
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={() => downloadLiveDocumentPdfReport(activeAnalysis)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#70262D] hover:bg-[#581D23] text-white text-xs font-semibold rounded-sm cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Analysis Report (PDF)</span>
              </button>
            </div>
          </div>

          {/* 5 Results Tabs */}
          <div className="px-6 border-b border-[#DFD6C7] bg-[#FBF9F5] flex items-center gap-6 overflow-x-auto">
            {FINDING_TABS.map((t) => {
              const isActive = activeTab === t.id;
              const count =
                t.id === 'keyFindings'
                  ? activeAnalysis.keyFindings.length
                  : t.id === 'clauses'
                  ? activeAnalysis.importantClauses.length
                  : t.id === 'contradictions'
                  ? activeAnalysis.issuesAndContradictions.length
                  : t.id === 'investigation'
                  ? activeAnalysis.furtherInvestigation.length
                  : null;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`py-3 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                    isActive
                      ? 'border-[#70262D] text-[#231A16] font-semibold'
                      : 'border-transparent text-[#6B5F56] hover:text-[#231A16]'
                  }`}
                >
                  {t.label}
                  {count !== null && (
                    <span className="ml-1.5 font-mono tabular-nums text-[11px]">
                      ({count})
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="p-6 space-y-6">
            {activeTab === 'executive' && (
              <div className="space-y-6">
                <div className="p-5 bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm space-y-2">
                  <div className="text-xs font-semibold text-[#231A16]">
                    Executive Summary
                  </div>
                  <p className="font-serif text-[15px] leading-[1.75] text-[#231A16]">
                    {activeAnalysis.executiveSummary}
                  </p>
                </div>

                {/* Legal Authorities Classification */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#231A16]">
                    <BookOpen className="w-4 h-4 text-[#70262D]" />
                    <span>Legal Authorities Classification</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {activeAnalysis.legalAuthorities.map((auth, idx) => (
                      <div
                        key={idx}
                        className="p-4 border border-[#DFD6C7] rounded-sm space-y-1.5 text-xs"
                      >
                        <div className="text-[11px] font-mono text-[#70262D] font-semibold">
                          {auth.category}
                        </div>
                        <div className="font-semibold text-[#231A16]">
                          {auth.citation} — {auth.title}
                        </div>
                        <p className="text-[#3A302A] leading-relaxed">
                          {auth.note}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-4 bg-[#FBF2F3] border border-[#70262D]/30 rounded-sm flex items-start gap-2.5 text-xs text-[#231A16]">
                  <ShieldAlert className="w-4 h-4 text-[#70262D] shrink-0 mt-0.5" />
                  <span>{activeAnalysis.disclosures}</span>
                </div>
              </div>
            )}

            {activeTab === 'keyFindings' &&
              renderFindingList(
                activeAnalysis.keyFindings,
                'No discrete factual findings extracted under this run.'
              )}

            {activeTab === 'clauses' &&
              renderFindingList(
                activeAnalysis.importantClauses,
                'No contractual clauses or operational provisions detected in the uploaded text.'
              )}

            {activeTab === 'contradictions' &&
              renderFindingList(
                activeAnalysis.issuesAndContradictions,
                'No direct contradictions or discrepancies flagged in the uploaded text.'
              )}

            {activeTab === 'investigation' &&
              renderFindingList(
                activeAnalysis.furtherInvestigation,
                'No additional evidentiary gaps flagged.'
              )}
          </div>
        </section>
      )}
    </div>
  );
}
