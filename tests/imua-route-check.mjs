import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
test('IMUA has isolated route, exact store config and logo',()=>{
 assert.ok(fs.existsSync('src/app/burgers-time-imua/page.tsx'),'dedicated IMUA route is absent');
 assert.ok(fs.existsSync('src/app/burgers-time-imua/store.ts'),'IMUA configuration is absent');
 assert.ok(fs.existsSync('public/burgers-time-imua-logo.jpg'),'IMUA logo is absent');
 const route=fs.readFileSync('src/app/burgers-time-imua/page.tsx','utf8');
 assert.match(route,/const storeId = "burgers-time-imua"/);
 assert.match(route,/from "\.\/actions"/);
});
