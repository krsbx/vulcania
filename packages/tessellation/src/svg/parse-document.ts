import { Path2D } from "../path2d/index.ts";
import { identityMatrix, multiplyMatrix, parseTransform } from "./matrix.ts";
import type { Matrix2D } from "./matrix.ts";
import { parseSvgPath } from "./parse-path.ts";
import type { SvgRect, SvgScene, SvgStroke } from "./types.ts";

/** Per-node inherited presentation state. */
interface Presentation {
  fill: string | null;
  stroke: string | null;
  strokeWidth: number;
  /** Product of `opacity` attrs down the tree. */
  opacity: number;
  /** Product of `fill-opacity` attrs down the tree. */
  fillOpacity: number;
}

const ROOT_PRESENTATION: Presentation = {
  fill: "#000000",
  stroke: null,
  strokeWidth: 1,
  opacity: 1,
  fillOpacity: 1,
};

const TAG =
  /<(\/?)([\w:-]+)((?:\s+[\w:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g;
const ATTRIBUTE = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
const NOISE =
  /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>/g;

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&apos;": "'",
};

/**
 * Parse a minimal SVG document into a {@link SvgScene} — pure geometry,
 * no rendering: shapes become `Path2D`s in user units, transforms stay
 * symbolic per-item matrices, colors stay raw strings.
 *
 * Subset: `<svg>` (viewBox, width/height), `<g>`, `path`, `rect` (equal
 * rx/ry rounding), `circle`, `ellipse`, `polygon`, `polyline`, `line`.
 * Anything else is skipped with its whole subtree. Units: bare numbers,
 * `px`, and `%` (resolved against the viewBox axis; radii against the
 * half-diagonal, per spec). Entities are decoded; comments, CDATA,
 * processing instructions and DOCTYPE are ignored. Attribute values
 * containing `>` are not supported by the tokenizer.
 */
export function parseSvgDocument(source: string): SvgScene {
  return new DocumentParser(source.replace(NOISE, "")).parse();
}

class DocumentParser {
  protected readonly scene: SvgScene = {
    width: null,
    height: null,
    viewBox: null,
    items: [],
  };

  protected matrixStack: Matrix2D[] = [identityMatrix()];
  protected presentationStack: Presentation[] = [ROOT_PRESENTATION];
  /** Open-tag depth of the subtree currently being skipped. */
  protected skipDepth = 0;

  public constructor(protected readonly source: string) {}

  public parse(): SvgScene {
    for (const match of this.source.matchAll(TAG)) {
      const [, closing, rawName, rawAttributes, selfClosing] = match;
      const name = rawName!.replace(/^[\w-]+:/, "").toLowerCase();

      if (closing) {
        this.closeTag();
        continue;
      }

      const attributes = this.parseAttributes(rawAttributes!);

      if (this.skipDepth > 0) {
        if (!selfClosing) this.skipDepth++;
        continue;
      }

      this.openTag(name, attributes, selfClosing === "/");
    }

    return this.scene;
  }

  // ———————————————————————————————————— traversal

  protected openTag(
    name: string,
    attributes: Record<string, string>,
    selfClosing: boolean
  ): void {
    if (name === "svg") {
      if (this.scene.viewBox === null) {
        this.scene.width = attributes.width
          ? resolveLength(attributes.width, this.basisX())
          : null;
        this.scene.height = attributes.height
          ? resolveLength(attributes.height, this.basisY())
          : null;
        this.scene.viewBox = attributes.viewBox
          ? parseViewBox(attributes.viewBox)
          : null;
      }

      if (!selfClosing) this.matrixStack.push(this.currentMatrix());
      return;
    }

    if (name === "g") {
      this.matrixStack.push(
        multiplyMatrix(
          this.currentMatrix(),
          attributes.transform
            ? parseTransform(attributes.transform)
            : identityMatrix()
        )
      );
      this.presentationStack.push(this.inheritPresentation(attributes));

      if (selfClosing) {
        this.matrixStack.pop();
        this.presentationStack.pop();
      }
      return;
    }

    const shapePath = this.shapePath(name, attributes);

    if (shapePath === null) {
      // Unknown element (or a shape without usable data) — skip its subtree.
      if (!selfClosing) this.skipDepth++;
      return;
    }

    const presentation = this.inheritPresentation(attributes);
    const stroke: SvgStroke | null = presentation.stroke
      ? { color: presentation.stroke, width: presentation.strokeWidth }
      : null;

    this.scene.items.push({
      path: shapePath,
      matrix: this.currentMatrix(),
      fill: presentation.fill,
      stroke,
      opacity: presentation.opacity * presentation.fillOpacity,
    });
  }

  protected closeTag(): void {
    if (this.skipDepth > 0) {
      this.skipDepth--;
      return;
    }

    if (this.matrixStack.length > 1) this.matrixStack.pop();
    if (this.presentationStack.length > 1) this.presentationStack.pop();
  }

  protected currentMatrix(): Matrix2D {
    return this.matrixStack[this.matrixStack.length - 1]!;
  }

  /** Merge a node's presentation attributes over the inherited state. */
  protected inheritPresentation(
    attributes: Record<string, string>
  ): Presentation {
    const parent = this.presentationStack[this.presentationStack.length - 1]!;
    const next: Presentation = { ...parent };

    if (attributes.fill !== undefined) {
      next.fill = attributes.fill === "none" ? null : attributes.fill;
    }

    if (attributes.stroke !== undefined) {
      next.stroke = attributes.stroke === "none" ? null : attributes.stroke;
    }

    if (attributes["stroke-width"] !== undefined) {
      next.strokeWidth = resolveLength(
        attributes["stroke-width"]!,
        this.basisDiagonal()
      );
    }

    if (attributes.opacity !== undefined) {
      next.opacity *= parseAlpha(attributes.opacity);
    }

    if (attributes["fill-opacity"] !== undefined) {
      next.fillOpacity *= parseAlpha(attributes["fill-opacity"]!);
    }

    return next;
  }

  // ———————————————————————————————————— shapes → Path2D

  protected shapePath(
    name: string,
    attributes: Record<string, string>
  ): Path2D | null {
    switch (name) {
      case "path":
        return attributes.d ? parseSvgPath(attributes.d) : null;
      case "rect":
        return this.rectPath(attributes);
      case "circle":
        return this.circlePath(attributes);
      case "ellipse":
        return this.ellipsePath(attributes);
      case "polygon":
        return this.pointsPath(attributes.points, true);
      case "polyline":
        return this.pointsPath(attributes.points, false);
      case "line":
        return this.linePath(attributes);
      default:
        return null;
    }
  }

  protected rectPath(attributes: Record<string, string>): Path2D | null {
    const x = resolveLength(attributes.x ?? "0", this.basisX());
    const y = resolveLength(attributes.y ?? "0", this.basisY());
    const width = resolveLength(attributes.width ?? "0", this.basisX());
    const height = resolveLength(attributes.height ?? "0", this.basisY());

    if (width <= 0 || height <= 0) return null;

    const rx =
      attributes.rx !== undefined
        ? resolveLength(attributes.rx, this.basisDiagonal())
        : 0;
    const ry =
      attributes.ry !== undefined
        ? resolveLength(attributes.ry, this.basisDiagonal())
        : rx;

    // Clamp per spec, then treat unequal radii as sharp corners (the
    // common real-world values are none or equal).
    const radius = Math.min(rx, ry, width / 2, height / 2);

    const path = new Path2D();

    if (radius <= 0) {
      path.rect({ x, y, width, height });
      return path;
    }

    // Equal radii: circular rounded corners as symbolic arcs.
    path
      .moveTo({ x: x + radius, y })
      .lineTo({ x: x + width - radius, y })
      .arc({
        center: { x: x + width - radius, y: y + radius },
        radius,
        startAngle: -Math.PI / 2,
        endAngle: 0,
      })
      .lineTo({ x: x + width, y: y + height - radius })
      .arc({
        center: { x: x + width - radius, y: y + height - radius },
        radius,
        startAngle: 0,
        endAngle: Math.PI / 2,
      })
      .lineTo({ x: x + radius, y: y + height })
      .arc({
        center: { x: x + radius, y: y + height - radius },
        radius,
        startAngle: Math.PI / 2,
        endAngle: Math.PI,
      })
      .lineTo({ x, y: y + radius })
      .arc({
        center: { x: x + radius, y: y + radius },
        radius,
        startAngle: Math.PI,
        endAngle: (3 * Math.PI) / 2,
      })
      .closePath();

    return path;
  }

  protected circlePath(attributes: Record<string, string>): Path2D | null {
    const radius = resolveLength(attributes.r ?? "0", this.basisDiagonal());

    if (radius <= 0) return null;

    return this.ringPath(
      resolveLength(attributes.cx ?? "0", this.basisX()),
      resolveLength(attributes.cy ?? "0", this.basisY()),
      radius
    );
  }

  protected ellipsePath(attributes: Record<string, string>): Path2D | null {
    const rx = resolveLength(attributes.rx ?? "0", this.basisDiagonal());
    const ry = resolveLength(attributes.ry ?? "0", this.basisDiagonal());

    if (rx <= 0 || ry <= 0) return null;

    const cx = resolveLength(attributes.cx ?? "0", this.basisX());
    const cy = resolveLength(attributes.cy ?? "0", this.basisY());

    if (Math.abs(rx - ry) <= 1e-6 * Math.max(rx, ry)) {
      return this.ringPath(cx, cy, rx);
    }

    // Ellipse in user units as four kappa cubics — canvas-side transforms
    // handle any squashing, so the user-unit shape is all we need.
    const path = new Path2D();
    const kappa = 0.5522847498307936; // 4/3 · tan(π/8)
    const kx = rx * kappa;
    const ky = ry * kappa;

    path
      .moveTo({ x: cx + rx, y: cy })
      .bezierCurveTo({
        control1: { x: cx + rx, y: cy + ky },
        control2: { x: cx + kx, y: cy + ry },
        to: { x: cx, y: cy + ry },
      })
      .bezierCurveTo({
        control1: { x: cx - kx, y: cy + ry },
        control2: { x: cx - rx, y: cy + ky },
        to: { x: cx - rx, y: cy },
      })
      .bezierCurveTo({
        control1: { x: cx - rx, y: cy - ky },
        control2: { x: cx - kx, y: cy - ry },
        to: { x: cx, y: cy - ry },
      })
      .bezierCurveTo({
        control1: { x: cx + kx, y: cy - ry },
        control2: { x: cx + rx, y: cy - ky },
        to: { x: cx + rx, y: cy },
      })
      .closePath();

    return path;
  }

  protected pointsPath(
    raw: string | undefined,
    closed: boolean
  ): Path2D | null {
    if (!raw) return null;

    const numbers = raw
      .split(/[\s,]+/)
      .filter(Boolean)
      .map(Number);

    if (numbers.length < 4 || numbers.some((n) => !Number.isFinite(n))) {
      return null;
    }

    const path = new Path2D();
    path.moveTo({ x: numbers[0]!, y: numbers[1]! });

    for (let i = 2; i + 1 < numbers.length; i += 2) {
      path.lineTo({ x: numbers[i]!, y: numbers[i + 1]! });
    }

    if (closed) path.closePath();

    return path;
  }

  protected linePath(attributes: Record<string, string>): Path2D | null {
    const path = new Path2D();
    path.moveTo({
      x: resolveLength(attributes.x1 ?? "0", this.basisX()),
      y: resolveLength(attributes.y1 ?? "0", this.basisY()),
    });
    path.lineTo({
      x: resolveLength(attributes.x2 ?? "0", this.basisX()),
      y: resolveLength(attributes.y2 ?? "0", this.basisY()),
    });

    return path;
  }

  /** Full circle as two symbolic arcs + close. */
  protected ringPath(cx: number, cy: number, radius: number): Path2D {
    return new Path2D()
      .moveTo({ x: cx + radius, y: cy })
      .arc({
        center: { x: cx, y: cy },
        radius,
        startAngle: 0,
        endAngle: Math.PI,
      })
      .arc({
        center: { x: cx, y: cy },
        radius,
        startAngle: Math.PI,
        endAngle: 2 * Math.PI,
      })
      .closePath();
  }

  // ———————————————————————————————————— attributes

  protected parseAttributes(raw: string): Record<string, string> {
    const attributes: Record<string, string> = {};

    for (const match of raw.matchAll(ATTRIBUTE)) {
      // Keys keep their case — SVG attribute names are case-sensitive
      // (`viewBox`); element names are lowercased in openTag instead.
      attributes[match[1]!] = decodeEntities(match[2] ?? match[3] ?? "");
    }

    return attributes;
  }

  // % bases per SVG spec: x-axis lengths → viewBox width, y-axis → height,
  // radii and stroke-width → the diagonal divided by √2.
  protected basisX(): number {
    return this.scene.viewBox?.width ?? 0;
  }

  protected basisY(): number {
    return this.scene.viewBox?.height ?? 0;
  }

  protected basisDiagonal(): number {
    const { width, height } = this.scene.viewBox ?? { width: 0, height: 0 };

    return Math.sqrt(width * width + height * height) / Math.SQRT2;
  }
}

function decodeEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCodePoint(parseInt(hex!, 16))
    )
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec!, 10)))
    .replace(/&(?:amp|lt|gt|quot|apos);/g, (entity) => ENTITIES[entity]!);
}

/** Length with optional px/% — % resolves against the given basis. */
function resolveLength(raw: string, percentBasis: number): number {
  const value = parseFloat(raw);

  if (!Number.isFinite(value)) return 0;

  if (raw.trimEnd().endsWith("%")) {
    return (value / 100) * percentBasis;
  }

  return value; // bare numbers and px are user units here
}

function parseAlpha(raw: string): number {
  const value = parseFloat(raw);

  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 1;
}

function parseViewBox(raw: string): SvgRect {
  const numbers = raw
    .trim()
    .split(/[\s,]+/)
    .map(Number);

  if (numbers.length !== 4 || numbers.some((n) => !Number.isFinite(n))) {
    throw new Error(`Invalid SVG viewBox: "${raw}"`);
  }

  return {
    x: numbers[0]!,
    y: numbers[1]!,
    width: numbers[2]!,
    height: numbers[3]!,
  };
}
