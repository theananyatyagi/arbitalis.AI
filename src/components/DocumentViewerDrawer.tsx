import { ChevronLeft, ChevronRight, FileText, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { CaseDocument } from '../types/arbitalis';

interface DocumentViewerDrawerProps {
  document: CaseDocument | null;
  initialPage?: number;
  highlightText?: string;
  onClose: () => void;
}

export function DocumentViewerDrawer({
  document,
  initialPage = 1,
  highlightText,
  onClose,
}: DocumentViewerDrawerProps) {
  const [pageNumber, setPageNumber] = useState(initialPage);

  useEffect(() => {
    setPageNumber(initialPage);
  }, [initialPage, document?.id]);

  if (!document) return null;

  const currentPage =
    document.pages.find((p) => p.pageNumber === pageNumber) || document.pages[0];

  const renderHighlightedText = (text: string) => {
    if (!highlightText || highlightText.trim().length < 4) {
      return text;
    }
    const stripped = highlightText.replace(/\.{3}$/, '').trim();
    const candidates = [
      stripped.slice(0, 60),
      stripped.slice(0, 36),
      stripped.split(/\s+/).slice(0, 6).join(' '),
    ].filter((c) => c.length >= 4);

    let matchIndex = -1;
    let matchLen = 0;
    const lowerText = text.toLowerCase();

    for (const needle of candidates) {
      const idx = lowerText.indexOf(needle.toLowerCase());
      if (idx !== -1) {
        matchIndex = idx;
        matchLen = needle.length;
        break;
      }
    }

    if (matchIndex === -1) return text;
    const before = text.slice(0, matchIndex);
    const match = text.slice(matchIndex, matchIndex + matchLen);
    const after = text.slice(matchIndex + matchLen);
    return (
      <>
        {before}
        <mark className="bg-[#70262D]/15 text-[#231A16] px-0.5 rounded-sm">
          {match}
        </mark>
        {after}
      </>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[#1A1310]/60"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        aria-label="Source Document Inspector"
        className="relative w-full max-w-2xl bg-white h-full shadow-2xl border-l border-[#DFD6C7] flex flex-col z-10"
      >
        <div className="px-6 py-4 border-b border-[#DFD6C7] flex items-start justify-between gap-4 bg-[#F7F3EC]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[#6B5F56]">
              <FileText className="w-3.5 h-3.5 text-[#70262D] shrink-0" aria-hidden="true" />
              <span>{document.docType}</span>
              <span aria-hidden="true">·</span>
              <span>{document.party}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{document.date}</span>
              {document.isDemoSynthetic && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-800 font-medium">Synthetic Demo Record</span>
                </>
              )}
            </div>
            <h2 className="text-base font-semibold text-[#231A16] mt-1 truncate">
              {document.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#6B5F56] hover:text-[#231A16] rounded-sm hover:bg-[#EFE9DF] cursor-pointer"
            aria-label="Close document viewer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Page Pagination Bar */}
        <div className="px-6 py-2.5 border-b border-[#DFD6C7] flex items-center justify-between text-xs bg-white">
          <div className="flex items-center gap-2">
            <span className="text-[#6B5F56]">File:</span>
            <span className="font-mono text-[#231A16]">{document.fileName}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pageNumber <= 1}
              onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
              className="p-1 border border-[#DFD6C7] rounded-sm hover:bg-[#F7F3EC] disabled:opacity-40 cursor-pointer"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-mono tabular-nums text-[#231A16] px-1">
              Page {currentPage?.pageNumber || 1} of {document.pageCount}
            </span>
            <button
              type="button"
              disabled={pageNumber >= document.pageCount}
              onClick={() => setPageNumber((p) => Math.min(document.pageCount, p + 1))}
              className="p-1 border border-[#DFD6C7] rounded-sm hover:bg-[#F7F3EC] disabled:opacity-40 cursor-pointer"
              aria-label="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Page Selector Strip */}
        <div className="px-6 py-2 border-b border-[#EFE9DF] flex items-center gap-1.5 overflow-x-auto bg-[#FBF9F5]">
          {document.pages.map((p) => (
            <button
              key={p.pageNumber}
              type="button"
              onClick={() => setPageNumber(p.pageNumber)}
              className={`px-2.5 py-1 text-[11px] font-mono tabular-nums rounded-sm transition-colors cursor-pointer ${
                p.pageNumber === currentPage?.pageNumber
                  ? 'bg-[#231A16] text-white'
                  : 'bg-white border border-[#DFD6C7] text-[#6B5F56] hover:text-[#231A16]'
              }`}
            >
              p. {p.pageNumber}
            </button>
          ))}
        </div>

        {/* Document Page Body */}
        <div className="flex-1 overflow-y-auto p-6 bg-[#F7F3EC]">
          <div className="bg-white border border-[#DFD6C7] rounded-sm p-6 sm:p-8 shadow-xs">
            <div className="text-[11px] font-mono text-[#6B5F56] mb-4 pb-2 border-b border-[#EFE9DF] flex items-center justify-between">
              <span>EXHIBIT PAGE {currentPage?.pageNumber}</span>
              <span>SOURCE GROUNDED RECORD</span>
            </div>
            <div className="font-serif text-[15px] leading-[1.75] text-[#231A16] whitespace-pre-wrap">
              {currentPage ? renderHighlightedText(currentPage.text) : 'No page text.'}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
