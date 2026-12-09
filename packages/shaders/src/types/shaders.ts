import type {
  NumericScalarKind,
  ScalarKind,
  ShaderTypeKind,
} from "../enums.ts";
import type { IntRange } from "./shared.ts";

export interface ScalarType<K extends ScalarKind = ScalarKind> {
  readonly kind: typeof ShaderTypeKind.Scalar;
  readonly scalar: K;
}

export interface VectorType<
  N extends IntRange<2, 4> = IntRange<2, 4>,
  E extends ScalarType<NumericScalarKind | typeof ScalarKind.bool> = ScalarType<
    NumericScalarKind | typeof ScalarKind.bool
  >,
> {
  readonly kind: typeof ShaderTypeKind.Vector;
  readonly size: N;
  readonly elem: E;
}

export interface MatrixType<N extends IntRange<3, 4> = IntRange<3, 4>> {
  readonly kind: typeof ShaderTypeKind.Matrix;
  readonly cols: N;
  readonly rows: N;
}

export interface StructType<
  Fields extends Record<string, ShaderType> = Record<string, ShaderType>,
> {
  readonly kind: typeof ShaderTypeKind.Struct;
  readonly fields: Fields;
}

export interface ArrayType<Elem extends ShaderType = ShaderType> {
  readonly kind: typeof ShaderTypeKind.Array;
  readonly elem: Elem;
  readonly length?: number;
}

export interface Texture2DType {
  readonly kind: typeof ShaderTypeKind.Texture2D;
  readonly sampledType: ScalarType<typeof ScalarKind.f32>;
}

export interface SamplerType {
  readonly kind: typeof ShaderTypeKind.Sampler;
}

export type ShaderType =
  | ScalarType
  | VectorType
  | MatrixType
  | StructType
  | ArrayType
  | Texture2DType
  | SamplerType;
