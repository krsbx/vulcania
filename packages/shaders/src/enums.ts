export const BinaryOp = {
  // Arithmetic
  Addition: "+",
  Subtraction: "-",
  Multiplication: "*",
  Division: "/",
  Modulo: "%",

  // Comparison & Equality
  Equal: "==",
  NotEqual: "!=",
  LessThan: "<",
  LessThanOrEqual: "<=",
  GreaterThan: ">",
  GreaterThanOrEqual: ">=",

  // Logical
  LogicalAnd: "&&",
  LogicalOr: "||",

  // Bitwise
  BitwiseAnd: "&",
  BitwiseOr: "|",
  BitwiseXor: "^",

  // Bit Shifting
  LeftShift: "<<",
  RightShift: ">>",
} as const;

export type BinaryOp = (typeof BinaryOp)[keyof typeof BinaryOp];

export const UnaryOp = {
  Negate: "-",
  LogicalNot: "!",
  BitwiseNot: "~",
} as const;

export type UnaryOp = (typeof UnaryOp)[keyof typeof UnaryOp];

export const BuiltinFn = {
  // Vector & Geometric
  Dot: "dot",
  Cross: "cross",
  Normalize: "normalize",
  Length: "length",
  Distance: "distance",
  Reflect: "reflect",
  Refract: "refract",

  // Interpolation & Shaping
  Mix: "mix",
  Clamp: "clamp",
  Step: "step",
  SmoothStep: "smoothstep",

  // Math & Trigonometry
  Min: "min",
  Max: "max",
  Abs: "abs",
  Sin: "sin",
  Cos: "cos",
  Tan: "tan",
  Pow: "pow",
  Sqrt: "sqrt",
  Floor: "floor",
  Ceil: "ceil",
  Fract: "fract",

  // Selection
  Select: "select",
} as const;

export type BuiltinFn = (typeof BuiltinFn)[keyof typeof BuiltinFn];

export const VarRefKind = {
  Input: "input",
  Output: "output",
  Uniform: "uniform",
  StorageBuffer: "storageBuffer",
  Texture: "texture",
  Sampler: "sampler",
  Local: "local",
  Builtin: "builtin",
} as const;

export type VarRefKind = (typeof VarRefKind)[keyof typeof VarRefKind];

export const ExprKind = {
  Literal: "literal",
  Var: "var",
  Swizzle: "swizzle",
  Field: "field",
  Index: "index",
  Construct: "construct",
  Binary: "binary",
  Unary: "unary",
  Call: "call",
  Sample: "sample",
  TextureLoad: "textureLoad",
  BufferLoad: "bufferLoad",
} as const;

export type ExprKind = (typeof ExprKind)[keyof typeof ExprKind];

export const StmtKind = {
  VarDecl: "varDecl",
  Assign: "assign",
  SetPosition: "setPosition",
  BufferStore: "bufferStore",
  TextureStore: "textureStore",
  If: "if",
  For: "for",
  Discard: "discard",
  Return: "return",
} as const;

export type StmtKind = (typeof StmtKind)[keyof typeof StmtKind];

export const TextureAccess = {
  Sampled: "sampled",
  ReadOnly: "readonly",
  ReadWrite: "readwrite",
} as const;

export type TextureAccess = (typeof TextureAccess)[keyof typeof TextureAccess];

export const StorageAccess = {
  ReadOnly: "readonly",
  ReadWrite: "readwrite",
} as const;

export type StorageAccess = (typeof StorageAccess)[keyof typeof StorageAccess];
