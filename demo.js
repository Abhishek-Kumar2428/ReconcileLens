const DEMO_CASES=[
 {title:'Two payments, one invoice',notes:'Identical amounts and vendor; a low-effort invoice reference is decisive.',invoice:{id:'INV-2407',vendor:'Sundar Industrial Supplies',amount:118000,currency:'INR',date:'2026-12-11'},candidates:[
  {id:'PAY-901',vendor:'Sundar Industrial Supplies',amount:118000,currency:'INR',date:'2026-12-12',reference:'SI-7882',po:'PO-311',bankRef:'UTR-772001',branch:'Noida'},
  {id:'PAY-902',vendor:'Sundar Industrial Supplies',amount:118000,currency:'INR',date:'2026-12-12',reference:'SI-7883',po:'PO-312',bankRef:'UTR-772002',branch:'Noida'},
  {id:'PAY-903',vendor:'Sundar Industrial Supplies',amount:118000,currency:'INR',date:'2026-12-26',reference:'SI-7884',po:'PO-313',bankRef:'UTR-772003',branch:'Pune'}
 ]},
 {title:'Same purchase order, split delivery',notes:'The PO repeats across leading candidates. Bank reference is valuable; invoice reference and branch are unhelpful.',invoice:{id:'INV-2408',vendor:'Mira Components',amount:47200,currency:'INR',date:'2026-12-16'},candidates:[
  {id:'PAY-911',vendor:'Mira Components',amount:47200,currency:'INR',date:'2026-12-16',reference:'MC-0121',po:'PO-997',bankRef:'UTR-880011',branch:'Delhi'},
  {id:'PAY-912',vendor:'Mira Components',amount:47200,currency:'INR',date:'2026-12-16',reference:'MC-0121',po:'PO-997',bankRef:'UTR-880012',branch:'Delhi'},
  {id:'PAY-913',vendor:'Mira Components',amount:47200,currency:'INR',date:'2026-12-16',reference:'MC-0121',po:'PO-997',bankRef:'UTR-880013',branch:'Delhi'}
 ]},
 {title:'Wrong amount despite matching reference',notes:'External references agree but the gross amount conflicts. Hard-veto prevents a false green status.',invoice:{id:'INV-2409',vendor:'Aster Logistics',amount:59000,currency:'INR',date:'2026-12-09',reference:'AL-188'},candidates:[
  {id:'PAY-921',vendor:'Aster Logistics',amount:66000,currency:'INR',date:'2026-12-09',reference:'AL-188',po:'PO-513',bankRef:'UTR-104991',branch:'Gurugram'},
  {id:'PAY-922',vendor:'Aster Logistics',amount:59000,currency:'INR',date:'2026-12-20',reference:'AL-987',po:'PO-599',bankRef:'UTR-104992',branch:'Pune'}
 ]}
];
