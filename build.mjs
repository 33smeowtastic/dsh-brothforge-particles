import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
const root = fileURLToPath(new URL('./', import.meta.url));
const {name} = JSON.parse(await readFile(new URL('package.json', import.meta.url), 'utf8'));
const {outputFiles:[client],metafile} = await build({
  absWorkingDir:root, entryPoints:['src/client.js'], bundle:true, format:'cjs',
  platform:'browser', target:'es2022', external:['react'], loader:{'.css':'text','.svg':'text'},
  write:false, metafile:true, sourcesContent:false, sourcemap:false, minify:true, legalComments:'inline',
});
for (const item of Object.values(metafile.outputs).flatMap(item=>item.imports)) {
  if (item.external && item.path !== 'react') throw Error('Unexpected runtime dependency');
}
const bundle = 'window.__ModuleLoader__.load({id:'+JSON.stringify(name)+',factory(require){const module={exports:{}};\n'+client.text+'\nreturn module.exports;}});\n';
new Function('window',bundle);
await mkdir(new URL('dist/', import.meta.url), {recursive:true});
await writeFile(new URL('dist/client.js', import.meta.url),bundle);
console.log(name+' client: '+Buffer.byteLength(bundle)+' bytes');
