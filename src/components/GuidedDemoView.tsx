import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Download,
  FileText,
  GitFork,
  List,
  Loader2,
  Play,
  ShieldAlert,
} from 'lucide-react';
import { useState } from 'react';
import type {
  AgentState,
  CaseRecord,
  DatabaseState,
  ExecutionMode,
  OrchestrationRun,
} from '../types/arbitalis';
import { downloadGuidedDemoPdfReport } from '../utils/pdfReport';
import { EvidenceMindMap } from './EvidenceMindMap';
import { AgentStatusLabel, VerificationLabel } from './StatusBadge';

interface GuidedDemoViewProps {
  db: DatabaseState;
  activeCase: CaseRecord | undefined;
  isOrchestrating: boolean;
  onRunAria: (
    instruction: string,
    mode?: ExecutionMode,
    corpusScope?: 'demo_case' | 'live_uploads'
  ) => Promise<void>;
  onOpenDocument: (docId: string, pageNumber?: number, highlight?: string) => void;
}

const DEMO_STEPS = [
  { id: 1, label: 'Step 1: Understand the Case' },
  { id: 2, label: 'Step 2: Activate AI Agents' },
  { id: 3, label: 'Step 3: Analyse Evidence' },
  { id: 4, label: 'Step 4: Identify Legal Issues' },
  { id: 5, label: 'Step 5: Review Intelligence Findings' },
];

const DEMO_DIRECTIVE =
  "Investigate whether the 45-day delay was attributable to the employer's failure to provide site access or the contractor's inadequate mobilisation. Identify contradictions, applicable Indian legal principles, and evidentiary gaps.";

export function GuidedDemoView({
  db,
  activeCase,
  isOrchestrating,
  onRunAria,
  onOpenDocument,
}: GuidedDemoViewProps) {
  const [step, setStep] = useState<number>(1);
  const [step3View, setStep3View] = useState<'mindmap' | 'table'>('mindmap');
  const [runError, setRunError] = useState<string | null>(null);

  if (!activeCase) {
    return (
      <div className="bg-white border border-[#DFD6C7] rounded-sm p-8 text-center text-xs text-[#6B5F56]">
        Demonstration case not found. Reset demonstration workspace in Settings.
      </div>
    );
  }

  const caseDocs = db.documents.filter((d) => d.caseId === activeCase.id);
  const caseFacts = db.facts
    .filter((f) => f.caseId === activeCase.id)
    .sort((a, b) => a.date.localeCompare(b.date));
  const caseIssues = db.issues.filter((i) => i.caseId === activeCase.id);
  const caseMatrix = db.evidenceMatrix.filter((m) => m.caseId === activeCase.id);
  const caseContra = db.contradictions.filter((c) => c.caseId === activeCase.id);
  const caseAuth = db.authorities.filter((a) => a.caseId === activeCase.id);
  const agents: AgentState[] = db.agentsByCase[activeCase.id] || [];
  const latestRun: OrchestrationRun | undefined = db.runs.find(
    (r) => r.caseId === activeCase.id
  );
  const hasExecutedAgents =
    agents.some((a) => a.completedTasks > 0) || Boolean(latestRun);

  const handleStartAnalysis = async () => {
    setStep(2);
    setRunError(null);
    try {
      await onRunAria(DEMO_DIRECTIVE, db.settings.preferredMode, 'demo_case');
    } catch (err: unknown) {
      setRunError(err instanceof Error ? err.message : 'Agent execution error.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Guided Progress Indicator */}
      <nav
        aria-label="Guided demonstration steps"
        className="bg-white border border-[#DFD6C7] rounded-sm p-3 sm:p-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
          {DEMO_STEPS.map((s) => {
            const active = step === s.id;
            const completed = step > s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={`px-3 py-2.5 rounded-sm border text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#231A16] border-[#231A16] text-white'
                    : completed
                    ? 'bg-[#FBF9F5] border-[#70262D]/40 text-[#231A16]'
                    : 'bg-white border-[#DFD6C7] text-[#6B5F56] hover:text-[#231A16]'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[11px] font-mono">
                  <span className={active ? 'text-[#D99DA3]' : ''}>0{s.id}</span>
                  {completed && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#70262D]" />
                  )}
                </div>
                <div className="text-xs font-medium mt-0.5 leading-snug">
                  {s.label.replace(/^Step \d:\s*/, '')}
                </div>
              </button>
            );
          })}
        </div>
      </nav>

      {/* STEP 1: UNDERSTAND THE CASE */}
      {step === 1 && (
        <section className="space-y-6">
          <div className="bg-white border border-[#DFD6C7] rounded-sm p-6 sm:p-8 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-5 border-b border-[#DFD6C7]">
              <div className="space-y-1.5">
                <div className="text-xs text-[#70262D] font-semibold">
                  Synthetic Arbitration Demonstration · {activeCase.reference}
                </div>
                <h1 className="text-2xl font-semibold tracking-tight text-[#231A16]">
                  {activeCase.title}
                </h1>
                <p className="text-xs text-[#6B5F56]">
                  {activeCase.disputeType} · {activeCase.jurisdiction} ({activeCase.seat})
                </p>
              </div>

              <button
                type="button"
                onClick={handleStartAnalysis}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#70262D] hover:bg-[#581D23] text-white text-xs sm:text-sm font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4 text-[#F7F3EC]" />
                <span>Start Intelligence Analysis</span>
              </button>
            </div>

            {/* Parties & Contract Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pb-5 border-b border-[#DFD6C7] text-xs">
              <div>
                <div className="text-[#6B5F56]">Claimant</div>
                <div className="font-semibold text-[#231A16] mt-1">
                  {activeCase.claimant}
                </div>
                <div className="text-[#3A302A]/80 mt-0.5">EPC Contractor</div>
              </div>
              <div>
                <div className="text-[#6B5F56]">Respondent</div>
                <div className="font-semibold text-[#231A16] mt-1">
                  {activeCase.respondent}
                </div>
                <div className="text-[#3A302A]/80 mt-0.5">Project Employer</div>
              </div>
              <div>
                <div className="text-[#6B5F56]">Contract &amp; Claim Quantum</div>
                <div className="font-semibold font-mono tabular-nums text-[#231A16] mt-1">
                  Contract: {activeCase.contractValueDisplay}
                </div>
                <div className="font-mono tabular-nums text-[#70262D] font-semibold mt-0.5">
                  Claim: {activeCase.disputedAmountDisplay}
                </div>
              </div>
              <div>
                <div className="text-[#6B5F56]">Arbitral Rules &amp; Law</div>
                <div className="font-semibold text-[#231A16] mt-1">
                  {activeCase.institution}
                </div>
                <div className="text-[#3A302A]/80 mt-0.5">
                  {activeCase.governingLaw}
                </div>
              </div>
            </div>

            {/* Dispute Summary & Main Issues */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-3">
                <h2 className="text-sm font-semibold text-[#231A16]">
                  Dispute Summary
                </h2>
                <p className="font-serif text-[15px] leading-[1.7] text-[#3A302A]">
                  The contractor (ABC Infrastructure Pvt. Ltd.) alleges that a
                  45-day critical project delay (15 March – 29 April 2025)
                  resulted from the employer&apos;s (XYZ Developers Ltd.) failure
                  to provide timely encumbrance-free site access to Sectors B
                  and C. The employer argues that inadequate contractor
                  mobilisation of piling rigs caused the delay.
                </p>

                <h3 className="text-sm font-semibold text-[#231A16] pt-3">
                  Main Legal &amp; Factual Issues
                </h3>
                <ul className="space-y-2 text-xs text-[#231A16]">
                  {caseIssues.map((iss) => (
                    <li
                      key={iss.id}
                      className="p-3 bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm"
                    >
                      <span className="font-mono text-[#70262D] font-semibold mr-2">
                        {iss.code}
                      </span>
                      <span className="font-semibold text-[#231A16]">
                        {iss.title}
                      </span>
                      <span className="text-[#6B5F56] ml-2">
                        ({iss.contractualClauses.join(', ')})
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Available Documents */}
              <div className="lg:col-span-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#231A16]">
                    Available Case Documents ({caseDocs.length})
                  </h2>
                  <span className="text-[11px] text-[#6B5F56]">
                    Click to inspect source
                  </span>
                </div>
                <div className="border border-[#DFD6C7] rounded-sm divide-y divide-[#EFE9DF]">
                  {caseDocs.map((doc) => (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => onOpenDocument(doc.id, 1)}
                      className="w-full p-3.5 text-left hover:bg-[#FBF9F5] transition-colors flex items-start justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#231A16] truncate">
                          {doc.title}
                        </div>
                        <div className="text-[11px] text-[#6B5F56] mt-0.5 font-mono tabular-nums">
                          {doc.docType} · {doc.party} · {doc.pageCount} pages
                        </div>
                      </div>
                      <FileText className="w-4 h-4 text-[#70262D] shrink-0 mt-0.5" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* STEP 2: ACTIVATE AI AGENTS */}
      {step === 2 && (
        <section className="bg-white border border-[#DFD6C7] rounded-sm p-6 sm:p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#DFD6C7]">
            <div>
              <div className="text-xs text-[#70262D] font-semibold">
                Multi-Agent Orchestration Workflow ·{' '}
                {db.settings.preferredMode === 'live_gemini'
                  ? 'Live Gemini Reasoning'
                  : 'Demonstration Mode (Synthetic Deterministic)'}
              </div>
              <h1 className="text-xl font-semibold text-[#231A16] mt-1">
                ARIA Central Orchestrator &amp; Four Specialist Agents
              </h1>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={isOrchestrating}
                onClick={handleStartAnalysis}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#70262D] hover:bg-[#581D23] disabled:opacity-50 text-white text-xs font-medium rounded-sm cursor-pointer"
              >
                {isOrchestrating ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F7F3EC]" />
                    <span>Executing Agents...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 text-[#F7F3EC]" />
                    <span>
                      {hasExecutedAgents ? 'Re-Run Agent Analysis' : 'Execute Agents'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>

          {runError && (
            <div className="p-4 bg-[#FBF2F3] border border-[#70262D]/30 rounded-sm text-xs text-[#70262D] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{runError}</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  onRunAria(DEMO_DIRECTIVE, 'demo_deterministic', 'demo_case')
                }
                className="px-3 py-1.5 bg-white border border-[#70262D]/40 rounded-sm text-[11px] font-medium cursor-pointer"
              >
                Run Explicitly Labelled Demonstration Mode
              </button>
            </div>
          )}

          {/* Central ARIA Box */}
          <div className="p-5 bg-[#231A16] text-white rounded-sm space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#D99DA3]" />
                <span className="text-sm font-semibold">
                  ARIA — Central Orchestrator
                </span>
              </div>
              <AgentStatusLabel
                dark
                status={
                  agents.find((a) => a.id === 'aria')?.status || 'Idle'
                }
              />
            </div>
            <p className="text-xs text-[#D6CCC0]">
              <strong className="text-white">Assigned Directive:</strong>{' '}
              {DEMO_DIRECTIVE}
            </p>
            {latestRun?.consolidatedAnswer && (
              <div className="mt-3 p-3.5 bg-[#1A1310] border border-[#3D312B] rounded-sm text-xs text-[#EFE9DF] leading-relaxed whitespace-pre-wrap">
                {latestRun.consolidatedAnswer}
              </div>
            )}
          </div>

          {/* 4 Specialist Agents Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {agents
              .filter((a) => a.id !== 'aria')
              .map((agent) => (
                <div
                  key={agent.id}
                  className="border border-[#DFD6C7] rounded-sm p-5 space-y-3 bg-[#FBF9F5]"
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#DFD6C7]">
                    <h2 className="text-sm font-semibold text-[#231A16]">
                      {agent.name}
                    </h2>
                    <AgentStatusLabel status={agent.status} />
                  </div>

                  <div className="text-xs text-[#3A302A]">
                    <span className="font-semibold text-[#231A16]">Purpose: </span>
                    {agent.role}
                  </div>

                  <div className="text-xs text-[#231A16]">
                    <span className="font-semibold text-[#231A16]">
                      Current Task:{' '}
                    </span>
                    {agent.currentTask}
                  </div>

                  <div className="p-3 bg-white border border-[#DFD6C7] rounded-sm text-xs text-[#231A16] leading-relaxed">
                    <div className="text-[11px] font-medium text-[#6B5F56] mb-1">
                      Finding Generated
                    </div>
                    {agent.latestOutputSummary ||
                      'No task executed yet. Click "Start Intelligence Analysis" to run this agent.'}
                  </div>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* STEP 3: EVIDENCE ANALYSIS */}
      {step === 3 && (
        <section className="space-y-6">
          <div className="bg-white border border-[#DFD6C7] rounded-sm px-6 py-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-base font-semibold text-[#231A16]">
                Structured Evidence Analysis
              </h1>
              <p className="text-xs text-[#6B5F56]">
                Explore issues and linked evidentiary assertions as an interactive mind map or structured assertion table.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-mono tabular-nums text-[#6B5F56]">
                {caseFacts.length} assertions · {caseIssues.length} issues
              </span>
              <div className="inline-flex border border-[#DFD6C7] rounded-sm p-0.5 bg-[#FBF9F5] text-xs">
                <button
                  type="button"
                  onClick={() => setStep3View('mindmap')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm font-medium transition-colors cursor-pointer ${
                    step3View === 'mindmap'
                      ? 'bg-[#231A16] text-white'
                      : 'text-[#6B5F56] hover:text-[#231A16]'
                  }`}
                >
                  <GitFork className="w-3.5 h-3.5" />
                  <span>Mind Map</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStep3View('table')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm font-medium transition-colors cursor-pointer ${
                    step3View === 'table'
                      ? 'bg-[#231A16] text-white'
                      : 'text-[#6B5F56] hover:text-[#231A16]'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>Evidence Table &amp; Chronology</span>
                </button>
              </div>
            </div>
          </div>

          {step3View === 'mindmap' ? (
            <EvidenceMindMap
              activeCase={activeCase}
              issues={caseIssues}
              facts={caseFacts}
              contradictions={caseContra}
              onOpenDocument={onOpenDocument}
            />
          ) : (
            <>
              <div className="bg-white border border-[#DFD6C7] rounded-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-[#DFD6C7] flex flex-wrap items-center justify-between gap-2 bg-[#FBF9F5]">
                  <div>
                    <h2 className="text-sm font-semibold text-[#231A16]">
                      Extracted Evidentiary Assertions
                    </h2>
                    <p className="text-xs text-[#6B5F56]">
                      Click any document &amp; page reference to inspect the primary source passage.
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-[#231A16]">
                    {caseFacts.length} extracted assertions
                  </span>
                </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[920px]">
                <thead>
                  <tr className="border-b border-[#DFD6C7] text-[11px] font-semibold text-[#6B5F56] bg-white">
                    <th className="py-3 px-4">Document Name</th>
                    <th className="py-3 px-4">Extracted Fact</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Relevant Party</th>
                    <th className="py-3 px-4">Supporting Evidence</th>
                    <th className="py-3 px-4">Page</th>
                    <th className="py-3 px-4">Verification Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE9DF] text-xs align-top">
                  {caseFacts.map((fact) => (
                    <tr key={fact.id} className="hover:bg-[#FBF9F5]">
                      <td className="py-3.5 px-4 font-medium text-[#231A16]">
                        {fact.documentTitle}
                      </td>
                      <td className="py-3.5 px-4 text-[#231A16] max-w-xs">
                        <div className="font-semibold text-[#231A16]">
                          {fact.eventTitle}
                        </div>
                        <div className="text-[11px] text-[#3A302A]/85 mt-0.5">
                          {fact.description}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[#231A16] whitespace-nowrap">
                        {fact.date}
                      </td>
                      <td className="py-3.5 px-4 text-[#231A16] whitespace-nowrap">
                        {fact.party}
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenDocument(fact.documentId, fact.pageNumber, fact.quote)
                          }
                          className="text-left text-[11px] font-serif italic text-[#3A302A] hover:text-[#70262D] underline decoration-[#DFD6C7] cursor-pointer"
                        >
                          &ldquo;{fact.quote.slice(0, 120)}...&rdquo;
                        </button>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenDocument(fact.documentId, fact.pageNumber, fact.quote)
                          }
                          className="text-[#70262D] font-semibold hover:underline cursor-pointer"
                        >
                          p. {fact.pageNumber}
                        </button>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <VerificationLabel status={fact.verificationStatus} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Chronological Timeline */}
          <div className="bg-white border border-[#DFD6C7] rounded-sm p-6 space-y-4">
            <h2 className="text-sm font-semibold text-[#231A16]">
              Chronological Timeline of Key Events
            </h2>
            <div className="relative pl-5 border-l border-[#DFD6C7] space-y-4">
              {caseFacts.map((f) => (
                <div key={f.id} className="relative">
                  <span
                    className="absolute -left-[24px] top-1.5 w-2 h-2 rounded-sm bg-[#70262D]"
                    aria-hidden="true"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-mono tabular-nums font-semibold text-[#231A16] mr-2">
                        {f.date}
                      </span>
                      <span className="font-semibold text-[#231A16]">
                        {f.eventTitle}
                      </span>
                      <span className="text-[#6B5F56] ml-2">· {f.party}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenDocument(f.documentId, f.pageNumber, f.quote)
                      }
                      className="text-[11px] font-mono text-[#70262D] hover:underline cursor-pointer"
                    >
                      {f.documentTitle} · p. {f.pageNumber}
                    </button>
                  </div>
                  <p className="text-xs text-[#3A302A] mt-0.5">
                    {f.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
            </>
          )}
        </section>
      )}

      {/* STEP 4: LEGAL & ADVERSARIAL ANALYSIS */}
      {step === 4 && (
        <section className="space-y-6">
          <div className="bg-white border border-[#DFD6C7] rounded-sm p-6">
            <h1 className="text-lg font-semibold text-[#231A16]">
              Legal &amp; Adversarial Issue Comparison
            </h1>
            <p className="text-xs text-[#6B5F56] mt-1">
              Side-by-side evaluation of Claimant vs. Respondent positions, documentary support, contradictions, legal principles, and missing evidence.
            </p>
          </div>

          {caseIssues.map((iss) => {
            const matrix = caseMatrix.find((m) => m.issueId === iss.id);
            const issueContras = caseContra.filter((c) => c.issueId === iss.id);
            return (
              <article
                key={iss.id}
                className="bg-white border border-[#DFD6C7] rounded-sm overflow-hidden"
              >
                <div className="px-6 py-4 border-b border-[#DFD6C7] bg-[#FBF9F5] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-mono font-semibold text-[#70262D]">
                      {iss.code} · {iss.contractualClauses.join(', ')}
                    </div>
                    <h2 className="text-base font-semibold text-[#231A16] mt-0.5">
                      {iss.title}
                    </h2>
                  </div>
                  {matrix && (
                    <VerificationLabel status={matrix.verificationStatus} />
                  )}
                </div>

                <div className="p-6 space-y-5 text-xs">
                  {/* Claimant vs Respondent */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm space-y-1.5">
                      <div className="font-semibold text-[#231A16]">
                        Claimant&apos;s Argument ({activeCase.claimant})
                      </div>
                      <p className="text-[#3A302A] leading-relaxed">
                        {iss.claimantArgument}
                      </p>
                    </div>
                    <div className="p-4 bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm space-y-1.5">
                      <div className="font-semibold text-[#231A16]">
                        Respondent&apos;s Argument ({activeCase.respondent})
                      </div>
                      <p className="text-[#3A302A] leading-relaxed">
                        {iss.respondentArgument}
                      </p>
                    </div>
                  </div>

                  {/* Supporting & Contradictory Evidence */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <div className="font-semibold text-[#231A16]">
                        Supporting Evidence
                      </div>
                      {matrix?.supportingEvidence.map((ref, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() =>
                            onOpenDocument(ref.documentId, ref.pageNumber, ref.excerpt)
                          }
                          className="w-full text-left p-3 border border-[#DFD6C7] hover:border-[#70262D] rounded-sm transition-colors cursor-pointer"
                        >
                          <div className="font-mono text-[11px] font-semibold text-[#70262D]">
                            {ref.documentTitle} · p. {ref.pageNumber}
                          </div>
                          <div className="text-[#3A302A] mt-0.5">
                            {ref.excerpt}
                          </div>
                        </button>
                      ))}
                    </div>

                    <div className="space-y-2">
                      <div className="font-semibold text-[#231A16]">
                        Contradictory Evidence
                      </div>
                      {issueContras.length === 0 ? (
                        <div className="p-3 border border-[#DFD6C7] rounded-sm text-[#6B5F56]">
                          No contradiction recorded for this issue.
                        </div>
                      ) : (
                        issueContras.map((c) => (
                          <div
                            key={c.id}
                            className="p-3 bg-[#FBF2F3] border border-[#70262D]/30 rounded-sm space-y-1.5"
                          >
                            <div className="font-semibold text-[#70262D]">
                              {c.title}
                            </div>
                            <p className="text-[#3A302A]">{c.explanation}</p>
                            <div className="flex flex-wrap gap-3 text-[11px] font-mono">
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenDocument(
                                    c.pleadingRef.documentId,
                                    c.pleadingRef.pageNumber,
                                    c.pleadingRef.excerpt
                                  )
                                }
                                className="text-[#70262D] hover:underline cursor-pointer"
                              >
                                Inspect Pleading p. {c.pleadingRef.pageNumber}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenDocument(
                                    c.documentaryRef.documentId,
                                    c.documentaryRef.pageNumber,
                                    c.documentaryRef.excerpt
                                  )
                                }
                                className="text-[#231A16] hover:underline cursor-pointer"
                              >
                                Inspect Record p. {c.documentaryRef.pageNumber}
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Contractual Provisions, Legal Principles, Missing Evidence */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-[#EFE9DF]">
                    <div>
                      <div className="font-semibold text-[#231A16] mb-1">
                        Contractual Provisions
                      </div>
                      <ul className="list-disc pl-4 space-y-1 text-[#3A302A] font-mono text-[11px]">
                        {iss.contractualClauses.map((cl) => (
                          <li key={cl}>{cl}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div className="font-semibold text-[#231A16] mb-1">
                        Applicable Legal Principles
                      </div>
                      <ul className="list-disc pl-4 space-y-1 text-[#3A302A]">
                        {iss.applicablePrinciples.map((p, i) => (
                          <li key={i}>{p}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div className="font-semibold text-[#231A16] mb-1">
                        Missing Evidence
                      </div>
                      <ul className="list-disc pl-4 space-y-1 text-amber-900">
                        {iss.missingEvidence.map((m, i) => (
                          <li key={i}>{m}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* STEP 5: FINAL INTELLIGENCE REPORT */}
      {step === 5 && (
        <section className="space-y-6">
          {/* Mandatory Human Supervision Notice */}
          <div className="p-4 bg-[#FBF2F3] border border-[#70262D]/35 rounded-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#231A16]">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-[#70262D] shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-[#70262D]">
                  AI-Assisted Legal Intelligence Report — Independent Human Review Required:
                </span>{' '}
                This consolidated work product is generated to assist legal analysis and does not constitute a binding arbitral award or legal advice.
              </div>
            </div>
            <button
              type="button"
              onClick={() => downloadGuidedDemoPdfReport(db, activeCase)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#70262D] hover:bg-[#581D23] text-white text-xs font-medium rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Report as PDF</span>
            </button>
          </div>

          <div className="bg-white border border-[#DFD6C7] rounded-sm p-6 sm:p-10 space-y-8 max-w-5xl">
            <div className="pb-5 border-b border-[#DFD6C7]">
              <div className="text-[11px] font-mono text-[#70262D]">
                CONSOLIDATED INTELLIGENCE REPORT · {activeCase.reference}
              </div>
              <h1 className="text-2xl font-semibold text-[#231A16] mt-1">
                {activeCase.title}
              </h1>
            </div>

            {/* 1. Executive Case Summary */}
            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-[#231A16]">
                1. Executive Case Summary
              </h2>
              <p className="font-serif text-[15px] leading-[1.7] text-[#3A302A]">
                {activeCase.summaryBriefing}
              </p>
            </div>

            {/* 2. Material Facts */}
            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-[#231A16]">
                2. Material Facts
              </h2>
              <div className="divide-y divide-[#EFE9DF] border border-[#DFD6C7] rounded-sm">
                {caseFacts.map((f) => (
                  <div
                    key={f.id}
                    className="p-3.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <span className="font-semibold text-[#231A16]">
                        {f.eventTitle}:{' '}
                      </span>
                      <span className="text-[#3A302A]">{f.description}</span>{' '}
                      <button
                        type="button"
                        onClick={() =>
                          onOpenDocument(f.documentId, f.pageNumber, f.quote)
                        }
                        className="font-mono text-[#70262D] hover:underline ml-1 cursor-pointer"
                      >
                        [{f.documentTitle}, p. {f.pageNumber}]
                      </button>
                    </div>
                    <VerificationLabel status={f.verificationStatus} />
                  </div>
                ))}
              </div>
            </div>

            {/* 3. Chronology */}
            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-[#231A16]">
                3. Chronology
              </h2>
              <ul className="space-y-1.5 text-xs text-[#3A302A]">
                {caseFacts.map((f) => (
                  <li key={f.id}>
                    <span className="font-mono tabular-nums font-semibold text-[#231A16] mr-2">
                      {f.date}
                    </span>
                    <span>{f.eventTitle}</span>
                    <span className="text-[#6B5F56] ml-1">
                      ({f.documentTitle}, p. {f.pageNumber})
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* 4. Issues for Determination */}
            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-[#231A16]">
                4. Issues for Determination
              </h2>
              <ul className="list-disc pl-5 space-y-1 text-xs text-[#3A302A]">
                {caseIssues.map((iss) => (
                  <li key={iss.id}>
                    <strong className="text-[#231A16]">{iss.code}:</strong> {iss.title} (
                    {iss.contractualClauses.join(', ')})
                  </li>
                ))}
              </ul>
            </div>

            {/* 5. Evidence Supporting Each Party */}
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-[#231A16]">
                5. Evidence Supporting Each Party
              </h2>
              {caseMatrix.map((m) => (
                <div
                  key={m.id}
                  className="p-4 bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm text-xs space-y-1.5"
                >
                  <div className="font-semibold text-[#231A16]">{m.issueTitle}</div>
                  <div>
                    <strong className="text-[#231A16]">Claimant:</strong> {m.claimantPosition}
                  </div>
                  <div>
                    <strong className="text-[#231A16]">Respondent:</strong> {m.respondentPosition}
                  </div>
                </div>
              ))}
            </div>

            {/* 6. Contradictions */}
            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-[#231A16]">
                6. Contradictions
              </h2>
              <div className="space-y-2 text-xs">
                {caseContra.map((c) => (
                  <div
                    key={c.id}
                    className="p-3.5 border border-[#70262D]/30 bg-[#FBF2F3] rounded-sm"
                  >
                    <div className="font-semibold text-[#70262D]">
                      {c.title} ({c.severity})
                    </div>
                    <p className="text-[#3A302A] mt-1">{c.explanation}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* 7. Applicable Legal Principles */}
            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-[#231A16]">
                7. Applicable Legal Principles
              </h2>
              <ul className="space-y-2 text-xs text-[#3A302A]">
                {caseAuth.map((a) => (
                  <li key={a.id} className="p-3 border border-[#DFD6C7] rounded-sm">
                    <div className="font-semibold text-[#231A16]">
                      {a.citation} — {a.title}
                    </div>
                    <div className="text-[#3A302A] mt-0.5">{a.summary}</div>
                    <div className="text-[11px] font-mono text-[#6B5F56] mt-1">
                      Classification: {a.authorityClassification} ·{' '}
                      {a.verificationNote}
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {/* 8. Evidentiary Gaps & 9. Questions Requiring Further Investigation */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <h2 className="text-sm font-semibold text-[#231A16]">
                  8. Evidentiary Gaps
                </h2>
                <ul className="list-disc pl-5 space-y-1 text-xs text-[#3A302A]">
                  {caseMatrix
                    .flatMap((m) => m.evidenceGaps)
                    .map((g, i) => (
                      <li key={i}>{g}</li>
                    ))}
                </ul>
              </div>
              <div className="space-y-2">
                <h2 className="text-sm font-semibold text-[#231A16]">
                  9. Questions Requiring Further Investigation
                </h2>
                <ul className="list-disc pl-5 space-y-1 text-xs text-[#3A302A]">
                  {caseIssues
                    .flatMap((iss) => iss.unresolvedQuestions)
                    .map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  {caseContra.map((c) => (
                    <li key={c.id}>{c.clarificationQuestion}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* 10. Verification Report */}
            <div className="space-y-2 pt-4 border-t border-[#DFD6C7]">
              <h2 className="text-sm font-semibold text-[#231A16]">
                10. Verification Report
              </h2>
              <p className="text-xs text-[#3A302A] leading-relaxed">
                Across {caseFacts.length} extracted factual assertions:{' '}
                <strong className="font-mono tabular-nums text-[#231A16]">
                  {
                    caseFacts.filter(
                      (f) => f.verificationStatus === 'Source verified'
                    ).length
                  }
                </strong>{' '}
                Source verified,{' '}
                <strong className="font-mono tabular-nums text-[#231A16]">
                  {
                    caseFacts.filter(
                      (f) => f.verificationStatus === 'Partially supported'
                    ).length
                  }
                </strong>{' '}
                Partially supported,{' '}
                <strong className="font-mono tabular-nums text-[#231A16]">
                  {
                    caseFacts.filter(
                      (f) => f.verificationStatus === 'Requires verification'
                    ).length
                  }
                </strong>{' '}
                Requires verification, and{' '}
                <strong className="font-mono tabular-nums text-[#231A16]">
                  {
                    caseFacts.filter(
                      (f) => f.verificationStatus === 'Conflicting evidence'
                    ).length
                  }
                </strong>{' '}
                Conflicting evidence. Verification confirms existence inside the uploaded corpus only and does not replace independent legal judgment.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Step Footer Navigation */}
      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          disabled={step <= 1}
          onClick={() => setStep((s) => Math.max(1, s - 1))}
          className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#DFD6C7] bg-white hover:bg-[#FBF9F5] disabled:opacity-40 text-xs font-medium text-[#231A16] rounded-sm cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Previous Step</span>
        </button>

        {step < 5 && (
          <button
            type="button"
            onClick={() => setStep((s) => Math.min(5, s + 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#231A16] hover:bg-[#1A1310] text-white text-xs font-medium rounded-sm cursor-pointer"
          >
            <span>Continue to Step {step + 1}</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#D99DA3]" />
          </button>
        )}
      </div>
    </div>
  );
}
