const $ = (s) => document.querySelector(s);
const mediaInput = $('#mediaInput'), fileInput = $('#fileInput');
let items = [], activeFilter = 'all', toastTimer;

function formatBytes(bytes) {
  if (bytes < 1024*1024) return `${(bytes/1024).toFixed(0)} KB`;
  if (bytes < 1024*1024*1024) return `${(bytes/1024/1024).toFixed(1)} MB`;
  return `${(bytes/1024/1024/1024).toFixed(2)} GB`;
}
function toast(message) {
  const el=$('#toast'); el.textContent=message; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('show'),2600);
}
function openMedia(){mediaInput.click()}
function openFiles(){fileInput.click()}
$('#pickHero').onclick=openMedia; $('#pickPhotos').onclick=openMedia;
$('#pickFiles').onclick=openFiles; $('#pickEmpty').onclick=openMedia;
$('#showDuplicates').onclick=()=>{activeFilter='duplicate';setFilters();render();$('#results').scrollIntoView({behavior:'smooth'})};
$('#whatsappInfo').onclick=()=>$('#guideDialog').showModal();
$('#waGuide').onclick=()=>$('#guideDialog').showModal();
$('#closeDialog').onclick=$('#doneDialog').onclick=()=>$('#guideDialog').close();
mediaInput.onchange=fileEvent; fileInput.onchange=fileEvent;

async function fileEvent(e) {
  const incoming=[...e.target.files];
  if(!incoming.length)return;
  const known=new Set(items.map(x=>`${x.name}|${x.size}|${x.lastModified}`));
  const fresh=incoming.filter(f=>!known.has(`${f.name}|${f.size}|${f.lastModified}`));
  for(const file of fresh){
    let hash='';
    try { hash=await hashFile(file); } catch {}
    items.push({file,name:file.name,size:file.size,type:file.type,lastModified:file.lastModified,hash,url:file.type.startsWith('image/')?URL.createObjectURL(file):null});
  }
  e.target.value='';
  updateStats(); render();
  toast(`${fresh.length} arquivo(s) analisado(s) localmente`);
}
async function hashFile(file){
  const data=await file.arrayBuffer();
  const digest=await crypto.subtle.digest('SHA-256',data);
  return [...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,'0')).join('');
}
function duplicateSet(){
  const counts=new Map();
  items.forEach(x=>{if(x.hash)counts.set(x.hash,(counts.get(x.hash)||0)+1)});
  return new Set([...counts].filter(([,n])=>n>1).map(([h])=>h));
}
function updateStats(){
  $('#fileCount').textContent=items.length;
  const bytes=items.reduce((s,x)=>s+x.size,0);
  $('#totalSize').innerHTML=`${(bytes/1024/1024).toFixed(1)} <small>MB</small>`;
  $('#resultCount').textContent=`${items.length} ${items.length===1?'item':'itens'}`;
}
function render(){
  const dup=duplicateSet();
  let list=[...items];
  if(activeFilter==='large')list=list.filter(x=>x.size>=25*1024*1024).sort((a,b)=>b.size-a.size);
  if(activeFilter==='duplicate')list=list.filter(x=>x.hash&&dup.has(x.hash));
  if(activeFilter==='all')list.sort((a,b)=>b.size-a.size);
  $('#emptyState').style.display=list.length?'none':'block';
  $('#fileList').innerHTML='';
  list.forEach(item=>{
    const row=document.createElement('div');row.className='file-row';
    const thumb=document.createElement('div');thumb.className='file-thumb';
    if(item.url){const img=document.createElement('img');img.src=item.url;img.alt='';thumb.append(img)}else thumb.textContent=item.type.startsWith('video/')?'▶':'▤';
    const meta=document.createElement('div');meta.className='file-meta';
    const name=document.createElement('div');name.className='file-name';name.textContent=item.name;
    const sub=document.createElement('div');sub.className='file-sub';sub.textContent=item.type||'Arquivo';
    meta.append(name,sub);
    const size=document.createElement('div');size.className='file-size';size.textContent=formatBytes(item.size);
    row.append(thumb,meta,size);
    if(dup.has(item.hash)){const tag=document.createElement('span');tag.className='tag';tag.textContent='Duplicado';row.append(tag)}
    $('#fileList').append(row);
  });
}
function setFilters(){
  document.querySelectorAll('.filter').forEach(b=>b.classList.toggle('active',b.dataset.filter===activeFilter));
}
document.querySelectorAll('.filter').forEach(b=>b.onclick=()=>{activeFilter=b.dataset.filter;setFilters();render()});
updateStats(); render();
if('serviceWorker' in navigator && location.protocol!=='file:') window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
