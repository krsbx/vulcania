import "./io.ts";

export { Shader, ShaderBuilder, StmtBuilder } from "./ast/builder.ts";
export type { BuiltinsForStage, CompiledShader, ShaderContext } from "./ast/builder.ts";
export type {
  Expr,
  ExprBase,
  SamplerRef,
  StorageBufferRef,
  TextureRef,
  WritableExpr,
} from "./ast/expr.ts";
export type {
  BinaryOp,
  BuiltinFn,
  BuiltinVarName,
  ExprNode,
  InputDecl,
  OutputDecl,
  SamplerDecl,
  ShaderModuleAST,
  StmtNode,
  StorageBufferDecl,
  TextureDecl,
  UnaryOp,
  UniformDecl,
} from "./ast/nodes.ts";
export { computeSDL3Layout } from "./backends/backend.ts";
export type { ResourceBinding, SDL3ResourceLayout, ShaderBackend } from "./backends/backend.ts";
export { MSLBackend } from "./backends/msl/emit.ts";
export { SpirvBackend } from "./backends/spirv/emit.ts";
export { defaultShaderFormat, generateShader, saveShader } from "./io.ts";
export { t } from "./types.ts";
export type {
  ArrayType,
  Bool,
  F32,
  GeneratedShader,
  I32,
  IVec2,
  IVec3,
  IVec4,
  Mat3,
  Mat4,
  MatrixType,
  NumericScalarKind,
  SamplerType,
  SaveOptions,
  ScalarKind,
  ScalarType,
  SDL3ShaderMetadata,
  ShaderFormat,
  ShaderStage,
  ShaderType,
  StructType,
  Texture2DType,
  U32,
  UVec2,
  UVec3,
  UVec4,
  Vec2,
  Vec3,
  Vec4,
  VectorType,
} from "./types.ts";
