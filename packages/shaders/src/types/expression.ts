import type {
  BinaryOp,
  BuiltinFn,
  ExprKind,
  ScalarKind,
  UnaryOp,
  VarRefKind,
} from "../enums.ts";
import type { ShaderType } from "./shaders.ts";

export interface LiteralExprNode {
  readonly kind: typeof ExprKind.Literal;
  readonly scalar: ScalarKind;
  readonly value: number | boolean;
  readonly type: ShaderType;
}

export interface VarExprNode {
  readonly kind: typeof ExprKind.Var;
  readonly refKind: VarRefKind;
  readonly name: string;
  readonly id?: number;
  readonly type: ShaderType;
}

export interface SwizzleExprNode {
  readonly kind: typeof ExprKind.Swizzle;
  readonly base: ExprNode;
  readonly components: string;
  readonly type: ShaderType;
}

export interface FieldExprNode {
  readonly kind: typeof ExprKind.Field;
  readonly base: ExprNode;
  readonly field: string;
  readonly type: ShaderType;
}

export interface IndexExprNode {
  readonly kind: typeof ExprKind.Index;
  readonly base: ExprNode;
  readonly index: ExprNode;
  readonly type: ShaderType;
}

export interface ConstructExprNode {
  readonly kind: typeof ExprKind.Construct;
  readonly targetType: ShaderType;
  readonly args: readonly ExprNode[];
  readonly type: ShaderType;
}

export interface BinaryExprNode {
  readonly kind: typeof ExprKind.Binary;
  readonly op: BinaryOp;
  readonly left: ExprNode;
  readonly right: ExprNode;
  readonly type: ShaderType;
}

export interface UnaryExprNode {
  readonly kind: typeof ExprKind.Unary;
  readonly op: UnaryOp;
  readonly operand: ExprNode;
  readonly type: ShaderType;
}

export interface CallExprNode {
  readonly kind: typeof ExprKind.Call;
  readonly fn: BuiltinFn;
  readonly args: readonly ExprNode[];
  readonly type: ShaderType;
}

export interface SampleExprNode {
  readonly kind: typeof ExprKind.Sample;
  readonly texture: ExprNode;
  readonly sampler: ExprNode;
  readonly uv: ExprNode;
  readonly lod?: ExprNode;
  readonly type: ShaderType;
}

export interface TextureLoadExprNode {
  readonly kind: typeof ExprKind.TextureLoad;
  readonly texture: ExprNode;
  readonly coord: ExprNode;
  readonly lod?: ExprNode;
  readonly type: ShaderType;
}

export interface BufferLoadExprNode {
  readonly kind: typeof ExprKind.BufferLoad;
  readonly buffer: ExprNode;
  readonly index: ExprNode;
  readonly type: ShaderType;
}

export type ExprNode =
  | LiteralExprNode
  | VarExprNode
  | SwizzleExprNode
  | FieldExprNode
  | IndexExprNode
  | ConstructExprNode
  | BinaryExprNode
  | UnaryExprNode
  | CallExprNode
  | SampleExprNode
  | TextureLoadExprNode
  | BufferLoadExprNode;
