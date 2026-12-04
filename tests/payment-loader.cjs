// Compile application TypeScript with the installed compiler. No test dependencies or real accounts.
const ts = require('typescript');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, ...rest) {
  return resolve.call(this, request.startsWith('@/') ? path.join(__dirname, '..', request.slice(2)) : request, parent, ...rest);
};
const load = Module._load;
const prismaProxy = new Proxy({}, { get: (_, key) => global.paymentTestDb[key] });
Module._load = function (request, parent, ...rest) {
  if (request === '@/lib/prisma' || (request === './prisma' && parent?.filename.endsWith('subscription-service.ts'))) return { __esModule: true, default: prismaProxy, prisma: prismaProxy };
  return load.call(this, request, parent, ...rest);
};
Module._extensions['.ts'] = function (module, filename) {
  module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText, filename);
};
