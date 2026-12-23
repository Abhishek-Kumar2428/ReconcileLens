// A reproducible *synthetic* comparison of active query ordering vs a fixed order.
// The answer oracle returns the known synthetic target's field. No empirical calibration claim.
const E=require('./engine.js');
const fixed=['reference','po','branch','bankRef'];
const costs={reference:1,po:3,branch:2,bankRef:5};
const cases=[];
const patterns=[
  [0,0,0], [0,0,1], [0,1,0], [0,1,1], [0,1,2]
];
for(let i=0;i<24;i++) {
  const target=i%3; const invoice={id:'SYN-'+i,vendor:'Demo Vendor',amount:11800,currency:'INR',date:'2026-12-10'};
  const p=patterns[(i*3+1)%patterns.length], q=patterns[(i*2+2)%patterns.length], r=patterns[(i+3)%patterns.length];
  const candidates=Array.from({length:3},(_,j)=>({id:'PAY-'+j,vendor:invoice.vendor,amount:invoice.amount,currency:invoice.currency,date:invoice.date,reference:'REF-'+p[j],po:'PO-'+q[j],branch:'BR-'+r[j],bankRef:'UTR-'+j}));
  cases.push({invoice,candidates,target:candidates[target]});
}
function run(c,policy) {
  const doc={...c.invoice};let spent=0,asked=0;
  for(;;) {
    const a=E.analyze(doc,c.candidates,costs);
    if(a.status==='Strong candidate — verify') return {correct:a.rows[0].id===c.target.id,resolved:true,spent,asked};
    let key=policy==='adaptive'?a.questions.find(q=>q.gain>1e-8)?.key:fixed.find(k=>!Object.hasOwn(doc,k));
    if(!key) return {correct:false,resolved:false,spent,asked};
    spent+=costs[key];asked++;doc[key]=c.target[key];
  }
}
const results={};
for(const policy of ['adaptive','fixed']) {
  const all=cases.map(c=>run(c,policy));
  results[policy]={cases:all.length,correctStrong:all.filter(x=>x.resolved&&x.correct).length,wrongStrong:all.filter(x=>x.resolved&&!x.correct).length,unresolved:all.filter(x=>!x.resolved).length,totalEffort:all.reduce((s,x)=>s+x.spent,0),totalQuestions:all.reduce((s,x)=>s+x.asked,0)};
}
console.log(JSON.stringify(results,null,2));
if(results.adaptive.wrongStrong||results.fixed.wrongStrong) process.exitCode=1;
