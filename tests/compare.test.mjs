import test from 'node:test';
import assert from 'node:assert/strict';
import {compare} from '../compare.mjs';
const array=(name,format)=>({in:'query',name,type:'array',...(format===undefined?{}:{collectionFormat:format})});
const next=(name,style,explode)=>({in:'query',name,schema:{type:'array'},...(style===undefined?{}:{style}),...(explode===undefined?{}:{explode})});
function pair(a,b){return [{swagger:'2.0',paths:{'/items':{get:{parameters:a}}}},{openapi:'3.0.4',paths:{'/items':{get:{parameters:b}}}}];}
test('default Swagger csv differs from default OAS form+explode',()=>{
 const r=compare(...pair([array('x')],[next('x')]));
 assert.equal(r.counts.changed,1);assert.equal(r.findings[0].expected.explode,false);assert.equal(r.findings[0].observed.explode,true);
});
test('explicit mappings and unsupported tab delimiters',()=>{
 const r=compare(...pair([array('a'),array('b','multi'),array('c','ssv'),array('d','pipes'),array('e','tsv')],
 [next('a','form',false),next('b'),next('c','spaceDelimited',false),next('d','pipeDelimited',false),next('e')]));
 assert.deepEqual(r.counts,{match:4,changed:0,review:1});assert.equal(r.reviewRequired,true);
});
test('path-level declarations overridden by operation-level declarations',()=>{
 const [a,b]=pair([array('x','multi')],[next('x')]);
 a.paths['/items'].parameters=[array('x','csv')];
 b.paths['/items'].parameters=[next('x','form',false)];
 assert.equal(compare(a,b).counts.match,1);
});
test('unresolved refs and duplicate names never silently pass',()=>{
 assert.equal(compare(...pair([array('x'),{$ref:'#/parameters/x'}],[next('x','form',false)])).counts.review,1);
 assert.equal(compare(...pair([array('x'),array('x')],[next('x','form',false)])).counts.review,1);
});
test('missing parameter or operation and target schema references are flagged',()=>{
 assert.equal(compare(...pair([array('x')],[])).counts.changed,1);
 assert.equal(compare(...pair([array('x')],[{in:'query',name:'x',schema:{$ref:'#/components/schemas/X'}}])).counts.review,1);
 const [a,b]=pair([array('x')],[]);delete b.paths['/items'].get;
 assert.equal(compare(a,b).counts.changed,1);
});
test('escape pointers, do not mutate, reject unsupported version',()=>{
 const [a,b]=pair([array('x')],[next('x','form',false)]);
 a.paths['/~a']=a.paths['/items'];b.paths['/~a']=b.paths['/items'];
 const frozen=JSON.stringify([a,b]);const r=compare(a,b);
 assert.equal(JSON.stringify([a,b]),frozen);assert.ok(r.findings.some(x=>x.pointer.includes('~1~0a')));
 b.openapi='3.1.0';assert.throws(()=>compare(a,b));
});

test('reserved-character serialization change requires review',()=>{
 const [a,b]=pair([array('x')],[{...next('x','form',false),allowReserved:true}]);
 assert.equal(compare(a,b).counts.review,1);
});
