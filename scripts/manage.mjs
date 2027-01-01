import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { refreshCatalog } from './catalog.mjs';

const files=['publishers.json','payloads.json','project-icons.json'];
const digest=b=>createHash('sha256').update(b).digest('hex');
export const revision=state=>digest(JSON.stringify(state));
const requireValue=(ok,msg)=>{if(!ok)throw Error(msg)};
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:9e6});
const load=async ref=>Promise.all(files.map(async f=>JSON.parse(ref?git('show',ref+':'+f):await readFile(f,'utf8'))));
const save=(name,data)=>writeFile(name,JSON.stringify(data,null,2)+'\n');
const validText=(s,n)=>typeof s==='string'&&s.trim()&&s.length<=n&&!/[\x00-\x1f<>]/.test(s);
export function updateModel(state,q){
 const [publishers,feed]=state;
 requireValue(q.base===revision(state),'Stale catalog. Reload before submitting.');
 const i=publishers.findIndex(p=>p.id===q.id);
 if(q.op==='remove'){
  requireValue(i>=0&&publishers.length>1,'Cannot remove');
  publishers.splice(i,1);feed.payloads=feed.payloads.filter(x=>x.id!==q.id);return;
 }
 if(q.op==='add'){
  requireValue(i<0&&/^[a-z0-9][a-z0-9._-]{0,70}$/.test(q.id),'Duplicate or invalid ID');
  requireValue(/^[a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+$/.test(q.repo)&&!publishers.some(x=>x.repository.toLowerCase()===q.repo.toLowerCase()),'Duplicate or invalid project');
  requireValue(validText(q.asset,140),'Invalid filename');
  publishers.push({id:q.id,repository:q.repo,author:q.repo.split('/')[0],assetNames:[q.asset],releasePolicy:'stable',versionScheme:'numeric'});
 }else requireValue(i>=0&&q.op==='edit','Unknown request');
 const item=publishers.find(x=>x.id===q.id);
 for(const [k,max] of [['name',90],['category',60],['description',350]]){
  requireValue(validText(q[k],max),'Invalid '+k);
  item[k]=q[k].trim();
  const old=feed.payloads.find(x=>x.id===q.id);if(old)old[k]=item[k];
 }
 if(q.beta!==undefined){
  requireValue(typeof q.beta==='boolean','Invalid channel');
  item.releasePolicy=q.beta?'prerelease':'stable';
  item.versionScheme=q.beta?'numbered-prerelease':'numeric';
 }
}
async function artwork(p,choice){
 if(choice==='upload'){
  const data=Buffer.from(request.image||'','base64');
  requireValue(data.length<=9000&&data.length>60&&data.subarray(0,3).toString('hex')==='ffd8ff'&&data.subarray(-2).toString('hex')==='ffd9','Invalid JPEG');
  return data;
 }
 const paths=['icon.png','assets/icon.png','docs/img/icon.png','assets/icon0.png','logo.png'];
 const urls=choice==='auto'?paths.map(f=>'https://raw.githubusercontent.com/'+p.repository+'/HEAD/'+f):[];
 urls.push('https://avatars.githubusercontent.com/'+p.repository.split('/')[0]+'?s=64');
 for(const url of urls){
  try{
   const r=await fetch(url,{signal:AbortSignal.timeout(8500),redirect:'error'});
   if(!r.ok||Number(r.headers.get('content-length'))>3e6){await r.body?.cancel();continue}
   const chunks=[];let n=0;
   for await (const chunk of r.body){n+=chunk.length;if(n>3e6)throw Error();chunks.push(chunk)}
   const b=Buffer.concat(chunks);
   if(!['89504e47','ffd8ff'].some(h=>b.toString('hex',0,4).startsWith(h)))continue;
   if(b.length<=9000&&b.toString('hex',0,3)==='ffd8ff')return b;
   return execFileSync('/usr/bin/python3',['-c','import sys,io;from PIL import Image; im=Image.open(io.BytesIO(sys.stdin.buffer.read()));assert max(im.size)<=4096; im.thumbnail((88,88));im.convert("RGB").save(sys.stdout.buffer,"JPEG",quality=73)'],{input:b,timeout:6000,maxBuffer:9000});
  }catch{}
 }
 throw Error('Could not obtain a small icon. Choose a local image.');
}
let request;
async function manage(){
 const event=JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH,'utf8'));
 const owner=process.env.GITHUB_REPOSITORY_OWNER;
 requireValue(process.env.GITHUB_EVENT_NAME==='workflow_dispatch'&&owner==='amirhossein-khadem'&&owner===process.env.GITHUB_ACTOR&&owner===process.env.GITHUB_TRIGGERING_ACTOR,'Owner only');
 const body=event.inputs?.request||'';
 request=JSON.parse(body.trim()||'{"op":"check"}');
 const q=request;
 let state=await load();
 if(q.op==='restore'){
  requireValue(q.base===revision(state)&&/^[a-f0-9]{40}$/.test(q.sha),'Invalid restoration');
  git('merge-base','--is-ancestor',q.sha,'HEAD');
  state=await load(q.sha);
  requireValue(state[1].icons_url==='project-icons.json','Incompatible backup');
 }else if(q.op!=='check')updateModel(state,q);
 const [pub,feed,art]=state;
 const target=pub.find(p=>p.id===q.id);
 if(q.op==='add'){
  const res=await fetch('https://itsplk.github.io/ps5-payloads-mirror/payloads_v2.json',{signal:AbortSignal.timeout(15000)});
  const official=(await res.json()).payloads;
  requireValue(res.ok&&Array.isArray(official)&&official.length>0,'Official catalog unavailable');
  requireValue(!official.some(x=>x.id===q.id||x.source?.toLowerCase().startsWith('https://github.com/'+q.repo.toLowerCase()+'/')),'Already in official repository');
 }
 const {catalog,results}=await refreshCatalog(feed,pub,{githubToken:process.env.GITHUB_TOKEN});
 if(['edit','add'].includes(q.op)){
  const result=results.find(r=>r.id===q.id);
  if(result?.status!=='fulfilled')throw result?.reason||Error('Publisher unavailable');
  if(q.op==='add'||['avatar','auto','upload'].includes(q.icon)){
   const icon=await artwork(target,q.icon||'auto'),key=digest(icon);
   art.icons[key]='data:image/jpeg;base64,'+icon.toString('base64');
   catalog.payloads.find(x=>x.id===q.id).icon_key=key;
  }
 }
 requireValue(results.some(x=>x.status==='fulfilled'),'No verified publishers');
 const output=q.op==='restore'?feed:catalog;
 output.name="Payload Repo";
 for(const p of output.payloads)requireValue(art.icons[p.icon_key],'Missing icon');
 for(const k of Object.keys(art.icons))if(!output.payloads.some(p=>p.icon_key===k))delete art.icons[k];
 await Promise.all([save(files[0],pub),save(files[1],output),save(files[2],art)]);
 await save('health.json',{at:new Date().toISOString(),errors:Object.fromEntries(results.filter(x=>x.status==='rejected').map(x=>[x.id,x.reason.message]))});
 console.log('Completed',q.op,results.length);
}
if(process.argv[1]?.endsWith('manage.mjs'))await manage();

