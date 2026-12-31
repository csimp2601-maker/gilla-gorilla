// Leaves out the WebGPU shader compiler. The game uses WebGL, and GitHub takes files up to 100 MB.
const fs = require('node:fs/promises'), path = require('node:path');
exports.default = (ctx) => fs.rm(path.join(ctx.appOutDir, 'dxcompiler.dll'));
