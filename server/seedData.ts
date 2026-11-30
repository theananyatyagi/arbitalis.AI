import type {
  AgentState,
  DatabaseState,
} from '../src/types/arbitalis.ts';

export function createInitialAgents(): AgentState[] {
  return [
    {
      id: 'aria',
      name: 'ARIA Orchestrator',
      shortName: 'ARIA',
      role: 'Central legal intelligence orchestrator coordinating task decomposition, specialist delegation, and consolidated verifiable synthesis.',
      status: 'Idle',
      currentTask: 'Ready to coordinate specialist legal agents',
      dependencies: [],
      completedTasks: 0,
      findingsGenerated: 0,
    },
    {
      id: 'evidence_intelligence',
      name: 'Evidence Intelligence Agent',
      shortName: 'Evidence Intelligence',
      role: 'Extracts dated facts, contractual obligations, admissions, and supporting evidence linked to exact document pages and builds chronologies.',
      status: 'Idle',
      currentTask: 'Awaiting ARIA delegation',
      dependencies: ['aria'],
      completedTasks: 0,
      findingsGenerated: 0,
    },
    {
      id: 'legal_research',
      name: 'Legal Research Agent',
      shortName: 'Legal Research',
      role: 'Identifies applicable contractual clauses, Indian statutory provisions, and verifiable Supreme Court or High Court principles without fabricating citations.',
      status: 'Idle',
      currentTask: 'Awaiting ARIA delegation',
      dependencies: ['aria'],
      completedTasks: 0,
      findingsGenerated: 0,
    },
    {
      id: 'adversarial_analysis',
      name: 'Adversarial Analysis Agent',
      shortName: 'Adversarial Analysis',
      role: 'Independently tests Claimant and Respondent arguments against primary correspondence, spotting contradictions and unsupported assertions.',
      status: 'Idle',
      currentTask: 'Awaiting Evidence & Legal Research outputs',
      dependencies: ['evidence_intelligence', 'legal_research'],
      completedTasks: 0,
      findingsGenerated: 0,
    },
    {
      id: 'verification',
      name: 'Verification Agent',
      shortName: 'Verification',
      role: 'Audits quotations, page references, and source existence across the corpus, assigning explicit verification statuses and flagging gaps.',
      status: 'Idle',
      currentTask: 'Awaiting specialist findings to audit',
      dependencies: ['evidence_intelligence', 'legal_research', 'adversarial_analysis'],
      completedTasks: 0,
      findingsGenerated: 0,
    },
  ];
}

export function createSeedDatabase(geminiConfigured: boolean): DatabaseState {
  const case1Id = 'case-abc-xyz-2025';

  return {
    settings: {
      preferredMode: geminiConfigured ? 'live_gemini' : 'demo_deterministic',
      geminiConfigured,
      activeUserName: 'Justice R. K. Deshmukh (Retd.)',
      activeUserEmail: 'tyagi.ananyawork@gmail.com',
      activeUserRole: 'Presiding Arbitrator',
      requireHumanReviewBeforeExport: true,
      strictSourceGrounding: true,
    },
    cases: [
      {
        id: case1Id,
        reference: 'ARB/MUM/2025/041',
        title: 'ABC Infrastructure Pvt. Ltd. v. XYZ Developers Ltd.',
        disputeType: 'Construction Contract Arbitration',
        jurisdiction: 'India',
        seat: 'Mumbai, Maharashtra',
        governingLaw: 'Indian Contract Act, 1872 & Arbitration and Conciliation Act, 1996',
        institution: 'Mumbai Centre for International Arbitration (MCIA)',
        rules: 'MCIA Domestic Commercial Arbitration Rules',
        contractValueInr: 500000000,
        disputedAmountInr: 80000000,
        contractValueDisplay: '₹50 Crore',
        disputedAmountDisplay: '₹8 Crore',
        claimant: 'ABC Infrastructure Pvt. Ltd.',
        respondent: 'XYZ Developers Ltd.',
        status: 'Evidentiary Hearing',
        requiresHumanReview: true,
        isDemoSynthetic: true,
        createdAt: '2026-10-14T09:30:00Z',
        updatedAt: '2026-11-28T16:40:00Z',
        summaryBriefing:
          'Synthetic Demonstration Case: Contractor ABC Infrastructure Pvt. Ltd. claims ₹8 Crore and a 45-day Extension of Time (15 March – 29 April 2025), alleging that Employer XYZ Developers Ltd. failed to deliver encumbrance-free site access to Sectors B and C under Clause 4.1(a). Respondent XYZ Developers contends the delay resulted from Contractor’s inadequate mobilisation of four rotary piling rigs under Clause 6.1. Contemporaneous correspondence dated 18 March 2025 (Doc 2, p. 2) contains a written acknowledgement by XYZ’s Project Director of pending MSEDCL 33kV utility shifting and municipal NOC delays, directly conflicting with Statement of Defence Para 14. While site-access delay liability is well-corroborated, ₹2.40 Crore of Contractor idling charges lack third-party lessor invoices in MPR-03 (Doc 4, p. 2) and require independent verification.',
        accessMembers: [
          {
            name: 'Justice R. K. Deshmukh (Retd.)',
            email: 'tyagi.ananyawork@gmail.com',
            role: 'Presiding Arbitrator',
            accessLevel: 'Full Tribunal Access',
          },
        ],
      },
    ],
    documents: [
      {
        id: 'doc-abc-contract',
        caseId: case1Id,
        title: 'EPC Construction Agreement (XYZ-INFRA-2024/09)',
        fileName: '01_EPC_Construction_Agreement.txt',
        fileType: 'TXT',
        docType: 'Contract',
        party: 'Joint',
        date: '2024-11-10',
        pageCount: 6,
        sizeBytes: 18420,
        uploadedAt: '2026-10-14T10:00:00Z',
        processingStatus: 'Analysed',
        extractedFactsCount: 4,
        isDemoSynthetic: true,
        pages: [
          {
            pageNumber: 1,
            text: '[SYNTHETIC DEMONSTRATION RECORD]\n\nEPC CONSTRUCTION AGREEMENT\nContract Reference: XYZ-INFRA-2024/09\nDated: 10 November 2024\nBetween: XYZ Developers Ltd. ("Employer" / Respondent) and ABC Infrastructure Pvt. Ltd. ("Contractor" / Claimant).\nProject: Commercial Mixed-Use Structural Substructure & Piling Works, Sectors A, B & C, Navi Mumbai.\nTotal Contract Price: INR 50,00,00,000 (Rupees Fifty Crore Only).\nScheduled Commencement Date: 01 February 2025. Scheduled Completion Period: 12 Months.',
          },
          {
            pageNumber: 2,
            text: 'CLAUSE 4.1 — RIGHT OF ACCESS TO THE SITE\n"4.1(a) The Employer shall give the Contractor right of access to, and possession of, all parts of the Site including Sectors A, B, and C free of physical encumbrances, third-party encroachments, and live underground municipal utilities on or before the Baseline Access Milestones specified in Schedule B (Sector A: 01 Feb 2025; Sectors B & C: 15 Mar 2025)."\n"4.1(b) If the Contractor suffers delay and/or incurs Cost as a result of a failure by the Employer to give any such right or possession within such time, the Contractor shall give written notice within 14 days and shall be entitled subject to Clause 20.1 to an extension of time and payment of reasonable documented Cost."',
          },
          {
            pageNumber: 3,
            text: 'CLAUSE 6.1 — CONTRACTOR MOBILISATION & PLANT\n"6.1 The Contractor shall mobilise four (4) hydraulic rotary piling rigs (minimum 220 kNm torque), two batching support units, and certified geotechnical crew prior to commencement of Sector piling windows. Mobilisation to Sectors B and C shall be staged immediately upon formal site clearance certification by the Engineer."\n\nCLAUSE 6.4 — CONCURRENT DELAY\n"6.4 Where a delay caused by the Employer runs concurrently with an independent critical delay solely attributable to Contractor non-mobilisation, the Contractor shall remain entitled to Extension of Time without prolongation compensation for the strictly overlapping period."',
          },
          {
            pageNumber: 4,
            text: 'CLAUSE 8.4 — EXTENSION OF TIME FOR COMPLETION\n"8.4 The Contractor shall be entitled to an Extension of Time (EOT) if completion is delayed by: (a) delayed handover of Site Access under Clause 4.1; (b) Force Majeure; or (c) exceptionally adverse climatic events. Prolongation costs under Clause 8.4(a) require contemporaneous daily site log verification and audited plant-hire invoices."',
          },
          {
            pageNumber: 5,
            text: 'CLAUSE 14.2 — LIQUIDATED DAMAGES FOR DELAY\n"14.2 If the Contractor fails to achieve Milestone Completion due to causes solely attributable to the Contractor, the Employer may levy liquidated damages at 0.5% of the delayed section value per week, capped at 10% of Total Contract Price."',
          },
          {
            pageNumber: 6,
            text: 'CLAUSE 20.3 — ARBITRATION & GOVERNING LAW\n"20.3 All disputes arising out of or in connection with this Agreement shall be referred to arbitration under the Arbitration and Conciliation Act, 1996 administered in accordance with the MCIA Domestic Commercial Arbitration Rules. The seat and venue of arbitration shall be Mumbai, India. Governing law shall be the substantive laws of India."',
          },
        ],
      },
      {
        id: 'doc-abc-corresp',
        caseId: case1Id,
        title: 'Site Access Correspondence & Handover Bundle',
        fileName: '02_Site_Correspondence_Bundle.txt',
        fileType: 'TXT',
        docType: 'Correspondence',
        party: 'Joint',
        date: '2025-04-29',
        pageCount: 5,
        sizeBytes: 14900,
        uploadedAt: '2026-10-15T11:20:00Z',
        processingStatus: 'Analysed',
        extractedFactsCount: 4,
        isDemoSynthetic: true,
        pages: [
          {
            pageNumber: 1,
            text: '[SYNTHETIC DEMONSTRATION RECORD]\n\nLETTER REF: ABC/XYZ/2025/021 — 12 February 2025\nFrom: Project Manager, ABC Infrastructure Pvt. Ltd.\nTo: Project Director, XYZ Developers Ltd.\nSubject: Advance Readiness Notice for Sectors B & C Mobilisation.\n"We confirm that Piling Rigs #1 and #2 are active in Sector A. Rigs #3 and #4 are staged at our Taloja yard ready for deployment to Sectors B & C on 15 March 2025. Kindly confirm utility diversion and municipal NOC clearances in Sectors B & C prior to 10 March 2025."',
          },
          {
            pageNumber: 2,
            text: 'EMAIL & MEMO REF: XYZ/PD/2025/088 — 18 March 2025\nFrom: Vikram Malhotra, Project Director, XYZ Developers Ltd.\nTo: Managing Director, ABC Infrastructure Pvt. Ltd.\nSubject: Delay in Handover of Sectors B & C — Utility Shifting & Municipal NOC\n"Dear Sir, With reference to your Clause 4.1 notice dated 15 March 2025, we acknowledge that full encumbrance-free access to Sectors B and C could not be provided on 15 March 2025 due to pending MSEDCL 33kV underground cable shifting and delayed municipal excavation NOC on the western perimeter. Our utility contractor estimates completion by late April 2025. You are advised to hold deployment of Rigs #3 and #4 outside Sector B barricades until formal clearance."',
          },
          {
            pageNumber: 3,
            text: 'LETTER REF: ABC/XYZ/2025/034 — 21 March 2025\nFrom: ABC Infrastructure Pvt. Ltd.\nTo: XYZ Developers Ltd.\nSubject: Clause 4.1 & Clause 8.4 Delay & Idling Cost Notice\n"Pursuant to your acknowledgement dated 18 March 2025, please treat this as formal continuing notice under Clause 4.1(b) and Clause 8.4. Two rotary piling rigs (#3 and #4) and a 28-member geotechnical crew remain on standby at site periphery incurring daily idling costs."',
          },
          {
            pageNumber: 4,
            text: 'LETTER REF: XYZ/ENG/2025/104 — 04 April 2025\nFrom: Engineer-in-Charge (XYZ Developers Ltd.)\nTo: ABC Infrastructure Pvt. Ltd.\nSubject: Rig Availability & Sector A Progress Review\n"While Sectors B and C remain under utility clearance until further notice, our site inspection of 02 April 2025 noted that Rig #2 in Sector A experienced a 6-day hydraulic pump breakdown between 24 March and 29 March 2025, and only 2 rigs were physically parked inside Sector A compound."',
          },
          {
            pageNumber: 5,
            text: 'JOINT SITE HANDOVER CERTIFICATE REF: JSHC/2025/004 — 29 April 2025\nSigned jointly by Engineer-in-Charge (XYZ Developers Ltd.) and Project Manager (ABC Infrastructure Pvt. Ltd.).\n"Certifying that MSEDCL 33kV cable diversion and municipal excavation NOC for Sectors B and C were completed on 28 April 2025, and encumbrance-free site access to Sectors B and C is formally handed over on 29 April 2025 at 10:00 hrs (45 calendar days after Baseline Access Milestone of 15 March 2025)."',
          },
        ],
      },
      {
        id: 'doc-abc-schedule',
        caseId: case1Id,
        title: 'Master Project Schedule Analysis (MS-01 / MS-02)',
        fileName: '03_Master_Project_Schedule.txt',
        fileType: 'TXT',
        docType: 'Schedule',
        party: 'Joint',
        date: '2025-05-03',
        pageCount: 3,
        sizeBytes: 8200,
        uploadedAt: '2026-10-16T09:10:00Z',
        processingStatus: 'Analysed',
        extractedFactsCount: 2,
        isDemoSynthetic: true,
        pages: [
          {
            pageNumber: 1,
            text: '[SYNTHETIC DEMONSTRATION RECORD]\n\nBASELINE MASTER SCHEDULE MS-01 (Approved 20 Jan 2025)\nActivity ID CP-101: Sector A Foundation Piling (01 Feb 2025 – 30 Mar 2025) — Critical Path\nActivity ID CP-102: Sector B & C Site Handover Milestone (15 Mar 2025) — Zero Float\nActivity ID CP-103: Sector B & C Foundation Piling (15 Mar 2025 – 15 Jun 2025) — Critical Path.',
          },
          {
            pageNumber: 2,
            text: 'REVISED SCHEDULE ANALYSIS MS-02 (03 May 2025)\nCritical Path Impact Window: 15 March 2025 to 29 April 2025 = 45 calendar days.\nSector A Rig #2 mechanical outage (24 Mar – 29 Mar 2025, 6 days) occurred on a sub-activity with 11 days of residual local float in Sector A; Sector A piling completed on 04 April 2025 without impacting downstream raft slab milestone CP-104 independently of Sector B & C handover.',
          },
          {
            pageNumber: 3,
            text: 'PROLONGATION SCHEDULE SUMMARY\nRevised Substructure Completion shifted by 45 calendar days (30 Sep 2025 to 14 Nov 2025). Critical path driver identified in MS-02 as Activity CP-102 (Sector B & C Access Gate).',
          },
        ],
      },
      {
        id: 'doc-abc-progress',
        caseId: case1Id,
        title: 'Monthly Site Progress Reports (MPR-03 & MPR-04)',
        fileName: '04_Site_Progress_Reports.txt',
        fileType: 'TXT',
        docType: 'Progress Report',
        party: 'Claimant',
        date: '2025-05-05',
        pageCount: 4,
        sizeBytes: 11200,
        uploadedAt: '2026-10-18T14:40:00Z',
        processingStatus: 'Analysed',
        extractedFactsCount: 2,
        isDemoSynthetic: true,
        pages: [
          {
            pageNumber: 1,
            text: '[SYNTHETIC DEMONSTRATION RECORD]\n\nMONTHLY PROGRESS REPORT MPR-03 (01 Mar – 31 Mar 2025)\nPlant Deployed inside Sector A: 2 Rotary Piling Rigs (Rig #1, Rig #2).\nPlant Staged at Taloja Staging Yard (awaiting Sector B/C handover per XYZ letter 18 Mar): Rig #3, Rig #4.\nCrew Attendance: 34 skilled operators on site; 28 allocated to Sector B/C standby.',
          },
          {
            pageNumber: 2,
            text: 'MPR-03 EQUIPMENT STANDBY SCHEDULE (Unaudited Contractor Sheet)\nClaimed standby rate for Rig #3 & Rig #4: INR 2,10,000 per rig per day × 45 days = INR 1,89,00,000.\nClaimed crew & site overhead prolongation: INR 3,11,00,000.\nClaimed price escalation & financing charges: INR 3,00,00,000.\nNote: Third-party plant-hire invoices for Rig #3 & #4 from Taloja yard lessor not attached to MPR-03.',
          },
          {
            pageNumber: 3,
            text: 'MONTHLY PROGRESS REPORT MPR-04 (01 Apr – 30 Apr 2025)\nSite Status: Sectors B & C barricaded by Employer utility team through 28 April 2025.\nHandover occurred 29 April 2025.\nImmediate Mobilisation Verification: Rigs #3 and #4 entered Sector B gates on 30 April 2025 and commenced active test-piling on 01 May 2025 at 08:30 hrs.',
          },
          {
            pageNumber: 4,
            text: 'ENGINEER LOG EXTRACT (01 May 2025)\n"All four (4) rotary piling rigs (#1, #2, #3, #4) verified operational across Sectors A, B, and C as of 01 May 2025."',
          },
        ],
      },
      {
        id: 'doc-abc-pleadings',
        caseId: case1Id,
        title: 'Statement of Claim & Statement of Defence Extracts',
        fileName: '05_Pleadings_SoC_SoD.txt',
        fileType: 'TXT',
        docType: 'Pleading',
        party: 'Joint',
        date: '2026-06-15',
        pageCount: 4,
        sizeBytes: 12600,
        uploadedAt: '2026-10-20T12:00:00Z',
        processingStatus: 'Analysed',
        extractedFactsCount: 2,
        isDemoSynthetic: true,
        pages: [
          {
            pageNumber: 1,
            text: '[SYNTHETIC DEMONSTRATION RECORD]\n\nSTATEMENT OF CLAIM — ABC INFRASTRUCTURE PVT. LTD. (Filed 12 May 2026)\nPara 18: Claimant claims an Extension of Time of 45 days and INR 8,00,00,000 (INR 8 Crore) towards prolongation overheads, machinery idling (INR 2.4 Cr incl. Rig #3/#4 & support cranes), crew standby, and material escalation under Clause 4.1(b) and Sections 55 & 73 of the Indian Contract Act, 1872.',
          },
          {
            pageNumber: 2,
            text: 'STATEMENT OF CLAIM — PARA 24 (QUANTUM BREAKDOWN)\n(a) Idling of Piling Rigs #3, #4 & Cranes (45 days): INR 2.40 Crore\n(b) Site Overheads & Crew Standby (Hudson Formula): INR 3.10 Crore\n(c) Steel & Cement Escalation during extended window: INR 1.65 Crore\n(d) Pre-reference Interest @ 12% p.a.: INR 0.85 Crore\nTotal Claimed: INR 8.00 Crore.',
          },
          {
            pageNumber: 3,
            text: 'STATEMENT OF DEFENCE & COUNTERCLAIM — XYZ DEVELOPERS LTD. (Filed 15 June 2026)\nPara 14: "The Respondent denies any failure to provide site access. Unrestricted access to the project site was made available in accordance with contractual timelines, and any delay in substructure piling was caused exclusively by the Claimant’s inadequate mobilisation under Clause 6.1, evidenced by only 2 of 4 rigs being deployed inside the site during March–April 2025 and Rig #2 breaking down for 6 days."',
          },
          {
            pageNumber: 4,
            text: 'STATEMENT OF DEFENCE — PARA 29 (COUNTERCLAIM)\n"Respondent claims INR 3,20,00,000 (INR 3.2 Crore) as Liquidated Damages under Clause 14.2 for Contractor-attributable delay, or in the alternative contends that concurrent delay under Clause 6.4 bars any prolongation cost recovery."',
          },
        ],
      },
      {
        id: 'doc-abc-po',
        caseId: case1Id,
        title: 'Procedural Order No. 1 & Procedural Order No. 2',
        fileName: '06_Procedural_Orders.txt',
        fileType: 'TXT',
        docType: 'Procedural Order',
        party: 'Tribunal',
        date: '2026-11-12',
        pageCount: 3,
        sizeBytes: 7600,
        uploadedAt: '2026-11-12T17:00:00Z',
        processingStatus: 'Analysed',
        extractedFactsCount: 2,
        isDemoSynthetic: true,
        pages: [
          {
            pageNumber: 1,
            text: '[SYNTHETIC DEMONSTRATION RECORD]\n\nPROCEDURAL ORDER NO. 1 (Dated 22 April 2026)\nTribunal Constituted: 18 April 2026. Section 23(4) completion of pleadings fixed as 18 October 2026. Section 29A 12-month mandate runs until 17 October 2027.',
          },
          {
            pageNumber: 2,
            text: 'PROCEDURAL ORDER NO. 2 (Dated 12 November 2026)\nPara 4.1: Claimant is directed to produce original third-party lessor invoices and Taloja yard gate-entry registers for Rigs #3 and #4 on or before 05 December 2026.\nPara 4.2: Respondent is directed to produce MSEDCL utility correspondence and daily site entry logs for Sectors B and C by 05 December 2026.',
          },
          {
            pageNumber: 3,
            text: 'PROCEDURAL ORDER NO. 2 — PARA 5.1\nEvidentiary Hearing on Liability & Quantum fixed for 18–20 January 2027 in Mumbai.',
          },
        ],
      },
    ],
    facts: [
      {
        id: 'fact-1',
        caseId: case1Id,
        documentId: 'doc-abc-contract',
        documentTitle: 'EPC Construction Agreement (XYZ-INFRA-2024/09)',
        pageNumber: 2,
        date: '2024-11-10',
        eventTitle: 'Contractual Site Access Obligation (Clause 4.1)',
        description:
          'Employer obligated to deliver encumbrance-free possession of Sectors B & C by 15 Mar 2025; failure entitles Contractor to EOT and reasonable documented Cost.',
        party: 'Joint',
        category: 'Site Access',
        contractualClause: 'Clause 4.1(a)–(b)',
        issueId: 'issue-1',
        verificationStatus: 'Source verified',
        quote:
          'The Employer shall give the Contractor right of access to, and possession of, all parts of the Site including Sectors A, B, and C free of physical encumbrances... (Sectors B & C: 15 Mar 2025).',
      },
      {
        id: 'fact-2',
        caseId: case1Id,
        documentId: 'doc-abc-corresp',
        documentTitle: 'Site Access Correspondence & Handover Bundle',
        pageNumber: 1,
        date: '2025-02-12',
        eventTitle: 'Contractor Advance Readiness Notice for Rigs #3 & #4',
        description:
          'ABC Infrastructure notified XYZ Developers 31 days prior that Rigs #3 & #4 were staged at Taloja yard ready for 15 Mar 2025 deployment and requested utility clearance.',
        party: 'Claimant',
        category: 'Mobilisation',
        contractualClause: 'Clause 6.1',
        issueId: 'issue-2',
        verificationStatus: 'Source verified',
        quote:
          'Rigs #3 and #4 are staged at our Taloja yard ready for deployment to Sectors B & C on 15 March 2025.',
      },
      {
        id: 'fact-3',
        caseId: case1Id,
        documentId: 'doc-abc-corresp',
        documentTitle: 'Site Access Correspondence & Handover Bundle',
        pageNumber: 2,
        date: '2025-03-18',
        eventTitle: 'Respondent Admission of Delayed Site Access (Sectors B & C)',
        description:
          'XYZ Project Director explicitly acknowledged failure to provide Sectors B & C access on 15 Mar 2025 due to MSEDCL 33kV cable shifting & municipal NOC delay, and instructed ABC to hold Rigs #3 & #4 outside barricades.',
        party: 'Respondent',
        category: 'Admission',
        contractualClause: 'Clause 4.1',
        issueId: 'issue-1',
        verificationStatus: 'Source verified',
        quote:
          'we acknowledge that full encumbrance-free access to Sectors B and C could not be provided on 15 March 2025 due to pending MSEDCL 33kV underground cable shifting and delayed municipal excavation NOC... You are advised to hold deployment of Rigs #3 and #4 outside Sector B barricades until formal clearance.',
      },
      {
        id: 'fact-4',
        caseId: case1Id,
        documentId: 'doc-abc-corresp',
        documentTitle: 'Site Access Correspondence & Handover Bundle',
        pageNumber: 3,
        date: '2025-03-21',
        eventTitle: 'Contractor Formal EOT & Idling Cost Notice',
        description:
          'ABC Infrastructure issued formal continuing notice under Clauses 4.1(b) & 8.4 within 6 days of the 15 Mar milestone (within the 14-day contractual notice window).',
        party: 'Claimant',
        category: 'Notice',
        contractualClause: 'Clause 4.1(b) & 8.4',
        issueId: 'issue-3',
        verificationStatus: 'Source verified',
        quote:
          'please treat this as formal continuing notice under Clause 4.1(b) and Clause 8.4. Two rotary piling rigs (#3 and #4) and a 28-member geotechnical crew remain on standby',
      },
      {
        id: 'fact-5',
        caseId: case1Id,
        documentId: 'doc-abc-corresp',
        documentTitle: 'Site Access Correspondence & Handover Bundle',
        pageNumber: 4,
        date: '2025-04-04',
        eventTitle: 'Rig #2 Hydraulic Breakdown in Sector A (6 Days)',
        description:
          'Engineer noted Rig #2 suffered a 6-day hydraulic pump breakdown (24–29 Mar 2025) in Sector A and only 2 rigs were physically inside Sector A compound.',
        party: 'Respondent',
        category: 'Mobilisation',
        contractualClause: 'Clause 6.1 & 6.4',
        issueId: 'issue-2',
        verificationStatus: 'Conflicting evidence',
        quote:
          'Rig #2 in Sector A experienced a 6-day hydraulic pump breakdown between 24 March and 29 March 2025, and only 2 rigs were physically parked inside Sector A compound.',
      },
      {
        id: 'fact-6',
        caseId: case1Id,
        documentId: 'doc-abc-corresp',
        documentTitle: 'Site Access Correspondence & Handover Bundle',
        pageNumber: 5,
        date: '2025-04-29',
        eventTitle: 'Joint Site Handover Certificate — 45 Calendar Days Delay Recorded',
        description:
          'Both parties jointly signed JSHC/2025/004 confirming encumbrance-free handover of Sectors B & C on 29 April 2025 — exactly 45 calendar days after 15 March 2025.',
        party: 'Joint',
        category: 'Site Access',
        contractualClause: 'Clause 4.1',
        issueId: 'issue-1',
        verificationStatus: 'Source verified',
        quote:
          'encumbrance-free site access to Sectors B and C is formally handed over on 29 April 2025 at 10:00 hrs (45 calendar days after Baseline Access Milestone of 15 March 2025).',
      },
      {
        id: 'fact-7',
        caseId: case1Id,
        documentId: 'doc-abc-progress',
        documentTitle: 'Monthly Site Progress Reports (MPR-03 & MPR-04)',
        pageNumber: 3,
        date: '2025-05-01',
        eventTitle: 'Immediate 4-Rig Mobilisation Upon Handover',
        description:
          'Within 48 hours of Sector B/C handover (30 Apr–01 May), Rigs #3 & #4 entered Sector B and all 4 rigs became operational.',
        party: 'Claimant',
        category: 'Mobilisation',
        contractualClause: 'Clause 6.1',
        issueId: 'issue-2',
        verificationStatus: 'Source verified',
        quote:
          'Rigs #3 and #4 entered Sector B gates on 30 April 2025 and commenced active test-piling on 01 May 2025 at 08:30 hrs.',
      },
      {
        id: 'fact-8',
        caseId: case1Id,
        documentId: 'doc-abc-schedule',
        documentTitle: 'Master Project Schedule Analysis (MS-01 / MS-02)',
        pageNumber: 2,
        date: '2025-05-03',
        eventTitle: 'Critical Path Analysis: Sector A Outage Absorbed by Local Float',
        description:
          'Schedule MS-02 indicates the 6-day Rig #2 breakdown in Sector A occurred on an activity with 11 days local float and finished 04 Apr 2025 without driving critical path.',
        party: 'Joint',
        category: 'Extension of Time',
        contractualClause: 'Clause 6.4 & 8.4',
        issueId: 'issue-2',
        verificationStatus: 'Partially supported',
        quote:
          'Sector A Rig #2 mechanical outage (24 Mar – 29 Mar 2025, 6 days) occurred on a sub-activity with 11 days of residual local float',
      },
      {
        id: 'fact-9',
        caseId: case1Id,
        documentId: 'doc-abc-progress',
        documentTitle: 'Monthly Site Progress Reports (MPR-03 & MPR-04)',
        pageNumber: 2,
        date: '2025-04-02',
        eventTitle: 'Claimed ₹8 Crore Prolongation & Idling Breakdown (Lacks Lessor Vouchers)',
        description:
          'MPR-03 lists ₹1.89 Cr rig standby and ₹3.11 Cr overhead prolongation, but explicitly notes third-party lessor invoices for Taloja yard staging are not attached.',
        party: 'Claimant',
        category: 'Payment',
        amount: '₹8,00,00,000',
        contractualClause: 'Clause 8.4',
        issueId: 'issue-4',
        verificationStatus: 'Requires verification',
        quote:
          'Note: Third-party plant-hire invoices for Rig #3 & #4 from Taloja yard lessor not attached to MPR-03.',
      },
      {
        id: 'fact-10',
        caseId: case1Id,
        documentId: 'doc-abc-po',
        documentTitle: 'Procedural Order No. 1 & Procedural Order No. 2',
        pageNumber: 2,
        date: '2026-11-12',
        eventTitle: 'Procedural Order No. 2 Disclosure Directions (Due 05 Dec 2026)',
        description:
          'Tribunal directed Claimant to produce Rig #3/#4 lessor invoices & yard logs, and Respondent to produce MSEDCL & site gate logs by 05 Dec 2026.',
        party: 'Tribunal',
        category: 'Procedural',
        issueId: 'issue-4',
        verificationStatus: 'Source verified',
        quote:
          'Claimant is directed to produce original third-party lessor invoices and Taloja yard gate-entry registers for Rigs #3 and #4 on or before 05 December 2026.',
      },
    ],
    evidenceMatrix: [
      {
        id: 'em-1',
        caseId: case1Id,
        issueId: 'issue-1',
        issueTitle: 'Attribution of 45-Day Delay in Sectors B & C',
        contractualClause: 'Clauses 4.1(a), 4.1(b) & 8.4',
        claimantPosition:
          '45-day critical delay (15 Mar–29 Apr 2025) was solely caused by Employer’s failure to hand over encumbrance-free access to Sectors B & C due to unshifted MSEDCL 33kV cables and pending municipal NOC.',
        respondentPosition:
          'Unrestricted access was available per contractual timelines (SoD para 14); delay resulted from Claimant deploying only 2 of 4 rigs.',
        supportingEvidence: [
          {
            documentId: 'doc-abc-corresp',
            documentTitle: 'Site Access Correspondence & Handover Bundle',
            pageNumber: 2,
            excerpt: '18 Mar 2025: XYZ Project Director admits Sectors B & C could not be handed over and instructs ABC to hold Rigs #3 & #4 outside Sector B barricades.',
          },
          {
            documentId: 'doc-abc-corresp',
            documentTitle: 'Site Access Correspondence & Handover Bundle',
            pageNumber: 5,
            excerpt: '29 Apr 2025: Joint Site Handover Certificate confirms 45 calendar days delay in Sectors B & C.',
          },
        ],
        contradictoryEvidence: [
          {
            documentId: 'doc-abc-pleadings',
            documentTitle: 'Statement of Claim & Statement of Defence Extracts',
            pageNumber: 3,
            excerpt: 'SoD Para 14 asserts "Unrestricted access to the project site was made available in accordance with contractual timelines" — contradicted by Respondent’s own 18 Mar 2025 memo.',
          },
        ],
        evidenceGaps: [
          'Respondent’s internal MSEDCL utility correspondence (15 Feb–28 Apr 2025) ordered for production by 05 Dec 2026 under PO-2 para 4.2.',
        ],
        verificationStatus: 'Source verified',
      },
      {
        id: 'em-2',
        caseId: case1Id,
        issueId: 'issue-2',
        issueTitle: 'Contractor Mobilisation & Concurrent Delay (Clause 6.4)',
        contractualClause: 'Clauses 6.1 & 6.4',
        claimantPosition:
          'Rigs #3 & #4 were staged at Taloja yard from Feb 2025 and entered Sector B within 24 hours of handover; 6-day Rig #2 breakdown in Sector A had 11 days local float and did not impact critical path.',
        respondentPosition:
          'Only 2 rigs were inside site in Mar–Apr 2025 and Rig #2 failed for 6 days, creating concurrent or primary Contractor delay barring prolongation cost under Clause 6.4.',
        supportingEvidence: [
          {
            documentId: 'doc-abc-corresp',
            documentTitle: 'Site Access Correspondence & Handover Bundle',
            pageNumber: 1,
            excerpt: '12 Feb 2025 Advance Readiness Notice confirming Rigs #3 & #4 staged at Taloja yard.',
          },
          {
            documentId: 'doc-abc-progress',
            documentTitle: 'Monthly Site Progress Reports (MPR-03 & MPR-04)',
            pageNumber: 3,
            excerpt: 'Rigs #3 & #4 entered Sector B on 30 Apr 2025 and commenced piling 01 May 2025.',
          },
        ],
        contradictoryEvidence: [
          {
            documentId: 'doc-abc-corresp',
            documentTitle: 'Site Access Correspondence & Handover Bundle',
            pageNumber: 4,
            excerpt: '04 Apr 2025 Engineer letter confirms Rig #2 breakdown (24–29 Mar 2025, 6 days) in Sector A.',
          },
        ],
        evidenceGaps: [
          'Taloja yard gate-entry registers and independent native Primavera P6 (.xer) schedule files needed to verify 11-day float in Sector A.',
        ],
        verificationStatus: 'Partially supported',
      },
      {
        id: 'em-3',
        caseId: case1Id,
        issueId: 'issue-3',
        issueTitle: 'Notice Compliance & Entitlement to Extension of Time (EOT)',
        contractualClause: 'Clauses 4.1(b) & 8.4; s. 55 Indian Contract Act',
        claimantPosition:
          'Formal notice issued on 15 Mar and reiterated on 21 Mar 2025 — well within the 14-day window under Clause 4.1(b); reciprocal promise breach under s. 54/55 entitles EOT.',
        respondentPosition:
          'Claims notices lacked contemporaneous daily plant-log annexures required under Clause 8.4.',
        supportingEvidence: [
          {
            documentId: 'doc-abc-corresp',
            documentTitle: 'Site Access Correspondence & Handover Bundle',
            pageNumber: 3,
            excerpt: '21 Mar 2025 formal continuing notice referencing 15 Mar notice and 18 Mar admission.',
          },
        ],
        contradictoryEvidence: [],
        evidenceGaps: [
          'Standalone copy of the initial 15 Mar 2025 email notice (referenced in 18 Mar reply, not uploaded separately).',
        ],
        verificationStatus: 'Partially supported',
      },
      {
        id: 'em-4',
        caseId: case1Id,
        issueId: 'issue-4',
        issueTitle: 'Quantum Proof: ₹8 Cr Prolongation / Idling vs. ₹3.2 Cr Counterclaim',
        contractualClause: 'Clauses 8.4 & 14.2; ss. 73–74 Indian Contract Act',
        claimantPosition:
          'Entitled to ₹2.4 Cr plant idling, ₹3.1 Cr overheads (Hudson formula), ₹1.65 Cr escalation, and ₹0.85 Cr interest.',
        respondentPosition:
          'Claimant failed to prove actual loss under s. 73 / McDermott; Respondent claims ₹3.2 Cr LD under Clause 14.2.',
        supportingEvidence: [
          {
            documentId: 'doc-abc-pleadings',
            documentTitle: 'Statement of Claim & Statement of Defence Extracts',
            pageNumber: 2,
            excerpt: 'Statement of Claim Para 24 itemises ₹8.00 Crore across 4 heads.',
          },
        ],
        contradictoryEvidence: [
          {
            documentId: 'doc-abc-progress',
            documentTitle: 'Monthly Site Progress Reports (MPR-03 & MPR-04)',
            pageNumber: 2,
            excerpt: 'MPR-03 explicitly notes third-party plant-hire invoices for Rigs #3 & #4 are not attached.',
          },
        ],
        evidenceGaps: [
          'Audited third-party lessor invoices for Rigs #3 & #4 (₹2.4 Cr head) — Requires verification.',
          'Audited site ledger & Hudson formula input verification — Requires verification.',
          'Steel/cement purchase bills for ₹1.65 Cr escalation claim — Missing.',
        ],
        verificationStatus: 'Requires verification',
      },
    ],
    authorities: [
      {
        id: 'auth-1',
        caseId: case1Id,
        citation: 'Arbitration and Conciliation Act, 1996 — Section 28(3)',
        title: 'Duty of Arbitral Tribunal to Decide in Accordance with Contract Terms & Trade Usages',
        court: 'Central Legislation (India)',
        year: 1996,
        statuteOrPrinciple: 'Contractual Compliance & Construction',
        summary:
          'The arbitral tribunal shall decide in accordance with the terms of the contract and take into account usages of trade applicable to the transaction.',
        paragraphRef: 'Section 28(3) (as amended by Act 3 of 2016)',
        authorityClassification: 'Retrieved and checked',
        verifiedInCorpus: true,
        verificationNote: 'Mentioned in Contract Clause 20.3 & applicable statutory framework; Tribunal applies directly to Clauses 4.1, 6.1, 6.4 & 8.4.',
        relevanceToIssues: ['issue-1', 'issue-2', 'issue-3'],
      },
      {
        id: 'auth-2',
        caseId: case1Id,
        citation: 'Indian Contract Act, 1872 — Sections 54 & 55',
        title: 'Reciprocal Promises & Effect of Failure to Perform at Fixed Time',
        court: 'Central Legislation (India)',
        year: 1872,
        statuteOrPrinciple: 'Reciprocal Promise Breach & Extension / Compensation',
        summary:
          'Under s. 54, a promisor whose performance depends on the promisee’s prior reciprocal act (site handover) cannot enforce performance until that prior promise is fulfilled. Under s. 55, accepting delayed performance entitles compensation subject to notice.',
        paragraphRef: 'Sections 54 and 55',
        authorityClassification: 'Mentioned in document',
        verifiedInCorpus: true,
        verificationNote: 'Cited in Statement of Claim Para 18; aligns with Clause 4.1 reciprocal site handover obligation.',
        relevanceToIssues: ['issue-1', 'issue-3'],
      },
      {
        id: 'auth-3',
        caseId: case1Id,
        citation: '(2006) 11 SCC 181',
        title: 'McDermott International Inc. v. Burn Standard Co. Ltd.',
        court: 'Supreme Court of India',
        year: 2006,
        statuteOrPrinciple: 'Computation of Delay Damages & Standard Formulae (Hudson / Emden / Eichleay)',
        summary:
          'Recognised that arbitral tribunals may apply recognised engineering formulae (such as Hudson or Emden) for computing prolongation overheads, provided foundational evidence establishes employer-caused delay and unabsorbed overhead capacity.',
        paragraphRef: 'Paras 102–110',
        authorityClassification: 'Suggested research requiring verification',
        verifiedInCorpus: false,
        verificationNote: 'Full SCC judgment text is not uploaded in the case exhibits; Counsel should place the full report on record prior to final reliance.',
        conflictingView:
          'Later High Court decisions caution against mechanical Hudson formula awards absent evidence that the contractor was prevented from deploying resources elsewhere.',
        relevanceToIssues: ['issue-4'],
      },
      {
        id: 'auth-4',
        caseId: case1Id,
        citation: '(2015) 4 SCC 136',
        title: 'Kailash Nath Associates v. Delhi Development Authority',
        court: 'Supreme Court of India',
        year: 2015,
        statuteOrPrinciple: 'Section 74 Contract Act — Proof of Loss for Liquidated Damages',
        summary:
          'Where it is possible to prove actual damage or loss, such proof is not dispensed with under Section 74. Only where damage is difficult or impossible to prove can a genuine pre-estimate be awarded without strict proof.',
        paragraphRef: 'Para 43',
        authorityClassification: 'Suggested research requiring verification',
        verifiedInCorpus: false,
        verificationNote: 'Relevant to Respondent’s ₹3.2 Cr Clause 14.2 Counterclaim; full judgment PDF not uploaded in current corpus.',
        relevanceToIssues: ['issue-4'],
      },
      {
        id: 'auth-5',
        caseId: case1Id,
        citation: '(2019) 15 SCC 131',
        title: 'Ssangyong Engineering & Construction Co. Ltd. v. NHAI',
        court: 'Supreme Court of India',
        year: 2019,
        statuteOrPrinciple: 'Scope of Section 34 & Prohibition on Findings Based on No Evidence',
        summary:
          'A finding based on no evidence at all, or an award ignoring vital documentary evidence, is perverse and vulnerable under Section 34(2A) patent illegality.',
        paragraphRef: 'Paras 34–41',
        authorityClassification: 'Suggested research requiring verification',
        verifiedInCorpus: false,
        verificationNote: 'Key judicial safeguard explaining why ₹2.40 Cr unverified idling charges require primary vouchers under PO-2.',
        relevanceToIssues: ['issue-1', 'issue-4'],
      },
    ],
    contradictions: [
      {
        id: 'contra-1',
        caseId: case1Id,
        title: 'Direct Factual Contradiction on Unrestricted Site Access (SoD Para 14 vs. 18 Mar 2025 Admission)',
        party: 'Respondent',
        severity: 'High',
        issueId: 'issue-1',
        pleadingRef: {
          documentId: 'doc-abc-pleadings',
          documentTitle: 'Statement of Claim & Statement of Defence Extracts',
          pageNumber: 3,
          excerpt:
            'SoD Para 14: "Unrestricted access to the project site was made available in accordance with contractual timelines..."',
        },
        documentaryRef: {
          documentId: 'doc-abc-corresp',
          documentTitle: 'Site Access Correspondence & Handover Bundle',
          pageNumber: 2,
          excerpt:
            'XYZ/PD/2025/088 (18 Mar 2025): "we acknowledge that full encumbrance-free access to Sectors B and C could not be provided on 15 March 2025 due to pending MSEDCL 33kV underground cable shifting..."',
        },
        explanation:
          'Respondent’s Statement of Defence Para 14 denies any site access failure, whereas contemporaneous Project Director correspondence dated 18 March 2025 and Joint Site Handover Certificate dated 29 April 2025 admit a 45-day access delay in Sectors B & C.',
        clarificationQuestion:
          'How does Respondent reconcile SoD Para 14 with Project Director Vikram Malhotra’s email ref. XYZ/PD/2025/088 and JSHC/2025/004?',
      },
      {
        id: 'contra-2',
        caseId: case1Id,
        title: 'Mischaracterisation of Rig #3 & #4 Non-Deployment (SoD Para 14 vs. Employer Hold Directive)',
        party: 'Respondent',
        severity: 'High',
        issueId: 'issue-2',
        pleadingRef: {
          documentId: 'doc-abc-pleadings',
          documentTitle: 'Statement of Claim & Statement of Defence Extracts',
          pageNumber: 3,
          excerpt:
            'SoD Para 14 alleges delay was caused "by the Claimant’s inadequate mobilisation under Clause 6.1, evidenced by only 2 of 4 rigs being deployed inside the site"',
        },
        documentaryRef: {
          documentId: 'doc-abc-corresp',
          documentTitle: 'Site Access Correspondence & Handover Bundle',
          pageNumber: 2,
          excerpt:
            '18 Mar 2025 Memo: "You are advised to hold deployment of Rigs #3 and #4 outside Sector B barricades until formal clearance."',
        },
        explanation:
          'Respondent cites the absence of Rigs #3 and #4 inside the compound as Contractor breach, omitting that Respondent itself instructed Claimant in writing on 18 Mar 2025 to hold those rigs outside Sector B barricades.',
        clarificationQuestion:
          'Were Sectors B & C physically capable of accommodating Rigs #3 & #4 at any point between 15 March and 28 April 2025?',
      },
      {
        id: 'contra-3',
        caseId: case1Id,
        title: 'Unsupported Plant-Hire Idling Valuation in Claim (SoC Para 24 vs. MPR-03 Note)',
        party: 'Claimant',
        severity: 'Medium',
        issueId: 'issue-4',
        pleadingRef: {
          documentId: 'doc-abc-pleadings',
          documentTitle: 'Statement of Claim & Statement of Defence Extracts',
          pageNumber: 2,
          excerpt:
            'SoC Para 24(a): Claims INR 2.40 Crore for idling of Piling Rigs #3, #4 & Cranes for 45 days.',
        },
        documentaryRef: {
          documentId: 'doc-abc-progress',
          documentTitle: 'Monthly Site Progress Reports (MPR-03 & MPR-04)',
          pageNumber: 2,
          excerpt:
            'MPR-03 lists INR 1.89 Cr rig standby on an "Unaudited Contractor Sheet" and notes "Third-party plant-hire invoices... not attached".',
        },
        explanation:
          'Claimant pleads ₹2.40 Crore in machinery idling without reconciled third-party lessor invoices or reconciliation of the ₹51 lakh gap between MPR-03 (₹1.89 Cr) and SoC Para 24(a) (₹2.40 Cr).',
        clarificationQuestion:
          'Will Claimant produce audited lessor invoices and clarify the ₹51 lakh crane/rig variance ahead of the 05 Dec 2026 PO-2 deadline?',
      },
    ],
    proceduralEvents: [
      {
        id: 'proc-1',
        caseId: case1Id,
        date: '2026-04-18',
        title: 'Arbitral Tribunal Constituted (MCIA Rules)',
        category: 'Procedural Order',
        status: 'Completed',
        sourceRef: {
          documentId: 'doc-abc-po',
          documentTitle: 'Procedural Order No. 1 & Procedural Order No. 2',
          pageNumber: 1,
          excerpt: 'Tribunal Constituted: 18 April 2026.',
        },
        notes: 'Seat fixed at Mumbai; MCIA Rules apply.',
      },
      {
        id: 'proc-2',
        caseId: case1Id,
        date: '2026-12-05',
        title: 'PO-2 Document Production Deadline (Lessor Invoices & MSEDCL Logs)',
        category: 'Deadline',
        status: 'Pending',
        sourceRef: {
          documentId: 'doc-abc-po',
          documentTitle: 'Procedural Order No. 1 & Procedural Order No. 2',
          pageNumber: 2,
          excerpt: 'Claimant is directed to produce original third-party lessor invoices... on or before 05 December 2026.',
        },
        notes: 'Mutual document disclosure due prior to January 2027 evidentiary hearing.',
      },
    ],
    issues: [
      {
        id: 'issue-1',
        caseId: case1Id,
        code: 'ISSUE 01',
        title: 'Attribution of 45-Day Delay in Sectors B & C',
        category: 'Liability',
        contractualClauses: ['Clause 4.1(a)', 'Clause 4.1(b)', 'Clause 8.4(a)'],
        claimantArgument:
          'Employer breached reciprocal obligation under Clause 4.1(a) and s. 54 Contract Act by failing to clear MSEDCL 33kV cables and municipal NOCs until 29 April 2025, causing 45 days critical-path delay.',
        respondentArgument:
          'Statement of Defence Para 14 contends unrestricted site access was made available per schedule and delay stemmed from Contractor’s resource deployment.',
        applicablePrinciples: [
          'Section 28(3), Arbitration and Conciliation Act, 1996 (Tribunal bound by contractual terms)',
          'Section 54, Indian Contract Act, 1872 (Reciprocal promise precedence)',
        ],
        missingEvidence: [
          'Respondent’s internal MSEDCL utility relocation correspondence (ordered under PO-2 Para 4.2).',
        ],
        unresolvedQuestions: [
          'Exact date on which XYZ Developers applied to MSEDCL for 33kV shifting.',
        ],
        evidenceCoverageNote: 'Source verified via 18 Mar admission and 29 Apr Joint Site Handover Certificate.',
      },
      {
        id: 'issue-2',
        caseId: case1Id,
        code: 'ISSUE 02',
        title: 'Contractor Mobilisation Adequacy & Concurrent Delay (Clause 6.4)',
        category: 'Causation',
        contractualClauses: ['Clause 6.1', 'Clause 6.4'],
        claimantArgument:
          'Rigs #3 & #4 were staged at Taloja yard (12 Feb notice) and held outside site on Respondent’s written instruction (18 Mar). Rig #2’s 6-day outage in Sector A had 11 days local float and was non-critical.',
        respondentArgument:
          'Deployment of only 2 of 4 rigs and the 6-day Sector A breakdown demonstrate inadequate mobilisation and concurrent delay barring prolongation cost under Clause 6.4.',
        applicablePrinciples: [
          'Clause 6.4 concurrent delay rule (EOT without prolongation cost only for strictly overlapping critical delay)',
        ],
        missingEvidence: [
          'Taloja yard gate-entry registers and native Primavera P6 (.xer) critical path schedule files.',
        ],
        unresolvedQuestions: [
          'Independent verification of Sector A 11-day float using native CPM file.',
        ],
        evidenceCoverageNote: 'Partially supported: Immediate 01 May mobilisation supports Claimant; Taloja yard logs pending.',
      },
      {
        id: 'issue-3',
        caseId: case1Id,
        code: 'ISSUE 03',
        title: 'Notice Compliance & Contractual Entitlement to EOT',
        category: 'Procedural',
        contractualClauses: ['Clause 4.1(b)', 'Clause 8.4'],
        claimantArgument:
          'Continuing delay notices issued on 15 Mar and 21 Mar 2025 complied strictly with the 14-day threshold under Clause 4.1(b) and s. 55 Contract Act.',
        respondentArgument:
          'Notices did not enclose contemporaneous third-party equipment logs required for cost recovery under Clause 8.4.',
        applicablePrinciples: [
          'Section 55, Indian Contract Act, 1872 (Notice at time of accepting delayed performance)',
        ],
        missingEvidence: [
          'Standalone copy of initial 15 Mar 2025 email notice (referenced in Respondent’s 18 Mar reply).',
        ],
        unresolvedQuestions: [
          'Whether Clause 8.4(a) invoice annexure requirement bars EOT or only monetary prolongation cost.',
        ],
        evidenceCoverageNote: 'Partially supported via 18 Mar reply and 21 Mar notice.',
      },
      {
        id: 'issue-4',
        caseId: case1Id,
        code: 'ISSUE 04',
        title: 'Quantum of ₹8 Cr Prolongation Claim vs. ₹3.2 Cr Counterclaim',
        category: 'Quantum',
        contractualClauses: ['Clause 8.4', 'Clause 14.2'],
        claimantArgument:
          'Claims ₹2.40 Cr rig idling, ₹3.10 Cr Hudson overheads, ₹1.65 Cr escalation, and ₹0.85 Cr interest under s. 73 Contract Act.',
        respondentArgument:
          'Quantum is unsubstantiated by audited invoices; claims ₹3.20 Cr LD under Clause 14.2.',
        applicablePrinciples: [
          'Section 73 & 74, Indian Contract Act, 1872 (Proof of actual loss)',
          'McDermott (2006) 11 SCC 181 & Kailash Nath (2015) 4 SCC 136 (requires Counsel verification)',
          'Ssangyong (2019) 15 SCC 131 (Findings based on no evidence risk s. 34 challenge)',
        ],
        missingEvidence: [
          'Audited third-party lessor invoices for Rigs #3 & #4 (₹2.40 Cr head).',
          'Audited site overhead ledgers & steel/cement escalation vouchers.',
        ],
        unresolvedQuestions: [
          'Reconciliation of ₹51 lakh discrepancy between MPR-03 (₹1.89 Cr) and SoC Para 24(a) (₹2.40 Cr).',
        ],
        evidenceCoverageNote: 'Requires verification: Primary plant-hire invoices missing pending PO-2 compliance.',
      },
    ],
    drafts: [],
    agentsByCase: {
      [case1Id]: createInitialAgents(),
    },
    runs: [],
    liveUploads: [],
    liveAnalyses: [],
    activities: [],
    notifications: [],
  };
}
