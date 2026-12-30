import type {
  SamplerDecl,
  ShaderModuleAST,
  StorageBufferDecl,
  TextureDecl,
  UniformDecl,
} from "../ast/nodes.ts";
import type { GeneratedShader, SDL3ShaderMetadata } from "../types.ts";

export interface ResourceBinding {
  readonly name: string;
  readonly spirvSet: number;
  readonly spirvBinding: number;
  readonly mslIndex: number;
}

export interface SDL3ResourceLayout {
  readonly metadata: SDL3ShaderMetadata;
  readonly uniforms: ReadonlyMap<string, ResourceBinding & { decl: UniformDecl }>;
  readonly textures: ReadonlyMap<string, ResourceBinding & { decl: TextureDecl }>;
  readonly samplers: ReadonlyMap<string, ResourceBinding & { decl: SamplerDecl }>;
  readonly storageBuffers: ReadonlyMap<string, ResourceBinding & { decl: StorageBufferDecl }>;
}

/**
 * Computes SDL3 GPU resource counts and descriptor bindings for both SPIR-V and MSL.
 *
 * Follows SDL3 GPU descriptor set conventions:
 * - Vertex:   Set 0 = sampled/RO textures & RO buffers, Set 1 = uniform buffers
 * - Fragment: Set 2 = sampled/RO textures & RO buffers, Set 3 = uniform buffers
 * - Compute:  Set 0 = sampled/RO textures & RO buffers, Set 1 = RW textures & RW buffers, Set 2 = uniform buffers
 */
export function computeSDL3Layout(ast: ShaderModuleAST): SDL3ResourceLayout {
  const uniforms = new Map<string, ResourceBinding & { decl: UniformDecl }>();
  const textures = new Map<string, ResourceBinding & { decl: TextureDecl }>();
  const samplers = new Map<string, ResourceBinding & { decl: SamplerDecl }>();
  const storageBuffers = new Map<string, ResourceBinding & { decl: StorageBufferDecl }>();

  const sampledTextures = ast.textures.filter((t) => t.access === "sampled");
  const roStorageTextures = ast.textures.filter((t) => t.access === "readonly");
  const rwStorageTextures = ast.textures.filter((t) => t.access === "readwrite");

  const roBuffers = ast.storageBuffers.filter((b) => b.access === "readonly");
  const rwBuffers = ast.storageBuffers.filter((b) => b.access === "readwrite");

  const resourceSet = ast.stage === "fragment" ? 2 : 0;
  const uniformSet = ast.stage === "compute" ? 2 : ast.stage === "fragment" ? 3 : 1;
  const rwComputeSet = 1;

  let set0Binding = 0;
  let mslTextureIdx = 0;
  let mslSamplerIdx = 0;
  let mslBufferIdx = 0;

  // Sampled textures & samplers
  for (const tex of sampledTextures) {
    textures.set(tex.name, {
      name: tex.name,
      spirvSet: resourceSet,
      spirvBinding: set0Binding++,
      mslIndex: mslTextureIdx++,
      decl: tex,
    });
  }
  for (const samp of ast.samplers) {
    samplers.set(samp.name, {
      name: samp.name,
      spirvSet: resourceSet,
      spirvBinding: set0Binding++,
      mslIndex: mslSamplerIdx++,
      decl: samp,
    });
  }

  // Read-only storage textures
  for (const tex of roStorageTextures) {
    textures.set(tex.name, {
      name: tex.name,
      spirvSet: resourceSet,
      spirvBinding: set0Binding++,
      mslIndex: mslTextureIdx++,
      decl: tex,
    });
  }

  // Read-only storage buffers
  for (const buf of roBuffers) {
    storageBuffers.set(buf.name, {
      name: buf.name,
      spirvSet: resourceSet,
      spirvBinding: set0Binding++,
      mslIndex: mslBufferIdx++,
      decl: buf,
    });
  }

  // Uniform buffers
  let uniformBinding = 0;
  for (const uni of ast.uniforms) {
    uniforms.set(uni.name, {
      name: uni.name,
      spirvSet: uniformSet,
      spirvBinding: uniformBinding++,
      mslIndex: mslBufferIdx++,
      decl: uni,
    });
  }

  // Read-write storage textures & buffers (compute or fragment)
  let rwBinding = 0;
  const rwSet = ast.stage === "compute" ? rwComputeSet : resourceSet;
  for (const tex of rwStorageTextures) {
    textures.set(tex.name, {
      name: tex.name,
      spirvSet: rwSet,
      spirvBinding: ast.stage === "compute" ? rwBinding++ : set0Binding++,
      mslIndex: mslTextureIdx++,
      decl: tex,
    });
  }
  for (const buf of rwBuffers) {
    storageBuffers.set(buf.name, {
      name: buf.name,
      spirvSet: rwSet,
      spirvBinding: ast.stage === "compute" ? rwBinding++ : set0Binding++,
      mslIndex: mslBufferIdx++,
      decl: buf,
    });
  }

  const totalStorageTextures = roStorageTextures.length + rwStorageTextures.length;
  const totalStorageBuffers = roBuffers.length + rwBuffers.length;

  const metadata: SDL3ShaderMetadata =
    ast.stage === "compute"
      ? {
          numSamplers: Math.max(sampledTextures.length, ast.samplers.length),
          numStorageTextures: totalStorageTextures,
          numStorageBuffers: totalStorageBuffers,
          numUniformBuffers: ast.uniforms.length,
          numReadOnlyStorageTextures: roStorageTextures.length,
          numReadOnlyStorageBuffers: roBuffers.length,
          numReadWriteStorageTextures: rwStorageTextures.length,
          numReadWriteStorageBuffers: rwBuffers.length,
          threadcountX: ast.workgroupSize?.[0] ?? 1,
          threadcountY: ast.workgroupSize?.[1] ?? 1,
          threadcountZ: ast.workgroupSize?.[2] ?? 1,
        }
      : {
          numSamplers: Math.max(sampledTextures.length, ast.samplers.length),
          numStorageTextures: totalStorageTextures,
          numStorageBuffers: totalStorageBuffers,
          numUniformBuffers: ast.uniforms.length,
        };

  return {
    metadata,
    uniforms,
    textures,
    samplers,
    storageBuffers,
  };
}

export interface ShaderBackend {
  emit(ast: ShaderModuleAST, layout: SDL3ResourceLayout): GeneratedShader;
}
