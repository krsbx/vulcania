import type { Coordinate2D } from "@vulcania/layout";
import { SvgTransformType } from "./constant.ts";

/**
 * 2×3 affine matrix stored as SVG's six numbers — points map as
 * x' = a·x + c·y + e, y' = b·x + d·y + f. Applied to flattened geometry
 * at render time, so arcs stay correct under any affine transform.
 */
export interface Matrix2D {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

export function identityMatrix(): Matrix2D {
  return { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
}

/** Matrix product `first · second` (apply `second` to the point first). */
export function multiplyMatrix(first: Matrix2D, second: Matrix2D): Matrix2D {
  return {
    a: first.a * second.a + first.c * second.b,
    b: first.b * second.a + first.d * second.b,
    c: first.a * second.c + first.c * second.d,
    d: first.b * second.c + first.d * second.d,
    e: first.a * second.e + first.c * second.f + first.e,
    f: first.b * second.e + first.d * second.f + first.f,
  };
}

export function applyMatrix(
  matrix: Matrix2D,
  x: number,
  y: number
): Coordinate2D {
  return {
    x: matrix.a * x + matrix.c * y + matrix.e,
    y: matrix.b * x + matrix.d * y + matrix.f,
  };
}

/** Negative determinant = reflection (mirrored sweep direction). */
export function determinant(matrix: Matrix2D): number {
  return matrix.a * matrix.d - matrix.b * matrix.c;
}

/**
 * True when the matrix is a rotation (+ reflection) times a uniform
 * scale — the only affine class that maps circles to circles, i.e. the
 * only one a symbolic arc can survive exactly.
 */
export function preservesCircularity(matrix: Matrix2D): boolean {
  const { a, b, c, d } = matrix;
  const columnA = a * a + b * b;
  const columnC = c * c + d * d;
  const dot = a * c + b * d;
  const epsilon = 1e-9 * Math.max(columnA, columnC, 1);

  return Math.abs(columnA - columnC) <= epsilon && Math.abs(dot) <= epsilon;
}

const TRANSFORM_CALL = /(\w+)\s*\(([^)]*)\)/g;
const NUMBER_LIST = /[+-]?(?:\d*\.\d+|\d+\.?)(?:[eE][+-]?\d+)?/g;

/** Attribute token → enum member; SVG transform names are case-sensitive. */
function resolveTransformType(token: string): SvgTransformType {
  const resolved = Object.values(SvgTransformType).find(
    (value) => value === token
  );

  if (resolved === undefined) {
    throw new Error(`Unsupported SVG transform: ${token}`);
  }

  return resolved;
}

/**
 * Parse an SVG `transform` attribute: a list of translate / rotate /
 * scale / matrix / skewX / skewY calls, composed left-to-right (each
 * call applies to the result of everything listed before it).
 */
export function parseTransform(source: string): Matrix2D {
  let matrix = identityMatrix();

  for (const match of source.matchAll(TRANSFORM_CALL)) {
    const type = resolveTransformType(match[1]!);
    const numbers = (match[2]!.match(NUMBER_LIST) ?? []).map(Number);
    matrix = multiplyMatrix(matrix, transformCall(type, numbers));
  }

  return matrix;
}

function transformCall(type: SvgTransformType, numbers: number[]): Matrix2D {
  const n0 = numbers[0] ?? 0;
  const n1 = numbers[1] ?? 0;
  const n2 = numbers[2] ?? 0;
  const n3 = numbers[3] ?? 0;
  const n4 = numbers[4] ?? 0;
  const n5 = numbers[5] ?? 0;

  switch (type) {
    case SvgTransformType.Translate:
      return { a: 1, b: 0, c: 0, d: 1, e: n0, f: n1 };

    case SvgTransformType.Rotate: {
      const rad = (n0 * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const rotation: Matrix2D = {
        a: cos,
        b: sin,
        c: -sin,
        d: cos,
        e: 0,
        f: 0,
      };

      if (numbers.length > 1) {
        // rotate(angle cx cy) — rotate around a pivot.
        const toPivot: Matrix2D = { a: 1, b: 0, c: 0, d: 1, e: -n1, f: -n2 };
        const fromPivot: Matrix2D = { a: 1, b: 0, c: 0, d: 1, e: n1, f: n2 };
        return multiplyMatrix(fromPivot, multiplyMatrix(rotation, toPivot));
      }

      return rotation;
    }

    case SvgTransformType.Scale:
      return { a: n0, b: 0, c: 0, d: numbers.length > 1 ? n1 : n0, e: 0, f: 0 };

    case SvgTransformType.Matrix:
      return { a: n0, b: n1, c: n2, d: n3, e: n4, f: n5 };

    case SvgTransformType.SkewX: {
      const rad = (n0 * Math.PI) / 180;
      return { a: 1, b: 0, c: Math.tan(rad), d: 1, e: 0, f: 0 };
    }

    case SvgTransformType.SkewY: {
      const rad = (n0 * Math.PI) / 180;
      return { a: 1, b: Math.tan(rad), c: 0, d: 1, e: 0, f: 0 };
    }
  }
}
