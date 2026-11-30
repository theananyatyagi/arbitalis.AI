import {
  ChevronDown,
  ChevronRight,
  FileText,
  Maximize2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  CaseRecord,
  ContradictionItem,
  DisputeIssueNode,
  ExtractedFact,
  VerificationStatus,
} from '../types/arbitalis';
import { VerificationLabel } from './StatusBadge';

interface EvidenceMindMapProps {
  activeCase: CaseRecord;
  issues: DisputeIssueNode[];
  facts: ExtractedFact[];
  contradictions: ContradictionItem[];
  onOpenDocument: (docId: string, pageNumber?: number, highlight?: string) => void;
}

interface PositionedBranch {
  issue: DisputeIssueNode;
  side: 'left' | 'right';
  issueX: number;
  issueY: number;
  leaves: Array<{
    fact: ExtractedFact;
    x: number;
    y: number;
    hasContradiction: boolean;
  }>;
}

const CANVAS_WIDTH = 1360;
const HUB_WIDTH = 240;
const HUB_HEIGHT = 94;
const ISSUE_WIDTH = 228;
const ISSUE_HEIGHT = 82;
const LEAF_WIDTH = 264;
const LEAF_HEIGHT = 96;
const LEAF_STEP_Y = 112;
const ISSUE_GAP_Y = 36;

export function EvidenceMindMap({
  activeCase,
  issues,
  facts,
  contradictions,
  onOpenDocument,
}: EvidenceMindMapProps) {
  const [zoom, setZoom] = useState(1);
  const [collapsedIssueIds, setCollapsedIssueIds] = useState<Record<string, boolean>>({});
  const [selectedFactId, setSelectedFactId] = useState<string | null>(
    facts[0]?.id || null
  );
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);

  const toggleIssueCollapse = (issueId: string) => {
    setCollapsedIssueIds((prev) => ({
      ...prev,
      [issueId]: !prev[issueId],
    }));
  };

  const layout = useMemo(() => {
    // Group facts by issueId
    const visibleIssues = issues.filter((iss) =>
      facts.some((f) => f.issueId === iss.id)
    );
    const activeIssues = visibleIssues.length > 0 ? visibleIssues : issues.slice(0, 1);

    // Split issues balanced across left and right wings of the central hub
    const leftIssues: DisputeIssueNode[] = [];
    const rightIssues: DisputeIssueNode[] = [];
    activeIssues.forEach((iss, idx) => {
      if (idx % 2 === 0) leftIssues.push(iss);
      else rightIssues.push(iss);
    });

    const buildWing = (
      wingIssues: DisputeIssueNode[],
      side: 'left' | 'right'
    ): { branches: PositionedBranch[]; totalHeight: number } => {
      let cursorY = 32;
      const branches: PositionedBranch[] = [];

      for (const issue of wingIssues) {
        const issueFacts = facts.filter((f) => f.issueId === issue.id);
        const isCollapsed = Boolean(collapsedIssueIds[issue.id]);
        const visibleFacts = isCollapsed ? [] : issueFacts;

        const blockHeight = Math.max(
          ISSUE_HEIGHT,
          visibleFacts.length * LEAF_STEP_Y - (visibleFacts.length > 0 ? 16 : 0)
        );
        const issueY = cursorY + blockHeight / 2 - ISSUE_HEIGHT / 2;

        const leaves = visibleFacts.map((fact, idx) => {
          const hasContradiction =
            fact.verificationStatus === 'Conflicting evidence' ||
            contradictions.some((c) => c.issueId === issue.id && c.party === fact.party);
          return {
            fact,
            x: side === 'left' ? 24 : CANVAS_WIDTH - LEAF_WIDTH - 24,
            y: cursorY + idx * LEAF_STEP_Y,
            hasContradiction,
          };
        });

        branches.push({
          issue,
          side,
          issueX: side === 'left' ? 320 : CANVAS_WIDTH - ISSUE_WIDTH - 320,
          issueY,
          leaves,
        });

        cursorY += blockHeight + ISSUE_GAP_Y;
      }

      return {
        branches,
        totalHeight: Math.max(360, cursorY + 12),
      };
    };

    const leftWing = buildWing(leftIssues, 'left');
    const rightWing = buildWing(rightIssues, 'right');
    const totalHeight = Math.max(leftWing.totalHeight, rightWing.totalHeight, 420);

    // Vertically center the shorter wing
    const shiftWing = (wing: { branches: PositionedBranch[]; totalHeight: number }) => {
      const offset = (totalHeight - wing.totalHeight) / 2;
      if (offset <= 0) return wing.branches;
      return wing.branches.map((b) => ({
        ...b,
        issueY: b.issueY + offset,
        leaves: b.leaves.map((l) => ({ ...l, y: l.y + offset })),
      }));
    };

    const branches = [...shiftWing(leftWing), ...shiftWing(rightWing)];
    const hubX = CANVAS_WIDTH / 2 - HUB_WIDTH / 2;
    const hubY = totalHeight / 2 - HUB_HEIGHT / 2;

    return { branches, totalHeight, hubX, hubY };
  }, [issues, facts, contradictions, collapsedIssueIds]);

  const selectedFact =
    facts.find((f) => f.id === selectedFactId) || facts[0] || null;
  const selectedIssue =
    issues.find((i) => i.id === (selectedIssueId || selectedFact?.issueId)) ||
    issues[0] ||
    null;

  const statusEdgeStroke = (status: VerificationStatus, highlighted: boolean) => {
    if (highlighted) return '#70262D';
    if (status === 'Conflicting evidence') return '#A1464F';
    if (status === 'Source verified') return '#4E7A65';
    return '#C8BBA9';
  };

  if (facts.length === 0) {
    return (
      <div className="bg-white border border-[#DFD6C7] rounded-sm p-8 text-center text-xs text-[#6B5F56]">
        No evidence nodes match the current filters. Adjust filters to inspect the mind map.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Mind Map Toolbar */}
      <div className="bg-white border border-[#DFD6C7] rounded-sm px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4 text-[#3A302A]">
          <span className="font-semibold text-[#231A16]">
            Interactive Evidence Mind Map
          </span>
          <span className="text-[#6B5F56]">
            Click any issue node to expand/collapse branches, or click any evidence node to inspect source passages.
          </span>
        </div>

        <div className="flex items-center gap-1.5 font-mono tabular-nums">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.1).toFixed(2))))}
            className="p-1.5 border border-[#DFD6C7] rounded-sm hover:bg-[#FBF9F5] text-[#231A16] cursor-pointer"
            aria-label="Zoom out mind map"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="px-2 text-[11px] text-[#6B5F56]">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.3, Number((z + 0.1).toFixed(2))))}
            className="p-1.5 border border-[#DFD6C7] rounded-sm hover:bg-[#FBF9F5] text-[#231A16] cursor-pointer"
            aria-label="Zoom in mind map"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setCollapsedIssueIds({});
            }}
            className="ml-1 inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#DFD6C7] rounded-sm hover:bg-[#FBF9F5] text-[11px] text-[#231A16] cursor-pointer"
          >
            <Maximize2 className="w-3 h-3" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Mind Map Canvas */}
      <div className="bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm overflow-auto">
        <div
          className="relative origin-top-left transition-transform duration-150"
          style={{
            width: `${CANVAS_WIDTH}px`,
            height: `${layout.totalHeight}px`,
            transform: `scale(${zoom})`,
            backgroundImage:
              'radial-gradient(#D9CFC0 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
        >
          {/* SVG Cubic Bezier Connectors */}
          <svg
            width={CANVAS_WIDTH}
            height={layout.totalHeight}
            className="absolute inset-0 pointer-events-none"
            aria-hidden="true"
          >
            {layout.branches.map((branch) => {
              const hubStartX =
                branch.side === 'left'
                  ? layout.hubX
                  : layout.hubX + HUB_WIDTH;
              const hubStartY = layout.hubY + HUB_HEIGHT / 2;
              const issueTargetX =
                branch.side === 'left'
                  ? branch.issueX + ISSUE_WIDTH
                  : branch.issueX;
              const issueTargetY = branch.issueY + ISSUE_HEIGHT / 2;
              const midX = (hubStartX + issueTargetX) / 2;
              const issueActive =
                selectedIssue?.id === branch.issue.id ||
                branch.leaves.some((l) => l.fact.id === selectedFact?.id);

              return (
                <g key={branch.issue.id}>
                  {/* Hub -> Issue Curve */}
                  <path
                    d={`M ${hubStartX} ${hubStartY} C ${midX} ${hubStartY}, ${midX} ${issueTargetY}, ${issueTargetX} ${issueTargetY}`}
                    fill="none"
                    stroke={issueActive ? '#70262D' : '#8D8074'}
                    strokeWidth={issueActive ? 2.2 : 1.5}
                  />

                  {/* Issue -> Evidence Leaf Curves */}
                  {branch.leaves.map((leaf) => {
                    const startX =
                      branch.side === 'left'
                        ? branch.issueX
                        : branch.issueX + ISSUE_WIDTH;
                    const startY = branch.issueY + ISSUE_HEIGHT / 2;
                    const endX =
                      branch.side === 'left'
                        ? leaf.x + LEAF_WIDTH
                        : leaf.x;
                    const endY = leaf.y + LEAF_HEIGHT / 2;
                    const cX = (startX + endX) / 2;
                    const isLeafActive = selectedFact?.id === leaf.fact.id;

                    return (
                      <path
                        key={leaf.fact.id}
                        d={`M ${startX} ${startY} C ${cX} ${startY}, ${cX} ${endY}, ${endX} ${endY}`}
                        fill="none"
                        stroke={statusEdgeStroke(
                          leaf.fact.verificationStatus,
                          isLeafActive
                        )}
                        strokeWidth={isLeafActive ? 2.2 : 1.4}
                      />
                    );
                  })}
                </g>
              );
            })}
          </svg>

          {/* Central Dispute Hub Node */}
          <div
            style={{
              left: `${layout.hubX}px`,
              top: `${layout.hubY}px`,
              width: `${HUB_WIDTH}px`,
              height: `${HUB_HEIGHT}px`,
            }}
            className="absolute bg-[#231A16] text-white border border-[#70262D] rounded-sm p-3.5 flex flex-col justify-between shadow-sm"
          >
            <div className="text-[10px] font-mono text-[#D99DA3] tracking-wider">
              CORE DISPUTE · {activeCase.reference}
            </div>
            <div className="text-xs font-semibold leading-snug line-clamp-2">
              {activeCase.title}
            </div>
            <div className="text-[10px] font-mono text-[#C7BBB0]">
              {facts.length} evidence nodes · {issues.length} issues
            </div>
          </div>

          {/* Legal Issue Nodes & Evidence Leaf Nodes */}
          {layout.branches.map((branch) => {
            const isCollapsed = Boolean(collapsedIssueIds[branch.issue.id]);
            const totalIssueFacts = facts.filter(
              (f) => f.issueId === branch.issue.id
            ).length;
            const isIssueSelected = selectedIssue?.id === branch.issue.id;

            return (
              <div key={branch.issue.id}>
                {/* Issue Node */}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedIssueId(branch.issue.id);
                    toggleIssueCollapse(branch.issue.id);
                  }}
                  style={{
                    left: `${branch.issueX}px`,
                    top: `${branch.issueY}px`,
                    width: `${ISSUE_WIDTH}px`,
                    height: `${ISSUE_HEIGHT}px`,
                  }}
                  className={`absolute text-left p-3 rounded-sm border transition-colors cursor-pointer flex flex-col justify-between ${
                    isIssueSelected
                      ? 'bg-[#70262D] border-[#581D23] text-white'
                      : 'bg-white border-[#231A16] text-[#231A16] hover:bg-[#F7F3EC]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span
                      className={
                        isIssueSelected ? 'text-[#F7F3EC]' : 'text-[#70262D] font-semibold'
                      }
                    >
                      {branch.issue.code} ({totalIssueFacts})
                    </span>
                    {isCollapsed ? (
                      <ChevronRight className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </div>
                  <div className="text-xs font-semibold leading-snug line-clamp-2">
                    {branch.issue.title}
                  </div>
                </button>

                {/* Evidence Leaf Nodes */}
                {branch.leaves.map((leaf) => {
                  const isSelected = selectedFact?.id === leaf.fact.id;
                  return (
                    <button
                      key={leaf.fact.id}
                      type="button"
                      onClick={() => {
                        setSelectedFactId(leaf.fact.id);
                        setSelectedIssueId(branch.issue.id);
                      }}
                      style={{
                        left: `${leaf.x}px`,
                        top: `${leaf.y}px`,
                        width: `${LEAF_WIDTH}px`,
                        height: `${LEAF_HEIGHT}px`,
                      }}
                      className={`absolute text-left p-3 rounded-sm border transition-colors cursor-pointer flex flex-col justify-between ${
                        isSelected
                          ? 'bg-white border-[#70262D] ring-1 ring-[#70262D]'
                          : 'bg-white border-[#DFD6C7] hover:border-[#231A16]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-[#6B5F56]">
                        <span className="truncate">
                          {leaf.fact.date} · {leaf.fact.party}
                        </span>
                        <span className="text-[#70262D] font-semibold shrink-0">
                          p. {leaf.fact.pageNumber}
                        </span>
                      </div>

                      <div className="text-[11px] font-semibold text-[#231A16] leading-snug line-clamp-2">
                        {leaf.fact.eventTitle}
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <VerificationLabel status={leaf.fact.verificationStatus} />
                      </div>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Mind-Map Node Inspector */}
      {selectedFact && (
        <div className="bg-white border border-[#DFD6C7] rounded-sm p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start text-xs">
          <div className="lg:col-span-5 space-y-2">
            <div className="text-[10px] font-mono font-semibold text-[#70262D]">
              SELECTED EVIDENCE NODE · {selectedIssue?.code || 'EVIDENCE'} ·{' '}
              {selectedFact.party.toUpperCase()}
            </div>
            <h3 className="text-sm font-semibold text-[#231A16]">
              {selectedFact.eventTitle}
            </h3>
            <p className="text-[#3A302A] leading-relaxed">
              {selectedFact.description}
            </p>
            <div className="pt-1">
              <VerificationLabel status={selectedFact.verificationStatus} />
            </div>
          </div>

          <div className="lg:col-span-4 space-y-1.5">
            <div className="text-[10px] font-mono font-semibold text-[#6B5F56]">
              PARTY POSITION ({selectedFact.party.toUpperCase()})
            </div>
            <p className="text-[#3A302A] leading-relaxed bg-[#FBF9F5] border border-[#DFD6C7] p-3 rounded-sm">
              {selectedFact.party === 'Respondent'
                ? selectedIssue?.respondentArgument
                : selectedIssue?.claimantArgument}
            </p>
          </div>

          <div className="lg:col-span-3 space-y-2">
            <div className="text-[10px] font-mono font-semibold text-[#6B5F56]">
              PRIMARY RECORD SOURCE
            </div>
            <button
              type="button"
              onClick={() =>
                onOpenDocument(
                  selectedFact.documentId,
                  selectedFact.pageNumber,
                  selectedFact.quote
                )
              }
              className="w-full text-left p-3 bg-[#FBF9F5] hover:bg-[#F7F3EC] border border-[#DFD6C7] hover:border-[#70262D] rounded-sm transition-colors cursor-pointer space-y-1.5"
            >
              <div className="flex items-center gap-1.5 font-semibold text-[#231A16]">
                <FileText className="w-3.5 h-3.5 text-[#70262D] shrink-0" />
                <span className="truncate">{selectedFact.documentTitle}</span>
              </div>
              <div className="font-mono text-[11px] text-[#70262D] font-medium">
                Open Page {selectedFact.pageNumber} &amp; Highlight Quote
              </div>
              <p className="font-serif italic text-[11px] text-[#3A302A] line-clamp-2">
                &ldquo;{selectedFact.quote}&rdquo;
              </p>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
