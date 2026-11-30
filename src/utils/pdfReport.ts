import { jsPDF } from 'jspdf';
import type {
  CaseRecord,
  DatabaseState,
  LiveDocumentAnalysisResult,
} from '../types/arbitalis';

function createPdfWriter(title: string, subtitle: string) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 48;
  const maxWidth = pageWidth - margin * 2;
  let y = 52;

  const ensureSpace = (needed = 28) => {
    if (y + needed > pageHeight - 54) {
      doc.addPage();
      y = 52;
    }
  };

  // Top Header Band
  doc.setFillColor(35, 26, 22); // #231A16
  doc.rect(0, 0, pageWidth, 74, 'F');
  doc.setTextColor(247, 243, 236); // #F7F3EC
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('ARBITALIS.AI', margin, 30);

  doc.setTextColor(218, 165, 170);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(title.toUpperCase(), margin, 46);

  doc.setTextColor(196, 185, 173);
  doc.setFontSize(8.5);
  doc.text(subtitle, margin, 60);

  y = 98;

  // Mandatory Notice Box
  doc.setDrawColor(112, 38, 45); // #70262D
  doc.setFillColor(247, 243, 236); // #F7F3EC
  doc.rect(margin, y, maxWidth, 34, 'FD');
  doc.setTextColor(112, 38, 45);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(
    'HUMAN SUPERVISION NOTICE: AI-assisted legal intelligence report requiring independent human review.',
    margin + 10,
    y + 14
  );
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(35, 26, 22);
  doc.text(
    'Not legal advice and not a binding arbitral determination.',
    margin + 10,
    y + 26
  );
  y += 50;

  const addSectionHeading = (heading: string) => {
    ensureSpace(32);
    doc.setTextColor(35, 26, 22);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.text(heading, margin, y);
    y += 5;
    doc.setDrawColor(112, 38, 45); // #70262D
    doc.line(margin, y, margin + 52, y);
    y += 14;
  };

  const addParagraph = (text: string, indent = 0, boldPrefix?: string) => {
    doc.setTextColor(35, 26, 22);
    doc.setFontSize(9.5);

    const content = boldPrefix ? `${boldPrefix} ${text}` : text;
    const lines = doc.splitTextToSize(content, maxWidth - indent) as string[];
    for (let i = 0; i < lines.length; i++) {
      ensureSpace(14);
      doc.setFont('helvetica', i === 0 && boldPrefix ? 'bold' : 'normal');
      doc.text(lines[i], margin + indent, y);
      y += 13.5;
    }
    y += 4;
  };

  const addMutedNote = (text: string, indent = 0) => {
    doc.setTextColor(107, 95, 86);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    const lines = doc.splitTextToSize(text, maxWidth - indent) as string[];
    for (const line of lines) {
      ensureSpace(12);
      doc.text(line, margin + indent, y);
      y += 11.5;
    }
    y += 4;
  };

  const finalize = (filename: string) => {
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(107, 95, 86);
      doc.text(
        `arbitalis.ai · Verifiable Legal Intelligence · Page ${i} of ${pageCount}`,
        margin,
        pageHeight - 24
      );
    }
    doc.save(filename);
  };

  return { addSectionHeading, addParagraph, addMutedNote, finalize };
}

export function downloadGuidedDemoPdfReport(
  db: DatabaseState,
  activeCase: CaseRecord
) {
  const writer = createPdfWriter(
    'Consolidated Arbitration Intelligence Report (Demonstration Case)',
    `${activeCase.title} (${activeCase.reference}) · ${activeCase.jurisdiction}`
  );

  const facts = db.facts
    .filter((f) => f.caseId === activeCase.id)
    .sort((a, b) => a.date.localeCompare(b.date));
  const issues = db.issues.filter((i) => i.caseId === activeCase.id);
  const matrix = db.evidenceMatrix.filter((m) => m.caseId === activeCase.id);
  const contradictions = db.contradictions.filter(
    (c) => c.caseId === activeCase.id
  );
  const authorities = db.authorities.filter((a) => a.caseId === activeCase.id);

  writer.addSectionHeading('1. Executive Case Summary');
  writer.addParagraph(
    `Parties: ${activeCase.claimant} (Claimant) v. ${activeCase.respondent} (Respondent). Contract Value: ${activeCase.contractValueDisplay}. Disputed Claim: ${activeCase.disputedAmountDisplay}. Institution: ${activeCase.institution}.`
  );
  writer.addParagraph(activeCase.summaryBriefing);

  writer.addSectionHeading('2. Material Facts');
  facts.forEach((f) => {
    writer.addParagraph(
      `${f.description} [Source: ${f.documentTitle}, p. ${f.pageNumber} · Status: ${f.verificationStatus}]`,
      8,
      `• ${f.eventTitle}:`
    );
  });

  writer.addSectionHeading('3. Chronology of Key Events');
  facts.forEach((f) => {
    writer.addParagraph(
      `${f.eventTitle} (${f.party}) — ${f.documentTitle}, p. ${f.pageNumber}`,
      8,
      `${f.date}:`
    );
  });

  writer.addSectionHeading('4. Issues for Determination');
  issues.forEach((iss) => {
    writer.addParagraph(
      `${iss.title} (${iss.contractualClauses.join(', ')})`,
      8,
      `${iss.code}:`
    );
  });

  writer.addSectionHeading('5. Evidence Supporting Each Party');
  matrix.forEach((m) => {
    writer.addParagraph(m.issueTitle, 4, 'Issue:');
    writer.addParagraph(m.claimantPosition, 12, 'Claimant:');
    writer.addParagraph(m.respondentPosition, 12, 'Respondent:');
    m.supportingEvidence.forEach((ref) => {
      writer.addMutedNote(
        `Supporting Source: ${ref.documentTitle}, p. ${ref.pageNumber} — ${ref.excerpt}`,
        14
      );
    });
  });

  writer.addSectionHeading('6. Contradictions Identified');
  contradictions.forEach((c) => {
    writer.addParagraph(
      `${c.explanation} [Pleading p. ${c.pleadingRef.pageNumber} vs. Primary Record p. ${c.documentaryRef.pageNumber}]`,
      8,
      `• ${c.title} (${c.severity}):`
    );
  });

  writer.addSectionHeading('7. Applicable Legal Principles');
  authorities.forEach((a) => {
    writer.addParagraph(
      `${a.summary} [${a.authorityClassification} · ${a.verificationNote}]`,
      8,
      `• ${a.citation} — ${a.title}:`
    );
  });

  writer.addSectionHeading('8. Evidentiary Gaps');
  matrix.forEach((m) => {
    m.evidenceGaps.forEach((gap) => {
      writer.addParagraph(gap, 8, `• [${m.issueTitle}]`);
    });
  });

  writer.addSectionHeading('9. Questions Requiring Further Investigation');
  issues.forEach((iss) => {
    iss.unresolvedQuestions.forEach((q) => {
      writer.addParagraph(q, 8, `• [${iss.code}]`);
    });
  });
  contradictions.forEach((c) => {
    writer.addParagraph(c.clarificationQuestion, 8, '• [Adversarial Question]');
  });

  writer.addSectionHeading('10. Verification Report');
  writer.addParagraph(
    `Verification Audit Summary across ${facts.length} extracted assertions: ${facts.filter((f) => f.verificationStatus === 'Source verified').length} Source verified, ${facts.filter((f) => f.verificationStatus === 'Partially supported').length} Partially supported, ${facts.filter((f) => f.verificationStatus === 'Requires verification').length} Requires verification, ${facts.filter((f) => f.verificationStatus === 'Conflicting evidence').length} Conflicting evidence.`
  );
  writer.addMutedNote(
    'Source Limitation Disclosure: Verification checks existence and fidelity against uploaded records only; it is not a guarantee of legal correctness.'
  );

  writer.finalize(
    `${activeCase.reference.replace(/[^a-zA-Z0-9]/g, '_')}_Arbitalis_Intelligence_Report.pdf`
  );
}

export function downloadLiveDocumentPdfReport(analysis: LiveDocumentAnalysisResult) {
  const writer = createPdfWriter(
    'Live Document Intelligence Report',
    `Documents: ${analysis.documentTitles.join(', ')} · Mode: ${
      analysis.mode === 'live_gemini' ? 'Live Gemini AI' : 'Demonstration Deterministic'
    }`
  );

  writer.addSectionHeading('1. Executive Summary');
  writer.addParagraph(analysis.executiveSummary);

  const writeItems = (
    heading: string,
    items: LiveDocumentAnalysisResult['keyFindings']
  ) => {
    writer.addSectionHeading(heading);
    if (items.length === 0) {
      writer.addMutedNote('No items extracted under this category.');
      return;
    }
    items.forEach((item) => {
      writer.addParagraph(
        `${item.explanation} [${item.distinctionType} · ${item.verificationStatus}]`,
        8,
        `• ${item.title}:`
      );
      writer.addMutedNote(
        `Source: ${item.sourceDocumentName} (${item.pageOrSection}) — "${item.supportingExcerpt}"`,
        14
      );
    });
  };

  writeItems('2. Key Findings', analysis.keyFindings);
  writeItems('3. Important Clauses & Provisions', analysis.importantClauses);
  writeItems('4. Issues & Contradictions', analysis.issuesAndContradictions);
  writeItems('5. Further Investigation Required', analysis.furtherInvestigation);

  writer.addSectionHeading('6. Legal Authorities Classification');
  analysis.legalAuthorities.forEach((a) => {
    writer.addParagraph(
      `[${a.category}] ${a.title} — ${a.note}`,
      8,
      `• ${a.citation}:`
    );
  });

  writer.addMutedNote(analysis.disclosures);

  writer.finalize(`Arbitalis_Document_Analysis_${analysis.id}.pdf`);
}
