import type { Ini as IniInstance } from "./types.ts";
import { convertToIni } from "./utils.ts";

interface IniConstructor {
  new <T extends Record<string, unknown>>(json: T): IniInstance<T>;
  readonly prototype: IniInstance<Record<string, unknown>>;
}

const Ini = function Ini<T extends Record<string, unknown>>(
  this: IniInstance<T>,
  json: T
) {
  if (!new.target) throw new TypeError("Ini must be called with `new`");
  Object.assign(this, json);
} as unknown as IniConstructor;

// Methods live on the prototype (shared, non-enumerable via defineProperties),
// so they don't show up in Object.entries(this) during serialization.
Object.defineProperties(Ini.prototype, {
  toString: {
    value(this: Record<string, unknown>): string {
      return convertToIni(this);
    },
    writable: true,
    configurable: true,
  },
  toJson: {
    value(this: IniInstance<Record<string, unknown>>): string {
      return this.toString();
    },
    writable: true,
    configurable: true,
  },
  [Symbol.for("nodejs.util.inspect.custom")]: {
    value(this: IniInstance<Record<string, unknown>>): string {
      return this.toString();
    },
    writable: true,
    configurable: true,
  },
});

export { Ini };
