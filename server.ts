import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import multer from 'multer';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  attachAriaLiveWebSocket,
  transcribeAudioWithGemini,
} from './server/ariaAudio.ts';
import { analyzeUploadedDocuments } from './server/documentAnalyzer.ts';
import { executeAriaOrchestration } from './server/orchestrator.ts';
import {
  buildCaseChunks,
  parseUploadedDocument,
  retrieveRelevantChunks,
} from './server/rag.ts';
import {
  isGeminiKeyAvailable,
  loadDatabase,
  resetDatabaseToDemo,
  saveDatabase,
} from './server/store.ts';
import type {
  CaseDocument,
  DocumentAnalysisOption,
  ExecutionMode,
  UserAccessRole,
} from './src/types/arbitalis.ts';

const PORT = 3000;
const app = express();

app.use(express.json({ limit: '20mb' }));

const ALLOWED_EXTENSIONS = new Set(['pdf', 'docx', 'txt']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = file.originalname.toLowerCase().split('.').pop() || '';
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(new Error('Unsupported file format. Upload PDF, DOCX, or TXT files.'));
      return;
    }
    cb(null, true);
  },
});

const audioUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith('audio/') && file.mimetype !== 'video/webm') {
      cb(new Error('Unsupported audio format. Provide microphone or audio recording.'));
      return;
    }
    cb(null, true);
  },
});

app.get('/api/state', (_req, res) => {
  const db = loadDatabase();
  res.json(db);
});

// Upload one or more documents to Live Document Intelligence
app.post('/api/document-intelligence/upload', (req, res) => {
  upload.array('files', 10)(req, res, async (uploadErr: unknown) => {
    if (uploadErr) {
      const msg =
        uploadErr instanceof Error ? uploadErr.message : 'File upload validation error.';
      return res.status(400).json({ error: msg });
    }

    try {
      const db = loadDatabase();
      const files = (req.files as Express.Multer.File[]) || [];

      if (files.length === 0) {
        return res
          .status(400)
          .json({ error: 'Select at least one PDF, DOCX, or TXT file.' });
      }

      const ingested: CaseDocument[] = [];

      for (const file of files) {
        const safeName = file.originalname.replace(/[^a-zA-Z0-9._\- ]/g, '_');
        const parsed = await parseUploadedDocument(safeName, file.buffer);
        const docId = `live-doc-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

        const doc: CaseDocument = {
          id: docId,
          caseId: 'live-uploads',
          title: safeName.replace(/\.[^/.]+$/, ''),
          fileName: safeName,
          fileType: parsed.fileType,
          docType: 'Uploaded Exhibit',
          party: 'Joint',
          date: new Date().toISOString().slice(0, 10),
          pageCount: parsed.pages.length,
          sizeBytes: file.size,
          uploadedAt: new Date().toISOString(),
          processingStatus: parsed.processingStatus,
          pages: parsed.pages,
          extractedFactsCount: 0,
          isDemoSynthetic: false,
        };

        db.liveUploads.unshift(doc);
        ingested.push(doc);
      }

      saveDatabase(db);
      res.status(201).json({ uploaded: ingested, state: db });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Failed to parse uploaded document.';
      res.status(500).json({ error: msg });
    }
  });
});

// Remove an uploaded live document
app.delete('/api/document-intelligence/uploads/:docId', (req, res) => {
  const db = loadDatabase();
  const { docId } = req.params;
  db.liveUploads = db.liveUploads.filter((d) => d.id !== docId);
  saveDatabase(db);
  res.json({ state: db });
});

// Analyse uploaded documents with ARIA (Option A / B / C)
app.post('/api/document-intelligence/analyze', async (req, res) => {
  try {
    const db = loadDatabase();
    const body = req.body || {};
    const documentIds = Array.isArray(body.documentIds)
      ? (body.documentIds as string[])
      : [];
    const option = (body.analysisOption ||
      'document_intelligence') as DocumentAnalysisOption;
    const requestedMode = body.mode as ExecutionMode | undefined;

    const targetDocs =
      documentIds.length > 0
        ? db.liveUploads.filter((d) => documentIds.includes(d.id))
        : db.liveUploads;

    if (targetDocs.length === 0) {
      return res
        .status(400)
        .json({ error: 'Upload at least one document before running analysis.' });
    }

    const analysis = await analyzeUploadedDocuments(
      targetDocs,
      option,
      requestedMode || db.settings.preferredMode
    );

    // Mark documents as Analysed
    const analysedIds = new Set(targetDocs.map((d) => d.id));
    db.liveUploads = db.liveUploads.map((d) =>
      analysedIds.has(d.id)
        ? {
            ...d,
            processingStatus: 'Analysed',
            extractedFactsCount:
              analysis.keyFindings.length + analysis.importantClauses.length,
          }
        : d
    );

    db.liveAnalyses.unshift(analysis);
    saveDatabase(db);

    res.json({ analysis, state: db });
  } catch (err: unknown) {
    const msg =
      err instanceof Error ? err.message : 'Document analysis failed.';
    res.status(500).json({ error: msg });
  }
});

// Case-isolated semantic/keyword search
app.get('/api/cases/:caseId/search', (req, res) => {
  const db = loadDatabase();
  const { caseId } = req.params;
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  if (!query) {
    return res.json({ chunks: [], facts: [], authorities: [] });
  }

  const docs =
    caseId === 'live-uploads' ? db.liveUploads : db.documents;
  const chunks = buildCaseChunks(docs, caseId);
  const matchedChunks = retrieveRelevantChunks(chunks, query, 8).filter(
    (c) => c.score > 0.1
  );

  const lower = query.toLowerCase();
  const facts = db.facts.filter(
    (f) =>
      f.caseId === caseId &&
      (f.eventTitle.toLowerCase().includes(lower) ||
        f.description.toLowerCase().includes(lower) ||
        f.quote.toLowerCase().includes(lower))
  );

  const authorities = db.authorities.filter(
    (a) =>
      a.caseId === caseId &&
      (a.title.toLowerCase().includes(lower) ||
        a.citation.toLowerCase().includes(lower) ||
        a.summary.toLowerCase().includes(lower))
  );

  res.json({ chunks: matchedChunks, facts, authorities });
});

// Multi-Agent ARIA Orchestration Execution (SSE stream or JSON)
app.post('/api/cases/:caseId/orchestrate', async (req, res) => {
  const db = loadDatabase();
  const { caseId } = req.params;
  const instruction =
    typeof req.body?.instruction === 'string' ? req.body.instruction.trim() : '';
  const requestedMode = req.body?.mode as ExecutionMode | undefined;
  const corpusScope =
    req.body?.corpusScope === 'live_uploads' ? 'live_uploads' : 'demo_case';
  const stream = Boolean(req.body?.stream);

  if (!instruction) {
    return res.status(400).json({ error: 'Instruction prompt is required.' });
  }

  const targetCase = db.cases.find((c) => c.id === caseId) || db.cases[0];
  if (!targetCase) {
    return res.status(404).json({ error: 'Case not found.' });
  }

  if (stream) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const run = await executeAriaOrchestration(
      db,
      targetCase.id,
      instruction,
      requestedMode,
      corpusScope,
      (updatedRun, agents) => {
        res.write(
          `data: ${JSON.stringify({
            type: 'progress',
            run: updatedRun,
            agents,
          })}\n\n`
        );
      }
    );

    res.write(
      `data: ${JSON.stringify({ type: 'complete', run, state: loadDatabase() })}\n\n`
    );
    res.end();
    return;
  }

  const run = await executeAriaOrchestration(
    db,
    targetCase.id,
    instruction,
    requestedMode,
    corpusScope
  );
  const statusCode = run.status === 'Failed' ? 500 : 200;
  res.status(statusCode).json({ run, state: loadDatabase() });
});

// Update settings
app.patch('/api/settings', (req, res) => {
  const db = loadDatabase();
  const body = req.body || {};

  if (
    body.preferredMode === 'live_gemini' ||
    body.preferredMode === 'demo_deterministic'
  ) {
    if (body.preferredMode === 'live_gemini' && !isGeminiKeyAvailable()) {
      return res.status(400).json({
        error:
          'GEMINI_API_KEY is not configured in server secrets. Keep Demonstration Mode active or configure GEMINI_API_KEY in Settings > Secrets.',
      });
    }
    db.settings.preferredMode = body.preferredMode;
  }
  if (
    body.activeUserRole &&
    ['Presiding Arbitrator', 'Senior Counsel', 'Tribunal Secretary'].includes(
      body.activeUserRole
    )
  ) {
    db.settings.activeUserRole = body.activeUserRole as UserAccessRole;
  }
  if (typeof body.activeUserName === 'string' && body.activeUserName.trim()) {
    db.settings.activeUserName = body.activeUserName.trim();
  }
  if (typeof body.strictSourceGrounding === 'boolean') {
    db.settings.strictSourceGrounding = body.strictSourceGrounding;
  }

  saveDatabase(db);
  res.json({ settings: db.settings, state: db });
});

app.post('/api/aria/transcribe', (req, res) => {
  audioUpload.single('audio')(req, res, async (uploadErr: unknown) => {
    if (uploadErr) {
      const msg =
        uploadErr instanceof Error ? uploadErr.message : 'Audio upload error.';
      return res.status(400).json({ error: msg });
    }

    const file = req.file;
    if (!file || !file.buffer || file.buffer.length === 0) {
      return res.status(400).json({ error: 'No audio recording provided.' });
    }

    if (!isGeminiKeyAvailable()) {
      return res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured in server secrets. Configure GEMINI_API_KEY in Settings > Secrets to transcribe microphone audio.',
      });
    }

    try {
      const transcript = await transcribeAudioWithGemini(
        file.buffer,
        file.mimetype
      );
      res.json({ transcript });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Audio transcription failed.';
      res.status(502).json({ error: msg });
    }
  });
});

app.post('/api/reset-demo', (_req, res) => {
  const db = resetDatabaseToDemo();
  res.json({ state: db });
});

// Never allow /api/* requests to fall through to Vite's HTML index fallback
app.use('/api', (req, res) => {
  res.status(404).json({
    error: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
});

// Return structured JSON for Express / Multer / body-parser errors instead of HTML
app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    const status =
      typeof err === 'object' &&
      err !== null &&
      'status' in err &&
      typeof (err as { status?: unknown }).status === 'number'
        ? (err as { status: number }).status
        : 500;
    const msg =
      err instanceof Error
        ? err.message
        : 'Unexpected server error while processing request.';
    res.status(status).json({ error: msg });
  }
);

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const httpServer = http.createServer(app);
  attachAriaLiveWebSocket(httpServer);

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Arbitalis AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
