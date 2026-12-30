/* ===== Late-payment penalty notice (PDF, ready for WhatsApp) ===== */
(function(){
let _jp=null;
const BANK0={bankName:'Emirates Islamic Bank',accName:'Thani Rashed Essa',accNo:'3707661081002',iban:'AE460340003707661081002'};
window.landlordBank=()=>Object.assign({},BANK0,(D&&D.settings&&D.settings.landlordBank)||{});
window.loadJsPdf=loadJsPdf;
function loadJsPdf(){if(window.jspdf)return Promise.resolve();return _jp||(_jp=new Promise((ok,no)=>{const s=document.createElement('script');s.src=window.JSPDF_SRC||'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';s.onload=ok;s.onerror=()=>{_jp=null;no(new Error('PDF library could not load (offline?)'))};document.head.appendChild(s)}))}
const longDate=s=>{const [y,m,d]=s.split('-');return ['January','February','March','April','May','June','July','August','September','October','November','December'][+m-1]+' '+(+d)+', '+y};
const findInst=(tid,no)=>{const x=CC.ten[tid];return x&&x.insts.find(i=>String(i.no)===String(no))};
const waNum=m=>{let n=String(m||'').replace(/[^\d]/g,'');if(n.startsWith('00'))n=n.slice(2);else if(n.startsWith('0'))n='971'+n.slice(1);return n};

actions.penaltyNotice=d=>{
  const t=tenById(d.t),i=findInst(d.t,d.n);if(!t||!i)return;
  const S=D.settings,late=i.done?(i.paidOn?daysBetween(i.due,i.paidOn):0):Math.max(0,daysBetween(i.due,TODAY)),prev=(t.notices||[]).filter(n=>n.no==i.no);
  modal({small:1,title:'Late payment notice',body:`<form data-form="notice"><input type="hidden" name="t" value="${t.id}"><input type="hidden" name="n" value="${i.no}">
   <p><b>${esc(t.tenant)}</b> · ${esc(bshort(t.building))} ${esc(t.units.join('+'))}<br><span class="muted">Cheque ${esc(i.cheque?.no||'#'+i.no)} · due ${fd(i.due)} · ${i.done?'paid '+(i.paidOn?fd(i.paidOn):'late'):'<b class="bad">unpaid, '+late+' days late</b>'}</span></p>
   <label>Penalty amount to put on the notice (AED)<input type="number" step="0.01" min="0" name="fine" value="${S.penalty||''}" required autofocus></label>
   <label>Cheque due date on the notice (change if the cheque was dated earlier)<input type="date" name="due" value="${i.due}"></label>
   <div class="fg"><label>Notice date<input type="date" name="date" value="${TODAY}"></label><label>Pay within (days)<input type="number" name="days" value="7" min="1"></label></div>
   ${prev.length?`<div class="note amber">A notice was already made for this cheque on ${fd(prev[prev.length-1].date)}.</div>`:''}
   <div class="row end" style="margin-top:12px"><button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary">Create PDF</button></div></form>`})};

actions.noticePick=d=>{const x=CC.ten[d.t],t=tenById(d.t);if(!x||!t)return;
  modal({small:1,title:'Late payment notice',body:`<p class="muted">Choose the cheque the notice is for.</p><div style="display:grid;gap:8px">${x.insts.map(i=>`<button class="btn" data-act="penaltyNotice" data-t="${t.id}" data-n="${i.no}">#${i.no} · due ${fd(i.due)} · ${aed(i.amount)} · ${i.done?'paid':(i.due<TODAY?'<b class="bad">overdue</b>':'upcoming')}</button>`).join('')}</div>`})};
forms.notice=async f=>{
  const t=tenById(f.get('t')),i0=findInst(f.get('t'),f.get('n')),i=i0&&Object.assign({},i0,{due:f.get('due')||i0.due}),fine=+f.get('fine')||0,date=f.get('date')||TODAY,days=+f.get('days')||7;
  try{
    await loadJsPdf();const blob=await buildNotice({t,i,fine,date,days});
    (t.notices=t.notices||[]).push({date,no:i.no,fine,cheque:i.cheque?.no||''});save();
    const name=`Late-payment-notice_${bshort(t.building)}-${t.units.join('+')}_${date}.pdf`.replace(/\s+/g,'');
    window._notice={blob,name,t,fine};const url=URL.createObjectURL(blob);
    modal({wide:1,title:'Notice ready',body:`<div class="split"><iframe src="${url}"></iframe><div><p class="muted">Stamped and dated. Send it straight to the tenant:</p><div class="dact"><button class="btn primary" data-act="noticeShare">Send on WhatsApp</button><a class="btn" href="${url}" download="${esc(name)}">Download PDF</a><a class="btn" href="${url}" target="_blank">Open full size</a></div><p class="hint">${t.mobile?'Tenant mobile: '+esc(t.mobile):'No mobile number saved for this tenant – choose the chat in WhatsApp.'}<br>On a phone this opens the share sheet with the PDF attached. On a computer the PDF downloads and WhatsApp Web opens so you can attach it.</p></div></div>`});
  }catch(e){toast(e.message||'Could not create the notice','err')}
};
actions.noticeShare=async()=>{const n=window._notice;if(!n)return;
  const file=new File([n.blob],n.name,{type:'application/pdf'});
  try{if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:'Late payment notice',text:'Late payment notice – '+n.t.tenant});return}}catch(e){if(e&&e.name==='AbortError')return}
  const a=document.createElement('a');a.href=URL.createObjectURL(n.blob);a.download=n.name;a.click();
  const num=waNum(n.t.mobile);window.open('https://wa.me/'+(num||'')+'?text='+encodeURIComponent('Dear '+n.t.tenant+', please find attached the late payment notice. Kindly settle the fine and any outstanding rent within the period stated.'),'_blank');
  toast('PDF downloaded – attach it in the WhatsApp chat','ok')};

async function buildNotice({t,i,fine,date,days}){
  const {jsPDF}=window.jspdf,doc=new jsPDF({unit:'pt',format:'a4'}),W=doc.internal.pageSize.getWidth(),H=doc.internal.pageSize.getHeight(),M=52,CW=W-2*M,A=window.NOTICE_ASSETS;
  const INK=[22,32,46],SL=[15,42,58],RED=[190,24,24],MUT=[100,110,122],ORG=[233,104,52];
  const flat=`Flat ${t.units.join('+')||'?'}, ${bname(t.building)}`,paid=i.done,due=addDays(date,days),unpaid=paid?0:i.bal,fm=n=>'AED '+money(n,n%1?2:0);
  const ref='LPN-'+date.replace(/-/g,'')+'-'+(t.units.join('')||'X')+'-'+i.no;
  /* letterhead: own vector mark */
  doc.setFillColor(...SL).roundedRect(M,40,44,44,9,9,'F');
  doc.setFillColor(255,255,255).rect(M+9,56,10,22,'F').rect(M+23,48,12,30,'F');doc.setFillColor(...ORG).rect(M+9,50,10,3,'F');
  doc.setFillColor(...SL).setDrawColor(...SL);[[M+12,60],[M+12,66],[M+12,72],[M+26,53],[M+26,59],[M+26,65],[M+26,71]].forEach(p=>{doc.setFillColor(...SL).rect(p[0],p[1],4,3,'F');});
  doc.setFont('helvetica','bold').setFontSize(17).setTextColor(...SL).text('THANI AL THANI',M+56,60);
  doc.setFont('helvetica','normal').setFontSize(8.5).setTextColor(...MUT).text('REAL ESTATE MANAGEMENT  ·  DUBAI',M+56,75,{charSpace:1});
  doc.setFontSize(9).setTextColor(...MUT).text('Date',W-M,50,{align:'right'});doc.setFont('helvetica','bold').setFontSize(11).setTextColor(...INK).text(longDate(date),W-M,64,{align:'right'});
  doc.setFont('helvetica','normal').setFontSize(8.5).setTextColor(...MUT).text('Ref '+ref,W-M,78,{align:'right'});
  doc.setDrawColor(...SL).setLineWidth(1.6).line(M,98,W-M,98);doc.setDrawColor(...ORG).setLineWidth(1.6).line(M,98,M+70,98);
  let y=126;doc.setFont('helvetica','bold').setFontSize(21).setTextColor(...RED).text('Notice of Late Payment Penalty',M,y);
  /* details card */
  y+=16;const rows=[['Tenant',t.tenant],['Unit',flat],['Ejari contract no.',t.ejari?.contractNo?String(t.ejari.contractNo):'—'],['Contract period',`${fd(t.start)} – ${fd(t.end)}`],['Annual rent',fm(t.annual)],['Cheque number',String(i.cheque?.no||'#'+i.no)],['Cheque amount',fm(chqFace(i))],['Cheque due date',fd(i.due)],['Actual deposit date',paid?(i.paidOn?fd(i.paidOn):'Paid late'):'NOT PAID AS OF WRITING'],['Days overdue',paid?String(i.paidOn?daysBetween(i.due,i.paidOn):0):String(Math.max(0,daysBetween(i.due,date)))]];
  const rh=26,ch=Math.ceil(rows.length/2)*rh+14;doc.setFillColor(245,247,250).setDrawColor(226,230,236).setLineWidth(.7).roundedRect(M,y,CW,ch,8,8,'FD');
  rows.forEach((r,k)=>{const cx=M+16+(k%2)*(CW/2),cy=y+20+Math.floor(k/2)*rh;doc.setFont('helvetica','normal').setFontSize(8).setTextColor(...MUT).text(r[0],cx,cy-6);const bad=/NOT PAID/.test(r[1]);doc.setFont('helvetica','bold').setFontSize(10).setTextColor(...(bad?RED:INK));doc.text(doc.splitTextToSize(r[1],CW/2-26)[0],cx,cy+5)});
  y+=ch+18;
  doc.setFont('helvetica','normal').setFontSize(10.5).setTextColor(...INK);
  const P=(txt,gap=10)=>{doc.setFont('helvetica','normal').setFontSize(10.5).setTextColor(...INK);const L=doc.splitTextToSize(txt,CW);doc.text(L,M,y);y+=L.length*14.5+gap};
  P('Dear Tenant,',8);
  P(`This letter serves as formal notification of a late payment fine regarding your tenancy at ${flat}. As per our records, the cheque below was not honoured by its due date. According to the terms of your signed tenancy agreement, a fine of ${fm(fine)} has been issued for this late payment.`,12);
  /* amounts */
  const lines=paid?[['Late payment fine',fm(fine)]]:[['Outstanding rent',fm(unpaid)],['Late payment fine',fm(fine)],['Total to pay',fm(r2(unpaid+fine))]];
  const bh=lines.length*19+14,bx=M;doc.setFillColor(255,255,255).setDrawColor(...SL).setLineWidth(1).roundedRect(bx,y,CW,bh,8,8,'FD');
  lines.forEach((l,k)=>{const ly=y+21+k*19,last=k===lines.length-1;doc.setFont('helvetica',last?'bold':'normal').setFontSize(last?12:10.5).setTextColor(...(last?RED:INK)).text(l[0],bx+16,ly);doc.text(l[1],bx+CW-16,ly,{align:'right'})});
  y+=bh+14;
  P(`Please settle ${paid?'the fine':'the total above'} within ${days} days of this notice, that is by ${longDate(due)}, by transfer to:`,8);
  { const B=landlordBank(); if(B.iban||B.accNo){ const items=[['Bank',B.bankName],['Account name',B.accName],['Account number',B.accNo],['IBAN',B.iban]].filter(x=>x[1]); const bh2=Math.ceil(items.length/2)*26+10; doc.setFillColor(245,247,250).setDrawColor(226,230,236).setLineWidth(.7).roundedRect(M,y-4,CW,bh2,6,6,'FD'); items.forEach((it,k)=>{const cx=M+14+(k%2)*(CW/2),cy=y+10+Math.floor(k/2)*26; doc.setFont('helvetica','normal').setFontSize(7.5).setTextColor(...MUT).text(it[0],cx,cy-1); doc.setFont('helvetica','bold').setFontSize(9.5).setTextColor(...INK).text(it[1],cx,cy+10)}); y+=bh2+10; doc.setFont('helvetica','normal').setFontSize(10.5).setTextColor(...INK) } }
  if(!paid){doc.setFont('helvetica','bold').setFontSize(10.5);const tx=doc.splitTextToSize('Building services, including air conditioning, electricity and water, will remain restricted until the outstanding rent and the fine have both been paid in full.',CW-28);
    doc.setFillColor(254,242,242).setDrawColor(...RED).setLineWidth(.9).roundedRect(M,y-4,CW,tx.length*14.5+18,6,6,'FD');doc.setFont('helvetica','bold').setFontSize(10.5).setTextColor(...RED).text(tx,M+14,y+14);doc.setFont('helvetica','normal').setTextColor(...INK);y+=tx.length*14.5+34}
  P('Failure to pay by the deadline will result in:',4);
  const nl=(n,txt)=>{const L=doc.splitTextToSize(txt,CW-30);doc.text(n+'.',M+10,y);doc.text(L,M+28,y);y+=L.length*14.5+2};
  nl(1,'Restriction of building services (air conditioning, electricity, water) until payment is made in full.');nl(2,'Legal action through the relevant authorities.');nl(3,'No renewal of your tenancy from our side – late or delayed payment affects renewal.');y+=6;
  P('All legal and administrative fees incurred during this process will be charged to the tenant.',22);
  doc.setFont('helvetica','normal').setTextColor(...INK).text('Sincerely,',M,y);y+=18;doc.setFont('helvetica','bold').text('Thani Al Thani Real Estate Management',M,y);
  const sy=y-40;doc.addImage(A.stamp,'PNG',W-M-120,sy,100,100);
  doc.setDrawColor(226,230,236).setLineWidth(.7).line(M,H-30,W-M,H-30);doc.setFont('helvetica','normal').setFontSize(7.5).setTextColor(...MUT).text('Issued by Thani Al Thani Real Estate Management · '+ref,M,H-18);
  return doc.output('blob');
}

/* ---------- Partners statement PDF ---------- */
actions.partnersPdf=async()=>{try{
  await loadJsPdf();const {jsPDF}=window.jspdf,doc=new jsPDF({unit:'pt',format:'a4',orientation:'landscape'}),W=doc.internal.pageSize.getWidth(),H=doc.internal.pageSize.getHeight(),M=40;
  const C=CC,S=D.settings,m=D.partners.find(p=>p.manager),INK=[22,32,46],SL=[15,42,58],MUT=[100,110,122],ORG=[233,104,52],fm=n=>money(n,2);
  const entl=r2(C.partners.reduce((s,x)=>s+x.entl,0)),paid=r2(C.partners.reduce((s,x)=>s+x.paid,0));
  doc.setFillColor(...SL).roundedRect(M,32,34,34,7,7,'F');doc.setFillColor(255,255,255).rect(M+7,44,8,17,'F').rect(M+18,38,9,23,'F');
  doc.setFont('helvetica','bold').setFontSize(15).setTextColor(...SL).text('THANI AL THANI',M+44,47);doc.setFont('helvetica','normal').setFontSize(8).setTextColor(...MUT).text('REAL ESTATE MANAGEMENT  ·  DUBAI',M+44,60,{charSpace:1});
  doc.setFontSize(9).text('Partners statement',W-M,44,{align:'right'});doc.setFont('helvetica','bold').setFontSize(11).setTextColor(...INK).text(longDate(TODAY),W-M,58,{align:'right'});
  doc.setDrawColor(...SL).setLineWidth(1.5).line(M,76,W-M,76);doc.setDrawColor(...ORG).line(M,76,M+60,76);
  let y=104;doc.setFont('helvetica','bold').setFontSize(15).setTextColor(...INK).text('How the money is split',M,y);y+=14;
  const steps=[['Total money to split',fm(C.pool),''],['Less management fee '+S.mgmtPct+'% ('+(m?m.short:'manager')+')','- '+fm(C.mg),'m'],['Balance',fm(r2(C.pool-C.mg)),'s'],['Less kept for maintenance','- '+fm(C.resv),'m'],['To share between partners (by area)',fm(C.dist),'t']];
  const sw=300;steps.forEach((s,k)=>{const ry=y+k*22;if(s[2]==='t'){doc.setFillColor(...SL).rect(M,ry,sw,22,'F')}else if(s[2]==='s'){doc.setFillColor(241,245,249).rect(M,ry,sw,22,'F')}
    doc.setFont('helvetica',s[2]==='t'||s[2]==='s'?'bold':'normal').setFontSize(10).setTextColor(...(s[2]==='t'?[255,255,255]:INK)).text(s[0],M+8,ry+15);doc.text('AED '+s[1],M+sw-8,ry+15,{align:'right'})});
  const x2=M+sw+40,st2=[['Partners\' area shares',fm(C.dist),''],['Plus management fee to '+(m?m.short:'manager'),'+ '+fm(C.mg),'']].concat(C.bfTotal?[['Plus brought forward','+ '+fm(C.bfTotal),'']]:[]).concat([['Total entitled',fm(entl),'s'],['Less already paid out','- '+fm(paid),''],['Due now',fm(C.owedTotal),'o']]);
  st2.forEach((s,k)=>{const ry=y+k*22;if(s[2]==='o'){doc.setFillColor(...ORG).rect(x2,ry,sw+30,22,'F')}else if(s[2]==='s'){doc.setFillColor(241,245,249).rect(x2,ry,sw+30,22,'F')}
    doc.setFont('helvetica',s[2]?'bold':'normal').setFontSize(10).setTextColor(...(s[2]==='o'?[255,255,255]:INK)).text(s[0],x2+8,ry+15);doc.text('AED '+s[1],x2+sw+22,ry+15,{align:'right'})});
  y+=Math.max(5,st2.length)*22+12;doc.setFont('helvetica','normal').setFontSize(8.5).setTextColor(...MUT).text(`Check: bank AED ${fm(C.cash)} - AED ${fm(S.reserve)} kept = AED ${fm(r2(C.cash-S.reserve))}`+(Math.abs(C.cash-S.reserve-C.owedTotal)<0.02?'  (equals the amount due)':''),M,y);
  y+=24;const cols=[['Partner',0,'l'],['Area m2',150,'r'],['Share',215,'r'],['Area share',305,'r'],['Mgmt fee',395,'r'],['Entitled',490,'r'],['Paid',585,'r'],['Due now',W-2*M,'r']];
  doc.setFillColor(241,245,249).rect(M,y,W-2*M,22,'F');doc.setFont('helvetica','bold').setFontSize(9).setTextColor(...MUT);cols.forEach(c=>doc.text(c[0],M+(c[2]==='r'?c[1]-6:6),y+15,{align:c[2]==='r'?'right':'left'}));y+=22;
  const row=(v,bold)=>{doc.setFont('helvetica',bold?'bold':'normal').setFontSize(10).setTextColor(...INK);v.forEach((t,i)=>{const c=cols[i];doc.text(String(t),M+(c[2]==='r'?c[1]-6:6),y+15,{align:c[2]==='r'?'right':'left'})});doc.setDrawColor(228,231,236).setLineWidth(.6).line(M,y+22,W-M,y+22);y+=22};
  C.partners.forEach(x=>row([x.p.short+(x.p.manager?' (manager)':''),x.area.toFixed(2),(x.share*100).toFixed(2)+'%',fm(x.share_amt),x.fee?fm(x.fee):'—',fm(x.entl),fm(x.paid),fm(x.owed)]));
  row(['Total',C.totArea.toFixed(2),'100%',fm(C.dist),fm(C.mg),fm(entl),fm(paid),fm(C.owedTotal)],true);
  doc.setFont('helvetica','normal').setFontSize(7.5).setTextColor(...MUT).text('Amounts in AED · generated '+longDate(TODAY)+' from the Thani Real Estate admin panel',M,H-24);
  const blob=doc.output('blob'),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`Partners-statement_${TODAY}.pdf`;a.click();toast('Partners PDF downloaded','ok');
}catch(e){toast(e.message||'Could not create the PDF','err')}};

/* ---------- Ledger PDF (respects current filters) ---------- */
actions.ledgerPdf=async()=>{try{
  await loadJsPdf();const {jsPDF}=window.jspdf,doc=new jsPDF({unit:'pt',format:'a4',orientation:'landscape'}),W=doc.internal.pageSize.getWidth(),H=doc.internal.pageSize.getHeight(),M=36;
  const INK=[22,32,46],SL=[15,42,58],MUT=[100,110,122],ORG=[233,104,52],GRN=[5,122,85],RED=[185,28,28],fm=n=>money(n,2),f=F.ledger;
  const L=ledgerRows().slice().sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0),ok=e=>e.status!=='pending';
  const tin=r2(L.filter(e=>e.kind==='income'&&ok(e)).reduce((s,e)=>s+e.amount,0)),tex=r2(L.filter(e=>e.kind==='expense').reduce((s,e)=>s+e.amount,0)),tpo=r2(L.filter(e=>e.kind==='payout').reduce((s,e)=>s+e.amount,0));
  const head=()=>{doc.setFillColor(...SL).roundedRect(M,28,30,30,6,6,'F');doc.setFillColor(255,255,255).rect(M+6,38,7,15,'F').rect(M+16,33,8,20,'F');
    doc.setFont('helvetica','bold').setFontSize(13).setTextColor(...SL).text('THANI AL THANI',M+40,41);doc.setFont('helvetica','normal').setFontSize(7.5).setTextColor(...MUT).text('REAL ESTATE MANAGEMENT  ·  DUBAI',M+40,52,{charSpace:1});
    doc.setFontSize(9).text('Ledger',W-M,38,{align:'right'});doc.setFont('helvetica','bold').setFontSize(10.5).setTextColor(...INK).text(longDate(TODAY),W-M,52,{align:'right'});
    doc.setDrawColor(...SL).setLineWidth(1.4).line(M,66,W-M,66);doc.setDrawColor(...ORG).line(M,66,M+54,66)};
  head();let y=92;
  const kp=[['Total in','AED '+fm(tin),[236,253,245]],['Expenses','AED '+fm(tex),[255,247,237]],['Partner payouts','AED '+fm(tpo),[239,246,255]],['Net ledger balance','AED '+fm(r2(tin-tex-tpo)),null]],kw=(W-2*M-30)/4;
  kp.forEach((k,i)=>{const x=M+i*(kw+10);if(k[2])doc.setFillColor(...k[2]);else doc.setFillColor(...SL);doc.roundedRect(x,y-14,kw,44,6,6,'F');doc.setFont('helvetica','normal').setFontSize(8).setTextColor(...(k[2]?MUT:[167,196,192])).text(k[0],x+10,y);doc.setFont('helvetica','bold').setFontSize(13).setTextColor(...(k[2]?INK:[255,255,255])).text(k[1],x+10,y+18)});
  y+=48;const fl=[];if(f.from||f.to)fl.push((f.from?fd(f.from):'start')+' to '+(f.to?fd(f.to):'today'));if(f.kind)fl.push(f.kind);if(f.cat)fl.push(catName({cat:f.cat,kind:f.kind}));if(f.b)fl.push(bname(f.b));if(f.q)fl.push('search: '+f.q);
  doc.setFont('helvetica','normal').setFontSize(8.5).setTextColor(...MUT).text(`${L.length} entries`+(fl.length?'  ·  Filters: '+fl.join(', '):'  ·  All entries'),M,y);y+=12;
  const cols=[['Date',0,'l'],['Type',62,'l'],['Flat',172,'l'],['Description',252,'l'],['Mode',548,'l'],['In',W-2*M-80,'r'],['Out',W-2*M,'r']];
  const th=()=>{doc.setFillColor(241,245,249).rect(M,y,W-2*M,20,'F');doc.setFont('helvetica','bold').setFontSize(8.5).setTextColor(...MUT);cols.forEach(c=>doc.text(c[0],M+(c[2]==='r'?c[1]-6:c[1]+6),y+13,{align:c[2]==='r'?'right':'left'}));y+=20};th();
  const cut=(t,w)=>{t=String(t||'');while(t.length>3&&doc.getTextWidth(t)>w)t=t.slice(0,-2);return t};
  L.forEach(e=>{if(y>H-50){doc.addPage();head();y=88;th()}
    const fm2=e.building||e.unitLabel?(bshort(e.building)+(e.unitLabel?' - '+e.unitLabel:'')):'';
    const v=[fd(e.date),catName(e)+(e.status==='pending'?' (pending)':''),fm2,(e.kind==='payout'?(partnerById(e.partnerId)?.short||'')+' - ':'')+(e.desc||''),e.mode||''];
    doc.setFont('helvetica','normal').setFontSize(8.5).setTextColor(...INK);v.forEach((t,i)=>doc.text(cut(t,(cols[i+1]?cols[i+1][1]:cols[i][1]+90)-cols[i][1]-8),M+cols[i][1]+6,y+13));
    if(e.kind==='income'){doc.setTextColor(...GRN).text('+'+fm(e.amount),M+cols[5][1]-6,y+13,{align:'right'})}else{doc.setTextColor(...RED).text('-'+fm(e.amount),M+cols[6][1]-6,y+13,{align:'right'})}
    doc.setDrawColor(235,238,242).setLineWidth(.5).line(M,y+19,W-M,y+19);y+=19});
  const n=doc.getNumberOfPages();for(let p=1;p<=n;p++){doc.setPage(p);doc.setFont('helvetica','normal').setFontSize(7.5).setTextColor(...MUT).text('Amounts in AED · page '+p+' of '+n,M,H-18)}
  const a=document.createElement('a');a.href=URL.createObjectURL(doc.output('blob'));a.download=`Ledger_${TODAY}.pdf`;a.click();toast('Ledger PDF downloaded','ok')
}catch(e){toast(e.message||'Could not create the PDF','err')}};
/* add a "Notice" button to overdue rows */
const addBtn=h=>h.replace(/<button class="btn sm" data-act="payInst" data-t="([^"]+)" data-n="([^"]+)">Receive<\/button>/g,(m,t,n)=>m+` <button class="btn sm outline" data-act="penaltyNotice" data-t="${t}" data-n="${n}" title="Create a late payment notice PDF">Notice</button>`);
const _od=overdueTable;overdueTable=function(L,soon){const h=_od(L,soon);return soon?h:addBtn(h)};
window._addNoticeBtn=addBtn;
})();
