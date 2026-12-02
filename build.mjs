import { build, context } from "esbuild";
import { cp, mkdir, rm } from "node:fs/promises";

const watch = process.argv.includes("--watch");

const options = {
  entryPoints: {
    background: "src/background.ts",
    options: "src/options.ts",
  },
  bundle: true,
  outdir: "dist",
  format: "esm",
  target: "chrome110",
  sourcemap: false,
  logLevel: "info",
};

async function copyStatic() {
  await mkdir("dist", { recursive: true });
  await cp("public", "dist", { recursive: true });
}

await rm("dist", { recursive: true, force: true });
await copyStatic();

if (watch) {
  const ctx = await context(options);
  await ctx.watch();
  console.log("Watching for changes. Static files in public/ are copied once at start.");
} else {
  await build(options);
}
