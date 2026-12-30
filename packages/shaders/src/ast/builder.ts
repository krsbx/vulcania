import { t } from "../types.ts";
import type {
  ArrayType,
  Bool,
  F32,
  GeneratedShader,
  I32,
  Mat3,
  Mat4,
  SaveOptions,
  ShaderFormat,
  ShaderStage,
  ShaderType,
  Texture2DType,
  U32,
  UVec2,
  UVec3,
  Vec2,
  Vec3,
  Vec4,
} from "../types.ts";
import type {
  ArrayElement,
  Expr,
  FloatLike,
  NumericType,
  SamplerRef,
  StorageBufferRef,
  TextureRef,
  WritableExpr,
} from "./expr.ts";
import { inferTypeFromVal, toExprNode, wrapExpr } from "./expr.ts";
import type {
  BuiltinVarName,
  ExprNode,
  InputDecl,
  OutputDecl,
  SamplerDecl,
  ShaderModuleAST,
  StmtNode,
  StorageBufferDecl,
  TextureDecl,
  UniformDecl,
} from "./nodes.ts";

export interface BuiltinsForStage {
  vertex: {
    readonly vertexIndex: Expr<U32>;
    readonly instanceIndex: Expr<U32>;
  };
  fragment: {
    readonly fragCoord: Expr<Vec4>;
    readonly frontFacing: Expr<Bool>;
  };
  compute: {
    readonly globalInvocationId: Expr<UVec3>;
    readonly localInvocationId: Expr<UVec3>;
    readonly workgroupId: Expr<UVec3>;
  };
}

export interface ShaderContext<
  Stage extends ShaderStage,
  TInputs extends Record<string, ShaderType>,
  TOutputs extends Record<string, ShaderType>,
  TUniforms extends Record<string, ShaderType>,
  TTextures extends Record<string, Texture2DType>,
  TSamplers extends Record<string, true>,
  TBuffers extends Record<string, ArrayType>,
> {
  readonly inputs: { readonly [K in keyof TInputs]: Expr<TInputs[K]> };
  readonly outputs: { readonly [K in keyof TOutputs]: WritableExpr<TOutputs[K]> };
  readonly uniforms: { readonly [K in keyof TUniforms]: Expr<TUniforms[K]> };
  readonly textures: { readonly [K in keyof TTextures]: TextureRef };
  readonly samplers: { readonly [K in keyof TSamplers]: SamplerRef };
  readonly buffers: { readonly [K in keyof TBuffers]: StorageBufferRef<ArrayElement<TBuffers[K]>> };
  readonly builtins: BuiltinsForStage[Stage];
}

type MulResult<A extends ShaderType, B extends ShaderType> = A extends Mat4
  ? B extends Mat4
    ? Mat4
    : B extends Vec4
      ? Vec4
      : never
  : A extends Mat3
    ? B extends Mat3
      ? Mat3
      : B extends Vec3
        ? Vec3
        : never
    : A extends Vec2<infer E>
      ? B extends Vec2<E> | E
        ? Vec2<E>
        : never
      : A extends Vec3<infer E>
        ? B extends Vec3<E> | E
          ? Vec3<E>
          : never
        : A extends Vec4<infer E>
          ? B extends Vec4<E> | E
            ? Vec4<E>
            : never
          : A extends F32
            ? B extends F32 | Vec2 | Vec3 | Vec4
              ? B
              : never
            : A extends I32
              ? B extends I32
                ? I32
                : never
              : A extends U32
                ? B extends U32
                  ? U32
                  : never
                : never;

type ExprOrNum<T extends ShaderType> = T extends F32 ? Expr<F32> | number : Expr<T>;
type ExprOrBool = Expr<Bool> | boolean;

export class StmtBuilder {
  private stmts: StmtNode[] = [];
  private nextVarId = 1;

  public constructor(private readonly stage: ShaderStage) {}

  /** @internal */
  public collect(): StmtNode[] {
    return this.stmts;
  }

  private push(stmt: StmtNode): void {
    this.stmts.push(stmt);
  }

  private captureBlock(fn: () => void): StmtNode[] {
    const prev = this.stmts;
    this.stmts = [];
    fn();
    const captured = this.stmts;
    this.stmts = prev;
    return captured;
  }

  // --- Literals & Constructors ---

  public f32(value: number): Expr<F32> {
    return wrapExpr({ kind: "literal", scalar: "f32", value, type: t.f32 }, t.f32);
  }

  public i32(value: number): Expr<I32> {
    return wrapExpr({ kind: "literal", scalar: "i32", value: value | 0, type: t.i32 }, t.i32);
  }

  public u32(value: number): Expr<U32> {
    return wrapExpr({ kind: "literal", scalar: "u32", value: value >>> 0, type: t.u32 }, t.u32);
  }

  public bool(value: boolean): Expr<Bool> {
    return wrapExpr({ kind: "literal", scalar: "bool", value, type: t.bool }, t.bool);
  }

  public vec2(x: Expr<F32> | number, y?: Expr<F32> | number): Expr<Vec2> {
    const args = y === undefined ? [toExprNode(x)] : [toExprNode(x), toExprNode(y)];
    return wrapExpr({ kind: "construct", targetType: t.vec2, args, type: t.vec2 }, t.vec2);
  }

  public vec3(
    x: Expr<F32> | Expr<Vec2> | number,
    y?: Expr<F32> | number,
    z?: Expr<F32> | number
  ): Expr<Vec3> {
    const args: ExprNode[] = [toExprNode(x)];
    if (y !== undefined) args.push(toExprNode(y));
    if (z !== undefined) args.push(toExprNode(z));
    return wrapExpr({ kind: "construct", targetType: t.vec3, args, type: t.vec3 }, t.vec3);
  }

  public vec4(
    x: Expr<F32> | Expr<Vec2> | Expr<Vec3> | number,
    y?: Expr<F32> | Expr<Vec2> | number,
    z?: Expr<F32> | number,
    w?: Expr<F32> | number
  ): Expr<Vec4> {
    const args: ExprNode[] = [toExprNode(x)];
    if (y !== undefined) args.push(toExprNode(y));
    if (z !== undefined) args.push(toExprNode(z));
    if (w !== undefined) args.push(toExprNode(w));
    return wrapExpr({ kind: "construct", targetType: t.vec4, args, type: t.vec4 }, t.vec4);
  }

  public ivec2(x: Expr<I32> | number, y?: Expr<I32> | number): Expr<Vec2<I32>> {
    const args =
      y === undefined ? [toExprNode(x, "i32")] : [toExprNode(x, "i32"), toExprNode(y, "i32")];
    return wrapExpr({ kind: "construct", targetType: t.ivec2, args, type: t.ivec2 }, t.ivec2);
  }

  public uvec2(x: Expr<U32> | number, y?: Expr<U32> | number): Expr<UVec2> {
    const args =
      y === undefined ? [toExprNode(x, "u32")] : [toExprNode(x, "u32"), toExprNode(y, "u32")];
    return wrapExpr({ kind: "construct", targetType: t.uvec2, args, type: t.uvec2 }, t.uvec2);
  }

  // --- Binary & Unary Arithmetic ---

  public add<T extends NumericType>(a: ExprOrNum<T>, b: ExprOrNum<T>): Expr<T> {
    const resType = inferTypeFromVal(a) as T;
    return wrapExpr(
      { kind: "binary", op: "+", left: toExprNode(a), right: toExprNode(b), type: resType },
      resType
    );
  }

  public sub<T extends NumericType>(a: ExprOrNum<T>, b: ExprOrNum<T>): Expr<T> {
    const resType = inferTypeFromVal(a) as T;
    return wrapExpr(
      { kind: "binary", op: "-", left: toExprNode(a), right: toExprNode(b), type: resType },
      resType
    );
  }

  public mul<A extends NumericType | Mat3 | Mat4, B extends NumericType | Mat3 | Mat4>(
    a: ExprOrNum<A>,
    b: ExprOrNum<B>
  ): Expr<MulResult<A, B>> {
    const typeA = inferTypeFromVal(a);
    const typeB = inferTypeFromVal(b);
    let resType: ShaderType = typeA;
    if (typeA.kind === "matrix" && typeB.kind === "vector") {
      resType = typeB;
    } else if (typeA.kind === "scalar" && typeB.kind === "vector") {
      resType = typeB;
    }
    return wrapExpr(
      { kind: "binary", op: "*", left: toExprNode(a), right: toExprNode(b), type: resType },
      resType as MulResult<A, B>
    );
  }

  public div<T extends NumericType>(a: ExprOrNum<T>, b: ExprOrNum<T>): Expr<T> {
    const resType = inferTypeFromVal(a) as T;
    return wrapExpr(
      { kind: "binary", op: "/", left: toExprNode(a), right: toExprNode(b), type: resType },
      resType
    );
  }

  public mod<T extends NumericType>(a: ExprOrNum<T>, b: ExprOrNum<T>): Expr<T> {
    const resType = inferTypeFromVal(a) as T;
    return wrapExpr(
      { kind: "binary", op: "%", left: toExprNode(a), right: toExprNode(b), type: resType },
      resType
    );
  }

  public neg<T extends NumericType>(a: Expr<T>): Expr<T> {
    return wrapExpr({ kind: "unary", op: "-", operand: a._node, type: a._type }, a._type);
  }

  // --- Comparisons & Logical ---

  public eq<T extends NumericType | Bool>(a: ExprOrNum<T>, b: ExprOrNum<T>): Expr<Bool> {
    return wrapExpr(
      { kind: "binary", op: "==", left: toExprNode(a), right: toExprNode(b), type: t.bool },
      t.bool
    );
  }

  public neq<T extends NumericType | Bool>(a: ExprOrNum<T>, b: ExprOrNum<T>): Expr<Bool> {
    return wrapExpr(
      { kind: "binary", op: "!=", left: toExprNode(a), right: toExprNode(b), type: t.bool },
      t.bool
    );
  }

  public lt<T extends F32 | I32 | U32>(a: ExprOrNum<T>, b: ExprOrNum<T>): Expr<Bool> {
    return wrapExpr(
      { kind: "binary", op: "<", left: toExprNode(a), right: toExprNode(b), type: t.bool },
      t.bool
    );
  }

  public lte<T extends F32 | I32 | U32>(a: ExprOrNum<T>, b: ExprOrNum<T>): Expr<Bool> {
    return wrapExpr(
      { kind: "binary", op: "<=", left: toExprNode(a), right: toExprNode(b), type: t.bool },
      t.bool
    );
  }

  public gt<T extends F32 | I32 | U32>(a: ExprOrNum<T>, b: ExprOrNum<T>): Expr<Bool> {
    return wrapExpr(
      { kind: "binary", op: ">", left: toExprNode(a), right: toExprNode(b), type: t.bool },
      t.bool
    );
  }

  public gte<T extends F32 | I32 | U32>(a: ExprOrNum<T>, b: ExprOrNum<T>): Expr<Bool> {
    return wrapExpr(
      { kind: "binary", op: ">=", left: toExprNode(a), right: toExprNode(b), type: t.bool },
      t.bool
    );
  }

  public and(a: ExprOrBool, b: ExprOrBool): Expr<Bool> {
    return wrapExpr(
      {
        kind: "binary",
        op: "&&",
        left: toExprNode(a, "bool"),
        right: toExprNode(b, "bool"),
        type: t.bool,
      },
      t.bool
    );
  }

  public or(a: ExprOrBool, b: ExprOrBool): Expr<Bool> {
    return wrapExpr(
      {
        kind: "binary",
        op: "||",
        left: toExprNode(a, "bool"),
        right: toExprNode(b, "bool"),
        type: t.bool,
      },
      t.bool
    );
  }

  public not(a: ExprOrBool): Expr<Bool> {
    return wrapExpr({ kind: "unary", op: "!", operand: toExprNode(a, "bool"), type: t.bool }, t.bool);
  }

  // --- Built-in Math Intrinsics ---

  public dot<T extends Vec2 | Vec3 | Vec4>(a: Expr<T>, b: Expr<T>): Expr<F32> {
    return wrapExpr({ kind: "call", fn: "dot", args: [a._node, b._node], type: t.f32 }, t.f32);
  }

  public cross(a: Expr<Vec3>, b: Expr<Vec3>): Expr<Vec3> {
    return wrapExpr({ kind: "call", fn: "cross", args: [a._node, b._node], type: t.vec3 }, t.vec3);
  }

  public normalize<T extends Vec2 | Vec3 | Vec4>(v: Expr<T>): Expr<T> {
    return wrapExpr({ kind: "call", fn: "normalize", args: [v._node], type: v._type }, v._type);
  }

  public length<T extends Vec2 | Vec3 | Vec4>(v: Expr<T>): Expr<F32> {
    return wrapExpr({ kind: "call", fn: "length", args: [v._node], type: t.f32 }, t.f32);
  }

  public distance<T extends Vec2 | Vec3 | Vec4>(a: Expr<T>, b: Expr<T>): Expr<F32> {
    return wrapExpr(
      { kind: "call", fn: "distance", args: [a._node, b._node], type: t.f32 },
      t.f32
    );
  }

  public mix<T extends FloatLike>(a: ExprOrNum<T>, b: ExprOrNum<T>, weight: Expr<F32> | number): Expr<T> {
    const resType = inferTypeFromVal(a) as T;
    return wrapExpr(
      {
        kind: "call",
        fn: "mix",
        args: [toExprNode(a), toExprNode(b), toExprNode(weight)],
        type: resType,
      },
      resType
    );
  }

  public clamp<T extends FloatLike>(
    x: ExprOrNum<T>,
    minVal: ExprOrNum<T>,
    maxVal: ExprOrNum<T>
  ): Expr<T> {
    const resType = inferTypeFromVal(x) as T;
    return wrapExpr(
      {
        kind: "call",
        fn: "clamp",
        args: [toExprNode(x), toExprNode(minVal), toExprNode(maxVal)],
        type: resType,
      },
      resType
    );
  }

  public step<T extends FloatLike>(edge: ExprOrNum<T>, x: ExprOrNum<T>): Expr<T> {
    const resType = inferTypeFromVal(x) as T;
    return wrapExpr(
      { kind: "call", fn: "step", args: [toExprNode(edge), toExprNode(x)], type: resType },
      resType
    );
  }

  public smoothstep<T extends FloatLike>(
    edge0: ExprOrNum<T>,
    edge1: ExprOrNum<T>,
    x: ExprOrNum<T>
  ): Expr<T> {
    const resType = inferTypeFromVal(x) as T;
    return wrapExpr(
      {
        kind: "call",
        fn: "smoothstep",
        args: [toExprNode(edge0), toExprNode(edge1), toExprNode(x)],
        type: resType,
      },
      resType
    );
  }

  public min<T extends NumericType>(a: ExprOrNum<T>, b: ExprOrNum<T>): Expr<T> {
    const resType = inferTypeFromVal(a) as T;
    return wrapExpr(
      { kind: "call", fn: "min", args: [toExprNode(a), toExprNode(b)], type: resType },
      resType
    );
  }

  public max<T extends NumericType>(a: ExprOrNum<T>, b: ExprOrNum<T>): Expr<T> {
    const resType = inferTypeFromVal(a) as T;
    return wrapExpr(
      { kind: "call", fn: "max", args: [toExprNode(a), toExprNode(b)], type: resType },
      resType
    );
  }

  public abs<T extends FloatLike | I32>(x: ExprOrNum<T>): Expr<T> {
    const resType = inferTypeFromVal(x) as T;
    return wrapExpr({ kind: "call", fn: "abs", args: [toExprNode(x)], type: resType }, resType);
  }

  public sin<T extends FloatLike>(x: ExprOrNum<T>): Expr<T> {
    const resType = inferTypeFromVal(x) as T;
    return wrapExpr({ kind: "call", fn: "sin", args: [toExprNode(x)], type: resType }, resType);
  }

  public cos<T extends FloatLike>(x: ExprOrNum<T>): Expr<T> {
    const resType = inferTypeFromVal(x) as T;
    return wrapExpr({ kind: "call", fn: "cos", args: [toExprNode(x)], type: resType }, resType);
  }

  public tan<T extends FloatLike>(x: ExprOrNum<T>): Expr<T> {
    const resType = inferTypeFromVal(x) as T;
    return wrapExpr({ kind: "call", fn: "tan", args: [toExprNode(x)], type: resType }, resType);
  }

  public pow<T extends FloatLike>(x: ExprOrNum<T>, y: ExprOrNum<T>): Expr<T> {
    const resType = inferTypeFromVal(x) as T;
    return wrapExpr(
      { kind: "call", fn: "pow", args: [toExprNode(x), toExprNode(y)], type: resType },
      resType
    );
  }

  public sqrt<T extends FloatLike>(x: ExprOrNum<T>): Expr<T> {
    const resType = inferTypeFromVal(x) as T;
    return wrapExpr({ kind: "call", fn: "sqrt", args: [toExprNode(x)], type: resType }, resType);
  }

  public floor<T extends FloatLike>(x: ExprOrNum<T>): Expr<T> {
    const resType = inferTypeFromVal(x) as T;
    return wrapExpr({ kind: "call", fn: "floor", args: [toExprNode(x)], type: resType }, resType);
  }

  public ceil<T extends FloatLike>(x: ExprOrNum<T>): Expr<T> {
    const resType = inferTypeFromVal(x) as T;
    return wrapExpr({ kind: "call", fn: "ceil", args: [toExprNode(x)], type: resType }, resType);
  }

  public fract<T extends FloatLike>(x: ExprOrNum<T>): Expr<T> {
    const resType = inferTypeFromVal(x) as T;
    return wrapExpr({ kind: "call", fn: "fract", args: [toExprNode(x)], type: resType }, resType);
  }

  public reflect<T extends Vec2 | Vec3 | Vec4>(incident: Expr<T>, normal: Expr<T>): Expr<T> {
    return wrapExpr(
      { kind: "call", fn: "reflect", args: [incident._node, normal._node], type: incident._type },
      incident._type
    );
  }

  public select<T extends ShaderType>(cond: ExprOrBool, trueVal: Expr<T>, falseVal: Expr<T>): Expr<T> {
    return wrapExpr(
      {
        kind: "call",
        fn: "select",
        args: [toExprNode(cond, "bool"), trueVal._node, falseVal._node],
        type: trueVal._type,
      },
      trueVal._type
    );
  }

  // --- Textures & Storage Buffers ---

  public sample(texture: TextureRef, sampler: SamplerRef, uv: Expr<Vec2>): Expr<Vec4> {
    return wrapExpr(
      {
        kind: "sample",
        texture: texture._node,
        sampler: sampler._node,
        uv: uv._node,
        type: t.vec4,
      },
      t.vec4
    );
  }

  public sampleLod(
    texture: TextureRef,
    sampler: SamplerRef,
    uv: Expr<Vec2>,
    lod: Expr<F32> | number
  ): Expr<Vec4> {
    return wrapExpr(
      {
        kind: "sample",
        texture: texture._node,
        sampler: sampler._node,
        uv: uv._node,
        lod: toExprNode(lod),
        type: t.vec4,
      },
      t.vec4
    );
  }

  public textureLoad(
    texture: TextureRef,
    coord: Expr<UVec2> | Expr<Vec2<I32>>,
    lod?: Expr<I32> | number
  ): Expr<Vec4> {
    return wrapExpr(
      {
        kind: "textureLoad",
        texture: texture._node,
        coord: coord._node,
        lod: lod !== undefined ? toExprNode(lod, "i32") : undefined,
        type: t.vec4,
      },
      t.vec4
    );
  }

  public textureStore(
    texture: TextureRef,
    coord: Expr<UVec2> | Expr<Vec2<I32>>,
    value: Expr<Vec4>
  ): void {
    if (texture.access !== "readwrite") {
      throw new Error("textureStore requires a readwrite storage texture");
    }
    this.push({
      kind: "textureStore",
      texture: texture._node,
      coord: coord._node,
      value: value._node,
    });
  }

  public load<Elem extends ShaderType>(
    buffer: StorageBufferRef<Elem>,
    index: Expr<U32> | Expr<I32> | number
  ): Expr<Elem> {
    return wrapExpr(
      {
        kind: "bufferLoad",
        buffer: buffer._node,
        index: toExprNode(index, "u32"),
        type: buffer._elemType,
      },
      buffer._elemType
    );
  }

  public store<Elem extends ShaderType>(
    buffer: StorageBufferRef<Elem>,
    index: Expr<U32> | Expr<I32> | number,
    value: ExprOrNum<Elem>
  ): void {
    if (buffer.access !== "readwrite") {
      throw new Error("store requires a readwrite storage buffer");
    }
    this.push({
      kind: "bufferStore",
      buffer: buffer._node,
      index: toExprNode(index, "u32"),
      value: toExprNode(value),
    });
  }

  // --- Variables & Control Flow ---

  public var<T extends ShaderType>(name: string, type: T, init?: ExprOrNum<T>): WritableExpr<T> {
    const id = this.nextVarId++;
    this.push({
      kind: "varDecl",
      id,
      name,
      varType: type,
      init: init !== undefined ? toExprNode(init) : undefined,
    });
    return wrapExpr({ kind: "var", refKind: "local", name, id, type }, type, true) as WritableExpr<T>;
  }

  public set<T extends ShaderType>(target: WritableExpr<T>, value: ExprOrNum<T>): void {
    this.push({
      kind: "assign",
      target: target._node,
      value: toExprNode(value),
    });
  }

  public setPosition(value: Expr<Vec4>): void {
    if (this.stage !== "vertex") {
      throw new Error("setPosition() can only be called in a vertex shader");
    }
    this.push({
      kind: "setPosition",
      value: value._node,
    });
  }

  public if(cond: ExprOrBool, thenFn: () => void, elseFn?: () => void): void {
    const thenBlock = this.captureBlock(thenFn);
    const elseBlock = elseFn ? this.captureBlock(elseFn) : undefined;
    this.push({
      kind: "if",
      cond: toExprNode(cond, "bool"),
      thenBlock,
      elseBlock,
    });
  }

  public for<T extends I32 | U32>(
    name: string,
    type: T,
    init: Expr<T> | number,
    condFn: (v: Expr<T>) => ExprOrBool,
    stepFn: (v: WritableExpr<T>) => void,
    bodyFn: (v: WritableExpr<T>) => void
  ): void {
    const varId = this.nextVarId++;
    const scalar = type.scalar;
    const loopVar = wrapExpr(
      { kind: "var", refKind: "local", name, id: varId, type },
      type,
      true
    ) as WritableExpr<T>;
    const condNode = toExprNode(condFn(loopVar), "bool");
    const stepBlock = this.captureBlock(() => stepFn(loopVar));
    const bodyBlock = this.captureBlock(() => bodyFn(loopVar));
    this.push({
      kind: "for",
      varId,
      varName: name,
      varType: type,
      init: toExprNode(init, scalar),
      cond: condNode,
      step: stepBlock,
      body: bodyBlock,
    });
  }

  public discard(): void {
    if (this.stage !== "fragment") {
      throw new Error("discard() can only be called in a fragment shader");
    }
    this.push({ kind: "discard" });
  }
}

export interface CompiledShader {
  readonly ast: ShaderModuleAST;
  generate(format?: ShaderFormat): GeneratedShader;
  save(path: string, format?: ShaderFormat, options?: SaveOptions): Promise<GeneratedShader>;
}

export type ShaderCompilerFn = (
  ast: ShaderModuleAST,
  format?: ShaderFormat
) => GeneratedShader;

export type ShaderSaverFn = (
  ast: ShaderModuleAST,
  path: string,
  format?: ShaderFormat,
  options?: SaveOptions
) => Promise<GeneratedShader>;

let registeredCompiler: ShaderCompilerFn | null = null;
let registeredSaver: ShaderSaverFn | null = null;

/** @internal */
export function registerBackendHandlers(compiler: ShaderCompilerFn, saver: ShaderSaverFn): void {
  registeredCompiler = compiler;
  registeredSaver = saver;
}

export class ShaderBuilder<
  Stage extends ShaderStage,
  TInputs extends Record<string, ShaderType> = Record<never, never>,
  TOutputs extends Record<string, ShaderType> = Record<never, never>,
  TUniforms extends Record<string, ShaderType> = Record<never, never>,
  TTextures extends Record<string, Texture2DType> = Record<never, never>,
  TSamplers extends Record<string, true> = Record<never, never>,
  TBuffers extends Record<string, ArrayType> = Record<never, never>,
> {
  private readonly inputs: InputDecl[] = [];
  private readonly outputs: OutputDecl[] = [];
  private readonly uniforms: UniformDecl[] = [];
  private readonly textures: TextureDecl[] = [];
  private readonly samplers: SamplerDecl[] = [];
  private readonly storageBuffers: StorageBufferDecl[] = [];

  public constructor(
    private readonly stage: Stage,
    private readonly workgroupSize?: readonly [number, number, number]
  ) {}

  public input<Name extends string, Type extends ShaderType>(
    name: Name,
    location: number,
    type: Type
  ): ShaderBuilder<
    Stage,
    TInputs & Record<Name, Type>,
    TOutputs,
    TUniforms,
    TTextures,
    TSamplers,
    TBuffers
  > {
    if (this.stage === "compute") {
      throw new Error("Compute shaders do not support stage inputs");
    }
    this.inputs.push({ name, location, type });
    return this as unknown as ShaderBuilder<
      Stage,
      TInputs & Record<Name, Type>,
      TOutputs,
      TUniforms,
      TTextures,
      TSamplers,
      TBuffers
    >;
  }

  public output<Name extends string, Type extends ShaderType>(
    name: Name,
    location: number,
    type: Type
  ): ShaderBuilder<
    Stage,
    TInputs,
    TOutputs & Record<Name, Type>,
    TUniforms,
    TTextures,
    TSamplers,
    TBuffers
  > {
    if (this.stage === "compute") {
      throw new Error("Compute shaders do not support stage outputs");
    }
    this.outputs.push({ name, location, type });
    return this as unknown as ShaderBuilder<
      Stage,
      TInputs,
      TOutputs & Record<Name, Type>,
      TUniforms,
      TTextures,
      TSamplers,
      TBuffers
    >;
  }

  public uniform<Name extends string, Type extends ShaderType>(
    name: Name,
    type: Type
  ): ShaderBuilder<
    Stage,
    TInputs,
    TOutputs,
    TUniforms & Record<Name, Type>,
    TTextures,
    TSamplers,
    TBuffers
  > {
    this.uniforms.push({ name, type });
    return this as unknown as ShaderBuilder<
      Stage,
      TInputs,
      TOutputs,
      TUniforms & Record<Name, Type>,
      TTextures,
      TSamplers,
      TBuffers
    >;
  }

  public texture<Name extends string>(
    name: Name,
    type: Texture2DType = t.texture2d,
    options?: { access?: "sampled" | "readonly" | "readwrite" }
  ): ShaderBuilder<
    Stage,
    TInputs,
    TOutputs,
    TUniforms,
    TTextures & Record<Name, Texture2DType>,
    TSamplers,
    TBuffers
  > {
    const access = options?.access ?? "sampled";
    this.textures.push({ name, type, access });
    return this as unknown as ShaderBuilder<
      Stage,
      TInputs,
      TOutputs,
      TUniforms,
      TTextures & Record<Name, Texture2DType>,
      TSamplers,
      TBuffers
    >;
  }

  public sampler<Name extends string>(
    name: Name
  ): ShaderBuilder<
    Stage,
    TInputs,
    TOutputs,
    TUniforms,
    TTextures,
    TSamplers & Record<Name, true>,
    TBuffers
  > {
    this.samplers.push({ name });
    return this as unknown as ShaderBuilder<
      Stage,
      TInputs,
      TOutputs,
      TUniforms,
      TTextures,
      TSamplers & Record<Name, true>,
      TBuffers
    >;
  }

  public storageBuffer<Name extends string, Elem extends ShaderType>(
    name: Name,
    arrayType: ArrayType<Elem>,
    options?: { access?: "readonly" | "readwrite" }
  ): ShaderBuilder<
    Stage,
    TInputs,
    TOutputs,
    TUniforms,
    TTextures,
    TSamplers,
    TBuffers & Record<Name, ArrayType<Elem>>
  > {
    const access = options?.access ?? "readonly";
    this.storageBuffers.push({
      name,
      elemType: arrayType.elem,
      arrayType,
      access,
    });
    return this as unknown as ShaderBuilder<
      Stage,
      TInputs,
      TOutputs,
      TUniforms,
      TTextures,
      TSamplers,
      TBuffers & Record<Name, ArrayType<Elem>>
    >;
  }

  public main(
    bodyFn: (
      ctx: ShaderContext<Stage, TInputs, TOutputs, TUniforms, TTextures, TSamplers, TBuffers>,
      s: StmtBuilder
    ) => void
  ): CompiledShader {
    const usedBuiltins = new Set<BuiltinVarName>();

    const makeBuiltin = <T extends ShaderType>(name: BuiltinVarName, type: T): Expr<T> => {
      const node: ExprNode = { kind: "var", refKind: "builtin", name, type };
      return new Proxy(
        wrapExpr(node, type),
        {
          get(target, prop, receiver) {
            usedBuiltins.add(name);
            return Reflect.get(target, prop, receiver);
          },
        }
      ) as Expr<T>;
    };

    const inputsObj: Record<string, Expr> = {};
    for (const inp of this.inputs) {
      inputsObj[inp.name] = wrapExpr(
        { kind: "var", refKind: "input", name: inp.name, type: inp.type },
        inp.type
      );
    }

    const outputsObj: Record<string, WritableExpr> = {};
    for (const out of this.outputs) {
      outputsObj[out.name] = wrapExpr(
        { kind: "var", refKind: "output", name: out.name, type: out.type },
        out.type,
        true
      ) as WritableExpr;
    }

    const uniformsObj: Record<string, Expr> = {};
    for (const uni of this.uniforms) {
      uniformsObj[uni.name] = wrapExpr(
        { kind: "var", refKind: "uniform", name: uni.name, type: uni.type },
        uni.type
      );
    }

    const texturesObj: Record<string, TextureRef> = {};
    for (const tex of this.textures) {
      texturesObj[tex.name] = {
        _kind: "textureRef",
        _node: { kind: "var", refKind: "texture", name: tex.name, type: tex.type },
        access: tex.access,
      };
    }

    const samplersObj: Record<string, SamplerRef> = {};
    for (const samp of this.samplers) {
      samplersObj[samp.name] = {
        _kind: "samplerRef",
        _node: { kind: "var", refKind: "sampler", name: samp.name, type: t.sampler },
      };
    }

    const buffersObj: Record<string, StorageBufferRef> = {};
    for (const buf of this.storageBuffers) {
      buffersObj[buf.name] = {
        _kind: "storageBufferRef",
        _elemType: buf.elemType,
        _node: { kind: "var", refKind: "storageBuffer", name: buf.name, type: buf.arrayType },
        access: buf.access,
      };
    }

    let builtins: unknown = {};
    if (this.stage === "vertex") {
      builtins = {
        vertexIndex: makeBuiltin("vertexIndex", t.u32),
        instanceIndex: makeBuiltin("instanceIndex", t.u32),
      };
    } else if (this.stage === "fragment") {
      builtins = {
        fragCoord: makeBuiltin("fragCoord", t.vec4),
        frontFacing: makeBuiltin("frontFacing", t.bool),
      };
    } else if (this.stage === "compute") {
      builtins = {
        globalInvocationId: makeBuiltin("globalInvocationId", t.uvec3),
        localInvocationId: makeBuiltin("localInvocationId", t.uvec3),
        workgroupId: makeBuiltin("workgroupId", t.uvec3),
      };
    }

    const stmtBuilder = new StmtBuilder(this.stage);
    const ctx = {
      inputs: inputsObj,
      outputs: outputsObj,
      uniforms: uniformsObj,
      textures: texturesObj,
      samplers: samplersObj,
      buffers: buffersObj,
      builtins,
    } as ShaderContext<Stage, TInputs, TOutputs, TUniforms, TTextures, TSamplers, TBuffers>;

    bodyFn(ctx, stmtBuilder);

    const ast: ShaderModuleAST = {
      stage: this.stage,
      workgroupSize: this.workgroupSize,
      inputs: this.inputs,
      outputs: this.outputs,
      uniforms: this.uniforms,
      textures: this.textures,
      samplers: this.samplers,
      storageBuffers: this.storageBuffers,
      usedBuiltins,
      body: stmtBuilder.collect(),
    };

    return {
      ast,
      generate(format?: ShaderFormat): GeneratedShader {
        if (!registeredCompiler) {
          throw new Error("Shader backends not initialized");
        }
        return registeredCompiler(ast, format);
      },
      async save(
        path: string,
        format?: ShaderFormat,
        options?: SaveOptions
      ): Promise<GeneratedShader> {
        if (!registeredSaver) {
          throw new Error("Shader backends not initialized");
        }
        return registeredSaver(ast, path, format, options);
      },
    };
  }
}

export const Shader = {
  vertex(): ShaderBuilder<"vertex"> {
    return new ShaderBuilder("vertex");
  },
  fragment(): ShaderBuilder<"fragment"> {
    return new ShaderBuilder("fragment");
  },
  compute(workgroupSize: readonly [number, number, number]): ShaderBuilder<"compute"> {
    return new ShaderBuilder("compute", workgroupSize);
  },
} as const;
