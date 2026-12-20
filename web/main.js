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
