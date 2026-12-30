import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Shader, t } from "../src/index.ts";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "vulcania-shaders-test-"));
  tempDirs.push(dir);
  return dir;
}

afterAll(() => {
  for (const dir of tempDirs) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("@vulcania/shaders", () => {
  test("vertex shader generates valid SPIR-V and MSL with SDL3 metadata", () => {
    const vert = Shader.vertex()
      .input("position", 0, t.vec3)
      .input("uv", 1, t.vec2)
      .output("vUv", 0, t.vec2)
      .uniform(
        "camera",
        t.struct({
          mvp: t.mat4,
          time: t.f32,
        })
      )
      .main((ctx, s) => {
        s.set(ctx.outputs.vUv, ctx.inputs.uv);
        const pos4 = s.vec4(ctx.inputs.position, 1.0);
        s.setPosition(s.mul(ctx.uniforms.camera.mvp, pos4));
      });

    const spv = vert.generate("spirv");
    expect(spv.format).toBe("spirv");
    expect(spv.stage).toBe("vertex");
    expect(spv.entrypoint).toBe("main");
    expect(spv.source).toBeUndefined();
    expect(spv.code.byteLength % 4).toBe(0);

    const view = new DataView(spv.code.buffer, spv.code.byteOffset, spv.code.byteLength);
    expect(view.getUint32(0, true)).toBe(0x07230203); // SPIR-V magic
    expect(view.getUint32(4, true)).toBe(0x00010300); // SPIR-V 1.3
    expect(view.getUint32(12, true)).toBeGreaterThan(1); // bound

    expect(spv.sdl3).toEqual({
      numSamplers: 0,
      numStorageTextures: 0,
      numStorageBuffers: 0,
      numUniformBuffers: 1,
    });

    const msl = vert.generate("msl");
    expect(msl.format).toBe("msl");
    expect(msl.stage).toBe("vertex");
    expect(msl.entrypoint).toBe("main0");
    expect(msl.source).toBeDefined();
    expect(msl.source).toContain("#include <metal_stdlib>");
    expect(msl.source).toContain("vertex StageOut main0(");
    expect(msl.source).toContain("float3 position [[attribute(0)]];");
    expect(msl.source).toContain("float2 uv [[attribute(1)]];");
    expect(msl.source).toContain("float4 _position [[position]];");
    expect(msl.source).toContain("constant UniformStruct_0& camera [[buffer(0)]]");
    expect(new TextDecoder().decode(msl.code)).toBe(msl.source!);
  });

  test("fragment shader supports separate texture & sampler, conditionals, and discard", () => {
    const frag = Shader.fragment()
      .input("vUv", 0, t.vec2)
      .output("color", 0, t.vec4)
      .texture("albedo", t.texture2d)
      .sampler("linearSampler")
      .main((ctx, s) => {
        const texel = s.var(
          "texel",
          t.vec4,
          s.sample(ctx.textures.albedo, ctx.samplers.linearSampler, ctx.inputs.vUv)
        );
        s.if(s.lt(texel.a, 0.1), () => {
          s.discard();
        });
        const tinted = s.mix(texel.rgb, s.vec3(1.0, 1.0, 1.0), 0.25);
        s.set(ctx.outputs.color, s.vec4(tinted, texel.a));
      });

    const spv = frag.generate("spirv");
    expect(spv.stage).toBe("fragment");
    expect(spv.sdl3.numSamplers).toBe(1);
    expect(spv.sdl3.numUniformBuffers).toBe(0);
    const view = new DataView(spv.code.buffer, spv.code.byteOffset, spv.code.byteLength);
    expect(view.getUint32(0, true)).toBe(0x07230203);

    const msl = frag.generate("msl");
    expect(msl.source).toContain("fragment StageOut main0(");
    expect(msl.source).toContain("texture2d<float, access::sample> albedo [[texture(0)]]");
    expect(msl.source).toContain("sampler linearSampler [[sampler(0)]]");
    expect(msl.source).toContain("albedo.sample(linearSampler, _in.vUv)");
    expect(msl.source).toContain("discard_fragment();");
  });

  test("compute shader emits workgroup size, storage buffers, and loops", () => {
    const comp = Shader.compute([8, 8, 1])
      .storageBuffer("particles", t.array(t.vec4), { access: "readwrite" })
      .uniform("params", t.struct({ dt: t.f32 }))
      .main((ctx, s) => {
        const idx = ctx.builtins.globalInvocationId.x;
        const pos = s.var("pos", t.vec4, s.load(ctx.buffers.particles, idx));
        s.for(
          "i",
          t.i32,
          0,
          (i) => s.lt(i, s.i32(2)),
          (i) => s.set(i, s.add(i, s.i32(1))),
          () => {
            s.set(pos, s.add(pos, s.vec4(ctx.uniforms.params.dt, 0, 0, 0)));
          }
        );
        s.store(ctx.buffers.particles, idx, pos);
      });

    const spv = comp.generate("spirv");
    expect(spv.stage).toBe("compute");
    expect(spv.sdl3).toEqual({
      numSamplers: 0,
      numStorageTextures: 0,
      numStorageBuffers: 1,
      numUniformBuffers: 1,
      numReadOnlyStorageTextures: 0,
      numReadOnlyStorageBuffers: 0,
      numReadWriteStorageTextures: 0,
      numReadWriteStorageBuffers: 1,
      threadcountX: 8,
      threadcountY: 8,
      threadcountZ: 1,
    });

    const msl = comp.generate("msl");
    expect(msl.source).toContain("kernel void main0(");
    expect(msl.source).toContain("uint3 _globalInvocationId [[thread_position_in_grid]]");
    expect(msl.source).toContain("device float4* particles [[buffer(1)]]");
    expect(msl.source).toContain("constant UniformStruct_0& params [[buffer(0)]]");
  });

  test(".save() writes only the shader file by default and optional metadata when requested", async () => {
    const dir = makeTempDir();
    const shader = Shader.vertex()
      .input("pos", 0, t.vec2)
      .main((ctx, s) => {
        s.setPosition(s.vec4(ctx.inputs.pos, 0.0, 1.0));
      });

    const spvPath = join(dir, "quad.vert.spv");
    const spvRes = await shader.save(spvPath, "spirv");
    expect(existsSync(spvPath)).toBe(true);
    expect(existsSync(`${spvPath}.meta.json`)).toBe(false);
    expect(new Uint8Array(readFileSync(spvPath))).toEqual(spvRes.code);

    const mslPath = join(dir, "quad.vert.msl");
    const mslRes = await shader.save(mslPath, "msl", { writeMetadata: true });
    expect(existsSync(mslPath)).toBe(true);
    expect(existsSync(`${mslPath}.meta.json`)).toBe(true);
    expect(readFileSync(mslPath, "utf8")).toBe(mslRes.source!);

    const meta = JSON.parse(readFileSync(`${mslPath}.meta.json`, "utf8"));
    expect(meta.format).toBe("msl");
    expect(meta.entrypoint).toBe("main0");
    expect(meta.sdl3.numUniformBuffers).toBe(0);
  });
});
