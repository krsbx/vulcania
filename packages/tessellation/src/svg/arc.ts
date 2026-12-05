import type { Coordinate2D } from "@vulcania/layout";

/** SVG arc endpoint parameters, exactly as they appear in path data. */
export interface EndpointArcOptions {
  from: Coordinate2D;
  /** x radius. */
  rx: number;
  /** y radius. */
  ry: number;
  /** x-axis rotation in degrees. */
  rotation: number;
  /** Large-arc flag. */
  largeArc: boolean;
  /** Sweep flag: true = positive-angle direction. */
  sweep: boolean;
  to: Coordinate2D;
}

/** An arc in center parameterization with a signed angular span. */
export interface CenterArc {
  center: Coordinate2D;
  rx: number;
  ry: number;
  startAngle: number;
  /** Signed span — its sign follows the sweep flag. */
  deltaAngle: number;
}

const EPSILON = 1e-6;

/**
 * SVG spec F.6.5: endpoint → center parameterization. Radii are corrected
 * upward when too small for the endpoints; degenerate zero radii are the
 * caller's problem (treated as a line there).
 */
export function endpointToCenterArc(options: EndpointArcOptions): CenterArc {
  const { from, to, largeArc, sweep } = options;
  let { rx, ry } = options;

  if (rx === 0 || ry === 0) {
    throw new Error("Zero-radius arcs must be handled as lines by the caller");
  }

  const phi = (options.rotation * Math.PI) / 180;
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);

  // F.6.5.1 — endpoints in the (unrotated) ellipse frame.
  const dx2 = (from.x - to.x) / 2;
  const dy2 = (from.y - to.y) / 2;
  const x1 = cosPhi * dx2 + sinPhi * dy2;
  const y1 = -sinPhi * dx2 + cosPhi * dy2;

  // F.6.5.2 — scale radii up when the ellipse can't reach both endpoints.
  const lambda = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
  if (lambda > 1) {
    const factor = Math.sqrt(lambda);
    rx *= factor;
    ry *= factor;
  }

  // F.6.5.3/F.6.5.4 — solve for the ellipse center (two roots; flags pick one).
  const sign = largeArc !== sweep ? 1 : -1;
  const numerator = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
  const denominator = rx * rx * y1 * y1 + ry * ry * x1 * x1;
  const co = sign * Math.sqrt(Math.max(0, numerator / denominator));
  const cxPrime = ((rx * y1) / ry) * co;
  const cyPrime = (-(ry * x1) / rx) * co;

  const center: Coordinate2D = {
    x: cosPhi * cxPrime - sinPhi * cyPrime + (from.x + to.x) / 2,
    y: sinPhi * cxPrime + cosPhi * cyPrime + (from.y + to.y) / 2,
  };

  // F.6.5.5/F.6.5.6 — angles between unit-scaled vectors.
  const ux = (x1 - cxPrime) / rx;
  const uy = (y1 - cyPrime) / ry;
  const vx = (-x1 - cxPrime) / rx;
  const vy = (-y1 - cyPrime) / ry;

  const startAngle = Math.atan2(uy, ux);

  let deltaAngle = Math.acos(
    Math.max(
      -1,
      Math.min(
        1,
        (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy))
      )
    )
  );
  if (ux * vy - uy * vx < 0) deltaAngle = -deltaAngle;
  if (!sweep && deltaAngle > 0) deltaAngle -= 2 * Math.PI;
  if (sweep && deltaAngle < 0) deltaAngle += 2 * Math.PI;

  return { center, rx, ry, startAngle, deltaAngle };
}

/** A cubic Bézier segment in absolute coordinates. */
export interface CubicSegment {
  control1: Coordinate2D;
  control2: Coordinate2D;
  to: Coordinate2D;
}

/**
 * Convert an elliptical arc to a chain of ≤90° cubic Béziers (kappa
 * approximation). Used for rx ≠ ry arcs in path data and anywhere a
 * symbolic arc can't survive a transform.
 */
export function ellipticalArcToCubics(options: EndpointArcOptions): {
  start: Coordinate2D;
  segments: CubicSegment[];
} {
  const { rx, ry, rotation } = options;
  const phi = (rotation * Math.PI) / 180;
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);

  const arc = endpointToCenterArc(options);

  // Point and derivative on the rotated ellipse at angle t.
  const pointAt = (t: number): Coordinate2D => ({
    x: arc.center.x + rx * Math.cos(t) * cosPhi - ry * Math.sin(t) * sinPhi,
    y: arc.center.y + rx * Math.cos(t) * sinPhi + ry * Math.sin(t) * cosPhi,
  });
  const derivativeAt = (t: number): Coordinate2D => ({
    x: -rx * Math.sin(t) * cosPhi - ry * Math.cos(t) * sinPhi,
    y: -rx * Math.sin(t) * sinPhi + ry * Math.cos(t) * cosPhi,
  });

  const span = arc.deltaAngle;
  const steps = Math.max(1, Math.ceil(Math.abs(span) / (Math.PI / 2)));

  const segments: CubicSegment[] = [];

  for (let i = 0; i < steps; i++) {
    const t0 = arc.startAngle + (span * i) / steps;
    const t1 = arc.startAngle + (span * (i + 1)) / steps;

    // Kappa for a circular arc of this step's angle; the ellipse factors
    // ride the derivative, so the same constant applies.
    const kappa = (4 / 3) * Math.tan((t1 - t0) / 4);

    const p0 = pointAt(t0);
    const p1 = pointAt(t1);
    const d0 = derivativeAt(t0);
    const d1 = derivativeAt(t1);

    segments.push({
      control1: { x: p0.x + kappa * d0.x, y: p0.y + kappa * d0.y },
      control2: { x: p1.x - kappa * d1.x, y: p1.y - kappa * d1.y },
      to: p1,
    });
  }

  return { start: pointAt(arc.startAngle), segments };
}

/** True when an SVG arc's radii are close enough to treat as circular. */
export function isCircularArc(rx: number, ry: number): boolean {
  return Math.abs(rx - ry) <= EPSILON * Math.max(rx, ry, 1);
}
