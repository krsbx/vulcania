import { colorWithOpacity, parseColor } from "@vulcania/animation";
import type { Coordinate2D } from "@vulcania/layout";
import {
  flattenPath,
  type Matrix2D,
  multiplyMatrix,
  Path2D,
  tessellatePath,
} from "@vulcania/tessellation";
import type { Painter, TextPainter } from "../paint.ts";
import type { CanvasContextOptions } from "./types.ts";

interface CanvasStateSnapshot {
  matrix: Matrix2D;
  fillStyle: string;
  strokeStyle: string;
  lineWidth: number;
  globalAlpha: number;
  font: TextPainter | null;
}

function translationMatrix(x: number, y: number): Matrix2D {
  return { a: 1, b: 0, c: 0, d: 1, e: x, f: y };
}

function rotationMatrix(angle: number): Matrix2D {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  return { a: cos, b: sin, c: -sin, d: cos, e: 0, f: 0 };
}

function scaleMatrix(x: number, y: number): Matrix2D {
  return { a: x, b: 0, c: 0, d: y, e: 0, f: 0 };
}

/**
 * Canvas-2D-shaped drawing surface over the batched renderer — the
 * flying-pan CanvasContext port with one structural change: transforms
 * are a baked affine matrix applied to geometry at emit time (flying-pan
 * forwarded them to immediate-mode GL matrices, flushing every batch).
 * Emission goes through `Painter.fillTriangles`, so everything lands in
 * the same vertex batches as widget painting.
 *
 * Mirrors the web API naming (fillStyle, beginPath, arc, save/restore…)
 * with the toolkit's conventions: single-object params in the Path2D,
 * chainable methods, colors as CSS strings parsed at emit.
 *
 * v1 limits (documented in RENDERING.md): no clip()/gradients/patterns/
 * drawImage; no miter length cap on joins; fillText translates its origin
 * but ignores rotation/scale on glyphs.
 */
export class CanvasContext {
  /** CSS color string, parsed at fill time. */
  public fillStyle: string = "#000000";
  public strokeStyle: string = "#000000";
  public lineWidth: number = 1;
  public globalAlpha: number = 1;
  /** Text renderer override; fillText throws when null. */
  public font: TextPainter | null;

  protected readonly gpu: Painter;
  protected matrix: Matrix2D;
  protected path: Path2D = new Path2D();
  protected readonly states: CanvasStateSnapshot[] = [];

  public constructor(options: CanvasContextOptions) {
    this.gpu = options.gpu;
    this.font = options.font ?? null;
    // Draw coordinates are widget-local: the origin is the seed transform.
    this.matrix = translationMatrix(options.x, options.y);
  }

  // ———————————————————————————————————— path building (web-shaped args)

  public beginPath(): this {
    this.path = new Path2D();

    return this;
  }

  public moveTo(x: number, y: number): this {
    this.path.moveTo({ x, y });

    return this;
  }

  public lineTo(x: number, y: number): this {
    this.path.lineTo({ x, y });

    return this;
  }

  public arc(
    x: number,
    y: number,
    radius: number,
    startAngle: number,
    endAngle: number,
    anticlockwise = false
  ): this {
    this.path.arc({
      center: { x, y },
      radius,
      startAngle,
      endAngle,
      anticlockwise,
    });

    return this;
  }

  public arcTo(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    radius: number
  ): this {
    const current = this.path.current;

    if (current === null) {
      throw new Error("arcTo requires a current point — call moveTo first");
    }

    this.path.arcTo({
      from: current,
      via: { x: x1, y: y1 },
      to: { x: x2, y: y2 },
      radius,
    });

    return this;
  }

  public rect(x: number, y: number, width: number, height: number): this {
    this.path.rect({ x, y, width, height });

    return this;
  }

  public quadraticCurveTo(
    cpx: number,
    cpy: number,
    x: number,
    y: number
  ): this {
    this.path.quadraticCurveTo({ control: { x: cpx, y: cpy }, to: { x, y } });

    return this;
  }

  public bezierCurveTo(
    cp1x: number,
    cp1y: number,
    cp2x: number,
    cp2y: number,
    x: number,
    y: number
  ): this {
    this.path.bezierCurveTo({
      control1: { x: cp1x, y: cp1y },
      control2: { x: cp2x, y: cp2y },
      to: { x, y },
    });

    return this;
  }

  public closePath(): this {
    this.path.closePath();

    return this;
  }

  // ———————————————————————————————————— filling / stroking

  /**
   * Tessellate a path and emit it as triangles through the baked matrix.
   * Defaults to the internal path built since beginPath (web's fill();
   * the argument form is web's fill(path) — used by the SVG renderer).
   */
  public fill(path: Path2D = this.path): this {
    const { positions } = tessellatePath(path);

    this.emitTriangles(
      positions,
      colorWithOpacity(parseColor(this.fillStyle), this.globalAlpha)
    );

    return this;
  }

  /**
   * Stroke a path by expanding it into quads (miter joins, butt caps).
   * Defaults to the internal path; the argument form is web's
   * stroke(path). Each flattened segment becomes two triangles.
   */
  public stroke(path: Path2D = this.path): this {
    const halfWidth = this.lineWidth / 2;
    const polylines = flattenPath(path);
    const positions: number[] = [];

    for (const polyline of polylines) {
      const { points, closed } = polyline;
      const n = points.length;
      if (n < 2) continue;

      const offsets = this.computeStrokeOffsets(points, closed, halfWidth);
      const segmentCount = closed ? n : n - 1;

      for (let i = 0; i < segmentCount; i++) {
        const j = (i + 1) % n;
        const p1 = points[i]!;
        const p2 = points[j]!;
        const o1 = offsets[i]!;
        const o2 = offsets[j]!;

        // Left / right side vertices at each endpoint
        const l1x = p1.x + o1.x;
        const l1y = p1.y + o1.y;
        const r1x = p1.x - o1.x;
        const r1y = p1.y - o1.y;
        const l2x = p2.x + o2.x;
        const l2y = p2.y + o2.y;
        const r2x = p2.x - o2.x;
        const r2y = p2.y - o2.y;

        positions.push(
          l1x,
          l1y,
          r1x,
          r1y,
          l2x,
          l2y,
          r1x,
          r1y,
          r2x,
          r2y,
          l2x,
          l2y
        );
      }
    }

    this.emitTriangles(
      positions,
      colorWithOpacity(parseColor(this.strokeStyle), this.globalAlpha)
    );

    return this;
  }

  /** Fill a rectangle — independent of the current path (web behavior). */
  public fillRect(x: number, y: number, width: number, height: number): this {
    const corners = this.transformQuad(x, y, width, height);
    const positions = [
      corners[0]!.x,
      corners[0]!.y,
      corners[1]!.x,
      corners[1]!.y,
      corners[2]!.x,
      corners[2]!.y,
      corners[0]!.x,
      corners[0]!.y,
      corners[2]!.x,
      corners[2]!.y,
      corners[3]!.x,
      corners[3]!.y,
    ];

    // Corners are already in screen space — emit without re-transforming.
    this.gpu.fillTriangles({
      positions,
      color: colorWithOpacity(parseColor(this.fillStyle), this.globalAlpha),
    });

    return this;
  }

  /** Stroke a rectangle as four quads — independent of the current path. */
  public strokeRect(x: number, y: number, width: number, height: number): this {
    const corners = this.transformQuad(x, y, width, height);
    const halfWidth = this.lineWidth / 2;
    const positions: number[] = [];

    for (let i = 0; i < 4; i++) {
      const p1 = corners[i]!;
      const p2 = corners[(i + 1) % 4]!;

      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.hypot(dx, dy);

      if (len === 0) continue;

      const ox = (-dy / len) * halfWidth;
      const oy = (dx / len) * halfWidth;

      positions.push(
        p1.x + ox,
        p1.y + oy,
        p1.x - ox,
        p1.y - oy,
        p2.x + ox,
        p2.y + oy,
        p1.x - ox,
        p1.y - oy,
        p2.x - ox,
        p2.y - oy,
        p2.x + ox,
        p2.y + oy
      );
    }

    // Corners are already in screen space — emit without re-transforming.
    this.gpu.fillTriangles({
      positions,
      color: colorWithOpacity(parseColor(this.strokeStyle), this.globalAlpha),
    });

    return this;
  }

  // ———————————————————————————————————— text

  public fillText(text: string, x: number, y: number): this {
    if (this.font === null) {
      throw new Error(
        "fillText requires a font — pass one via Canvas({ font })"
      );
    }

    // v1: the origin rides the matrix; glyph size/rotation don't.
    const origin = this.transformPoint(x, y);

    this.font.draw(this.gpu, {
      x: origin.x,
      y: origin.y,
      text,
      tint: colorWithOpacity(parseColor(this.fillStyle), this.globalAlpha),
    });

    return this;
  }

  public measureText(text: string): { width: number } {
    if (this.font === null) {
      throw new Error(
        "measureText requires a font — pass one via Canvas({ font })"
      );
    }

    if (!this.font.measure) {
      throw new Error("The active font has no measure implementation");
    }

    return { width: this.font.measure(text).width };
  }

  // ———————————————————————————————————— transforms (baked matrix)

  public translate(x: number, y: number): this {
    return this.transformMatrix(translationMatrix(x, y));
  }

  public rotate(angle: number): this {
    return this.transformMatrix(rotationMatrix(angle));
  }

  public scale(x: number, y: number): this {
    return this.transformMatrix(scaleMatrix(x, y));
  }

  /** Compose a raw matrix (the SVG scene renderer's entry point). */
  public transform(matrix: Matrix2D): this {
    return this.transformMatrix(matrix);
  }

  public save(): this {
    this.states.push({
      matrix: this.matrix,
      fillStyle: this.fillStyle,
      strokeStyle: this.strokeStyle,
      lineWidth: this.lineWidth,
      globalAlpha: this.globalAlpha,
      font: this.font,
    });

    return this;
  }

  public restore(): this {
    const state = this.states.pop();

    if (!state) return this;

    this.matrix = state.matrix;
    this.fillStyle = state.fillStyle;
    this.strokeStyle = state.strokeStyle;
    this.lineWidth = state.lineWidth;
    this.globalAlpha = state.globalAlpha;
    this.font = state.font;

    return this;
  }

  // ———————————————————————————————————— internals

  private transformMatrix(matrix: Matrix2D): this {
    this.matrix = multiplyMatrix(this.matrix, matrix);

    return this;
  }

  /** Map flat positions through the baked matrix and queue them. */
  private emitTriangles(positions: number[], color: number): void {
    const transformed = new Array<number>(positions.length);

    for (let i = 0; i < positions.length; i += 2) {
      const p = this.transformPoint(positions[i]!, positions[i + 1]!);
      transformed[i] = p.x;
      transformed[i + 1] = p.y;
    }

    this.gpu.fillTriangles({ positions: transformed, color });
  }

  private transformPoint(x: number, y: number): Coordinate2D {
    return {
      x: this.matrix.a * x + this.matrix.c * y + this.matrix.e,
      y: this.matrix.b * x + this.matrix.d * y + this.matrix.f,
    };
  }

  private transformQuad(
    x: number,
    y: number,
    width: number,
    height: number
  ): Coordinate2D[] {
    return [
      this.transformPoint(x, y),
      this.transformPoint(x + width, y),
      this.transformPoint(x + width, y + height),
      this.transformPoint(x, y + height),
    ];
  }

  /**
   * Miter offset vector at each polyline vertex — perpendicular to the
   * local stroke direction; adding gives the left side, subtracting the
   * right. Interior vertices miter along the incoming/outgoing bisector;
   * open endpoints use the single adjacent segment's normal; anti-parallel
   * foldback (180°) falls back to the incoming normal (bevel).
   */
  private computeStrokeOffsets(
    points: Coordinate2D[],
    closed: boolean,
    halfWidth: number
  ): Coordinate2D[] {
    const n = points.length;
    const offsets: Coordinate2D[] = new Array(n);

    for (let i = 0; i < n; i++) {
      const cur = points[i]!;
      const prev = closed
        ? points[(i - 1 + n) % n]!
        : points[Math.max(0, i - 1)]!;
      const next = closed
        ? points[(i + 1) % n]!
        : points[Math.min(n - 1, i + 1)]!;

      const dInX = cur.x - prev.x;
      const dInY = cur.y - prev.y;
      const dOutX = next.x - cur.x;
      const dOutY = next.y - cur.y;

      const lenIn = Math.hypot(dInX, dInY);
      const lenOut = Math.hypot(dOutX, dOutY);

      // Perpendicular of the incoming direction (unit). Used for the miter
      // projection denominator and as the fallback normal. Open-path
      // endpoints have no incoming/outgoing segment (prev/next clamp to
      // the vertex) — fall back to the adjacent segment's normal there, so
      // butt caps keep the full width (flying-pan's clamp produced a
      // zero-width cap vertex).
      let perpInX = 0;
      let perpInY = 0;
      if (lenIn > 0) {
        perpInX = -dInY / lenIn;
        perpInY = dInX / lenIn;
      } else if (lenOut > 0) {
        perpInX = -dOutY / lenOut;
        perpInY = dOutX / lenOut;
      }

      // Sum of unit incoming + outgoing directions → tangent bisector.
      let bisectX = 0;
      let bisectY = 0;
      if (lenIn > 0) {
        bisectX += dInX / lenIn;
        bisectY += dInY / lenIn;
      }
      if (lenOut > 0) {
        bisectX += dOutX / lenOut;
        bisectY += dOutY / lenOut;
      }

      const bisectLen = Math.hypot(bisectX, bisectY);

      if (bisectLen < 1e-6) {
        // Anti-parallel reversal — use incoming normal (bevel).
        offsets[i] = { x: perpInX * halfWidth, y: perpInY * halfWidth };
        continue;
      }

      // Miter normal = perpendicular of the tangent bisector.
      const miterX = -bisectY / bisectLen;
      const miterY = bisectX / bisectLen;

      // Scale miter so its projection onto perpIn equals halfWidth.
      const proj = miterX * perpInX + miterY * perpInY;
      if (Math.abs(proj) < 1e-6) {
        offsets[i] = { x: perpInX * halfWidth, y: perpInY * halfWidth };
      } else {
        const scale = halfWidth / proj;
        offsets[i] = { x: miterX * scale, y: miterY * scale };
      }
    }

    return offsets;
  }
}
