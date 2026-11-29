import {build} from '/workspace/chichi-squish-v16/node_modules/esbuild/lib/main.js';
import {sculptCacheVersion} from '/workspace/chichi-squish-v16/scripts/sculpt-cache-version.mjs';
import {versionSiteAssets} from '/workspace/chichi-squish-v16/scripts/build-site.mjs';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const root='/workspace/chichi-squish-v16',expectedRelease=process.argv[2];
if(!/^[a-f0-9]{40}$/.test(expectedRelease||''))throw Error('Full immutable release SHA required');
const current=execFileSync('git',['rev-parse','HEAD:public'],{cwd:root,encoding:'utf8'}).trim(),remote=execFileSync('git',['rev-parse',expectedRelease+':public'],{cwd:root,encoding:'utf8'}).trim();
if(current!==remote)throw Error('Source public tree differs from merged release');
const dir='/workspace/qa/squish-release-'+expectedRelease.slice(0,8);await mkdir(dir,{recursive:true});
const sha=v=>createHash('sha256').update(v).digest('hex');
// urllib honors the managed Cloud proxy and CA trust; Node22 fetch does not
// automatically use this environment's inherited HTTPS_PROXY.
function viaProxy(url){
 const code=`import urllib.request,urllib.error,json,base64,sys
try:
 r=urllib.request.urlopen(urllib.request.Request(sys.argv[1],headers={'Cache-Control':'no-cache'}),timeout=30)
 print(json.dumps({'status':r.status,'url':r.url,'headers':dict(r.headers.items()),'body':base64.b64encode(r.read()).decode()}))
except Exception as e:
 print(json.dumps({'error':str(e)}))`;
 const data=JSON.parse(execFileSync('python3',['-c',code,String(url)],{maxBuffer:32*1024*1024,encoding:'utf8'}));
 if(data.error)throw Error(data.error);
 const response=new Response(Buffer.from(data.body,'base64'),{status:data.status,headers:data.headers});
 Object.defineProperty(response,'url',{value:data.url});return response;
}
const compiled=await build({absWorkingDir:root,entryPoints:['public/app.js'],bundle:true,format:'esm',minify:true,target:'es2022',outfile:'public/dist/app.js',external:['./config.js'],define:{__CHICHI_SCULPT_VERSION__:JSON.stringify(await sculptCacheVersion(root))},write:false});
const css=await readFile(root+'/public/style.css'),site=versionSiteAssets({bundle:compiled.outputFiles[0].text,stylesheet:css,html:await readFile(root+'/public/index.html','utf8')});
const expected={release:expectedRelease,publicTree:current,scriptVersion:site.scriptVersion,styleVersion:site.styleVersion,html:sha(site.html),script:sha(site.script),style:sha(css),method:'Rebuild exact identical public tree with Node22 and the production esbuild/options/versionSiteAssets, without changing source files.'};
await writeFile(dir+'/expected-assets.json',JSON.stringify(expected,null,2));
if(process.argv.includes('--prepare')){console.log(JSON.stringify(expected,null,2));process.exit(0);}
const base='https://arturmal2805-netizen.github.io/ai-cat-game/',checks=[['html',base],['script',base+'dist/app.js?v='+site.scriptVersion],['style',base+'style.css?v='+site.styleVersion]];
const receipt={checkedAt:new Date().toISOString(),...expected,pages:{},worker:null};
for(const [name,url]of checks){const u=new URL(url);u.searchParams.set('releaseProbe',expectedRelease);const response=viaProxy(u),bytes=Buffer.from(await response.arrayBuffer()),actual=sha(bytes);receipt.pages[name]={url:response.url,status:response.status,bytes:bytes.length,sha256:actual,match:response.ok&&actual===expected[name],etag:response.headers.get('etag'),cacheControl:response.headers.get('cache-control')};await writeFile(dir+'/live-'+name+(name==='html'?'.html':name==='script'?'.js':'.css'),bytes);}
const url='https://chichi-cat-world.arturmal2805.workers.dev/api/status?revision='+expectedRelease;
try{const response=viaProxy(url),status=await response.json();receipt.worker={url,status:response.status,releaseHeader:response.headers.get('X-Chichi-Release'),protocolHeader:response.headers.get('X-Chichi-Protocol'),body:status,match:response.ok&&status.release===expectedRelease&&response.headers.get('X-Chichi-Release')===expectedRelease&&status.configured===true&&status.cloudSave===true&&status.protocol===response.headers.get('X-Chichi-Protocol')};}
catch(error){receipt.worker={url,match:false,locallyVerified:false,error:error.message,followup:'Use the actual main GitHub Actions Verify release/shared saves step and its exact source+full SHA as independent remote verification. Do not claim this blocked local request passed.'};}
receipt.pagesPassed=Object.values(receipt.pages).every(v=>v.match);receipt.passed=receipt.pagesPassed&&receipt.worker.match;
await writeFile(dir+'/live-receipt.json',JSON.stringify(receipt,null,2));console.log(JSON.stringify(receipt,null,2));if(!receipt.passed)process.exitCode=1;
