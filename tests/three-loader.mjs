import { registerHooks } from 'node:module';
const url = new URL('../vendor/three.module.min.js', import.meta.url).href;
registerHooks({ resolve: (s, c, next) => (s === 'three' ? { url, shortCircuit: true } : next(s, c)) });
