import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=resolve('vendor/koodo-reader');
const staged=[];
try {
 for(const [name,file] of [['Foundation','foundation-assets'],['Convergence','convergence-assets'],['ComponentMigration','component-migrations']]) {
  const api=await import(pathToFileURL(resolve('scripts',`apply-reader-v4-${file}.mjs`)));
  staged.push([api[`restoreReaderV4${name}Owners`],api[`snapshotReaderV4${name}Owners`](root)]);
  api[Object.keys(api).find(key=>key.startsWith(`applyReaderV4${name}`))](root);
 }
 const result=spawnSync('npm',['run','build'],{cwd:root,stdio:'inherit',env:{...process.env,REACT_APP_PRODUCT_VARIANT:'reader-center',BROWSERSLIST:'>0.2%, not dead, not op_mini all',CI:'false',GENERATE_SOURCEMAP:'false',NODE_OPTIONS:'--max-old-space-size=4096'}});
 process.exitCode=result.status??1;
} finally { for(const [restore,snapshot] of staged.reverse())restore(root,snapshot); }
