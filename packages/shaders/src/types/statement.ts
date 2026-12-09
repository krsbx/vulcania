import type { StmtKind } from "../enums.ts";
import type { ExprNode } from "./expression.ts";
import type { ShaderType } from "./shaders.ts";

export interface VarDeclStmtNode {
  readonly kind: typeof StmtKind.VarDecl;
  readonly id: number;
  readonly name: string;
  readonly varType: ShaderType;
  readonly init?: ExprNode;
}

export interface AssignStmtNode {
  readonly kind: typeof StmtKind.Assign;
  readonly target: ExprNode;
  readonly value: ExprNode;
}

export interface SetPositionStmtNode {
  readonly kind: typeof StmtKind.SetPosition;
  readonly value: ExprNode;
}

export interface BufferStoreStmtNode {
  readonly kind: typeof StmtKind.BufferStore;
  readonly buffer: ExprNode;
  readonly index: ExprNode;
  readonly value: ExprNode;
}

export interface TextureStoreStmtNode {
  readonly kind: typeof StmtKind.TextureStore;
  readonly texture: ExprNode;
  readonly coord: ExprNode;
  readonly value: ExprNode;
}

export interface IfStmtNode {
  readonly kind: typeof StmtKind.If;
  readonly cond: ExprNode;
  readonly thenBlock: readonly StmtNode[];
  readonly elseBlock?: readonly StmtNode[];
}

export interface ForStmtNode {
  readonly kind: typeof StmtKind.For;
  readonly varId: number;
  readonly varName: string;
  readonly varType: ShaderType;
  readonly init: ExprNode;
  readonly cond: ExprNode;
  readonly step: readonly StmtNode[];
  readonly body: readonly StmtNode[];
}

export interface DiscardStmtNode {
  readonly kind: typeof StmtKind.Discard;
}

export interface ReturnStmtNode {
  readonly kind: typeof StmtKind.Return;
  readonly value?: ExprNode;
}

export type StmtNode =
  | VarDeclStmtNode
  | AssignStmtNode
  | SetPositionStmtNode
  | BufferStoreStmtNode
  | TextureStoreStmtNode
  | IfStmtNode
  | ForStmtNode
  | DiscardStmtNode
  | ReturnStmtNode;
