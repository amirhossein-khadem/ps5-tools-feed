'use strict';
const $=q=>document.querySelector(q), owner='amirhossein-khadem', repo=owner+'/ps5-tools-feed',gh='https://github.com/'+repo,api='https://api.github.com/repos/'+repo,raw='https://raw.githubusercontent.com/'+repo+'/',workflow=gh+'/actions/workflows/manage.yml';
const files=['publishers.json','payloads.json','project-icons.json'];
const read=(k,d)=>JSON.parse(localStorage.getItem(k)||'null')??d,save=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
let en=read('en',false),fav=read('stars',[]),state,base,health,tab=0,filter='',search='',offline=false,changes=read('alerts',[]),promptInstall;
const t=(a,b)=>en?b:a,escapeHtml=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const paths={grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',history:'M3 11a9 9 0 1 1 2 7 M3 4v7h6 M12 7v6l4 2',settings:'M3 6h4m4 0h10M3 18h10m4 0h4M7 4h4v4H7zM13 16h4v4h-4z',star:'M12 2l3 6.5 7 1-5 5 1 7-6-3.5-6 3.5 1-7-5-5 7-1z',plus:'M12 5v14M5 12h14',sync:'M3 11a9 9 0 0 1 15-6l3 3m0-6v6h-6M21 13a9 9 0 0 1-15 6l-3-3m0 6v-6h6',bell:'M5 10a7 7 0 1 1 14 0v5l2 3H3l2-3zM10 21h4',edit:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4',close:'M5 5l14 14M19 5L5 19',check:'M4 13l5 5L20 6',shield:'M12 2L4 5v7q0 6 8 10 8-4 8-10V5zM8 12l3 3 5-6'};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>',button=(id,name,k,cls='')=>'<button class="'+cls+'" data-go="'+escapeHtml(id)+'" aria-label="'+escapeHtml(name)+'">'+(k?icon(k):'')+name+'</button>',link=(url,label)=>'<a target="_blank" rel="noreferrer" href="'+escapeHtml(url)+'">'+label+' ↗</a>';
const date=s=>s?new Date(s).toLocaleString(en?'en-GB':'fa-IR',{dateStyle:'medium',timeStyle:'short'}):'—';
const sha=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(data)))),v=>v.toString(16).padStart(2,'0')).join('');
const get=async url=>{const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(13000)});if(!r.ok)throw Error('HTTP '+r.status);return r.json()};
function toast(s){const o=$('output');o.hidden=false;o.textContent=s;clearTimeout(toast.timer);toast.timer=setTimeout(()=>o.hidden=true,4200)}
function dialog(title,body){
 $('#sheet').innerHTML='<div class="bar"><h2>'+escapeHtml(title)+'</h2><button class="ghost" data-go="x" aria-label="Close">'+icon('close')+'</button></div><div class="stack">'+body+'</div>';
 $('dialog').showModal();$('dialog').scrollTop=0;
}
function label(id,key,title){const el=$(id);el.innerHTML=icon(key);el.title=title;el.setAttribute('aria-label',title)}
function draw(){
 const c=$('#waves'),d=c.getContext('2d');c.width=1800;c.height=470;
 for(let j=0;j<92;j++){
  d.beginPath();
  for(let x=0;x<=1500;x+=6){
   let y=214+Math.sin(x/215+j*.014)*119+Math.sin(x/126-j*.012)*33+Math.cos(x/230)*j*1.62;
   d.lineTo(x,y)
  }
  let g=d.createLinearGradient(0,0,1430,0);g.addColorStop(0,'#77c7ff17');g.addColorStop(.32,j%19?'#92deff36':'#e0faffaa');g.addColorStop(.6,'#399aff43');g.addColorStop(1,'#1b84ff00');d.strokeStyle=g;d.stroke()
 }
 for(let j=0;j<110;j++){d.fillStyle='rgba(173,221,255,'+(j%8)/13+')';d.beginPath();d.arc((j*139)%1077,(j*j*7)%470,j%4*.55,0,7);d.fill()}
}
function render(){
 document.documentElement.dir=en?'ltr':'rtl';document.documentElement.lang=en?'en':'fa';
 $('#lang').textContent=t('EN','فا');label('#reload','sync',t('تازه‌سازی نمایش','Reload view'));label('#bell','bell',t('اعلان‌ها','Alerts'));
 $('#bell').classList.toggle('dot',changes.length>0);
 $('#tabs').innerHTML=[t('کتابخانه','Library'),t('منتخب‌ها','Favorites'),t('تاریخچه','History'),t('تنظیمات','Settings')].map((v,i)=>button('tab:'+i,v,['grid','star','history','settings'][i],tab===i?'active':'')).join('');
 $('#title').textContent=t('کتابخانهٔ من','My library');
 $('#add').innerHTML=icon('plus')+t('افزودن ابزار','Add tool');$('#check').innerHTML=icon('shield')+t('بررسی نسخه‌ها','Check releases');
 $('#add').disabled=$('#check').disabled=offline||!state;
 if(!state)return;
 const count=state[1].payloads.length,errors=Object.keys(health?.errors||{}).length;
 $('#summary').textContent=count+t(' ابزار  ·  بررسی هر ۳۰ دقیقه',' tools  ·  Every 30 minutes')+(errors?'  ·  '+errors+t(' هشدار',' alerts'):'');
 $('#status').textContent=(offline?t('آفلاین • نسخهٔ ذخیره‌شده','Offline • Saved copy'):t('فهرست عمومی  ·  تغییر فقط توسط مالک','Public library  ·  Owner-only changes'))+'   •   '+t('آخرین گزارش ','Last report ')+date(health?.at||state[1].last_verified_at);
 if(tab===2)return historyView();
 if(tab===3)return settings();
 $('#view').innerHTML='<div class="bar"><h2>'+t(tab?'منتخب‌های من':'همهٔ ابزارها',tab?'My favorites':'All tools')+' <small id="count"></small></h2><div class="row"><input type="search" id="search" aria-label="Search" placeholder="'+t('جست‌وجوی نام یا ناشر…','Search tools or authors…')+'"><select id="filter" aria-label="Filter"><option value="">'+t('همهٔ دسته‌ها','All categories')+'</option><option value="!">'+t('خطاها','Errors')+'</option>'+[...new Set(state[0].map(p=>p.category))].map(x=>'<option>'+escapeHtml(x)+'</option>').join('')+'</select></div></div><div class="grid"></div>';
 $('#search').value=search;$('#filter').value=filter;$('#search').oninput=e=>{search=e.target.value;cards()};$('#filter').onchange=e=>{filter=e.target.value;cards()};cards()
}
function cards(){
 const list=state[1].payloads.filter(x=>(!tab||fav.includes(x.id))&&(!filter||(filter==='!'?health?.errors?.[x.id]:x.category===filter))&&[x.name,x.author,x.id].join(' ').toLowerCase().includes(search.toLowerCase()));
 $('#count').textContent='· '+list.length;
 $('.grid').innerHTML=list.map(x=>{
  const id=x.id,star=fav.includes(id),err=health?.errors?.[id];
  return '<article class="card"><div class="item"><img alt="" src="'+escapeHtml(state[2].icons[x.icon_key])+'"><button class="ghost '+(star?'star':'')+'" aria-label="'+t('منتخب','Favorite')+'" aria-pressed="'+star+'" data-go="fav:'+id+'">'+icon('star')+'</button></div><h3 dir="ltr" title="'+escapeHtml(x.name)+'">'+escapeHtml(x.name)+'</h3><div class="muted" dir="ltr">'+escapeHtml(x.author)+'</div><div class="item"><span class="pill" dir="ltr">'+escapeHtml(x.version)+'</span><button class="ghost '+(err?'warn':'')+'" data-go="edit:'+id+'">'+(err?'⚠ ':icon('edit'))+'<small>'+t('مدیریت','Manage')+'</small></button></div></article>'
 }).join('')||'<div class="box">'+t('موردی پیدا نشد. با ستاره ابزارها را ذخیره کن.','No matches. Star a tool to save it here.')+'</div>'
}
async function load(){
 load.at=Date.now();
 $('#reload').disabled=true;$('#status').textContent=t('در حال دریافت فهرست…','Loading library…');
 try{
  const old=read('catalog',null);
  let ref='main';
  try{const commit=await get(api+'/commits/main');if(/^[a-f0-9]{40}$/.test(commit.sha))ref=commit.sha}catch{}
  const prefix=raw+ref+'/';
  const [data,h]=await Promise.all([Promise.all(files.map(f=>get(prefix+f))),get(prefix+'health.json').catch(()=>null)]);
  if(!data[1].payloads.every(p=>data[2].icons[p.icon_key]))throw Error('Incomplete');
  if(old){
   const events=data[1].payloads.filter(p=>!old[1].payloads.some(x=>x.id===p.id&&x.version===p.version)).map(p=>p.name+' · '+p.version);
   for(const x of old[1].payloads)if(!data[1].payloads.some(p=>p.id===x.id))events.push('− '+x.name);
   if(events.length){
    changes=[...events,...changes].slice(0,60);save('alerts',changes);
    if(read('notify',false)&&'Notification' in window&&Notification.permission==='granted')navigator.serviceWorker?.ready.then(r=>r.showNotification('Payload Hub',{body:events.join(' • '),icon:'icon-192.png'})).catch(()=>{})
   }
  }
  state=data;health=h;save('catalog',data);save('health',h);offline=false;
 }catch{offline=true;state=read('catalog',null);health=read('health',null)}
 finally{$('#reload').disabled=false}
 if(!state){$('#status').textContent=t('دریافت نشد. اتصال را بررسی و دوباره تلاش کن.','Unavailable. Check connection and retry.');return}
 base=await sha(state);render()
}
function settings(){
 $('#view').innerHTML='<div class="stack"><div class="box"><h2>'+t('نصب روی گوشی','Install on phone')+'</h2><p>'+t('در Safari آیفون از Share و Add to Home Screen استفاده کن. در Chrome اندروید، از منو Install app یا Add to Home screen را بزن.','iOS Safari: Share → Add to Home Screen. Android Chrome: Menu → Install app or Add to Home screen.')+'</p>'+button('install',t('نصب برنامه','Install app'))+'</div><div class="box"><h2>'+t('اعلان و پشتیبان','Alerts and backup')+'</h2><p>'+t('هنگام باز بودن پنل، تغییر نسخه‌ها هر ۳۰ دقیقه بررسی می‌شود. پس از بازگشت نیز تغییرات را می‌بینی. فایل پشتیبان شامل فهرست، ناشران و عکس‌هاست.','While open, the panel checks every 30 minutes and again on return. Backups contain publishers, catalog and icons.')+'</p><div class="row">'+button('notify',read('notify',false)?t('خاموش کردن اعلان','Disable alerts'):t('فعال کردن اعلان','Enable alerts'))+button('backup',t('دریافت پشتیبان','Export backup'))+'</div></div><div class="box"><h2>'+t('امنیت و دسترسی','Access and security')+'</h2><p>'+t('دیدن فهرست برای همه آزاد است. تغییر فقط در GitHub با حساب مالک ثبت می‌شود. در این سایت هیچ رمز یا توکنی وارد نکن.','The library is public. Only the owner can confirm changes on GitHub. Never enter a password or token here.')+'</p><div class="row">'+link(gh,'GitHub')+link(workflow,'Payload Hub')+link(gh+'/actions','Actions')+link(raw+'main/payloads.json','PS5 feed')+'</div></div></div>'
}
async function historyView(){
 $('#view').innerHTML='<div class="stack"><div class="box">'+link(gh+'/commits/main/',t('همهٔ تغییرات','All commits'))+' · '+link(gh+'/actions',t('گزارش اجراها','Workflow logs'))+'</div><div id="log" class="stack">…</div></div>';
 const el=$('#log');
 try{
 const list=await get(api+'/commits?path=payloads.json&per_page=20');
 el.innerHTML=list.filter(c=>c.commit.author.date>='2027-01-01T00:00:00Z').map(c=>'<div class="list"><div>'+link(gh+'/commit/'+c.sha,escapeHtml(c.commit.message.split('\n')[0]))+'<br><small>'+date(c.commit.author.date)+' · '+c.sha.slice(0,7)+'</small></div>'+button('restore:'+c.sha,t('بازگردانی','Restore'),'history')+'</div>').join('')
 }catch{el.textContent=t('تاریخچه موقتاً در دسترس نیست. لینک بالا را باز کن.','History unavailable. Use the link above.')}
}
function preview(q){
 if(offline)return toast(t('اتصال لازم است','Connection required'));
 if(q.op!=='check')q.base=base;
 const data=JSON.stringify(q);
 dialog(t('تأیید با حساب مالک','Owner confirmation'),'<p>'+t('این پنل فقط درخواست را آماده می‌کند. تغییر پس از تأیید در گیت‌هاب انجام می‌شود. درخواست زیر را بررسی کن.','Review this request. Changes happen only after you approve them in GitHub.')+'</p><pre>'+escapeHtml(JSON.stringify({...q,image:q.image?'JPEG':undefined},null,2))+'</pre><div class="box">'+t('۱. درخواست را کپی کن و Payload Hub را باز کن.<br>۲. روی Run workflow بزن. شاخه main را نگه دار.<br>۳. در قسمت request متن را بچسبان و Run workflow را بزن.<br>۴. پس از موفقیت به پنل برگرد و تازه‌سازی کن.','1. Copy the request and open Payload Hub.<br>2. Select Run workflow on main.<br>3. Paste into request and confirm Run workflow.<br>4. Return and refresh after success.')+'</div><div class="row">'+button('copy',t('کپی درخواست','Copy request'),'check','primary')+link(workflow,t('باز کردن Payload Hub','Open Payload Hub'))+'</div><textarea readonly id="command" dir="ltr" aria-label="Request"></textarea>');
 $('#command').value=data;
}
const field=(k,title,val='',max=90)=>'<label>'+title+'<input required id="'+k+'" maxlength="'+max+'" dir="auto" value="'+escapeHtml(val)+'"></label>';
function editor(id){
 const p=state[0].find(x=>x.id===id),x=state[1].payloads.find(x=>x.id===id),err=health?.errors?.[id];
 dialog(p?p.name:t('افزودن ابزار','Add utility'),(p?'<div class="item"><img class="avatar" alt="" src="'+escapeHtml(state[2].icons[x.icon_key])+'"><div>'+link('https://github.com/'+p.repository+'/releases',escapeHtml(p.repository))+'<br><span class="pill">'+escapeHtml(x.version)+'</span></div></div><details><summary>'+t('مشخصات و هش فایل','Release and checksum')+'</summary><pre>'+escapeHtml(x.filename+'\n'+x.last_update+'\nSHA-256\n'+x.checksum)+'</pre></details>'+(err?'<p class="warn">'+escapeHtml(err)+'</p>':''):field('repo',t('نشانی پروژهٔ ابزار در GitHub','GitHub project URL'),'',180)+button('detect',t('دریافت اطلاعات','Get information'),'sync')+'<small id="detected"></small>')+
 '<form class="stack" id="editor">'+(!p?field('id',t('شناسهٔ یکتا','Unique ID'),'',71)+field('asset',t('الگوی نام فایل','Asset pattern'),'',140):'')+
 field('name',t('نام','Name'),p?.name)+field('category',t('دسته','Category'),p?.category||'Utilities & Tools',60)+field('description',t('توضیح کوتاه','Short description'),p?.description,350)+
 '<label>'+t('کانال انتشار','Channel')+'<select id="channel"><option>Stable</option><option '+(p?.releasePolicy==='prerelease'?'selected':'')+'>Beta / RC</option></select></label><label>'+t('تصویر','Icon')+'<select id="art">'+(p?'<option value="keep">'+t('حفظ تصویر','Keep current')+'</option>':'')+'<option value="auto">'+t('خودکار، لوگو یا آواتار','Automatic logo or avatar')+'</option><option value="avatar">'+t('آواتار ناشر','Publisher avatar')+'</option><option value="upload">'+t('انتخاب از گالری','Choose from phone')+'</option></select></label><div id="upload" hidden><input type="file" accept="image/png,image/jpeg,image/webp" id="local"><img id="sample" hidden class="avatar" alt=""></div><div class="row"><button class="primary" type="submit">'+t('پیش‌نمایش تغییر','Review changes')+'</button>'+(p?'<button type="button" class="bad" data-go="remove:'+id+'">'+t('حذف از فهرست','Remove entry')+'</button>':'')+'</div><small class="warn" id="problem"></small></form>');
 let image;
 $('#art').onchange=()=>$('#upload').hidden=$('#art').value!=='upload';
 $('#local').onchange=async e=>{
  image=null;$('#sample').hidden=true;
  try{
   const f=e.target.files[0];if(!f||f.size>8e6)throw Error();
   const im=await createImageBitmap(f),c=document.createElement('canvas'),s=Math.min(im.width,im.height);
   c.width=c.height=88;c.getContext('2d').drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,88,88);
   im.close();$('#sample').src=c.toDataURL('image/jpeg',.78);$('#sample').hidden=false;image=$('#sample').src.split(',')[1]
  }catch{$('#problem').textContent=t('تصویر معتبر زیر ۸ مگابایت انتخاب کن.','Choose a valid image under 8 MB.')}
 };
 const project=()=>$('#repo').value.trim().replace(/^https:\/\/github\.com\//i,'').replace(/\/$/,'');
 if(!p)$('[data-go="detect"]').onclick=async e=>{
  const r=project(),status=$('#detected');e.currentTarget.disabled=true;
  try{
   if(!/^[\w-]+\/[\w.-]+$/.test(r))throw Error(t('نشانی معتبر نیست','Invalid URL'));
   if(state[0].some(p=>p.repository.toLowerCase()===r.toLowerCase()))throw Error(t('قبلاً اضافه شده','Already listed'));
   status.textContent='…';
   const releases=await get('https://api.github.com/repos/'+r+'/releases'+($('#channel').selectedIndex?'':'/latest'));
   const rel=Array.isArray(releases)?releases.find(x=>x.prerelease):releases;
   if(!rel)throw Error('No release');
   const options=rel.assets.filter(a=>/\.elf$/i.test(a.name));
   const name=r.split('/')[1];
   $('#id').value=name.toLowerCase();$('#name').value=name;$('#description').value=name+' | '+r.split('/')[0];
   const tag=rel.tag_name,version=tag.replace(/^v/i,'');
   const choose=a=>$('#asset').value=a.name.includes(tag)?a.name.replace(tag,'{tag}'):a.name.replace(version,'{version}');
   status.textContent=tag+' · '+options.length+' ELF';
   for(const item of options){const b=document.createElement('button');b.textContent=item.name;b.onclick=()=>choose(item);status.append(b)}
   if(options.length===1)choose(options[0]);
  }catch(ex){status.textContent=ex.message}
  finally{const b=$('[data-go="detect"]');if(b)b.disabled=false}
 };
 $('#editor').onsubmit=e=>{
  e.preventDefault();
  let q={op:p?'edit':'add',id:id||$('#id').value.trim(),name:$('#name').value.trim(),description:$('#description').value.trim(),category:$('#category').value.trim(),icon:$('#art').value,beta:!!$('#channel').selectedIndex};
  if(!p){q.repo=project();q.asset=$('#asset').value.trim();if(!/^[a-z0-9][a-z0-9._-]*$/.test(q.id)||!/^[\w-]+\/[\w.-]+$/.test(q.repo)||!q.asset.toLowerCase().endsWith('.elf')||state[0].some(y=>y.id===q.id||y.repository.toLowerCase()===q.repo.toLowerCase()))return $('#problem').textContent=t('شناسه، ناشر و نام فایل را از نظر قالب و تکرار بررسی کن.','Check ID, repository, asset and duplicates.')}
  if(q.icon==='upload'){if(!image)return $('#problem').textContent=t('ابتدا تصویر را انتخاب کن','Select an image first');q.image=image}
  preview(q)
 }
}
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-go]');if(!el)return;
 const [action,id]=el.dataset.go.split(':');
 switch(action){
 case 'x':$('dialog').close();break;
 case 'tab':tab=Number(id);search=filter='';render();window.scrollTo(0,0);break;
 case 'fav':fav=fav.includes(id)?fav.filter(x=>x!==id):[...fav,id];save('stars',fav);cards();break;
 case 'edit':editor(id);break;
 case 'remove':if(confirm(t('فقط از مخزن حذف شود؟ فایل نصب‌شده باقی می‌ماند.','Remove from catalog only? Installed copies stay.')))preview({op:'remove',id});break;
 case 'restore':if(confirm(t('ناشران، فهرست و تصاویر این نسخه جایگزین شوند؟ بررسی بعدی ممکن است دوباره نسخه‌ها را ارتقا دهد.','Restore publishers, feed and icons? Scheduled checks may update versions again.')))preview({op:'restore',sha:id});break;
 case 'copy':try{await navigator.clipboard.writeText($('#command').value);el.textContent=t('کپی شد ✓','Copied ✓')}catch{$('#command').select()}break;
 case 'backup':{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(Object.fromEntries(files.map((f,i)=>[f,state[i]])),null,2)],{type:'application/json'}));a.download='payload-hub-'+base.slice(0,8)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);break}
 case 'install':if(promptInstall){await promptInstall.prompt();promptInstall=null}else toast(t('از منوی مرورگر، افزودن به صفحه اصلی را انتخاب کن.','Choose Add to Home Screen in the browser menu.'));break;
 case 'notify':if(read('notify',false))save('notify',false);else if('Notification'in window&&await Notification.requestPermission()==='granted')save('notify',true);else toast(t('اجازهٔ اعلان فعال نیست.','Notifications are not available.'));settings();break;
 case 'clear':changes=[];save('alerts',[]);$('dialog').close();render();break;
 }
});
$('#lang').onclick=()=>{en=!en;save('en',en);render()};
$('#reload').onclick=load;$('#add').onclick=()=>editor();$('#check').onclick=()=>preview({op:'check'});
$('#bell').onclick=()=>dialog(t('تغییرات از آخرین بازدید','Changes since last visit'),(changes.length?changes.map(c=>'<div class="box">'+escapeHtml(c)+'</div>').join('')+button('clear',t('خواندم','Mark as read')):t('تغییر تازه‌ای ثبت نشده.','No new changes.'))+link(gh+'/actions',t('گزارش بررسی‌ها','View checks')));
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptInstall=e});
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
function refreshVisible(){if(!document.hidden&&!$('dialog').open&&!$('#reload').disabled)load()}
setInterval(refreshVisible,1800000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-(load.at||0)>120000)refreshVisible()});
draw();render();load();
