import type { ExprNode, ShaderModuleAST, StmtNode } from "../../ast/nodes.ts";
import type { GeneratedShader, ShaderType, StructType } from "../../types.ts";
import type { SDL3ResourceLayout, ShaderBackend } from "../backend.ts";

function mslScalar(scalar: string): string {
  switch (scalar) {
    case "f32":
      return "float";
    case "i32":
      return "int";
    case "u32":
      return "uint";
    case "bool":
      return "bool";
    default:
      throw new Error(`Unsupported scalar type: ${scalar}`);
  }
}

function mslType(type: ShaderType, structNames: Map<StructType, string>): string {
  switch (type.kind) {
    case "scalar":
      return mslScalar(type.scalar);
    case "vector": {
      const base = mslScalar(type.elem.scalar);
      return `${base}${type.size}`;
    }
    case "matrix":
      return `float${type.cols}x${type.rows}`;
    case "struct": {
      const name = structNames.get(type);
      if (!name) throw new Error("Unregistered struct type in MSL emitter");
      return name;
    }
    case "array":
      return mslType(type.elem, structNames);
    case "texture2d":
      return "texture2d<float>";
    case "sampler":
      return "sampler";
  }
}

function collectStructs(ast: ShaderModuleAST): Map<StructType, string> {
  const structs = new Map<StructType, string>();
  let idx = 0;

  const visitType = (type: ShaderType): void => {
    if (type.kind === "struct") {
      if (!structs.has(type)) {
        for (const fieldType of Object.values(type.fields)) {
          visitType(fieldType);
        }
        structs.set(type, `UniformStruct_${idx++}`);
      }
    } else if (type.kind === "array") {
      visitType(type.elem);
    }
  };

  for (const u of ast.uniforms) visitType(u.type);
  for (const b of ast.storageBuffers) visitType(b.elemType);
  return structs;
}

function emitExpr(
  node: ExprNode,
  ast: ShaderModuleAST,
  structNames: Map<StructType, string>
): string {
  switch (node.kind) {
    case "literal": {
      if (node.scalar === "bool") return node.value ? "true" : "false";
      if (node.scalar === "u32") return `${Number(node.value) >>> 0}u`;
      if (node.scalar === "i32") return `${Number(node.value) | 0}`;
      const num = Number(node.value);
      return Number.isInteger(num) ? `${num}.0` : `${num}`;
    }
    case "var": {
      if (node.refKind === "input") {
        return `_in.${node.name}`;
      }
      if (node.refKind === "output") {
        return `_out.${node.name}`;
      }
      if (node.refKind === "builtin") {
        if (node.name === "fragCoord" && ast.stage === "fragment") {
          return "_in._fragCoord";
        }
        return `_${node.name}`;
      }
      return node.name;
    }
    case "swizzle":
      return `${emitExpr(node.base, ast, structNames)}.${node.components}`;
    case "field":
      return `${emitExpr(node.base, ast, structNames)}.${node.field}`;
    case "index":
      return `${emitExpr(node.base, ast, structNames)}[${emitExpr(node.index, ast, structNames)}]`;
    case "construct": {
      const ty = mslType(node.targetType, structNames);
      const args = node.args.map((a) => emitExpr(a, ast, structNames)).join(", ");
      return `${ty}(${args})`;
    }
    case "binary":
      return `(${emitExpr(node.left, ast, structNames)} ${node.op} ${emitExpr(node.right, ast, structNames)})`;
    case "unary":
      return `(${node.op}${emitExpr(node.operand, ast, structNames)})`;
    case "call": {
      const args = node.args.map((a) => emitExpr(a, ast, structNames));
      if (node.fn === "select") {
        // Metal select(falseVal, trueVal, cond)
        return `select(${args[2]}, ${args[1]}, ${args[0]})`;
      }
      if (node.fn === "fract") {
        return `fract(${args[0]})`;
      }
      return `${node.fn}(${args.join(", ")})`;
    }
    case "sample": {
      const tex = emitExpr(node.texture, ast, structNames);
      const samp = emitExpr(node.sampler, ast, structNames);
      const uv = emitExpr(node.uv, ast, structNames);
      if (node.lod) {
        const lod = emitExpr(node.lod, ast, structNames);
        return `${tex}.sample(${samp}, ${uv}, level(${lod}))`;
      }
      return `${tex}.sample(${samp}, ${uv})`;
    }
    case "textureLoad": {
      const tex = emitExpr(node.texture, ast, structNames);
      const coord = emitExpr(node.coord, ast, structNames);
      if (node.lod) {
        return `${tex}.read(uint2(${coord}), ${emitExpr(node.lod, ast, structNames)})`;
      }
      return `${tex}.read(uint2(${coord}))`;
    }
    case "bufferLoad": {
      const buf = emitExpr(node.buffer, ast, structNames);
      const idx = emitExpr(node.index, ast, structNames);
      return `${buf}[${idx}]`;
    }
  }
}

function emitStmt(
  stmt: StmtNode,
  ast: ShaderModuleAST,
  structNames: Map<StructType, string>,
  indent: string
): string[] {
  const lines: string[] = [];
  switch (stmt.kind) {
    case "varDecl": {
      const ty = mslType(stmt.varType, structNames);
      if (stmt.init) {
        lines.push(`${indent}${ty} ${stmt.name} = ${emitExpr(stmt.init, ast, structNames)};`);
      } else {
        lines.push(`${indent}${ty} ${stmt.name};`);
      }
      break;
    }
    case "assign": {
      lines.push(
        `${indent}${emitExpr(stmt.target, ast, structNames)} = ${emitExpr(stmt.value, ast, structNames)};`
      );
      break;
    }
    case "setPosition": {
      lines.push(`${indent}_out._position = ${emitExpr(stmt.value, ast, structNames)};`);
      break;
    }
    case "bufferStore": {
      const buf = emitExpr(stmt.buffer, ast, structNames);
      const idx = emitExpr(stmt.index, ast, structNames);
      const val = emitExpr(stmt.value, ast, structNames);
      lines.push(`${indent}${buf}[${idx}] = ${val};`);
      break;
    }
    case "textureStore": {
      const tex = emitExpr(stmt.texture, ast, structNames);
      const coord = emitExpr(stmt.coord, ast, structNames);
      const val = emitExpr(stmt.value, ast, structNames);
      lines.push(`${indent}${tex}.write(${val}, uint2(${coord}));`);
      break;
    }
    case "if": {
      lines.push(`${indent}if (${emitExpr(stmt.cond, ast, structNames)}) {`);
      for (const s of stmt.thenBlock) {
        lines.push(...emitStmt(s, ast, structNames, `${indent}  `));
      }
      if (stmt.elseBlock && stmt.elseBlock.length > 0) {
        lines.push(`${indent}} else {`);
        for (const s of stmt.elseBlock) {
          lines.push(...emitStmt(s, ast, structNames, `${indent}  `));
        }
      }
      lines.push(`${indent}}`);
      break;
    }
    case "for": {
      const ty = mslType(stmt.varType, structNames);
      const initExpr = emitExpr(stmt.init, ast, structNames);
      const condExpr = emitExpr(stmt.cond, ast, structNames);
      const stepStmts = stmt.step
        .flatMap((s) => emitStmt(s, ast, structNames, ""))
        .map((s) => s.replace(/;$/, ""))
        .join(", ");
      lines.push(`${indent}for (${ty} ${stmt.varName} = ${initExpr}; ${condExpr}; ${stepStmts}) {`);
      for (const s of stmt.body) {
        lines.push(...emitStmt(s, ast, structNames, `${indent}  `));
      }
      lines.push(`${indent}}`);
      break;
    }
    case "discard": {
      lines.push(`${indent}discard_fragment();`);
      break;
    }
    case "return": {
      if (stmt.value) {
        lines.push(`${indent}return ${emitExpr(stmt.value, ast, structNames)};`);
      } else {
        lines.push(`${indent}return;`);
      }
      break;
    }
  }
  return lines;
}

export class MSLBackend implements ShaderBackend {
  public emit(ast: ShaderModuleAST, layout: SDL3ResourceLayout): GeneratedShader {
    const structNames = collectStructs(ast);
    const lines: string[] = [
      "// Generated by @vulcania/shaders (MSL backend)",
      "#include <metal_stdlib>",
      "using namespace metal;",
      "",
    ];

    // Emit structs
    for (const [structType, name] of structNames) {
      lines.push(`struct ${name} {`);
      for (const [fieldName, fieldType] of Object.entries(structType.fields)) {
        lines.push(`  ${mslType(fieldType, structNames)} ${fieldName};`);
      }
      lines.push("};", "");
    }

    const hasStageIn =
      ast.stage !== "compute" &&
      (ast.inputs.length > 0 || (ast.stage === "fragment" && ast.usedBuiltins.has("fragCoord")));

    if (hasStageIn) {
      lines.push("struct StageIn {");
      if (ast.stage === "fragment" && ast.usedBuiltins.has("fragCoord")) {
        lines.push("  float4 _fragCoord [[position]];");
      }
      for (const inp of ast.inputs) {
        const attr =
          ast.stage === "vertex"
            ? `[[attribute(${inp.location})]]`
            : `[[user(locn${inp.location})]]`;
        lines.push(`  ${mslType(inp.type, structNames)} ${inp.name} ${attr};`);
      }
      lines.push("};", "");
    }

    const hasStageOut = ast.stage !== "compute";
    if (hasStageOut) {
      lines.push("struct StageOut {");
      if (ast.stage === "vertex") {
        lines.push("  float4 _position [[position]];");
      }
      for (const out of ast.outputs) {
        const attr =
          ast.stage === "vertex"
            ? `[[user(locn${out.location})]]`
            : `[[color(${out.location})]]`;
        lines.push(`  ${mslType(out.type, structNames)} ${out.name} ${attr};`);
      }
      lines.push("};", "");
    }

    // Build function parameters
    const params: string[] = [];
    if (hasStageIn) {
      params.push("StageIn _in [[stage_in]]");
    }

    // Built-ins
    if (ast.stage === "vertex") {
      if (ast.usedBuiltins.has("vertexIndex")) params.push("uint _vertexIndex [[vertex_id]]");
      if (ast.usedBuiltins.has("instanceIndex")) params.push("uint _instanceIndex [[instance_id]]");
    } else if (ast.stage === "fragment") {
      if (ast.usedBuiltins.has("frontFacing")) params.push("bool _frontFacing [[front_facing]]");
    } else if (ast.stage === "compute") {
      if (ast.usedBuiltins.has("globalInvocationId")) {
        params.push("uint3 _globalInvocationId [[thread_position_in_grid]]");
      }
      if (ast.usedBuiltins.has("localInvocationId")) {
        params.push("uint3 _localInvocationId [[thread_position_in_threadgroup]]");
      }
      if (ast.usedBuiltins.has("workgroupId")) {
        params.push("uint3 _workgroupId [[threadgroup_position_in_grid]]");
      }
    }

    // Uniform buffers
    for (const [name, binding] of layout.uniforms) {
      const ty = mslType(binding.decl.type, structNames);
      params.push(`constant ${ty}& ${name} [[buffer(${binding.mslIndex})]]`);
    }

    // Storage buffers
    for (const [name, binding] of layout.storageBuffers) {
      const elemTy = mslType(binding.decl.elemType, structNames);
      const qualifier = binding.decl.access === "readonly" ? "const device" : "device";
      params.push(`${qualifier} ${elemTy}* ${name} [[buffer(${binding.mslIndex})]]`);
    }

    // Textures
    for (const [name, binding] of layout.textures) {
      const access =
        binding.decl.access === "sampled"
          ? "access::sample"
          : binding.decl.access === "readonly"
            ? "access::read"
            : "access::read_write";
      params.push(`texture2d<float, ${access}> ${name} [[texture(${binding.mslIndex})]]`);
    }

    // Samplers
    for (const [name, binding] of layout.samplers) {
      params.push(`sampler ${name} [[sampler(${binding.mslIndex})]]`);
    }

    const qualifier =
      ast.stage === "vertex" ? "vertex" : ast.stage === "fragment" ? "fragment" : "kernel";
    const returnType = hasStageOut ? "StageOut" : "void";
    const entrypoint = "main0";

    lines.push(`${qualifier} ${returnType} ${entrypoint}(`);
    lines.push(params.map((p) => `  ${p}`).join(",\n"));
    lines.push(") {");

    if (hasStageOut) {
      lines.push("  StageOut _out{};");
    }

    for (const stmt of ast.body) {
      lines.push(...emitStmt(stmt, ast, structNames, "  "));
    }

    if (hasStageOut) {
      lines.push("  return _out;");
    }
    lines.push("}", "");

    const source = lines.join("\n");
    const code = new TextEncoder().encode(source);

    return {
      code,
      format: "msl",
      stage: ast.stage,
      entrypoint,
      source,
      sdl3: layout.metadata,
    };
  }
}
