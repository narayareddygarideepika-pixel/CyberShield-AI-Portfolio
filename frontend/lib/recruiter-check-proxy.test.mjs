import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { fileURLToPath } from "node:url";

const sourcePath = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../app/api/recruiters/check/route.ts",
);
const source = fs.readFileSync(sourcePath, "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
});

async function postValidationError(detail, status = 422) {
  const moduleUnderTest = { exports: {} };
  const upstream = {
    ok: false,
    status,
    json: async () => ({ detail }),
  };
  const nextResponse = {
    json: (body, init = {}) => ({ body, status: init.status ?? 200 }),
  };

  vm.runInNewContext(
    compiled.outputText,
    {
      exports: moduleUnderTest.exports,
      module: moduleUnderTest,
      fetch: async () => upstream,
      require: (specifier) => {
        if (specifier === "next/headers") {
          return { cookies: async () => ({ get: () => ({ value: "test-session-token" }) }) };
        }
        if (specifier === "next/server") return { NextResponse: nextResponse };
        if (specifier === "@/lib/auth-session") {
          return { API_BASE_URL: "https://backend.example.test", AUTH_COOKIE_NAME: "test-cookie" };
        }
        throw new Error(`Unexpected dependency: ${specifier}`);
      },
    },
    { filename: sourcePath },
  );

  return moduleUnderTest.exports.POST({ json: async () => ({ recruiter_name: "Test Recruiter" }) });
}

test("proxy gives a safe message for invalid email and does not expose backend input", async () => {
  const response = await postValidationError([
    {
      loc: ["body", "email"],
      msg: "Invalid address including private details",
      type: "value_error",
      input: "private@example.test",
    },
  ]);

  assert.equal(response.status, 422);
  assert.equal(response.body.message, "Please enter a valid recruiter email address.");
  assert.deepEqual(Object.keys(response.body), ["message"]);
});

test("proxy gives a safe message for invalid website", async () => {
  const response = await postValidationError(
    [{ loc: ["body", "website"], msg: "Raw backend error", type: "value_error" }],
    400,
  );

  assert.equal(response.status, 400);
  assert.equal(response.body.message, "Please enter a valid website URL beginning with https:// or http://.");
  assert.deepEqual(Object.keys(response.body), ["message"]);
});

test("proxy identifies missing recruiter details without forwarding backend text", async () => {
  const response = await postValidationError([
    {
      loc: ["body"],
      msg: "Raw backend validation text",
      type: "value_error",
      input: "submitted personal information",
    },
  ]);

  assert.equal(response.status, 422);
  assert.equal(response.body.message, "Please enter at least one recruiter or company detail.");
  assert.deepEqual(Object.keys(response.body), ["message"]);
});

test("proxy uses the safe fallback for unknown errors without exposing backend details", async () => {
  const backendMessage = "synthetic unknown validation message";
  const submittedInput = "synthetic recruiter detail";
  const response = await postValidationError([
    {
      loc: ["body", "recruiter_name"],
      msg: backendMessage,
      type: "string_too_long",
      input: submittedInput,
    },
  ]);
  const serializedResponse = JSON.stringify(response.body);

  assert.equal(response.status, 422);
  assert.equal(response.body.message, "Please check the supplied recruiter details and try again.");
  assert.deepEqual(Object.keys(response.body), ["message"]);
  assert.equal(serializedResponse.includes(backendMessage), false);
  assert.equal(serializedResponse.includes(submittedInput), false);
});
