import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import process from "node:process";

const npm = process.env.npm_execpath;
const scratch = mkdtempSync(join(tmpdir(), "statezero-package-"));
const destination = process.argv[2] ? resolve(process.argv[2]) : scratch;

try {
  const [{ filename }] = JSON.parse(
    execFileSync(
      process.execPath,
      [
        npm,
        "pack",
        "--ignore-scripts",
        "--json",
        "--pack-destination",
        destination,
      ],
      {
        encoding: "utf8",
      },
    ),
  );
  execFileSync(
    process.execPath,
    [
      npm,
      "install",
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      "--no-package-lock",
      join(destination, filename),
    ],
    { cwd: scratch, stdio: "inherit" },
  );
  execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "--eval",
      `
        import assert from "node:assert/strict";
        import { createRequire } from "node:module";
        import * as esm from "statezero";

        const commonjs = createRequire(import.meta.url)("statezero");
        for (const name of [
          "action", "defineGetter", "getState", "setImmutableState", "setState",
          "startLogging", "stopLogging", "subscribe", "subscribeOnce",
          "subscribeOnceSync", "subscribeSync", "unsubscribe", "unsubscribeAll",
        ]) {
          assert.equal(typeof esm[name], "function", "import exposes " + name);
          assert.equal(typeof commonjs[name], "function", "require exposes " + name);
          assert.equal(commonjs[name], esm[name], "import and require share " + name);
        }
        commonjs.setState("packaged", true);
        assert.equal(esm.getState("packaged"), true);
      `,
    ],
    { cwd: scratch, stdio: "inherit" },
  );
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
