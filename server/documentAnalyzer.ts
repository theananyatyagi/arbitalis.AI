import { GoogleGenAI, Type } from '@google/genai';
import type {
  CaseDocument,
  DocumentAnalysisOption,
  ExecutionMode,
  LiveAuthorityClassification,
  LiveDocumentAnalysisResult,
  LiveFindingItem,
  VerificationStatus,
} from '../src/types/arbitalis.ts';
import { isGeminiKeyAvailable } from './store.ts';

function normalizeVerificationStatus(val?: string): VerificationStatus {
  const allowed: VerificationStatus[] = [
    'Source verified',
    'Partially supported',
    'Requires verification',
    'Conflicting evidence',
  ];
  if (val && allowed.includes(val as VerificationStatus)) {
    return val as VerificationStatus;
  }
  return 'Requires verification';
}

function buildDeterministicAnalysisFromUploads(
  docs: CaseDocument[],
  option: DocumentAnalysisOption
): LiveDocumentAnalysisResult {
  const keyFindings: LiveFindingItem[] = [];
  const importantClauses: LiveFindingItem[] = [];
  const issuesAndContradictions: LiveFindingItem[] = [];
  const furtherInvestigation: LiveFindingItem[] = [];
  const legalAuthorities: LiveAuthorityClassification[] = [];

  const seenAuthorities = new Set<string>();

  for (const doc of docs) {
    for (const page of doc.pages) {
      const sentences = page.text
        .split(/(?<=[.!?])\s+|\n+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 25);

      for (const s of sentences) {
        // Detect clauses / articles / obligations
        if (
          /clause|article|section|schedule|shall\s|obligation|indemnit|terminat|arbitrat|limitation|liability|notice/i.test(
            s
          ) &&
          importantClauses.length < 10
        ) {
          const clauseMatch = s.match(
            /(?:Clause|Article|Section|Para(?:graph)?)\s+[\d.()a-zA-Z-]+/i
          );
          importantClauses.push({
            id: `clause-${doc.id}-p${page.pageNumber}-${importantClauses.length}`,
            title: clauseMatch
              ? `Provision Referenced: ${clauseMatch[0]}`
              : `Contractual / Legal Provision (Page ${page.pageNumber})`,
            explanation: `Extracted textual provision from ${doc.title}. Requires review in light of the full instrument and governing law.`,
            sourceDocumentId: doc.id,
            sourceDocumentName: doc.title,
            pageOrSection: clauseMatch ? `${clauseMatch[0]} · p. ${page.pageNumber}` : `Page ${page.pageNumber}`,
            pageNumber: page.pageNumber,
            supportingExcerpt: s.slice(0, 260),
            verificationStatus: 'Source verified',
            distinctionType: 'Document Provision',
          });
        }

        // Detect factual assertions, dates, amounts
        if (
          /\b(?:20\d{2}|19\d{2})\b|₹|inr|usd|\$|crore|lakh|million|delay|claim|breach|payment|access|deliver/i.test(
            s
          ) &&
          keyFindings.length < 12
        ) {
          const isAllegation = /allege|claim|contend|assert|submit|state|deny|denies/i.test(
            s
          );
          keyFindings.push({
            id: `kf-${doc.id}-p${page.pageNumber}-${keyFindings.length}`,
            title: isAllegation
              ? `Party Contention / Assertion (Page ${page.pageNumber})`
              : `Extracted Record Statement (Page ${page.pageNumber})`,
            explanation: isAllegation
              ? 'Statement framed as a party contention or allegation in the uploaded text; must not be treated as an established fact without corroboration.'
              : 'Dated or quantified statement extracted verbatim from the uploaded document.',
            sourceDocumentId: doc.id,
            sourceDocumentName: doc.title,
            pageOrSection: `Page ${page.pageNumber}`,
            pageNumber: page.pageNumber,
            supportingExcerpt: s.slice(0, 260),
            verificationStatus: isAllegation
              ? 'Requires verification'
              : 'Partially supported',
            distinctionType: 'Extracted Factual Assertion',
          });
        }

        // Detect potential inconsistencies / denials / conflicts
        if (
          /however|notwithstanding|contrary|deny|denies|dispute|inconsistent|fail|without|pending|missing|unpaid|conflict/i.test(
            s
          ) &&
          issuesAndContradictions.length < 8
        ) {
          issuesAndContradictions.push({
            id: `ic-${doc.id}-p${page.pageNumber}-${issuesAndContradictions.length}`,
            title: `Contested Point / Potential Inconsistency (Page ${page.pageNumber})`,
            explanation:
              'Passage indicates a contested assertion, denial, exception, or condition requiring cross-verification against primary records.',
            sourceDocumentId: doc.id,
            sourceDocumentName: doc.title,
            pageOrSection: `Page ${page.pageNumber}`,
            pageNumber: page.pageNumber,
            supportingExcerpt: s.slice(0, 260),
            verificationStatus:
              option === 'contradiction_analysis'
                ? 'Conflicting evidence'
                : 'Requires verification',
            distinctionType: 'AI-Generated Inference',
          });
        }

        // Detect statutory or case law mentions verbatim in document
        const statuteMatch = s.match(
          /(?:Arbitration and Conciliation Act|Indian Contract Act|Companies Act|Code of Civil Procedure|Specific Relief Act|Limitation Act|Section\s+\d+[A-Za-z()]*)/i
        );
        if (statuteMatch && !seenAuthorities.has(statuteMatch[0].toLowerCase())) {
          seenAuthorities.add(statuteMatch[0].toLowerCase());
          legalAuthorities.push({
            citation: statuteMatch[0],
            title: `Mentioned in ${doc.title} (Page ${page.pageNumber})`,
            category: 'Mentioned in uploaded document',
            note: 'Textual mention detected in the uploaded file; full statutory text or judicial authority was not independently retrieved in offline mode.',
          });
        }
      }
    }
  }

  // Fallback if short text had minimal regex hits
  if (keyFindings.length === 0 && docs[0]?.pages[0]) {
    keyFindings.push({
      id: `kf-fallback-1`,
      title: `Primary Uploaded Content (${docs[0].title})`,
      explanation:
        'Extracted opening content from the uploaded document for manual legal review.',
      sourceDocumentId: docs[0].id,
      sourceDocumentName: docs[0].title,
      pageOrSection: 'Page 1',
      pageNumber: 1,
      supportingExcerpt: docs[0].pages[0].text.slice(0, 280),
      verificationStatus: 'Source verified',
      distinctionType: 'Document Provision',
    });
  }

  furtherInvestigation.push({
    id: `inv-1`,
    title: 'Independent Corroboration of Party Assertions',
    explanation:
      'Allegations, quantum figures, and notice compliance claims identified in the uploaded document(s) require cross-checking against contemporaneous correspondence, invoices, and primary site/commercial records.',
    sourceDocumentId: docs[0].id,
    sourceDocumentName: docs[0].title,
    pageOrSection: 'Page 1',
    pageNumber: 1,
    supportingExcerpt: docs[0].pages[0]?.text.slice(0, 180) || '',
    verificationStatus: 'Requires verification',
    distinctionType: 'Legal Analysis',
  });

  if (legalAuthorities.length === 0) {
    legalAuthorities.push({
      citation: 'Governing Statute / Contract Law Verification',
      title: 'Verify Applicable Statutory Framework',
      category: 'Suggested legal research requiring verification',
      note: 'No explicit statutory citation was matched verbatim by deterministic scan; counsel should confirm applicable provisions.',
    });
  }

  const totalPages = docs.reduce((acc, d) => acc + d.pageCount, 0);
  const optionLabel =
    option === 'document_intelligence'
      ? 'Document Intelligence'
      : option === 'contradiction_analysis'
      ? 'Contradiction Analysis'
      : 'Legal Intelligence';

  return {
    id: `live-analysis-${Date.now()}`,
    documentIds: docs.map((d) => d.id),
    documentTitles: docs.map((d) => d.title),
    analysisOption: option,
    mode: 'demo_deterministic',
    analysedAt: new Date().toISOString(),
    executiveSummary: `[Demonstration Deterministic Analysis — No External AI Key Configured]\n\nProcessed ${docs.length} uploaded document(s) (${totalPages} total pages) under "${optionLabel}" mode: ${docs.map((d) => d.fileName).join(', ')}.\n\nExtracted ${keyFindings.length} factual/contention item(s), ${importantClauses.length} contractual or legal provision(s), and ${issuesAndContradictions.length} contested point(s) grounded strictly in the uploaded file text. All assertions appearing in pleadings or correspondence are flagged as party contentions requiring verification rather than established facts.`,
    keyFindings,
    importantClauses,
    issuesAndContradictions,
    furtherInvestigation,
    legalAuthorities,
    disclosures:
      'Demonstration Deterministic Mode: Performed structural text extraction over your actual uploaded document(s) without an external LLM key. All findings are AI-assisted / automated extractions requiring independent human legal review.',
  };
}

export async function analyzeUploadedDocuments(
  docs: CaseDocument[],
  option: DocumentAnalysisOption,
  requestedMode?: ExecutionMode
): Promise<LiveDocumentAnalysisResult> {
  if (docs.length === 0) {
    throw new Error('Upload at least one PDF, DOCX, or TXT document to analyse.');
  }

  const mode: ExecutionMode =
    requestedMode === 'live_gemini' || (!requestedMode && isGeminiKeyAvailable())
      ? 'live_gemini'
      : 'demo_deterministic';

  if (mode === 'demo_deterministic') {
    return buildDeterministicAnalysisFromUploads(docs, option);
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim() || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Switch to Demonstration Mode or configure GEMINI_API_KEY in Settings > Secrets.'
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  // Pack extracted pages with explicit DocID & Page markers (bounded safely for prompt context)
  const corpusParts: string[] = [];
  let charBudget = 60000;
  for (const doc of docs) {
    for (const p of doc.pages) {
      const entry = `[DocID: ${doc.id} | File: ${doc.fileName} | Title: ${doc.title} | Page: ${p.pageNumber}]\n${p.text}`;
      if (charBudget - entry.length < 0) break;
      corpusParts.push(entry);
      charBudget -= entry.length;
    }
  }
  const corpusText = corpusParts.join('\n\n---\n\n');

  const optionFocus =
    option === 'document_intelligence'
      ? 'Option A — Document Intelligence: Extract key facts, dates, parties, contractual obligations, monetary claims, important clauses, and legal issues.'
      : option === 'contradiction_analysis'
      ? 'Option B — Contradiction Analysis: Identify internal inconsistencies, conflicting statements across pages/documents, and unsupported assertions.'
      : 'Option C — Legal Intelligence: Identify potential legal questions, applicable contractual clauses, and relevant statutory provisions or authorities (strictly distinguishing authorities mentioned in the document from suggested research requiring verification).';

  const findingSchema = {
    type: Type.ARRAY,
    items: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        explanation: { type: Type.STRING },
        sourceDocumentId: { type: Type.STRING },
        sourceDocumentName: { type: Type.STRING },
        pageOrSection: { type: Type.STRING },
        pageNumber: { type: Type.INTEGER },
        supportingExcerpt: { type: Type.STRING },
        verificationStatus: { type: Type.STRING },
        distinctionType: { type: Type.STRING },
      },
    },
  };

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Analysis Mode: ${optionFocus}\n\nUploaded Document Corpus:\n${corpusText}\n\nAnalyze ONLY the uploaded document content above. Rules:\n1) Never fabricate citations, judgments, page numbers, or quotations.\n2) Never treat party allegations or pleading assertions as established facts — mark them as "Requires verification" or "Partially supported".\n3) Use verificationStatus values strictly from: "Source verified", "Partially supported", "Requires verification", "Conflicting evidence".\n4) Use distinctionType values strictly from: "Extracted Factual Assertion", "Document Provision", "AI-Generated Inference", "Legal Analysis".\n5) For legalAuthorities, classify each item strictly as "Retrieved and checked", "Mentioned in uploaded document", or "Suggested legal research requiring verification".`,
    config: {
      systemInstruction:
        'You are ARIA inside Arbitalis AI performing live legal document intelligence. Be rigorous, neutral, and strictly grounded in the provided document pages.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          executiveSummary: { type: Type.STRING },
          keyFindings: findingSchema,
          importantClauses: findingSchema,
          issuesAndContradictions: findingSchema,
          furtherInvestigation: findingSchema,
          legalAuthorities: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                citation: { type: Type.STRING },
                title: { type: Type.STRING },
                category: { type: Type.STRING },
                note: { type: Type.STRING },
              },
            },
          },
          disclosures: { type: Type.STRING },
        },
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    executiveSummary?: string;
    keyFindings?: Array<Partial<LiveFindingItem>>;
    importantClauses?: Array<Partial<LiveFindingItem>>;
    issuesAndContradictions?: Array<Partial<LiveFindingItem>>;
    furtherInvestigation?: Array<Partial<LiveFindingItem>>;
    legalAuthorities?: Array<Partial<LiveAuthorityClassification>>;
    disclosures?: string;
  };

  const mapItems = (
    items: Array<Partial<LiveFindingItem>> | undefined,
    prefix: string
  ): LiveFindingItem[] =>
    (items || []).map((item, idx) => {
      const matchedDoc =
        docs.find((d) => d.id === item.sourceDocumentId) || docs[0];
      return {
        id: `${prefix}-${Date.now()}-${idx}`,
        title: item.title || 'Extracted Finding',
        explanation: item.explanation || '',
        sourceDocumentId: matchedDoc.id,
        sourceDocumentName: item.sourceDocumentName || matchedDoc.title,
        pageOrSection: item.pageOrSection || `Page ${item.pageNumber || 1}`,
        pageNumber: Math.max(
          1,
          Math.min(matchedDoc.pageCount, Number(item.pageNumber) || 1)
        ),
        supportingExcerpt: item.supportingExcerpt || '',
        verificationStatus: normalizeVerificationStatus(item.verificationStatus),
        distinctionType:
          item.distinctionType === 'Document Provision' ||
          item.distinctionType === 'AI-Generated Inference' ||
          item.distinctionType === 'Legal Analysis'
            ? item.distinctionType
            : 'Extracted Factual Assertion',
      };
    });

  return {
    id: `live-analysis-${Date.now()}`,
    documentIds: docs.map((d) => d.id),
    documentTitles: docs.map((d) => d.title),
    analysisOption: option,
    mode: 'live_gemini',
    analysedAt: new Date().toISOString(),
    executiveSummary:
      parsed.executiveSummary || 'Live AI document analysis completed.',
    keyFindings: mapItems(parsed.keyFindings, 'kf'),
    importantClauses: mapItems(parsed.importantClauses, 'cl'),
    issuesAndContradictions: mapItems(parsed.issuesAndContradictions, 'ic'),
    furtherInvestigation: mapItems(parsed.furtherInvestigation, 'fi'),
    legalAuthorities: (parsed.legalAuthorities || []).map((a) => ({
      citation: a.citation || 'Reference',
      title: a.title || '',
      category:
        a.category === 'Retrieved and checked' ||
        a.category === 'Mentioned in uploaded document'
          ? a.category
          : 'Suggested legal research requiring verification',
      note: a.note || 'Requires independent legal verification.',
    })),
    disclosures:
      parsed.disclosures ||
      'AI-assisted legal intelligence grounded in uploaded documents. Findings require independent human review and do not constitute legal advice or a binding determination.',
  };
}
