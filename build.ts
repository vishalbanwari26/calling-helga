// Turns core/*.ts into plain JavaScript for the page, so the page runs the code the tests run.
import { stripTypeScriptTypes } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
mkdirSync('docs/core', { recursive: true });
for (const f of ['number', 'cases', 'decide', 'talk', 'scripted'])
  writeFileSync(`docs/core/${f}.js`, stripTypeScriptTypes(readFileSync(`core/${f}.ts`, 'utf8')).replace(/^import type .*$/gm, '').replace(/(from\s+['"]\.\/\w+)\.ts/g, '$1.js'));
