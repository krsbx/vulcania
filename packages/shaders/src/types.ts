/**
 * Core type definitions for @vulcania/shaders.
 *
 * Defines shader stages, output formats, SDL3 GPU metadata, and the
 * phantom-typed shader type descriptors (`t.*`).
 */

export type ShaderStage = "vertex" | "fragment" | "compute";

export type ShaderFormat = "spirv" | "msl";

export type ScalarKind = "f32" | "i32" | "u32" | "bool";

export type NumericScalarKind = "f32" | "i32" | "u32";

export interface ScalarType<K extends ScalarKind = ScalarKind> {
  readonly kind: "scalar";
  readonly scalar: K;
}

export interface VectorType<
  N extends 2 | 3 | 4 = 2 | 3 | 4,
  E extends ScalarType<NumericScalarKind | "bool"> = ScalarType<NumericScalarKind | "bool">
> {
  readonly kind: "vector";
  readonly size: N;
  readonly elem: E;
}

export interface MatrixType<N extends 3 | 4 = 3 | 4> {
  readonly kind: "matrix";
  readonly cols: N;
  readonly rows: N;
}

export interface StructType<
  Fields extends Record<string, ShaderType> = Record<string, ShaderType>
> {
  readonly kind: "struct";
  readonly fields: Fields;
}

export interface ArrayType<Elem extends ShaderType = ShaderType> {
  readonly kind: "array";
  readonly elem: Elem;
  readonly length?: number;
}

export interface Texture2DType {
  readonly kind: "texture2d";
  readonly sampledType: ScalarType<"f32">;
}

export interface SamplerType {
  readonly kind: "sampler";
}

export type ShaderType =
  | ScalarType
  | VectorType
  | MatrixType
  | StructType
  | ArrayType
  | Texture2DType
  | SamplerType;

export type F32 = ScalarType<"f32">;
export type I32 = ScalarType<"i32">;
export type U32 = ScalarType<"u32">;
export type Bool = ScalarType<"bool">;

export type Vec2<E extends ScalarType<NumericScalarKind | "bool"> = F32> = VectorType<2, E>;
export type Vec3<E extends ScalarType<NumericScalarKind | "bool"> = F32> = VectorType<3, E>;
export type Vec4<E extends ScalarType<NumericScalarKind | "bool"> = F32> = VectorType<4, E>;

export type IVec2 = Vec2<I32>;
export type IVec3 = Vec3<I32>;
export type IVec4 = Vec4<I32>;

export type UVec2 = Vec2<U32>;
export type UVec3 = Vec3<U32>;
export type UVec4 = Vec4<U32>;

export type Mat3 = MatrixType<3>;
export type Mat4 = MatrixType<4>;

/**
 * Type constructors for building shader inputs, outputs, uniforms, and buffers.
 */
export const t = {
  f32: { kind: "scalar", scalar: "f32" } as F32,
  i32: { kind: "scalar", scalar: "i32" } as I32,
  u32: { kind: "scalar", scalar: "u32" } as U32,
  bool: { kind: "scalar", scalar: "bool" } as Bool,

  vec2: { kind: "vector", size: 2, elem: { kind: "scalar", scalar: "f32" } } as Vec2<F32>,
  vec3: { kind: "vector", size: 3, elem: { kind: "scalar", scalar: "f32" } } as Vec3<F32>,
  vec4: { kind: "vector", size: 4, elem: { kind: "scalar", scalar: "f32" } } as Vec4<F32>,

  ivec2: { kind: "vector", size: 2, elem: { kind: "scalar", scalar: "i32" } } as IVec2,
  ivec3: { kind: "vector", size: 3, elem: { kind: "scalar", scalar: "i32" } } as IVec3,
  ivec4: { kind: "vector", size: 4, elem: { kind: "scalar", scalar: "i32" } } as IVec4,

  uvec2: { kind: "vector", size: 2, elem: { kind: "scalar", scalar: "u32" } } as UVec2,
  uvec3: { kind: "vector", size: 3, elem: { kind: "scalar", scalar: "u32" } } as UVec3,
  uvec4: { kind: "vector", size: 4, elem: { kind: "scalar", scalar: "u32" } } as UVec4,

  mat3: { kind: "matrix", cols: 3, rows: 3 } as Mat3,
  mat4: { kind: "matrix", cols: 4, rows: 4 } as Mat4,

  texture2d: {
    kind: "texture2d",
    sampledType: { kind: "scalar", scalar: "f32" },
  } as Texture2DType,
  sampler: { kind: "sampler" } as SamplerType,

  struct<Fields extends Record<string, ShaderType>>(fields: Fields): StructType<Fields> {
    return { kind: "struct", fields };
  },

  array<Elem extends ShaderType>(elem: Elem, length?: number): ArrayType<Elem> {
    return length !== undefined ? { kind: "array", elem, length } : { kind: "array", elem };
  },
} as const;

/**
 * SDL3 GPU shader / compute pipeline creation metadata derived from the AST.
 */
export interface SDL3ShaderMetadata {
  numSamplers: number;
  numStorageTextures: number;
  numStorageBuffers: number;
  numUniformBuffers: number;
  numReadOnlyStorageTextures?: number;
  numReadOnlyStorageBuffers?: number;
  numReadWriteStorageTextures?: number;
  numReadWriteStorageBuffers?: number;
  threadcountX?: number;
  threadcountY?: number;
  threadcountZ?: number;
}

export interface GeneratedShader {
  /** Raw bytes ready for SDL_GPUShaderCreateInfo.code / code_size */
  code: Uint8Array;
  format: ShaderFormat;
  stage: ShaderStage;
  entrypoint: string;
  /** UTF-8 source text for text formats (e.g. "msl"); undefined for binary ("spirv") */
  source?: string;
  /** Exact resource counts for SDL_CreateGPUShader / SDL_CreateGPUComputePipeline */
  sdl3: SDL3ShaderMetadata;
}

export interface SaveOptions {
  /** Emit a `<path>.meta.json` sidecar with SDL3 metadata (default: false). */
  writeMetadata?: boolean;
}
