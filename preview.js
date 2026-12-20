window.preview=(a,d)=>{
 const data=window.fixture
 if(a==='data')return data
 const ts=new Date(Date.now()+28800000).toISOString().slice(0,19).replace('T',' ')
 let s=data.samples.find(x=>x.id===d.id)
 if(a==='add'){
  s={...d,id:Math.max(0,...data.events.map(x=>x.sample))+1,rev:0,state:'在库',created:ts}
  data.samples.unshift(s)
 }
 if(a==='edit')Object.assign(s,d)
 if(a==='out')s.state='已领用'
 if(a==='back')s.state='在库'
 if(a==='remove')data.samples=data.samples.filter(x=>x!==s)
 data.events.unshift({sample:s.id,actor:'admin',created:ts,action:({add:'登记',out:'领用',back:'归还',note:'实验记录',edit:'编辑',remove:'删除'})[a],note:d.note||s.name})
}
