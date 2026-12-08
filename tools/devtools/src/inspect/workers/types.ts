import type {
  InspectorRpcOp,
  MainMessageType,
  WorkerMessageType,
} from "./enums.ts";

export interface WorkerInitData {
  port: number;
  host: string;
}

export type MainToWorkerMessage =
  | { type: typeof MainMessageType.Broadcast; event: string; payload: unknown }
  | {
      type: typeof MainMessageType.RpcResult;
      id: number;
      status: number;
      body: unknown;
    }
  | { type: typeof MainMessageType.Close };

export type WorkerToMainMessage =
  | { type: typeof WorkerMessageType.Listening; port: number }
  | { type: typeof WorkerMessageType.Clients; count: number }
  | {
      type: typeof WorkerMessageType.Rpc;
      id: number;
      op: typeof InspectorRpcOp.Select;
      windowId?: number;
      stableId?: number;
    }
  | {
      type: typeof WorkerMessageType.Rpc;
      id: number;
      op: typeof InspectorRpcOp.Clear;
    }
  | {
      type: typeof WorkerMessageType.Rpc;
      id: number;
      op: typeof InspectorRpcOp.NodeDetail;
      windowId: number;
      stableId: number;
    }
  | { type: typeof WorkerMessageType.Closed };
