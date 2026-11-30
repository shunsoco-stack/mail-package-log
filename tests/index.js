/* eslint-disable @typescript-eslint/no-require-imports */
const { readFileSync } = require("node:fs");
const { createRequire } = require("node:module");

const load = createRequire(__filename);
const ts = load("typescript");

load.extensions[".ts"] = (module, filename) => {
  const source = readFileSync(filename, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
    fileName: filename,
  });

  module._compile(outputText, filename);
};

load("./dates-status.js");
load("./packages-people.js");
load("./seed.js");
load("./exports.js");
load("./storage-regressions.js");
load("./package-regressions.js");
