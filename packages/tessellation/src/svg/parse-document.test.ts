import { describe, expect, test } from "bun:test";
import { PathCommandType } from "../enums.ts";
import { parseSvgDocument } from "./parse-document.ts";

describe("parseSvgDocument edge cases", () => {
  test("handles svg without viewBox/width/height and self-closing group", () => {
    const scene = parseSvgDocument(
      `<svg><g opacity="0.5" /><path /></svg>`
    );
    expect(scene.width).toBeNull();
    expect(scene.height).toBeNull();
    expect(scene.viewBox).toBeNull();
    expect(scene.items).toHaveLength(0);
  });

  test("parses ellipse, circular ellipse, polygon, polyline, line, rounded rect with rx only", () => {
    const svg = `<svg width="100" height="100" viewBox="0 0 100 100">
      <rect x="0" y="0" width="20" height="20" rx="4" ry="4" opacity="0.5" />
      <rect x="0" y="0" width="0" height="20" />
      <circle r="0" />
      <ellipse cx="10" cy="10" rx="0" ry="5" />
      <ellipse cx="10" cy="10" rx="5" ry="5" />
      <ellipse cx="20" cy="20" rx="10" ry="5" />
      <polygon points="0,0 10,0 5,10" />
      <polyline points="0,0 10,0 20,10" />
      <polygon points="0,0" />
      <line x1="0" y1="0" x2="10" y2="10" data-x="&#x41;&#65;" />
    </svg>`;

    const scene = parseSvgDocument(svg);
    expect(scene.items).toHaveLength(6);
    expect(scene.items[0]!.opacity).toBeCloseTo(0.5, 6);

    const elliptical = scene.items[2]!;
    expect(
      elliptical.path.commands.filter((c) => c.type === PathCommandType.Cubic)
    ).toHaveLength(4);

    const polygon = scene.items[3]!;
    expect(polygon.path.commands.at(-1)!.type).toBe(PathCommandType.Close);

    const polyline = scene.items[4]!;
    expect(polyline.path.commands.at(-1)!.type).not.toBe(PathCommandType.Close);
  });

  test("throws on invalid viewBox", () => {
    expect(() => parseSvgDocument(`<svg viewBox="0 0 10" />`)).toThrow(
      /Invalid SVG viewBox/
    );
  });

  test("covers groups with transform, presentation attrs, skipDepth, circle, rect, and % lengths", () => {
    const svg = `<svg width="100" height="100" viewBox="0 0 100 100" data-label="a &amp; b">
      <defs><linearGradient><stop /></linearGradient><filter /></defs>
      <g transform="translate(10 20)" fill="#ff0000" stroke="#00ff00" stroke-width="2" fill-opacity="0.5">
        <rect x="0" y="0" width="50%" height="20" />
        <rect x="5" y="5" width="20" height="20" rx="4" fill="none" stroke="none" />
        <circle cx="10" cy="10" r="5" />
      </g>
    </svg>`;

    const scene = parseSvgDocument(svg);
    expect(scene.items).toHaveLength(3);

    const sharpRect = scene.items[0]!;
    expect(sharpRect.matrix.e).toBe(10);
    expect(sharpRect.matrix.f).toBe(20);
    expect(sharpRect.fill).toBe("#ff0000");
    expect(sharpRect.stroke).toEqual({ color: "#00ff00", width: 2 });
    expect(sharpRect.opacity).toBeCloseTo(0.5, 6);

    const roundedRect = scene.items[1]!;
    expect(roundedRect.fill).toBeNull();
    expect(roundedRect.stroke).toBeNull();

    const circle = scene.items[2]!;
    expect(
      circle.path.commands.filter((c) => c.type === PathCommandType.Arc)
    ).toHaveLength(2);
  });
});
