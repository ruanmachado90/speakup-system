// Carrega o banco e o motor do placement (arquivos de navegador) no Node, para simular e testar.
const fs = require('fs'), vm = require('vm'), path = require('path');
module.exports = function load(root) {
  const ctx = { window: {} }; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/placement/tests/adults.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'public/placement/engine.js'), 'utf8'), ctx);
  return { T: ctx.window.PT_TEST, PTEngine: ctx.window.PTEngine };
};
