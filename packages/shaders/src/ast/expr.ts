import type {
  ArrayType,
  Bool,
  F32,
  I32,
  NumericScalarKind,
  ScalarKind,
  ScalarType,
  ShaderType,
  StructType,
  U32,
  Vec2,
  Vec3,
  Vec4,
  VectorType,
} from "../types.ts";
import type { ExprNode } from "./nodes.ts";

export interface ExprBase<T extends ShaderType> {
  readonly _type: T;
  readonly _node: ExprNode;
}

export interface WritableExprBase<T extends ShaderType> extends ExprBase<T> {
  readonly _writable: true;
}

type SwizzleVec2<E extends ScalarType<NumericScalarKind | "bool">> = {
  readonly x: Expr<E>;
  readonly y: Expr<E>;
  readonly r: Expr<E>;
  readonly g: Expr<E>;
  readonly xx: Expr<Vec2<E>>;
  readonly xy: Expr<Vec2<E>>;
  readonly yx: Expr<Vec2<E>>;
  readonly yy: Expr<Vec2<E>>;
  readonly rg: Expr<Vec2<E>>;
  readonly gr: Expr<Vec2<E>>;
};

type SwizzleVec3<E extends ScalarType<NumericScalarKind | "bool">> = SwizzleVec2<E> & {
  readonly z: Expr<E>;
  readonly b: Expr<E>;
  readonly xz: Expr<Vec2<E>>;
  readonly yz: Expr<Vec2<E>>;
  readonly zx: Expr<Vec2<E>>;
  readonly zy: Expr<Vec2<E>>;
  readonly xyz: Expr<Vec3<E>>;
  readonly rgb: Expr<Vec3<E>>;
  readonly bgr: Expr<Vec3<E>>;
  readonly zyx: Expr<Vec3<E>>;
};

type SwizzleVec4<E extends ScalarType<NumericScalarKind | "bool">> = SwizzleVec3<E> & {
  readonly w: Expr<E>;
  readonly a: Expr<E>;
  readonly xw: Expr<Vec2<E>>;
  readonly yw: Expr<Vec2<E>>;
  readonly zw: Expr<Vec2<E>>;
  readonly xyw: Expr<Vec3<E>>;
  readonly xyzw: Expr<Vec4<E>>;
  readonly rgba: Expr<Vec4<E>>;
  readonly bgra: Expr<Vec4<E>>;
};

type VectorSwizzles<T extends VectorType> = T extends VectorType<2, infer E>
  ? SwizzleVec2<E>
  : T extends VectorType<3, infer E>
    ? SwizzleVec3<E>
    : T extends VectorType<4, infer E>
      ? SwizzleVec4<E>
      : unknown;

type StructFields<T extends StructType> = {
  readonly [K in keyof T["fields"]]: Expr<T["fields"][K]>;
};

export type Expr<T extends ShaderType = ShaderType> = ExprBase<T> &
  (T extends VectorType
    ? VectorSwizzles<T>
    : T extends StructType
      ? StructFields<T>
      : unknown);

export type WritableExpr<T extends ShaderType = ShaderType> = WritableExprBase<T> & Expr<T>;

export type ScalarOrVec<E extends ScalarType<NumericScalarKind> = F32> =
  | E
  | Vec2<E>
  | Vec3<E>
  | Vec4<E>;

export type FloatLike = F32 | Vec2<F32> | Vec3<F32> | Vec4<F32>;
export type NumericScalar = F32 | I32 | U32;
export type NumericType =
  | F32
  | I32
  | U32
  | Vec2<F32>
  | Vec3<F32>
  | Vec4<F32>
  | Vec2<I32>
  | Vec3<I32>
  | Vec4<I32>
  | Vec2<U32>
  | Vec3<U32>
  | Vec4<U32>;

export type InputValue<T extends ShaderType> = T | (T extends F32 ? number : never) | (T extends Bool ? boolean : never);

export interface TextureRef {
  readonly _kind: "textureRef";
  readonly _node: ExprNode;
  readonly access: "sampled" | "readonly" | "readwrite";
}

export interface SamplerRef {
  readonly _kind: "samplerRef";
  readonly _node: ExprNode;
}

export interface StorageBufferRef<Elem extends ShaderType = ShaderType> {
  readonly _kind: "storageBufferRef";
  readonly _elemType: Elem;
  readonly _node: ExprNode;
  readonly access: "readonly" | "readwrite";
}

const SWIZZLE_CHARS = new Set(["x", "y", "z", "w", "r", "g", "b", "a"]);

function isValidSwizzle(prop: string, vecSize: number): boolean {
  if (prop.length < 1 || prop.length > 4) return false;
  const maxIdx = vecSize;
  const xyzw = "xyzw";
  const rgba = "rgba";
  let family: "xyzw" | "rgba" | null = null;
  for (const ch of prop) {
    if (!SWIZZLE_CHARS.has(ch)) return false;
    const i1 = xyzw.indexOf(ch);
    const i2 = rgba.indexOf(ch);
    if (i1 >= 0) {
      if (family === "rgba" || i1 >= maxIdx) return false;
      family = "xyzw";
    } else if (i2 >= 0) {
      if (family === "xyzw" || i2 >= maxIdx) return false;
      family = "rgba";
    }
  }
  return true;
}

function swizzleResultType(baseType: VectorType, components: string): ShaderType {
  if (components.length === 1) {
    return baseType.elem;
  }
  return {
    kind: "vector",
    size: components.length as 2 | 3 | 4,
    elem: baseType.elem,
  };
}

/**
 * Wraps an ExprNode in a Proxy that exposes typed swizzles and struct field access.
 */
export function wrapExpr<T extends ShaderType>(
  node: ExprNode,
  type: T,
  writable = false
): Expr<T> {
  const target: Record<string | symbol, unknown> = {
    _type: type,
    _node: node,
  };
  if (writable) {
    target._writable = true;
  }

  return new Proxy(target, {
    get(obj, prop) {
      if (typeof prop !== "string" || prop in obj) {
        return obj[prop];
      }
      if (type.kind === "vector" && isValidSwizzle(prop, type.size)) {
        const resType = swizzleResultType(type, prop);
        return wrapExpr(
          {
            kind: "swizzle",
            base: node,
            components: prop,
            type: resType,
          },
          resType,
          false
        );
      }
      if (type.kind === "struct" && prop in type.fields) {
        const fieldType = type.fields[prop]!;
        return wrapExpr(
          {
            kind: "field",
            base: node,
            field: prop,
            type: fieldType,
          },
          fieldType,
          false
        );
      }
      return undefined;
    },
  }) as unknown as Expr<T>;
}

/**
 * Normalizes a JS number/boolean or Expr into an ExprNode.
 */
export function toExprNode(
  val: Expr<ShaderType> | number | boolean,
  expectedScalar: ScalarKind = "f32"
): ExprNode {
  if (typeof val === "number") {
    return {
      kind: "literal",
      scalar: expectedScalar,
      value: val,
      type: { kind: "scalar", scalar: expectedScalar },
    };
  }
  if (typeof val === "boolean") {
    return {
      kind: "literal",
      scalar: "bool",
      value: val,
      type: { kind: "scalar", scalar: "bool" },
    };
  }
  return val._node;
}

export function inferTypeFromVal(
  val: Expr<ShaderType> | number | boolean,
  fallbackScalar: ScalarKind = "f32"
): ShaderType {
  if (typeof val === "number") {
    return { kind: "scalar", scalar: fallbackScalar };
  }
  if (typeof val === "boolean") {
    return { kind: "scalar", scalar: "bool" };
  }
  return val._type;
}

export type ArrayElement<A extends ArrayType> = A extends ArrayType<infer E> ? E : never;
