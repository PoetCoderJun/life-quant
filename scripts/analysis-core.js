/* Extracted unchanged for the consumer-report skill (xiaofei-yanbao). */
/* One calculation engine for agents and the reporting UI. No provider or DOM dependency. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FinancialAnalysis=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const valued=r=>typeof r.amount==='number'&&Number.isFinite(r.amount);
const account=r=>r.account??r.account_id??'';
const key=(r,field)=>String(field==='account'?account(r):r[field]??'unknown');
const add=rows=>rows.reduce((n,r)=>n+(valued(r)?r.amount:0),0);
const nullable=(rows,sign=1)=>rows.some(r=>!valued(r))?null:sign*add(rows);
const round=n=>Number.isFinite(n)?Math.round((n+Number.EPSILON)*100)/100:n;
function monthShift(month,offset){const [y,m]=month.split('-').map(Number);return new Date(Date.UTC(y,m-1+offset,1)).toISOString().slice(0,7);}
function days(month){const [y,m]=month.split('-').map(Number);return new Date(Date.UTC(y,m,0)).getUTCDate();}
function latestDate(book){return book.transactions.map(r=>r.date).filter(d=>/^\d{4}-\d\d-\d\d$/.test(d||'')).sort().at(-1)||null;}
function period(month,day=days(month)){return {month,start:month+'-01',end:month+'-'+String(Math.min(day,days(month))).padStart(2,'0'),days:Math.min(day,days(month))};}
function comparisonPeriods(book,month){
 const last=latestDate(book),prior=monthShift(month,-1),partial=last?.slice(0,7)===month&&Number(last.slice(8))<days(month);
 const elapsed=partial?Number(last.slice(8)):days(month);
 return {current:period(month,elapsed),previous:period(prior,partial?elapsed:days(prior)),partial,asOf:last};
}
function select(rows,f={}){
 const q=String(f.query||'').trim().toLocaleLowerCase();
 return rows.filter(r=>(!f.start||r.date&&r.date>=f.start)&&(!f.end||r.date&&r.date<=f.end)&&(!f.month||r.date?.slice(0,7)===f.month)&&(!f.account||(f.account==='__missing__'?!account(r):key(r,'account')===f.account))&&(!f.category||key(r,'category')===f.category)&&(!f.merchant||key(r,'counterparty')===f.merchant)&&(!q||[account(r),r.counterparty,r.category,r.type,r.transaction_id,r.date,r.display?.merchant_name,r.display?.payment_channel,r.display?.account_name,r.display?.institution,r.display?.category_group,...(r.display?.tags||[]),f.labelLookup?.[r.category],f.labelLookup?.[r.type]].join(' ').toLocaleLowerCase().includes(q))&&(f.mode==='income'?r.type==='income':f.mode==='expense'?['expense','refund'].includes(r.type):true));
}
function totals(rows){
 const exp=rows.filter(r=>r.type==='expense'),refunds=rows.filter(r=>r.type==='refund'),inc=rows.filter(r=>r.type==='income');
 const expense=nullable(exp,-1),refund=nullable(refunds),income=nullable(inc),net=nullable([...exp,...refunds],-1),surplus=income===null||net===null?null:income-net;
 return {income:round(income),expense:round(expense),refund:round(refund),net:round(net),surplus:round(surplus),savings:income>0&&surplus!==null?surplus/income*100:null,count:rows.length,unvalued:rows.filter(r=>!valued(r)).length,transfers:rows.filter(r=>r.type==='transfer').length,investmentMovements:rows.filter(r=>r.type==='investment').length,unknown:rows.filter(r=>r.type==='unknown').length,known:{income:round(add(inc)),expense:round(-add(exp)),refund:round(add(refunds)),net:round(-add([...exp,...refunds]))}};
}
function amount(rows,mode='expense'){return nullable(select(rows,{mode}),mode==='expense'?-1:1);}
function grouping(rows,field,mode='expense'){
 const groups=new Map();for(const r of select(rows,{mode})){const k=key(r,field);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}
 return [...groups].map(([k,rs])=>({key:k,value:round(amount(rs,mode)),known:round((mode==='expense'?-1:1)*add(rs)),count:rs.length,unvalued:rs.filter(r=>!valued(r)).length,transactionIds:rs.map(r=>r.transaction_id)}));
}
function contributors(current,previous,field,mode){
 const a=new Map(grouping(current,field,mode).map(x=>[x.key,x])),b=new Map(grouping(previous,field,mode).map(x=>[x.key,x]));
 return [...new Set([...a.keys(),...b.keys()])].map(k=>{const c=a.get(k)?.value??(a.has(k)?null:0),p=b.get(k)?.value??(b.has(k)?null:0);return {key:k,current:c,previous:p,delta:c===null||p===null?null:round(c-p),count:a.get(k)?.count||0};}).sort((a,b)=>Math.abs(b.delta||0)-Math.abs(a.delta||0)||a.key.localeCompare(b.key));
}
function matrix(rows,months,mode='expense',field='category',endDates={},availableMonths=null){
 const available=new Set(availableMonths||rows.map(r=>r.date?.slice(0,7))),gap=months.some(m=>!available.has(m));
 const scoped=rows.filter(r=>months.includes(r.date?.slice(0,7))&&(!endDates[r.date?.slice(0,7)]||r.date<=endDates[r.date.slice(0,7)]));
 const keys=[...new Set(select(scoped,{mode}).map(r=>key(r,field)))];
 const lines=keys.map(k=>{const rs=scoped.filter(r=>key(r,field)===k);return {key:k,cells:months.map(month=>({month,value:available.has(month)?round(amount(select(rs,{month}),mode)):null,count:select(rs,{month,mode}).length})),total:gap?null:round(amount(rs,mode)),knownTotal:round((mode==='expense'?-1:1)*add(select(rs,{mode})))};}).sort((a,b)=>Math.abs(b.total||0)-Math.abs(a.total||0)||a.key.localeCompare(b.key));
 return {months,rows:lines,columns:months.map(month=>({month,value:available.has(month)?round(amount(select(scoped,{month}),mode)):null})),total:gap?null:round(amount(scoped,mode)),knownTotal:round((mode==='expense'?-1:1)*add(select(scoped,{mode})))};
}
function report(book,options={}){
 const month=options.month||latestDate(book)?.slice(0,7);if(!month)return {month:null,mode:options.mode||'expense',periods:null,previousAvailable:false,current:totals([]),previous:null,value:0,previousValue:null,rows:[],contributors:{category:[],merchant:[]},matrix:matrix([],[],options.mode),trend:[]};
 const mode=options.mode||'expense',p=comparisonPeriods(book,month),filters={account:options.account,category:options.category,merchant:options.merchant,query:options.query,labelLookup:options.labelLookup};
 const base=select(book.transactions,filters),current=select(base,p.current),previous=select(base,p.previous),available=!p.partial&&book.transactions.some(r=>r.date?.slice(0,7)===month)&&book.transactions.some(r=>r.date?.slice(0,7)===p.previous.month);
 const sourceMonths=[...new Set(book.transactions.filter(r=>r.date).map(r=>r.date.slice(0,7)))].sort(),first=sourceMonths[0];
 const count=options.months||6,months=Array.from({length:count},(_,i)=>monthShift(month,i-count+1)).filter(m=>!first||m>=first);
 return {month,mode,filters,periods:p,previousAvailable:available,current:totals(current),previous:available?totals(previous):null,value:round(amount(current,mode)),previousValue:available?round(amount(previous,mode)):null,rows:select(current,{mode}),contributors:{category:available?contributors(current,previous,'category',mode):[],merchant:available?contributors(current,previous,'counterparty',mode):[]},matrix:matrix(base,months,mode,'category',{[month]:p.current.end},sourceMonths),trend:months.map(m=>sourceMonths.includes(m)?{month:m,...totals(select(base,{month:m,end:m===month?p.current.end:undefined}))}:{month:m,...totals([]),income:null,expense:null,refund:null,net:null,surplus:null,savings:null,available:false})};
}
function fireBasis(book,options={}){
 const last=latestDate(book),lastMonth=last?.slice(0,7),end=last?(Number(last.slice(8))===days(lastMonth)?lastMonth:monthShift(lastMonth,-1)):null,desired=end?Array.from({length:options.months||6},(_,i)=>monthShift(end,i-(options.months||6)+1)):[];
 const months=desired.filter(m=>book.transactions.some(r=>r.date?.slice(0,7)===m));
 const samples=months.map(m=>{const rows=select(book.transactions,{month:m});const living=rows.filter(r=>!options.expenseCategories||options.expenseCategories.includes(key(r,'category')));const total=totals(rows),cost=totals(living);return {month:m,expense:cost.net,surplus:total.surplus,transactionIds:rows.filter(r=>['income','expense','refund'].includes(r.type)).map(r=>r.transaction_id),expenseTransactionIds:living.filter(r=>['expense','refund'].includes(r.type)).map(r=>r.transaction_id)};});
 const avg=field=>samples.length&&samples.every(x=>x[field]!==null)?round(samples.reduce((n,x)=>n+x[field],0)/samples.length):null;
 const records=book.current_assets||book.assets||[],eligible=[],excluded=[],debts=[];
 for(const [i,r] of records.entries()){
  const id=r.item_id||r.asset_id||r.snapshot_id||'asset-index-'+i;
  if(r.asset_class==='liability'||r.amount<0){debts.push({id,amount:r.amount});continue;}
  const defaults=['cash','equity','bond','fund','crypto'].includes(r.asset_class)&&r.fire_eligible!==false;
  const include=options.eligibleAssetIds?options.eligibleAssetIds.includes(id):r.fire_eligible===true||defaults;
  (include?eligible:excluded).push({id,name:r.item_name||r.name||id,amount:r.amount,assetClass:r.asset_class,reason:include?'eligible':'not_selected',date:r.valuation_date||r.snapshot_date});
 }
 const complete=records.length>0&&eligible.every(valued)&&debts.every(r=>valued(r)&&r.amount<=0),capital=complete?round(eligible.reduce((n,r)=>n+r.amount,0)+debts.reduce((n,r)=>n+r.amount,0)):null;
 return {expense:avg('expense'),contribution:avg('surplus'),capital,months:samples,window:{start:desired[0],end},gaps:desired.filter(m=>!months.includes(m)),assets:eligible,excluded,liabilities:debts,transactionIds:samples.flatMap(r=>r.transactionIds),livingCostTransactionIds:samples.flatMap(r=>r.expenseTransactionIds),policy:'Recorded complete calendar months; eligible liquid/marketable assets less all recorded liabilities; generic investment and restricted/real assets require explicit selection.'};
}
return {select,totals,grouping,contributors,matrix,report,fireBasis,comparisonPeriods,monthShift,latestDate,amount,round};
});
