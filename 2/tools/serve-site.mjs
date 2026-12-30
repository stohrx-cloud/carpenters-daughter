// serves the whole sample (one folder up from 2/) on a fixed port, for looking at 2/ in a browser: node 2/tools/serve-site.mjs [port]
import { serve } from '../../tools/serve.mjs';
import path from 'path';
import { fileURLToPath } from 'url';
import http from 'http';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const s = await serve(root);
console.log(s.url + '2/');
