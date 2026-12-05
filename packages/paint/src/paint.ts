/**
 * @vulcania/paint — the generic rendering engine. Walks a LayoutNode tree
 * and issues draw calls in flying-pan's proven order: shadow → border →
 * background → per-widget painter → children.
 *
 * The engine is widget-agnostic: per-widget painters are injected through
 * `PaintContext.painters` (assembled by @vulcania/widgets, which co-locates
 * each painter with its widget). The Painter surface is STRUCTURAL and
 * reuses @vulcania/gpu's option types, so GpuRenderer satisfies it while
 * headless tests mock it.
 */
import type { AnimationManager } from "@vulcania/animation";
import {
  type InteractionStates,
  STATES_NONE,
  type StateStore,
} from "@vulcania/core";
import type {
  ArcOptions,
  Rect,
  RectOptions,
  RingOptions,
  TextDrawOptions,
  TextureDrawOptions,
  TriangleOptions,
} from "@vulcania/gpu";
import type { Size, ViewStyle } from "@vulcania/layout";
import { type LayoutNode, Overflow, WidgetType } from "@vulcania/layout";
import { paintShadow } from "./primitives/shadow.ts";
import { paintBackground, paintBorder } from "./primitives/shape.ts";
import { resolveStyle } from "./style-resolve.ts";

/** The subset of GpuRenderer the paint walk consumes. */
export interface Painter {
  fillRect(opts: RectOptions): void;
  fillRoundedRect(opts: RectOptions & { radius: number }): void;
  fillArc(opts: ArcOptions): void;
  fillRing(opts: RingOptions): void;
  /** Pre-tessellated triangle soup (tessellated paths, canvas fills). */
  fillTriangles(opts: TriangleOptions): void;
  drawTexture(opts: TextureDrawOptions): void;
  /** Scissor clip for scrolled content (text fields). Optional for mocks. */
  pushClip?(clip: Rect): void;
  popClip?(): void;
}

export interface TextPainter {
  /** Queues a text run at x/y with the packed tint. */
  draw(gpu: Painter, opts: TextDrawOptions): void;
  /** Rendered size of a string — inline labels center with it. */
  measure?(text: string): Size;
}

/**
 * A widget's painter — runs after the decoration layers with the
 * walk-resolved style (pseudo-state overrides applied) and the effective
 * states (checked folded in for checked controls).
 */
export type WidgetPainter = (
  ctx: PaintContext,
  node: LayoutNode,
  style: ViewStyle,
  states: InteractionStates
) => void;

/** Per-widget painter registry — assembled by @vulcania/widgets. */
export type WidgetPainters = ReadonlyMap<
  WidgetType | (string & {}),
  WidgetPainter
>;

export interface PaintContext {
  gpu: Painter;
  font: TextPainter;
  /** Per-node interaction flags — production wires the dispatchers. */
  statesOf?(node: LayoutNode): InteractionStates;
  /**
   * Named-font lookup — resolves a widget's `font` prop to its
   * TextPainter. Implementations may throw on unknown names
   * (fail-loud) or return undefined (fall back to `font`). Absent →
   * every widget renders in `font`.
   */
  fonts?: (name: string) => TextPainter | undefined;
  /** The app's state store — uncontrolled widgets resolve values here. */
  stateStore?: StateStore;
  /** Per-widget painters — widget-specific content painting. */
  painters: WidgetPainters;
  /**
   * The transition engine — when present, styles declaring `transition`
   * get their changed properties animated through applyOverlay, and the
   * clock (`animationManager.time`) drives caret blink + indeterminate
   * progress phases.
   */
  animationManager?: AnimationManager;
}

export { colorWithOpacity, parseColor, resolveStyle } from "./style-resolve.ts";
export type { InteractionStates };

/** Widgets whose checked flag comes from props (Radio uses `selected`). */
const CHECKED_PROP = new Map<WidgetType | (string & {}), string>([
  [WidgetType.Checkbox, "checked"],
  [WidgetType.Toggle, "checked"],
  [WidgetType.Radio, "selected"],
]);

function resolveChecked(
  ctx: Pick<PaintContext, "statesOf" | "stateStore">,
  node: LayoutNode,
  checkedKey: string | undefined
): boolean {
  if (!checkedKey) return false;

  const props = node.widget.props;
  const controlled = props[checkedKey];
  if (controlled !== undefined) return controlled === true;

  // Uncontrolled: the store-backed boolean at the node's stableId
  // (checkbox/toggle), or the named group value (radio).
  if (!ctx.stateStore) return false;

  if (checkedKey === "selected") {
    const name =
      typeof props["name"] === "string" ? (props["name"] as string) : "";
    if (!name) return false;
    const groupDefault =
      typeof props["groupDefaultValue"] === "string"
        ? (props["groupDefaultValue"] as string)
        : "";
    return (
      ctx.stateStore.stateForByName({ name, initial: groupDefault }) ===
      props["value"]
    );
  }

  return ctx.stateStore.stateFor<boolean>({
    stableId: node.stableId,
    initial: props["defaultChecked"] === true,
  });
}

/**
 * The pseudo-state a node paints under: the dispatcher states (hover/
 * focus/press) with the control's checked flag folded in, so `_checked`
 * style overrides apply. Single source for the paint walk AND the
 * devtools detail view — a detail panel that folds differently from the
 * paint would report states the user isn't seeing.
 */
export function effectiveStatesFor(
  ctx: Pick<PaintContext, "statesOf" | "stateStore">,
  node: LayoutNode
): InteractionStates {
  const states = ctx.statesOf?.(node) ?? STATES_NONE;
  const checkedKey = CHECKED_PROP.get(node.widget.type);
  const checked = resolveChecked(ctx, node, checkedKey);
  return checkedKey ? { ...states, checked } : states;
}

function paintNode(ctx: PaintContext, node: LayoutNode): void {
  const base = node.widget.style ?? {};
  const effectiveStates = effectiveStatesFor(ctx, node);

  const resolved = resolveStyle(base, effectiveStates);

  // Styles declaring `transition` animate their changes: the manager
  // compares this frame's resolved values against the displayed ones
  // and overrides in-flight properties (flying-pan's paint/index call
  // site, adapted to the injected manager).
  const style =
    base.transition && ctx.animationManager
      ? ctx.animationManager.applyOverlay(
          node.stableId,
          resolved,
          base.transition
        )
      : resolved;

  const rect: Rect = {
    x: node.screenX,
    y: node.screenY,
    w: node.width,
    h: node.height,
  };
  const radius = style.borderRadius;

  paintShadow(ctx.gpu, rect, style, radius);
  paintBorder(ctx.gpu, rect, style, radius);
  paintBackground(ctx.gpu, rect, style, radius);

  ctx.painters.get(node.widget.type)?.(ctx, node, style, effectiveStates);

  // Scrollable containers clip their children — layout already shifted
  // them by the committed scroll offset (screenX/screenY), so clipping
  // this box is what makes the offset visible.
  const scrollable =
    style.overflow === Overflow.Scroll || style.overflow === Overflow.Auto;

  if (scrollable) {
    ctx.gpu.pushClip?.(rect);
  }
  for (const child of node.children) {
    paintNode(ctx, child);
  }
  if (scrollable) {
    ctx.gpu.popClip?.();
  }
}

/**
 * Resolve the font a widget renders in: a `font` prop naming a font
 * from `PaintContext.fonts`, else the default font. One helper so
 * every painter resolves identically — a named font that the lookup
 * rejects propagates the error (fail-loud), and no lookup falls back
 * to the default font (headless compat).
 */
export function resolveFont(ctx: PaintContext, node: LayoutNode): TextPainter {
  const font = node.widget.props["font"];
  if (typeof font !== "string") return ctx.font;
  return ctx.fonts?.(font) ?? ctx.font;
}

/** Paint a laid-out tree in pre-order. */
export function paintTree(ctx: PaintContext, root: LayoutNode): void {
  paintNode(ctx, root);
}
