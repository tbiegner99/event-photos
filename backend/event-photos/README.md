# event-photos backend

## TODOs

- **Migrate to ESM.** This project currently compiles to CommonJS (`"module": "commonjs"` in `tsconfig.json`). Some npm packages (e.g. `archiver` as of v8) are dropping CommonJS support and shipping ESM-only, which breaks under `require()` at runtime (not caught by `tsc --noEmit`, since that only checks types, not module resolution shape). We're currently pinned to `archiver@^7.0.1` (last CJS-compatible major) as a workaround. Migrating to `"module": "nodenext"` + `"type": "module"` would resolve this class of issue going forward, but requires updating all relative import paths (explicit `.js` extensions under NodeNext resolution), ESM loader flags for `ts-node`/`ts-node-dev`, and auditing other CJS-only dependencies.

\_\_
