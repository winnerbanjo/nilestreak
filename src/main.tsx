import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Activity, ArrowDownToLine, ArrowUpFromLine, CalendarDays, Check, ChevronLeft, ChevronRight, Flame, Pencil, Plus, Sparkles, Target, Trash2, X } from 'lucide-react';
import { calculateDashboard, lagosToday, money, MILESTONES, TARGET, type Sale, type Settings } from './calculations';
import { currentYearDefaults, mergeSaved, readSaved, writeSaved, STORE_KEY, type SavedState } from './storage';
import { ExpensesView, OverviewView } from './financeViews';
import { formatKobo, parseNgnToKobo, saleAmountKobo, INCOME_TYPES, type Expense, type IncomeType, type MoneyScope } from './finance';
import './style.css';

const today = () => lagosToday();
const defaults: Settings = currentYearDefaults(Number(today().slice(0, 4)));
type Saved = SavedState;
type SyncStatus = 'syncing' | 'synced' | 'local';
async function readRemote(): Promise<Saved | null> {
  const response = await fetch('/api/state', { cache: 'no-store', credentials: 'same-origin' });
  if (!response.ok) throw new Error('Sync read failed');
  const result = await response.json() as { state: Saved | null };
  return result.state;
}
async function writeRemote(state: Saved): Promise<void> {
  const response = await fetch('/api/state', { method: 'PUT', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(state) });
  if (!response.ok) throw new Error('Sync write failed');
}
const dateLabel = (date: string, options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }) => new Intl.DateTimeFormat('en-NG', options).format(new Date(`${date}T12:00:00Z`));
const currency = (n: number) => `₦${money(n)}`;
const shortCurrency = (n: number) => `₦${money(n, true)}`;
const currencyKobo = (kobo: number) => `₦${formatKobo(kobo)}`;
function download(name: string, contents: string, type: string) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}
function App() {
  const [saved, setSaved] = useState<Saved>(() => readSaved(localStorage, defaults));
  const [syncReady, setSyncReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('syncing');
  const [authReady, setAuthReady] = useState(false);
  const [authConfigured, setAuthConfigured] = useState(false);
  const [signedInUser, setSignedInUser] = useState<{ name?: string; email?: string; storageKey: string } | null>(null);
  const [storeKey, setStoreKey] = useState(STORE_KEY);
  const [activeTab, setActiveTab] = useState<'sales' | 'expenses' | 'overview'>('sales');
  const savedRef = useRef(saved);
  const lastRemoteRef = useRef('');
  const syncBusyRef = useRef(false);
  const [modal, setModal] = useState<'add' | 'edit' | null>(null);
  const [editing, setEditing] = useState<Sale | null>(null);
  const [toast, setToast] = useState('');
  const [month, setMonth] = useState(() => today().slice(0, 7));
  const fileRef = useRef<HTMLInputElement>(null);
  const stats = useMemo(() => calculateDashboard(saved.sales, saved.settings, today()), [saved.sales, saved.settings]);
  const eligible = useMemo(() => saved.sales.filter(s => s.date >= saved.settings.startDate && s.date <= saved.settings.targetDate).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)), [saved.sales, saved.settings]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const response = await fetch('/api/auth/session', { cache: 'no-store', credentials: 'same-origin' });
        if (!response.ok) throw new Error('Auth status unavailable');
        const result = await response.json() as { configured: boolean; user: { name?: string; email?: string; storageKey: string } | null };
        if (!active) return;
        setAuthConfigured(result.configured);
        setSignedInUser(result.user);
        if (result.configured && result.user) {
          const userKey = `${STORE_KEY}-${result.user.storageKey}`;
          let userSaved = readSaved(localStorage, defaults, userKey);
          const claimed = localStorage.getItem(`${STORE_KEY}-legacy-claimed`);
          if (!localStorage.getItem(userKey) && !claimed && localStorage.getItem(STORE_KEY)) {
            userSaved = mergeSaved(userSaved, readSaved(localStorage, defaults));
            localStorage.setItem(userKey, JSON.stringify(userSaved));
            localStorage.setItem(`${STORE_KEY}-legacy-claimed`, result.user.storageKey);
          }
          setStoreKey(userKey);
          setSaved(userSaved);
        }
      } catch { if (active) setAuthConfigured(false); }
      if (active) setAuthReady(true);
    })();
    return () => { active = false; };
  }, []);
  useEffect(() => { if (!authReady || (authConfigured && !signedInUser)) return; savedRef.current = saved; writeSaved(localStorage, saved, storeKey); }, [saved, authReady, authConfigured, signedInUser, storeKey]);
  useEffect(() => {
    if (!authReady || (authConfigured && !signedInUser)) return;
    let active = true;
    (async () => {
      try {
        const remote = await readRemote();
        const local = savedRef.current;
        const merged = remote ? mergeSaved(local, remote) : local;
        if (!remote || JSON.stringify(merged) !== JSON.stringify(mergeSaved(remote, remote))) await writeRemote(merged);
        lastRemoteRef.current = JSON.stringify(mergeSaved(merged, merged));
        if (active) { setSaved(merged); setSyncStatus('synced'); }
      } catch { if (active) setSyncStatus('local'); }
      if (active) setSyncReady(true);
    })();
    return () => { active = false; };
  }, [authReady, authConfigured, signedInUser]);
  useEffect(() => {
    if (!syncReady || (authConfigured && !signedInUser)) return;
    const payload = JSON.stringify(saved);
    if (payload === lastRemoteRef.current) return;
    setSyncStatus('syncing');
    const timer = setTimeout(async () => {
      if (syncBusyRef.current) return;
      syncBusyRef.current = true;
      try {
        const remote = await readRemote();
        const latest = savedRef.current;
        const merged = remote ? mergeSaved(latest, remote) : latest;
        if (JSON.stringify(merged) !== JSON.stringify(latest)) setSaved(merged);
        if (!remote || JSON.stringify(merged) !== JSON.stringify(mergeSaved(remote, remote))) await writeRemote(merged);
        lastRemoteRef.current = JSON.stringify(mergeSaved(merged, merged)); setSyncStatus('synced');
      } catch { setSyncStatus('local'); }
      finally { syncBusyRef.current = false; }
    }, 400);
    return () => clearTimeout(timer);
  }, [saved, syncReady, authConfigured, signedInUser]);
  useEffect(() => {
    if (!syncReady || (authConfigured && !signedInUser)) return;
    let active = true;
    const syncNow = async () => {
      if (syncBusyRef.current) return;
      syncBusyRef.current = true;
      try {
        const remote = await readRemote();
        const local = savedRef.current;
        const merged = remote ? mergeSaved(local, remote) : local;
        const normalizedRemote = remote ? JSON.stringify(mergeSaved(remote, remote)) : '';
        if (JSON.stringify(merged) !== JSON.stringify(local)) setSaved(merged);
        if (!remote || JSON.stringify(merged) !== normalizedRemote) await writeRemote(merged);
        lastRemoteRef.current = JSON.stringify(mergeSaved(merged, merged));
        if (active) setSyncStatus('synced');
      } catch { if (active) setSyncStatus('local'); }
      finally { syncBusyRef.current = false; }
    };
    const interval = window.setInterval(syncNow, 10000);
    window.addEventListener('focus', syncNow);
    return () => { active = false; window.clearInterval(interval); window.removeEventListener('focus', syncNow); };
  }, [syncReady, authConfigured, signedInUser]);
  useEffect(() => {
    const reached = MILESTONES.filter(m => stats.collected >= m && !(saved.celebrated ?? []).includes(m));
    if (reached.length) {
      const milestone = reached[reached.length - 1];
      setToast(milestone === TARGET ? '₦10M reached. What a journey.' : `${currency(milestone)} milestone reached`);
      setSaved(s => ({ ...s, celebrated: [...(s.celebrated ?? []), ...reached] }));
    }
  }, [stats.collected]);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 3600); return () => clearTimeout(timer); }, [toast]);

  function saveSale(sale: Sale) {
    const isEditing = saved.sales.some(s => s.id === sale.id);
    if (isEditing && !window.confirm('Save these changes to the sale?')) return;
    const reference = sale.reference?.trim().toLowerCase();
    const duplicate = reference && (saved.sales.some(s => s.id !== sale.id && s.reference?.trim().toLowerCase() === reference) || saved.expenses.some(item => item.id !== sale.id && item.reference?.trim().toLowerCase() === reference));
    if (duplicate) { setToast('That payment reference is already saved'); return; }
    const next = saved.sales.some(s => s.id === sale.id) ? saved.sales.map(s => s.id === sale.id ? sale : s) : [...saved.sales, sale];
    setSaved(s => ({ ...s, sales: next, updatedAt: new Date().toISOString() }));
    setModal(null); setEditing(null);
  }
  function removeSale(sale: Sale) {
    if (!window.confirm(`Delete this ${currency(sale.amount)} sale${sale.business ? ` from ${sale.business}` : ''}?`)) return;
    setSaved(s => ({ ...s, sales: s.sales.filter(x => x.id !== sale.id), deletedIds: [...new Set([...(s.deletedIds ?? []), sale.id])], updatedAt: new Date().toISOString() }));
  }
  function exportJson() { download(`nile-backup-${today()}.json`, JSON.stringify({ app: 'Nile: Road to ₦10M', version: 1, exportedAt: new Date().toISOString(), ...saved }, null, 2), 'application/json'); }
  function exportCsv() {
    const rows = [['Date', 'Amount (NGN)', 'Business', 'Plan', 'Reference'], ...eligible.slice().sort((a,b)=>a.date.localeCompare(b.date)).map(s => [s.date, String(s.amount), s.business ?? '', s.plan, s.reference ?? ''])];
    const csv = rows.map(row => row.map(v => `"${v.replaceAll('"', '""')}"`).join(',')).join('\n');
    download(`nile-sales-${today()}.csv`, csv, 'text/csv;charset=utf-8');
  }
  async function importJson(file?: File) {
    if (!file) return;
    try {
      const data = JSON.parse(await file.text()) as Partial<Saved>;
      if (!Array.isArray(data.sales) || !data.settings || typeof data.settings.startDate !== 'string' || typeof data.settings.targetDate !== 'string') throw new Error('format');
      if (!data.sales.every(s => typeof s.id === 'string' && Number.isFinite(s.amount) && typeof s.date === 'string')) throw new Error('sales');
      if (!window.confirm(`Merge ${data.sales.length} sales and ${data.expenses?.length ?? 0} expenses into the synced data?`)) return;
      const backup: Saved = { sales: data.sales.map(s => ({...s, amountKobo:s.amountKobo??Math.round(s.amount*100), incomeType:s.incomeType??'sales', classification:s.classification??'business' })), expenses: Array.isArray(data.expenses)?data.expenses:[], settings: data.settings, monthlyExpenseBudgetKobo: data.monthlyExpenseBudgetKobo??0, customCategories: data.customCategories??[], celebrated: data.celebrated??[], deletedIds:data.deletedIds??[], deletedExpenseIds:data.deletedExpenseIds??[], updatedAt:new Date().toISOString(), settingsUpdatedAt:new Date().toISOString() };
      setSaved(state => mergeSaved(state, backup)); setToast('Backup merged');
    } catch { setToast('Could not read that Nile backup'); }
    if (fileRef.current) fileRef.current.value = '';
  }
  function saveExpense(expense: Expense): boolean {
    const reference = expense.reference?.trim().toLowerCase();
    const duplicate = reference && (saved.sales.some(s => s.id !== expense.id && s.reference?.trim().toLowerCase() === reference) || saved.expenses.some(item => item.id !== expense.id && item.reference?.trim().toLowerCase() === reference));
    if (duplicate) { setToast('That transaction reference is already saved'); return false; }
    const expenses = saved.expenses.some(item => item.id === expense.id) ? saved.expenses.map(item => item.id === expense.id ? expense : item) : [...saved.expenses, expense];
    setSaved(state => ({ ...state, expenses, updatedAt: new Date().toISOString() }));
    return true;
  }
  function removeExpense(id: string) {
    setSaved(state => ({ ...state, expenses: state.expenses.filter(item => item.id !== id), deletedExpenseIds: [...new Set([...(state.deletedExpenseIds ?? []), id])], updatedAt: new Date().toISOString() }));
  }
  function setExpenseBudget(amountKobo: number) {
    setSaved(state => ({ ...state, monthlyExpenseBudgetKobo: amountKobo, updatedAt: new Date().toISOString(), settingsUpdatedAt: new Date().toISOString() }));
  }
  function addExpenseCategory(category: string) {
    setSaved(state => ({ ...state, customCategories: [...new Set([...(state.customCategories ?? []), category])], updatedAt: new Date().toISOString() }));
  }
  function exportCashFlowCsv(range: { startDate: string; endDate: string }) {
    const rows: string[][] = [['Date','Direction','Type','Classification','Category / description','Amount NGN','Reference']];
    for (const sale of saved.sales.filter(item => item.date >= range.startDate && item.date <= range.endDate)) rows.push([sale.date,'Income',sale.incomeType ?? 'Sales revenue',sale.classification ?? 'business',sale.business ?? '',((sale.amountKobo ?? Math.round(sale.amount*100))/100).toFixed(2),sale.reference ?? '']);
    for (const expense of saved.expenses.filter(item => item.date >= range.startDate && item.date <= range.endDate)) rows.push([expense.date,'Expense',expense.category,expense.classification,expense.description,(expense.amountKobo/100).toFixed(2),expense.reference ?? '']);
    rows.splice(1, rows.length-1, ...rows.slice(1).sort((a,b)=>a[0].localeCompare(b[0])));
    const csv = rows.map(row=>row.map(value=>`"${value.replaceAll('"','""')}"`).join(',')).join('\n');
    download(`nile-cash-flow-${today()}.csv`,csv,'text/csv;charset=utf-8');
  }
  function updateSettings(patch: Partial<Settings>) {
    setSaved(s => ({ ...s, settings: { ...s.settings, ...patch }, settingsUpdatedAt: new Date().toISOString(), updatedAt: new Date().toISOString() }));
  }

  if (!authReady) return <div className="auth-screen"><div className="auth-card"><span className="brand-mark">N</span><p>Opening your private Nile workspace…</p></div></div>;
  if (authConfigured && !signedInUser) return <div className="auth-screen"><section className="auth-card"><span className="brand-mark">N</span><div className="eyebrow"><span className="eyebrow-line"/> PRIVATE FINANCIAL WORKSPACE</div><h1>Welcome to <span>Nile</span></h1><p>Sign in with Vercel to open your own synced sales and cash flow records.</p><a className="save-button auth-signin" href="/api/auth/login">Sign in with Vercel <span>→</span></a><small>Your records are kept separate from other Nile users.</small></section></div>;

  return <div className="app-shell">
    <header className="topbar"><a className="brand" href="#top" aria-label="Nile home"><span className="brand-mark">N</span><span>NILE<span className="brand-dot">.</span></span></a><div className="top-actions"><span className={`private-label sync-status ${syncStatus}`} aria-live="polite"><span className="privacy-dot"/> {syncStatus==='synced'?'Synced across devices':syncStatus==='syncing'?'Syncing records':'Local copy · sync unavailable'}</span><div className="menu-wrap"><button className="icon-button" aria-label="Data options" onClick={exportJson}><ArrowDownToLine size={18}/></button><button className="icon-button" aria-label="Export sales CSV" onClick={exportCsv}><span className="csv-icon">CSV</span></button><button className="icon-button" aria-label="Import backup" onClick={()=>fileRef.current?.click()}><ArrowUpFromLine size={18}/></button><input ref={fileRef} hidden type="file" accept=".json,application/json" onChange={e=>importJson(e.target.files?.[0])}/>{authConfigured&&<button className="text-button signout-button" onClick={async()=>{await fetch('/api/auth/logout',{method:'POST',credentials:'same-origin'});location.reload()}}>Sign out</button>}</div></div></header>
    <main id="top" className="main-content">
      <nav className="main-tabs" aria-label="Financial sections">{([['sales','Sales'],['expenses','Expenses'],['overview','Overview']] as const).map(([tab,label])=><button key={tab} className={activeTab===tab?'active':''} aria-current={activeTab===tab?'page':undefined} onClick={()=>setActiveTab(tab)}>{label}{tab==='expenses'&&saved.expenses.length>0&&<span>{saved.expenses.length}</span>}</button>)}</nav>
      {activeTab==='sales'&&<>
      <section className="intro-row"><div><div className="eyebrow"><span className="eyebrow-line"/> YOUR SALES CHALLENGE</div><h1>Road to <span>₦10M</span></h1><p className="subtitle">Every sale moves us forward. Keep the momentum.</p></div><button className="add-button" onClick={()=>{setEditing(null);setModal('add')}}><Plus size={19} strokeWidth={2.4}/> Add income</button></section>
      <section className="hero-card"><div className="hero-top"><div><div className="hero-label">TOTAL COLLECTED</div><div className="hero-total">{currencyKobo(Math.round(stats.collected * 100))}</div><div className="hero-target">of {currency(TARGET)} goal</div></div><div className="remaining-box"><span className="remaining-icon"><Target size={17}/></span><span><small>STILL TO GO</small><strong>{currency(stats.remaining)}</strong></span></div></div><div className="progress-block"><div className="progress-meta"><span><b>{stats.progress.toFixed(1)}%</b> complete</span><span>{currency(TARGET)} target</span></div><div className="progress-track"><div className="progress-fill" style={{width:`${stats.progress}%`}}/></div><div className="milestone-row">{MILESTONES.map((m,i)=><span key={m} className={`milestone ${stats.collected>=m?'reached':''}`} title={currency(m)}><i>{stats.collected>=m?<Check size={10}/>:null}</i><small>{['1M','2.5M','5M','7.5M','10M'][i]}</small></span>)}</div></div></section>
      <section className="stat-grid"><article className="stat-card"><div className="stat-heading"><span className="stat-icon green"><CalendarDays size={17}/></span><span>DAYS LEFT</span></div><strong>{stats.daysRemaining}</strong><p>days in your challenge</p></article><article className="stat-card"><div className="stat-heading"><span className="stat-icon amber"><Activity size={17}/></span><span>DAILY PACE</span></div><strong className="stat-money">{shortCurrency(stats.dailyRequired)}</strong><p>to stay on track</p></article><article className="stat-card"><div className="stat-heading"><span className="stat-icon blue"><Check size={17}/></span><span>PAYMENTS</span></div><strong>{stats.payments}</strong><p>successful sales</p></article><article className="stat-card"><div className="stat-heading"><span className="stat-icon orange"><Flame size={17}/></span><span>SALE STREAK</span></div><strong>{stats.currentStreak}<em> days</em></strong><p>best: {stats.longestStreak} days</p></article></section>
      <section className="content-grid"><article className="panel calendar-panel"><div className="panel-heading"><div><h2>Sales calendar</h2><p>Small steps, every day.</p></div><div className="month-nav"><button className="icon-button small" aria-label="Previous month" onClick={()=>setMonth(shiftMonth(month,-1))}><ChevronLeft size={17}/></button><span>{monthTitle(month)}</span><button className="icon-button small" aria-label="Next month" onClick={()=>setMonth(shiftMonth(month,1))}><ChevronRight size={17}/></button></div></div><Calendar month={month} daily={stats.dailyRevenue}/><div className="calendar-legend"><span><i className="legend-dot quiet"/> No sale</span><span><i className="legend-dot sold"/> Sale recorded</span></div></article>
      <article className="panel settings-panel"><div className="panel-heading"><div><h2>Challenge dates</h2><p>Choose your runway.</p></div><span className="settings-mark"><Sparkles size={18}/></span></div><label className="field-label" htmlFor="start-date">START DATE</label><div className="date-input"><input id="start-date" type="date" max={saved.settings.targetDate} value={saved.settings.startDate} onChange={e=>updateSettings({startDate:e.target.value})}/><CalendarDays size={16}/></div><label className="field-label target-label" htmlFor="target-date">TARGET DATE</label><div className="date-input"><input id="target-date" type="date" value={saved.settings.targetDate} min={saved.settings.startDate} onChange={e=>updateSettings({targetDate:e.target.value})}/><CalendarDays size={16}/></div><div className="date-note"><span className="privacy-dot"/> Only sales in this window count toward your goal.</div></article></section>
      <section className="panel history-panel"><div className="panel-heading history-heading"><div><h2>Sales history</h2><p>{eligible.length ? `${eligible.length} payment${eligible.length===1?'':'s'} recorded` : 'Your next win starts here.'}</p></div><button className="text-button" onClick={exportCsv} disabled={!eligible.length}>Export CSV <ArrowDownToLine size={15}/></button></div>{eligible.length ? <div className="table-wrap"><table><thead><tr><th>PAYMENT</th><th>BUSINESS</th><th>INCOME TYPE</th><th>REFERENCE</th><th className="amount-col">AMOUNT</th><th aria-label="Actions"/></tr></thead><tbody>{eligible.map(s=><tr key={s.id}><td><span className="sale-date"><i className="table-check"><Check size={11}/></i><span>{dateLabel(s.date)}</span></span></td><td className="business-cell">{s.business || '—'}</td><td><span className="plan-chip">{s.incomeType && s.incomeType!=='sales' ? s.incomeType : 'Sales revenue'}</span></td><td className="ref-cell">{s.reference || '—'}</td><td className="amount-cell">{currencyKobo(s.amountKobo ?? Math.round(s.amount * 100))}</td><td><div className="row-actions"><button aria-label="Edit sale" onClick={()=>{setEditing(s);setModal('edit')}}><Pencil size={15}/></button><button aria-label="Delete sale" onClick={()=>removeSale(s)}><Trash2 size={15}/></button></div></td></tr>)}</tbody></table></div> : <div className="empty-state"><span className="empty-icon"><Activity size={19}/></span><strong>No sales yet</strong><p>Record your first payment and start building momentum.</p><button className="text-button" onClick={()=>setModal('add')}><Plus size={16}/> Add your first income</button></div>}</section>
      <footer className="footer"><span>Made for the long run <span>·</span> Nile</span><span>Syncs to your signed-in devices.</span></footer>
      </>}
      {activeTab==='expenses'&&<ExpensesView sales={saved.sales} expenses={saved.expenses} today={today()} budgetKobo={saved.monthlyExpenseBudgetKobo??0} customCategories={saved.customCategories??[]} onSave={saveExpense} onDelete={removeExpense} onBudget={setExpenseBudget} onAddCategory={addExpenseCategory}/>}
      {activeTab==='overview'&&<OverviewView sales={saved.sales} expenses={saved.expenses} today={today()} onExport={exportCashFlowCsv}/>}
    </main>
    {modal && <SaleModal initial={editing} syncStatus={syncStatus} onClose={()=>{setModal(null);setEditing(null)}} onSave={saveSale}/>}
    {toast && <div role="status" className="toast"><span className="toast-check"><Check size={14}/></span>{toast}<button aria-label="Dismiss" onClick={()=>setToast('')}><X size={15}/></button></div>}
  </div>;
}
function shiftMonth(value: string, n: number) { const [y,m]=value.split('-').map(Number); const d=new Date(Date.UTC(y,m-1+n,1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}`; }
function monthTitle(value: string) { const [y,m]=value.split('-').map(Number); return new Intl.DateTimeFormat('en-NG',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(y,m-1,1))); }
function Calendar({month,daily}:{month:string;daily:Record<string,number>}) {
  const [year,monthNum]=month.split('-').map(Number); const first=new Date(Date.UTC(year,monthNum-1,1)).getUTCDay(); const days=new Date(Date.UTC(year,monthNum,0)).getUTCDate();
  const cells = Array.from({length:Math.ceil((first+days)/7)*7},(_,i)=>{const day=i-first+1;return day<1||day>days?null:`${month}-${String(day).padStart(2,'0')}`;});
  return <div className="calendar-grid"><div className="weekdays">{['S','M','T','W','T','F','S'].map((d,i)=><span key={`${d}${i}`}>{d}</span>)}</div><div className="days-grid">{cells.map((date,i)=>{if(!date)return <span className="day-empty" key={`empty${i}`}/>;const amount=daily[date]??0;const todayFlag=date===today();return <div key={date} className={`day-cell ${amount?'has-sale':''} ${todayFlag?'today':''}`} title={amount?`${dateLabel(date)} · ${currency(amount)}`:dateLabel(date)}><span>{Number(date.slice(-2))}</span>{amount>0&&<small>{shortCurrency(amount)}</small>}</div>;})}</div></div>;
}
function SaleModal({initial,syncStatus,onClose,onSave}:{initial:Sale|null;syncStatus:SyncStatus;onClose:()=>void;onSave:(sale:Sale)=>void}) {
  const initialKobo = initial ? saleAmountKobo(initial) : 0;
  const [amount,setAmount]=useState(initial?formatKobo(initialKobo):'');
  const [business,setBusiness]=useState(initial?.business??'');
  const [date,setDate]=useState(initial?.date??today());
  const [plan,setPlan]=useState<Sale['plan']>(initial?.plan??'Starter');
  const [incomeType,setIncomeType]=useState<IncomeType>(initial?.incomeType??'sales');
  const [classification,setClassification]=useState<MoneyScope>(initial?.classification??'business');
  const [reference,setReference]=useState(initial?.reference??'');
  const [error,setError]=useState('');
  function submit(e:React.FormEvent) {
    e.preventDefault(); const amountKobo=parseNgnToKobo(amount);
    if(!amountKobo){setError('Enter an amount greater than ₦0 with up to two decimals.');return;}
    if(!date){setError('Choose a payment date.');return;}
    onSave({id:initial?.id??crypto.randomUUID(),amount:amountKobo/100,amountKobo,business:business.trim()||undefined,date,plan,incomeType,classification,reference:reference.trim()||undefined,createdAt:initial?.createdAt??new Date().toISOString(),updatedAt:new Date().toISOString()});
  }
  return <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><section className="sale-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-head"><div><div className="eyebrow"><span className="eyebrow-line"/> {initial?'UPDATE RECORD':'NEW PAYMENT'}</div><h2 id="modal-title">{initial?'Edit payment':'Add income'}</h2></div><button className="icon-button" aria-label="Close" onClick={onClose}><X size={19}/></button></div><form onSubmit={submit}><label className="form-label" htmlFor="amount">AMOUNT <span>NGN</span></label><div className="amount-input-wrap"><span>₦</span><input autoFocus id="amount" inputMode="decimal" placeholder="0.00" value={amount} onChange={e=>{setAmount(e.target.value);setError('')}} /></div><div className="quick-amounts">{[10_000,15_000,25_000].map(n=><button type="button" key={n} onClick={()=>setAmount(String(n))}>+ ₦{money(n)}</button>)}</div><label className="form-label" htmlFor="income-type">INCOME TYPE</label><select className="form-input" id="income-type" value={incomeType} onChange={e=>setIncomeType(e.target.value as IncomeType)}>{INCOME_TYPES.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}</select>{incomeType!=='sales'&&<p className="income-type-note">This payment stays out of your ₦10M sales challenge.</p>}<label className="form-label" htmlFor="business">BUSINESS NAME <small>OPTIONAL</small></label><input className="form-input" id="business" placeholder="e.g. Cedar & Co." value={business} onChange={e=>setBusiness(e.target.value)}/><div className="form-two-col"><div><label className="form-label" htmlFor="payment-date">PAYMENT DATE</label><input className="form-input" id="payment-date" type="date" value={date} onChange={e=>setDate(e.target.value)}/></div><div><label className="form-label" htmlFor="income-class">CLASSIFICATION</label><select className="form-input" id="income-class" value={classification} onChange={e=>setClassification(e.target.value as MoneyScope)}><option value="business">Business</option><option value="personal">Personal</option></select></div></div>{incomeType==='sales'&&<><label className="form-label" htmlFor="plan">PLAN</label><select className="form-input" id="plan" value={plan} onChange={e=>setPlan(e.target.value as Sale['plan'])}>{['Starter','Growth','Premium','Other'].map(p=><option key={p}>{p}</option>)}</select></>}<label className="form-label" htmlFor="reference">PAYMENT REFERENCE <small>OPTIONAL</small></label><input className="form-input" id="reference" placeholder="Transaction ID or note" value={reference} onChange={e=>setReference(e.target.value)}/>{error&&<p className="form-error">{error}</p>}<button className="save-button" type="submit">{initial?'Save changes':'Save income'} <span>→</span></button><p className="modal-privacy"><span className="privacy-dot"/> {syncStatus==='synced'?'Saved to your private account and this device.':'Saved locally; sync resumes when connected.'}</p></form></section></div>;
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
