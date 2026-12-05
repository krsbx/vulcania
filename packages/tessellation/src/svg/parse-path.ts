import type { Coordinate2D } from "@vulcania/layout";
import { Path2D } from "../path2d/index.ts";
import {
  ellipticalArcToCubics,
  endpointToCenterArc,
  isCircularArc,
} from "./arc.ts";

const NUMBER = /[+-]?(?:\d*\.\d+|\d+\.?)(?:[eE][+-]?\d+)?/y;

/**
 * Parse SVG path data (the `d` attribute) into a {@link Path2D}.
 *
 * Supports the full grammar: `M m L l H h V v C c S s Q q T t A a Z z`,
 * implicit command repetition (post-`M` pairs continue as lines), arcs
 * with glued flags (`a1 1 0 011 0`), commas/whitespace interchangeably,
 * and scientific notation. Circular arcs stay symbolic
 * (`Path2D.arc`); elliptical arcs (rx ≠ ry) convert to exact ≤90°
 * cubic Béziers. Malformed input throws with the character offset.
 */
export function parseSvgPath(source: string): Path2D {
  return new PathDataParser(source).parse();
}

class PathDataParser {
  protected readonly path = new Path2D();
  protected pos = 0;
  /** Absolute current point. */
  protected current: Coordinate2D = { x: 0, y: 0 };
  /** Absolute start of the current subpath (Z returns here). */
  protected subpathStart: Coordinate2D = { x: 0, y: 0 };
  /** Last cubic/quad control (absolute) for S/T reflection. */
  protected lastCubicControl: Coordinate2D | null = null;
  protected lastQuadControl: Coordinate2D | null = null;
  /** True once a moveto established the initial point. */
  protected started = false;

  public constructor(protected readonly source: string) {}

  public parse(): Path2D {
    let command = "";

    while (true) {
      this.skipSeparator();

      if (this.pos >= this.source.length) break;

      const char = this.source[this.pos]!;

      if (/[a-zA-Z]/.test(char)) {
        this.pos++;
        command = char;
      } else if (command === "") {
        throw this.error("Path data must start with a command");
      } else if (command === "M") {
        // Implicit repetition after M continues with lines (SVG 1.1 §8.3.3).
        command = "L";
      } else if (command === "m") {
        command = "l";
      }
      // Otherwise: implicit repetition of the same command.

      switch (command) {
        case "M":
          this.moveTo(this.parsePoint());
          break;
        case "m": {
          const offset = this.parsePoint();
          this.moveTo({
            x: this.current.x + offset.x,
            y: this.current.y + offset.y,
          });
          break;
        }
        case "L":
          this.lineTo(this.parsePoint());
          break;
        case "l": {
          const offset = this.parsePoint();
          this.lineTo({
            x: this.current.x + offset.x,
            y: this.current.y + offset.y,
          });
          break;
        }
        case "H":
          this.lineTo({ x: this.parseNumber(), y: this.current.y });
          break;
        case "h":
          this.lineTo({
            x: this.current.x + this.parseNumber(),
            y: this.current.y,
          });
          break;
        case "V":
          this.lineTo({ x: this.current.x, y: this.parseNumber() });
          break;
        case "v":
          this.lineTo({
            x: this.current.x,
            y: this.current.y + this.parseNumber(),
          });
          break;
        case "C":
          this.cubicCurveTo(
            this.parsePoint(),
            this.parsePoint(),
            this.parsePoint()
          );
          break;
        case "c": {
          const c1 = this.parsePoint();
          const c2 = this.parsePoint();
          const to = this.parsePoint();
          this.cubicCurveTo(
            this.relative(c1),
            this.relative(c2),
            this.relative(to)
          );
          break;
        }
        case "S": {
          const c2 = this.parsePoint();
          const to = this.parsePoint();
          this.cubicCurveTo(this.reflect(this.lastCubicControl), c2, to);
          break;
        }
        case "s": {
          const c2 = this.parsePoint();
          const to = this.parsePoint();
          this.cubicCurveTo(
            this.reflect(this.lastCubicControl),
            this.relative(c2),
            this.relative(to)
          );
          break;
        }
        case "Q":
          this.quadraticCurveTo(this.parsePoint(), this.parsePoint());
          break;
        case "q": {
          const control = this.parsePoint();
          const to = this.parsePoint();
          this.quadraticCurveTo(this.relative(control), this.relative(to));
          break;
        }
        case "T": {
          const to = this.parsePoint();
          this.quadraticCurveTo(this.reflect(this.lastQuadControl), to);
          break;
        }
        case "t": {
          const to = this.parsePoint();
          this.quadraticCurveTo(
            this.reflect(this.lastQuadControl),
            this.relative(to)
          );
          break;
        }
        case "A":
          this.arc(false);
          break;
        case "a":
          this.arc(true);
          break;
        case "Z":
        case "z":
          this.closePath();
          break;
        default:
          throw this.error(`Unknown command: ${command}`);
      }
    }

    return this.path;
  }

  // ———————————————————————————————————— command implementations

  protected moveTo(to: Coordinate2D): void {
    this.path.moveTo(to);
    this.current = to;
    this.subpathStart = to;
    this.lastCubicControl = null;
    this.lastQuadControl = null;
    this.started = true;
  }

  protected lineTo(to: Coordinate2D): void {
    if (!this.started) {
      throw this.error("Path data must start with a moveto command");
    }

    this.path.lineTo(to);
    this.current = to;
    this.lastCubicControl = null;
    this.lastQuadControl = null;
  }

  protected cubicCurveTo(
    control1: Coordinate2D,
    control2: Coordinate2D,
    to: Coordinate2D
  ): void {
    if (!this.started) {
      throw this.error("Path data must start with a moveto command");
    }

    this.path.bezierCurveTo({ control1, control2, to });
    this.lastCubicControl = control2;
    this.lastQuadControl = null;
    this.current = to;
  }

  protected quadraticCurveTo(control: Coordinate2D, to: Coordinate2D): void {
    if (!this.started) {
      throw this.error("Path data must start with a moveto command");
    }

    this.path.quadraticCurveTo({ control, to });
    this.lastQuadControl = control;
    this.lastCubicControl = null;
    this.current = to;
  }

  protected closePath(): void {
    this.path.closePath();
    this.current = this.subpathStart;
    this.lastCubicControl = null;
    this.lastQuadControl = null;
  }

  protected arc(relative: boolean): void {
    if (!this.started) {
      throw this.error("Path data must start with a moveto command");
    }

    const rx = Math.abs(this.parseNumber());
    const ry = Math.abs(this.parseNumber());
    const rotation = this.parseNumber();
    const largeArc = this.parseFlag() === 1;
    const sweep = this.parseFlag() === 1;
    const endpoint = this.parsePoint();
    const from = this.current;
    const to = relative
      ? { x: from.x + endpoint.x, y: from.y + endpoint.y }
      : endpoint;

    // Degenerate radii or coincident endpoints: straight line (SVG 1.1 F.6.2).
    if (rx === 0 || ry === 0 || (from.x === to.x && from.y === to.y)) {
      this.lineTo(to);
      return;
    }

    if (isCircularArc(rx, ry)) {
      // Symbolic arc — flattening stays deferred to tessellation time.
      const arc = endpointToCenterArc({
        from,
        rx,
        ry,
        rotation,
        largeArc,
        sweep,
        to,
      });

      this.path.arc({
        center: arc.center,
        radius: arc.rx,
        startAngle: arc.startAngle,
        endAngle: arc.startAngle + arc.deltaAngle,
        // flattenArc keeps a negative span only in anticlockwise mode.
        anticlockwise: arc.deltaAngle < 0,
      });
      this.current = to;
      this.lastCubicControl = null;
      this.lastQuadControl = null;
      return;
    }

    // Elliptical: exact ≤90° cubic approximation.
    const { segments } = ellipticalArcToCubics({
      from,
      rx,
      ry,
      rotation,
      largeArc,
      sweep,
      to,
    });

    for (const segment of segments) {
      this.path.bezierCurveTo(segment);
    }

    this.current = to;
    this.lastCubicControl = null;
    this.lastQuadControl = null;
  }

  // ———————————————————————————————————— scanning

  protected parsePoint(): Coordinate2D {
    return { x: this.parseNumber(), y: this.parseNumber() };
  }

  protected relative(point: Coordinate2D): Coordinate2D {
    return { x: this.current.x + point.x, y: this.current.y + point.y };
  }

  /** The S/T reflection: 2·current − lastControl, or current when none. */
  protected reflect(control: Coordinate2D | null): Coordinate2D {
    return control
      ? { x: 2 * this.current.x - control.x, y: 2 * this.current.y - control.y }
      : { ...this.current };
  }

  protected skipSeparator(): void {
    while (
      this.pos < this.source.length &&
      /[\s,]/.test(this.source[this.pos]!)
    ) {
      this.pos++;
    }
  }

  protected parseNumber(): number {
    this.skipSeparator();

    NUMBER.lastIndex = this.pos;
    const match = NUMBER.exec(this.source);

    if (!match || match.index !== this.pos) {
      throw this.error(`Expected a number, found ${this.describe()}`);
    }

    this.pos += match[0].length;

    return Number(match[0]);
  }

  /** Arc flags may be glued to their neighbors (`01` = two flags). */
  protected parseFlag(): number {
    this.skipSeparator();

    const char = this.source[this.pos];

    if (char !== "0" && char !== "1") {
      throw this.error(
        `Expected an arc flag (0 or 1), found ${this.describe()}`
      );
    }

    this.pos++;

    return char === "1" ? 1 : 0;
  }

  protected describe(): string {
    const remaining = this.source.slice(this.pos, this.pos + 12);

    return remaining === "" ? "end of input" : `"${remaining}…"`;
  }

  protected error(message: string): Error {
    return new Error(`Invalid path data at offset ${this.pos}: ${message}`);
  }
}
