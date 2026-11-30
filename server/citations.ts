import type {
  AgentId,
  CaseDocument,
  EvidenceRef,
  VerificationStatus,
} from '../src/types/arbitalis.ts';
import {
  getPageSnippet,
  resolveDocumentByReference,
  tokenizeTextWithCitations,
} from '../src/utils/citationParser.ts';

export interface CitationDefaults {
  agentId?: AgentId;
  agentName?: string;
  verificationStatus?: VerificationStatus;
  claimSummary?: string;
}

export function verifyCitationAgainstPage(
  doc: CaseDocument,
  pageNumber: number,
  excerpt?: string
): VerificationStatus {
  const page = doc.pages.find((p) => p.pageNumber === pageNumber);
  if (!page) return 'Requires verification';
  if (!excerpt || excerpt.trim().length < 12) return 'Source verified';

  const normalizedPage = page.text.replace(/\s+/g, ' ').toLowerCase();
  const cleanExcerpt = excerpt
    .replace(/\.\.\.$/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

  if (cleanExcerpt.length >= 16 && normalizedPage.includes(cleanExcerpt.slice(0, 32))) {
    return 'Source verified';
  }

  // Fallback token overlap check
  const words = cleanExcerpt
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4);
  if (words.length === 0) return 'Source verified';
  const matched = words.filter((w) => normalizedPage.includes(w));
  const ratio = matched.length / words.length;
  if (ratio >= 0.5) return 'Source verified';
  if (ratio >= 0.25) return 'Partially supported';
  return 'Requires verification';
}

export function resolveCitationRef(
  docs: CaseDocument[],
  candidate: Partial<EvidenceRef>,
  defaults: CitationDefaults = {}
): EvidenceRef | null {
  if (docs.length === 0) return null;

  const doc =
    (candidate.documentId
      ? resolveDocumentByReference(docs, candidate.documentId)
      : undefined) ||
    (candidate.documentTitle
      ? resolveDocumentByReference(docs, candidate.documentTitle)
      : undefined);

  if (!doc) return null;

  const rawPage = Number(candidate.pageNumber) || 1;
  const pageNumber = Math.max(1, Math.min(rawPage, doc.pageCount || 1));
  const cleanExcerpt =
    candidate.excerpt && candidate.excerpt.trim().length > 8
      ? candidate.excerpt.trim()
      : getPageSnippet(doc, pageNumber);

  const verificationStatus =
    candidate.verificationStatus ||
    defaults.verificationStatus ||
    verifyCitationAgainstPage(doc, pageNumber, cleanExcerpt);

  return {
    documentId: doc.id,
    documentTitle: doc.title,
    pageNumber,
    excerpt: cleanExcerpt,
    agentId: candidate.agentId || defaults.agentId,
    agentName: candidate.agentName || defaults.agentName,
    verificationStatus,
    detectedAt: candidate.detectedAt || new Date().toISOString(),
    claimSummary: candidate.claimSummary || defaults.claimSummary,
  };
}

export function extractCitationsFromText(
  text: string,
  docs: CaseDocument[],
  defaults: CitationDefaults = {}
): EvidenceRef[] {
  if (!text || docs.length === 0) return [];

  const results: EvidenceRef[] = [];

  // 1. Standard inline bracketed & Doc N references
  const segments = tokenizeTextWithCitations(text, docs);
  for (const seg of segments) {
    if (seg.type === 'citation' && seg.citation) {
      const resolved = resolveCitationRef(docs, seg.citation, defaults);
      if (resolved) results.push(resolved);
    }
  }

  // 2. Spoken / unbracketed references e.g. "EPC Construction Agreement, page 2" or "Exhibit A page 3"
  for (const doc of docs) {
    const escapedTitle = doc.title
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\s+/g, '\\s+');
    const shortTitle = doc.title.split('(')[0].trim();
    const escapedShort = shortTitle
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\s+/g, '\\s+');

    const regex = new RegExp(
      `(?:${escapedTitle}|${escapedShort})[,\\s]+(?:pp?\\.|pages?)\\s*(\\d+)`,
      'gi'
    );
    let m: RegExpExecArray | null;
    while ((m = regex.exec(text)) !== null) {
      const pageNumber = Math.max(1, Math.min(Number(m[1]), doc.pageCount || 1));
      const resolved = resolveCitationRef(
        docs,
        {
          documentId: doc.id,
          documentTitle: doc.title,
          pageNumber,
        },
        defaults
      );
      if (resolved) results.push(resolved);
    }
  }

  return mergeCitations([], results);
}

export function mergeCitations(
  existing: EvidenceRef[],
  incoming: EvidenceRef[]
): EvidenceRef[] {
  const map = new Map<string, EvidenceRef>();

  for (const item of existing) {
    const key = `${item.documentId}::${item.pageNumber}`;
    map.set(key, item);
  }

  for (const item of incoming) {
    const key = `${item.documentId}::${item.pageNumber}`;
    const prev = map.get(key);
    if (!prev) {
      map.set(key, item);
    } else {
      map.set(key, {
        ...prev,
        ...item,
        excerpt:
          item.excerpt && item.excerpt.length >= (prev.excerpt?.length || 0)
            ? item.excerpt
            : prev.excerpt,
        verificationStatus:
          item.verificationStatus || prev.verificationStatus,
        agentName: item.agentName || prev.agentName,
        agentId: item.agentId || prev.agentId,
        claimSummary: item.claimSummary || prev.claimSummary,
        detectedAt: prev.detectedAt || item.detectedAt,
      });
    }
  }

  return Array.from(map.values());
}
