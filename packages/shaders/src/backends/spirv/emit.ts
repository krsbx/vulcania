import type { ExprNode, ShaderModuleAST, StmtNode } from "../../ast/nodes.ts";
import { t } from "../../types.ts";
import type {
  GeneratedShader,
  ScalarKind,
  ShaderType,
  StructType,
} from "../../types.ts";
import type { SDL3ResourceLayout, ShaderBackend } from "../backend.ts";
import { assembleSpirvModule, encodeSpirvString, floatToWord, SpirvWordBuilder } from "./encoder.ts";
import {
  AddressingModel,
  BuiltIn,
  Capability,
  Decoration,
  Dim,
  ExecutionMode,
  ExecutionModel,
  GLSLstd450,
  ImageFormat,
  MemoryModel,
  Op,
  StorageClass,
} from "./opcodes.ts";

function typeKey(type: ShaderType): string {
  switch (type.kind) {
    case "scalar":
      return `s:${type.scalar}`;
    case "vector":
      return `v:${type.size}:${type.elem.scalar}`;
    case "matrix":
      return `m:${type.cols}x${type.rows}`;
    case "struct":
      return `st:{${Object.entries(type.fields)
        .map(([k, v]) => `${k}:${typeKey(v)}`)
        .join(",")}}`;
    case "array":
      return `a:${typeKey(type.elem)}:${type.length ?? "rt"}`;
    case "texture2d":
      return `tex2d:${type.sampledType.scalar}`;
    case "sampler":
      return "sampler";
  }
}

function alignUp(val: number, align: number): number {
  return Math.ceil(val / align) * align;
}

function typeLayout(type: ShaderType): { size: number; align: number } {
  switch (type.kind) {
    case "scalar":
      return { size: 4, align: 4 };
    case "vector":
      return {
        size: type.size === 3 ? 12 : type.size * 4,
        align: type.size === 2 ? 8 : 16,
      };
    case "matrix":
      return { size: type.cols * 16, align: 16 };
    case "struct": {
      let offset = 0;
      let maxAlign = 4;
      for (const ft of Object.values(type.fields)) {
        const fl = typeLayout(ft);
        maxAlign = Math.max(maxAlign, fl.align);
        offset = alignUp(offset, fl.align) + fl.size;
      }
      return { size: alignUp(offset, maxAlign), align: maxAlign };
    }
    case "array": {
      const el = typeLayout(type.elem);
      const stride = alignUp(el.size, el.align);
      return { size: stride * (type.length ?? 1), align: el.align };
    }
    default:
      return { size: 4, align: 4 };
  }
}

function swizzleIndex(ch: string): number {
  switch (ch) {
    case "x":
    case "r":
      return 0;
    case "y":
    case "g":
      return 1;
    case "z":
    case "b":
      return 2;
    case "w":
    case "a":
      return 3;
    default:
      throw new Error(`Invalid swizzle component: ${ch}`);
  }
}

class SpirvEmitter {
  private nextId = 1;
  private readonly caps = new SpirvWordBuilder();
  private readonly extImports = new SpirvWordBuilder();
  private readonly memModel = new SpirvWordBuilder();
  private readonly entryPoints = new SpirvWordBuilder();
  private readonly execModes = new SpirvWordBuilder();
  private readonly debug = new SpirvWordBuilder();
  private readonly annotations = new SpirvWordBuilder();
  private readonly typesConstsGlobals = new SpirvWordBuilder();
  private readonly funcDecls = new SpirvWordBuilder();
  private readonly funcBodyVars = new SpirvWordBuilder();
  private readonly funcBody = new SpirvWordBuilder();

  private readonly typeIds = new Map<string, number>();
  private readonly ptrTypeIds = new Map<string, number>();
  private readonly constIds = new Map<string, number>();
  private readonly globalVars = new Map<string, { id: number; type: ShaderType; storageClass: number }>();
  private readonly localVars = new Map<number, { id: number; type: ShaderType }>();
  private readonly interfaceVarIds: number[] = [];
  private readonly structFieldIndices = new Map<StructType, Map<string, number>>();
  private readonly runtimeArrayIds = new Map<string, number>();
  private readonly storageBufferStructIds = new Map<string, number>();
  private readonly uniformWrapperStructIds = new Map<string, { structId: number; wrapped: boolean }>();

  private glslExtId = 0;
  private voidTypeId = 0;
  private positionOutVarId = 0;
  private terminated = false;

  public allocId(): number {
    return this.nextId++;
  }

  public emitModule(ast: ShaderModuleAST, layout: SDL3ResourceLayout): Uint8Array {
    // 1. Capabilities & GLSL.std.450
    this.caps.emit(Op.Capability, Capability.Shader);
    this.glslExtId = this.allocId();
    this.extImports.emit(Op.ExtInstImport, this.glslExtId, ...encodeSpirvString("GLSL.std.450"));
    this.memModel.emit(Op.MemoryModel, AddressingModel.Logical, MemoryModel.GLSL450);

    this.voidTypeId = this.allocId();
    this.typesConstsGlobals.emit(Op.TypeVoid, this.voidTypeId);

    const fnVoidTypeId = this.allocId();
    this.typesConstsGlobals.emit(Op.TypeFunction, fnVoidTypeId, this.voidTypeId);

    const mainFnId = this.allocId();

    // 2. Declare stage inputs, outputs, builtins, and descriptor resources
    this.declareGlobals(ast, layout);

    // 3. Emit function body
    const entryLabelId = this.allocId();
    this.funcDecls.emit(Op.Function, this.voidTypeId, mainFnId, 0, fnVoidTypeId);
    this.funcDecls.emit(Op.Label, entryLabelId);

    for (const stmt of ast.body) {
      this.emitStmt(stmt);
    }
    if (!this.terminated) {
      this.funcBody.emit(Op.Return);
    }
    this.funcBody.emit(Op.FunctionEnd);

    // 4. EntryPoint & ExecutionMode
    const execModel =
      ast.stage === "vertex"
        ? ExecutionModel.Vertex
        : ast.stage === "fragment"
          ? ExecutionModel.Fragment
          : ExecutionModel.GLCompute;

    this.entryPoints.emit(
      Op.EntryPoint,
      execModel,
      mainFnId,
      ...encodeSpirvString("main"),
      ...this.interfaceVarIds
    );

    if (ast.stage === "fragment") {
      this.execModes.emit(Op.ExecutionMode, mainFnId, ExecutionMode.OriginUpperLeft);
    } else if (ast.stage === "compute") {
      const [x, y, z] = ast.workgroupSize ?? [1, 1, 1];
      this.execModes.emit(Op.ExecutionMode, mainFnId, ExecutionMode.LocalSize, x, y, z);
    }

    return assembleSpirvModule(this.nextId, [
      this.caps,
      this.extImports,
      this.memModel,
      this.entryPoints,
      this.execModes,
      this.debug,
      this.annotations,
      this.typesConstsGlobals,
      this.funcDecls,
      this.funcBodyVars,
      this.funcBody,
    ]);
  }

  private getTypeId(type: ShaderType): number {
    const key = typeKey(type);
    const existing = this.typeIds.get(key);
    if (existing !== undefined) return existing;

    const id = this.allocId();
    switch (type.kind) {
      case "scalar": {
        if (type.scalar === "bool") {
          this.typesConstsGlobals.emit(Op.TypeBool, id);
        } else if (type.scalar === "f32") {
          this.typesConstsGlobals.emit(Op.TypeFloat, id, 32);
        } else if (type.scalar === "i32") {
          this.typesConstsGlobals.emit(Op.TypeInt, id, 32, 1);
        } else {
          this.typesConstsGlobals.emit(Op.TypeInt, id, 32, 0);
        }
        break;
      }
      case "vector": {
        const elemId = this.getTypeId(type.elem);
        this.typesConstsGlobals.emit(Op.TypeVector, id, elemId, type.size);
        break;
      }
      case "matrix": {
        const colType: ShaderType = { kind: "vector", size: type.rows, elem: t.f32 };
        const colId = this.getTypeId(colType);
        this.typesConstsGlobals.emit(Op.TypeMatrix, id, colId, type.cols);
        break;
      }
      case "struct": {
        const entries = Object.entries(type.fields);
        const memberIds = entries.map(([, ft]) => this.getTypeId(ft));
        this.typesConstsGlobals.emit(Op.TypeStruct, id, ...memberIds);

        const idxMap = new Map<string, number>();
        let offset = 0;
        entries.forEach(([fname, ft], idx) => {
          idxMap.set(fname, idx);
          const fl = typeLayout(ft);
          offset = alignUp(offset, fl.align);
          this.annotations.emit(Op.MemberDecorate, id, idx, Decoration.Offset, offset);
          if (ft.kind === "matrix") {
            this.annotations.emit(Op.MemberDecorate, id, idx, Decoration.ColMajor);
            this.annotations.emit(Op.MemberDecorate, id, idx, Decoration.MatrixStride, 16);
          }
          offset += fl.size;
        });
        this.structFieldIndices.set(type, idxMap);
        break;
      }
      case "texture2d": {
        const sampledId = this.getTypeId(type.sampledType);
        // OpTypeImage: Result, SampledType, Dim=2D(1), Depth=0, Arrayed=0, MS=0, Sampled=1, Format=Unknown(0)
        this.typesConstsGlobals.emit(
          Op.TypeImage,
          id,
          sampledId,
          Dim.Dim2D,
          0,
          0,
          0,
          1,
          ImageFormat.Unknown
        );
        break;
      }
      case "sampler": {
        this.typesConstsGlobals.emit(Op.TypeSampler, id);
        break;
      }
      case "array": {
        const elemId = this.getTypeId(type.elem);
        if (type.length !== undefined) {
          const lenId = this.getConstScalar("u32", type.length);
          this.typesConstsGlobals.emit(Op.TypeArray, id, elemId, lenId);
        } else {
          this.typesConstsGlobals.emit(Op.TypeRuntimeArray, id, elemId);
        }
        break;
      }
    }

    this.typeIds.set(key, id);
    return id;
  }

  private getStorageImageTypeId(access: "readonly" | "readwrite"): number {
    const key = `storage_tex2d:${access}`;
    const existing = this.typeIds.get(key);
    if (existing !== undefined) return existing;
    const f32Id = this.getTypeId(t.f32);
    const id = this.allocId();
    // Sampled=2 (storage image), Format=Rgba32f(1)
    this.typesConstsGlobals.emit(
      Op.TypeImage,
      id,
      f32Id,
      Dim.Dim2D,
      0,
      0,
      0,
      2,
      ImageFormat.Rgba32f
    );
    this.typeIds.set(key, id);
    return id;
  }

  private getSampledImageTypeId(texType: ShaderType): number {
    const key = `sampled_img:${typeKey(texType)}`;
    const existing = this.typeIds.get(key);
    if (existing !== undefined) return existing;
    const imgId = this.getTypeId(texType);
    const id = this.allocId();
    this.typesConstsGlobals.emit(Op.TypeSampledImage, id, imgId);
    this.typeIds.set(key, id);
    return id;
  }

  private getPtrTypeId(storageClass: number, pointeeTypeId: number): number {
    const key = `${storageClass}:${pointeeTypeId}`;
    const existing = this.ptrTypeIds.get(key);
    if (existing !== undefined) return existing;
    const id = this.allocId();
    this.typesConstsGlobals.emit(Op.TypePointer, id, storageClass, pointeeTypeId);
    this.ptrTypeIds.set(key, id);
    return id;
  }

  private getConstScalar(scalar: ScalarKind, value: number | boolean): number {
    const key = `${scalar}:${value}`;
    const existing = this.constIds.get(key);
    if (existing !== undefined) return existing;

    const tyId = this.getTypeId({ kind: "scalar", scalar });
    const id = this.allocId();
    if (scalar === "bool") {
      this.typesConstsGlobals.emit(value ? Op.ConstantTrue : Op.ConstantFalse, tyId, id);
    } else if (scalar === "f32") {
      this.typesConstsGlobals.emit(Op.Constant, tyId, id, floatToWord(Number(value)));
    } else if (scalar === "i32") {
      this.typesConstsGlobals.emit(Op.Constant, tyId, id, Number(value) | 0);
    } else {
      this.typesConstsGlobals.emit(Op.Constant, tyId, id, Number(value) >>> 0);
    }
    this.constIds.set(key, id);
    return id;
  }

  private declareGlobals(ast: ShaderModuleAST, layout: SDL3ResourceLayout): void {
    // Inputs
    for (const inp of ast.inputs) {
      const tyId = this.getTypeId(inp.type);
      const ptrId = this.getPtrTypeId(StorageClass.Input, tyId);
      const varId = this.allocId();
      this.typesConstsGlobals.emit(Op.Variable, ptrId, varId, StorageClass.Input);
      this.annotations.emit(Op.Decorate, varId, Decoration.Location, inp.location);
      this.debug.emit(Op.Name, varId, ...encodeSpirvString(inp.name));
      this.globalVars.set(`input:${inp.name}`, {
        id: varId,
        type: inp.type,
        storageClass: StorageClass.Input,
      });
      this.interfaceVarIds.push(varId);
    }

    // Outputs
    for (const out of ast.outputs) {
      const tyId = this.getTypeId(out.type);
      const ptrId = this.getPtrTypeId(StorageClass.Output, tyId);
      const varId = this.allocId();
      this.typesConstsGlobals.emit(Op.Variable, ptrId, varId, StorageClass.Output);
      this.annotations.emit(Op.Decorate, varId, Decoration.Location, out.location);
      this.debug.emit(Op.Name, varId, ...encodeSpirvString(out.name));
      this.globalVars.set(`output:${out.name}`, {
        id: varId,
        type: out.type,
        storageClass: StorageClass.Output,
      });
      this.interfaceVarIds.push(varId);
    }

    // Vertex Position output
    if (ast.stage === "vertex") {
      const vec4Id = this.getTypeId(t.vec4);
      const ptrId = this.getPtrTypeId(StorageClass.Output, vec4Id);
      this.positionOutVarId = this.allocId();
      this.typesConstsGlobals.emit(Op.Variable, ptrId, this.positionOutVarId, StorageClass.Output);
      this.annotations.emit(
        Op.Decorate,
        this.positionOutVarId,
        Decoration.BuiltIn,
        BuiltIn.Position
      );
      this.interfaceVarIds.push(this.positionOutVarId);
    }

    // Used BuiltIns
    const builtinMap: Record<string, { builtIn: number; type: ShaderType }> = {
      vertexIndex: { builtIn: BuiltIn.VertexIndex, type: t.u32 },
      instanceIndex: { builtIn: BuiltIn.InstanceIndex, type: t.u32 },
      fragCoord: { builtIn: BuiltIn.FragCoord, type: t.vec4 },
      frontFacing: { builtIn: BuiltIn.FrontFacing, type: t.bool },
      globalInvocationId: { builtIn: BuiltIn.GlobalInvocationId, type: t.uvec3 },
      localInvocationId: { builtIn: BuiltIn.LocalInvocationId, type: t.uvec3 },
      workgroupId: { builtIn: BuiltIn.WorkgroupId, type: t.uvec3 },
    };

    for (const bName of ast.usedBuiltins) {
      const info = builtinMap[bName];
      if (!info) continue;
      const tyId = this.getTypeId(info.type);
      const ptrId = this.getPtrTypeId(StorageClass.Input, tyId);
      const varId = this.allocId();
      this.typesConstsGlobals.emit(Op.Variable, ptrId, varId, StorageClass.Input);
      this.annotations.emit(Op.Decorate, varId, Decoration.BuiltIn, info.builtIn);
      this.globalVars.set(`builtin:${bName}`, {
        id: varId,
        type: info.type,
        storageClass: StorageClass.Input,
      });
      this.interfaceVarIds.push(varId);
    }

    // Uniform buffers
    for (const [name, binding] of layout.uniforms) {
      const uniType = binding.decl.type;
      let structId: number;
      let wrapped = false;
      if (uniType.kind === "struct") {
        structId = this.getTypeId(uniType);
      } else {
        structId = this.allocId();
        const innerId = this.getTypeId(uniType);
        this.typesConstsGlobals.emit(Op.TypeStruct, structId, innerId);
        this.annotations.emit(Op.MemberDecorate, structId, 0, Decoration.Offset, 0);
        wrapped = true;
      }
      this.annotations.emit(Op.Decorate, structId, Decoration.Block);
      this.uniformWrapperStructIds.set(name, { structId, wrapped });

      const ptrId = this.getPtrTypeId(StorageClass.Uniform, structId);
      const varId = this.allocId();
      this.typesConstsGlobals.emit(Op.Variable, ptrId, varId, StorageClass.Uniform);
      this.annotations.emit(Op.Decorate, varId, Decoration.DescriptorSet, binding.spirvSet);
      this.annotations.emit(Op.Decorate, varId, Decoration.Binding, binding.spirvBinding);
      this.debug.emit(Op.Name, varId, ...encodeSpirvString(name));
      this.globalVars.set(`uniform:${name}`, {
        id: varId,
        type: uniType,
        storageClass: StorageClass.Uniform,
      });
    }

    // Storage buffers
    for (const [name, binding] of layout.storageBuffers) {
      const elemType = binding.decl.elemType;
      const elemId = this.getTypeId(elemType);
      const rtKey = typeKey(elemType);
      let rtArrayId = this.runtimeArrayIds.get(rtKey);
      if (rtArrayId === undefined) {
        rtArrayId = this.allocId();
        this.typesConstsGlobals.emit(Op.TypeRuntimeArray, rtArrayId, elemId);
        const el = typeLayout(elemType);
        const stride = alignUp(el.size, el.align);
        this.annotations.emit(Op.Decorate, rtArrayId, Decoration.ArrayStride, stride);
        this.runtimeArrayIds.set(rtKey, rtArrayId);
      }

      const bufStructId = this.allocId();
      this.typesConstsGlobals.emit(Op.TypeStruct, bufStructId, rtArrayId);
      this.annotations.emit(Op.Decorate, bufStructId, Decoration.Block);
      this.annotations.emit(Op.MemberDecorate, bufStructId, 0, Decoration.Offset, 0);
      this.storageBufferStructIds.set(name, bufStructId);

      const ptrId = this.getPtrTypeId(StorageClass.StorageBuffer, bufStructId);
      const varId = this.allocId();
      this.typesConstsGlobals.emit(Op.Variable, ptrId, varId, StorageClass.StorageBuffer);
      this.annotations.emit(Op.Decorate, varId, Decoration.DescriptorSet, binding.spirvSet);
      this.annotations.emit(Op.Decorate, varId, Decoration.Binding, binding.spirvBinding);
      if (binding.decl.access === "readonly") {
        this.annotations.emit(Op.Decorate, varId, Decoration.NonWritable);
      }
      this.debug.emit(Op.Name, varId, ...encodeSpirvString(name));
      this.globalVars.set(`storageBuffer:${name}`, {
        id: varId,
        type: binding.decl.arrayType,
        storageClass: StorageClass.StorageBuffer,
      });
    }

    // Textures
    for (const [name, binding] of layout.textures) {
      const imgTypeId =
        binding.decl.access === "sampled"
          ? this.getTypeId(binding.decl.type)
          : this.getStorageImageTypeId(binding.decl.access);
      const ptrId = this.getPtrTypeId(StorageClass.UniformConstant, imgTypeId);
      const varId = this.allocId();
      this.typesConstsGlobals.emit(Op.Variable, ptrId, varId, StorageClass.UniformConstant);
      this.annotations.emit(Op.Decorate, varId, Decoration.DescriptorSet, binding.spirvSet);
      this.annotations.emit(Op.Decorate, varId, Decoration.Binding, binding.spirvBinding);
      if (binding.decl.access === "readonly") {
        this.annotations.emit(Op.Decorate, varId, Decoration.NonWritable);
      }
      this.debug.emit(Op.Name, varId, ...encodeSpirvString(name));
      this.globalVars.set(`texture:${name}`, {
        id: varId,
        type: binding.decl.type,
        storageClass: StorageClass.UniformConstant,
      });
    }

    // Samplers
    for (const [name, binding] of layout.samplers) {
      const sampTypeId = this.getTypeId(t.sampler);
      const ptrId = this.getPtrTypeId(StorageClass.UniformConstant, sampTypeId);
      const varId = this.allocId();
      this.typesConstsGlobals.emit(Op.Variable, ptrId, varId, StorageClass.UniformConstant);
      this.annotations.emit(Op.Decorate, varId, Decoration.DescriptorSet, binding.spirvSet);
      this.annotations.emit(Op.Decorate, varId, Decoration.Binding, binding.spirvBinding);
      this.debug.emit(Op.Name, varId, ...encodeSpirvString(name));
      this.globalVars.set(`sampler:${name}`, {
        id: varId,
        type: t.sampler,
        storageClass: StorageClass.UniformConstant,
      });
    }
  }

  private emitStmt(stmt: StmtNode): void {
    switch (stmt.kind) {
      case "varDecl": {
        const tyId = this.getTypeId(stmt.varType);
        const ptrId = this.getPtrTypeId(StorageClass.Function, tyId);
        const varId = this.allocId();
        this.funcBodyVars.emit(Op.Variable, ptrId, varId, StorageClass.Function);
        this.debug.emit(Op.Name, varId, ...encodeSpirvString(stmt.name));
        this.localVars.set(stmt.id, { id: varId, type: stmt.varType });
        if (stmt.init) {
          const valId = this.emitExpr(stmt.init);
          this.funcBody.emit(Op.Store, varId, valId);
        }
        break;
      }
      case "assign": {
        const ptrId = this.emitLValuePtr(stmt.target);
        const valId = this.emitExpr(stmt.value);
        this.funcBody.emit(Op.Store, ptrId, valId);
        break;
      }
      case "setPosition": {
        const valId = this.emitExpr(stmt.value);
        this.funcBody.emit(Op.Store, this.positionOutVarId, valId);
        break;
      }
      case "bufferStore": {
        if (stmt.buffer.kind !== "var") throw new Error("Expected storage buffer variable");
        const gv = this.globalVars.get(`storageBuffer:${stmt.buffer.name}`);
        if (!gv || gv.type.kind !== "array") throw new Error(`Unknown storage buffer: ${stmt.buffer.name}`);
        const elemId = this.getTypeId(gv.type.elem);
        const ptrId = this.getPtrTypeId(StorageClass.StorageBuffer, elemId);
        const zeroId = this.getConstScalar("i32", 0);
        const idxId = this.emitExpr(stmt.index);
        const accessId = this.allocId();
        this.funcBody.emit(Op.AccessChain, ptrId, accessId, gv.id, zeroId, idxId);
        const valId = this.emitExpr(stmt.value);
        this.funcBody.emit(Op.Store, accessId, valId);
        break;
      }
      case "textureStore": {
        const texId = this.emitExpr(stmt.texture);
        const coordId = this.emitExpr(stmt.coord);
        const valId = this.emitExpr(stmt.value);
        this.funcBody.emit(Op.ImageWrite, texId, coordId, valId);
        break;
      }
      case "if": {
        const condId = this.emitExpr(stmt.cond);
        const thenLabel = this.allocId();
        const mergeLabel = this.allocId();
        const elseLabel = stmt.elseBlock ? this.allocId() : mergeLabel;

        this.funcBody.emit(Op.SelectionMerge, mergeLabel, 0);
        this.funcBody.emit(Op.BranchConditional, condId, thenLabel, elseLabel);

        this.funcBody.emit(Op.Label, thenLabel);
        const prevTerm = this.terminated;
        this.terminated = false;
        for (const s of stmt.thenBlock) this.emitStmt(s);
        if (!this.terminated) this.funcBody.emit(Op.Branch, mergeLabel);

        if (stmt.elseBlock) {
          this.funcBody.emit(Op.Label, elseLabel);
          this.terminated = false;
          for (const s of stmt.elseBlock) this.emitStmt(s);
          if (!this.terminated) this.funcBody.emit(Op.Branch, mergeLabel);
        }

        this.terminated = prevTerm;
        this.funcBody.emit(Op.Label, mergeLabel);
        break;
      }
      case "for": {
        const tyId = this.getTypeId(stmt.varType);
        const ptrId = this.getPtrTypeId(StorageClass.Function, tyId);
        const varId = this.allocId();
        this.funcBodyVars.emit(Op.Variable, ptrId, varId, StorageClass.Function);
        this.localVars.set(stmt.varId, { id: varId, type: stmt.varType });
        const initId = this.emitExpr(stmt.init);
        this.funcBody.emit(Op.Store, varId, initId);

        const headerLabel = this.allocId();
        const bodyLabel = this.allocId();
        const continueLabel = this.allocId();
        const mergeLabel = this.allocId();

        this.funcBody.emit(Op.Branch, headerLabel);
        this.funcBody.emit(Op.Label, headerLabel);
        this.funcBody.emit(Op.LoopMerge, mergeLabel, continueLabel, 0);
        const condId = this.emitExpr(stmt.cond);
        this.funcBody.emit(Op.BranchConditional, condId, bodyLabel, mergeLabel);

        this.funcBody.emit(Op.Label, bodyLabel);
        for (const s of stmt.body) this.emitStmt(s);
        this.funcBody.emit(Op.Branch, continueLabel);

        this.funcBody.emit(Op.Label, continueLabel);
        for (const s of stmt.step) this.emitStmt(s);
        this.funcBody.emit(Op.Branch, headerLabel);

        this.funcBody.emit(Op.Label, mergeLabel);
        break;
      }
      case "discard": {
        this.funcBody.emit(Op.Kill);
        this.terminated = true;
        break;
      }
      case "return": {
        this.funcBody.emit(Op.Return);
        this.terminated = true;
        break;
      }
    }
  }

  private emitLValuePtr(node: ExprNode): number {
    if (node.kind === "var") {
      if (node.refKind === "local" && node.id !== undefined) {
        const lv = this.localVars.get(node.id);
        if (!lv) throw new Error(`Unknown local var id ${node.id}`);
        return lv.id;
      }
      if (node.refKind === "output") {
        const gv = this.globalVars.get(`output:${node.name}`);
        if (!gv) throw new Error(`Unknown output var ${node.name}`);
        return gv.id;
      }
    }
    throw new Error(`Unsupported assignment target: ${node.kind}`);
  }

  private emitVarPtr(node: Extract<ExprNode, { kind: "var" }>): {
    ptrId: number;
    storageClass: number;
    type: ShaderType;
  } {
    if (node.refKind === "local" && node.id !== undefined) {
      const lv = this.localVars.get(node.id);
      if (!lv) throw new Error(`Unknown local var ${node.name}`);
      return { ptrId: lv.id, storageClass: StorageClass.Function, type: lv.type };
    }
    const gv = this.globalVars.get(`${node.refKind}:${node.name}`);
    if (!gv) throw new Error(`Unknown global var ${node.refKind}:${node.name}`);
    return { ptrId: gv.id, storageClass: gv.storageClass, type: gv.type };
  }

  private emitFieldPtr(node: Extract<ExprNode, { kind: "field" }>): {
    ptrId: number;
    storageClass: number;
    type: ShaderType;
  } | null {
    if (node.base.kind === "var" && node.base.refKind === "uniform") {
      const gv = this.globalVars.get(`uniform:${node.base.name}`);
      if (!gv || gv.type.kind !== "struct") return null;
      const idx = this.structFieldIndices.get(gv.type)?.get(node.field);
      if (idx === undefined) throw new Error(`Unknown uniform field ${node.field}`);
      const fieldTyId = this.getTypeId(node.type);
      const ptrTyId = this.getPtrTypeId(StorageClass.Uniform, fieldTyId);
      const idxConstId = this.getConstScalar("i32", idx);
      const outPtrId = this.allocId();
      this.funcBody.emit(Op.AccessChain, ptrTyId, outPtrId, gv.id, idxConstId);
      return { ptrId: outPtrId, storageClass: StorageClass.Uniform, type: node.type };
    }
    return null;
  }

  private emitExpr(node: ExprNode): number {
    switch (node.kind) {
      case "literal":
        return this.getConstScalar(node.scalar, node.value);
      case "var": {
        const info = this.emitVarPtr(node);
        const tyId = this.getTypeId(info.type);
        const resId = this.allocId();
        this.funcBody.emit(Op.Load, tyId, resId, info.ptrId);
        return resId;
      }
      case "field": {
        const ptrInfo = this.emitFieldPtr(node);
        if (ptrInfo) {
          const tyId = this.getTypeId(ptrInfo.type);
          const resId = this.allocId();
          this.funcBody.emit(Op.Load, tyId, resId, ptrInfo.ptrId);
          return resId;
        }
        const baseVal = this.emitExpr(node.base);
        if (node.base.type.kind !== "struct") throw new Error("Field access on non-struct");
        const idx = this.structFieldIndices.get(node.base.type)?.get(node.field);
        if (idx === undefined) throw new Error(`Unknown struct field ${node.field}`);
        const tyId = this.getTypeId(node.type);
        const resId = this.allocId();
        this.funcBody.emit(Op.CompositeExtract, tyId, resId, baseVal, idx);
        return resId;
      }
      case "swizzle": {
        const baseId = this.emitExpr(node.base);
        const tyId = this.getTypeId(node.type);
        const resId = this.allocId();
        if (node.components.length === 1) {
          this.funcBody.emit(
            Op.CompositeExtract,
            tyId,
            resId,
            baseId,
            swizzleIndex(node.components[0]!)
          );
        } else {
          const indices = [...node.components].map(swizzleIndex);
          this.funcBody.emit(Op.VectorShuffle, tyId, resId, baseId, baseId, ...indices);
        }
        return resId;
      }
      case "construct": {
        const tyId = this.getTypeId(node.targetType);
        const argIds = node.args.map((a) => this.emitExpr(a));
        const resId = this.allocId();
        this.funcBody.emit(Op.CompositeConstruct, tyId, resId, ...argIds);
        return resId;
      }
      case "unary": {
        const opId = this.emitExpr(node.operand);
        const tyId = this.getTypeId(node.type);
        const resId = this.allocId();
        if (node.op === "!") {
          this.funcBody.emit(Op.LogicalNot, tyId, resId, opId);
        } else if (node.op === "-") {
          const isFloat =
            (node.type.kind === "scalar" && node.type.scalar === "f32") ||
            (node.type.kind === "vector" && node.type.elem.scalar === "f32");
          this.funcBody.emit(isFloat ? Op.FNegate : Op.SNegate, tyId, resId, opId);
        } else {
          throw new Error(`Unsupported unary op: ${node.op}`);
        }
        return resId;
      }
      case "binary":
        return this.emitBinary(node);
      case "call":
        return this.emitCall(node);
      case "sample": {
        const texId = this.emitExpr(node.texture);
        const sampId = this.emitExpr(node.sampler);
        const uvId = this.emitExpr(node.uv);
        const sampledImgTyId = this.getSampledImageTypeId(node.texture.type);
        const sampledImgId = this.allocId();
        this.funcBody.emit(Op.SampledImage, sampledImgTyId, sampledImgId, texId, sampId);
        const vec4Id = this.getTypeId(t.vec4);
        const resId = this.allocId();
        if (node.lod) {
          const lodId = this.emitExpr(node.lod);
          // ImageOperands: Lod = 0x2
          this.funcBody.emit(
            Op.ImageSampleExplicitLod,
            vec4Id,
            resId,
            sampledImgId,
            uvId,
            0x2,
            lodId
          );
        } else {
          this.funcBody.emit(Op.ImageSampleImplicitLod, vec4Id, resId, sampledImgId, uvId);
        }
        return resId;
      }
      case "textureLoad": {
        const texId = this.emitExpr(node.texture);
        const coordId = this.emitExpr(node.coord);
        const vec4Id = this.getTypeId(t.vec4);
        const resId = this.allocId();
        if (node.lod) {
          const lodId = this.emitExpr(node.lod);
          this.funcBody.emit(Op.ImageFetch, vec4Id, resId, texId, coordId, 0x2, lodId);
        } else {
          this.funcBody.emit(Op.ImageRead, vec4Id, resId, texId, coordId);
        }
        return resId;
      }
      case "bufferLoad": {
        if (node.buffer.kind !== "var") throw new Error("Expected storage buffer variable");
        const gv = this.globalVars.get(`storageBuffer:${node.buffer.name}`);
        if (!gv) throw new Error(`Unknown storage buffer: ${node.buffer.name}`);
        const elemId = this.getTypeId(node.type);
        const ptrId = this.getPtrTypeId(StorageClass.StorageBuffer, elemId);
        const zeroId = this.getConstScalar("i32", 0);
        const idxId = this.emitExpr(node.index);
        const accessId = this.allocId();
        this.funcBody.emit(Op.AccessChain, ptrId, accessId, gv.id, zeroId, idxId);
        const resId = this.allocId();
        this.funcBody.emit(Op.Load, elemId, resId, accessId);
        return resId;
      }
      case "index": {
        throw new Error("Direct array indexing outside storage buffer is not supported yet");
      }
    }
  }

  private emitBinary(node: Extract<ExprNode, { kind: "binary" }>): number {
    const lId = this.emitExpr(node.left);
    const rId = this.emitExpr(node.right);
    const tyId = this.getTypeId(node.type);
    const resId = this.allocId();

    const lt = node.left.type;
    const rt = node.right.type;
    const isFloat =
      (lt.kind === "scalar" && lt.scalar === "f32") ||
      (lt.kind === "vector" && lt.elem.scalar === "f32") ||
      lt.kind === "matrix";
    const isSigned =
      (lt.kind === "scalar" && lt.scalar === "i32") ||
      (lt.kind === "vector" && lt.elem.scalar === "i32");

    if (node.op === "*") {
      if (lt.kind === "matrix" && rt.kind === "vector") {
        this.funcBody.emit(Op.MatrixTimesVector, tyId, resId, lId, rId);
        return resId;
      }
      if (lt.kind === "matrix" && rt.kind === "matrix") {
        this.funcBody.emit(Op.MatrixTimesMatrix, tyId, resId, lId, rId);
        return resId;
      }
      if (lt.kind === "matrix" && rt.kind === "scalar") {
        this.funcBody.emit(Op.MatrixTimesScalar, tyId, resId, lId, rId);
        return resId;
      }
      if (lt.kind === "vector" && rt.kind === "scalar") {
        this.funcBody.emit(Op.VectorTimesScalar, tyId, resId, lId, rId);
        return resId;
      }
      if (lt.kind === "scalar" && rt.kind === "vector") {
        this.funcBody.emit(Op.VectorTimesScalar, tyId, resId, rId, lId);
        return resId;
      }
      this.funcBody.emit(isFloat ? Op.FMul : Op.IMul, tyId, resId, lId, rId);
      return resId;
    }

    const opMap: Record<string, number> = {
      "+": isFloat ? Op.FAdd : Op.IAdd,
      "-": isFloat ? Op.FSub : Op.ISub,
      "/": isFloat ? Op.FDiv : isSigned ? Op.SDiv : Op.UDiv,
      "%": isFloat ? Op.FMod : isSigned ? Op.SMod : Op.UMod,
      "==": isFloat ? Op.FOrdEqual : lt.kind === "scalar" && lt.scalar === "bool" ? Op.LogicalEqual : Op.IEqual,
      "!=": isFloat ? Op.FOrdNotEqual : lt.kind === "scalar" && lt.scalar === "bool" ? Op.LogicalNotEqual : Op.INotEqual,
      "<": isFloat ? Op.FOrdLessThan : isSigned ? Op.SLessThan : Op.ULessThan,
      "<=": isFloat ? Op.FOrdLessThanEqual : isSigned ? Op.SLessThanEqual : Op.ULessThanEqual,
      ">": isFloat ? Op.FOrdGreaterThan : isSigned ? Op.SGreaterThan : Op.UGreaterThan,
      ">=": isFloat ? Op.FOrdGreaterThanEqual : isSigned ? Op.SGreaterThanEqual : Op.UGreaterThanEqual,
      "&&": Op.LogicalAnd,
      "||": Op.LogicalOr,
    };

    const spirvOp = opMap[node.op];
    if (spirvOp === undefined) {
      throw new Error(`Unsupported binary operator in SPIR-V: ${node.op}`);
    }
    this.funcBody.emit(spirvOp, tyId, resId, lId, rId);
    return resId;
  }

  private emitCall(node: Extract<ExprNode, { kind: "call" }>): number {
    const argIds = node.args.map((a) => this.emitExpr(a));
    const tyId = this.getTypeId(node.type);
    const resId = this.allocId();

    if (node.fn === "dot") {
      this.funcBody.emit(Op.Dot, tyId, resId, argIds[0]!, argIds[1]!);
      return resId;
    }
    if (node.fn === "select") {
      this.funcBody.emit(Op.Select, tyId, resId, argIds[0]!, argIds[1]!, argIds[2]!);
      return resId;
    }

    const glslOpMap: Record<string, number> = {
      abs: GLSLstd450.FAbs,
      floor: GLSLstd450.Floor,
      ceil: GLSLstd450.Ceil,
      fract: GLSLstd450.Fract,
      sin: GLSLstd450.Sin,
      cos: GLSLstd450.Cos,
      tan: GLSLstd450.Tan,
      pow: GLSLstd450.Pow,
      sqrt: GLSLstd450.Sqrt,
      min: GLSLstd450.FMin,
      max: GLSLstd450.FMax,
      clamp: GLSLstd450.FClamp,
      mix: GLSLstd450.FMix,
      step: GLSLstd450.Step,
      smoothstep: GLSLstd450.SmoothStep,
      length: GLSLstd450.Length,
      distance: GLSLstd450.Distance,
      cross: GLSLstd450.Cross,
      normalize: GLSLstd450.Normalize,
      reflect: GLSLstd450.Reflect,
    };

    const extOp = glslOpMap[node.fn];
    if (extOp === undefined) {
      throw new Error(`Unsupported builtin function in SPIR-V: ${node.fn}`);
    }
    this.funcBody.emit(Op.ExtInst, tyId, resId, this.glslExtId, extOp, ...argIds);
    return resId;
  }
}

export class SpirvBackend implements ShaderBackend {
  public emit(ast: ShaderModuleAST, layout: SDL3ResourceLayout): GeneratedShader {
    const emitter = new SpirvEmitter();
    const code = emitter.emitModule(ast, layout);
    return {
      code,
      format: "spirv",
      stage: ast.stage,
      entrypoint: "main",
      sdl3: layout.metadata,
    };
  }
}
