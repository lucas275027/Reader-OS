import {createHash} from 'node:crypto';
import {readFileSync,existsSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const workspace=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=(root,name)=>JSON.parse(readFileSync(resolve(root,'tests/fixtures/ui-replacement',name),'utf8'));
export function verifyBoundary(root=workspace,options={}) {
 const lock=options.lock??read(root,'engine-lock.json');
 const capabilities=options.capabilities??read(root,'capabilities.json');
 const changed=[],missing=[];
 for(const file of lock.files){const p=resolve(root,file.path);if(!existsSync(p)){missing.push(`engine:${file.path}`);continue}if(createHash('sha256').update(readFileSync(p)).digest('hex')!==file.sha256)changed.push(file.path)}
 const required=lock.capabilityIds??['book.actions','annotation.edit','knowledge.share'];
 for(const id of required)if(!capabilities.some(c=>c.id===id))missing.push(`capability:${id}`);
 if(options.release)for(const c of capabilities){if(!(c.status==='verified'&&c.evidence?.length || c.status==='not-applicable'&&c.reason?.trim()))missing.push(`acceptance:${c.id}`)}
 return {changed,missing};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){const result=verifyBoundary(workspace,{release:process.argv.includes('--release')});console.log(JSON.stringify(result,null,2));if(result.changed.length||result.missing.length)process.exitCode=1}
