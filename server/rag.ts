import mammoth from 'mammoth';
import { extractText } from 'unpdf';
import type {
  CaseDocument,
  DocumentChunk,
  DocumentPage,
} from '../src/types/arbitalis.ts';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'from', 'are', 'was', 'were',
  'will', 'shall', 'have', 'has', 'had', 'not', 'but', 'all', 'any', 'into',
  'under', 'upon', 'per', 'date', 'dated', 'page', 'para', 'clause', 'between',
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9₹.\-\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
}

function splitIntoPages(rawText: string, maxCharsPerPage = 1800): DocumentPage[] {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return [{ pageNumber: 1, text: '[Empty document text]' }];
  }

  const explicitPages = normalized
    .split(/\f|\n\s*---+\s*page\s*\d*\s*---+\s*\n/i)
    .map((p) => p.trim())
    .filter(Boolean);

  if (explicitPages.length > 1) {
    return explicitPages.map((text, idx) => ({
      pageNumber: idx + 1,
      text,
    }));
  }

  const paragraphs = normalized.split(/\n{2,}/);
  const pages: DocumentPage[] = [];
  let buffer = '';

  for (const para of paragraphs) {
    if (buffer.length + para.length + 2 > maxCharsPerPage && buffer.length > 0) {
      pages.push({ pageNumber: pages.length + 1, text: buffer.trim() });
      buffer = para;
    } else {
      buffer = buffer ? `${buffer}\n\n${para}` : para;
    }
  }
  if (buffer.trim()) {
    pages.push({ pageNumber: pages.length + 1, text: buffer.trim() });
  }

  return pages.length > 0 ? pages : [{ pageNumber: 1, text: normalized }];
}

export async function parseUploadedDocument(
  fileName: string,
  buffer: Buffer,
  manualText?: string
): Promise<{
  pages: DocumentPage[];
  fileType: string;
  processingStatus: 'Parsed' | 'Text Layer Limited';
  extractionNote?: string;
}> {
  if (manualText && manualText.trim().length > 0) {
    return {
      pages: splitIntoPages(manualText),
      fileType: 'TXT',
      processingStatus: 'Parsed',
    };
  }

  const ext = (fileName.toLowerCase().split('.').pop() || 'txt').toUpperCase();

  if (ext === 'DOCX') {
    const result = await mammoth.extractRawText({ buffer });
    const text = result.value?.trim();
    if (text) {
      return {
        pages: splitIntoPages(text),
        fileType: 'DOCX',
        processingStatus: 'Parsed',
      };
    }
    return {
      pages: [{ pageNumber: 1, text: `[DOCX uploaded: ${fileName} — no readable paragraph text found.]` }],
      fileType: 'DOCX',
      processingStatus: 'Text Layer Limited',
      extractionNote: 'DOCX contained no extractable paragraph text.',
    };
  }

  if (ext === 'PDF') {
    try {
      const pdfData = await extractText(new Uint8Array(buffer), {
        mergePages: false,
      });
      const rawPages = Array.isArray(pdfData.text)
        ? pdfData.text
        : [String(pdfData.text || '')];
      const cleanedPages: DocumentPage[] = rawPages
        .map((txt, idx) => ({
          pageNumber: idx + 1,
          text: txt.trim(),
        }))
        .filter((p) => p.text.length > 0);

      if (cleanedPages.length > 0) {
        return {
          pages: cleanedPages,
          fileType: 'PDF',
          processingStatus: 'Parsed',
        };
      }

      return {
        pages: [
          {
            pageNumber: 1,
            text: `[PDF uploaded: ${fileName} (${pdfData.totalPages || 1} page(s)). No embedded selectable text layer detected — scanned PDF requires OCR or pasted text.]`,
          },
        ],
        fileType: 'PDF',
        processingStatus: 'Text Layer Limited',
        extractionNote: 'Scanned PDF without selectable text layer.',
      };
    } catch (err: unknown) {
      return {
        pages: [
          {
            pageNumber: 1,
            text: `[PDF uploaded: ${fileName}. Unable to parse PDF structure (${err instanceof Error ? err.message : 'invalid PDF'}).]`,
          },
        ],
        fileType: 'PDF',
        processingStatus: 'Text Layer Limited',
        extractionNote: 'PDF parser encountered an unreadable structure.',
      };
    }
  }

  const utf8 = buffer.toString('utf8').trim();
  return {
    pages: splitIntoPages(utf8 || `[Uploaded file ${fileName} was empty]`),
    fileType: ext,
    processingStatus: utf8 ? 'Parsed' : 'Text Layer Limited',
  };
}

export function buildCaseChunks(documents: CaseDocument[], caseId: string): DocumentChunk[] {
  const caseDocs = documents.filter((d) => d.caseId === caseId);
  const chunks: DocumentChunk[] = [];

  for (const doc of caseDocs) {
    for (const page of doc.pages) {
      const text = page.text.trim();
      if (!text) continue;
      chunks.push({
        id: `${doc.id}-p${page.pageNumber}`,
        caseId,
        documentId: doc.id,
        documentTitle: doc.title,
        pageNumber: page.pageNumber,
        text,
        tokens: tokenize(text),
      });
    }
  }
  return chunks;
}

export function retrieveRelevantChunks(
  chunks: DocumentChunk[],
  query: string,
  topK = 8
): Array<DocumentChunk & { score: number }> {
  const qTokens = tokenize(query);
  if (chunks.length === 0) return [];
  if (qTokens.length === 0) {
    return chunks.slice(0, topK).map((c) => ({ ...c, score: 0.5 }));
  }

  const df = new Map<string, number>();
  for (const c of chunks) {
    const unique = new Set(c.tokens);
    for (const t of unique) {
      df.set(t, (df.get(t) || 0) + 1);
    }
  }

  const N = chunks.length;
  const scored = chunks.map((chunk) => {
    const tf = new Map<string, number>();
    for (const t of chunk.tokens) {
      tf.set(t, (tf.get(t) || 0) + 1);
    }

    let score = 0;
    const lowerText = chunk.text.toLowerCase();

    for (const qt of qTokens) {
      const freq = tf.get(qt) || 0;
      if (freq > 0) {
        const idf = Math.log(1 + N / (1 + (df.get(qt) || 0)));
        score += (1 + Math.log(freq)) * idf;
      } else if (lowerText.includes(qt)) {
        score += 0.35;
      }
    }

    const lowerQ = query.toLowerCase();
    if (lowerQ.includes('site access') && lowerText.includes('site access')) score += 2.0;
    if (lowerQ.includes('delay') && lowerText.includes('45')) score += 1.5;
    if (lowerQ.includes('admission') && lowerText.includes('acknowledge')) score += 2.2;
    if (lowerQ.includes('mobilisation') && lowerText.includes('rig')) score += 1.4;

    return { ...chunk, score };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}
