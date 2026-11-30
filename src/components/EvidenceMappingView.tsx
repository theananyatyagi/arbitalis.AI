import { ArrowRight, FileText, Filter, GitFork, List } from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  CaseRecord,
  DatabaseState,
  PartyRole,
  VerificationStatus,
} from '../types/arbitalis';
import { EvidenceMindMap } from './EvidenceMindMap';
import { VerificationLabel } from './StatusBadge';

interface EvidenceMappingViewProps {
  db: DatabaseState;
  activeCase: CaseRecord | undefined;
  onOpenDocument: (docId: string, pageNumber?: number, highlight?: string) => void;
}

interface MappingLink {
  id: string;
  issueId: string;
  issueCode: string;
  issueTitle: string;
  party: PartyRole;
  partyArgument: string;
  documentId: string;
  documentTitle: string;
  pageNumber: number;
  date: string;
  extractedEvidence: string;
  quote: string;
  verificationStatus: VerificationStatus;
}

export function EvidenceMappingView({
  db,
  activeCase,
  onOpenDocument,
}: EvidenceMappingViewProps) {
  const [viewMode, setViewMode] = useState<'mindmap' | 'chains'>('mindmap');
  const [partyFilter, setPartyFilter] = useState<'All' | PartyRole>('All');
  const [docFilter, setDocFilter] = useState<string>('All');
  const [dateFilter, setDateFilter] = useState<string>('All');
  const [issueFilter, setIssueFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | VerificationStatus>(
    'All'
  );

  const caseFacts = useMemo(() => {
    if (!activeCase) return [];
    return db.facts.filter((f) => f.caseId === activeCase.id);
  }, [activeCase, db.facts]);

  const caseIssues = useMemo(() => {
    if (!activeCase) return [];
    return db.issues.filter((i) => i.caseId === activeCase.id);
  }, [activeCase, db.issues]);

  const caseContradictions = useMemo(() => {
    if (!activeCase) return [];
    return db.contradictions.filter((c) => c.caseId === activeCase.id);
  }, [activeCase, db.contradictions]);

  const filteredFacts = useMemo(() => {
    return caseFacts.filter((fact) => {
      if (partyFilter !== 'All' && fact.party !== partyFilter) return false;
      if (docFilter !== 'All' && fact.documentId !== docFilter) return false;
      if (dateFilter !== 'All' && fact.date !== dateFilter) return false;
      if (issueFilter !== 'All' && fact.issueId !== issueFilter) return false;
      if (statusFilter !== 'All' && fact.verificationStatus !== statusFilter)
        return false;
      return true;
    });
  }, [caseFacts, partyFilter, docFilter, dateFilter, issueFilter, statusFilter]);

  const filteredLinks = useMemo<MappingLink[]>(() => {
    return filteredFacts.map((fact) => {
      const issue =
        caseIssues.find((i) => i.id === fact.issueId) || caseIssues[0];
      const partyArgument =
        fact.party === 'Respondent'
          ? issue?.respondentArgument ||
            'Contractor delayed mobilisation of piling rigs.'
          : fact.party === 'Claimant'
          ? issue?.claimantArgument ||
            'Employer failed to deliver encumbrance-free site access.'
          : `${issue?.claimantArgument || ''} / ${
              issue?.respondentArgument || ''
            }`;

      return {
        id: fact.id,
        issueId: issue?.id || 'general',
        issueCode: issue?.code || 'ISSUE',
        issueTitle: issue?.title || 'General Evidentiary Fact',
        party: fact.party,
        partyArgument,
        documentId: fact.documentId,
        documentTitle: fact.documentTitle,
        pageNumber: fact.pageNumber,
        date: fact.date,
        extractedEvidence: `${fact.eventTitle} — ${fact.description}`,
        quote: fact.quote,
        verificationStatus: fact.verificationStatus,
      };
    });
  }, [filteredFacts, caseIssues]);

  if (!activeCase) {
    return (
      <div className="bg-white border border-[#DFD6C7] rounded-sm p-8 text-center text-xs text-[#6B5F56]">
        No case selected for Evidence Mapping.
      </div>
    );
  }

  const caseDocs = db.documents.filter((d) => d.caseId === activeCase.id);
  const uniqueDates = Array.from(new Set(caseFacts.map((f) => f.date))).sort();

  const resetFilters = () => {
    setPartyFilter('All');
    setDocFilter('All');
    setDateFilter('All');
    setIssueFilter('All');
    setStatusFilter('All');
  };

  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-[#DFD6C7] flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-[#70262D]">
            Visual Proof Traceability · {activeCase.reference}
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#231A16] mt-1">
            Evidence Mind Map &amp; Proof Mapping
          </h1>
          <p className="text-xs text-[#3A302A] mt-1 max-w-2xl">
            Explore how legal issues, party positions, extracted facts, and primary exhibits branch from the core dispute, with strict verification labels.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-mono tabular-nums text-[#6B5F56]">
            {filteredFacts.length} of {caseFacts.length} assertions
          </span>

          <div className="inline-flex items-center p-0.5 bg-[#EFE9DF] border border-[#DFD6C7] rounded-sm text-xs">
            <button
              type="button"
              onClick={() => setViewMode('mindmap')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm font-medium transition-colors cursor-pointer ${
                viewMode === 'mindmap'
                  ? 'bg-[#231A16] text-white'
                  : 'text-[#6B5F56] hover:text-[#231A16]'
              }`}
            >
              <GitFork className="w-3.5 h-3.5" />
              <span>Mind Map</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('chains')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm font-medium transition-colors cursor-pointer ${
                viewMode === 'chains'
                  ? 'bg-[#231A16] text-white'
                  : 'text-[#6B5F56] hover:text-[#231A16]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Proof Chains</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-[#DFD6C7] rounded-sm p-4 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#231A16]">
            <Filter className="w-3.5 h-3.5 text-[#70262D]" />
            <span>Filter Mind Map &amp; Evidentiary Chains</span>
          </span>
          <button
            type="button"
            onClick={resetFilters}
            className="text-[11px] text-[#70262D] font-medium hover:underline cursor-pointer"
          >
            Reset Filters
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <select
            value={partyFilter}
            onChange={(e) => setPartyFilter(e.target.value as 'All' | PartyRole)}
            aria-label="Filter by party"
            className="bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm px-3 py-2 text-[#231A16]"
          >
            <option value="All">All Parties</option>
            <option value="Claimant">Claimant</option>
            <option value="Respondent">Respondent</option>
            <option value="Joint">Joint</option>
            <option value="Tribunal">Tribunal</option>
          </select>

          <select
            value={docFilter}
            onChange={(e) => setDocFilter(e.target.value)}
            aria-label="Filter by document"
            className="bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm px-3 py-2 text-[#231A16]"
          >
            <option value="All">All Documents</option>
            {caseDocs.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>

          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label="Filter by date"
            className="bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm px-3 py-2 text-[#231A16] font-mono"
          >
            <option value="All">All Dates</option>
            {uniqueDates.map((dt) => (
              <option key={dt} value={dt}>
                {dt}
              </option>
            ))}
          </select>

          <select
            value={issueFilter}
            onChange={(e) => setIssueFilter(e.target.value)}
            aria-label="Filter by legal issue"
            className="bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm px-3 py-2 text-[#231A16]"
          >
            <option value="All">All Legal Issues</option>
            {caseIssues.map((iss) => (
              <option key={iss.id} value={iss.id}>
                {iss.code}: {iss.title}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'All' | VerificationStatus)
            }
            aria-label="Filter by verification status"
            className="bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm px-3 py-2 text-[#231A16]"
          >
            <option value="All">All Verification Statuses</option>
            <option value="Source verified">Source verified</option>
            <option value="Partially supported">Partially supported</option>
            <option value="Requires verification">Requires verification</option>
            <option value="Conflicting evidence">Conflicting evidence</option>
          </select>
        </div>
      </div>

      {/* Mind Map or Relationship Chain View */}
      {viewMode === 'mindmap' ? (
        <EvidenceMindMap
          activeCase={activeCase}
          issues={caseIssues}
          facts={filteredFacts}
          contradictions={caseContradictions}
          onOpenDocument={onOpenDocument}
        />
      ) : (
        <div className="space-y-3">
          {filteredLinks.length === 0 ? (
            <div className="bg-white border border-[#DFD6C7] rounded-sm p-8 text-center text-xs text-[#6B5F56]">
              No evidentiary links match the selected filters.
            </div>
          ) : (
            filteredLinks.map((link) => (
              <article
                key={link.id}
                className="bg-white border border-[#DFD6C7] rounded-sm p-5"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch text-xs">
                  {/* 1. Legal Issue */}
                  <div className="lg:col-span-2 p-3 bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm flex flex-col justify-between">
                    <div>
                      <div className="text-[10px] font-mono text-[#70262D] font-semibold">
                        1. LEGAL ISSUE · {link.issueCode}
                      </div>
                      <div className="font-semibold text-[#231A16] mt-1 leading-snug">
                        {link.issueTitle}
                      </div>
                    </div>
                    <div className="hidden lg:flex justify-end pt-2 text-[#6B5F56]">
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </div>

                  {/* 2. Party's Argument */}
                  <div className="lg:col-span-3 p-3 bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm flex flex-col justify-between">
                    <div>
                      <div className="text-[10px] font-mono text-[#6B5F56] font-semibold">
                        2. PARTY&apos;S ARGUMENT ({link.party.toUpperCase()})
                      </div>
                      <p className="text-[#3A302A] mt-1 leading-relaxed">
                        {link.partyArgument}
                      </p>
                    </div>
                    <div className="hidden lg:flex justify-end pt-2 text-[#6B5F56]">
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </div>

                  {/* 3. Supporting Document */}
                  <div className="lg:col-span-2 p-3 bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm flex flex-col justify-between">
                    <div>
                      <div className="text-[10px] font-mono text-[#6B5F56] font-semibold">
                        3. SUPPORTING DOCUMENT
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenDocument(
                            link.documentId,
                            link.pageNumber,
                            link.quote
                          )
                        }
                        className="text-left font-semibold text-[#231A16] hover:text-[#70262D] mt-1 inline-flex items-start gap-1.5 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 text-[#70262D] shrink-0 mt-0.5" />
                        <span>{link.documentTitle}</span>
                      </button>
                      <div className="font-mono tabular-nums text-[11px] text-[#6B5F56] mt-1">
                        p. {link.pageNumber} · {link.date}
                      </div>
                    </div>
                  </div>

                  {/* 4. Extracted Evidence */}
                  <div className="lg:col-span-3 p-3 bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm">
                    <div className="text-[10px] font-mono text-[#6B5F56] font-semibold">
                      4. EXTRACTED EVIDENCE
                    </div>
                    <p className="text-[#231A16] font-medium mt-1 leading-relaxed">
                      {link.extractedEvidence}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenDocument(
                          link.documentId,
                          link.pageNumber,
                          link.quote
                        )
                      }
                      className="mt-1.5 text-left font-serif italic text-[11px] text-[#3A302A] hover:text-[#70262D] underline decoration-[#DFD6C7] cursor-pointer"
                    >
                      &ldquo;{link.quote.slice(0, 110)}...&rdquo;
                    </button>
                  </div>

                  {/* 5. Verification Status */}
                  <div className="lg:col-span-2 p-3 bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm flex flex-col justify-center items-start">
                    <div className="text-[10px] font-mono text-[#6B5F56] font-semibold mb-1.5">
                      5. VERIFICATION STATUS
                    </div>
                    <VerificationLabel status={link.verificationStatus} />
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      )}
    </div>
  );
}
