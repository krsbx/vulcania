import { SPIRV_MAGIC, SPIRV_VERSION_1_3 } from "./opcodes.ts";

/**
 * Low-level SPIR-V 32-bit word stream builder.
 */
export class SpirvWordBuilder {
  private readonly words: number[] = [];

  public emit(opcode: number, ...operands: number[]): void {
    const wordCount = 1 + operands.length;
    this.words.push(((wordCount & 0xffff) << 16) | (opcode & 0xffff));
    for (const op of operands) {
      this.words.push(op >>> 0);
    }
  }

  public emitRaw(words: readonly number[]): void {
    for (const w of words) {
      this.words.push(w >>> 0);
    }
  }

  public getWords(): readonly number[] {
    return this.words;
  }
}

/**
 * Encodes a UTF-8 string into null-terminated, 32-bit little-endian padded SPIR-V words.
 */
export function encodeSpirvString(str: string): number[] {
  const bytes = new TextEncoder().encode(str);
  const totalBytes = bytes.length + 1; // +1 for null terminator
  const wordCount = Math.ceil(totalBytes / 4);
  const words: number[] = [];
  for (let w = 0; w < wordCount; w++) {
    let word = 0;
    for (let b = 0; b < 4; b++) {
      const idx = w * 4 + b;
      const byte = idx < bytes.length ? bytes[idx]! : 0;
      word |= byte << (b * 8);
    }
    words.push(word >>> 0);
  }
  return words;
}

/**
 * Encodes a 32-bit IEEE 754 float into a uint32 word.
 */
export function floatToWord(val: number): number {
  const buf = new ArrayBuffer(4);
  new DataView(buf).setFloat32(0, val, true);
  return new DataView(buf).getUint32(0, true);
}

/**
 * Assembles the final SPIR-V binary Uint8Array from ordered section word streams.
 */
export function assembleSpirvModule(bound: number, sections: SpirvWordBuilder[]): Uint8Array {
  let totalWords = 5;
  for (const s of sections) {
    totalWords += s.getWords().length;
  }

  const out = new Uint8Array(totalWords * 4);
  const view = new DataView(out.buffer);

  // Header
  view.setUint32(0, SPIRV_MAGIC, true);
  view.setUint32(4, SPIRV_VERSION_1_3, true);
  view.setUint32(8, 0, true); // generator magic
  view.setUint32(12, bound >>> 0, true);
  view.setUint32(16, 0, true); // schema

  let offset = 20;
  for (const s of sections) {
    for (const w of s.getWords()) {
      view.setUint32(offset, w >>> 0, true);
      offset += 4;
    }
  }

  return out;
}
