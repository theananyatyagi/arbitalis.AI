import { AlertCircle, Loader2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AboutArbitalisView } from './components/AboutArbitalisView';
import { AriaIntelligenceView } from './components/AriaIntelligenceView';
import { DocumentIntelligenceView } from './components/DocumentIntelligenceView';
import { DocumentViewerDrawer } from './components/DocumentViewerDrawer';
import { EvidenceMappingView } from './components/EvidenceMappingView';
import { GuidedDemoView } from './components/GuidedDemoView';
import { HeaderNav, type NavSection } from './components/HeaderNav';
import { HomeLandingView } from './components/HomeLandingView';
import { LegalResearchView } from './components/LegalResearchView';
import { SettingsView } from './components/SettingsView';
import type {
  AppSettings,
  DatabaseState,
  DocumentAnalysisOption,
  ExecutionMode,
  LiveDocumentAnalysisResult,
  OrchestrationRun,
} from './types/arbitalis';

async function safeParseJson<T>(
  res: Response,
  fallbackMessage: string
): Promise<T> {
  const raw = await res.text();
  const trimmed = raw.trim();
  if (!trimmed) {
    if (!res.ok) {
      throw new Error(`${fallbackMessage} (HTTP ${res.status})`);
    }
    return {} as T;
  }
  if (trimmed.startsWith('<')) {
    if (res.status === 413) {
      throw new Error(
        'Upload exceeded the server request size limit. Try uploading a smaller file (under 10 MB) or fewer files at once.'
      );
    }
    throw new Error(
      `${fallbackMessage}: server returned an HTML page (HTTP ${res.status}). If the server was restarting, please retry in a moment.`
    );
  }
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    throw new Error(`${fallbackMessage} (HTTP ${res.status})`);
  }
}

export default function App() {
  const [db, setDb] = useState<DatabaseState | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [isOrchestrating, setIsOrchestrating] = useState(false);

  const [viewerDocId, setViewerDocId] = useState<string | null>(null);
  const [viewerPage, setViewerPage] = useState<number>(1);
  const [viewerHighlight, setViewerHighlight] = useState<string | undefined>(
    undefined
  );

  const fetchState = useCallback(async () => {
    try {
      setLoadError(null);
      const res = await fetch('/api/state');
      const data = await safeParseJson<DatabaseState & { error?: string }>(
        res,
        'Unable to load workspace state'
      );
      if (!res.ok) {
        throw new Error(data.error || `Server returned HTTP ${res.status}`);
      }
      setDb(data);
    } catch (err: unknown) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Unable to connect to Arbitalis AI server.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  const activeCase = db?.cases[0];

  const handleOpenDocument = (
    docId: string,
    pageNumber = 1,
    highlight?: string
  ) => {
    setViewerDocId(docId);
    setViewerPage(pageNumber);
    setViewerHighlight(highlight);
  };

  const handleRunAria = async (
    instruction: string,
    mode?: ExecutionMode,
    corpusScope: 'demo_case' | 'live_uploads' = 'demo_case'
  ) => {
    if (!activeCase) return;
    setIsOrchestrating(true);
    try {
      const response = await fetch(
        `/api/cases/${encodeURIComponent(activeCase.id)}/orchestrate`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            instruction,
            mode: mode || db?.settings.preferredMode,
            corpusScope,
            stream: true,
          }),
        }
      );

      if (!response.ok || !response.body) {
        const errPayload = await response.json().catch(() => ({}));
        throw new Error(
          errPayload.error || `Orchestration failed (${response.status})`
        );
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let finalRun: OrchestrationRun | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const chunk of lines) {
          const dataLine = chunk
            .split('\n')
            .find((l) => l.startsWith('data: '));
          if (!dataLine) continue;
          const payload = JSON.parse(dataLine.slice(6));

          if (payload.type === 'progress') {
            setDb((prev) => {
              if (!prev) return prev;
              const existingRunIdx = prev.runs.findIndex(
                (r) => r.id === payload.run.id
              );
              const nextRuns =
                existingRunIdx >= 0
                  ? prev.runs.map((r, i) =>
                      i === existingRunIdx ? payload.run : r
                    )
                  : [payload.run, ...prev.runs];

              return {
                ...prev,
                runs: nextRuns,
                agentsByCase: {
                  ...prev.agentsByCase,
                  [activeCase.id]: payload.agents,
                },
              };
            });
          } else if (payload.type === 'complete') {
            finalRun = payload.run as OrchestrationRun;
            if (payload.state) {
              setDb(payload.state as DatabaseState);
            }
          }
        }
      }

      if (finalRun && finalRun.status === 'Failed') {
        throw new Error(finalRun.error || 'Agent orchestration failed.');
      }
    } finally {
      setIsOrchestrating(false);
    }
  };

  const handleUploadFiles = async (files: FileList | File[]) => {
    const formData = new FormData();
    Array.from(files).forEach((f) => formData.append('files', f));
    const res = await fetch('/api/document-intelligence/upload', {
      method: 'POST',
      body: formData,
    });
    const data = await safeParseJson<{ state?: DatabaseState; error?: string }>(
      res,
      'Failed to upload documents'
    );
    if (!res.ok || !data.state) {
      throw new Error(data.error || 'Failed to upload documents.');
    }
    setDb(data.state);
  };

  const handleDeleteUpload = async (docId: string) => {
    const res = await fetch(
      `/api/document-intelligence/uploads/${encodeURIComponent(docId)}`,
      { method: 'DELETE' }
    );
    const data = await safeParseJson<{ state?: DatabaseState; error?: string }>(
      res,
      'Failed to remove uploaded document'
    );
    if (!res.ok || !data.state) {
      throw new Error(data.error || 'Failed to remove uploaded document.');
    }
    setDb(data.state);
  };

  const handleAnalyzeDocuments = async (
    documentIds: string[],
    analysisOption: DocumentAnalysisOption,
    mode?: ExecutionMode
  ): Promise<LiveDocumentAnalysisResult> => {
    const res = await fetch('/api/document-intelligence/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        documentIds,
        analysisOption,
        mode: mode || db?.settings.preferredMode,
      }),
    });
    const data = await safeParseJson<{
      state?: DatabaseState;
      analysis?: LiveDocumentAnalysisResult;
      error?: string;
    }>(res, 'Document analysis failed');
    if (!res.ok || !data.state || !data.analysis) {
      throw new Error(data.error || 'Document analysis failed.');
    }
    setDb(data.state);
    return data.analysis;
  };

  const handleUpdateSettings = async (patch: Partial<AppSettings>) => {
    const res = await fetch('/api/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const data = await safeParseJson<{ state?: DatabaseState; error?: string }>(
      res,
      'Failed to update settings'
    );
    if (!res.ok || !data.state) {
      throw new Error(data.error || 'Failed to update settings.');
    }
    setDb(data.state);
  };

  const handleResetDemo = async () => {
    const res = await fetch('/api/reset-demo', { method: 'POST' });
    if (res.ok) {
      const data = await safeParseJson<{ state?: DatabaseState }>(
        res,
        'Failed to reset demo'
      );
      if (data.state) setDb(data.state);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F3EC] flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm text-[#231A16]">
          <Loader2 className="w-5 h-5 animate-spin text-[#70262D]" />
          <span className="font-medium">Initialising Arbitalis AI...</span>
        </div>
      </div>
    );
  }

  if (loadError || !db) {
    return (
      <div className="min-h-screen bg-[#F7F3EC] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#DFD6C7] rounded-md p-6 space-y-3 text-xs">
          <div className="flex items-center gap-2 text-[#70262D] font-semibold">
            <AlertCircle className="w-4 h-4" />
            <span>Workspace Connection Error</span>
          </div>
          <p className="text-[#3A302A]">
            {loadError || 'Unable to load workspace state.'}
          </p>
          <button
            type="button"
            onClick={fetchState}
            className="px-4 py-2 bg-[#231A16] text-white rounded-sm font-medium cursor-pointer"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  const viewerDoc = viewerDocId
    ? db.documents.find((d) => d.id === viewerDocId) ||
      db.liveUploads.find((d) => d.id === viewerDocId) ||
      null
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F3EC] text-[#231A16]">
      <HeaderNav
        activeSection={activeSection}
        onNavigate={setActiveSection}
        executionMode={db.settings.preferredMode}
      />

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeSection === 'home' && (
          <HomeLandingView onNavigate={setActiveSection} />
        )}

        {activeSection === 'guided-demo' && (
          <GuidedDemoView
            db={db}
            activeCase={activeCase}
            isOrchestrating={isOrchestrating}
            onRunAria={handleRunAria}
            onOpenDocument={handleOpenDocument}
          />
        )}

        {activeSection === 'aria' && (
          <AriaIntelligenceView
            db={db}
            activeCase={activeCase}
            isOrchestrating={isOrchestrating}
            onRunAria={handleRunAria}
            onOpenDocument={handleOpenDocument}
            onNavigateToDocuments={() => setActiveSection('documents')}
          />
        )}

        {activeSection === 'documents' && (
          <DocumentIntelligenceView
            db={db}
            onUploadFiles={handleUploadFiles}
            onDeleteUpload={handleDeleteUpload}
            onAnalyzeDocuments={handleAnalyzeDocuments}
            onOpenDocument={handleOpenDocument}
          />
        )}

        {activeSection === 'evidence-map' && (
          <EvidenceMappingView
            db={db}
            activeCase={activeCase}
            onOpenDocument={handleOpenDocument}
          />
        )}

        {activeSection === 'legal-research' && (
          <LegalResearchView
            db={db}
            activeCase={activeCase}
            isOrchestrating={isOrchestrating}
            onRunAria={handleRunAria}
          />
        )}

        {activeSection === 'about' && (
          <AboutArbitalisView
            onStartDemo={() => setActiveSection('guided-demo')}
            onOpenDocuments={() => setActiveSection('documents')}
          />
        )}

        {activeSection === 'settings' && (
          <SettingsView
            settings={db.settings}
            onUpdateSettings={handleUpdateSettings}
            onResetDemo={handleResetDemo}
          />
        )}
      </main>

      <footer className="border-t border-[#DFD6C7] bg-[#F7F3EC]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#6B5F56]">
          <span>
            arbitalis.ai · Intelligence Beyond Legal Research
          </span>
          <span>
            Human Supervision Required · Not Legal Advice or a Binding Award
          </span>
        </div>
      </footer>

      <DocumentViewerDrawer
        document={viewerDoc}
        initialPage={viewerPage}
        highlightText={viewerHighlight}
        onClose={() => setViewerDocId(null)}
      />
    </div>
  );
}
