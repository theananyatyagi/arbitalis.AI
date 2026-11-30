import { BookOpen, Cpu, FileCheck2, ShieldCheck } from 'lucide-react';

interface AboutArbitalisViewProps {
  onStartDemo: () => void;
  onOpenDocuments: () => void;
}

export function AboutArbitalisView({
  onStartDemo,
  onOpenDocuments,
}: AboutArbitalisViewProps) {
  return (
    <div className="space-y-8 max-w-4xl">
      <div className="pb-5 border-b border-[#DFD6C7] space-y-2">
        <div className="text-xs font-semibold text-[#70262D]">
          About Arbitalis AI
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-[#231A16]">
          Verifiable Legal Intelligence Under Human Supervision
        </h1>
        <p className="text-sm text-[#3A302A] leading-relaxed">
          Arbitalis AI is designed for commercial arbitration, construction disputes, and complex contractual litigation. Rather than generating ungrounded summaries, it coordinates specialised reasoning agents under strict source-verification and anti-fabrication safeguards.
        </p>
      </div>

      {/* Multi-Agent Architecture */}
      <section className="bg-white border border-[#DFD6C7] rounded-sm p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#231A16]">
          <Cpu className="w-4 h-4 text-[#70262D]" />
          <span>ARIA &amp; Four Specialist Agents</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm">
            <div className="font-semibold text-[#231A16]">
              1. Legal Research Agent
            </div>
            <p className="text-[#3A302A] mt-1 leading-relaxed">
              Identifies applicable Indian statutes, contractual provisions, and legal principles, strictly classifying whether each authority is retrieved and checked, mentioned in an uploaded document, or suggested research requiring counsel verification.
            </p>
          </div>
          <div className="p-4 bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm">
            <div className="font-semibold text-[#231A16]">
              2. Evidence Intelligence Agent
            </div>
            <p className="text-[#3A302A] mt-1 leading-relaxed">
              Builds structured factual chronologies, links factual assertions to specific exhibits and page numbers, and distinguishes verified documentary records from missing proof.
            </p>
          </div>
          <div className="p-4 bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm">
            <div className="font-semibold text-[#231A16]">
              3. Adversarial Analysis Agent
            </div>
            <p className="text-[#3A302A] mt-1 leading-relaxed">
              Compares Claimant and Respondent arguments side-by-side, detects contradictions between pleadings and primary contemporaneous records, and surfaces factual vulnerabilities.
            </p>
          </div>
          <div className="p-4 bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm">
            <div className="font-semibold text-[#231A16]">
              4. Verification Agent
            </div>
            <p className="text-[#3A302A] mt-1 leading-relaxed">
              Audits every extracted assertion against source passages and applies transparent verification labels: Source verified, Partially supported, Requires verification, or Conflicting evidence.
            </p>
          </div>
        </div>
      </section>

      {/* Epistemic Discipline */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
        <div className="bg-white border border-[#DFD6C7] rounded-sm p-6 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#231A16]">
            <FileCheck2 className="w-4 h-4 text-[#70262D]" />
            <span>Epistemic Distinction Standard</span>
          </div>
          <p className="text-[#3A302A] leading-relaxed">
            Every finding clearly identifies whether a statement represents a primary <strong>Document Provision</strong>, an <strong>Extracted Factual Assertion</strong>, structured <strong>Legal Analysis</strong>, or an <strong>AI-Generated Inference</strong> requiring practitioner review.
          </p>
        </div>

        <div className="bg-white border border-[#DFD6C7] rounded-sm p-6 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#231A16]">
            <ShieldCheck className="w-4 h-4 text-[#70262D]" />
            <span>Anti-Fabrication &amp; Human Governance</span>
          </div>
          <p className="text-[#3A302A] leading-relaxed">
            Arbitalis AI does not invent legal precedents, case citations, quotes, or page numbers, and avoids artificial numerical predictions of legal outcomes. All generated intelligence reports include mandatory human supervision notices.
          </p>
        </div>
      </section>

      <div className="bg-[#231A16] text-white rounded-sm p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <BookOpen className="w-5 h-5 text-[#D99DA3] shrink-0 mt-0.5" />
          <div className="text-xs space-y-0.5">
            <div className="font-semibold text-sm">
              Ready to inspect the platform?
            </div>
            <div className="text-[#C7BBB0]">
              Walk through the 5-step arbitration demonstration or upload your own legal documents.
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <button
            type="button"
            onClick={onStartDemo}
            className="px-4 py-2 bg-[#70262D] hover:bg-[#581D23] text-white text-xs font-semibold rounded-sm cursor-pointer"
          >
            Explore Guided Demo
          </button>
          <button
            type="button"
            onClick={onOpenDocuments}
            className="px-4 py-2 border border-[#5B4D45] hover:border-[#D99DA3] text-white text-xs font-medium rounded-sm cursor-pointer"
          >
            Upload Document
          </button>
        </div>
      </div>
    </div>
  );
}
