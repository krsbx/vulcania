import type {
  ArrayType,
  ScalarKind,
  ShaderStage,
  ShaderType,
  StructType,
  Texture2DType,
} from "../types.ts";

export type BuiltinVarName =
  | "vertexIndex"
  | "instanceIndex"
  | "fragCoord"
  | "frontFacing"
  | "globalInvocationId"
  | "localInvocationId"
  | "workgroupId"
  | "position"; // output builtin in vertex stage

export type BinaryOp =
  | "+"
  | "-"
  | "*"
  | "/"
  | "%"
  | "=="
  | "!="
  | "<"
  | "<="
  | ">"
  | ">="
  | "&&"
  | "||"
  | "&"
  | "|"
  | "^"
  | "<<"
  | ">>";

export type UnaryOp = "-" | "!" | "~";

export type BuiltinFn =
  | "dot"
  | "cross"
  | "normalize"
  | "length"
  | "distance"
  | "mix"
  | "clamp"
  | "step"
  | "smoothstep"
  | "min"
  | "max"
  | "abs"
  | "sin"
  | "cos"
  | "tan"
  | "pow"
  | "sqrt"
  | "floor"
  | "ceil"
  | "fract"
  | "reflect"
  | "refract"
  | "select";

export type VarRefKind =
  | "input"
  | "output"
  | "uniform"
  | "storageBuffer"
  | "texture"
  | "sampler"
  | "local"
  | "builtin";

export type ExprNode =
  | {
      readonly kind: "literal";
      readonly scalar: ScalarKind;
      readonly value: number | boolean;
      readonly type: ShaderType;
    }
  | {
      readonly kind: "var";
      readonly refKind: VarRefKind;
      readonly name: string;
      readonly id?: number;
      readonly type: ShaderType;
    }
  | {
      readonly kind: "swizzle";
      readonly base: ExprNode;
      readonly components: string;
      readonly type: ShaderType;
    }
  | {
      readonly kind: "field";
      readonly base: ExprNode;
      readonly field: string;
      readonly type: ShaderType;
    }
  | {
      readonly kind: "index";
      readonly base: ExprNode;
      readonly index: ExprNode;
      readonly type: ShaderType;
    }
  | {
      readonly kind: "construct";
      readonly targetType: ShaderType;
      readonly args: readonly ExprNode[];
      readonly type: ShaderType;
    }
  | {
      readonly kind: "binary";
      readonly op: BinaryOp;
      readonly left: ExprNode;
      readonly right: ExprNode;
      readonly type: ShaderType;
    }
  | {
      readonly kind: "unary";
      readonly op: UnaryOp;
      readonly operand: ExprNode;
      readonly type: ShaderType;
    }
  | {
      readonly kind: "call";
      readonly fn: BuiltinFn;
      readonly args: readonly ExprNode[];
      readonly type: ShaderType;
    }
  | {
      readonly kind: "sample";
      readonly texture: ExprNode;
      readonly sampler: ExprNode;
      readonly uv: ExprNode;
      readonly lod?: ExprNode;
      readonly type: ShaderType;
    }
  | {
      readonly kind: "textureLoad";
      readonly texture: ExprNode;
      readonly coord: ExprNode;
      readonly lod?: ExprNode;
      readonly type: ShaderType;
    }
  | {
      readonly kind: "bufferLoad";
      readonly buffer: ExprNode;
      readonly index: ExprNode;
      readonly type: ShaderType;
    };

export type StmtNode =
  | {
      readonly kind: "varDecl";
      readonly id: number;
      readonly name: string;
      readonly varType: ShaderType;
      readonly init?: ExprNode;
    }
  | {
      readonly kind: "assign";
      readonly target: ExprNode;
      readonly value: ExprNode;
    }
  | {
      readonly kind: "setPosition";
      readonly value: ExprNode;
    }
  | {
      readonly kind: "bufferStore";
      readonly buffer: ExprNode;
      readonly index: ExprNode;
      readonly value: ExprNode;
    }
  | {
      readonly kind: "textureStore";
      readonly texture: ExprNode;
      readonly coord: ExprNode;
      readonly value: ExprNode;
    }
  | {
      readonly kind: "if";
      readonly cond: ExprNode;
      readonly thenBlock: readonly StmtNode[];
      readonly elseBlock?: readonly StmtNode[];
    }
  | {
      readonly kind: "for";
      readonly varId: number;
      readonly varName: string;
      readonly varType: ShaderType;
      readonly init: ExprNode;
      readonly cond: ExprNode;
      readonly step: readonly StmtNode[];
      readonly body: readonly StmtNode[];
    }
  | {
      readonly kind: "discard";
    }
  | {
      readonly kind: "return";
      readonly value?: ExprNode;
    };

export interface InputDecl {
  readonly name: string;
  readonly location: number;
  readonly type: ShaderType;
}

export interface OutputDecl {
  readonly name: string;
  readonly location: number;
  readonly type: ShaderType;
}

export interface UniformDecl {
  readonly name: string;
  readonly type: StructType | ShaderType;
}

export interface TextureDecl {
  readonly name: string;
  readonly type: Texture2DType;
  readonly access: "sampled" | "readonly" | "readwrite";
}

export interface SamplerDecl {
  readonly name: string;
}

export interface StorageBufferDecl {
  readonly name: string;
  readonly elemType: ShaderType;
  readonly arrayType: ArrayType;
  readonly access: "readonly" | "readwrite";
}

export interface ShaderModuleAST {
  readonly stage: ShaderStage;
  readonly workgroupSize?: readonly [number, number, number];
  readonly inputs: readonly InputDecl[];
  readonly outputs: readonly OutputDecl[];
  readonly uniforms: readonly UniformDecl[];
  readonly textures: readonly TextureDecl[];
  readonly samplers: readonly SamplerDecl[];
  readonly storageBuffers: readonly StorageBufferDecl[];
  readonly usedBuiltins: ReadonlySet<BuiltinVarName>;
  readonly body: readonly StmtNode[];
}
