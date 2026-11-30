import { ArrowRight, BookOpen, FileSearch, Scale, ShieldCheck, Upload } from 'lucide-react';
import { useState } from 'react';
import type { NavSection } from './HeaderNav';

interface HomeLandingViewProps {
  onNavigate: (section: NavSection) => void;
}

const SPECIALIST_NODES = [
  {
    id: 'legal_research',
    title: 'Legal Research Agent',
    icon: BookOpen,
    summary:
      'Maps contractual clauses, applicable statutes, and verifiable judicial principles without fabricating citations.',
  },
  {
    id: 'evidence_intelligence',
    title: 'Evidence Intelligence Agent',
    icon: FileSearch,
    summary:
      'Extracts dated factual assertions, admissions, and obligations linked directly to source document pages.',
  },
  {
    id: 'adversarial_analysis',
    title: 'Adversarial Analysis Agent',
    icon: Scale,
    summary:
      'Tests Claimant and Respondent arguments independently against primary correspondence to surface contradictions.',
  },
  {
    id: 'verification',
    title: 'Verification Agent',
    icon: ShieldCheck,
    summary:
      'Audits quotations, page numbers, and source completeness, flagging unverified claims and evidentiary gaps.',
  },
];

export function HomeLandingView({ onNavigate }: HomeLandingViewProps) {
  const [selectedNodeId, setSelectedNodeId] = useState<string>('legal_research');
  const activeNode =
    SPECIALIST_NODES.find((n) => n.id === selectedNodeId) || SPECIALIST_NODES[0];

  return (
    <div className="space-y-8">
      {/* Main Architectural Dossier Split (Distinctly Structured, Non-Conversational) */}
      <section className="bg-white border border-[#DFD6C7] rounded-sm overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Left 7 Cols: Value Proposition & Primary Actions */}
          <div className="lg:col-span-7 p-8 sm:p-12 flex flex-col justify-between space-y-8">
            <div className="space-y-5">
              <div className="text-xs font-semibold text-[#70262D] tracking-wide">
                Multi-Agent Legal Intelligence Platform
              </div>

              <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-[#231A16] leading-[1.12] text-balance max-w-xl">
                Legal Intelligence, Reimagined.
              </h1>

              <p className="text-base text-[#3A302A] leading-[1.7] max-w-xl">
                Arbitalis AI brings together specialised AI agents to investigate
                complex legal matters, analyse evidence, reason across documents
                and deliver verifiable legal intelligence.
              </p>
            </div>

            {/* CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('guided-demo')}
                className="inline-flex items-center gap-2 px-5 py-3 bg-[#70262D] hover:bg-[#581D23] text-white text-xs sm:text-sm font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Explore the Guided Demo</span>
                <ArrowRight className="w-4 h-4 text-[#F7F3EC]" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('documents')}
                className="inline-flex items-center gap-2 px-5 py-3 border border-[#231A16] bg-white hover:bg-[#F7F3EC] text-[#231A16] text-xs sm:text-sm font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="w-4 h-4 text-[#70262D]" />
                <span>Upload a Legal Document</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('aria')}
                className="px-3 py-2 text-xs sm:text-sm font-medium text-[#231A16] hover:text-[#70262D] underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore Platform
              </button>
            </div>
          </div>

          {/* Right 5 Cols: Deep Obsidian Architectural Panel (#231A16 + #70262D) */}
          <div className="lg:col-span-5 bg-[#231A16] text-[#F7F3EC] p-8 sm:p-10 flex flex-col justify-between border-t lg:border-t-0 lg:border-l border-[#3D312B]">
            <div className="space-y-1.5">
              <div className="text-[11px] font-mono text-[#D99DA3] tracking-wider">
                ORCHESTRATION ARCHITECTURE
              </div>
              <h2 className="text-lg font-semibold tracking-tight text-white">
                ARIA Central Intelligence
              </h2>
              <p className="text-xs text-[#C7BBB0] leading-relaxed">
                Decomposes complex legal directives across four specialist agents and consolidates traceable, human-reviewed outputs.
              </p>
            </div>

            {/* Interactive Hub & Spoke Diagram */}
            <div className="my-6 space-y-4">
              <div className="p-3.5 bg-[#1A1310] border border-[#70262D] rounded-sm text-center">
                <div className="text-xs font-semibold text-white">
                  ARIA Orchestrator
                </div>
                <div className="text-[11px] text-[#C7BBB0] mt-0.5">
                  Task Decomposition · Dependency Graph · Synthesis
                </div>
              </div>

              <div className="flex justify-center" aria-hidden="true">
                <svg width="180" height="24" viewBox="0 0 180 24" fill="none">
                  <path
                    d="M90 0V12M24 12H156M24 12V24M68 12V24M112 12V24M156 12V24"
                    stroke="#A64B53"
                    strokeOpacity="0.85"
                    strokeWidth="1.2"
                  />
                </svg>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {SPECIALIST_NODES.map((node) => {
                  const Icon = node.icon;
                  const active = node.id === selectedNodeId;
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => setSelectedNodeId(node.id)}
                      className={`p-3 rounded-sm border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#70262D] border-[#8E353E] text-white'
                          : 'bg-[#1A1310] border-[#3D312B] text-[#E6DDD1] hover:border-[#70262D]'
                      }`}
                    >
                      <Icon
                        className={`w-3.5 h-3.5 mb-1.5 ${
                          active ? 'text-[#F7F3EC]' : 'text-[#D99DA3]'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="text-[11px] font-medium leading-snug">
                        {node.title}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-[#3D312B] text-xs">
              <div className="font-medium text-[#E5B8BD]">{activeNode.title}</div>
              <p className="text-[#D6CCC0] text-[11px] mt-1 leading-relaxed">
                {activeNode.summary}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Three Key Product Pillars */}
      <section aria-label="Core Platform Pillars">
        <div className="grid grid-cols-1 md:grid-cols-3 bg-white border border-[#DFD6C7] rounded-sm divide-y md:divide-y-0 md:divide-x divide-[#DFD6C7]">
          <div className="p-6 space-y-2">
            <div className="text-[11px] font-mono text-[#70262D] font-semibold">01</div>
            <h3 className="text-base font-semibold text-[#231A16]">
              Collaborative Intelligence
            </h3>
            <p className="text-xs text-[#3A302A] leading-relaxed">
              Specialised legal research, evidence, adversarial, and verification agents collaborate under ARIA rather than relying on a single unverified prompt.
            </p>
          </div>

          <div className="p-6 space-y-2">
            <div className="text-[11px] font-mono text-[#70262D] font-semibold">02</div>
            <h3 className="text-base font-semibold text-[#231A16]">
              Evidence-Based Reasoning
            </h3>
            <p className="text-xs text-[#3A302A] leading-relaxed">
              Every factual assertion and contradiction is anchored to exact document titles, page numbers, and verbatim excerpts with zero citation fabrication.
            </p>
          </div>

          <div className="p-6 space-y-2">
            <div className="text-[11px] font-mono text-[#70262D] font-semibold">03</div>
            <h3 className="text-base font-semibold text-[#231A16]">
              Human-Supervised Decisions
            </h3>
            <p className="text-xs text-[#3A302A] leading-relaxed">
              Arbitalis AI distinguishes allegations from verified facts and frames AI-assisted work products strictly for independent human judgment.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
