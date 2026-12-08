export const MainMessageType = {
  Broadcast: "broadcast",
  RpcResult: "rpcResult",
  Close: "close",
} as const;

export type MainMessageType =
  (typeof MainMessageType)[keyof typeof MainMessageType];

export const WorkerMessageType = {
  Listening: "listening",
  Clients: "clients",
  Rpc: "rpc",
  Closed: "closed",
} as const;

export type WorkerMessageType =
  (typeof WorkerMessageType)[keyof typeof WorkerMessageType];

export const InspectorRpcOp = {
  Select: "select",
  Clear: "clear",
  NodeDetail: "nodeDetail",
} as const;

export type InspectorRpcOp =
  (typeof InspectorRpcOp)[keyof typeof InspectorRpcOp];
