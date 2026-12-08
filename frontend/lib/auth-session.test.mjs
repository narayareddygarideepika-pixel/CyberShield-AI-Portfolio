import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { fileURLToPath } from "node:url";

const sourcePath = path.join(path.dirname(fileURLToPath(import.meta.url)), "auth-session.ts");
const source = fs.readFileSync(sourcePath, "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
});
const environment = {
  NODE_ENV: "test",
  APP_ENV: "development",
  API_URL: "",
  NEXT_PUBLIC_API_URL: "",
};
const moduleUnderTest = { exports: {} };

vm.runInNewContext(
  compiled.outputText,
  {
    exports: moduleUnderTest.exports,
    module: moduleUnderTest,
    process: { env: environment },
    require: (specifier) => {
      if (specifier === "server-only") return {};
      throw new Error(`Unexpected dependency: ${specifier}`);
    },
    URL,
  },
  { filename: sourcePath },
);

test("production backend URLs reject plain HTTP", () => {
  environment.NODE_ENV = "production";
  environment.APP_ENV = "";
  environment.API_URL = "http://api.example.test";

  assert.throws(() => moduleUnderTest.exports.getServerApiBaseUrl(), /must use HTTPS/);
});

test("production backend URLs accept HTTPS and normalize the trailing slash", () => {
  environment.NODE_ENV = "production";
  environment.APP_ENV = "";
  environment.API_URL = "https://api.example.test/";

  assert.equal(moduleUnderTest.exports.getServerApiBaseUrl(), "https://api.example.test");
});
