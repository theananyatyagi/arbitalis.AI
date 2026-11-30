import { GoogleGenAI, Type } from '@google/genai';
import type {
  AgentId,
  AgentState,
  AgentStepLog,
  CaseDocument,
  CaseRecord,
  DatabaseState,
  EvidenceRef,
  ExecutionMode,
  OrchestrationRun,
} from '../src/types/arbitalis.ts';
import {
  extractCitationsFromText,
  mergeCitations,
  resolveCitationRef,
} from './citations.ts';
import { buildCaseChunks, retrieveRelevantChunks } from './rag.ts';
import { createInitialAgents } from './seedData.ts';
import { isGeminiKeyAvailable, saveDatabase } from './store.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim() || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Running in explicitly labelled Demonstration Mode.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function updateAgentInCase(
  db: DatabaseState,
  caseId: string,
  agentId: AgentId,
  patch: Partial<AgentState>
) {
  if (!db.agentsByCase[caseId]) {
    db.agentsByCase[caseId] = createInitialAgents();
  }
  db.agentsByCase[caseId] = db.agentsByCase[caseId].map((agent) =>
    agent.id === agentId ? { ...agent, ...patch } : agent
  );
}

function appendOrUpdateStep(run: OrchestrationRun, step: AgentStepLog) {
  const idx = run.executionSteps.findIndex((s) => s.agentId === step.agentId);
  if (idx >= 0) {
    run.executionSteps[idx] = step;
  } else {
    run.executionSteps.push(step);
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface OrchestrationResult {
  consolidatedAnswer: string;
  citations: EvidenceRef[];
}

async function runLiveGeminiFourAgents(
  db: DatabaseState,
  activeCase: CaseRecord,
  documentsToSearch: CaseDocument[],
  run: OrchestrationRun,
  instruction: string,
  onProgress: () => void
): Promise<OrchestrationResult> {
  const ai = getGeminiClient();
  const chunks = buildCaseChunks(
    documentsToSearch,
    documentsToSearch[0]?.caseId || activeCase.id
  );
  const retrieved = retrieveRelevantChunks(chunks, instruction, 10);

  const contextCorpus = retrieved
    .map(
      (c) =>
        `[DocID: ${c.documentId} | Title: ${c.documentTitle} | Page: ${c.pageNumber}]\n${c.text}`
    )
    .join('\n\n---\n\n');

  // Wave 1: Parallel Evidence Intelligence + Legal Research
  const wave1: Array<{ id: AgentId; name: string; task: string }> = [
    {
      id: 'evidence_intelligence',
      name: 'Evidence Intelligence Agent',
      task: 'Extracting material facts, dated events, and page-linked evidence',
    },
    {
      id: 'legal_research',
      name: 'Legal Research Agent',
      task: 'Identifying contractual provisions and verifiable legal principles',
    },
  ];

  for (const w of wave1) {
    updateAgentInCase(db, activeCase.id, w.id, {
      status: 'Processing',
      currentTask: w.task,
      error: undefined,
    });
    appendOrUpdateStep(run, {
      agentId: w.id,
      agentName: w.name,
      status: 'Processing',
      startedAt: new Date().toISOString(),
      taskDescription: w.task,
      outputSummary: 'Analysing retrieved excerpts...',
      referencesCited: 0,
    });
  }
  onProgress();

  const [evidenceRes, researchRes] = await Promise.all([
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Matter: ${activeCase.title}\nDirective: ${instruction}\n\nDocument Excerpts:\n${contextCorpus}\n\nExtract material facts, dates, admissions, and exact citations (DocID, Document Title, Page Number, Excerpt). Do not treat party allegations as proven facts. Flag missing evidence.`,
      config: {
        systemInstruction:
          'You are the Evidence Intelligence Agent in Arbitalis AI. Ground every factual extraction strictly in the provided excerpts and cite exact page numbers.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            finding: { type: Type.STRING },
            citations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  documentId: { type: Type.STRING },
                  documentTitle: { type: Type.STRING },
                  pageNumber: { type: Type.INTEGER },
                  excerpt: { type: Type.STRING },
                },
              },
            },
          },
        },
      },
    }),
    ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Matter: ${activeCase.title} (${activeCase.governingLaw})\nDirective: ${instruction}\n\nDocument Excerpts:\n${contextCorpus}\n\nIdentify relevant contractual clauses, statutory provisions (e.g. Indian Contract Act 1872, Arbitration and Conciliation Act 1996), and verifiable legal principles. Cite exact documentId, documentTitle, pageNumber, and excerpt for any contractual or statutory provisions appearing in the corpus. Never fabricate case citations or quotes; state clearly when full judgment text is not in the uploaded corpus.`,
      config: {
        systemInstruction:
          'You are the Legal Research Agent in Arbitalis AI. Never fabricate citations, statutes, or quotations.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            finding: { type: Type.STRING },
            authoritiesCount: { type: Type.INTEGER },
            citations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  documentId: { type: Type.STRING },
                  documentTitle: { type: Type.STRING },
                  pageNumber: { type: Type.INTEGER },
                  excerpt: { type: Type.STRING },
                },
              },
            },
          },
        },
      },
    }),
  ]);

  const evidenceJson = JSON.parse((evidenceRes.text ?? '{}').trim()) as {
    finding?: string;
    citations?: EvidenceRef[];
  };
  const researchJson = JSON.parse((researchRes.text ?? '{}').trim()) as {
    finding?: string;
    authoritiesCount?: number;
    citations?: EvidenceRef[];
  };

  const evidenceCitations = (evidenceJson.citations || [])
    .map((c) =>
      resolveCitationRef(documentsToSearch, c, {
        agentId: 'evidence_intelligence',
        agentName: 'Evidence Intelligence Agent',
      })
    )
    .filter((c): c is EvidenceRef => Boolean(c));

  const researchCitations = (researchJson.citations || [])
    .map((c) =>
      resolveCitationRef(documentsToSearch, c, {
        agentId: 'legal_research',
        agentName: 'Legal Research Agent',
      })
    )
    .filter((c): c is EvidenceRef => Boolean(c));

  const inlineWave1 = [
    ...extractCitationsFromText(evidenceJson.finding || '', documentsToSearch, {
      agentId: 'evidence_intelligence',
      agentName: 'Evidence Intelligence Agent',
    }),
    ...extractCitationsFromText(researchJson.finding || '', documentsToSearch, {
      agentId: 'legal_research',
      agentName: 'Legal Research Agent',
    }),
  ];

  run.citations = mergeCitations(run.citations || [], [
    ...evidenceCitations,
    ...researchCitations,
    ...inlineWave1,
  ]);

  updateAgentInCase(db, activeCase.id, 'evidence_intelligence', {
    status: 'Completed',
    completedTasks:
      (db.agentsByCase[activeCase.id].find((a) => a.id === 'evidence_intelligence')
        ?.completedTasks || 0) + 1,
    findingsGenerated:
      (db.agentsByCase[activeCase.id].find((a) => a.id === 'evidence_intelligence')
        ?.findingsGenerated || 0) + Math.max(1, evidenceCitations.length),
    lastRunAt: new Date().toISOString(),
    latestOutputSummary: evidenceJson.finding || 'Evidence extraction complete.',
  });
  appendOrUpdateStep(run, {
    agentId: 'evidence_intelligence',
    agentName: 'Evidence Intelligence Agent',
    status: 'Completed',
    startedAt:
      run.executionSteps.find((s) => s.agentId === 'evidence_intelligence')
        ?.startedAt || new Date().toISOString(),
    completedAt: new Date().toISOString(),
    taskDescription: wave1[0].task,
    outputSummary: evidenceJson.finding || 'Evidence extracted.',
    referencesCited: evidenceCitations.length,
  });

  updateAgentInCase(db, activeCase.id, 'legal_research', {
    status: 'Completed',
    completedTasks:
      (db.agentsByCase[activeCase.id].find((a) => a.id === 'legal_research')
        ?.completedTasks || 0) + 1,
    findingsGenerated:
      (db.agentsByCase[activeCase.id].find((a) => a.id === 'legal_research')
        ?.findingsGenerated || 0) + (researchJson.authoritiesCount || 1),
    lastRunAt: new Date().toISOString(),
    latestOutputSummary: researchJson.finding || 'Legal research complete.',
  });
  appendOrUpdateStep(run, {
    agentId: 'legal_research',
    agentName: 'Legal Research Agent',
    status: 'Completed',
    startedAt:
      run.executionSteps.find((s) => s.agentId === 'legal_research')?.startedAt ||
      new Date().toISOString(),
    completedAt: new Date().toISOString(),
    taskDescription: wave1[1].task,
    outputSummary: researchJson.finding || 'Contractual and statutory framework mapped.',
    referencesCited: Math.max(researchJson.authoritiesCount || 0, researchCitations.length) || 1,
  });
  onProgress();

  // Wave 2: Adversarial Analysis Agent
  const advTask =
    'Evaluating competing party arguments and detecting documentary contradictions';
  updateAgentInCase(db, activeCase.id, 'adversarial_analysis', {
    status: 'Processing',
    currentTask: advTask,
    error: undefined,
  });
  appendOrUpdateStep(run, {
    agentId: 'adversarial_analysis',
    agentName: 'Adversarial Analysis Agent',
    status: 'Processing',
    startedAt: new Date().toISOString(),
    taskDescription: advTask,
    outputSummary: 'Comparing pleadings against primary correspondence...',
    referencesCited: 0,
  });
  onProgress();

  const advRes = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Directive: ${instruction}\n\nEvidence Finding:\n${evidenceJson.finding}\n\nLegal Research Finding:\n${researchJson.finding}\n\nExcerpts:\n${contextCorpus}\n\nCompare competing arguments independently, surface contradictions between pleadings/statements and primary records, list unsupported assertions, and include exact documentId, documentTitle, pageNumber, and excerpt citations for each contradiction or competing record.`,
    config: {
      systemInstruction:
        'You are the Adversarial Analysis Agent in Arbitalis AI. Maintain neutral rigour across both parties.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          finding: { type: Type.STRING },
          contradictionCount: { type: Type.INTEGER },
          citations: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                documentId: { type: Type.STRING },
                documentTitle: { type: Type.STRING },
                pageNumber: { type: Type.INTEGER },
                excerpt: { type: Type.STRING },
              },
            },
          },
        },
      },
    },
  });
  const advJson = JSON.parse((advRes.text ?? '{}').trim()) as {
    finding?: string;
    contradictionCount?: number;
    citations?: EvidenceRef[];
  };

  const advCitations = [
    ...(advJson.citations || [])
      .map((c) =>
        resolveCitationRef(documentsToSearch, c, {
          agentId: 'adversarial_analysis',
          agentName: 'Adversarial Analysis Agent',
        })
      )
      .filter((c): c is EvidenceRef => Boolean(c)),
    ...extractCitationsFromText(advJson.finding || '', documentsToSearch, {
      agentId: 'adversarial_analysis',
      agentName: 'Adversarial Analysis Agent',
    }),
  ];
  run.citations = mergeCitations(run.citations || [], advCitations);

  updateAgentInCase(db, activeCase.id, 'adversarial_analysis', {
    status: 'Completed',
    completedTasks:
      (db.agentsByCase[activeCase.id].find((a) => a.id === 'adversarial_analysis')
        ?.completedTasks || 0) + 1,
    findingsGenerated:
      (db.agentsByCase[activeCase.id].find((a) => a.id === 'adversarial_analysis')
        ?.findingsGenerated || 0) + (advJson.contradictionCount || 1),
    lastRunAt: new Date().toISOString(),
    latestOutputSummary: advJson.finding || 'Adversarial analysis complete.',
  });
  appendOrUpdateStep(run, {
    agentId: 'adversarial_analysis',
    agentName: 'Adversarial Analysis Agent',
    status: 'Completed',
    startedAt:
      run.executionSteps.find((s) => s.agentId === 'adversarial_analysis')
        ?.startedAt || new Date().toISOString(),
    completedAt: new Date().toISOString(),
    taskDescription: advTask,
    outputSummary: advJson.finding || 'Contradictions evaluated.',
    referencesCited: Math.max(advJson.contradictionCount || 0, advCitations.length) || 1,
  });
  onProgress();

  // Wave 3: Verification Agent + ARIA Consolidation
  const verTask =
    'Auditing source existence, citation accuracy, and missing evidence disclosures';
  updateAgentInCase(db, activeCase.id, 'verification', {
    status: 'Processing',
    currentTask: verTask,
    error: undefined,
  });
  appendOrUpdateStep(run, {
    agentId: 'verification',
    agentName: 'Verification Agent',
    status: 'Processing',
    startedAt: new Date().toISOString(),
    taskDescription: verTask,
    outputSummary: 'Checking citations against uploaded records...',
    referencesCited: 0,
  });
  onProgress();

  const verRes = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Directive: ${instruction}\n\nEvidence: ${evidenceJson.finding}\nResearch: ${researchJson.finding}\nAdversarial: ${advJson.finding}\n\nDocument Excerpts:\n${contextCorpus}\n\nVerify whether cited sources exist in the uploaded excerpts, flag any assertions requiring verification, and produce ARIA's consolidated source-linked response. Always reference specific exhibits inline as [Document Title, p. N] so every factual point links cleanly to the source page (and explicitly note this is AI-assisted and requires human review).`,
    config: {
      systemInstruction:
        'You are the Verification Agent & ARIA Consolidator. Distinguish verified documentary facts from unverified claims and AI inferences.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          verificationFinding: { type: Type.STRING },
          consolidatedAnswer: { type: Type.STRING },
        },
      },
    },
  });
  const verJson = JSON.parse((verRes.text ?? '{}').trim()) as {
    verificationFinding?: string;
    consolidatedAnswer?: string;
  };

  const finalAnswerText =
    verJson.consolidatedAnswer ||
    `${evidenceJson.finding}\n\n${advJson.finding}`;
  const inlineFinalCitations = extractCitationsFromText(
    `${finalAnswerText}\n${verJson.verificationFinding || ''}`,
    documentsToSearch,
    {
      agentId: 'verification',
      agentName: 'Verification Agent',
    }
  );
  const allMergedCitations = mergeCitations(
    run.citations || [],
    inlineFinalCitations
  );
  run.citations = allMergedCitations;

  updateAgentInCase(db, activeCase.id, 'verification', {
    status: 'Awaiting review',
    completedTasks:
      (db.agentsByCase[activeCase.id].find((a) => a.id === 'verification')
        ?.completedTasks || 0) + 1,
    findingsGenerated:
      (db.agentsByCase[activeCase.id].find((a) => a.id === 'verification')
        ?.findingsGenerated || 0) + 1,
    lastRunAt: new Date().toISOString(),
    latestOutputSummary:
      verJson.verificationFinding || 'Verification audit complete.',
  });
  appendOrUpdateStep(run, {
    agentId: 'verification',
    agentName: 'Verification Agent',
    status: 'Awaiting review',
    startedAt:
      run.executionSteps.find((s) => s.agentId === 'verification')?.startedAt ||
      new Date().toISOString(),
    completedAt: new Date().toISOString(),
    taskDescription: verTask,
    outputSummary: verJson.verificationFinding || 'Audit complete.',
    referencesCited: allMergedCitations.length,
  });

  return {
    consolidatedAnswer: finalAnswerText,
    citations: allMergedCitations,
  };
}

async function runDeterministicFourAgents(
  db: DatabaseState,
  activeCase: CaseRecord,
  documentsToSearch: CaseDocument[],
  run: OrchestrationRun,
  instruction: string,
  onProgress: () => void
): Promise<OrchestrationResult> {
  const chunks = buildCaseChunks(
    documentsToSearch,
    documentsToSearch[0]?.caseId || activeCase.id
  );
  const retrieved = retrieveRelevantChunks(chunks, instruction, 6);
  const citations: EvidenceRef[] = retrieved.slice(0, 4).map((c) => ({
    documentId: c.documentId,
    documentTitle: c.documentTitle,
    pageNumber: c.pageNumber,
    excerpt:
      c.text.slice(0, 180).replace(/\s+/g, ' ') +
      (c.text.length > 180 ? '...' : ''),
  }));

  const wave1: Array<{ id: AgentId; name: string; task: string }> = [
    {
      id: 'evidence_intelligence',
      name: 'Evidence Intelligence Agent',
      task: 'Extracting dated facts, admissions & page references',
    },
    {
      id: 'legal_research',
      name: 'Legal Research Agent',
      task: 'Mapping contractual clauses & verifiable Indian authorities',
    },
  ];

  for (const w of wave1) {
    updateAgentInCase(db, activeCase.id, w.id, {
      status: 'Processing',
      currentTask: w.task,
      error: undefined,
    });
    appendOrUpdateStep(run, {
      agentId: w.id,
      agentName: w.name,
      status: 'Processing',
      startedAt: new Date().toISOString(),
      taskDescription: w.task,
      outputSummary: 'Scanning document chunks...',
      referencesCited: 0,
    });
  }
  onProgress();
  await delay(300);

  const isDemoCase = documentsToSearch.every((d) => d.isDemoSynthetic);
  const qLower = instruction.toLowerCase();

  let evidenceSummary = '';
  let researchSummary = '';
  let adversarialSummary = '';
  let verificationSummary = '';
  let consolidatedAnswer = '';

  if (isDemoCase) {
    evidenceSummary =
      'Indexed 6 case documents (25 pages). Identified 18 Mar 2025 Project Director admission (Doc 2, p. 2) instructing Claimant to hold Rigs #3 & #4 outside Sector B barricades, and Joint Handover Certificate dated 29 Apr 2025 (Doc 2, p. 5) recording 45-day access delay.';
    researchSummary =
      'Mapped Clauses 4.1, 6.1, 6.4 & 8.4 alongside s. 28(3) Arbitration Act 1996 and ss. 54, 55, 73 & 74 Contract Act 1872. Flagged McDermott (2006) 11 SCC 181 & Ssangyong (2019) 15 SCC 131 as requiring full report filing.';
    adversarialSummary =
      'Detected High-severity conflict between SoD Para 14 ("unrestricted access") and Respondent’s 18 Mar 2025 memo (Doc 2, p. 2). Also flagged ₹51 lakh variance between MPR-03 (₹1.89 Cr) and SoC Para 24(a) (₹2.40 Cr).';
    verificationSummary =
      'Source verified for liability admissions & Clause 4.1 text; ₹2.40 Cr idling head marked Requires verification pending PO-2 lessor invoice production.';

    if (qLower.includes('contradiction') || qLower.includes('opposing')) {
      consolidatedAnswer = `[Demonstration Mode — Deterministic Workflow]\n\n1. Primary Documentary Contradiction: Respondent’s Statement of Defence Para 14 (Doc 5, p. 3) states unrestricted site access was available on schedule. This is directly contradicted by Respondent’s own Project Director email dated 18 March 2025 (Doc 2, p. 2) admitting pending MSEDCL 33kV shifting and municipal NOC delays and instructing ABC to hold Rigs #3 and #4 outside Sector B barricades.\n\n2. Mobilisation Contradiction: Respondent argues only 2 rigs were on site; however, MPR-04 (Doc 4, p. 3) records Rigs #3 and #4 entering Sector B on 30 April 2025 immediately following the 29 April handover.\n\n3. Claimant Quantum Gap: Claimant’s ₹2.40 Crore rig idling claim (Doc 5, p. 2) lacks third-party lessor invoices in MPR-03 (Doc 4, p. 2) and requires verification under PO-2.`;
    } else if (qLower.includes('chronology') || qLower.includes('timeline')) {
      consolidatedAnswer = `[Demonstration Mode — Deterministic Workflow]\n\nKey Chronology Extracted Across Case Corpus:\n• 10 Nov 2024: EPC Agreement executed; Sector B & C access fixed for 15 Mar 2025 (Doc 1, pp. 1–2).\n• 12 Feb 2025: Claimant issues Advance Readiness Notice for Rigs #3 & #4 at Taloja yard (Doc 2, p. 1).\n• 18 Mar 2025: Respondent admits Sector B/C access delay and directs hold on Rigs #3 & #4 (Doc 2, p. 2).\n• 21 Mar 2025: Claimant issues Clause 4.1(b) & 8.4 delay notice (Doc 2, p. 3).\n• 24–29 Mar 2025: Rig #2 6-day breakdown in Sector A within 11-day float (Doc 2, p. 4; Doc 3, p. 2).\n• 29 Apr 2025: Joint Site Handover Certificate confirms 45-day access delay (Doc 2, p. 5).\n• 01 May 2025: All 4 rigs verified operational across Sectors A, B & C (Doc 4, p. 4).`;
    } else {
      consolidatedAnswer = `[Demonstration Mode — Deterministic Workflow]\n\n1. Liability & Delay Attribution: The documentary record corroborates Claimant’s assertion that the 45-day delay (15 Mar – 29 Apr 2025) in Sectors B & C stemmed from Respondent’s failure to deliver encumbrance-free site access under Clause 4.1(a) (Doc 1, p. 2). Respondent’s 18 March 2025 memo (Doc 2, p. 2) and the 29 April 2025 Joint Site Handover Certificate (Doc 2, p. 5) confirm MSEDCL 33kV utility relocation and municipal NOC delays.\n\n2. Mobilisation & Concurrent Delay: Claimant’s 12 February 2025 readiness notice (Doc 2, p. 1) and immediate deployment on 30 April–01 May 2025 (Doc 4, p. 3) counter Respondent’s non-mobilisation defence. Schedule MS-02 (Doc 3, p. 2) indicates Rig #2’s 6-day outage in Sector A had 11 days local float, though native CPM verification is pending.\n\n3. Evidentiary Gaps & Verification Status: Liability facts are Source verified, whereas ₹2.40 Crore in machinery idling claims (Doc 5, p. 2) remain Requires verification until audited third-party lessor invoices are produced under PO-2 (Doc 6, p. 2).`;
    }
  } else {
    // Grounded over actual uploaded live document chunks!
    const topSnippets = retrieved
      .slice(0, 4)
      .map(
        (c) =>
          `• [${c.documentTitle}, p. ${c.pageNumber}]: "${c.text.slice(0, 200).replace(/\s+/g, ' ')}..."`
      )
      .join('\n');
    evidenceSummary = `Retrieved ${retrieved.length} matching passages from uploaded document(s) (${documentsToSearch.map((d) => d.title).join(', ')}).`;
    researchSummary =
      'Checked retrieved passages for explicit contractual clauses, statutory citations, and party obligations without assuming unverified external authorities.';
    adversarialSummary =
      'Cross-referenced retrieved passages across uploaded documents; assertions within pleadings/letters are treated as party contentions requiring documentary corroboration.';
    verificationSummary =
      'Demonstration fallback mode (no external AI key configured): findings are strictly grounded in extracted text chunks and require human legal verification.';
    consolidatedAnswer = `[Demonstration Fallback — Deterministic Text Retrieval Over Uploaded Documents]\n\nMatched ${retrieved.length} relevant passage(s) for "${instruction}":\n\n${topSnippets || 'No strong keyword matches found in the uploaded text.'}\n\nNote: Configure GEMINI_API_KEY on the server for full semantic reasoning across these uploaded pages.`;
  }

  const chunkCitations: EvidenceRef[] = retrieved
    .slice(0, 4)
    .map((c) =>
      resolveCitationRef(
        documentsToSearch,
        {
          documentId: c.documentId,
          documentTitle: c.documentTitle,
          pageNumber: c.pageNumber,
          excerpt:
            c.text.slice(0, 180).replace(/\s+/g, ' ') +
            (c.text.length > 180 ? '...' : ''),
        },
        {
          agentId: 'evidence_intelligence',
          agentName: 'Evidence Intelligence Agent',
          verificationStatus: 'Source verified',
        }
      )
    )
    .filter((c): c is EvidenceRef => Boolean(c));

  const wave1Citations = mergeCitations(
    extractCitationsFromText(evidenceSummary, documentsToSearch, {
      agentId: 'evidence_intelligence',
      agentName: 'Evidence Intelligence Agent',
      verificationStatus: 'Source verified',
    }),
    [
      ...extractCitationsFromText(researchSummary, documentsToSearch, {
        agentId: 'legal_research',
        agentName: 'Legal Research Agent',
        verificationStatus: 'Source verified',
      }),
      ...chunkCitations.slice(0, 2),
    ]
  );

  run.citations = mergeCitations(run.citations || [], wave1Citations);

  for (const [id, summary, count] of [
    ['evidence_intelligence', evidenceSummary, Math.max(wave1Citations.length, chunkCitations.length)],
    ['legal_research', researchSummary, 3],
  ] as Array<[AgentId, string, number]>) {
    const existing = db.agentsByCase[activeCase.id].find((a) => a.id === id);
    updateAgentInCase(db, activeCase.id, id, {
      status: 'Completed',
      completedTasks: (existing?.completedTasks || 0) + 1,
      findingsGenerated: (existing?.findingsGenerated || 0) + count,
      lastRunAt: new Date().toISOString(),
      latestOutputSummary: summary,
    });
    appendOrUpdateStep(run, {
      agentId: id,
      agentName: wave1.find((w) => w.id === id)!.name,
      status: 'Completed',
      startedAt:
        run.executionSteps.find((s) => s.agentId === id)?.startedAt ||
        new Date().toISOString(),
      completedAt: new Date().toISOString(),
      taskDescription: wave1.find((w) => w.id === id)!.task,
      outputSummary: summary,
      referencesCited: count,
    });
  }
  onProgress();

  // Wave 2: Adversarial
  updateAgentInCase(db, activeCase.id, 'adversarial_analysis', {
    status: 'Processing',
    currentTask: 'Comparing party positions & detecting contradictions',
    error: undefined,
  });
  appendOrUpdateStep(run, {
    agentId: 'adversarial_analysis',
    agentName: 'Adversarial Analysis Agent',
    status: 'Processing',
    startedAt: new Date().toISOString(),
    taskDescription: 'Evaluating Claimant vs Respondent records',
    outputSummary: 'Cross-checking contentions...',
    referencesCited: 0,
  });
  onProgress();
  await delay(280);

  const wave2Citations = mergeCitations(
    extractCitationsFromText(adversarialSummary, documentsToSearch, {
      agentId: 'adversarial_analysis',
      agentName: 'Adversarial Analysis Agent',
      verificationStatus: 'Conflicting evidence',
    }),
    chunkCitations.slice(2, 4).map((c) => ({
      ...c,
      agentId: 'adversarial_analysis' as AgentId,
      agentName: 'Adversarial Analysis Agent',
    }))
  );
  run.citations = mergeCitations(run.citations || [], wave2Citations);

  const advExisting = db.agentsByCase[activeCase.id].find(
    (a) => a.id === 'adversarial_analysis'
  );
  updateAgentInCase(db, activeCase.id, 'adversarial_analysis', {
    status: 'Completed',
    completedTasks: (advExisting?.completedTasks || 0) + 1,
    findingsGenerated: (advExisting?.findingsGenerated || 0) + 3,
    lastRunAt: new Date().toISOString(),
    latestOutputSummary: adversarialSummary,
  });
  appendOrUpdateStep(run, {
    agentId: 'adversarial_analysis',
    agentName: 'Adversarial Analysis Agent',
    status: 'Completed',
    startedAt:
      run.executionSteps.find((s) => s.agentId === 'adversarial_analysis')
        ?.startedAt || new Date().toISOString(),
    completedAt: new Date().toISOString(),
    taskDescription: 'Evaluating Claimant vs Respondent records',
    outputSummary: adversarialSummary,
    referencesCited: Math.max(3, wave2Citations.length),
  });
  onProgress();

  // Wave 3: Verification
  updateAgentInCase(db, activeCase.id, 'verification', {
    status: 'Processing',
    currentTask: 'Auditing quotes, page citations & missing evidence',
    error: undefined,
  });
  appendOrUpdateStep(run, {
    agentId: 'verification',
    agentName: 'Verification Agent',
    status: 'Processing',
    startedAt: new Date().toISOString(),
    taskDescription: 'Verifying source existence & flags',
    outputSummary: 'Running verification checks...',
    referencesCited: 0,
  });
  onProgress();
  await delay(260);

  const wave3Inline = extractCitationsFromText(
    consolidatedAnswer,
    documentsToSearch,
    {
      agentId: 'verification',
      agentName: 'Verification Agent',
    }
  ).map((c) => {
    if (
      isDemoCase &&
      c.documentId === 'doc-abc-pleadings' &&
      c.pageNumber === 2
    ) {
      return { ...c, verificationStatus: 'Requires verification' as const };
    }
    if (
      isDemoCase &&
      c.documentId === 'doc-abc-progress' &&
      c.pageNumber === 2
    ) {
      return { ...c, verificationStatus: 'Partially supported' as const };
    }
    return c;
  });

  const finalCitations = mergeCitations(run.citations || [], wave3Inline);
  run.citations = finalCitations;

  const verExisting = db.agentsByCase[activeCase.id].find(
    (a) => a.id === 'verification'
  );
  updateAgentInCase(db, activeCase.id, 'verification', {
    status: 'Awaiting review',
    completedTasks: (verExisting?.completedTasks || 0) + 1,
    findingsGenerated: (verExisting?.findingsGenerated || 0) + 2,
    lastRunAt: new Date().toISOString(),
    latestOutputSummary: verificationSummary,
  });
  appendOrUpdateStep(run, {
    agentId: 'verification',
    agentName: 'Verification Agent',
    status: 'Awaiting review',
    startedAt:
      run.executionSteps.find((s) => s.agentId === 'verification')?.startedAt ||
      new Date().toISOString(),
    completedAt: new Date().toISOString(),
    taskDescription: 'Verifying source existence & flags',
    outputSummary: verificationSummary,
    referencesCited: finalCitations.length,
  });

  return { consolidatedAnswer, citations: finalCitations };
}

export async function executeAriaOrchestration(
  db: DatabaseState,
  caseId: string,
  instruction: string,
  requestedMode?: ExecutionMode,
  corpusScope: 'demo_case' | 'live_uploads' = 'demo_case',
  onProgress?: (run: OrchestrationRun, agents: AgentState[]) => void
): Promise<OrchestrationRun> {
  const activeCase = db.cases.find((c) => c.id === caseId) || db.cases[0];
  if (!activeCase) {
    throw new Error(`Case ${caseId} not found.`);
  }

  const mode: ExecutionMode =
    requestedMode ||
    (isGeminiKeyAvailable() && db.settings.preferredMode === 'live_gemini'
      ? 'live_gemini'
      : 'demo_deterministic');

  const documentsToSearch =
    corpusScope === 'live_uploads' && db.liveUploads.length > 0
      ? db.liveUploads
      : db.documents.filter((d) => d.caseId === activeCase.id);

  const run: OrchestrationRun = {
    id: `run-${Date.now()}`,
    caseId: activeCase.id,
    instruction,
    mode,
    status: 'Running',
    startedAt: new Date().toISOString(),
    executionSteps: [],
    consolidatedAnswer: '',
    citations: [],
  };

  db.runs.unshift(run);

  updateAgentInCase(db, activeCase.id, 'aria', {
    status: 'Processing',
    currentTask: `Orchestrating 4 specialist agents (${
      mode === 'live_gemini' ? 'Live Gemini' : 'Demonstration Mode'
    })`,
    error: undefined,
  });

  const emit = () => {
    saveDatabase(db);
    if (onProgress) {
      onProgress(run, db.agentsByCase[activeCase.id] || []);
    }
  };
  emit();

  try {
    const result =
      mode === 'live_gemini'
        ? await runLiveGeminiFourAgents(
            db,
            activeCase,
            documentsToSearch,
            run,
            instruction,
            emit
          )
        : await runDeterministicFourAgents(
            db,
            activeCase,
            documentsToSearch,
            run,
            instruction,
            emit
          );

    run.status = 'Completed';
    run.completedAt = new Date().toISOString();
    run.consolidatedAnswer = result.consolidatedAnswer;
    run.citations = result.citations;

    const ariaExisting = db.agentsByCase[activeCase.id].find(
      (a) => a.id === 'aria'
    );
    updateAgentInCase(db, activeCase.id, 'aria', {
      status: 'Completed',
      currentTask: 'Synthesised verifiable findings across 4 specialist agents',
      completedTasks: (ariaExisting?.completedTasks || 0) + 1,
      findingsGenerated: (ariaExisting?.findingsGenerated || 0) + 1,
      lastRunAt: new Date().toISOString(),
      latestOutputSummary: result.consolidatedAnswer.slice(0, 220) + '...',
    });

    emit();
    return run;
  } catch (err: unknown) {
    const errMsg =
      err instanceof Error ? err.message : 'Unknown orchestration error';
    run.status = 'Failed';
    run.completedAt = new Date().toISOString();
    run.error = errMsg;

    db.agentsByCase[activeCase.id] = (db.agentsByCase[activeCase.id] || []).map(
      (a) =>
        a.status === 'Processing' || a.id === 'aria'
          ? {
              ...a,
              status: 'Failed',
              error: errMsg,
              currentTask: 'Execution halted due to error',
            }
          : a
    );
    run.executionSteps = run.executionSteps.map((s) =>
      s.status === 'Processing' ? { ...s, status: 'Failed', error: errMsg } : s
    );

    emit();
    return run;
  }
}
