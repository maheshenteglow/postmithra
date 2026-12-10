import {
  copyFileSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
  watch,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, parse, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { getDevMirrorPath, selectDevPort, spawnDevServer } from "./dev-runtime.mjs";

const projectRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const projectNodeModules = join(projectRoot, "node_modules");
let nodeModulesRoot;
let usesCrossDriveDependencies;

const stagingRoot = resolve(
  process.env.POSTMITRA_DEV_DIR ?? join(process.env.LOCALAPPDATA ?? tmpdir(), "PostMitra"),
);
let workingRoot = projectRoot;
const rootFiles = [
  ".env",
  ".env.local",
  "next-env.d.ts",
  "next.config.ts",
  "package.json",
  "postcss.config.mjs",
  "tailwind.config.ts",
  "tsconfig.json",
];
const watchedDirectories = ["src", "public"];

function syncEntry(relativePath) {
  const source = join(projectRoot, relativePath);
  const destination = join(workingRoot, relativePath);

  if (!existsSync(source)) {
    rmSync(destination, { force: true, recursive: true });
    return;
  }

  const sourceStat = lstatSync(source);
  if (sourceStat.isDirectory()) {
    rmSync(destination, { force: true, recursive: true });
    mkdirSync(dirname(destination), { recursive: true });
    cpSync(source, destination, { recursive: true });
    return;
  }

  mkdirSync(dirname(destination), { recursive: true });
  copyFileSync(source, destination);
}

function syncWorkspace() {
  mkdirSync(workingRoot, { recursive: true });

  for (const relativePath of [...rootFiles, ...watchedDirectories]) {
    syncEntry(relativePath);
  }

  const stagedNodeModules = join(workingRoot, "node_modules");
  if (existsSync(stagedNodeModules)) {
    const stagedStat = lstatSync(stagedNodeModules);
    if (!stagedStat.isSymbolicLink() || realpathSync(stagedNodeModules) !== nodeModulesRoot) {
      throw new Error(`Refusing to replace unexpected staging dependencies at ${stagedNodeModules}`);
    }
  } else {
    symlinkSync(nodeModulesRoot, stagedNodeModules, "junction");
  }
}

const watchers = [];
let syncTimer;

function closeWatchers() {
  clearTimeout(syncTimer);
  for (const watcher of watchers) watcher.close();
}

function scheduleEntrySync(relativePath) {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    try {
      syncEntry(relativePath);
    } catch (error) {
      console.error(`Failed to sync ${relativePath} to the development workspace:`, error);
    }
  }, 120);
}

function startWatchers() {
  for (const directory of watchedDirectories) {
    const sourceDirectory = join(projectRoot, directory);
    if (!existsSync(sourceDirectory)) continue;

    watchers.push(
      watch(sourceDirectory, { recursive: true }, (_eventType, filename) => {
        if (!filename) {
          scheduleEntrySync(directory);
          return;
        }

        const relativePath = join(directory, filename.toString());
        const source = join(projectRoot, relativePath);
        if (!existsSync(source)) {
          scheduleEntrySync(relativePath);
          return;
        }

        if (lstatSync(source).isDirectory()) {
          scheduleEntrySync(relativePath);
          return;
        }

        scheduleEntrySync(relativePath);
      }),
    );
  }

  const watchedRootFiles = new Set(rootFiles);
  watchers.push(
    watch(projectRoot, (_eventType, filename) => {
      const name = filename?.toString();
      if (name && watchedRootFiles.has(name)) scheduleEntrySync(name);
    }),
  );
}

async function main() {
  if (!existsSync(projectNodeModules)) {
    throw new Error("Dependencies are missing. Install the project dependencies before starting the dev server.");
  }

  nodeModulesRoot = realpathSync(projectNodeModules);
  usesCrossDriveDependencies =
    parse(projectRoot).root.toLowerCase() !== parse(nodeModulesRoot).root.toLowerCase();
  const port = await selectDevPort();

  if (
    usesCrossDriveDependencies &&
    parse(stagingRoot).root.toLowerCase() !== parse(nodeModulesRoot).root.toLowerCase()
  ) {
    throw new Error(
      `The development mirror must be on the dependencies drive (${parse(nodeModulesRoot).root}); set POSTMITRA_DEV_DIR accordingly.`,
    );
  }

  workingRoot = usesCrossDriveDependencies ? getDevMirrorPath(stagingRoot, port) : projectRoot;

  if (usesCrossDriveDependencies) {
    syncWorkspace();
    console.log(`Using same-drive development mirror: ${workingRoot}`);
    startWatchers();
  }

  if (port !== 3003) {
    console.log("Port 3003 is occupied; starting PostMitra on port 3004.");
  }

  const nextCli = join(nodeModulesRoot, "next", "dist", "bin", "next");
  const { child, completion } = spawnDevServer({
    executable: process.execPath,
    args: [nextCli, "dev", "-p", String(port)],
    cwd: workingRoot,
    env: process.env,
  });

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => child.kill(signal));
  }

  try {
    const { code, signal } = await completion;
    closeWatchers();
    process.exitCode = signal ? 1 : (code ?? 1);
  } catch (error) {
    closeWatchers();
    throw new Error(`Failed to start the Next.js development server: ${error.message}`);
  }
}

main().catch((error) => {
  closeWatchers();
  console.error(error.message);
  process.exitCode = 1;
});
