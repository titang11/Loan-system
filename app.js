const KEY='loanLedgerData_v1', PINKEY='loanLedgerPin_v1';
const blank=()=>({borrowers:[],loans:[],payments:[],expenses:[]});
let db=load(), mode=null, toastTimer;
function load(){try{return JSON.parse(localStorage.getItem(KEY))||blank()}catch{return blank()}}
function save(){localStorage.setItem(KEY,JSON.stringify(db));render()}
const $=id=>document.getElementById(id), money=n=>'P'+(Number(n)||0).toLocaleString('en-BW',{minimumFractionDigits:2,maximumFractionDigits:2}), today=()=>new Date().toISOString().slice(0,10);
const dateFmt=s=>s?new Date(s+'T00:00:00').toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}):'—';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const id=prefix=>prefix+'-'+Date.now().toString(36).toUpperCase()+'-'+Math.random().toString(36).slice(2,5).toUpperCase();
function daysBetween(a,b){return Math.max(0,Math.floor((new Date(b+'T00:00:00')-new Date(a+'T00:00:00'))/86400000))}
function calc(loan,asOf=today()){
 const topups=loan.topups||[];
 const original=Number(loan.originalPrincipal??(Number(loan.principal||0)-topups.reduce((s,t)=>s+Number(t.amount),0)));
 let principal=original, interest=original*.30;
 const events=[];
 // Recurring charge dates remain anchored to the original issue date.
 for(let d=new Date(loan.issueDate+'T00:00:00');;){
   d.setDate(d.getDate()+30);const ds=d.toISOString().slice(0,10);if(ds>asOf)break;
   events.push({date:ds,type:'cycle',order:0});
 }
 topups.forEach((t,i)=>{if(t.date<=asOf)events.push({date:t.date,type:'topup',order:1,item:t,index:i})});
 db.payments.filter(p=>p.loanId===loan.id&&p.date<=asOf).forEach(p=>events.push({date:p.date,type:'payment',order:2,item:p}));
 events.sort((a,b)=>a.date.localeCompare(b.date)||a.order-b.order);
 const allocations={};
 for(const ev of events){
   if(ev.type==='cycle') interest+=(principal+interest)*.30;
   if(ev.type==='topup'){const a=Number(ev.item.amount);principal+=a;interest+=a*.30}
   if(ev.type==='payment'){
     const amount=Number(ev.item.amount),toInterest=Math.min(amount,interest);
     interest-=toInterest;const toPrincipal=Math.min(Math.max(0,amount-toInterest),principal);
     principal=Math.max(0,principal-toPrincipal);
     allocations[ev.item.id]={toInterest,toPrincipal};
   }
 }
 const next=new Date(loan.issueDate+'T00:00:00');next.setDate(next.getDate()+30);
 while(next.toISOString().slice(0,10)<=asOf)next.setDate(next.getDate()+30);
 return {principal,interest,total:principal+interest,charged:original*.30+topups.reduce((s,t)=>s+Number(t.amount)*.30,0)+events.filter(e=>e.type==='cycle').length*0,allocations,nextDate:next.toISOString().slice(0,10)};
}
function borrowerName(bid){return db.borrowers.find(b=>b.id===bid)?.name||'Unknown borrower'}
function loanBy(id){return db.loans.find(l=>l.id===id)}
function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),2600)}
function empty(msg='No records yet.'){return `<div class="empty">${msg}</div>`}
function showPage(page){document.querySelectorAll('.page').forEach(x=>x.classList.remove('active'));$('page-'+page).classList.add('active');document.querySelectorAll('.nav-item').forEach(x=>x.classList.toggle('active',x.dataset.page===page));$('pageTitle').textContent=({overview:'Overview',borrowers:'Borrowers',loans:'Loans',payments:'Repayments',expenses:'Expenses',reports:'Reports & backup'})[page];$('quickLoan').style.display=page==='loans'?'none':''}
function render(){
 const balances=db.loans.map(l=>({l,b:calc(l)})), active=balances.filter(x=>x.b.total>.009);
 $('statPrincipal').textContent=money(balances.reduce((s,x)=>s+x.b.principal,0));
 $('statDue').textContent=money(balances.reduce((s,x)=>s+x.b.total,0));
 $('statInterest').textContent=money(balances.reduce((s,x)=>s+x.b.interest,0));
 $('statActive').textContent=active.length;$('statBorrowers').textContent=db.borrowers.length+' borrowers';
 const recent=[...db.loans].sort((a,b)=>b.issueDate.localeCompare(a.issueDate)).slice(0,5);
 $('recentLoans').innerHTML=recent.length?`<div class="mini-list">${recent.map(l=>`<div class="mini-item"><div><strong>${esc(borrowerName(l.borrowerId))}</strong><small>${esc(l.id)} · ${dateFmt(l.issueDate)}</small></div><b>${money(calc(l).total)}</b></div>`).join('')}</div>`:empty('No loans issued yet.');
 const upcoming=balances.filter(x=>x.b.total>.009).sort((a,b)=>a.b.nextDate.localeCompare(b.b.nextDate)).slice(0,5);
 $('upcoming').innerHTML=upcoming.length?`<div class="mini-list">${upcoming.map(x=>`<div class="mini-item"><div><strong>${esc(borrowerName(x.l.borrowerId))}</strong><small>${esc(x.l.id)}</small></div><div><b>${dateFmt(x.b.nextDate)}</b><small>Next interest cycle</small></div></div>`).join('')}</div>`:empty('No upcoming cycles.');
 const rp=[...db.payments].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
 $('recentPayments').innerHTML=rp.length?`<div class="mini-list">${rp.map(p=>`<div class="mini-item"><div><strong>${esc(borrowerName(loanBy(p.loanId)?.borrowerId))}</strong><small>${dateFmt(p.date)} · ${esc(p.loanId)}</small></div><b>${money(p.amount)}</b></div>`).join('')}</div>`:empty('No repayments recorded.');
 $('borrowerRows').innerHTML=db.borrowers.length?db.borrowers.map(b=>`<tr><td><b>${esc(b.name)}</b></td><td>${esc(b.phone||'—')}</td><td>${esc(b.location||'—')}</td><td>${db.loans.filter(l=>l.borrowerId===b.id).length}</td><td><button class="text-button" data-edit-borrower="${b.id}">Edit</button></td></tr>`).join(''): `<tr><td colspan="5">${empty('Add your first borrower.')}</td></tr>`;
 const q=($('loanSearch')?.value||'').toLowerCase(), f=$('loanFilter')?.value||'all';
 let ls=[...db.loans].sort((a,b)=>b.issueDate.localeCompare(a.issueDate)).filter(l=>(l.id+' '+borrowerName(l.borrowerId)).toLowerCase().includes(q)).filter(l=>f==='all'||(f==='active'?calc(l).total>.009:calc(l).total<=.009));
 $('loanRows').innerHTML=ls.length?ls.map(l=>{let b=calc(l),settled=b.total<=.009;return `<tr><td><b>${esc(l.id)}</b><div class="row-sub">${esc(borrowerName(l.borrowerId))}</div></td><td>${dateFmt(l.issueDate)}</td><td>${money(b.principal)}</td><td>${money(b.interest)}</td><td><b>${money(b.total)}</b></td><td><span class="pill ${settled?'closed':''}">${settled?'Settled':'Active'}</span></td><td><button class="text-button" data-loan-action="${l.id}">Manage</button></td></tr>`}).join(''):`<tr><td colspan="7">${empty('No matching loans.')}</td></tr>`;
 const ps=[...db.payments].sort((a,b)=>b.date.localeCompare(a.date));
 $('paymentRows').innerHTML=ps.length?ps.map(p=>{const l=loanBy(p.loanId),a=l?calc(l).allocations[p.id]||{toInterest:p.toInterest||0,toPrincipal:p.toPrincipal||0}:{toInterest:0,toPrincipal:0};return `<tr><td>${dateFmt(p.date)}</td><td><b>${esc(borrowerName(l?.borrowerId))}</b><div class="row-sub">${esc(p.loanId)}</div></td><td><b>${money(p.amount)}</b></td><td>${money(a.toInterest)}</td><td>${money(a.toPrincipal)}</td><td>${esc(p.reference||'—')}</td></tr>`}).join(''):`<tr><td colspan="6">${empty('No repayments recorded.')}</td></tr>`;
 $('expenseRows').innerHTML=db.expenses.length?[...db.expenses].sort((a,b)=>b.date.localeCompare(a.date)).map(e=>`<tr><td>${dateFmt(e.date)}</td><td>${esc(e.description)}</td><td>${esc(e.category)}</td><td><b>${money(e.amount)}</b></td><td><button class="text-button" data-delete-expense="${e.id}">Delete</button></td></tr>`).join(''):`<tr><td colspan="5">${empty('No expenses recorded.')}</td></tr>`;
 const issued=db.loans.reduce((s,l)=>s+Number(l.principal),0), paid=db.payments.reduce((s,p)=>s+Number(p.amount),0), ex=db.expenses.reduce((s,e)=>s+Number(e.amount),0);
 $('reportIssued').textContent=money(issued);$('reportPaid').textContent=money(paid);$('reportExpenses').textContent=money(ex);$('reportNet').textContent=money(paid-ex);
}
function openModal(title,body,onSave){$('modalTitle').textContent=title;$('modalBody').innerHTML=body;mode=onSave;$('modal').showModal()}
function closeModal(){$('modal').close();mode=null}
$('modalForm').addEventListener('submit',e=>{e.preventDefault();if(mode&&mode())closeModal()});
$('closeModal').onclick=$('cancelModal').onclick=closeModal;
function field(label,name,type='text',opts={}){return `<label class="${opts.wide?'wide':''}">${label}${type==='select'?`<select name="${name}" ${opts.required===false?'':'required'}>${opts.options}</select>`:`<input name="${name}" type="${type}" ${opts.required===false?'':'required'} ${opts.min!==undefined?`min="${opts.min}"`:''} ${opts.step?`step="${opts.step}"`:''} value="${opts.value??''}" placeholder="${opts.placeholder||''}">`}</label>`}
function addBorrower(b=null){openModal(b?'Edit borrower':'Add borrower',`<div class="form-grid">${field('Full name','name')}${field('Phone number','phone','tel',{required:false})}${field('Location','location','text',{required:false,wide:true})}</div>`,()=>{let f=new FormData($('modalForm'));let name=f.get('name').trim();if(!name){toast('Enter a borrower name');return false}if(b)Object.assign(b,{name,phone:f.get('phone'),location:f.get('location')});else db.borrowers.push({id:id('BR'),name,phone:f.get('phone'),location:f.get('location')});save();toast('Borrower saved');return true});if(b){$('modalBody').querySelector('[name=name]').value=b.name;$('modalBody').querySelector('[name=phone]').value=b.phone||'';$('modalBody').querySelector('[name=location]').value=b.location||''}}
function addLoan(){if(!db.borrowers.length){toast('Add a borrower first');showPage('borrowers');return}openModal('Issue a new loan',`<div class="form-grid">${field('Borrower','borrowerId','select',{wide:true,options:db.borrowers.map(b=>`<option value="${b.id}">${esc(b.name)}</option>`).join('')})}${field('Principal amount (BWP)','principal','number',{min:1,step:'0.01'})}${field('Issue date','issueDate','date',{value:today()})}<p class="muted small wide">A 30% initial interest charge is added automatically. The first recurring charge falls 30 days after issue.</p></div>`,()=>{let f=new FormData($('modalForm')),p=Number(f.get('principal')),d=f.get('issueDate');if(!(p>0)||!d)return false;let l={id:id('LN'),borrowerId:f.get('borrowerId'),principal:p,originalPrincipal:p,issueDate:d,initialInterest:p*.30,lastCycleDate:d,topups:[]};db.loans.push(l);save();toast('Loan issued: '+l.id);showPage('loans');return true});$('modalBody').querySelector('[name=issueDate]').value=today()}
function manageLoan(lid){let l=loanBy(lid),b=calc(l);openModal('Manage '+l.id,`<p><b>${esc(borrowerName(l.borrowerId))}</b> · Issued ${dateFmt(l.issueDate)}</p><div class="stat-grid" style="grid-template-columns:1fr 1fr"><div class="stat-card"><span>Principal due</span><strong>${money(b.principal)}</strong></div><div class="stat-card"><span>Interest due</span><strong>${money(b.interest)}</strong></div></div><div class="button-row"><button type="button" class="primary" id="topupBtn">＋ Add top-up</button><button type="button" class="secondary" id="paymentForLoan">↙ Record repayment</button></div><h3 style="font-size:14px">Top-up history</h3>${l.topups?.length?l.topups.map(t=>`<div class="mini-item"><span>${dateFmt(t.date)}</span><b>${money(t.amount)}</b></div>`).join(''):empty('No top-ups.')}`,()=>true);$('saveModal').style.display='none';$('topupBtn').onclick=()=>{closeModal();addTopup(l)};$('paymentForLoan').onclick=()=>{closeModal();addPayment(l.id)};$('modal').addEventListener('close',()=>{$('saveModal').style.display=''}, {once:true})}
function addTopup(l){openModal('Add top-up · '+l.id,`<p class="muted small">The original loan ID and issue date will remain unchanged. Top-up amount is added to principal and receives a 30% initial charge on the top-up amount.</p><div class="form-grid">${field('Top-up amount (BWP)','amount','number',{min:.01,step:'0.01'})}${field('Top-up date','date','date',{value:today()})}</div>`,()=>{let f=new FormData($('modalForm')),a=Number(f.get('amount')),d=f.get('date');if(!(a>0)||!d)return false;l.principal+=a;l.initialInterest+=a*.30;l.topups=l.topups||[];l.topups.push({amount:a,date:d});save();toast('Top-up added to '+l.id);return true});$('modalBody').querySelector('[name=date]').value=today()}
function addPayment(preselect=null){let loans=db.loans.filter(l=>calc(l).total>.009);if(!loans.length){toast('There are no loans with a balance due');return}openModal('Record repayment',`<div class="form-grid">${field('Loan','loanId','select',{wide:true,options:loans.map(l=>`<option value="${l.id}" ${preselect===l.id?'selected':''}>${esc(l.id)} · ${esc(borrowerName(l.borrowerId))} · ${money(calc(l).total)} due</option>`).join('')})}${field('Amount received (BWP)','amount','number',{min:.01,step:'0.01'})}${field('Payment date','date','date',{value:today()})}${field('Reference / note','reference','text',{required:false,wide:true})}</div><p class="muted small">Repayment is allocated to accrued interest first, then outstanding principal. The allocation is saved with this payment.</p>`,()=>{let f=new FormData($('modalForm')),l=loanBy(f.get('loanId')),a=Number(f.get('amount')),d=f.get('date');if(!(a>0)||!d)return false;let bal=calc(l,d),toI=Math.min(a,bal.interest),toP=Math.min(Math.max(0,a-toI),bal.principal);if(a>bal.total+.01){toast('Payment exceeds amount due on selected date');return false}db.payments.push({id:id('PM'),loanId:l.id,amount:a,date:d,toInterest:toI,toPrincipal:toP,reference:f.get('reference')});save();toast('Repayment recorded');return true});$('modalBody').querySelector('[name=date]').value=today()}
function addExpense(){openModal('Add expense',`<div class="form-grid">${field('Description','description','text',{wide:true})}${field('Category','category','select',{options:['Transport','Phone / data','Administration','Bank charges','Other'].map(x=>`<option>${x}</option>`).join('')})}${field('Amount (BWP)','amount','number',{min:.01,step:'0.01'})}${field('Date','date','date',{value:today()})}</div>`,()=>{let f=new FormData($('modalForm')),a=Number(f.get('amount'));if(!f.get('description').trim()||!(a>0))return false;db.expenses.push({id:id('EX'),description:f.get('description'),category:f.get('category'),amount:a,date:f.get('date')});save();toast('Expense saved');return true});$('modalBody').querySelector('[name=date]').value=today()}
document.addEventListener('click',e=>{let n=e.target.closest('[data-page]');if(n)showPage(n.dataset.page);let g=e.target.closest('[data-goto]');if(g)showPage(g.dataset.goto);let ed=e.target.closest('[data-edit-borrower]');if(ed)addBorrower(db.borrowers.find(b=>b.id===ed.dataset.editBorrower));let lm=e.target.closest('[data-loan-action]');if(lm)manageLoan(lm.dataset.loanAction);let de=e.target.closest('[data-delete-expense]');if(de&&confirm('Delete this expense record?')){db.expenses=db.expenses.filter(x=>x.id!==de.dataset.deleteExpense);save()}});
$('addBorrower').onclick=()=>addBorrower();$('addLoan').onclick=$('quickLoan').onclick=()=>addLoan();$('addPayment').onclick=()=>addPayment();$('addExpense').onclick=()=>addExpense();$('loanSearch').oninput=render;$('loanFilter').onchange=render;
$('exportBtn').onclick=()=>{let blob=new Blob([JSON.stringify({exportedAt:new Date().toISOString(),version:1,data:db},null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='loan-ledger-backup-'+today()+'.json';a.click();URL.revokeObjectURL(a.href);toast('Backup exported')};
$('importFile').onchange=async e=>{let file=e.target.files[0];if(!file)return;try{let obj=JSON.parse(await file.text()),d=obj.data||obj;if(!Array.isArray(d.borrowers)||!Array.isArray(d.loans)||!Array.isArray(d.payments)||!Array.isArray(d.expenses))throw Error();if(confirm('Replace all current records with this backup?')){db=d;save();toast('Backup restored')}}catch{alert('That file is not a valid Loan Ledger backup.')}e.target.value=''};
$('clearBtn').onclick=()=>{if(confirm('Permanently clear all borrower, loan, payment and expense records from this browser? Export a backup first if needed.')){db=blank();save();toast('All records cleared')}};
$('lockBtn').onclick=lock;
function lock(){ $('app').classList.add('hidden');$('lockScreen').classList.remove('hidden');$('unlockForm').classList.remove('hidden');$('loginPin').value='';$('loginError').textContent=''}
function unlock(){ $('lockScreen').classList.add('hidden');$('app').classList.remove('hidden');$('todayLabel').textContent=new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});render()}
$('setupForm').onsubmit=e=>{e.preventDefault();let p=$('newPin').value;if(p.length<4||p!==$('confirmPin').value){$('setupError').textContent='PINs must match and contain at least 4 characters.';return}localStorage.setItem(PINKEY,p);unlock()};
$('unlockForm').onsubmit=e=>{e.preventDefault();if($('loginPin').value===localStorage.getItem(PINKEY))unlock();else $('loginError').textContent='Incorrect PIN. Try again.'};
if(localStorage.getItem(PINKEY))$('unlockForm').classList.remove('hidden');else $('setupForm').classList.remove('hidden');
