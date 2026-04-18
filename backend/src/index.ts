import "dotenv/config";
import http from "node:http";
import { parseQueryWithAi } from "./ai-parser.js";
import {
  applyControlledInference,
  mergeHeuristicAndLlm,
  normalizeQueryText,
  sanitizeLlmSemanticObject,
} from "./parsed-query.js";

const PORT = Number(process.env.PORT ?? 3001);
/** Слушать все интерфейсы, чтобы iPhone по LAN доходил до сервера (не только localhost). */
const BIND_HOST = process.env.BIND_HOST?.trim() || "0.0.0.0";

function cors(res: http.ServerResponse): void {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

async function readBody(req: http.IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    cors(res);
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === "POST" && req.url === "/api/parse-query") {
    const reqId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    console.log(`[backend] ${reqId} POST /api/parse-query — request received`);

    cors(res);
    let payload: unknown;
    try {
      const raw = await readBody(req);
      payload = JSON.parse(raw);
    } catch {
      console.log(`[backend] ${reqId} invalid JSON body`);
      sendJson(res, 400, { error: "invalid_json" });
      console.log(`[backend] ${reqId} response sent status=400`);
      return;
    }

    const query =
      payload !== null &&
      typeof payload === "object" &&
      "query" in payload &&
      typeof (payload as { query: unknown }).query === "string"
        ? (payload as { query: string }).query
        : "";

    const originalFromPayload =
      payload !== null &&
      typeof payload === "object" &&
      "originalQuery" in payload &&
      typeof (payload as { originalQuery: unknown }).originalQuery === "string"
        ? (payload as { originalQuery: string }).originalQuery
        : null;

    const originalQuery = (originalFromPayload ?? query).trim();
    const normalizedQuery = normalizeQueryText(originalFromPayload ?? query);

    console.log(`[backend] ${reqId} parsed body`, {
      queryLength: originalQuery.length,
      queryPreview: originalQuery.length > 120 ? `${originalQuery.slice(0, 120)}…` : originalQuery,
    });

    if (normalizedQuery.length === 0) {
      sendJson(res, 400, { error: "empty_query" });
      console.log(`[backend] ${reqId} response sent status=400 empty_query`);
      return;
    }

    const t0 = Date.now();
    const heuristic = applyControlledInference(normalizedQuery);
    const llmResult = await parseQueryWithAi(normalizedQuery, reqId);
    const parseMs = Date.now() - t0;

    let parserSource: "remote" | "fallback";
    let semantic: ReturnType<typeof mergeHeuristicAndLlm>;

    if (llmResult.ok) {
      parserSource = "remote";
      const llmSan = sanitizeLlmSemanticObject(llmResult.raw, reqId);
      semantic = mergeHeuristicAndLlm(heuristic, llmSan);
      console.log(`[backend] ${reqId} parseQueryWithAi finished in ${parseMs}ms`, { ok: true, parserSource });
    } else {
      parserSource = "fallback";
      semantic = heuristic;
      console.log(`[backend] ${reqId} parseQueryWithAi finished in ${parseMs}ms`, {
        ok: false,
        reason: llmResult.reason,
        detail: llmResult.detail,
        parserSource,
      });
    }

    const bodyOut = {
      originalQuery,
      normalizedQuery,
      parserSource,
      ...semantic,
    };

    sendJson(res, 200, bodyOut);
    console.log(`[backend] ${reqId} response sent status=200`, { parserSource });
    return;
  }

  res.writeHead(404);
  res.end();
});

server.listen(PORT, BIND_HOST, () => {
  console.log(`[backend] listening on http://${BIND_HOST}:${PORT} (iPhone: http://<LAN-IP>:${PORT})`);
});
