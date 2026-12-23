import { readFile } from 'node:fs/promises';
import { check } from './checks.js';
const load = async f => JSON.parse(await readFile(new URL('../web/data/' + f, import.meta.url)));
console.log((await check(load)).join('\n'));
