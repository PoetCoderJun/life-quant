/* Extracted from the dashboard for the consumer-report skill (xiaofei-yanbao). wealthHistory/balanceBridge keep every net-worth row and carry `basis`. */
/* FinanceWorkspace: deterministic, network/DOM/storage-free analytical and planning API.
 * Browser: load analysis-core.js first, then this file. Node: require this file.
 * Monetary transaction amounts use the canonical signed reporting-currency amount.
 * Missing FX/coverage is null, not zero. All outputs are derived; inputs are never mutated.
 *
 * Public API:
 * analyze(book, filters): filters {start,end,month,account,category,merchant,query,
 *   mode:'expense'|'income', months:number|['YYYY-MM'], availableMonths?:string[]}.
 *   Returns rows, observed totals, coverage, stacks, heatmap, sankey, ranking, cumulative.
 * yearComparison(book,{year,asOf,metric,...filters}): compares natural years through
 *   the SAME calendar progress (Feb 29 clamps to Feb 28); full-period values require
 *   all expected months, while knownValue always identifies the observed subtotal.
 * assets(book,{dimension}): family/institution/currency/liquidity grouping; unknown
 *   availability or institution is never guessed. Rows retain valuation provenance.
 * recurringCandidates(book): evidence-only suggestions, never confirmed contracts.
 * upcoming(confirmedRules,{start,end},actualTransactions): expected items are NOT
 *   ledger rows. Rules require confirmed:true OR status:'confirmed', nextDate,
 *   frequency weekly/monthly/quarterly/yearly, positive amount; matching uses explicit
 *   actualTransactionIds OR unique date/amount/account/merchant evidence (±3 days).
 * validateAllocations(book,goals,allocations,{monthlyContribution?}): goal IDs plus
 *   special 'fire'; allocations {id?,goalId,assetId,amount,kind:'capital'|'contribution',
 *   availableDate?}. An asset's entire amount is a shared cap across every goal/FIRE.
 * goalProgress(book,goals,allocations,options), fireBasis(book,options): allocation-aware.
 * simulateFire({capital,contribution,expense,ret,withdrawal,years,inflation:0,...}):
 *   ret is REAL annual percent; alternative nominalReturn is NOMINAL annual percent.
 *   Amounts are today's purchasing power; explicit assumptions, no default returns.
 *   phases [{startMonth,endMonth?,contribution? OR income+expense,retired?}] are
 *   nonoverlapping 1-based month ranges. Retired phases withdraw expense minus income.
 *   events [{id?,month,amount,name?,valueMode:'real'|'nominal'}] are signed one-offs.
 *   releases [{assetId,month,amount}] may not reuse capitalAssetIds or another release.
 *   Releases must be positive and represent otherwise excluded, newly available funds.
 *   Output includes monthly nominal/real series, yearly rows, target, arrival (months),
 *   and exhaustionMonth. Contributions are end-month, as in the original FIRE model.
 * compareScenarios(scenarios), validateReport(config), runReport(book,config).
 * accumulationDrivers(book,{month,...filters}): preceding natural-period income
 *   change + reduced-consumption contribution = surplus change, or null.
 * incomeContinuity(book,{start,end,...filters}): observed source months and gaps;
 *   occurrence is not a contract, guaranteed income or a prediction.
 * balanceBridge(book,{start?,end?}): net-worth rows (observed or estimated, basis
 *   flagged) at both ends, cash surplus in (start,end], and an unexplained residual.
 * Report config is configuration only: {id?,name,view:'cashflow'|'spending'|'income'|
 *   'assets'|'annual',chart,groupBy,filters:{...},metric?,dimension?,year?,asOf?}.
 */
(function(root,factory){
 const api=factory(typeof module==='object'&&module.exports?require('./analysis-core.js'):root.FinancialAnalysis);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.FinanceWorkspace=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(A){
'use strict';
if(!A)throw new Error('FinanceWorkspace requires FinancialAnalysis (analysis-core.js)');
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const round=A.round;
const sum=xs=>round(xs.reduce((n,x)=>n+x,0));
const nullableSum=xs=>xs.every(finite)?sum(xs):null;
const rowsOf=book=>Array.isArray(book?.transactions)?book.transactions:[];
const idOf=(r,i=0)=>String(r.item_id||r.asset_id||r.snapshot_id||'asset-index-'+i);
const assetRows=book=>Array.isArray(book?.current_assets)?book.current_assets:(Array.isArray(book?.assets)?book.assets:[]);
const isoDate=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const monthOK=m=>typeof m==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(m);
const monthDays=m=>new Date(Date.UTC(+m.slice(0,4),+m.slice(5,7),0)).getUTCDate();
const endOf=m=>m+'-'+String(monthDays(m)).padStart(2,'0');
const nameOf=r=>String((r.merchant_key||r.merchant||r.counterparty||'unknown'));
const txIds=rs=>rs.map(r=>r.transaction_id).filter(x=>x!==undefined);
const safeRatio=(n,d)=>finite(n)&&finite(d)&&d!==0&&finite(n/d)?n/d:null;
function monthRange(start,end){
 if(!monthOK(start)||!monthOK(end)||start>end)return [];
 const out=[];for(let m=start;m<=end;m=A.monthShift(m,1)){out.push(m);if(out.length>1200)throw new RangeError('Analysis range exceeds 100 years');if(m===end)break;}return out;
}
function availableMonths(book,options={}){
 return [...new Set([...rowsOf(book).filter(r=>isoDate(r.date)).map(r=>r.date.slice(0,7)),...(options.availableMonths||[]).filter(monthOK)])].sort();
}
function scope(book,options={}){
 const all=rowsOf(book),observed=availableMonths(book,options),latest=A.latestDate({transactions:all});
 const start=options.start||(options.month?options.month+'-01':observed[0]+'-01');
 const end=options.end||(options.month?endOf(options.month):latest);
 let months=Array.isArray(options.months)?[...new Set(options.months.filter(monthOK))].sort():monthRange(start?.slice(0,7),end?.slice(0,7));
 if(Number.isInteger(options.months)&&options.months>0)months=months.slice(-options.months);
 const filters={...options,mode:undefined,start:isoDate(start)?start:undefined,end:isoDate(end)?end:undefined};
 const rows=A.select(all,filters).filter(r=>!months.length||months.includes(r.date?.slice(0,7)));
 const gaps=months.filter(m=>!observed.includes(m));
 return {rows,months,available:observed,filters,coverage:{start:filters.start||null,end:filters.end||null,recordedMonths:months.filter(m=>observed.includes(m)),missingMonths:gaps,complete:months.length>0&&gaps.length===0,policy:'Recorded months are evidence of activity, not proof of full account coverage.'}};
}
function stackData(rows,months,available,mode='expense',field='category'){
 const keys=[...new Set(A.select(rows,{mode}).map(r=>String(r[field]||'unknown')))].sort();
 return {keys,mode,field,series:months.map(month=>{
  const rs=A.select(rows,{month}),present=available.includes(month),groups=new Map(A.grouping(rs,field,mode).map(r=>[r.key,r]));
  return {month,available:present,total:present?round(A.amount(rs,mode)):null,values:keys.map(key=>({key,value:present?(groups.get(key)?.value??(groups.has(key)?null:0)):null,count:groups.get(key)?.count||0,transactionIds:groups.get(key)?.transactionIds||[]}))};
 })};
}
function cashflowSankey(rows,coverage={complete:true}){
 const totals=A.totals(rows),income=A.grouping(rows,'counterparty','income'),categories=A.grouping(rows,'category','expense');
 const nodes=[],links=[],nodeIds=new Set();
 const node=(id,label,kind,extra={})=>{if(!nodeIds.has(id)){nodes.push({id,label,kind,...extra});nodeIds.add(id);}return id;};
 const link=(source,target,value,extra={})=>{if(value>0)links.push({source,target,value:round(value),...extra});};
 const complete=coverage.complete!==false&&totals.income!==null&&totals.net!==null;
 if(totals.income===null||totals.net===null)return {nodes:[],links:[],complete:false,totals,reconciliation:{balanced:false,reason:'missing_reporting_currency_amount'},policy:'No partial Sankey is presented as a complete flow.'};
 const cash=node('cashflow','可分配现金流','cashflow'),inc=node('income','收入','income',{value:totals.income});
 for(const g of income){const id=node('source:'+g.key,g.key,g.value<0?'income_reversal':'income_source',{value:g.value,transactionIds:g.transactionIds});if(g.value>=0)link(id,inc,g.value,{transactionIds:g.transactionIds});else link(inc,id,-g.value,{transactionIds:g.transactionIds});}
 if(totals.income>=0)link(inc,cash,totals.income);else link(cash,inc,-totals.income);
 for(const g of categories){const id=node('category:'+g.key,g.key,g.value<0?'net_refund':'expense',{value:g.value,transactionIds:g.transactionIds});if(g.value>=0)link(cash,id,g.value,{transactionIds:g.transactionIds});else link(id,cash,-g.value,{transactionIds:g.transactionIds});}
 if(totals.surplus>0)link(cash,node('savings','结余','savings',{value:totals.surplus}),totals.surplus);
 if(totals.surplus<0)link(node('deficit','资金缺口','deficit',{value:-totals.surplus}),cash,-totals.surplus);
 const incoming=sum(links.filter(l=>l.target===cash).map(l=>l.value)),outgoing=sum(links.filter(l=>l.source===cash).map(l=>l.value));
 const incomeIncoming=sum(links.filter(l=>l.target===inc).map(l=>l.value)),incomeOutgoing=sum(links.filter(l=>l.source===inc).map(l=>l.value));
 return {nodes,links,complete,totals,reconciliation:{incoming,outgoing,difference:round(incoming-outgoing),incomeDifference:round(incomeIncoming-incomeOutgoing),balanced:Math.abs(incoming-outgoing)<.011&&Math.abs(incomeIncoming-incomeOutgoing)<.011},policy:'Net category refunds are incoming flows; negative savings is a funding gap, not income. Transfers and investment funding are excluded.'};
}
function ranking(rows,field,mode){
 return A.grouping(rows,field,mode).map(g=>({...g,average:g.count?g.value===null?null:round(g.value/g.count):null,expenseCount:rows.filter(r=>String(r[field]||'unknown')===g.key&&r.type==='expense').length,refundCount:rows.filter(r=>String(r[field]||'unknown')===g.key&&r.type==='refund').length})).sort((a,b)=>(b.value??-Infinity)-(a.value??-Infinity)||a.key.localeCompare(b.key));
}
function analyze(book,options={}){
 const s=scope(book,options),mode=options.mode==='income'?'income':'expense',heatmap=A.matrix(s.rows,s.months,mode,'category',{},s.available),totals=A.totals(s.rows);
 let accumulated=0,known=0,complete=true;
 const cumulative=s.months.map(month=>{
  const available=s.available.includes(month),t=available?A.totals(A.select(s.rows,{month})):null;
  const surplus=t?.surplus??null;if(surplus!==null)known=round(known+surplus);else complete=false;
  accumulated=complete?round(accumulated+surplus):null;
  return {month,available,income:t?.income??null,net:t?.net??null,surplus,savings:t?.savings??null,cumulative:accumulated,knownCumulative:known};
 });
 const previousMonth=s.months.length===1?A.monthShift(s.months[0],-1):null;
 const last=s.months.at(-1),comparison=last?A.report(book,{...options,month:last,months:(Array.isArray(options.months)?options.months.length:options.months)||6,mode}):null;
 return {rows:s.rows,totals,months:s.months,coverage:{...s.coverage,unvalued:totals.unvalued},stacks:stackData(s.rows,s.months,s.available,mode),incomeStacks:stackData(s.rows,s.months,s.available,'income'),heatmap,sankey:cashflowSankey(s.rows,s.coverage),ranking:{category:ranking(s.rows,'category',mode),merchant:ranking(s.rows, 'merchant_key',mode).map(g=>{const rs=s.rows.filter(r=>String(r.merchant_key||r.merchant||r.counterparty||'unknown')===g.key); const names=rs.map(r=>String(r.merchant||r.counterparty||g.key)); const best=names.sort((a,b)=>names.filter(n=>n===b).length-names.filter(n=>n===a).length)[0]||g.key; return {...g,key:best,merchant_key:g.key};})},cumulative,comparison,previousMonth};
}
function changeContribution(book,options={}){
 const month=options.month||A.latestDate({transactions:rowsOf(book)})?.slice(0,7);
 if(!month)return {current:null,previous:null,available:false,category:[],merchant:[]};
 const r=A.report({...book,transactions:rowsOf(book)},{...options,month});
 return {current:r.value,previous:r.previousValue,available:r.previousAvailable,periods:r.periods,delta:r.previousValue===null||r.value===null?null:round(r.value-r.previousValue),category:r.contributors.category,merchant:r.contributors.merchant};
}
function yearComparison(book,options={}){
 const latest=A.latestDate({transactions:rowsOf(book)}),year=Number(options.year||latest?.slice(0,4));
 const metric=['income','expense','refund','net','surplus','savings'].includes(options.metric)?options.metric:'net';
 if(!Number.isInteger(year)||year<1000||year>9999)return {current:null,previous:null,delta:null,percent:null,metric,errors:['Invalid year']};
 const requested=isoDate(options.asOf)?options.asOf:(latest&&+latest.slice(0,4)===year?latest:year+'-12-31');
 const requestedMonth=requested.slice(0,7),cutoff=Number(requested.slice(8))<monthDays(requestedMonth)?A.monthShift(requestedMonth,-1):requestedMonth;
 if(cutoff.slice(0,4)!==String(year))return {current:null,previous:null,delta:null,percent:null,metric,comparable:false,errors:['No completed month in selected year']};
 const progress=cutoff.slice(5)+'-'+String(monthDays(cutoff)).padStart(2,'0'),dateFor=y=>{const m=String(y)+'-'+progress.slice(0,2),d=Math.min(+progress.slice(3),monthDays(m));return m+'-'+String(d).padStart(2,'0');};
 const observed=availableMonths(book,options);
 function annual(y){
  const start=y+'-01-01',end=dateFor(y),months=monthRange(start.slice(0,7),end.slice(0,7)),rows=A.select(rowsOf(book),{...options,month:undefined,start,end}),totals=A.totals(rows),recorded=months.filter(m=>observed.includes(m)),missing=months.filter(m=>!observed.includes(m)),complete=missing.length===0;
  const value=complete?totals[metric]:null;
  return {year:y,start,end,months,recordedMonths:recorded,missingMonths:missing,complete,value,knownValue:totals[metric],totals,recordedMonthlyAverage:metric!=='savings'&&recorded.length&&totals[metric]!==null?round(totals[metric]/recorded.length):null,transactionIds:txIds(rows)};
 }
 const current=annual(year),previous=annual(year-1),comparable=current.complete&&previous.complete&&current.value!==null&&previous.value!==null;
 const delta=comparable?round(current.value-previous.value):null,ratio=comparable?safeRatio(delta,Math.abs(previous.value)):null;
 return {metric,current,previous,comparable,delta,percent:ratio===null?null:ratio*100,partial:progress!=='12-31',policy:'Same completed calendar months; incomplete latest month is excluded, missing months are unavailable, zero denominators have no percentage.'};
}
function familyOf(r){
 if(r.family)return r.family;if(r.asset_family)return r.asset_family;
 return ({cash:'流动资金',deposit:'流动资金',savings:'流动资金',equity:'投资理财',bond:'投资理财',fund:'投资理财',crypto:'投资理财',investment:'投资理财',property:'固定资产',real_estate:'固定资产',receivable:'应收款',liability:'负债'})[r.asset_class]||(r.amount<0?'负债':'其他资产');
}
function assets(book,options={}){
 const dimension=['family','institution','currency','liquidity'].includes(options.dimension)?options.dimension:'family';
 const seen=new Set(),duplicates=[],accounts=new Map((Array.isArray(book?.accounts)?book.accounts:[]).map(r=>[String(r.account_id||r.id),r]));
 const records=assetRows(book).map((r,i)=>{
  const id=idOf(r,i);if(seen.has(id))duplicates.push(id);seen.add(id);
  const acct=accounts.get(String(r.account_id||r.account)),estimated=r.estimated===true||r.valuation_type==='estimated';
  const liability=r.asset_class==='liability'||r.family==='负债'||r.amount<0;
  const observedAmount=Object.prototype.hasOwnProperty.call(r,'observed_amount')?r.observed_amount:(estimated?null:r.amount);
  return {...r,id,family:familyOf(r),institution:r.institution||r.institution_id||acct?.institution||acct?.institution_id||'unknown',currency:r.original_currency||r.currency||'unknown',liquidity:r.liquidity||r.availability||'unknown',estimated,observedAmount,observedDate:r.snapshot_date||r.observed_date||null,valuationDate:r.valuation_date||r.snapshot_date||null,liability};
 });
 const map=new Map();for(const row of records){const key=String(row[dimension]);if(!map.has(key))map.set(key,[]);map.get(key).push(row);}
 const grouped=[...map].map(([key,rs])=>({key,value:nullableSum(rs.map(r=>r.amount)),assets:nullableSum(rs.filter(r=>!r.liability).map(r=>r.amount)),liabilities:nullableSum(rs.filter(r=>r.liability).map(r=>finite(r.amount)?Math.abs(r.amount):null)),known:sum(rs.filter(r=>finite(r.amount)).map(r=>r.amount)),observed:nullableSum(rs.map(r=>r.observedAmount)),estimatedCount:rs.filter(r=>r.estimated).length,unvalued:rs.filter(r=>!finite(r.amount)).length,count:rs.length,rows:rs})).sort((a,b)=>Math.abs(b.value||0)-Math.abs(a.value||0)||a.key.localeCompare(b.key));
 const positive=records.filter(r=>!r.liability),debts=records.filter(r=>r.liability),valid=duplicates.length===0;
 return {dimension,rows:records,groups:grouped,assets:valid?nullableSum(positive.map(r=>r.amount)):null,liabilities:valid?nullableSum(debts.map(r=>finite(r.amount)?Math.abs(r.amount):null)):null,net:valid?nullableSum(records.map(r=>r.amount)):null,observedNet:valid?nullableSum(records.map(r=>r.observedAmount)):null,estimatedCount:records.filter(r=>r.estimated).length,complete:records.length>0&&valid&&records.every(r=>finite(r.amount)),duplicates,policy:'Observed balances and later estimates remain separate; currency is denomination, not economic risk exposure.'};
}
/** Actual bill-consumption records. Recurrence/scheduling attributes never change
 * expense/refund membership; forecasts and browser rules are not accounting inputs. */
function billRecords(book,filters={}){
 const rows=A.select(rowsOf(book),{...filters,mode:'expense'}),totals=A.totals(rows);
 return {rows,totals,hasRecords:rows.length>0,transactionIds:txIds(rows),expenseCount:rows.filter(r=>r.type==='expense').length,refundCount:rows.filter(r=>r.type==='refund').length,
  undatedCount:rows.filter(r=>!isoDate(r.date)).length,byDate:A.grouping(rows.filter(r=>isoDate(r.date)),'date','expense').sort((a,b)=>a.key.localeCompare(b.key)),byCategory:A.grouping(rows,'category','expense'),
  policy:'All posted expense/refund records, including rent and subscriptions. No recurrence classification or scheduled amounts are added or excluded.'};
}
function recurringCandidates(book,options={}){
 const minOccurrences=options.minOccurrences||3,map=new Map();
 for(const r of rowsOf(book)){if(r.type!=='expense'||!finite(r.amount)||r.amount>=0||!isoDate(r.date))continue;const key=JSON.stringify([r.account||r.account_id||'',nameOf(r),r.category||'unknown',r.original_currency||r.currency||book.reporting_currency||'']);if(!map.has(key))map.set(key,[]);map.get(key).push(r);}
 const out=[];
 for(const [key,rs] of map){
  rs.sort((a,b)=>a.date.localeCompare(b.date));const dates=[...new Set(rs.map(r=>r.date))];if(dates.length<minOccurrences)continue;
  const intervals=dates.slice(1).map((d,i)=>(Date.parse(d)-Date.parse(dates[i]))/86400000).sort((a,b)=>a-b),median=intervals[Math.floor(intervals.length/2)];
  const frequency=median>=5&&median<=9?'weekly':median>=12&&median<=16?'biweekly':median>=25&&median<=35?'monthly':median>=80&&median<=100?'quarterly':median>=350&&median<=380?'yearly':null;
  if(!frequency)continue;
  const band=frequency==='weekly'?[5,9]:frequency==='biweekly'?[12,16]:frequency==='monthly'?[25,35]:frequency==='quarterly'?[80,100]:[350,380],regularity=intervals.filter(n=>n>=band[0]&&n<=band[1]).length/intervals.length;
  if(regularity<(options.minRegularity??.75))continue;
  const amounts=rs.map(r=>-r.amount).sort((a,b)=>a-b),medianAmount=amounts[Math.floor(amounts.length/2)],last=rs.at(-1);
  out.push({id:'candidate:'+key,status:'candidate',confirmed:false,merchant:nameOf(last),account:last.account||last.account_id||'',category:last.category||'unknown',frequency,amount:round(medianAmount),amountMin:amounts[0],amountMax:amounts.at(-1),variableAmount:amounts.at(-1)-amounts[0]>.01,occurrences:rs.length,firstDate:dates[0],lastDate:dates.at(-1),regularity,transactionIds:txIds(rs),sourceRefs:rs.map(r=>r.source_ref).filter(Boolean),reason:'Observed repetition only; confirmation is a separate user decision.'});
 }
 return out.sort((a,b)=>b.occurrences-a.occurrences||a.merchant.localeCompare(b.merchant));
}
function advanceDate(date,frequency,anchorDay){
 if(['weekly','biweekly'].includes(frequency))return new Date(Date.parse(date+'T00:00:00Z')+(frequency==='weekly'?7:14)*86400000).toISOString().slice(0,10);
 const offset=frequency==='monthly'?1:frequency==='quarterly'?3:12,month=A.monthShift(date.slice(0,7),offset);
 return month+'-'+String(Math.min(anchorDay,monthDays(month))).padStart(2,'0');
}
function upcoming(rules,range={},transactions=[]){
 if(!isoDate(range.start)||!isoDate(range.end)||range.start>range.end)return {items:[],total:null,errors:['A valid start/end date range is required']};
 if((Date.parse(range.end)-Date.parse(range.start))/86400000>3660)return {items:[],total:null,errors:['Schedule range exceeds 10 years']};
 const items=[],errors=[],usedActual=new Set();
 const ruleIds=new Set();
 for(const rule of rules||[]){
  if(!(rule.confirmed===true||rule.status==='confirmed')||rule.paused||rule.status==='paused')continue;
  if(ruleIds.has(rule.id)){errors.push('Duplicate rule ID: '+rule.id);continue;}ruleIds.add(rule.id);
  if(!rule.id||!isoDate(rule.nextDate)||rule.endDate&&!isoDate(rule.endDate)||!['weekly','biweekly','monthly','quarterly','yearly'].includes(rule.frequency)||!finite(rule.amount)||rule.amount<=0){errors.push('Invalid confirmed rule: '+String(rule.id||'unknown'));continue;}
  let date=rule.nextDate,anchor=Number(rule.nextDate.slice(8)),steps=0;
  while(date<=range.end){
   if(++steps>6000){errors.push('Rule too far outside schedule range: '+rule.id);break;}
   if(date>=range.start&&(!rule.endDate||date<=rule.endDate)){
    const explicit=(rule.actualTransactionIds||[]).map(id=>transactions.find(r=>r.transaction_id===id)).filter(Boolean);
    const possible=(explicit.length?explicit:transactions).filter(r=>r.transaction_id&&!usedActual.has(r.transaction_id)&&r.type==='expense'&&finite(r.amount)&&isoDate(r.date)&&Math.abs((-r.amount)-rule.amount)<.011&&Math.abs(Date.parse(r.date)-Date.parse(date))<=3*86400000&&(!rule.account||String(r.account||r.account_id||'')===rule.account)&&(!rule.merchant||nameOf(r)===rule.merchant));
    const actual=possible.length===1?possible[0]:null;if(actual)usedActual.add(actual.transaction_id);
    items.push({id:rule.id+':'+date,ruleId:rule.id,date,merchant:rule.merchant||rule.name||'unknown',category:rule.category||'unknown',account:rule.account||'',expectedAmount:rule.amount,actualAmount:actual?-actual.amount:null,actualTransactionId:actual?.transaction_id||null,status:actual?'matched':'expected',ambiguous:possible.length>1,forecastOnly:true});
   }
   date=advanceDate(date,rule.frequency,anchor);
  }
 }
 items.sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
 return {items,total:sum(items.map(r=>r.expectedAmount)),unmatchedTotal:sum(items.filter(r=>r.status==='expected').map(r=>r.expectedAmount)),errors,policy:'Expected items never add to actual spending; an actual transaction is matched at most once.'};
}
function validateAllocations(book,goals=[],allocations=[],options={}){
 if(!Array.isArray(goals)||!Array.isArray(allocations))return {valid:false,errors:['Goals and allocations must be arrays'],byAsset:[],byGoal:[],monthlyContribution:null};
 const errors=[],goalIds=new Set(['fire']),assetMap=new Map(),used=new Map(),allocatedByGoal=new Map(),ids=new Set();let contributions=0;
 for(const g of goals){if(!g||typeof g!=='object'||Array.isArray(g)){errors.push('Invalid goal');continue;}if(!g.id||goalIds.has(g.id)){errors.push('Duplicate or missing goal ID: '+String(g.id));continue;}goalIds.add(g.id);if(!finite(g.target)||g.target<0)errors.push('Invalid goal target: '+g.id);if(g.targetDate&&!isoDate(g.targetDate))errors.push('Invalid goal date: '+g.id);}
 assetRows(book).forEach((r,i)=>{const id=idOf(r,i);if(assetMap.has(id))errors.push('Duplicate asset ID: '+id);assetMap.set(id,r);});
 for(const [i,a] of allocations.entries()){
  if(!a||typeof a!=='object'||Array.isArray(a)){errors.push('Invalid allocation: '+i);continue;}
  const prefix='Allocation '+(a.id||i);if(a.id){if(ids.has(a.id))errors.push(prefix+': duplicate ID');ids.add(a.id);}
  if(!goalIds.has(a.goalId))errors.push(prefix+': unknown goal');
  if(!finite(a.amount)||a.amount<0){errors.push(prefix+': amount must be finite and nonnegative');continue;}
  const kind=a.kind||'capital';if(!['capital','contribution'].includes(kind)){errors.push(prefix+': unknown allocation kind');continue;}
  if(a.availableDate&&!isoDate(a.availableDate))errors.push(prefix+': invalid available date');
  if(kind==='contribution'){
   contributions+=a.amount;if(a.assetId)errors.push(prefix+': existing asset cannot also be new contribution');
  }else{
   const asset=assetMap.get(a.assetId);if(!asset)errors.push(prefix+': unknown asset');
   else if(!finite(asset.amount)||asset.amount<0||asset.asset_class==='liability')errors.push(prefix+': asset is unavailable or unvalued');
   else if(asset.available_date&&a.availableDate&&a.availableDate<asset.available_date)errors.push(prefix+': allocation precedes asset availability');
   used.set(a.assetId,round((used.get(a.assetId)||0)+a.amount));
  }
  if(!allocatedByGoal.has(a.goalId))allocatedByGoal.set(a.goalId,{capital:0,contribution:0});allocatedByGoal.get(a.goalId)[kind]=round(allocatedByGoal.get(a.goalId)[kind]+a.amount);
 }
 for(const [id,amount] of used){const asset=assetMap.get(id);if(asset&&finite(asset.amount)&&amount>Math.max(0,asset.amount)+.005)errors.push('Asset over-allocated: '+id);}
 if(options.monthlyContribution!==undefined&&(!finite(options.monthlyContribution)||options.monthlyContribution<0||contributions>options.monthlyContribution+.005))errors.push('Monthly contributions over-allocated');
 return {valid:errors.length===0,errors,byAsset:[...used].map(([assetId,allocated])=>({assetId,allocated,capacity:assetMap.get(assetId)?.amount??null,remaining:finite(assetMap.get(assetId)?.amount)?round(assetMap.get(assetId).amount-allocated):null})),byGoal:[...allocatedByGoal].map(([goalId,v])=>({goalId,...v})),monthlyContribution:round(contributions)};
}
function goalProgress(book,goals=[],allocations=[],options={}){
 const validation=validateAllocations(book,goals,allocations,options),asOf=options.asOf||book?.as_of||null;
 return {validation,goals:goals.map(g=>{
  const capital=allocations.filter(a=>a.goalId===g.id&&(!a.kind||a.kind==='capital')),prepared=validation.valid?sum(capital.filter(a=>{const asset=assetRows(book).find((r,i)=>idOf(r,i)===a.assetId);const date=[a.availableDate,asset?.available_date].filter(Boolean).sort().at(-1);return !date||asOf&&date<=asOf;}).map(a=>a.amount)):null;
  const assigned=validation.valid?sum(capital.map(a=>a.amount)):null;
  return {...g,prepared,assigned,future:prepared===null?null:round(assigned-prepared),remaining:prepared===null?null:Math.max(0,round(g.target-prepared)),progress:safeRatio(prepared,g.target),monthlyContribution:validation.valid?sum(allocations.filter(a=>a.goalId===g.id&&a.kind==='contribution').map(a=>a.amount)):null};
 })};
}
function fireBasis(book,options={}){
 const base=A.fireBasis({...book,transactions:rowsOf(book)},options),allocations=options.allocations||[],validation=validateAllocations(book,options.goals||[],allocations,options);
 const now=options.asOf||book?.as_of||A.latestDate({transactions:rowsOf(book)}),eligibleIds=new Set(base.assets.map(r=>r.id));
 const reserved=sum(allocations.filter(a=>(a.kind||'capital')==='capital'&&a.goalId!=='fire'&&eligibleIds.has(a.assetId)&&finite(a.amount)).map(a=>a.amount));
 const unavailable=assetRows(book).map((r,i)=>({...r,id:idOf(r,i)})).filter(r=>eligibleIds.has(r.id)&&r.available_date&&(!now||r.available_date>now));
 const alreadyReserved=new Map();for(const a of allocations.filter(a=>(a.kind||'capital')==='capital'&&a.goalId!=='fire'))alreadyReserved.set(a.assetId,(alreadyReserved.get(a.assetId)||0)+(finite(a.amount)?a.amount:0));
 const locked=sum(unavailable.filter(r=>finite(r.amount)).map(r=>Math.max(0,r.amount-(alreadyReserved.get(r.id)||0))));
 const monthlyReserved=sum(allocations.filter(a=>a.kind==='contribution'&&a.goalId!=='fire'&&finite(a.amount)).map(a=>a.amount));
 return {...base,capital:validation.valid&&base.capital!==null?round(base.capital-reserved-locked):null,contribution:validation.valid&&base.contribution!==null?round(base.contribution-monthlyReserved):null,unallocatedCapital:base.capital,reservedCapital:reserved,unavailableCapital:locked,reservedMonthlyContribution:monthlyReserved,allocationValidation:validation};
}
function validateScenario(p={}){
 if(!p||typeof p!=='object'||Array.isArray(p))return {valid:false,errors:['Scenario must be an object']};
 const errors=[];
 for(const k of ['capital','contribution','expense','withdrawal','years'])if(!finite(p[k]))errors.push(k+' must be finite');
 if(p.capital<0)errors.push('capital must be nonnegative');if(p.expense<=0)errors.push('expense must be positive');
 if(p.withdrawal<=0||p.withdrawal>20)errors.push('withdrawal must be in (0,20] percent');
 if(!Number.isInteger(p.years)||p.years<1||p.years>80)errors.push('years must be an integer in [1,80]');
 const inflation=p.inflation??0;if(!finite(inflation)||inflation<=-100||inflation>100)errors.push('inflation must be in (-100,100] percent');
 if(p.ret===undefined&&p.nominalReturn===undefined)errors.push('An explicit real ret or nominalReturn assumption is required');
 for(const k of ['ret','nominalReturn'])if(p[k]!==undefined&&(!finite(p[k])||p[k]<=-100||p[k]>100))errors.push(k+' must be in (-100,100] percent');
 if(finite(p.ret)&&finite(p.nominalReturn)&&Math.abs((1+p.ret/100)*(1+inflation/100)-1-p.nominalReturn/100)>1e-9)errors.push('Real return, nominal return and inflation are inconsistent');
 const months=p.years*12,phases=p.phases||[],events=p.events||[],releases=p.releases||[],occupied=new Set();
 if(!Array.isArray(phases)||!Array.isArray(events)||!Array.isArray(releases))return {valid:false,errors:[...errors,'phases, events and releases must be arrays']};
 for(const [i,phase] of phases.entries()){
  if(!phase||typeof phase!=='object'||Array.isArray(phase)){errors.push('Invalid phase: '+i);continue;}
  const end=phase.endMonth??months;if(!Number.isInteger(phase.startMonth)||!Number.isInteger(end)||phase.startMonth<1||end<phase.startMonth||end>months){errors.push('Invalid phase range: '+i);continue;}
  for(let m=phase.startMonth;m<=end;m++){if(occupied.has(m)){errors.push('Overlapping phases: '+i);break;}occupied.add(m);}
  for(const k of ['income','expense','contribution'])if(phase[k]!==undefined&&!finite(phase[k]))errors.push('Invalid phase '+k+': '+i);
  if(phase.income<0||phase.expense<0)errors.push('Phase income and expense must be nonnegative: '+i);
  if(phase.contribution!==undefined&&(phase.income!==undefined||phase.retired))errors.push('Phase contribution and income/retirement cannot both define the cash flow: '+i);
 }
 const eventIds=new Set();for(const [i,event] of events.entries()){
  if(!event||typeof event!=='object'||Array.isArray(event)){errors.push('Invalid life event: '+i);continue;}
  if(!Number.isInteger(event.month)||event.month<1||event.month>months||!finite(event.amount)||event.valueMode&&!['real','nominal'].includes(event.valueMode))errors.push('Invalid life event: '+i);
  if(event.id){if(eventIds.has(event.id))errors.push('Duplicate life event: '+event.id);eventIds.add(event.id);}
 }
 if(p.capitalAssetIds!==undefined&&!Array.isArray(p.capitalAssetIds))errors.push('capitalAssetIds must be an array');
 const capitalIds=new Set(Array.isArray(p.capitalAssetIds)?p.capitalAssetIds:[]),releaseIds=new Set();for(const [i,r] of releases.entries()){
  if(!r||typeof r!=='object'||Array.isArray(r)){errors.push('Invalid release: '+i);continue;}
  if(!r.assetId||releaseIds.has(r.assetId)||capitalIds.has(r.assetId)||!Number.isInteger(r.month)||r.month<1||r.month>months||!finite(r.amount)||r.amount<0)errors.push('Invalid or double-counted asset release: '+i);
  releaseIds.add(r.assetId);
 }
 if(p.startDate&&!isoDate(p.startDate))errors.push('Invalid startDate');
 return {valid:errors.length===0,errors};
}
function simulateFire(p={}){
 const validation=validateScenario(p);if(!validation.valid)return {...validation,target:null,arrival:null,required:null,end:null,values:[],series:[],yearly:[]};
 const inflation=(p.inflation??0)/100,realReturn=p.ret===undefined?(1+p.nominalReturn/100)/(1+inflation)-1:p.ret/100,nominalReturn=(1+realReturn)*(1+inflation)-1;
 const rate=(1+nominalReturn)**(1/12)-1,realMonthly=(1+realReturn)**(1/12)-1,periods=p.years*12,target=p.expense*12/(p.withdrawal/100);
 let nominal=p.capital,arrival=p.capital>=target?0:null,exhaustionMonth=null;
 const series=[{month:0,year:0,nominal:p.capital,real:p.capital,nominalTarget:target,realTarget:target,contribution:0,withdrawal:0,events:0,phase:null}];
 for(let month=1;month<=periods;month++){
  const factor=(1+inflation)**(month/12),phase=(p.phases||[]).find(q=>month>=q.startMonth&&month<=(q.endMonth??periods));
  let contribution=p.contribution,expense=p.expense;
  if(phase){expense=phase.expense??expense;if(phase.retired||phase.income!==undefined)contribution=(phase.income??0)-expense;else if(phase.contribution!==undefined)contribution=phase.contribution;else if(phase.expense!==undefined)contribution=p.contribution+p.expense-expense;}
  const events=(p.events||[]).filter(e=>e.month===month),eventNominal=events.reduce((n,e)=>n+e.amount*(e.valueMode==='nominal'?1:factor),0),release=(p.releases||[]).filter(e=>e.month===month).reduce((n,e)=>n+e.amount*factor,0);
  const gain=nominal*rate;nominal+=gain+contribution*factor+eventNominal+release;
  const real=nominal/factor,realTarget=expense*12/(p.withdrawal/100);
  if(!finite(nominal)||!finite(real)||!finite(realTarget*factor))return {valid:false,errors:['Scenario exceeds finite numeric range'],target:null,arrival:null,required:null,end:null,values:[],series:[],yearly:[]};
  if(arrival===null&&real>=realTarget)arrival=month;if(exhaustionMonth===null&&nominal<0)exhaustionMonth=month;
  series.push({month,year:month/12,nominal,real,nominalTarget:realTarget*factor,realTarget,contribution:contribution*factor,realContribution:contribution,withdrawal:Math.max(0,-contribution*factor),gain,events:eventNominal,releases:release,phase:phase?.id||phase?.name||null});
  // A negative portfolio needs a debt/recovery model; do not project investment returns on debt.
  if(exhaustionMonth!==null)break;
 }
 const yearly=[];for(let year=1;year<=p.years;year++){
  const slice=series.filter(r=>r.month>12*(year-1)&&r.month<=12*year);if(!slice.length)break;const last=slice.at(-1);
  yearly.push({year,month:last.month,nominal:last.nominal,real:last.real,nominalTarget:last.nominalTarget,realTarget:last.realTarget,contribution:slice.reduce((n,r)=>n+r.contribution,0),withdrawal:slice.reduce((n,r)=>n+r.withdrawal,0),events:slice.reduce((n,r)=>n+r.events,0),releases:slice.reduce((n,r)=>n+r.releases,0),gain:slice.reduce((n,r)=>n+r.gain,0),complete:slice.length===12});
 }
 const growth=(1+realMonthly)**periods,required=(p.phases?.length||p.events?.length||p.releases?.length)?null:Math.max(0,Math.abs(realMonthly)<1e-12?(target-p.capital)/periods:(target-p.capital*growth)*realMonthly/(growth-1));
 return {...validation,id:p.id||null,name:p.name||null,target,arrival,status:exhaustionMonth!==null?'exhausted':arrival===null?'not_reached':'reached',end:series.at(-1).real,nominalEnd:series.at(-1).nominal,required,values:[p.capital,...yearly.map(r=>r.real)],series,yearly,nominalSeries:series.map(r=>({month:r.month,value:r.nominal,target:r.nominalTarget})),realSeries:series.map(r=>({month:r.month,value:r.real,target:r.realTarget})),exhaustionMonth,nominalReturn:nominalReturn*100,realReturn:realReturn*100,inflation:inflation*100,assumptions:{cashFlowTiming:'end_of_month',amountBasis:'today_money',events:'signed_one_offs',forecast:true}};
}
function compareScenarios(scenarios=[]){
 const results=scenarios.map(p=>simulateFire(p)),base=scenarios[0]||{},keys=['capital','contribution','expense','ret','nominalReturn','inflation','withdrawal','years','phases','events','releases'];
 return {results,differences:scenarios.map((p,i)=>({id:p.id||String(i),changes:keys.filter(k=>JSON.stringify(p[k])!==JSON.stringify(base[k])).map(key=>({key,baseline:base[key]??null,value:p[key]??null})),arrivalDifference:results[i].arrival!==null&&results[0]?.arrival!==null?results[i].arrival-results[0].arrival:null})),policy:'Deterministic scenarios, not forecasts or return guarantees.'};
}
const REPORT_CHARTS={cashflow:['sankey','bars','line','table'],spending:['stacked','treemap','bars','heatmap','table'],income:['stacked','bars','line','table'],assets:['treemap','bars','table'],annual:['bars','line','table']};
function validateReport(config={}){
 if(!config||typeof config!=='object'||Array.isArray(config))return {valid:false,errors:['Report configuration must be an object'],config:null};
 const errors=[];if(typeof config.name!=='string'||!config.name.trim()||config.name.length>160)errors.push('Report name is required (max 160 characters)');
 if(!Object.prototype.hasOwnProperty.call(REPORT_CHARTS,config.view))errors.push('Unsupported report view');else if(!REPORT_CHARTS[config.view].includes(config.chart))errors.push('Chart is not supported for this view');
 if(config.groupBy&&!['category','counterparty','account','month','family','institution','currency','liquidity'].includes(config.groupBy))errors.push('Unsupported grouping');
 const filters=config.filters||{};if(config.filters===null||typeof filters!=='object'||Array.isArray(filters))errors.push('Filters must be an object');
 for(const k of Object.keys(filters))if(!['start','end','month','account','category','merchant','query','mode','months'].includes(k))errors.push('Unsupported filter: '+k);
 for(const k of ['start','end'])if(filters[k]&&!isoDate(filters[k]))errors.push('Invalid '+k+' date');
 if(filters.start&&filters.end&&filters.start>filters.end)errors.push('Start date is after end date');
 if(filters.month&&!monthOK(filters.month))errors.push('Invalid month');
 if(filters.mode&&!['income','expense'].includes(filters.mode))errors.push('Invalid mode');
 if(filters.months!==undefined&&!(Number.isInteger(filters.months)&&filters.months>0&&filters.months<=1200)&&!(Array.isArray(filters.months)&&filters.months.length<=1200&&filters.months.every(monthOK)))errors.push('Invalid months range');
 for(const k of ['account','category','merchant','query'])if(filters[k]!==undefined&&typeof filters[k]!=='string')errors.push('Invalid '+k+' filter');
 if(config.metric&&!['income','expense','net','surplus','savings','refund'].includes(config.metric))errors.push('Unsupported metric');
 if(config.dimension&&!['family','institution','currency','liquidity'].includes(config.dimension))errors.push('Unsupported asset dimension');
 if(config.year!==undefined&&(!Number.isInteger(config.year)||config.year<1000||config.year>9999))errors.push('Invalid year');
 if(config.asOf&&!isoDate(config.asOf))errors.push('Invalid asOf date');
 const allowed=new Set(['id','name','view','chart','groupBy','filters','metric','dimension','year','asOf']);for(const key of Object.keys(config))if(!allowed.has(key))errors.push('Unsupported report field: '+key);
 return {valid:errors.length===0,errors,config:errors.length?null:JSON.parse(JSON.stringify(config))};
}
function runReport(book,config){
 const validation=validateReport(config);if(!validation.valid)return {...validation,result:null};
 const options={...config.filters,metric:config.metric,year:config.year,asOf:config.asOf};
 const result=config.view==='assets'?assets(book,{dimension:config.dimension||config.groupBy}):config.view==='annual'?yearComparison(book,options):analyze(book,{...options,mode:config.view==='income'?'income':options.mode||'expense'});
 return {...validation,result};
}
// A comparison bridge is arithmetic, not an Agent-authored explanation or forecast.
/** Calendar-month review. The caller supplies a local calendar date explicitly.
 * An ended month is not a claim that every statement has been collected. */
function consumptionTimeline(book,{start,end,filters={}}={}){
 if(!isoDate(start)||!isoDate(end)||start>end)return [];
 const selected=A.select(rowsOf(book),{...filters,month:undefined,start,end,mode:'expense'});
 const observed=new Set(rowsOf(book).filter(r=>isoDate(r.date)).map(r=>r.date.slice(0,7)));
 const points=[];const cursor=new Date(start+'T00:00:00Z');
 while(cursor.toISOString().slice(0,10)<=end){
  const date=cursor.toISOString().slice(0,10),months=monthRange(start.slice(0,7),date.slice(0,7));
  const subset=selected.filter(r=>r.date<=date),known=months.every(m=>observed.has(m));
  const amount=known?A.amount(subset,'expense'):null;
  points.push({date,value:amount===0?0:amount,transactionIds:txIds(subset)});
  cursor.setUTCDate(cursor.getUTCDate()+1);
 }
 return points;
}
function monthlyReview(book,{today,month='',window=12}={}){
 if(!isoDate(today))throw new TypeError('monthlyReview requires today as YYYY-MM-DD');
 const defaultMonth=A.monthShift(today.slice(0,7),-1),selected=monthOK(month)&&month<=defaultMonth?month:defaultMonth,prior=A.monthShift(selected,-1);
 const range={month:selected,start:selected+'-01',end:endOf(selected)},previousRange={month:prior,start:prior+'-01',end:endOf(prior)};
 const dated=rowsOf(book).filter(r=>isoDate(r.date)),latest=A.latestDate({transactions:dated});
 const sourceCoverageUnknown=Boolean(book.collection || book.cashflow_coverage === 'unverified');
 const dataAsOf=sourceCoverageUnknown?latest||null:[book.as_of,latest].filter(isoDate).sort().at(-1)||null;
 const rows=A.select(dated,range),priorRows=A.select(dated,previousRange),raw=A.totals(rows),prevRaw=A.totals(priorRows);
 const hasRecords=rows.length>0,hasPrevious=priorRows.length>0,lagging=!dataAsOf||dataAsOf<range.end;
 const blank=t=>({...t,income:null,expense:null,refund:null,net:null,surplus:null,savings:null});
 const totals=hasRecords?raw:blank(raw),previous=hasPrevious?prevRaw:blank(prevRaw),valuedCosts=finite(totals.net)&&finite(previous.net),comparisonAvailable=hasRecords&&hasPrevious&&!lagging&&valuedCosts&&!sourceCoverageUnknown;
 const comparisonReason=!hasRecords?'missing_month':!hasPrevious?'missing_previous':sourceCoverageUnknown?'source_coverage_unverified':lagging?'data_before_month_end':!valuedCosts?'unvalued':null;
 const first=dated.map(r=>r.date.slice(0,7)).filter(m=>m<=selected).sort()[0],count=[6,12].includes(Number(window))?Number(window):12;
 const windowStart=window==='all'?(first||selected):A.monthShift(selected,1-count),months=monthRange(windowStart,selected),windowRange={start:windowStart+'-01',end:range.end};
 const history=analyze(book,{...windowRange,months});
 const daily=(period,rs)=>Array.from({length:monthDays(period.month)},(_,i)=>{
  const day=i+1,date=period.month+'-'+String(day).padStart(2,'0'),withinData=!!dataAsOf&&date<=dataAsOf;
  const known=rs.length>0&&withinData,subset=A.select(rs,{end:date,mode:'expense'});
  return {day,date,value:known?A.round(A.amount(subset,'expense')):null,count:subset.length,transactionIds:known?txIds(subset):[]};
 });
 const contributors=hasRecords&&hasPrevious?{category:A.contributors(rows,priorRows,'category','expense'),merchant:A.contributors(rows,priorRows,'counterparty','expense')}:{category:[],merchant:[]};
 const comparableCash=comparisonAvailable&&[totals.income,previous.income].every(finite);
 return {today,defaultMonth,month:selected,focusMonth:selected,isDefault:selected===defaultMonth,range,previousRange,windowRange,months,dataAsOf,lagging,hasRecords,hasPrevious,
  rows,totals,previous,coverage:{...history.coverage,...(sourceCoverageUnknown?{complete:false,sourceCoverage:'unverified'}:{}),unvalued:raw.unvalued,unknown:raw.unknown},
  income:A.grouping(rows,'counterparty','income').sort((a,b)=>(b.value??-Infinity)-(a.value??-Infinity)),expense:A.grouping(rows,'category','expense').sort((a,b)=>Math.abs(b.value??0)-Math.abs(a.value??0)),
  incomeCount:rows.filter(r=>r.type==='income').length,expenseCount:rows.filter(r=>['expense','refund'].includes(r.type)).length,
  daily:{current:daily(range,rows),previous:daily(previousRange,priorRows)},trend:history.cumulative,matrix:history.heatmap,incomeHistory:A.matrix(history.rows,months,'income','counterparty',{},history.coverage.recordedMonths),
  comparisonAvailable,comparisonReason,comparison:{periods:{current:range,previous:previousRange,partial:false},previousAvailable:comparisonAvailable,current:totals,previous,contributors},
  expenseChange:comparisonAvailable?round(totals.net-previous.net):null,expenseChangePercent:comparisonAvailable&&previous.net>0?safeRatio(totals.net-previous.net,previous.net):null,
  incomeChange:comparableCash?round(totals.income-previous.income):null,costEffect:comparableCash?round(previous.net-totals.net):null,surplusChange:comparableCash?round(totals.surplus-previous.surplus):null,
  transactionIds:txIds(rows),selectableMonths:monthRange(first&&first<defaultMonth?first:A.monthShift(defaultMonth,-11),defaultMonth),
  policy:'Calendar periods are ended; amounts describe recorded activity, not guaranteed statement completeness.'};
}
/** Overview exploration has its own explicit range, independent of other page filters.
 * Empty income records are distinct from known income totals; gaps remain visible. */
function overviewAnalysis(book,{window=12,month=''}={}){
 const dated=rowsOf(book).filter(r=>isoDate(r.date)),latest=A.latestDate({transactions:dated}),first=dated.map(r=>r.date.slice(0,7)).sort()[0];
 if(!latest)return {range:{start:null,end:null},windowRange:{start:null,end:null},months:[],focusMonth:'',rows:[],totals:A.totals([]),income:[],expense:[],trend:[],matrix:A.matrix([],[]),comparison:null,comparisonAvailable:false,comparisonReason:'empty',comparableMonths:[],coverage:{missingMonths:[],complete:false},incomeCount:0,expenseCount:0,transactionIds:[]};
 const last=latest.slice(0,7),count=[6,12].includes(Number(window))?Number(window):12;
 const startMonth=window==='all'?first:[first,A.monthShift(last,1-count)].sort().at(-1),months=monthRange(startMonth,last),focusMonth=months.includes(month)?month:'';
 const windowRange={start:startMonth+'-01',end:latest},range=focusMonth?{start:focusMonth+'-01',end:focusMonth===last?latest:endOf(focusMonth)}:windowRange;
 const all=analyze(book,{...windowRange,months}),selected=focusMonth?analyze(book,{...range,months:[focusMonth]}):all;
 const reports=months.map(m=>A.report(book,{month:m,mode:'expense'})),comparison=reports.find(r=>r.month===focusMonth)||null,comparable=r=>!!r?.previousAvailable&&finite(r.current.net)&&finite(r.previous?.net);
 const comparisonReason=!focusMonth?'select_month':comparison?.periods?.partial?'partial_month':!comparison?.previousAvailable?'missing_month':!comparable(comparison)?'unvalued':null;
 return {range,windowRange,months,focusMonth,rows:selected.rows,totals:selected.totals,coverage:selected.coverage,
  income:A.grouping(selected.rows,'counterparty','income').sort((a,b)=>(b.value??-Infinity)-(a.value??-Infinity)),
  expense:A.grouping(selected.rows,'category','expense').sort((a,b)=>Math.abs(b.value??0)-Math.abs(a.value??0)),
  incomeCount:selected.rows.filter(r=>r.type==='income').length,expenseCount:selected.rows.filter(r=>['expense','refund'].includes(r.type)).length,
  trend:all.cumulative,matrix:all.heatmap,comparison,comparisonAvailable:comparable(comparison),comparisonReason,comparableMonths:reports.filter(comparable).map(r=>r.month),transactionIds:txIds(selected.rows)};
}
/** Net-worth history keeps every dated row, observed or estimated. `basis` is carried through
 * (observed | backcast | forward | scenario | mixed_snapshot …) and `estimated` flags non-observed rows for styling. */
function wealthHistory(book){return (book.asset_history||[]).filter(r=>isoDate(r.date)).map(r=>({...r,basis:r.basis||'observed',estimated:!!r.basis&&r.basis!=='observed'})).sort((a,b)=>a.date.localeCompare(b.date));}
function accumulationDrivers(book,options={}){
 const report=A.report(book,{...options,mode:'expense'}),current=report.current,previous=report.previous;
 const comparable=report.previousAvailable&&previous&&[current.income,current.net,previous.income,previous.net].every(finite);
 const incomeChange=comparable?round(current.income-previous.income):null,costEffect=comparable?round(previous.net-current.net):null;
 return {periods:report.periods,comparable:!!comparable,current,previous,incomeChange,costEffect,surplusChange:comparable?round(incomeChange+costEffect):null,
  incomeSources:report.periods&&report.previousAvailable?A.contributors(A.select(rowsOf(book),{...report.filters,...report.periods.current}),A.select(rowsOf(book),{...report.filters,...report.periods.previous}),'counterparty','income'):[],
  costCategories:report.contributors.category};
}
function incomeContinuity(book,{start,end,...filters}={}){
 const all=rowsOf(book),observed=[...new Set(all.map(r=>r.date?.slice(0,7)).filter(monthOK))].sort(),first=start?.slice(0,7)||observed[0],last=end?.slice(0,7)||observed.at(-1);
 const months=first&&last?monthRange(first,last):[],missing=months.filter(m=>!observed.includes(m));
 const rows=A.select(all,{...filters,start,end,mode:'income'});
 return {months,recordedMonths:months.filter(m=>observed.includes(m)),missing,sources:A.grouping(rows,'counterparty','income').map(g=>{
  const source=rows.filter(r=>String(r.counterparty??'unknown')===g.key),activeMonths=[...new Set(source.filter(r=>isoDate(r.date)).map(r=>r.date.slice(0,7)))].sort(),undated=source.filter(r=>!isoDate(r.date)).length;
  return {...g,activeMonths,undated,recordedCount:activeMonths.length,totalMonths:months.length,coverage:missing.length||undated?null:safeRatio(activeMonths.length,months.length)};
 }).sort((a,b)=>(b.value??-Infinity)-(a.value??-Infinity))};
}
function balanceBridge(book,{start,end}={}){
 // Uses every net-worth row (observed or estimated); estimated endpoints are flagged, not dropped.
 const points=wealthHistory(book).filter(r=>finite(r.net_assets)),lastTx=rowsOf(book).map(r=>r.date).filter(isoDate).sort().at(-1);
 const inRange=points.filter(r=>!lastTx||r.date<=lastTx);
 const first=start?points.find(r=>r.date===start):inRange[0],last=end?points.find(r=>r.date===end):inRange.at(-1);
 if(!first||!last||first.date>=last.date)return {available:false,reason:'observations',start:first?.date||null,end:last?.date||null};
 if([first,last].some(p=>new Set(points.filter(r=>r.date===p.date).map(r=>r.net_assets)).size>1))return {available:false,reason:'conflicting-observations',start:first.date,end:last.date};
 // Balances are treated as end-of-day records: exclude the opening date.
 const from=new Date(first.date+'T00:00:00Z');from.setUTCDate(from.getUTCDate()+1);const range={start:from.toISOString().slice(0,10),end:last.date};
 const rows=A.select(rowsOf(book),range),cash=A.totals(rows),months=monthRange(range.start.slice(0,7),range.end.slice(0,7)),recorded=new Set(rowsOf(book).map(r=>r.date?.slice(0,7))),missing=months.filter(m=>!recorded.has(m));
 const change=round(last.net_assets-first.net_assets),usable=finite(cash.surplus);
 return {available:usable,reason:!usable?'valuation':null,start:first.date,end:last.date,range,opening:first.net_assets,closing:last.net_assets,openingBasis:first.basis,closingBasis:last.basis,estimated:first.estimated||last.estimated,change,cashSurplus:usable?cash.surplus:null,unreconciled:usable?round(change-cash.surplus):null,unknownCount:cash.unknown,missing,transactionIds:txIds(rows)};
}
// Per-asset history uses dated source balances only, never aggregate wealth or cash flows.
function assetDetail(book,id,options={}){
 const current=assets(book).rows.find(r=>r.id===id),byDate=new Map();
 if(!current)return {current:null,history:[],change:null,percent:null,transactions:[]};
 const sources=[...(Array.isArray(book.assets)?book.assets:[]),current];
 for(const r of sources){if(idOf(r)!==id)continue;const date=r.valuation_date||r.snapshot_date||r.observed_date;if(!isoDate(date)||(options.start&&date<options.start)||(options.end&&date>options.end))continue;
 const estimated=r.estimated===true||r.valuation_type==='estimated';if(options.observedOnly&&estimated)continue;
 const point={date,value:finite(r.amount)?r.amount:null,estimated};
 if(byDate.has(date)&&byDate.get(date).value!==point.value){byDate.set(date,{date,value:null,estimated,conflict:true});continue;}byDate.set(date,point);
 }
 const history=[...byDate.values()].sort((a,b)=>a.date.localeCompare(b.date)),first=history[0],last=history.at(-1),change=history.length>1&&history.every(p=>finite(p.value))?round(last.value-first.value):null;
 const account=current.account||current.account_id;
 return {current,history,change,percent:finite(change)&&first.value!==0?change/Math.abs(first.value)*100:null,transactions:account?rowsOf(book).filter(r=>(r.account||r.account_id)===account&&(!options.start||r.date>=options.start)&&(!options.end||r.date<=options.end)):[]};
}
// Planning adjustments never change actual consumption, period coverage or source IDs.
function planningCosts(book,{excluded=[]}={}){
 const basis=A.fireBasis(book),months=basis.months.map(m=>m.month),ids=new Set(excluded);
 const rows=rowsOf(book).filter(r=>months.includes(r.date?.slice(0,7))&&['expense','refund'].includes(r.type));
 const adjusted=rows.filter(r=>!ids.has(r.transaction_id)),actualTotals=A.totals(rows),totals=A.totals(adjusted);
 const matrix=A.matrix(adjusted,months,'expense','category',{},book.months||months);
 const period=months.at(-1),prior=period?A.monthShift(period,-1):null,previousAvailable=prior&&months.includes(prior);
 const groups=(field)=>A.grouping(adjusted,field,'expense').sort((a,b)=>(b.value??-Infinity)-(a.value??-Infinity));
 const changes=previousAvailable?A.contributors(A.select(adjusted,{month:period}),A.select(adjusted,{month:prior}),'category','expense'):[];
 return {months,rows,adjusted,actualTotals,totals,matrix,categories:groups('category'),merchants:groups('counterparty'),changes,period,prior,previousAvailable};
}
// Calendar and category/merchant explorer share the posted expense/refund membership.
function costExplorer(book,filters={},selection={}){
 const field=['category','counterparty','account'].includes(selection.dimension)?selection.dimension:'category',filterField={category:'category',counterparty:'merchant',account:'account'}[field];
 const actual=billRecords(book,filters);
 const chosen=selection.key?A.select(actual.rows,{[filterField]:selection.key}):actual.rows;
 const end=filters.end||filters.month&&filters.month+'-31'||A.latestDate(book),endMonth=end?.slice(0,7),months=endMonth?monthRange(A.monthShift(endMonth,-11),endMonth):[];
 const historyFilters={...filters};delete historyFilters.month;delete historyFilters.start;delete historyFilters.end;
 if(selection.key)historyFilters[filterField]=selection.key;
 const historic=billRecords(book,historyFilters).rows,matrix=A.matrix(historic,months,'expense',field,{},book.months);
 const complete=matrix.columns.filter(c=>c.month<A.latestDate(book)?.slice(0,7)&&book.months.includes(c.month));
 return {actual,rows:chosen,totals:A.totals(chosen),groups:A.grouping(actual.rows,field,'expense').sort((a,b)=>(b.value??-Infinity)-(a.value??-Infinity)),history:matrix.columns,average:complete.length&&complete.every(c=>finite(c.value))?round(nullableSum(complete.map(c=>c.value))/complete.length):null,sampleMonths:complete.length,byDate:A.grouping(chosen,'date','expense').sort((a,b)=>a.key.localeCompare(b.key))};
}

return {planningCosts,consumptionTimeline,assetDetail,costExplorer,billRecords,monthlyReview,overviewAnalysis,wealthHistory,accumulationDrivers,incomeContinuity,balanceBridge,analyze,stackData,cashflowSankey,changeContribution,yearComparison,assets,recurringCandidates,upcoming,validateAllocations,goalProgress,fireBasis,validateScenario,simulateFire,compareScenarios,validateReport,runReport,monthRange,safeRatio,version:'1.0.0'};
});
