import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Loader2,
  Play,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import type {
  CaseRecord,
  DatabaseState,
  ExecutionMode,
  LegalAuthority,
} from '../types/arbitalis';

interface LegalResearchViewProps {
  db: DatabaseState;
  activeCase: CaseRecord | undefined;
  isOrchestrating: boolean;
  onRunAria: (
    instruction: string,
    mode?: ExecutionMode,
    corpusScope?: 'demo_case' | 'live_uploads'
  ) => Promise<void>;
}

const CLASSIFICATION_ORDER: LegalAuthority['authorityClassification'][] = [
  'Retrieved and checked',
  'Mentioned in document',
  'Suggested research requiring verification',
];

export function LegalResearchView({
  db,
  activeCase,
  isOrchestrating,
  onRunAria,
}: LegalResearchViewProps) {
  const [researchQuery, setResearchQuery] = useState(
    'Research Indian Contract Act ss. 54, 55, 73, 74 and Arbitration and Conciliation Act 1996 ss. 28(3), 29A, 34 regarding employer site-access delay, concurrent delay, and Hudson formula proof requirements.'
  );
  const [filterClass, setFilterClass] = useState<string>('All');

  if (!activeCase) {
    return (
      <div className="bg-white border border-[#DFD6C7] rounded-sm p-8 text-center text-xs text-[#6B5F56]">
        Demonstration case record not found.
      </div>
    );
  }

  const authorities = db.authorities.filter((a) => {
    if (a.caseId !== activeCase.id) return false;
    if (filterClass !== 'All' && a.authorityClassification !== filterClass) {
      return false;
    }
    return true;
  });

  const handleRunResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!researchQuery.trim()) return;
    await onRunAria(researchQuery.trim(), db.settings.preferredMode, 'demo_case');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[#DFD6C7]">
        <div>
          <div className="text-xs font-semibold text-[#70262D]">
            {activeCase.jurisdiction} Jurisdiction · {activeCase.governingLaw}
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#231A16] mt-1">
            Legal Research
          </h1>
          <p className="text-xs text-[#3A302A] mt-1">
            Structured statutory and judicial authority analysis with strict verification classification.
          </p>
        </div>

        <select
          value={filterClass}
          onChange={(e) => setFilterClass(e.target.value)}
          aria-label="Filter authorities by verification classification"
          className="bg-white border border-[#DFD6C7] rounded-sm px-3 py-2 text-xs text-[#231A16] self-start md:self-auto"
        >
          <option value="All">All Authority Classifications</option>
          {CLASSIFICATION_ORDER.map((cls) => (
            <option key={cls} value={cls}>
              {cls}
            </option>
          ))}
        </select>
      </div>

      {/* Zero-Fabrication Verification Disclosure */}
      <div className="bg-white border border-[#DFD6C7] rounded-sm p-4 flex items-start gap-3 text-xs text-[#231A16]">
        <ShieldCheck
          className="w-4 h-4 text-[#70262D] shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <div className="space-y-1">
          <div className="font-semibold text-[#231A16]">
            Anti-Fabrication &amp; Authority Classification Protocol
          </div>
          <p className="leading-relaxed text-[#3A302A]">
            Every statute and judgment is explicitly classified into{' '}
            <strong>Retrieved and checked</strong>,{' '}
            <strong>Mentioned in document</strong>, or{' '}
            <strong>Suggested research requiring verification</strong>. The Legal Research Agent does not fabricate judgments, paragraph numbers, or quotations.
          </p>
        </div>
      </div>

      {/* Run Targeted Legal Research Agent Directive */}
      <form
        onSubmit={handleRunResearch}
        className="bg-white border border-[#DFD6C7] rounded-sm p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
      >
        <input
          type="text"
          value={researchQuery}
          onChange={(e) => setResearchQuery(e.target.value)}
          aria-label="Legal research directive"
          className="flex-1 bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm px-3 py-2.5 text-xs text-[#231A16] focus:outline-none focus:bg-white focus:border-[#70262D]"
        />
        <button
          type="submit"
          disabled={isOrchestrating}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#70262D] hover:bg-[#581D23] disabled:opacity-50 text-white text-xs font-medium rounded-sm whitespace-nowrap cursor-pointer"
        >
          {isOrchestrating ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F7F3EC]" />
              <span>Researching...</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 text-[#F7F3EC]" />
              <span>Run Legal Research Agent</span>
            </>
          )}
        </button>
      </form>

      {/* Authorities Grouped / Listed */}
      <div className="space-y-4">
        {authorities.length === 0 ? (
          <div className="bg-white border border-[#DFD6C7] rounded-sm p-8 text-center text-xs text-[#6B5F56]">
            No authorities match the selected classification filter.
          </div>
        ) : (
          authorities.map((auth) => {
            const isChecked =
              auth.authorityClassification === 'Retrieved and checked';
            const isMentioned =
              auth.authorityClassification === 'Mentioned in document';
            return (
              <article
                key={auth.id}
                className="bg-white border border-[#DFD6C7] rounded-sm p-5 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-3 border-b border-[#EFE9DF]">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#6B5F56]">
                      <span className="font-mono font-semibold text-[#231A16]">
                        {auth.citation}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{auth.court}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{auth.year}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#70262D] font-semibold">
                        {auth.paragraphRef}
                      </span>
                    </div>
                    <h2 className="text-base font-semibold text-[#231A16] mt-1">
                      {auth.title}
                    </h2>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                      isChecked
                        ? 'text-emerald-800'
                        : isMentioned
                        ? 'text-[#231A16]'
                        : 'text-amber-800'
                    }`}
                  >
                    {isChecked ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : isMentioned ? (
                      <BookOpen className="w-3.5 h-3.5 text-[#70262D]" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5" />
                    )}
                    <span>{auth.authorityClassification}</span>
                  </span>
                </div>

                <div className="text-xs font-medium text-[#231A16]">
                  Legal Principle: {auth.statuteOrPrinciple}
                </div>

                <p className="font-serif text-[14.5px] leading-[1.7] text-[#3A302A]">
                  {auth.summary}
                </p>

                {auth.conflictingView && (
                  <div className="p-3 bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm text-xs text-[#231A16]">
                    <span className="font-semibold text-[#70262D]">
                      Conflicting Judicial Interpretation:{' '}
                    </span>
                    {auth.conflictingView}
                  </div>
                )}

                <div className="pt-2 border-t border-[#EFE9DF] text-[11px] text-[#6B5F56]">
                  Verification Note: {auth.verificationNote}
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
