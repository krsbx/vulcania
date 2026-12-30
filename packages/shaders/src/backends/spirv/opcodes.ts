/**
 * SPIR-V 1.3 opcodes, enumerations, and GLSL.std.450 extended instruction IDs.
 */

export const SPIRV_MAGIC = 0x07230203;
export const SPIRV_VERSION_1_3 = 0x00010300;

export const Op = {
  Nop: 0,
  Name: 5,
  ExtInstImport: 11,
  ExtInst: 12,
  MemoryModel: 14,
  EntryPoint: 15,
  ExecutionMode: 16,
  Capability: 17,
  TypeVoid: 19,
  TypeBool: 20,
  TypeInt: 21,
  TypeFloat: 22,
  TypeVector: 23,
  TypeMatrix: 24,
  TypeImage: 25,
  TypeSampler: 26,
  TypeSampledImage: 27,
  TypeArray: 28,
  TypeRuntimeArray: 29,
  TypeStruct: 30,
  TypePointer: 32,
  TypeFunction: 33,
  ConstantTrue: 41,
  ConstantFalse: 42,
  Constant: 43,
  ConstantComposite: 44,
  Function: 54,
  FunctionEnd: 56,
  Variable: 59,
  Load: 61,
  Store: 62,
  AccessChain: 65,
  Decorate: 71,
  MemberDecorate: 72,
  VectorShuffle: 79,
  CompositeConstruct: 80,
  CompositeExtract: 81,
  SampledImage: 86,
  ImageSampleImplicitLod: 87,
  ImageSampleExplicitLod: 88,
  ImageFetch: 95,
  ImageRead: 98,
  ImageWrite: 99,
  SNegate: 126,
  FNegate: 127,
  IAdd: 128,
  FAdd: 129,
  ISub: 130,
  FSub: 131,
  IMul: 132,
  FMul: 133,
  UDiv: 134,
  SDiv: 135,
  FDiv: 136,
  UMod: 137,
  SMod: 139,
  FMod: 141,
  VectorTimesScalar: 142,
  MatrixTimesScalar: 143,
  MatrixTimesVector: 145,
  MatrixTimesMatrix: 146,
  Dot: 148,
  LogicalEqual: 164,
  LogicalNotEqual: 165,
  LogicalOr: 166,
  LogicalAnd: 167,
  LogicalNot: 168,
  Select: 169,
  IEqual: 170,
  INotEqual: 171,
  UGreaterThan: 172,
  SGreaterThan: 173,
  UGreaterThanEqual: 174,
  SGreaterThanEqual: 175,
  ULessThan: 176,
  SLessThan: 177,
  ULessThanEqual: 178,
  SLessThanEqual: 179,
  FOrdEqual: 180,
  FOrdNotEqual: 182,
  FOrdLessThan: 184,
  FOrdGreaterThan: 186,
  FOrdLessThanEqual: 188,
  FOrdGreaterThanEqual: 190,
  Label: 248,
  Branch: 249,
  BranchConditional: 250,
  LoopMerge: 246,
  SelectionMerge: 247,
  Return: 253,
  Kill: 252,
} as const;

export const Capability = {
  Shader: 1,
} as const;

export const AddressingModel = {
  Logical: 0,
} as const;

export const MemoryModel = {
  GLSL450: 1,
} as const;

export const ExecutionModel = {
  Vertex: 0,
  Fragment: 4,
  GLCompute: 5,
} as const;

export const ExecutionMode = {
  OriginUpperLeft: 7,
  LocalSize: 17,
} as const;

export const StorageClass = {
  UniformConstant: 0,
  Input: 1,
  Uniform: 2,
  Output: 3,
  Function: 7,
  StorageBuffer: 12,
} as const;

export const Decoration = {
  Block: 2,
  ColMajor: 5,
  ArrayStride: 6,
  MatrixStride: 7,
  BuiltIn: 11,
  NonWritable: 24,
  Location: 30,
  Binding: 33,
  DescriptorSet: 34,
  Offset: 35,
} as const;

export const BuiltIn = {
  Position: 0,
  FragCoord: 15,
  FrontFacing: 17,
  WorkgroupId: 26,
  LocalInvocationId: 27,
  GlobalInvocationId: 28,
  VertexIndex: 42,
  InstanceIndex: 43,
} as const;

export const Dim = {
  Dim2D: 1,
} as const;

export const ImageFormat = {
  Unknown: 0,
  Rgba32f: 1,
} as const;

export const GLSLstd450 = {
  FAbs: 4,
  SAbs: 5,
  Floor: 8,
  Ceil: 9,
  Fract: 10,
  Sin: 13,
  Cos: 14,
  Tan: 15,
  Pow: 26,
  Sqrt: 31,
  FMin: 37,
  UMin: 38,
  SMin: 39,
  FMax: 40,
  UMax: 41,
  SMax: 42,
  FClamp: 43,
  UClamp: 44,
  SClamp: 45,
  FMix: 46,
  Step: 48,
  SmoothStep: 49,
  Length: 66,
  Distance: 67,
  Cross: 68,
  Normalize: 69,
  Reflect: 71,
} as const;
