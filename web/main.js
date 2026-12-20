const $=s=>document.querySelector(s),root=$('#root'),modal=$('dialog')
let db,view=0,page=1,days=7,filters={},timer
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
const labels=['样本概览','样本管理','出入库记录','实验记录','操作日志']
const paths=['M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z','M6 3h12M8 3v14a4 4 0 0 0 8 0V3M8 10h8','M3 7h17l-4-4M21 17H4l4 4','M9 3h6M10 3v7L4 20h16l-6-10V3M8 14h8','M6 3h12v18H6zM9 8h6M9 12h6M9 16h3','M3 8l9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5','M3 9h18v11H3zM3 9l3-5h12l3 5M10 13h4','M5 2c0 12 14 8 14 20M19 2C19 14 5 10 5 22M9 4h6M9 20h6M10 8h4M10 16h4']
const icon=i=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[i]}"/></svg>`
const logo=`<strong>${icon(7)}BioSample</strong>`
const code=n=>'BS-'+String(n).padStart(5,'0')
const admin=()=>db.role==='admin'
function toast(msg){
 clearTimeout(timer);$('output').textContent=msg;$('output').hidden=false
 timer=setTimeout(()=>$('output').hidden=true,3200)
}
async function api(action,data={}){
 if(window.preview)return preview(action,data)
 const r=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 const x=await r.json()
 if(r.status===401){modal.close();login();throw Error('请先登录')}
 if(!r.ok)throw Error(x.error||'请求失败')
 return x
}
function login(reg=false){
 root.innerHTML=`<div class="gate"><form id="login" class="card">${logo}<h1>${reg?'注册只读账号':'登录样本管理平台'}</h1>
 <label>用户名<input name="username" required placeholder="小写字母、数字、下划线" autocomplete="username"></label>
 <label>密码<input name="password" type="password" required minlength="10" autocomplete="${reg?'new':'current'}-password" placeholder="至少 10 位"></label>
 <button class="blue">${reg?'注册并进入':'登录'}</button><button type="button" data-a="switch" data-id="${+!reg}">${reg?'返回登录':'注册只读账号'}</button><p>教学模拟环境 · 请勿录入患者信息</p></form></div>`
 $('#login').onsubmit=async e=>{
  e.preventDefault()
  try{await api(reg?'register':'login',Object.fromEntries(new FormData(e.target)));await load()}catch(err){toast(err.message)}
 }
}
async function load(){
 db=await api('data')
 render()
}
function go(i){view=i;filters={};page=1;render()}
function render(){
 root.innerHTML=`<aside>${logo}<nav>${labels.map((l,i)=>`<button data-a="go" data-id="${i}" class="${i===view?'active':''}">${icon(i)}${l}</button>`).join('')}</nav>
 <footer>计算机网络综合实践<br>仅使用模拟数据</footer></aside>
 <main><header>工作台　 /　 ${labels[view]} <span></span><b>${esc(db.username[0].toUpperCase())}</b>${esc(db.username)} · ${admin()?'管理员':'只读'} <button data-a="logout">${window.preview?'重置演示':'退出'}</button></header>
 <article><section><h1>${labels[view]}</h1><span></span>${view===1?'<button data-a="csv">导出 CSV</button>':''}${admin()&&view<2?'<button class="blue" data-a="add">＋ 登记样本</button>':''}</section>
 ${window.preview?'<p>离线演示 · 更改仅保留至页面刷新</p>':''}
 ${view===0?overview():toolbar()}<div class="card" id="list"></div></article></main>`
 list()
}
const colors=['#377bf5','#9772ed','#25bf9a','#ffb84f','#f680a9']
function overview(){
 const all=db.samples, n=all.length, stock=all.filter(s=>s.state==='在库').length
 const dates=Array.from({length:days},(_,i)=>new Date(Date.parse(db.today)-(days-1-i)*86400000).toISOString().slice(0,10))
 const nums=dates.map(d=>all.filter(s=>s.created.startsWith(d)).length)
 const max=Math.max(4,Math.ceil(Math.max(...nums)/4)*4)
 const pts=nums.map((v,i)=>[32+510*i/(days-1),171-151*v/max])
 const line='M'+pts.join(' L')
 const chart=`<svg viewBox="0 0 568 205" width="100%" role="img" aria-label="每日登记数量">
 <defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#4591ff" stop-opacity=".38"/><stop offset="1" stop-color="#4591ff" stop-opacity=".035"/></linearGradient></defs>
 ${[0,1,2,3,4].map(i=>`<path d="M32 ${171-i*37.75}h510" stroke="#dde5f1" stroke-dasharray="4 3"/><text x="4" y="${175-i*37.75}">${max*i/4}</text>`).join('')}
 <path d="${line} L542 171 H32 Z" fill="url(#fade)"/><path d="${line}" stroke="#2775fa" fill="none" stroke-width="3" stroke-linejoin="round"/>
 ${pts.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="4" fill="white" stroke="#2775fa" stroke-width="2"><title>${dates[i]} · ${nums[i]} 份</title></circle>${i%(days===7?1:5)===0||i===days-1?`<text x="${x}" y="198" text-anchor="middle">${dates[i].slice(5)}</text>`:''}`).join('')}</svg>`
 let pos=0
 const totals=db.kinds.map(k=>all.filter(s=>s.kind===k).length)
 const segments=totals.map((v,i)=>`${colors[i]} ${pos}% ${pos+=100*v/(n||1)}%`).join(',')
 return `<div class="stats">${['样本总数','样本类型','在库样本','已领用'].map((l,i)=>`<div class="card stat"><i style="color:${colors[i]}">${icon([1,5,6,2][i])}</i><div>${l}<em>${[n,totals.filter(Boolean).length,stock,n-stock][i]}</em></div></div>`).join('')}</div>
 <div class="charts"><div class="card"><section><h2>样本登记趋势</h2><span></span><select id="period">${[7,30].map(x=>`<option value="${x}" ${days===x?'selected':''}>近 ${x} 天</option>`).join('')}</select></section>${chart}</div>
 <div class="card"><h2>样本类型分布</h2><div class="mix"><div class="ring" style="background:${n?'conic-gradient('+segments+')':'#edf2fa'}"><div><em>${n}</em>样本总数</div></div><div>${db.kinds.map((k,i)=>`<section><u style="background:${colors[i]}"></u>${k}<span></span>${totals[i]}</section>`).join('')}</div></div></div></div>`
}
function toolbar(){
 const select=(key,items)=>`<select data-key="${key}">${items.map((x,i)=>`<option value="${i?x:''}" ${filters[key]===x?'selected':''}>${x}</option>`).join('')}</select>`
 return `<section class="filters"><input data-key="q" placeholder="搜索编号、名称或关键词" value="${esc(filters.q||'')}">${view===1?select('kind',['全部类型',...db.kinds])+select('state',['全部状态','在库','已领用']):''}<button data-a="clear">清除筛选</button></section>`
}
function rows(){
 return (view<2?db.samples:db.events).filter(s=>{
  if(view===2&&!['登记','领用','归还'].includes(s.action)||view===3&&s.action!=='实验记录')return false
  return (!filters.kind||s.kind===filters.kind)&&(!filters.state||s.state===filters.state)&&
    [code(s.sample||s.id),...Object.values(s)].join(' ').toLowerCase().includes((filters.q||'').toLowerCase())
 })
}
const heads=['样本编号','样本名称','类型','所属项目','存储位置','状态','登记时间']
const values=s=>[code(s.id),s.name,s.kind,s.project,s.location,s.state,s.created]
function list(){
 const data=rows(),last=Math.max(1,Math.ceil(data.length/12))
 const part=view?data.slice((page-1)*12,page*12):data.slice(0,5)
 $('#list').innerHTML=`${view?'':'<section><h2>最近登记的样本</h2><span></span><button data-a="go" data-id="1">查看全部 ›</button></section>'}
 <div class="scroll"><table><thead><tr>${(view<2?[...heads,'操作']:['时间','操作人','动作','样本编号','说明']).map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>
 ${part.map(s=>`<tr>${view<2?values(s).map((v,i)=>`<td>${i===2?`<u style="background:${colors[db.kinds.indexOf(v)]}"></u>`:''}${i===5?`<small class="${v==='在库'?'green':'violet'}">${esc(v)}</small>`:esc(i===6?v.slice(0,16):v)}</td>`).join('')+`<td><button data-a="detail" data-id="${s.id}">查看</button></td>`:
 [s.created,s.actor,s.action,s.sample?code(s.sample):'—',s.note].map(v=>'<td>'+esc(v)+'</td>').join('')}</tr>`).join('')}</tbody></table></div>
 ${part.length?'':'<p>没有匹配的记录</p>'}
 ${view?`<section>共 ${data.length} 条<span></span><button data-a="prev" ${page<=1?'disabled':''}>上一页</button> ${page} / ${last} <button data-a="next" ${page>=last?'disabled':''}>下一页</button></section>`:''}`
}
document.oninput=e=>{
 const k=e.target.dataset.key
 if(k){filters[k]=e.target.value;page=1;list()}
}
document.onchange=e=>{if(e.target.id==='period'){days=+e.target.value;render()}}
function csv(){
 const quote=v=>'"'+String(v).replace(/^[=+@\-\t\r]/,"'$&").replaceAll('"','""')+'"'
 const text=[heads,...rows().map(values)].map(r=>r.map(quote).join(',')).join('\r\n')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\ufeff'+text],{type:'text/csv;charset=utf-8'}))
 a.download='样本清单-'+db.today+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
let selected
function show(title,body){
 modal.innerHTML=`<section><h2>${title}</h2><span></span><button data-a="close" aria-label="关闭">✕</button></section>`+body
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
function detail(s){
 selected=s
 show(code(s.id),`<dl>${values(s).map((v,i)=>`<dt>${heads[i]}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
 ${admin()?`<section><button class="blue" data-a="${s.state==='在库'?'out':'back'}">${s.state==='在库'?'领用':'归还'}</button><button data-a="edit">编辑</button><button data-a="note">添加实验记录</button><span></span>${s.state==='在库'?'<button class="red" data-a="remove">删除</button>':''}</section>`:''}
 <h3>样本历史</h3>${db.events.filter(x=>x.sample===s.id).map(x=>`<p>${x.created} · ${esc(x.actor)} · ${esc(x.action)}<br>${esc(x.note)}</p>`).join('')}`)
}
function form(action){
 const s=action==='add'?{}:selected
 show({add:'登记样本',edit:'编辑样本',note:'添加实验记录'}[action],`<form id="edit">
 ${action==='note'?'<textarea name="note" required maxlength="500" rows="6" placeholder="记录本次实验结果，仅限模拟数据"></textarea>':
 ['name','kind','project','location'].map((k,i)=>`<label>${heads[i+1]}${i===1?`<select name="kind">${db.kinds.map(t=>`<option ${t===s.kind?'selected':''}>${t}</option>`).join('')}</select>`:`<input required name="${k}" maxlength="80" value="${esc(s[k]||'')}">`}</label>`).join('')}
 <p>仅允许录入模拟数据</p><button class="blue">保存</button></form>`)
 $('#edit').onsubmit=async e=>{
  e.preventDefault()
  const submit=e.target.querySelector('button');submit.disabled=true
  try{await mutate(action,{id:s.id,rev:s.rev,...Object.fromEntries(new FormData(e.target))})}
  catch(err){alert(err.message)}finally{submit.disabled=false}
 }
}
async function mutate(action,data){
 await api(action,data);modal.close();page=1;await load();toast('操作成功')
}
document.onclick=async e=>{
 const b=e.target.closest('[data-a]')
 if(!b)return
 const a=b.dataset.a,id=+b.dataset.id
 try{
  if(a==='switch')login(!!id)
  if(a==='logout'){
   if(window.preview)return location.reload()
   await api('logout');db=null;filters={};view=0;page=1;login()
  }
  if(a==='go')go(id)
  if(a==='clear')go(view)
  if(a==='prev'||a==='next'){page+=a==='prev'?-1:1;list()}
  if(a==='csv')csv()
  if(a==='detail')detail(db.samples.find(s=>s.id===id))
  if(a==='close')modal.close()
  if(['add','edit','note'].includes(a))form(a)
  if(['out','back','remove'].includes(a)&&confirm('确认'+({out:'领用',back:'归还',remove:'删除'})[a]+code(selected.id)+'？'))await mutate(a,selected)
 }catch(err){alert(err.message)}
}
load().catch(err=>{if(!$('#login'))toast(err.message)})
