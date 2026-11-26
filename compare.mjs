// Independent Swagger 2.0 / OpenAPI 3.0 inline query-array migration review.
// Declaration matching only: no $ref resolution, no network, no document mutation.
const METHODS = ['get','put','post','delete','options','head','patch'];
const mapping = new Map([
 ['csv',['form',false]],['multi',['form',true]],['ssv',['spaceDelimited',false]],['pipes',['pipeDelimited',false]]
]);
const record = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const ptr = x => x.replaceAll('~','~0').replaceAll('/','~1');
const MAX = 2000;

function collect(doc, version) {
 const valid = version === 2 ? doc?.swagger === '2.0' : typeof doc?.openapi === 'string' && /^3\.0\.\d+$/.test(doc.openapi);
 if(!record(doc) || !valid || !record(doc.paths)) throw new Error('Expected before Swagger 2.0 and after OpenAPI 3.0.x JSON objects with paths.');
 const operations = new Map();
 function params(container, base, inherited = new Map()) {
   const entries = new Map(inherited);
   const own = new Set();
   let uncertain = false;
   if (!Object.hasOwn(container,'parameters')) return {entries,uncertain};
   if (!Array.isArray(container.parameters)) throw new Error('Expected parameters array.');
   if (container.parameters.length > MAX) throw new Error('Parameter budget exceeded.');
   for (const [i,p] of container.parameters.entries()) {
     if(!record(p)) throw new Error('Expected parameter object.');
     if(Object.hasOwn(p,'$ref')) {uncertain=true;continue;}
     if(p.in !== 'query') continue;
     if(typeof p.name !== 'string' || !p.name || p.name.length > 256) throw new Error('Invalid query parameter name.');
     if(own.has(p.name)) uncertain=true;
     own.add(p.name);
     entries.set(p.name,{p,pointer:base+'/parameters/'+i});
   }
   return {entries,uncertain};
 }
 for (const [path,item] of Object.entries(doc.paths)) {
   if (!path.startsWith('/')) continue;
   if (!record(item)) throw new Error('Expected path item object.');
   const base='/paths/'+ptr(path);
   if(base.length>480) throw new Error('Location exceeds budget.');
   const shared=params(item,base);
   for(const method of METHODS) {
     if(!Object.hasOwn(item,method)) continue;
     if(operations.size>=MAX) throw new Error('Operation budget exceeded.');
     const op=item[method];
     if(!record(op)) throw new Error('Expected operation object.');
     const effective=params(op,base+'/'+method,shared.entries);
     operations.set(JSON.stringify([path,method]),{
       base:base+'/'+method,entries:effective.entries,
       uncertain: shared.uncertain || effective.uncertain || Object.hasOwn(item,'$ref')
     });
   }
   // A path reference could hide operations. Never silently declare a global match.
   if(Object.hasOwn(item,'$ref')) {
     if(operations.size>=MAX) throw new Error('Operation budget exceeded.');
     operations.set(JSON.stringify([path,'$ref']),{base,entries:new Map(),uncertain:true});
   }
 }
 return operations;
}

function target(p) {
 if(Object.hasOwn(p,'content') || !record(p.schema) || Object.hasOwn(p.schema,'$ref')) return null;
 // Reserved-character encoding is a distinct wire-behavior concern; do not claim equivalence.
 if(Object.hasOwn(p,'allowReserved') && p.allowReserved !== false) return null;
 if(p.schema.type !== 'array') return null;
 const style=Object.hasOwn(p,'style')?p.style:'form';
 const explode=Object.hasOwn(p,'explode')?p.explode:style==='form';
 if(!['form','spaceDelimited','pipeDelimited'].includes(style)||typeof explode!=='boolean')return null;
 if(style!=='form'&&explode)return null;
 return [style,explode];
}

export function compare(before,after) {
 const left=collect(before,2), right=collect(after,3);
 const findings=[];
 function add(item) {
   if(findings.length>=MAX) throw new Error('Finding budget exceeded.');
   findings.push(item);
 }
 for(const [key,a] of left) {
   const b=right.get(key);
   if(a.uncertain||b?.uncertain) {
     add({pointer:a.base,status:'review',reason:'reference-or-duplicate-query'});
     continue;
   }
   for(const [name,entry] of a.entries) {
     const p=entry.p;
     if(p.type!=='array') continue;
     const expected=mapping.get(Object.hasOwn(p,'collectionFormat')?p.collectionFormat:'csv');
     if(!expected) {add({pointer:entry.pointer,operation:a.base,status:'review',reason:'unsupported-source-format'});continue;}
     const next=b?.entries.get(name);
     if(!next) {add({pointer:entry.pointer,operation:a.base,status:'changed',reason:'query-array-missing'});continue;}
     const observed=target(next.p);
     if(!observed) {add({pointer:entry.pointer,operation:a.base,afterPointer:next.pointer,status:'review',reason:'target-not-inline-array-or-unsupported-style'});continue;}
     add({pointer:entry.pointer,operation:a.base,afterPointer:next.pointer,
       status:expected[0]===observed[0]&&expected[1]===observed[1]?'match':'changed',
       expected:{style:expected[0],explode:expected[1]},observed:{style:observed[0],explode:observed[1]}});
   }
 }
 // Target-only unresolved paths can conceal declarations; flag them as well.
 for(const [key,b] of right) if(!left.has(key)&&b.uncertain) add({pointer:b.base,status:'review',reason:'target-reference-or-duplicate-query'});
 const counts={match:0,changed:0,review:0};
 for(const f of findings) counts[f.status]++;
 return {target:after.openapi,scope:'inline-existing-swagger-query-arrays',reviewRequired:counts.changed>0||counts.review>0,counts,findings};
}
