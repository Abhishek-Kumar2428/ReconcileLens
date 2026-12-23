/* Evidence-first candidate matching and active clarification. No external API. */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.EvidenceEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  const missing = v => v === undefined || v === null || v === '';
  const normal = v => String(v).trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  const dateDiff = (a,b) => Math.abs(Date.parse(a) - Date.parse(b)) / 86400000;
  const pct = (a,b) => Math.abs(a - b) / Math.max(Math.abs(a), 1);
  const featureDefs = [
    {key:'vendor', label:'Vendor', weight:2.8, compare:(a,b)=>normal(a)===normal(b) ? 1 : -1},
    {key:'amount', label:'Gross amount', weight:3, compare:(a,b)=>pct(a,b)<=.001 ? 1 : pct(a,b)<=.02 ? .25 : -1},
    {key:'currency', label:'Currency', weight:2, compare:(a,b)=>normal(a)===normal(b) ? 1 : -1},
    {key:'date', label:'Document date', weight:.8, compare:(a,b)=>dateDiff(a,b)<=3 ? 1 : dateDiff(a,b)<=14 ? .3 : -1},
    {key:'reference', label:'External reference', weight:3.6, compare:(a,b)=>normal(a)===normal(b) ? 1 : -1},
    {key:'po', label:'Purchase order ID', weight:3.5, compare:(a,b)=>normal(a)===normal(b) ? 1 : -1},
    {key:'bankRef', label:'Bank/payment reference', weight:4, compare:(a,b)=>normal(a)===normal(b) ? 1 : -1},
    {key:'branch', label:'Business branch', weight:1.7, compare:(a,b)=>normal(a)===normal(b) ? 1 : -1}
  ];
  const queryDefs = [
    {key:'reference', label:'Invoice reference', cost:1, source:'Accounts payable clerk / remittance advice'},
    {key:'po', label:'PO ID', cost:3, source:'Procurement records'},
    {key:'bankRef', label:'Bank UTR / payment reference', cost:5, source:'Bank statement or payment export'},
    {key:'branch', label:'Business branch', cost:2, source:'Internal cost centre register'}
  ];
  function score(invoice, candidate) {
    const trail = featureDefs.map(f => {
      const a=invoice[f.key], b=candidate[f.key];
      const value=missing(a)||missing(b) ? 0 : f.compare(a,b);
      return {...f,compare:undefined,invoice: missing(a)?null:a,candidate:missing(b)?null:b,
        value,contribution:f.weight*value,status:missing(a)||missing(b)?'unknown':value===1?'match':value>0?'near match':'conflict'};
    });
    return {id:candidate.id, candidate, score:trail.reduce((x,f)=>x+f.contribution,0), trail};
  }
  function softmax(scores) {
    if (!scores.length) return [];
    const max=Math.max(...scores), exps=scores.map(s=>Math.exp(s-max)), total=exps.reduce((a,b)=>a+b,0);
    return exps.map(x=>x/total);
  }
  function entropy(ps) { return ps.reduce((h,p)=>p>0?h-p*Math.log2(p):h,0); }
  // An explicit background/no-match hypothesis keeps an out-of-set possibility in the distribution.
  function posterior(invoice,candidates) {
    const rows=candidates.map(c=>score(invoice,c));
    rows.push({id:'NO_MATCH', candidate:null,score:0,trail:[]});
    const ps=softmax(rows.map(r=>r.score));
    return rows.map((r,i)=>({...r,probability:ps[i]})).sort((a,b)=>b.probability-a.probability||a.id.localeCompare(b.id));
  }
  // Likelihood model: 98% correct answer for populated identifying fields; 2% noise distributed across
  // competing values/other. Unknown field and no-match hypotheses use a uniform distribution.
  function queryDistribution(rows,key) {
    const values=[...new Map(rows.filter(r=>r.candidate&&!missing(r.candidate[key])).map(r=>[normal(r.candidate[key]),String(r.candidate[key])])).values()];
    values.sort((a,b)=>a.localeCompare(b)); values.push('OTHER / not listed');
    if (values.length<2) return null;
    const k=values.length;
    const likelihood=rows.map(r=>{
      const v=r.candidate?.[key];
      if (missing(v)) return values.map(()=>1/k);
      return values.map(x=>x!=='OTHER / not listed' && normal(x)===normal(v) ? .98 : .02/(k-1));
    });
    const branches=values.map((answer,j)=>{
      const p=rows.reduce((s,r,i)=>s+r.probability*likelihood[i][j],0);
      const beliefs=rows.map((r,i)=>({id:r.id,probability:p?r.probability*likelihood[i][j]/p:0})).sort((a,b)=>b.probability-a.probability||a.id.localeCompare(b.id));
      return {answer,p,beliefs,entropy:entropy(beliefs.map(x=>x.probability)),leader:beliefs[0]};
    });
    return {key,branches, expectedEntropy:branches.reduce((s,b)=>s+b.p*b.entropy,0)};
  }
  function rankQuestions(invoice,rows,costs={}) {
    const h=entropy(rows.map(r=>r.probability));
    return queryDefs.filter(q=>missing(invoice[q.key])).map(q=>{
      const d=queryDistribution(rows,q.key); if (!d) return null;
      const cost=Number(costs[q.key]??q.cost);
      if (!Number.isFinite(cost)||cost<=0) throw Error('Evidence effort must be positive.');
      const gain=Math.max(0,h-d.expectedEntropy);
      const resolvable=d.branches.reduce((s,b)=>s+(b.leader.id!=='NO_MATCH'&&b.leader.probability>=.9?b.p:0),0);
      return {...q,...d,cost,gain,utility:gain/cost,resolvable,currentEntropy:h};
    }).filter(Boolean).sort((a,b)=>b.utility-a.utility||a.key.localeCompare(b.key));
  }
  // Hard veto: material conflicts never mark as strong merely because other fields score highly.
  function status(row) {
    if (!row || row.id==='NO_MATCH') return 'No reliable match';
    const critical=row.trail.some(t=>['vendor','amount','currency','reference','po','bankRef'].includes(t.key)&&t.status==='conflict');
    if (critical) return 'Conflict — review';
    return row.probability>=.9?'Strong candidate — verify':'Needs evidence';
  }
  function analyze(invoice,candidates,costs={}) {
    const rows=posterior(invoice,candidates);
    const currentEntropy=entropy(rows.map(r=>r.probability));
    return {rows, currentEntropy, status:status(rows[0]), questions:rankQuestions(invoice,rows,costs)};
  }
  function validateCase(raw) {
    if (!raw||typeof raw!=='object'||Array.isArray(raw)) throw Error('Expected a case object.');
    if (!raw.invoice||typeof raw.invoice!=='object'||Array.isArray(raw.invoice)) throw Error('Missing invoice object.');
    if (!Array.isArray(raw.candidates)||!raw.candidates.length||raw.candidates.length>30) throw Error('Provide 1–30 candidate records.');
    const checks=o=>{
      if (!o||typeof o!=='object'||typeof o.id!=='string'||!o.id.trim()||o.id==='NO_MATCH') throw Error('Each record needs a unique nonempty string id other than NO_MATCH.');
      featureDefs.forEach(f=>{
        const v=o[f.key]; if(missing(v)) return;
        if(f.key==='amount'){
          if(typeof v!=='number'||!Number.isFinite(v)||v<=0) throw Error('Amount must be a positive number.');
        } else if(typeof v!=='string'||v.length>300) throw Error(f.label+' must be a string of up to 300 characters.');
        if(f.key==='date'&&!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw Error('Date format must be YYYY-MM-DD.');
        if(f.key==='date'&&!Number.isFinite(Date.parse(v))) throw Error('Invalid date.');
      });
      return Object.fromEntries([['id',o.id],...featureDefs.filter(f=>!missing(o[f.key])).map(f=>[f.key,o[f.key]])]);
    };
    const invoice=checks(raw.invoice);
    if(missing(invoice.vendor)||missing(invoice.amount)||missing(invoice.currency)) throw Error('Invoice vendor, amount and currency are required.');
    const candidates=raw.candidates.map(checks);
    if(new Set(candidates.map(c=>c.id)).size!==candidates.length) throw Error('Candidate IDs must be unique.');
    return {title:typeof raw.title==='string'?raw.title.slice(0,160):'Imported case',invoice,candidates};
  }
  return {featureDefs,queryDefs,score,softmax,entropy,posterior,queryDistribution,rankQuestions,status,analyze,validateCase};
});
