# @vulcania/worker

Shared lazy singleton `node:worker_threads` client for `@vulcania/*` packages (`image`, `audio`, `video`, `tessellation`).

Pure TypeScript with zero `@vulcania/*` runtime dependencies — safe for both pure and FFI layers.

## Usage

```ts
import { createWorkerClient } from "@vulcania/worker";

const client = createWorkerClient<WorkerRequest, WorkerResponse>({
  name: "Example",
  url: new URL(
    import.meta.url.endsWith(".ts") ? "./workers.ts" : "./workers.js",
    import.meta.url
  ),
  mapResult: (res) => res.value,
  // Optional: mapError: (res) => new CustomError(res.code, res.error),
});

const value = await client.run<number>((id) => ({ id, type: "compute" }));
await client.terminate();
```

## License

MIT
