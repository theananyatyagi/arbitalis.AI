import { GoogleGenAI, type LiveServerMessage, Modality } from '@google/genai';
import type http from 'http';
import { URL } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import type { CaseDocument, DatabaseState } from '../src/types/arbitalis.ts';
import { extractCitationsFromText } from './citations.ts';
import { isGeminiKeyAvailable, loadDatabase } from './store.ts';

function createGeminiClient(apiVersion?: string): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim() || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured in server secrets. Configure GEMINI_API_KEY in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      ...(apiVersion ? { apiVersion } : {}),
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function transcribeAudioWithGemini(
  audioBuffer: Buffer,
  mimeType: string
): Promise<string> {
  const ai = createGeminiClient();
  const safeMime = mimeType && mimeType.startsWith('audio/') ? mimeType : 'audio/webm';

  const response = await ai.models.generateContent({
    model: 'gemini-3.5-transcribe',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: safeMime,
            data: audioBuffer.toString('base64'),
          },
        },
        {
          text: 'Transcribe this audio accurately for a legal arbitration assistant. Preserve legal terms, party names, clause numbers, and statutory citations accurately. Return only the transcribed text.',
        },
      ],
    },
  });

  return (response.text ?? '').trim();
}

function buildAriaLiveSystemInstruction(
  db: DatabaseState,
  caseId: string,
  corpusScope: 'demo_case' | 'live_uploads',
  docsToSearch: CaseDocument[]
): string {
  const activeCase = db.cases.find((c) => c.id === caseId) || db.cases[0];
  const docCatalog = docsToSearch
    .map((d, idx) => `- Doc ${idx + 1}: ${d.title} (${d.pageCount} pages)`)
    .join('\n');

  if (corpusScope === 'live_uploads' && db.liveUploads.length > 0) {
    const docContext = db.liveUploads
      .slice(0, 4)
      .map((doc) => {
        const excerpt = doc.pages
          .slice(0, 2)
          .map((p) => `[Page ${p.pageNumber}] ${p.text.slice(0, 800)}`)
          .join('\n');
        return `DOCUMENT: ${doc.fileName} (${doc.pageCount} pages)\n${excerpt}`;
      })
      .join('\n\n');

    return [
      'You are ARIA, the central legal intelligence orchestrator for Arbitalis AI.',
      'You are speaking in real time with a legal practitioner, arbitrator, or counsel.',
      'Be concise, precise, structured, and strictly grounded in the uploaded documents below.',
      'Whenever referencing a document, cite the exact document title and page number (for example, "[Exhibit Name, p. 2]").',
      'Never fabricate case citations, quotes, or page numbers. Distinguish clearly between document provisions, factual assertions, and inferences requiring verification.',
      '',
      'AVAILABLE DOCUMENTS:',
      docCatalog,
      '',
      'UPLOADED LIVE DOCUMENTS CONTEXT:',
      docContext,
    ].join('\n');
  }

  const caseFacts = db.facts
    .filter((f) => f.caseId === activeCase.id)
    .slice(0, 10)
    .map(
      (f) =>
        `- ${f.date} | ${f.party} | ${f.eventTitle}: ${f.description} (${f.documentTitle}, p. ${f.pageNumber}, Status: ${f.verificationStatus})`
    )
    .join('\n');

  const contradictions = db.contradictions
    .filter((c) => c.caseId === activeCase.id)
    .map((c) => `- ${c.title} (${c.severity}): ${c.explanation}`)
    .join('\n');

  return [
    'You are ARIA, the central legal intelligence orchestrator for Arbitalis AI.',
    'You are conducting a live real-time legal consultation regarding the active commercial arbitration matter below.',
    'Keep spoken responses focused, analytical, and verifiable. Whenever citing an exhibit, state the exact exhibit reference and page number (e.g. "Doc 2, page 2" or "[Site Access Correspondence, p. 2]") so the citation tracker links to the original page.',
    'Never fabricate judgments, quotes, or numerical outcome predictions.',
    '',
    `MATTER: ${activeCase.title} (${activeCase.reference})`,
    `PARTIES: ${activeCase.claimant} (Claimant) v. ${activeCase.respondent} (Respondent)`,
    `DISPUTE: ${activeCase.summaryBriefing}`,
    '',
    'AVAILABLE CASE EXHIBITS:',
    docCatalog,
    '',
    'KEY EXTRACTED FACTS:',
    caseFacts,
    '',
    'CONTRADICTIONS FLAGGED:',
    contradictions,
  ].join('\n');
}

export function attachAriaLiveWebSocket(httpServer: http.Server): void {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (req, socket, head) => {
    try {
      const parsed = new URL(req.url || '/', 'http://localhost');
      if (parsed.pathname !== '/api/aria/live') {
        return;
      }

      wss.handleUpgrade(req, socket, head, (clientWs) => {
        wss.emit('connection', clientWs, req, parsed);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on(
    'connection',
    async (clientWs: WebSocket, _req: http.IncomingMessage, parsedUrl: URL) => {
      if (!isGeminiKeyAvailable()) {
        clientWs.send(
          JSON.stringify({
            type: 'error',
            error:
              'GEMINI_API_KEY is not configured in server secrets. Configure GEMINI_API_KEY in Settings > Secrets to use live voice conversations with ARIA.',
          })
        );
        clientWs.close(1008, 'GEMINI_API_KEY missing');
        return;
      }

      const db = loadDatabase();
      const caseId = parsedUrl.searchParams.get('caseId') || db.cases[0]?.id || '';
      const corpusScope =
        parsedUrl.searchParams.get('corpusScope') === 'live_uploads'
          ? 'live_uploads'
          : 'demo_case';

      const docsToSearch =
        corpusScope === 'live_uploads' && db.liveUploads.length > 0
          ? db.liveUploads
          : db.documents.filter((d) => d.caseId === caseId || !caseId);

      const systemInstruction = buildAriaLiveSystemInstruction(
        db,
        caseId,
        corpusScope,
        docsToSearch
      );

      let liveSession: Awaited<ReturnType<GoogleGenAI['live']['connect']>> | null =
        null;
      let turnOutputTranscript = '';
      const emittedCitationKeys = new Set<string>();

      try {
        const ai = createGeminiClient('v1beta');
        liveSession = await ai.live.connect({
          model: 'gemini-3.8-live',
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Zephyr' },
              },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            systemInstruction,
          },
          callbacks: {
            onopen: () => {
              if (clientWs.readyState === WebSocket.OPEN) {
                clientWs.send(JSON.stringify({ type: 'ready' }));
              }
            },
            onmessage: (message: LiveServerMessage) => {
              if (clientWs.readyState !== WebSocket.OPEN) return;

              const content = message.serverContent;
              if (content?.inputTranscription?.text) {
                clientWs.send(
                  JSON.stringify({
                    type: 'input_transcript',
                    text: content.inputTranscription.text,
                  })
                );
              }
              if (content?.outputTranscription?.text) {
                const chunk = content.outputTranscription.text;
                clientWs.send(
                  JSON.stringify({
                    type: 'output_transcript',
                    text: chunk,
                  })
                );
                turnOutputTranscript = `${turnOutputTranscript} ${chunk}`.trim();
                const detected = extractCitationsFromText(
                  turnOutputTranscript,
                  docsToSearch,
                  {
                    agentId: 'aria',
                    agentName: 'ARIA Live Voice',
                  }
                );
                for (const cit of detected) {
                  const key = `${cit.documentId}::${cit.pageNumber}`;
                  if (!emittedCitationKeys.has(key)) {
                    emittedCitationKeys.add(key);
                    clientWs.send(
                      JSON.stringify({
                        type: 'citation',
                        citation: cit,
                      })
                    );
                  }
                }
              }
              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  clientWs.send(
                    JSON.stringify({
                      type: 'audio',
                      audio: part.inlineData.data,
                    })
                  );
                }
              }
              if (content?.interrupted) {
                turnOutputTranscript = '';
                clientWs.send(JSON.stringify({ type: 'interrupted' }));
              }
              if (content?.turnComplete) {
                turnOutputTranscript = '';
                clientWs.send(JSON.stringify({ type: 'turn_complete' }));
              }
            },
            onerror: (err: unknown) => {
              const extracted =
                err instanceof Error
                  ? err.message
                  : typeof err === 'object' &&
                      err !== null &&
                      'message' in err &&
                      typeof (err as { message?: unknown }).message === 'string'
                    ? (err as { message: string }).message
                    : 'Gemini Live session error.';
              console.error('Gemini Live error:', err);
              if (clientWs.readyState === WebSocket.OPEN) {
                clientWs.send(JSON.stringify({ type: 'error', error: extracted }));
              }
            },
            onclose: (ev: { reason?: string }) => {
              if (ev?.reason && clientWs.readyState === WebSocket.OPEN) {
                clientWs.send(
                  JSON.stringify({ type: 'error', error: `Live session closed: ${ev.reason}` })
                );
              }
              if (clientWs.readyState === WebSocket.OPEN) {
                clientWs.close();
              }
            },
          },
        });
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Failed to start Gemini Live session.';
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(JSON.stringify({ type: 'error', error: msg }));
          clientWs.close(1011, 'Live connect failed');
        }
        return;
      }

      clientWs.on('message', (raw) => {
        if (!liveSession) return;
        try {
          const payload = JSON.parse(raw.toString()) as {
            audio?: string;
            text?: string;
          };
          if (payload.audio) {
            liveSession.sendRealtimeInput({
              audio: {
                data: payload.audio,
                mimeType: 'audio/pcm;rate=16000',
              },
            });
          } else if (payload.text) {
            liveSession.sendRealtimeInput({
              text: payload.text,
            });
          }
        } catch (err) {
          console.error('Failed forwarding client audio to Gemini Live:', err);
        }
      });

      clientWs.on('close', () => {
        try {
          liveSession?.close();
        } catch {
          // Ignore close cleanup errors
        }
        liveSession = null;
      });
    }
  );
}
