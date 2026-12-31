import { describe, expect, it } from "bun:test";
import {
  InspectorRpcOp,
  MainMessageType,
  WorkerMessageType,
} from "./enums.ts";

describe("inspector worker enums", () => {
  it("defines expected MainMessageType values", () => {
    expect(MainMessageType).toEqual({
      Broadcast: "broadcast",
      RpcResult: "rpcResult",
      Close: "close",
    });
  });

  it("defines expected WorkerMessageType values", () => {
    expect(WorkerMessageType).toEqual({
      Listening: "listening",
      Clients: "clients",
      Rpc: "rpc",
      Closed: "closed",
    });
  });

  it("defines expected InspectorRpcOp values", () => {
    expect(InspectorRpcOp).toEqual({
      Select: "select",
      Clear: "clear",
      NodeDetail: "nodeDetail",
    });
  });
});
