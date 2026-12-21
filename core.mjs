export const key=s=>s.trim().replace(/\s+/g,' ').toLowerCase()
export function money(s){
 const v=String(s).trim().replace(/^\u20b9\s*/,'')
 if(!/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d\d)*,\d{3})(?:\.\d{1,2})?$/.test(v))throw Error('Check the amount. Use up to two decimal places.')
 const n=Math.round(Number(v.replaceAll(',',''))*100)
 if(!n||n>999999999999)throw Error('Enter a positive amount below \u20b910 billion.')
 return n
}
export function validate(r){
 if(!key(r.name)||!['Debit','Credit'].includes(r.type)||!Number.isSafeInteger(r.amount)||r.amount<1||!r.id||!(/^\d{4}-\d\d-\d\d$/.test(r.date))||isNaN(Date.parse(r.date))||new Date(r.date).toISOString().slice(0,10)!==r.date)throw Error('Check each customer, date, type and amount.')
 return r
}
export function totals(rows){
 let Credit=0,Debit=0
 for(const r of rows)r.type==='Credit'?Credit+=r.amount:Debit+=r.amount
 if(!Number.isSafeInteger(Credit+Debit))throw Error('Ledger exceeds safe calculation limit.')
 return {Credit,Debit,net:Credit-Debit}
}
export function statement(rows,start,end,name=''){
 const base=rows.filter(r=>!name||key(r.name)===key(name))
 const opening=totals(base.filter(r=>r.date<start)).net
 const items=base.filter(r=>r.date>=start&&(!end||r.date<=end)).sort((a,b)=>a.date.localeCompare(b.date))
 const sum=totals(items)
 return {...sum,opening,closing:opening+sum.net,items}
}
// Walk backward from the closing balance, including days without transactions.
export function dailyBalances(s,start,end,offset=0,limit=7){
 const first=start||s.items[0]?.date,last=end||s.items.at(-1)?.date
 if(!first||!last)return {days:[],count:0}
 const ms=86400000, count=1+(Date.parse(last)-Date.parse(first))/ms
 let i=s.items.length-1,closing=s.closing
 const days=[]
 for(let n=offset;n<Math.min(count,offset+limit);n++){
  const date=new Date(Date.parse(last)-n*ms).toISOString().slice(0,10)
  while(i>=0&&s.items[i].date>date){
   const r=s.items[i--]
   closing+=r.type==='Credit'?-r.amount:r.amount
  }
  const day={date,closing,Credit:0,Debit:0}
  while(i>=0&&s.items[i].date===date){
   const r=s.items[i--]
   day[r.type]+=r.amount
  }
  day.opening=closing-day.Credit+day.Debit
  days.push(day)
  closing=day.opening
 }
 return {days,count}
}
export function csv(rows){
 const quote=x=>'"'+String(x).replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"'
 const paired=rows.some(r=>r.alternate)
 return ['Date,Customer,Type,Amount,Note,ID'+(paired?',Alternate':''),...rows.map(r=>[r.date,r.name,r.type,(r.amount/100).toFixed(2),r.note,r.id,...(paired?[r.alternate||'']:[])].map(quote).join(','))].join('\r\n')
}
export function parse(text){
 const lines=[];let row=[],s='',q=false
 for(let i=0;i<=text.length;i++){
 const c=text[i]??'\n'
 if(c==='"'){if(q&&text[i+1]==='"'){s+='"';i++}else q=!q}
 else if(!q&&(c===','||c==='\n')){row.push(s.trim());s='';if(c==='\n'){if(row.some(Boolean))lines.push(row);row=[]}}
 else s+=c
 }
 if(q||lines.length<2)throw Error('Expected a CSV header and at least one complete row.')
 const h=lines.shift().map(key)
 return lines.flatMap((a,i)=>{
 const get=k=>a[h.indexOf(k)]||''
 const types=h.includes('amount')?[key(get('type'))]:['credit','debit'].filter(k=>get(k)&&Number(get(k))!==0)
 if(!types.length||a.length!==h.length)throw Error('Check CSV row '+(i+2))
 return types.map(t=>({date:get('date'),name:get('customer')||get('name'),type:t==='credit'?'Credit':t==='debit'?'Debit':'',value:get('amount')||get(t),note:get('note'),id:get('id'),...(get('alternate')?{alternate:get('alternate')}:{})}))
 })
}
export function readLines(text,type,date){
 return text.split(/\n/).filter(s=>s.trim()).map(line=>{
 line=line.replace(/[\u0966-\u096f]/g,d=>String(d.charCodeAt(0)-0x966)).trim()
 const leading=line.match(/^[\u20b9]?\s*([\d,]+(?:\.\d{1,2})?)\s+(.+)$/)
 if(leading)return {date,type,name:leading[2],value:leading[1],note:''}
 const m=line.trim().match(/^(.*?)\s*[\u20b9]?\s*([\d,]+(?:\.\d{1,2})?)$/)
 return {date,type,name:m?m[1].trim():line.trim(),value:m?m[2]:'',note:''}
 })
}
