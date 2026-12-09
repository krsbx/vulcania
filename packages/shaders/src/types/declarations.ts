import type { StorageAccess, TextureAccess } from "../enums.ts";
import type {
  ArrayType,
  ShaderType,
  StructType,
  Texture2DType,
} from "./shaders.ts";

export interface InputDecl {
  readonly name: string;
  readonly location: number;
  readonly type: ShaderType;
}

export interface OutputDecl {
  readonly name: string;
  readonly location: number;
  readonly type: ShaderType;
}

export interface UniformDecl {
  readonly name: string;
  readonly type: StructType | ShaderType;
}

export interface TextureDecl {
  readonly name: string;
  readonly type: Texture2DType;
  readonly access: TextureAccess;
}

export interface SamplerDecl {
  readonly name: string;
}

export interface StorageBufferDecl {
  readonly name: string;
  readonly elemType: ShaderType;
  readonly arrayType: ArrayType;
  readonly access: StorageAccess;
}
