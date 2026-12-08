import { readFile } from "node:fs/promises";
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import { parentPort, workerData } from "node:worker_threads";
import {
  InspectorRpcOp,
  MainMessageType,
  WorkerMessageType,
} from "./enums.ts";
import type {
  MainToWorkerMessage,
  WorkerInitData,
  WorkerToMainMessage,
} from "./types.ts";

if (parentPort) {
  const port = parentPort;
  const init = workerData as WorkerInitData;
  const clients = new Set<ServerResponse>();
  let nextRpcId = 1;
  const pendingRpc = new Map<
    number,
    (res: { status: number; body: unknown }) => void
  >();

  const notifyClients = (): void => {
    port.postMessage({
      type: WorkerMessageType.Clients,
      count: clients.size,
    } satisfies WorkerToMainMessage);
  };

  const callMain = (
    build: (id: number) => WorkerToMainMessage
  ): Promise<{ status: number; body: unknown }> => {
    const id = nextRpcId++;
    return new Promise((resolve) => {
      pendingRpc.set(id, resolve);
      port.postMessage(build(id));
    });
  };

  const server: Server = createServer((req, res) => {
    void route(req, res);
  });

  const route = async (
    req: IncomingMessage,
    res: ServerResponse
  ): Promise<void> => {
    const url = new URL(req.url ?? "/", "http://localhost");
    try {
      if (req.method === "GET" && url.pathname === "/") {
        const html = await readFile(
          new URL("../ui/inspect.html", import.meta.url),
          "utf8"
        );
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end(html);
        return;
      }

      if (req.method === "GET" && url.pathname === "/events") {
        res.writeHead(200, {
          "content-type": "text/event-stream",
          "cache-control": "no-cache",
          connection: "keep-alive",
        });
        res.write("retry: 1000\n\n");
        clients.add(res);
        notifyClients();
        req.on("close", () => {
          clients.delete(res);
          notifyClients();
        });
        return;
      }

      if (req.method === "POST" && url.pathname === "/select") {
        const body = JSON.parse(await readBody(req)) as {
          windowId?: number;
          stableId?: number;
        };
        const result = await callMain((id) => ({
          type: WorkerMessageType.Rpc,
          id,
          op: InspectorRpcOp.Select,
          windowId: body.windowId,
          stableId: body.stableId,
        }));
        res.writeHead(result.status, { "content-type": "application/json" });
        res.end(JSON.stringify(result.body));
        return;
      }

      if (req.method === "POST" && url.pathname === "/clear") {
        const result = await callMain((id) => ({
          type: WorkerMessageType.Rpc,
          id,
          op: InspectorRpcOp.Clear,
        }));
        res.writeHead(result.status, { "content-type": "application/json" });
        res.end(JSON.stringify(result.body));
        return;
      }

      if (req.method === "GET" && url.pathname === "/api/node") {
        const windowId = Number(url.searchParams.get("windowId"));
        const stableId = Number(url.searchParams.get("stableId"));
        const result = await callMain((id) => ({
          type: WorkerMessageType.Rpc,
          id,
          op: InspectorRpcOp.NodeDetail,
          windowId,
          stableId,
        }));
        res.writeHead(result.status, { "content-type": "application/json" });
        res.end(JSON.stringify(result.body));
        return;
      }

      res.writeHead(404, { "content-type": "text/plain" });
      res.end("not found");
    } catch (error) {
      res.writeHead(500, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: String(error) }));
    }
  };

  port.on("message", (msg: MainToWorkerMessage) => {
    if (msg.type === MainMessageType.Broadcast) {
      if (clients.size === 0) return;
      const chunk = `event: ${msg.event}\ndata: ${JSON.stringify(msg.payload)}\n\n`;
      for (const client of clients) client.write(chunk);
      return;
    }

    if (msg.type === MainMessageType.RpcResult) {
      const resolve = pendingRpc.get(msg.id);
      if (resolve) {
        pendingRpc.delete(msg.id);
        resolve({ status: msg.status, body: msg.body });
      }
      return;
    }

    if (msg.type === MainMessageType.Close) {
      for (const client of clients) client.end();
      clients.clear();
      server.close(() => {
        port.postMessage({
          type: WorkerMessageType.Closed,
        } satisfies WorkerToMainMessage);
      });
    }
  });

  server.listen(init.port, init.host, () => {
    const address = server.address();
    const boundPort =
      typeof address === "object" && address ? address.port : init.port;
    port.postMessage({
      type: WorkerMessageType.Listening,
      port: boundPort,
    } satisfies WorkerToMainMessage);
  });
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = "";
    req.setEncoding("utf8");
    req.on("data", (chunk: string) => {
      body += chunk;
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}
