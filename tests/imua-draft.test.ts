import test from 'node:test';
import assert from 'node:assert/strict';
import {imuaRequest} from '../src/app/burgers-time-imua/draft';
const base={keywords:['肉の味がしっかりしたハンバーガー'],rating:5,companion:'友達',visitType:'地元',language:'ja',storeId:'burgers-time-imua'};
test('only selected experience is sent',()=>{const r=imuaRequest(base);const body=JSON.parse(r.messages[1].content);assert.deepEqual(body.selectedExperiences,base.keywords);assert.equal(body.language,'ja');assert.match(r.messages[0].content,/Do not invent/);});
test('no other store accepted',()=>assert.throws(()=>imuaRequest({...base,storeId:'barvel-koza'}),/Invalid store/));
test('unselected or empty experience rejected',()=>{assert.throws(()=>imuaRequest({...base,keywords:['ビール']}));assert.throws(()=>imuaRequest({...base,keywords:[]}));});
test('English selection maintains real Japanese key',()=>{const r=imuaRequest({...base,language:'en'});assert.equal(JSON.parse(r.messages[1].content).language,'en');assert.deepEqual(JSON.parse(r.messages[1].content).selectedExperiences,base.keywords);});
