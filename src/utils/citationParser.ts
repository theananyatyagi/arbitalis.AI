import type { CaseDocument, EvidenceRef } from '../types/arbitalis';

export interface ParsedTextSegment {
  type: 'text' | 'citation';
  text: string;
  citation?: EvidenceRef;
}

const DEMO_DOC_ALIASES: Array<{ match: RegExp; id: string }> = [
  { match: /\b(epc|contract|agreement|xyz-infra-2024)\b/i, id: 'doc-abc-contract' },
  { match: /\b(correspondence|handover|memo|email|notice)\b/i, id: 'doc-abc-corresp' },
  { match: /\b(schedule|ms-01|ms-02|cpm|float)\b/i, id: 'doc-abc-schedule' },
  { match: /\b(mpr-03|mpr-04|progress report|monthly site)\b/i, id: 'doc-abc-progress' },
  { match: /\b(soc|sod|statement of claim|statement of defence|pleading)\b/i, id: 'doc-abc-pleadings' },
  { match: /\b(po-1|po-2|procedural order)\b/i, id: 'doc-abc-po' },
];

export function resolveDocumentByReference(
  docs: CaseDocument[],
  ref: string
): CaseDocument | undefined {
  const clean = ref.trim();
  if (!clean || docs.length === 0) return undefined;

  // 1. Direct ID match
  const byId = docs.find((d) => d.id.toLowerCase() === clean.toLowerCase());
  if (byId) return byId;

  // 2. "Doc N" / "Document N" 1-based index match
  const docNumMatch = clean.match(/^(?:doc(?:ument)?\s*#?\s*)(\d+)$/i);
  if (docNumMatch) {
    const idx = Number(docNumMatch[1]) - 1;
    if (idx >= 0 && idx < docs.length) {
      return docs[idx];
    }
  }

  const lower = clean.toLowerCase();

  // 3. Exact or substring title / fileName match
  const byTitleOrFile = docs.find(
    (d) =>
      d.title.toLowerCase() === lower ||
      d.fileName.toLowerCase() === lower ||
      d.title.toLowerCase().includes(lower) ||
      d.fileName.toLowerCase().includes(lower) ||
      lower.includes(d.title.toLowerCase())
  );
  if (byTitleOrFile) return byTitleOrFile;

  // 4. Demo exhibit shorthand aliases
  for (const alias of DEMO_DOC_ALIASES) {
    if (alias.match.test(clean)) {
      const matched = docs.find((d) => d.id === alias.id);
      if (matched) return matched;
    }
  }

  return undefined;
}

export function getPageSnippet(
  doc: CaseDocument,
  pageNumber: number,
  maxLen = 180
): string {
  const clamped = Math.max(1, Math.min(pageNumber, doc.pageCount || 1));
  const page =
    doc.pages.find((p) => p.pageNumber === clamped) || doc.pages[0];
  if (!page) return '';
  const compact = page.text.replace(/\s+/g, ' ').trim();
  if (compact.length <= maxLen) return compact;
  return `${compact.slice(0, maxLen).trim()}...`;
}

/**
 * Splits a response or transcript string into plain-text segments and
 * clickable citation segments linked to real CaseDocument pages.
 */
export function tokenizeTextWithCitations(
  text: string,
  docs: CaseDocument[],
  knownCitations: EvidenceRef[] = []
): ParsedTextSegment[] {
  if (!text || docs.length === 0) {
    return text ? [{ type: 'text', text }] : [];
  }

  // Matches:
  // 1) "Doc 2, p. 2" or "Doc 1, pp. 1–2" or "Document 3, page 2"
  // 2) "[Title, p. 2]" or "(Title, p. 2)" or "[Title, page 3]"
  const pattern =
    /\b(?:Doc(?:ument)?\s*#?\s*\d+)\s*,\s*(?:pp?\.|pages?)\s*\d+(?:\s*[–-]\s*\d+)?|(?:\[|\()([^\]()\n]{3,90}?)\s*,\s*(?:pp?\.|pages?)\s*(\d+)(?:\s*[–-]\s*(\d+))?(?:\]|\))/gi;

  const segments: ParsedTextSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    const fullMatch = match[0];
    const start = match.index;

    let docRef = '';
    let pageNum = 1;

    if (match[1] !== undefined && match[2] !== undefined) {
      docRef = match[1].trim();
      pageNum = Number(match[2]);
    } else {
      const docPart = fullMatch.match(
        /^(Doc(?:ument)?\s*#?\s*\d+)\s*,\s*(?:pp?\.|pages?)\s*(\d+)/i
      );
      if (docPart) {
        docRef = docPart[1];
        pageNum = Number(docPart[2]);
      }
    }

    const doc = resolveDocumentByReference(docs, docRef);
    if (!doc) {
      continue;
    }

    const clampedPage = Math.max(1, Math.min(pageNum, doc.pageCount || 1));
    const matchedKnown = knownCitations.find(
      (c) => c.documentId === doc.id && c.pageNumber === clampedPage
    );

    if (start > lastIndex) {
      segments.push({ type: 'text', text: text.slice(lastIndex, start) });
    }

    segments.push({
      type: 'citation',
      text: fullMatch,
      citation: matchedKnown || {
        documentId: doc.id,
        documentTitle: doc.title,
        pageNumber: clampedPage,
        excerpt: getPageSnippet(doc, clampedPage),
      },
    });

    lastIndex = start + fullMatch.length;
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', text: text.slice(lastIndex) });
  }

  return segments.length > 0 ? segments : [{ type: 'text', text }];
}
