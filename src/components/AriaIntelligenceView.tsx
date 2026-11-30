import {
  AlertCircle,
  AudioLines,
  BookmarkCheck,
  Cpu,
  ExternalLink,
  FileText,
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  Send,
  ShieldCheck,
  Square,
  Volume2,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AgentState,
  CaseDocument,
  CaseRecord,
  DatabaseState,
  EvidenceRef,
  ExecutionMode,
  OrchestrationRun,
} from '../types/arbitalis';
import { tokenizeTextWithCitations } from '../utils/citationParser';
import { AgentStatusLabel, VerificationLabel } from './StatusBadge';

interface AriaIntelligenceViewProps {
  db: DatabaseState;
  activeCase: CaseRecord | undefined;
  isOrchestrating: boolean;
  onRunAria: (
    instruction: string,
    mode?: ExecutionMode,
    corpusScope?: 'demo_case' | 'live_uploads'
  ) => Promise<void>;
  onOpenDocument: (docId: string, pageNumber?: number, highlight?: string) => void;
  onNavigateToDocuments: () => void;
}

interface VoiceTurn {
  id: string;
  speaker: 'Practitioner' | 'ARIA';
  text: string;
}

const SUGGESTED_PROMPTS = [
  'Summarise the core dispute and key contractual issues.',
  'Identify all contradictions between pleadings and documentary records.',
  'Explain whether the 45-day delay is attributable to site access or contractor mobilisation.',
  'List applicable Indian statutory provisions and legal principles.',
  'Identify missing evidence and recommend further legal investigation.',
  'Prepare an executive arbitration intelligence briefing.',
];

function float32ToBase64Pcm16(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 0x8000;
  }
  return float32;
}

export function AriaIntelligenceView({
  db,
  activeCase,
  isOrchestrating,
  onRunAria,
  onOpenDocument,
  onNavigateToDocuments,
}: AriaIntelligenceViewProps) {
  const [corpusScope, setCorpusScope] = useState<'demo_case' | 'live_uploads'>(
    'demo_case'
  );
  const [prompt, setPrompt] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Audio Dictation (gemini-3.5-transcribe) state
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordStreamRef = useRef<MediaStream | null>(null);
  const recordTimerRef = useRef<number | null>(null);

  // Live Voice Conversation (gemini-3.8-live) state
  const [liveStatus, setLiveStatus] = useState<
    'idle' | 'connecting' | 'connected' | 'speaking'
  >('idle');
  const [liveMuted, setLiveMuted] = useState(false);
  const [liveTranscripts, setLiveTranscripts] = useState<VoiceTurn[]>([]);
  const [liveCitations, setLiveCitations] = useState<EvidenceRef[]>([]);
  const [liveError, setLiveError] = useState<string | null>(null);

  const liveWsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const liveStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const liveMutedRef = useRef<boolean>(false);

  useEffect(() => {
    liveMutedRef.current = liveMuted;
  }, [liveMuted]);

  const stopLivePlayback = useCallback(() => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
      } catch {
        // Ignore already stopped sources
      }
    });
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
  }, []);

  const endLiveSession = useCallback(() => {
    stopLivePlayback();
    try {
      processorRef.current?.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    processorRef.current = null;

    if (liveStreamRef.current) {
      liveStreamRef.current.getTracks().forEach((t) => t.stop());
      liveStreamRef.current = null;
    }

    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }
    if (liveWsRef.current) {
      try {
        liveWsRef.current.close();
      } catch {
        // Ignore close errors
      }
      liveWsRef.current = null;
    }
    setLiveStatus('idle');
    setLiveMuted(false);
  }, [stopLivePlayback]);

  useEffect(() => {
    return () => {
      endLiveSession();
      if (recordTimerRef.current) {
        window.clearInterval(recordTimerRef.current);
      }
      if (recordStreamRef.current) {
        recordStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [endLiveSession]);

  if (!activeCase) {
    return (
      <div className="bg-white border border-[#DFD6C7] rounded-sm p-8 text-center text-xs text-[#6B5F56]">
        Workspace case record not loaded.
      </div>
    );
  }

  const agents: AgentState[] = db.agentsByCase[activeCase.id] || [];
  const ariaAgent = agents.find((a) => a.id === 'aria');
  const specialistAgents = agents.filter((a) => a.id !== 'aria');
  const latestRun: OrchestrationRun | undefined = db.runs.find(
    (r) => r.caseId === activeCase.id
  );
  const allAvailableDocs: CaseDocument[] = [
    ...db.documents.filter((d) => d.caseId === activeCase.id),
    ...db.liveUploads,
  ];
  const corpusDocs: CaseDocument[] =
    corpusScope === 'live_uploads' && db.liveUploads.length > 0
      ? db.liveUploads
      : db.documents.filter((d) => d.caseId === activeCase.id);

  const renderCitedText = (
    text: string,
    docs: CaseDocument[],
    knownCitations: EvidenceRef[]
  ) => {
    const segments = tokenizeTextWithCitations(text, docs, knownCitations);
    return segments.map((seg, index) => {
      if (seg.type === 'citation' && seg.citation) {
        const ref = seg.citation;
        return (
          <button
            key={`cit-${index}-${ref.documentId}-${ref.pageNumber}`}
            type="button"
            onClick={() =>
              onOpenDocument(ref.documentId, ref.pageNumber, ref.excerpt)
            }
            title={`Inspect ${ref.documentTitle}, Page ${ref.pageNumber}`}
            className="inline-flex items-center gap-1 mx-0.5 px-1.5 py-0.5 bg-[#FBF2F3] hover:bg-[#70262D] text-[#70262D] hover:text-white border border-[#70262D]/35 rounded-sm font-mono text-[12px] font-semibold align-baseline transition-colors cursor-pointer"
          >
            <span>{seg.text}</span>
            <ExternalLink className="w-2.5 h-2.5 shrink-0" />
          </button>
        );
      }
      return <span key={`txt-${index}`}>{seg.text}</span>;
    });
  };

  const handleSubmit = async (instructionText: string) => {
    const clean = instructionText.trim();
    if (!clean) return;
    if (corpusScope === 'live_uploads' && db.liveUploads.length === 0) {
      setErrorMsg(
        'No live documents uploaded yet. Upload documents in Document Intelligence or switch scope to the Demonstration Case.'
      );
      return;
    }

    setErrorMsg(null);
    try {
      await onRunAria(clean, db.settings.preferredMode, corpusScope);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'ARIA orchestration failed.'
      );
    }
  };

  // --- Feature 1: Microphone Audio Transcription (gemini-3.5-transcribe) ---
  const handleStartDictation = async () => {
    setErrorMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordStreamRef.current = stream;
      recordedChunksRef.current = [];

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        if (recordTimerRef.current) {
          window.clearInterval(recordTimerRef.current);
          recordTimerRef.current = null;
        }
        stream.getTracks().forEach((t) => t.stop());
        recordStreamRef.current = null;

        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(recordedChunksRef.current, { type: mimeType });
        if (blob.size === 0) return;

        setIsTranscribing(true);
        try {
          const fd = new FormData();
          fd.append('audio', blob, 'dictation.webm');
          const res = await fetch('/api/aria/transcribe', {
            method: 'POST',
            body: fd,
          });
          const raw = await res.text();
          if (raw.trim().startsWith('<')) {
            throw new Error(
              `Audio transcription failed: server returned an HTML page (HTTP ${res.status}).`
            );
          }
          const data = (raw.trim() ? JSON.parse(raw) : {}) as {
            transcript?: string;
            error?: string;
          };
          if (!res.ok) {
            throw new Error(data.error || 'Audio transcription failed.');
          }
          const transcript = data.transcript;
          if (transcript) {
            setPrompt((prev) =>
              prev.trim() ? `${prev.trim()} ${transcript}` : transcript
            );
          }
        } catch (err: unknown) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'Unable to transcribe microphone audio.'
          );
        } finally {
          setIsTranscribing(false);
          setRecordingSeconds(0);
        }
      };

      recorder.start();
      setIsRecordingAudio(true);
      setRecordingSeconds(0);
      recordTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Microphone access denied or unavailable.'
      );
    }
  };

  const handleStopDictation = () => {
    setIsRecordingAudio(false);
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      mediaRecorderRef.current.stop();
    }
  };

  // --- Feature 2: Real-Time Voice Conversation (gemini-3.8-live) ---
  const appendLiveTranscript = (
    speaker: 'Practitioner' | 'ARIA',
    chunk: string
  ) => {
    const clean = chunk.trim();
    if (!clean) return;
    setLiveTranscripts((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.speaker === speaker) {
        return [
          ...prev.slice(0, -1),
          { ...last, text: `${last.text} ${clean}`.trim() },
        ];
      }
      return [
        ...prev,
        { id: `${Date.now()}-${Math.random()}`, speaker, text: clean },
      ];
    });
  };

  const playPcmChunk = (base64Audio: string) => {
    const ctx = outputCtxRef.current;
    if (!ctx) return;
    const float32 = base64Pcm16ToFloat32(base64Audio);
    const buffer = ctx.createBuffer(1, float32.length, 24000);
    buffer.getChannelData(0).set(float32);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const startAt = Math.max(ctx.currentTime, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + buffer.duration;
    activeSourcesRef.current.add(source);

    source.onended = () => {
      activeSourcesRef.current.delete(source);
      if (activeSourcesRef.current.size === 0 && liveWsRef.current) {
        setLiveStatus((curr) => (curr === 'speaking' ? 'connected' : curr));
      }
    };
  };

  const startLiveSession = async () => {
    if (corpusScope === 'live_uploads' && db.liveUploads.length === 0) {
      setLiveError(
        'No live documents uploaded yet. Upload documents in Document Intelligence or switch scope to the Demo Case.'
      );
      return;
    }

    setLiveError(null);
    setLiveStatus('connecting');
    setLiveTranscripts([]);
    setLiveCitations([]);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      liveStreamRef.current = stream;

      const inputAudioCtx = new AudioContext({ sampleRate: 16000 });
      const outputAudioCtx = new AudioContext({ sampleRate: 24000 });
      await inputAudioCtx.resume();
      await outputAudioCtx.resume();
      inputCtxRef.current = inputAudioCtx;
      outputCtxRef.current = outputAudioCtx;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/api/aria/live?caseId=${encodeURIComponent(
        activeCase.id
      )}&corpusScope=${encodeURIComponent(corpusScope)}`;
      const ws = new WebSocket(wsUrl);
      liveWsRef.current = ws;

      ws.onopen = () => {
        const source = inputAudioCtx.createMediaStreamSource(stream);
        const processor = inputAudioCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        processor.onaudioprocess = (e) => {
          if (
            liveMutedRef.current ||
            !liveWsRef.current ||
            liveWsRef.current.readyState !== WebSocket.OPEN
          ) {
            return;
          }
          const pcmBase64 = float32ToBase64Pcm16(e.inputBuffer.getChannelData(0));
          liveWsRef.current.send(JSON.stringify({ audio: pcmBase64 }));
        };

        source.connect(processor);
        processor.connect(inputAudioCtx.destination);
      };

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data) as {
          type: string;
          audio?: string;
          text?: string;
          citation?: EvidenceRef;
          error?: string;
        };
        if (msg.type === 'ready') {
          setLiveStatus('connected');
        } else if (msg.type === 'audio' && msg.audio) {
          setLiveStatus('speaking');
          playPcmChunk(msg.audio);
        } else if (msg.type === 'input_transcript' && msg.text) {
          appendLiveTranscript('Practitioner', msg.text);
        } else if (msg.type === 'output_transcript' && msg.text) {
          appendLiveTranscript('ARIA', msg.text);
        } else if (msg.type === 'citation' && msg.citation) {
          const cit = msg.citation;
          setLiveCitations((prev) => {
            const exists = prev.some(
              (c) =>
                c.documentId === cit.documentId &&
                c.pageNumber === cit.pageNumber
            );
            return exists ? prev : [...prev, cit];
          });
        } else if (msg.type === 'interrupted') {
          stopLivePlayback();
          setLiveStatus('connected');
        } else if (msg.type === 'turn_complete') {
          if (activeSourcesRef.current.size === 0) {
            setLiveStatus('connected');
          }
        } else if (msg.type === 'error') {
          setLiveError(msg.error || 'Gemini Live API session error.');
          endLiveSession();
        }
      };

      ws.onerror = () => {
        setLiveError('Unable to maintain WebSocket connection to ARIA Live API.');
        endLiveSession();
      };

      ws.onclose = () => {
        setLiveStatus('idle');
      };
    } catch (err: unknown) {
      setLiveError(
        err instanceof Error
          ? err.message
          : 'Unable to initialise microphone or Live API audio session.'
      );
      endLiveSession();
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Corpus Scope Switcher */}
      <div className="pb-5 border-b border-[#DFD6C7] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-[#70262D]">
            Arbitalis Reasoning and Intelligence Architecture
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#231A16]">
            ARIA Intelligence Workspace
          </h1>
          <p className="text-xs text-[#3A302A] max-w-2xl">
            Dictate legal queries, hold real-time voice consultations with ARIA, or run multi-agent written directives grounded in your case records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => {
              setCorpusScope('demo_case');
              setErrorMsg(null);
            }}
            className={`px-3.5 py-2 rounded-sm border font-medium transition-colors cursor-pointer ${
              corpusScope === 'demo_case'
                ? 'bg-[#231A16] border-[#231A16] text-white'
                : 'bg-white border-[#DFD6C7] text-[#231A16] hover:bg-[#FBF9F5]'
            }`}
          >
            Demo Case ({db.documents.length} Exhibits)
          </button>
          <button
            type="button"
            onClick={() => {
              setCorpusScope('live_uploads');
              setErrorMsg(null);
            }}
            className={`px-3.5 py-2 rounded-sm border font-medium transition-colors cursor-pointer ${
              corpusScope === 'live_uploads'
                ? 'bg-[#231A16] border-[#231A16] text-white'
                : 'bg-white border-[#DFD6C7] text-[#231A16] hover:bg-[#FBF9F5]'
            }`}
          >
            Uploaded Documents ({db.liveUploads.length})
          </button>
        </div>
      </div>

      {/* Central ARIA + 4 Specialist Agents Coordination Strip */}
      <div className="bg-[#231A16] text-white rounded-sm p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#3D312B]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-sm bg-[#1A1310] border border-[#70262D] flex items-center justify-center">
              <Cpu className="w-4 h-4 text-[#D99DA3]" />
            </div>
            <div>
              <div className="text-sm font-semibold">
                ARIA — Central Orchestrator
              </div>
              <div className="text-xs text-[#C7BBB0]">
                {corpusScope === 'demo_case'
                  ? `Active Corpus: ${activeCase.title}`
                  : `Active Corpus: ${db.liveUploads.length} Uploaded Live Document(s)`}
              </div>
            </div>
          </div>
          <AgentStatusLabel dark status={ariaAgent?.status || 'Idle'} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {specialistAgents.map((agent) => (
            <div
              key={agent.id}
              className="p-4 bg-[#1A1310] border border-[#3D312B] rounded-sm space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">
                  {agent.shortName} Agent
                </span>
                <AgentStatusLabel dark status={agent.status} />
              </div>
              <p className="text-[11px] text-[#C7BBB0] leading-relaxed line-clamp-2">
                {agent.currentTask}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Real-Time Voice Conversation Panel (gemini-3.8-live) */}
      <section className="bg-white border border-[#DFD6C7] rounded-sm p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#EFE9DF]">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-sm bg-[#FBF2F3] border border-[#70262D]/30 flex items-center justify-center shrink-0">
              <AudioLines className="w-4 h-4 text-[#70262D]" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#231A16]">
                Real-Time Voice Consultation with ARIA
              </h2>
              <p className="text-xs text-[#6B5F56] mt-0.5">
                Speak directly with ARIA for low-latency, case-grounded legal reasoning and immediate verbal interruption support.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {liveStatus === 'idle' ? (
              <button
                type="button"
                onClick={startLiveSession}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#70262D] hover:bg-[#581D23] text-white text-xs font-medium rounded-sm cursor-pointer whitespace-nowrap"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Start Live Voice Session</span>
              </button>
            ) : (
              <>
                <span className="text-[11px] font-mono text-[#70262D] px-2.5 py-1.5 bg-[#FBF2F3] border border-[#70262D]/30 rounded-sm">
                  {liveStatus === 'connecting'
                    ? 'Connecting...'
                    : liveStatus === 'speaking'
                    ? 'ARIA Speaking'
                    : 'Listening Live'}
                </span>
                <button
                  type="button"
                  onClick={() => setLiveMuted((m) => !m)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#DFD6C7] hover:bg-[#FBF9F5] text-xs font-medium text-[#231A16] rounded-sm cursor-pointer"
                >
                  {liveMuted ? (
                    <>
                      <MicOff className="w-3.5 h-3.5 text-[#70262D]" />
                      <span>Unmute Mic</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5 text-[#231A16]" />
                      <span>Mute Mic</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={endLiveSession}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#231A16] hover:bg-[#1A1310] text-white text-xs font-medium rounded-sm cursor-pointer"
                >
                  <PhoneOff className="w-3.5 h-3.5 text-[#D99DA3]" />
                  <span>End Session</span>
                </button>
              </>
            )}
          </div>
        </div>

        {liveError && (
          <div className="p-3 bg-[#FBF2F3] border border-[#70262D]/30 rounded-sm text-xs text-[#70262D] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{liveError}</span>
          </div>
        )}

        {liveTranscripts.length > 0 && (
          <div className="bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm p-4 space-y-2.5 max-h-56 overflow-y-auto text-xs">
            {liveTranscripts.map((turn) => (
              <div key={turn.id} className="leading-relaxed">
                <span
                  className={`font-semibold mr-2 ${
                    turn.speaker === 'ARIA' ? 'text-[#70262D]' : 'text-[#231A16]'
                  }`}
                >
                  {turn.speaker}:
                </span>
                <span className="text-[#3A302A]">
                  {turn.speaker === 'ARIA'
                    ? renderCitedText(turn.text, corpusDocs, liveCitations)
                    : turn.text}
                </span>
              </div>
            ))}
          </div>
        )}

        {liveCitations.length > 0 && (
          <div className="bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#231A16] flex items-center gap-1.5">
                <BookmarkCheck className="w-3.5 h-3.5 text-[#70262D]" />
                <span>Live Voice Citations Tracked ({liveCitations.length})</span>
              </span>
              <span className="text-[11px] font-mono text-[#6B5F56]">
                Click any reference to open page in Document Viewer
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {liveCitations.map((cit) => (
                <button
                  key={`${cit.documentId}-${cit.pageNumber}`}
                  type="button"
                  onClick={() =>
                    onOpenDocument(cit.documentId, cit.pageNumber, cit.excerpt)
                  }
                  className="text-left p-2.5 bg-white border border-[#DFD6C7] hover:border-[#70262D] rounded-sm transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono font-semibold text-[#70262D]">
                    <span className="truncate">{cit.documentTitle}</span>
                    <span className="shrink-0">p. {cit.pageNumber}</span>
                  </div>
                  <p className="text-[11px] text-[#3A302A] mt-1 line-clamp-1">
                    {cit.excerpt}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {errorMsg && (
        <div className="p-4 bg-[#FBF2F3] border border-[#70262D]/30 rounded-sm text-xs text-[#70262D] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          {corpusScope === 'live_uploads' && db.liveUploads.length === 0 && (
            <button
              type="button"
              onClick={onNavigateToDocuments}
              className="px-3 py-1.5 bg-white border border-[#70262D]/40 rounded-sm font-medium cursor-pointer"
            >
              Go to Document Intelligence
            </button>
          )}
        </div>
      )}

      {/* Natural Language Query + Microphone Transcription (gemini-3.5-transcribe) */}
      <div className="bg-white border border-[#DFD6C7] rounded-sm p-6 space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit(prompt);
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Instruct ARIA in writing or click Dictate to transcribe microphone audio..."
            aria-label="Natural language instruction for ARIA"
            className="flex-1 bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm px-4 py-3 text-sm text-[#231A16] placeholder:text-[#6B5F56] focus:outline-none focus:bg-white focus:border-[#70262D]"
          />

          <div className="flex items-center gap-2 shrink-0">
            {isRecordingAudio ? (
              <button
                type="button"
                onClick={handleStopDictation}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 bg-[#231A16] hover:bg-[#1A1310] text-white text-xs sm:text-sm font-medium rounded-sm whitespace-nowrap cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 text-[#D99DA3] fill-current" />
                <span className="font-mono tabular-nums">
                  Stop ({recordingSeconds}s)
                </span>
              </button>
            ) : (
              <button
                type="button"
                disabled={isTranscribing || isOrchestrating}
                onClick={handleStartDictation}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 border border-[#DFD6C7] bg-[#FBF9F5] hover:border-[#70262D] disabled:opacity-50 text-[#231A16] text-xs sm:text-sm font-medium rounded-sm whitespace-nowrap cursor-pointer"
                title="Record microphone audio and transcribe into prompt"
              >
                {isTranscribing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#70262D]" />
                    <span>Transcribing...</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4 text-[#70262D]" />
                    <span>Dictate</span>
                  </>
                )}
              </button>
            )}

            <button
              type="submit"
              disabled={isOrchestrating || !prompt.trim()}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#70262D] hover:bg-[#581D23] disabled:opacity-50 text-white text-xs sm:text-sm font-medium rounded-sm whitespace-nowrap cursor-pointer"
            >
              {isOrchestrating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#F7F3EC]" />
                  <span>Orchestrating...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 text-[#F7F3EC]" />
                  <span>Ask ARIA</span>
                </>
              )}
            </button>
          </div>
        </form>

        <div className="space-y-2">
          <div className="text-[11px] font-medium text-[#6B5F56]">
            Suggested Legal Directives (Click to execute)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {SUGGESTED_PROMPTS.map((sp) => (
              <button
                key={sp}
                type="button"
                disabled={isOrchestrating}
                onClick={() => {
                  setPrompt(sp);
                  handleSubmit(sp);
                }}
                className="text-left p-3 border border-[#DFD6C7] hover:border-[#70262D] bg-[#FBF9F5] hover:bg-[#F7F3EC] rounded-sm text-xs text-[#231A16] transition-colors cursor-pointer"
              >
                {sp}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Consolidated Answer, Real-Time Citation Tracker & Execution Trace */}
      {latestRun && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Consolidated Legal Answer */}
          <div className="lg:col-span-7 bg-white border border-[#DFD6C7] rounded-sm p-6 space-y-5">
            <div className="pb-3 border-b border-[#DFD6C7] flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono text-[#70262D]">
                  CONSOLIDATED INTELLIGENCE BRIEFING ·{' '}
                  {latestRun.mode === 'live_gemini'
                    ? 'LIVE GEMINI AI'
                    : 'DEMONSTRATION MODE'}
                </div>
                <h2 className="text-sm font-semibold text-[#231A16] mt-0.5">
                  {latestRun.instruction}
                </h2>
              </div>
              <AgentStatusLabel
                status={
                  latestRun.status === 'Running' ? 'Processing' : latestRun.status
                }
              />
            </div>

            <div className="font-serif text-[15px] leading-[1.8] text-[#231A16] whitespace-pre-wrap">
              {latestRun.consolidatedAnswer
                ? renderCitedText(
                    latestRun.consolidatedAnswer,
                    allAvailableDocs,
                    latestRun.citations || []
                  )
                : 'Orchestrating specialist agents and extracting verifiable page citations...'}
            </div>

            <div className="p-3 bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm text-[11px] text-[#3A302A] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#70262D] shrink-0" />
              <span>
                Human supervision required. Verify every inline or tracked page citation against the primary exhibit before relying in arbitral submissions or awards.
              </span>
            </div>
          </div>

          {/* Right Column: Real-Time Citation Tracker + Execution Trace */}
          <aside className="lg:col-span-5 space-y-5">
            {/* Real-Time Citation Tracker */}
            <section
              aria-label="Real-Time Citation Tracker"
              className="bg-white border border-[#DFD6C7] rounded-sm p-5 space-y-4"
            >
              <div className="pb-3 border-b border-[#DFD6C7] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookmarkCheck className="w-4 h-4 text-[#70262D] shrink-0" />
                  <div>
                    <h3 className="text-xs font-semibold text-[#231A16]">
                      Real-Time Citation Tracker
                    </h3>
                    <p className="text-[11px] text-[#6B5F56]">
                      Specific page references linked to the original document viewer
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-sm border text-[10px] font-mono tabular-nums ${
                    isOrchestrating || latestRun.status === 'Running'
                      ? 'bg-[#FBF2F3] border-[#70262D]/40 text-[#70262D] font-semibold'
                      : 'bg-[#FBF9F5] border-[#DFD6C7] text-[#231A16]'
                  }`}
                >
                  {isOrchestrating || latestRun.status === 'Running'
                    ? `Tracking · ${(latestRun.citations || []).length}`
                    : `${(latestRun.citations || []).length} Pages`}
                </span>
              </div>

              {(latestRun.citations || []).length === 0 ? (
                <div className="p-4 bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm text-xs text-[#6B5F56] flex items-center gap-2">
                  {isOrchestrating || latestRun.status === 'Running' ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#70262D] shrink-0" />
                      <span>
                        Awaiting specialist agents to index specific page references...
                      </span>
                    </>
                  ) : (
                    <span>No page-specific references tracked for this run.</span>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-0.5">
                  {(latestRun.citations || []).map((cit, idx) => (
                    <button
                      key={`${cit.documentId}-${cit.pageNumber}-${idx}`}
                      type="button"
                      onClick={() =>
                        onOpenDocument(
                          cit.documentId,
                          cit.pageNumber,
                          cit.excerpt
                        )
                      }
                      className="w-full text-left p-3 bg-[#FBF9F5] hover:bg-[#F7F3EC] border border-[#DFD6C7] hover:border-[#70262D] rounded-sm transition-colors cursor-pointer space-y-1.5 group"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <FileText className="w-3.5 h-3.5 text-[#70262D] shrink-0" />
                          <span className="text-xs font-semibold text-[#231A16] truncate">
                            {cit.documentTitle}
                          </span>
                        </div>
                        <span className="px-2 py-0.5 bg-white border border-[#70262D]/35 rounded-sm font-mono text-[11px] font-semibold text-[#70262D] shrink-0 tabular-nums group-hover:bg-[#70262D] group-hover:text-white transition-colors">
                          Page {cit.pageNumber}
                        </span>
                      </div>

                      <p className="font-serif text-[11px] text-[#3A302A] line-clamp-2 leading-relaxed">
                        &ldquo;{cit.excerpt}&rdquo;
                      </p>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <div className="flex items-center gap-2">
                          {cit.agentName && (
                            <span className="text-[10px] font-mono text-[#6B5F56]">
                              {cit.agentName.replace(' Agent', '')}
                            </span>
                          )}
                          {cit.verificationStatus && (
                            <VerificationLabel status={cit.verificationStatus} />
                          )}
                        </div>
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-[#70262D]">
                          <span>Inspect Page {cit.pageNumber}</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {(isOrchestrating || latestRun.status === 'Running') &&
                (latestRun.citations || []).length > 0 && (
                  <div className="text-[11px] font-mono text-[#70262D] flex items-center gap-2 pt-1">
                    <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                    <span>Streaming additional references as next wave completes...</span>
                  </div>
                )}
            </section>

            {/* Agent Execution Trace */}
            <section className="bg-white border border-[#DFD6C7] rounded-sm p-5 space-y-4">
              <h3 className="text-xs font-semibold text-[#231A16] pb-2 border-b border-[#DFD6C7]">
                Agent Execution Steps ({latestRun.executionSteps.length})
              </h3>
              <div className="space-y-3">
                {latestRun.executionSteps.map((step, i) => (
                  <div
                    key={`${step.agentId}-${i}`}
                    className="p-3 bg-[#FBF9F5] border border-[#DFD6C7] rounded-sm space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#231A16]">
                        {step.agentName}
                      </span>
                      <AgentStatusLabel status={step.status} />
                    </div>
                    <p className="text-[11px] text-[#3A302A] leading-relaxed">
                      {step.outputSummary || step.taskDescription}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}
