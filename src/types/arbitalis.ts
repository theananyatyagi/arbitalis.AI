export type AgentId =
  | 'aria'
  | 'legal_research'
  | 'evidence_intelligence'
  | 'adversarial_analysis'
  | 'verification';

export type AgentStatus =
  | 'Idle'
  | 'Processing'
  | 'Completed'
  | 'Awaiting review'
  | 'Failed';

export type VerificationStatus =
  | 'Source verified'
  | 'Partially supported'
  | 'Requires verification'
  | 'Conflicting evidence';

export type HumanReviewStatus =
  | 'Pending Human Review'
  | 'Approved'
  | 'Modified & Approved'
  | 'Rejected';

export type DocType =
  | 'Contract'
  | 'Correspondence'
  | 'Schedule'
  | 'Progress Report'
  | 'Pleading'
  | 'Procedural Order'
  | 'Witness Statement'
  | 'Authority'
  | 'Uploaded Exhibit';

export type PartyRole = 'Claimant' | 'Respondent' | 'Tribunal' | 'Joint';

export type ExecutionMode = 'live_gemini' | 'demo_deterministic';

export type UserAccessRole =
  | 'Presiding Arbitrator'
  | 'Senior Counsel'
  | 'Tribunal Secretary';

export type DocumentAnalysisOption =
  | 'document_intelligence'
  | 'contradiction_analysis'
  | 'legal_intelligence';

export interface EvidenceRef {
  documentId: string;
  documentTitle: string;
  pageNumber: number;
  excerpt: string;
  agentId?: AgentId;
  agentName?: string;
  verificationStatus?: VerificationStatus;
  detectedAt?: string;
  claimSummary?: string;
}

export interface DocumentPage {
  pageNumber: number;
  text: string;
}

export interface CaseDocument {
  id: string;
  caseId: string;
  title: string;
  fileName: string;
  fileType: string;
  docType: DocType;
  party: PartyRole;
  date: string;
  pageCount: number;
  sizeBytes: number;
  uploadedAt: string;
  processingStatus: 'Parsed' | 'Text Layer Limited' | 'Analysed';
  pages: DocumentPage[];
  extractedFactsCount: number;
  isDemoSynthetic: boolean;
}

export interface DocumentChunk {
  id: string;
  caseId: string;
  documentId: string;
  documentTitle: string;
  pageNumber: number;
  text: string;
  tokens: string[];
}

export interface ExtractedFact {
  id: string;
  caseId: string;
  documentId: string;
  documentTitle: string;
  pageNumber: number;
  date: string;
  eventTitle: string;
  description: string;
  party: PartyRole;
  category:
    | 'Site Access'
    | 'Mobilisation'
    | 'Extension of Time'
    | 'Payment'
    | 'Procedural'
    | 'Admission'
    | 'Notice'
    | 'Contractual';
  amount?: string;
  contractualClause?: string;
  issueId?: string;
  verificationStatus: VerificationStatus;
  quote: string;
}

export interface EvidenceMatrixRow {
  id: string;
  caseId: string;
  issueId: string;
  issueTitle: string;
  contractualClause: string;
  claimantPosition: string;
  respondentPosition: string;
  supportingEvidence: EvidenceRef[];
  contradictoryEvidence: EvidenceRef[];
  evidenceGaps: string[];
  verificationStatus: VerificationStatus;
}

export interface LegalAuthority {
  id: string;
  caseId: string;
  citation: string;
  title: string;
  court: string;
  year: number;
  statuteOrPrinciple: string;
  summary: string;
  paragraphRef: string;
  authorityClassification:
    | 'Retrieved and checked'
    | 'Mentioned in document'
    | 'Suggested research requiring verification';
  verifiedInCorpus: boolean;
  verificationNote: string;
  conflictingView?: string;
  relevanceToIssues: string[];
}

export interface ContradictionItem {
  id: string;
  caseId: string;
  title: string;
  party: 'Claimant' | 'Respondent' | 'Both';
  severity: 'High' | 'Medium' | 'Low';
  issueId: string;
  pleadingRef: EvidenceRef;
  documentaryRef: EvidenceRef;
  explanation: string;
  clarificationQuestion: string;
}

export interface ProceduralEvent {
  id: string;
  caseId: string;
  date: string;
  title: string;
  category:
    | 'Filing'
    | 'Procedural Order'
    | 'Hearing'
    | 'Deadline'
    | 'Limitation Check';
  status: 'Completed' | 'Pending' | 'Overdue' | 'Flagged for Counsel';
  sourceRef?: EvidenceRef;
  dependency?: string;
  notes: string;
}

export interface DisputeIssueNode {
  id: string;
  caseId: string;
  code: string;
  title: string;
  category: 'Liability' | 'Causation' | 'Quantum' | 'Procedural';
  contractualClauses: string[];
  claimantArgument: string;
  respondentArgument: string;
  applicablePrinciples: string[];
  missingEvidence: string[];
  unresolvedQuestions: string[];
  evidenceCoverageNote: string;
}

export interface DraftWorkProduct {
  id: string;
  caseId: string;
  type:
    | 'Issue-Wise Findings'
    | 'Legal Memorandum'
    | 'Factual Chronology'
    | 'Counsel Submissions'
    | 'Draft Award Section';
  title: string;
  issueId?: string;
  content: string;
  citations: EvidenceRef[];
  legalAuthoritiesCited: string[];
  verificationStatus: VerificationStatus;
  verificationNotes: string;
  humanReviewStatus: HumanReviewStatus;
  reviewerNotes?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  updatedAt: string;
  createdByAgent: string;
  isDemoSynthetic?: boolean;
}

export interface AgentState {
  id: AgentId;
  name: string;
  shortName: string;
  role: string;
  status: AgentStatus;
  currentTask: string;
  dependencies: AgentId[];
  completedTasks: number;
  findingsGenerated: number;
  lastRunAt?: string;
  error?: string;
  latestOutputSummary?: string;
}

export interface AgentStepLog {
  agentId: AgentId;
  agentName: string;
  status: AgentStatus;
  startedAt: string;
  completedAt?: string;
  taskDescription: string;
  outputSummary: string;
  referencesCited: number;
  error?: string;
}

export interface OrchestrationRun {
  id: string;
  caseId: string;
  instruction: string;
  mode: ExecutionMode;
  status: 'Running' | 'Completed' | 'Awaiting review' | 'Failed';
  startedAt: string;
  completedAt?: string;
  executionSteps: AgentStepLog[];
  consolidatedAnswer: string;
  citations?: EvidenceRef[];
  error?: string;
}

export interface LiveFindingItem {
  id: string;
  title: string;
  explanation: string;
  sourceDocumentId: string;
  sourceDocumentName: string;
  pageOrSection: string;
  pageNumber: number;
  supportingExcerpt: string;
  verificationStatus: VerificationStatus;
  distinctionType:
    | 'Extracted Factual Assertion'
    | 'Document Provision'
    | 'AI-Generated Inference'
    | 'Legal Analysis';
}

export interface LiveAuthorityClassification {
  citation: string;
  title: string;
  category:
    | 'Retrieved and checked'
    | 'Mentioned in uploaded document'
    | 'Suggested legal research requiring verification';
  note: string;
}

export interface LiveDocumentAnalysisResult {
  id: string;
  documentIds: string[];
  documentTitles: string[];
  analysisOption: DocumentAnalysisOption;
  mode: ExecutionMode;
  analysedAt: string;
  executiveSummary: string;
  keyFindings: LiveFindingItem[];
  importantClauses: LiveFindingItem[];
  issuesAndContradictions: LiveFindingItem[];
  furtherInvestigation: LiveFindingItem[];
  legalAuthorities: LiveAuthorityClassification[];
  disclosures: string;
}

export interface ActivityLogItem {
  id: string;
  caseId: string;
  timestamp: string;
  actorAgent: string;
  action: string;
  detail: string;
  targetView?: string;
}

export interface NotificationItem {
  id: string;
  caseId: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  targetView: string;
  severity: 'info' | 'warning' | 'review';
}

export interface CaseAccessMember {
  name: string;
  email: string;
  role: UserAccessRole;
  accessLevel:
    | 'Full Tribunal Access'
    | 'Counsel Read/Draft'
    | 'Procedural Read-Only';
}

export interface CaseRecord {
  id: string;
  reference: string;
  title: string;
  disputeType: string;
  jurisdiction: string;
  seat: string;
  governingLaw: string;
  institution: string;
  rules: string;
  contractValueInr: number;
  disputedAmountInr: number;
  contractValueDisplay: string;
  disputedAmountDisplay: string;
  claimant: string;
  respondent: string;
  status:
    | 'Active Arbitration'
    | 'Pleadings Stage'
    | 'Evidentiary Hearing'
    | 'Award Drafting';
  requiresHumanReview: boolean;
  isDemoSynthetic: boolean;
  createdAt: string;
  updatedAt: string;
  summaryBriefing: string;
  accessMembers: CaseAccessMember[];
}

export interface AppSettings {
  preferredMode: ExecutionMode;
  geminiConfigured: boolean;
  activeUserName: string;
  activeUserEmail: string;
  activeUserRole: UserAccessRole;
  requireHumanReviewBeforeExport: boolean;
  strictSourceGrounding: boolean;
}

export interface DatabaseState {
  cases: CaseRecord[];
  documents: CaseDocument[];
  facts: ExtractedFact[];
  evidenceMatrix: EvidenceMatrixRow[];
  authorities: LegalAuthority[];
  contradictions: ContradictionItem[];
  proceduralEvents: ProceduralEvent[];
  issues: DisputeIssueNode[];
  drafts: DraftWorkProduct[];
  agentsByCase: Record<string, AgentState[]>;
  runs: OrchestrationRun[];
  liveUploads: CaseDocument[];
  liveAnalyses: LiveDocumentAnalysisResult[];
  activities: ActivityLogItem[];
  notifications: NotificationItem[];
  settings: AppSettings;
}
