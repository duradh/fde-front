import React, { useCallback, useEffect, useState } from 'react';
import WorkflowTracker from './WorkflowTracker';
import WorkspaceDashboard from './WorkspaceDashboard';
import WorkspaceNavbar from './WorkspaceNavbar';
import CaseQueue from './CaseQueue';
import GlobalSearchPage from './GlobalSearchPage';
import GatewayDashboard from './GatewayDashboard';
import RagEvaluationDashboard from './RagEvaluationDashboard';
import CopilotChat from './CopilotChat';
import RoiCalculator from './RoiCalculator';
import { CaseFieldProvenance, FieldProvenance, SupplementalInformationForm, WorkflowMetrics } from './WorkflowMetrics';
import './workflow.css';
import './workflow-enhancements.css';
import './workspace.css';
import './mobile-review.css';
import './global-search-summary.css';
import './review-notes.css';
import { Activity, AlertCircle, CheckCircle2, Clock3, LogOut } from 'lucide-react';

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/+$/, '');
const API = `${API_BASE_URL}/api`;
const apiFetch = (url, options = {}) => fetch(url, {
  ...options,
  headers: { 'ngrok-skip-browser-warning': 'true', ...(options.headers || {}) },
});

function Login({ onLogin }) {
  const [demoUsers, setDemoUsers] = useState([]);
  const [demoRole, setDemoRole] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadingRoles, setLoadingRoles] = useState(true);
  useEffect(() => {
    let active = true;
    apiFetch(`${API}/auth/demo-users`)
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || 'Could not load demo roles.');
        if (!data.enabled || !data.users?.length) throw new Error('Demo sign-in is not enabled on the backend.');
        if (active) {
          setDemoUsers(data.users);
          setDemoRole(current => data.users.some(user => user.role === current) ? current : data.users[0].role);
        }
      })
      .catch(err => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoadingRoles(false); });
    return () => { active = false; };
  }, []);
  async function demoSignIn(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await apiFetch(`${API}/auth/demo-token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: demoRole }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Demo sign-in failed.');
      onLogin(data.access_token);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return <main className="login-wrap"><form className="login-card" onSubmit={demoSignIn}>
    <a className="dashboard-link" href="/dashboard">View public dashboard</a>
    <div className="brand"><div className="logo"><Activity/></div><div><b>CareFlow</b><small>PRIOR AUTHORIZATION</small></div></div>
    <h1>Choose a role</h1>
    <p>Select a demo role to continue.</p>
    {error && <div className="error" role="alert">{error}</div>}
    <div className="demo-login">
      <small>DEMO MODE · SYNTHETIC RECORDS ONLY</small>
      <label htmlFor="demo-role">Sign in as
        <select id="demo-role" value={demoRole} onChange={event => setDemoRole(event.target.value)} disabled={loadingRoles || !demoUsers.length}>
          {demoUsers.map(item => <option key={item.role} value={item.role}>{item.label}</option>)}
        </select>
      </label>
      <button type="submit" className="demo-button" disabled={loadingRoles || busy || !demoUsers.length}>
        {loadingRoles ? 'Loading roles…' : busy ? 'Signing in…' : 'Continue to demo'}
      </button>
    </div>
  </form></main>;
}

export default function App() {
  const [token, setToken] = useState(''); const [user, setUser] = useState(null);
  const isPublicDashboard = window.location.pathname === '/dashboard';
  const isGatewayDashboard = window.location.pathname === '/gateway';
  const isRagEvaluationDashboard = window.location.pathname === '/evaluations';
  const [page, setPage] = useState('dashboard');
  const [caseFilter,setCaseFilter] = useState('all');
  const [cases, setCases] = useState([]); const [selected, setSelected] = useState(''); const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');
  const [reviewNote,setReviewNote]=useState(''); const [reviewNoteBusy,setReviewNoteBusy]=useState(false); const [reviewNoteError,setReviewNoteError]=useState('');
  const [closingComment,setClosingComment]=useState('');
  const headers = useCallback((extra={}) => ({ ...extra, Authorization: `Bearer ${token}` }), [token]);
  const request = useCallback(async (url, options={}) => {
    const response = await apiFetch(`${API}${url}`, { ...options, headers: headers(options.headers || {}) });
    const data = await response.json().catch(()=>({}));
    if (response.status === 401) { setToken(''); setUser(null); throw new Error('Session expired. Please sign in again.'); }
    if (!response.ok) throw new Error(data.detail || 'Request failed');
    return data;
  }, [headers]);
  useEffect(()=>{if(isPublicDashboard||isGatewayDashboard||isRagEvaluationDashboard){document.body.classList.add('public-dashboard');return()=>document.body.classList.remove('public-dashboard');}},[isPublicDashboard,isGatewayDashboard,isRagEvaluationDashboard]);
  useEffect(()=>{if(user?.role)document.body.dataset.viewerRole=user.role;else delete document.body.dataset.viewerRole;return()=>{delete document.body.dataset.viewerRole;};},[user?.role]);
  useEffect(()=>{const syncCriteria=event=>setDetail(current=>current?.case_id===event.detail?.caseId?{...current,criteria:event.detail.criteria}:current);window.addEventListener('careflow-criteria-updated',syncCriteria);return()=>window.removeEventListener('careflow-criteria-updated',syncCriteria);},[]);
  const loadCases = useCallback(async () => { try { const rows=await request('/cases'); setCases(rows); if (!selected && rows.length) setSelected(rows[0].case_id); setError(''); } catch(err) { setError(err.message); } }, [request, selected]);
  const openCase = useCallback(async (id, scrollToDetail = false) => { setSelected(id); setReviewNote(''); setReviewNoteError(''); setClosingComment(''); try { setDetail(await request(`/cases/${id}`)); if(scrollToDetail&&window.matchMedia('(max-width: 700px)').matches) window.requestAnimationFrame(()=>document.querySelector('.detail .case-title')?.scrollIntoView({behavior:'smooth',block:'start'})); } catch(err) { setError(err.message); } }, [request]);
  useEffect(()=>{ if(!token) {setUser(null);setCases([]);setDetail(null);setPage('dashboard');return;} request('/auth/me').then(profile=>{setUser(profile);if(['intake_coordinator','provider'].includes(profile.role))setPage('intake');}).catch(err=>setError(err.message)); },[token,request]);
  useEffect(()=>{ if(user && user.role!=='administrator') loadCases(); },[user,loadCases]);
  useEffect(()=>{ if(selected && user && user.role!=='administrator') openCase(selected); },[selected,user?.role]);

  async function logout() { try { await request('/auth/logout',{method:'POST'}); } catch {} setToken('');setUser(null); }
  async function addReviewerNote(event) { event.preventDefault();if(!reviewNote.trim()||!selected)return;setReviewNoteBusy(true);setReviewNoteError('');try{const saved=await request(`/cases/${encodeURIComponent(selected)}/review-notes`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({note:reviewNote.trim()})});setDetail(current=>current?.case_id===selected?{...current,reviewer_notes:[...(current.reviewer_notes||[]),saved]}:current);setReviewNote('');}catch(err){setReviewNoteError(err.message);}finally{setReviewNoteBusy(false);} }
  async function decide(decision) { const reason=decision==='denied'?window.prompt('Enter the policy-based reason:'):null;if(decision==='denied'&&!reason)return;try{await request(`/cases/${selected}/decision`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({decision,reason,closing_comment:closingComment.trim()||null})});setClosingComment('');await loadCases();await openCase(selected);}catch(err){setError(err.message);} }
  if(isPublicDashboard) return <PublicDashboard request={request}/>;
  if(isGatewayDashboard) return <GatewayDashboard request={request}/>;
  if(isRagEvaluationDashboard) return <RagEvaluationDashboard request={request}/>;
  if(!token) return <Login onLogin={setToken}/>;
  if(!user) return <main className="login-wrap"><div className="login-card">{error||'Loading your account…'}</div></main>;
  if(page==='intake' && ['intake_coordinator','provider'].includes(user.role)) return <RequesterIntake request={request} user={user} onLogout={logout} onViewDashboard={()=>setPage('dashboard')} onViewCases={()=>setPage('cases')}/>;
  if(page==='metrics' && ['administrator','nurse_reviewer','physician_reviewer'].includes(user.role)) return <MetricsDashboard request={request} user={user} onBack={()=>setPage('cases')} onLogout={logout}/>;
  if(user.role==='administrator') return <AdminPanel request={request} user={user} onLogout={logout} onMetrics={()=>setPage('metrics')}/>;
  const fmt=x=>x?new Date(x).toLocaleString():'';
  return <div className="app"><WorkspaceNavbar page={page} onNavigate={setPage} caseCount={cases.length}/><main><header><div><h1>{page==='dashboard'?'Dashboard':page==='global-search'?'Global Search':'Cases'}</h1><p>{page==='dashboard'?'Queue health and work that needs attention':page==='global-search'?'Search requests and inspect BM25 matches':'Review and manage requests'}</p></div><div className="actions"><span>{user.username} · {user.role.replaceAll('_',' ')}</span><button className="iconbtn" onClick={loadCases} aria-label="Refresh cases">↻</button><button className="iconbtn" onClick={logout} aria-label="Sign out"><LogOut size={17}/></button></div></header>{error&&<div className="error">{error}</div>}{page==='dashboard'&&<WorkspaceDashboard cases={cases} onOpenCases={filter=>{setCaseFilter(filter);setPage('cases');}} onOpenCase={id=>{setCaseFilter('all');setPage('cases');openCase(id,true);}}/>}{page==='global-search'&&<GlobalSearchPage request={request}/>}{page==='cases'&&<><WorkflowTracker request={request}/><div className="layout"><CaseQueue cases={cases} selected={selected} onOpenCase={id=>openCase(id,true)} filter={caseFilter} onFilter={setCaseFilter}/><section className="detail">{detail?<><div className="case-title"><div><span className="eyebrow">CASE {detail.case_id}</span><h2>{detail.service_name}</h2><p>{detail.member_id} · {detail.provider_npi} · {detail.channel}{detail.service_date?` ? Service date ${detail.service_date}`:''}</p></div><span className="badge blue">{detail.status.replaceAll('_',' ')}</span></div><WorkflowTracker request={request} caseId={detail.case_id}/>{['nurse_reviewer','physician_reviewer'].includes(user.role)&&detail.status!=='decided'&&<><div className="decision-comment"><label htmlFor="closing-comment">Closing comment <small>(optional)</small><textarea id="closing-comment" value={closingComment} onChange={event=>setClosingComment(event.target.value)} maxLength="2000" rows="2" placeholder="Add a short note to the decision history"/></label></div><div className="decision-actions"><button onClick={()=>decide('approved')}>Record approval</button>{user.role==='physician_reviewer'&&<button className="deny" onClick={()=>decide('denied')}>Record denial</button>}</div></>}<div className="recommend"><div className="round"><CheckCircle2/></div><div><small>AI RECOMMENDATION</small><b>{detail.recommendation.replaceAll('_',' ')}</b><p>Recommendation only. A clinician makes the final decision.</p></div></div><CaseFieldProvenance intake={detail.intake_fields}/><div className="block"><div className="sectionhead"><h3>Policy criteria</h3><span>{detail.criteria?.length||0} checks</span></div>{detail.criteria?.map((c,i)=><div className="criterion" key={i}><div className="row"><b>{c.criterion}</b><span className={'badge '+(c.result==='met'?'green':c.result==='not_met'?'red':'amber')}>{c.result==='not_met'?'Not met':c.result==='met'?'Met':'Unclear'}</span></div><p>{c.evidence||'No supporting evidence found in submitted text.'}</p>{c.citation&&<small className="citation">↳ {c.citation}</small>}</div>)}</div>{detail.missing_info?.length>0&&<div className="missing"><AlertCircle/><div><b>Information needed</b><p>{detail.missing_info.join(', ')}</p></div></div>}<div className="block clinical-notes-block"><details className="clinical-notes-disclosure"><summary>Clinical notes <span>Click to expand</span></summary><p className="notes">{detail.clinical_text||'Clinical details are restricted for this role.'}</p></details>{['nurse_reviewer','physician_reviewer'].includes(user.role)&&<div className="reviewer-notes"><h4>Reviewer notes</h4>{(detail.reviewer_notes||[]).map(note=><article className="reviewer-note" key={note.note_id}><div><b>{note.author}</b><span>{note.actor_role.replaceAll('_',' ')}</span><time>{new Date(note.created_at).toLocaleString()}</time></div><p>{note.note}</p></article>)}{detail.status==='decided'?<p className="review-note-closed">This request is closed; new review notes can no longer be added.</p>:<form onSubmit={addReviewerNote}><label htmlFor="reviewer-note-input">Add an internal review note<textarea id="reviewer-note-input" value={reviewNote} onChange={event=>setReviewNote(event.target.value)} maxLength="4000" rows="3" placeholder="Record an observation or review note..." required/></label>{reviewNoteError&&<p className="review-note-error" role="alert">{reviewNoteError}</p>}<button disabled={reviewNoteBusy||!reviewNote.trim()}>{reviewNoteBusy?'Saving...':'Add note'}</button></form>}</div>}</div><CopilotChat key={detail.case_id} request={request} caseData={detail}/></>:<div className="empty">Select a case to review</div>}</section></div></>}</main></div>;
}

function MetricsDashboard({request,user,onBack,onLogout}) {
  const [data,setData]=useState(null); const [error,setError]=useState(''); const [busy,setBusy]=useState(false);
  const [evalBusy,setEvalBusy]=useState(false); const [evalError,setEvalError]=useState(''); const [evalResult,setEvalResult]=useState(null); const [evalJobId,setEvalJobId]=useState('');
  const refresh=useCallback(async()=>{setBusy(true);try{setData(await request('/metrics/overview?days=30'));setError('');}catch(e){setError(e.message);}finally{setBusy(false);}},[request]);
  useEffect(()=>{refresh();},[refresh]);
  async function runRagEvaluation(){setEvalBusy(true);setEvalError('');setEvalResult(null);try{const job=await request('/evaluations/rag',{method:'POST'});setEvalJobId(job.job_id);}catch(e){setEvalError(e.message);setEvalBusy(false);}}
  useEffect(()=>{if(!evalJobId)return;let active=true;let checking=false;async function check(){if(checking)return;checking=true;try{const job=await request(`/evaluations/rag/${encodeURIComponent(evalJobId)}`);if(!active)return;if(job.status==='completed'){setEvalResult(job.result);setEvalBusy(false);setEvalJobId('');await refresh();}else if(job.status==='failed'){setEvalError(job.error||'RAG evaluation failed.');setEvalBusy(false);setEvalJobId('');}}catch(e){if(active){setEvalError(e.message);setEvalBusy(false);setEvalJobId('');}}finally{checking=false;}}check();const timer=window.setInterval(check,2500);return()=>{active=false;window.clearInterval(timer);};},[evalJobId,request,refresh]);
  const summary=data?.summary||{}; const maxTokens=Math.max(1,...(data?.daily||[]).map(x=>x.tokens));
  const savedRagRuns=(data?.evaluations||[]).filter(run=>run.evaluator==='RAG retrieval + DeepEval'&&run.label.includes('cms-ncd-rag-golden-v2'));
  return <main className="admin-wrap metrics-wrap"><header><div><h1>Performance & quality</h1><p>AI usage, service health, and evaluation results · {user.username}</p></div><div className="actions"><button onClick={refresh} disabled={busy}>{busy?'Refreshing…':'Refresh'}</button><button onClick={onBack}>Back to workbench</button><button onClick={onLogout}>Sign out</button></div></header>{error&&<div className="error">{error}</div>}<p className="metrics-note">Aggregate operational metadata only. Prompts and clinical case text are not stored. Workflow extraction and safety checks use synthetic regression fixtures; the RAG golden set uses source CMS policy records.</p><section className="stats metrics-cards"><article><small>MODEL REQUESTS</small><b>{summary.requests||0}</b><span>{summary.successes||0} successful · {summary.errors||0} errors</span></article><article><small>TOKEN USAGE</small><b>{(summary.total_tokens||0).toLocaleString()}</b><span>{(summary.input_tokens||0).toLocaleString()} in · {(summary.output_tokens||0).toLocaleString()} out</span></article><article><small>LATENCY</small><b>{Math.round(summary.avg_latency_ms||0)} ms</b><span>P95 {Math.round(summary.p95_latency_ms||0)} ms</span></article><article><small>GUARDRAILS</small><b>{summary.guardrail_triggers||0}</b><span>Safe fallback responses</span></article></section><section className="admin-card"><h2>Daily token usage (30 days)</h2>{!data?.daily?.length&&<p>No model calls recorded yet.</p>}<div className="usage-bars">{(data?.daily||[]).map(day=><div className="usage-day" key={day.date} title={`${day.date}: ${day.tokens} tokens`}><div style={{height:`${Math.max(4,day.tokens/maxTokens*100)}%`}}/><small>{day.date.slice(5)}</small></div>)}</div></section><section className="admin-card"><h2>Usage by operation and model</h2>{(data?.breakdown||[]).map(row=><div className="admin-user" key={`${row.operation}-${row.model}`}><span><b>{row.operation}</b><small>{row.model}</small></span><span>{row.calls} calls · {row.tokens.toLocaleString()} tokens · {row.errors} errors</span></div>)}</section><section className="admin-card rag-eval-card"><div className="rag-eval-heading"><div><h2>RAG evaluation - held-out golden set</h2><p>Eight CMS NCD title queries - retrieval ranking plus answer relevance, faithfulness, and context relevance. Passing threshold: 0.70 average per metric.</p></div><button onClick={runRagEvaluation} disabled={evalBusy}>{evalBusy?'Running evaluation...':'Run RAG evaluation'}</button></div>{evalBusy&&<p role="status">Retrieving CMS policy evidence, generating answers, and scoring them. This may take several minutes.</p>}{evalError&&<div className="error" role="alert">{evalError}</div>}{evalResult&&<div className="rag-eval-result"><div className="rag-eval-summary"><b>{evalResult.passed} passed - {evalResult.failed} below threshold</b><span>{evalResult.sample_count} held-out queries - {evalResult.retrieval_mode} retrieval - {(evalResult.duration_ms/1000).toFixed(1)}s</span></div><div className="rag-score-grid">{Object.entries(evalResult.scores||{}).map(([name,value])=><div className="rag-score" key={name}><div><span>{name.replaceAll('_',' ')}</span><b>{Math.round(value*100)}%</b></div><div className="rag-score-track"><i style={{width:`${Math.max(0,Math.min(value,1)*100)}%`}}/></div></div>)}</div><small>hit@5 and recall@5 find the expected policy; precision@5 measures ranking density; MRR rewards a higher rank; nDCG@5 discounts lower ranks. Judge scores are estimates, not clinical validation.</small></div>}<h3>Saved evaluation runs</h3>{!savedRagRuns.length&&<p>No CMS golden-set evaluation runs recorded yet.</p>}{savedRagRuns.map((run,i)=><div className="eval-row" key={`${run.created_at}-${i}`}><b>{run.label}</b><small>{run.evaluator} · {run.sample_count} golden-set queries · {run.passed} checks passed / {run.failed} failed</small><code>{JSON.stringify(run.scores)}</code></div>)}</section></main>;
}

function RequesterIntake({request,user,onLogout,onViewDashboard,onViewCases}) {
  const [file,setFile]=useState(null); const [document,setDocument]=useState(null); const [draft,setDraft]=useState(null);
  const [busy,setBusy]=useState(false); const [error,setError]=useState(''); const [created,setCreated]=useState(null); const [showCases,setShowCases]=useState(false); const [cases,setCases]=useState([]); const [providerTab,setProviderTab]=useState('new');
  useEffect(()=>{if(user.role!=='provider')return;let active=true;const refresh=async()=>{try{const rows=await request('/cases');if(active)setCases(rows);}catch(e){if(active)setError(e.message);}};refresh();const timer=window.setInterval(refresh,5000);return()=>{active=false;window.clearInterval(timer);};},[request,user.role]);
  async function openProviderTab(tab){setProviderTab(tab);setShowCases(tab!=='new');if(tab!=='new'){try{setCases(await request('/cases'));}catch(e){setError(e.message);}}}
  async function toggleCases(){if(!showCases){try{setCases(await request('/cases'));setShowCases(true);}catch(e){setError(e.message);}}else setShowCases(false);}
  async function preview(event){event.preventDefault();if(!file)return;setBusy(true);setError('');setCreated(null);try{const form=new FormData();form.append('file',file);const result=await request('/intake/documents/preview',{method:'POST',body:form});setDocument(result);setDraft(result.fields);}catch(e){setError(e.message);}finally{setBusy(false);}}
  function update(key,value){setDraft(current=>({...current,[key]:value}));}
  async function submit(event){event.preventDefault();if(!document||!draft)return;setBusy(true);setError('');try{const body={...draft,service_date:draft.service_date||null,diagnosis_codes:Array.isArray(draft.diagnosis_codes)?draft.diagnosis_codes:draft.diagnosis_codes.split(',').map(x=>x.trim()).filter(Boolean)};const result=await request(`/intake/documents/${document.document_id}/submit`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});setCreated(result.case_id);setDocument(null);setDraft(null);setFile(null);}catch(e){setError(e.message);}finally{setBusy(false);}}
  return <main className="admin-wrap requester-wrap">
    <header>
      <div>
        <button type="button" className="requester-home" onClick={onViewDashboard} aria-label="CareFlow dashboard">
          <span className="logo"><Activity size={18}/></span><b>CareFlow</b>
        </button>
        <h1>New prior authorization request</h1>
        <p>Upload clinical documents, review OCR suggestions, and submit · {user.username}</p>
      </div>
      <div className="actions">
        {user.role==='provider'?<nav className="provider-tabs" aria-label="Provider workspace">
          <button className={providerTab==='new'?'active':''} onClick={()=>openProviderTab('new')}>New request</button>
          <button className={providerTab==='requests'?'active':''} onClick={()=>openProviderTab('requests')}>My requests</button>
          <button className={providerTab==='alerts'?'active':''} onClick={()=>openProviderTab('alerts')}>Alerts <span className="provider-alert-count">{cases.filter(item=>item.status==='needs_information').length}</span></button>
        </nav>:<nav className="provider-tabs" aria-label="Intake workspace">
          <button className={providerTab==='new'?'active':''} onClick={()=>openProviderTab('new')}>New request</button>
          <button className={providerTab==='requests'?'active':''} onClick={()=>openProviderTab('requests')}>Request queue <span className="provider-alert-count intake-count">{cases.length}</span></button>
        </nav>}
        <button onClick={onLogout}>Sign out</button>
      </div>
    </header>
    {error&&<div className="error">{error}</div>}{created&&<div className="success-banner"><b>Request submitted: {created}</b><span>It is now in the review queue.</span><button onClick={onViewCases}>Open case queue</button></div>}
    {showCases&&!(user.role==='provider'&&providerTab==='alerts')&&<section className="admin-card"><h2>{user.role==='provider'?'My requests':'Request queue'}</h2><SupplementalInformationForm request={request} cases={cases} onUpdated={()=>request('/cases').then(setCases)}/>{cases.map(item=><article className="intake-case" key={item.case_id}><div className="intake-case-head"><span><b>{item.service_name}</b><small>{item.case_id}</small></span><span className={'badge '+(item.urgency==='expedited'?'red':'gray')}>{item.urgency}</span></div><div className="intake-case-meta"><span>Status: <b>{item.status.replaceAll('_',' ')}</b></span><span>Due: <b>{item.due_at?new Date(item.due_at).toLocaleString():'Not set'}</b></span></div><p className="intake-next-action"><b>Next action:</b> {item.status==='needs_information'?'Provider must submit the requested details.':item.status==='decided'?'Request is closed.':'Review the request and request missing details if needed.'}</p>{item.status==='needs_information'&&<div className="provider-alert"><b>{user.role==='provider'?'Action needed: details requested':'Waiting for provider details'}</b><p>{(item.missing_info||[]).join(', ')||'Review the request history for details.'}</p></div>}{user.role==='intake_coordinator'&&item.status!=='needs_information'&&item.status!=='decided'&&<IntakeInformationRequest request={request} caseId={item.case_id} onRequested={()=>request('/cases').then(setCases)}/>}</article>)}{!cases.length&&<p>No submitted requests yet.</p>}</section>}
    {user.role==='provider'&&providerTab==='alerts'&&<section className="admin-card provider-alerts-page"><h2>Alerts requiring your action</h2><p>These requests need additional details before review can continue.</p>{cases.filter(item=>item.status==='needs_information').map(item=><ProviderAlertCard key={item.case_id} item={item} request={request} onUpdated={()=>request('/cases').then(setCases)}/>)}{!cases.some(item=>item.status==='needs_information')&&<div className="provider-alert-empty"><b>No alerts right now</b><p>This provider has no requests waiting for information. Alerts refresh automatically every five seconds.</p></div>}</section>}
    {providerTab==='new'&&<section className="admin-card"><h2>1 · Upload a request document</h2><p>Text-based PDFs are read directly. Scanned PDFs use local Tesseract OCR when installed. The PDF, extracted text, suggestions, processing method, and result are saved with the request in SQLite.</p><form className="upload-form" onSubmit={preview}><label>PDF document<input type="file" accept="application/pdf,.pdf" onChange={e=>setFile(e.target.files?.[0]||null)} required/></label><button disabled={!file||busy}>{busy?'Reading document…':'Upload and read PDF'}</button></form><div className="sample-documents"><b>Or download a synthetic sample PDF to try:</b>
      <a href={`${API.replace(/\/api$/,'')}/sample-uploads/sample_mri_complete.pdf`} download>Complete lumbar MRI</a>
      <a href={`${API.replace(/\/api$/,'')}/sample-uploads/sample_physical_therapy.pdf`} download>Physical therapy request</a>
      <a href={`${API.replace(/\/api$/,'')}/sample-uploads/sample_missing_details.pdf`} download>Request with missing details</a>
      <a href={`${API.replace(/\/api$/,'')}/sample-uploads/sample_mri_lumbar_conservative_care.pdf`} download>Lumbar MRI after conservative care</a>
      <a href={`${API.replace(/\/api$/,'')}/sample-uploads/sample_mri_lumbar_urgent.pdf`} download>Urgent lumbar MRI</a>
      <a href={`${API.replace(/\/api$/,'')}/sample-uploads/sample_pt_knee_complete_plan.pdf`} download>Knee therapy with visit plan</a>
      <a href={`${API.replace(/\/api$/,'')}/sample-uploads/sample_pt_shoulder_missing_plan.pdf`} download>Shoulder therapy missing plan</a>
      <a href={`${API.replace(/\/api$/,'')}/sample-uploads/sample_mri_lumbar_no_prior_therapy.pdf`} download>Lumbar MRI without prior therapy</a>
      <a href={`${API.replace(/\/api$/i,'')}/sample-uploads/sample_mri_3_week_back_pain_60_page_packet.pdf`} download>60-page lumbar MRI packet (3 weeks of pain)</a>
    </div>{document&&<p className="upload-meta">Read {document.page_count} pages using {document.ocr_method} in {Math.round(document.processing_ms)} ms · SHA-256 {document.file_sha256.slice(0,16)}…</p>}</section>}
    {draft&&providerTab==='new'&&<section className="admin-card"><h2>2 · Review and correct extracted details</h2><p>These are suggestions from the document. Check every field before submission.</p><FieldProvenance document={document} draft={draft}/><form className="request-form" onSubmit={submit}><label>Member ID<input value={draft.member_id||''} onChange={e=>update('member_id',e.target.value)} required/></label><label>Provider NPI<input value={user.role==='provider'?user.provider_npi:(draft.provider_npi||'')} readOnly={user.role==='provider'} onChange={e=>update('provider_npi',e.target.value)} minLength="10" maxLength="10" required/></label><label>Requested service<select value={draft.service_code||''} onChange={e=>update('service_code',e.target.value)} required><option value="">Select service</option><option value="MRI-LSPINE">Lumbar spine MRI</option><option value="PT-THERAPY">Physical therapy</option></select></label><label>Diagnosis codes<input value={(draft.diagnosis_codes||[]).join(', ')} onChange={e=>update('diagnosis_codes',e.target.value)} placeholder="Example: M54.16"/></label><label>Date of service<input type="date" value={draft.service_date||''} onChange={e=>update('service_date',e.target.value)}/></label><label>Urgency<select value={draft.urgency||'standard'} onChange={e=>update('urgency',e.target.value)}><option value="standard">Standard</option><option value="expedited">Expedited</option></select></label><label className="full-field">Clinical text from document<textarea rows="9" value={draft.clinical_text||''} onChange={e=>update('clinical_text',e.target.value)} required/></label><div className="full-field form-actions"><button disabled={busy}>{busy?'Submitting…':'Submit request'}</button><button type="button" className="secondary-button" disabled={busy} onClick={()=>{setDraft(null);setDocument(null);}}>Discard draft</button></div></form></section>}
    {providerTab==='new'&&<aside className="metrics-note requester-note">Document information is stored in SQLite and is visible only through authenticated request and review workflows. The public performance dashboard shows counts and processing metrics, never uploaded document content.</aside>}
  </main>;
}

function ProviderAlertCard({item,request,onUpdated}) {
  const [text,setText]=useState('');const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [sent,setSent]=useState(false);
  async function submit(event){event.preventDefault();if(text.trim().length<20)return;setBusy(true);setError('');try{await request(`/cases/${encodeURIComponent(item.case_id)}/information`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({clinical_text:text.trim()})});setSent(true);onUpdated?.();}catch(err){setError(err.message);}finally{setBusy(false);}}
  return <article className="provider-alert-card"><div className="intake-case-head"><span><b>{item.service_name}</b><small>{item.case_id}</small></span><span className={'badge '+(item.urgency==='expedited'?'red':'gray')}>{item.urgency}</span></div><p className="provider-alert"><b>Additional information requested</b><span>{(item.missing_info||[]).join(', ')||'Please review the request details.'}</span></p><div className="intake-case-meta"><span>Request deadline: <b>{item.due_at?new Date(item.due_at).toLocaleString():'Not set'}</b></span></div>{sent?<p className="provider-alert-success" role="status">Your additional information was submitted. The request is back in review.</p>:<form className="provider-repair-form" onSubmit={submit}><label htmlFor={'provider-repair-'+item.case_id}>Add the requested clinical details<textarea id={'provider-repair-'+item.case_id} rows="4" minLength="20" maxLength="200000" value={text} onChange={event=>setText(event.target.value)} placeholder="Enter the missing details or clarify the request" required/></label>{error&&<p className="error" role="alert">{error}</p>}<button disabled={busy||text.trim().length<20}>{busy?'Publishing...':'Publish additional information'}</button></form>}</article>;
}

function IntakeInformationRequest({request,caseId,onRequested}) {
  const [details,setDetails]=useState(''); const [note,setNote]=useState(''); const [busy,setBusy]=useState(false); const [error,setError]=useState(''); const [sent,setSent]=useState(false);
  async function submit(event){event.preventDefault();const missing_info=details.split(/[\n,;]+/).map(value=>value.trim()).filter(Boolean);if(!missing_info.length){setError('Enter at least one missing detail.');return;}setBusy(true);setError('');try{await request(`/cases/${encodeURIComponent(caseId)}/request-information`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({missing_info,note:note.trim()||null})});setSent(true);onRequested?.();}catch(err){setError(err.message);}finally{setBusy(false);}}
  if(sent)return <p className="provider-alert" role="status">Provider alert sent. Request is now waiting for more information.</p>;
  return <details className="intake-repair"><summary>Review and request missing details</summary><form onSubmit={submit}><label>Details the provider must supply<textarea rows="2" maxLength="1000" value={details} onChange={event=>setDetails(event.target.value)} placeholder="One detail per line" required/></label><label>Message to provider (optional)<input maxLength="1000" value={note} onChange={event=>setNote(event.target.value)} placeholder="Explain what needs clarification"/></label>{error&&<p className="error" role="alert">{error}</p>}<button disabled={busy}>{busy?'Sending alert?':'Send provider alert'}</button></form></details>;
}

function GatewayMonitorLink() {
  return <section className="gateway-monitor-promo"><div><b>AI Gateway</b><span>Inspect API traffic, response time, errors, and masked-field categories.</span></div><a href="/gateway">Open Gateway monitor <span aria-hidden="true">→</span></a></section>;
}

function PerformanceDashboardTabs({active}) {
  return <nav className="public-dashboard-tabs" aria-label="Performance dashboards"><a className={active==='system'?'active':''} href="/dashboard">System</a><a className={active==='gateway'?'active':''} href="/gateway">AI Gateway</a><a className={active==='evaluations'?'active':''} href="/evaluations">RAG Evaluations</a></nav>;
}

function PublicDashboard({request}) {
  const [data,setData]=useState(null); const [error,setError]=useState(''); const [busy,setBusy]=useState(false);
  const refresh=useCallback(async()=>{setBusy(true);try{setData(await request('/metrics/overview?days=30'));setError('');}catch(e){setError(e.message);}finally{setBusy(false);}},[request]);
  useEffect(()=>{refresh();const timer=setInterval(refresh,30000);return()=>clearInterval(timer);},[refresh]);
  const s=data?.summary||{}; const counts=data?.data_counts||{}; const llm=data?.llm_status||{}; const runtime=data?.backend_uptime||{}; const sessions=data?.sessions||{}; const documents=data?.document_processing||{};
  const maxTokens=Math.max(1,...(data?.daily||[]).map(x=>x.tokens));
  const stamp=value=>value?new Date(value).toLocaleString():'—';
  const duration=value=>{if(value==null)return '—';const seconds=Math.max(0,Math.floor(value));return `${Math.floor(seconds/3600)}h ${Math.floor(seconds%3600/60)}m ${seconds%60}s`;};
  const statusLabel={recently_successful:'Recent model call succeeded',configured_no_recent_success:'Configured; no successful call in 24h',gateway_unavailable:'Gateway unavailable',provider_key_missing:'Gateway online; provider key missing',not_configured:'Gateway not configured'}[llm.status]||'Checking';
  return <main className="admin-wrap metrics-wrap public-overview"><header><div><h1>System performance dashboard</h1><p>Public read-only operations overview · auto-refreshes every 30 seconds</p></div><div className="actions"><span className={'llm-status '+(llm.status==='recently_successful'?'ok':'')}>{statusLabel}</span><button onClick={refresh} disabled={busy}>{busy?'Refreshing…':'Refresh now'}</button></div></header>
    <PerformanceDashboardTabs active="system"/><WorkflowMetrics request={request}/><GatewayMonitorLink/>
    {error&&<div className="error">Could not load dashboard metrics: {error}</div>}
    <p className="metrics-note">This page is public. It displays aggregate counts and token/latency metadata only; prompts, responses, case content, member identifiers, user names, and audit details are excluded.</p>
    <section className="stats metrics-cards"><article><small>MODEL REQUESTS · 30 DAYS</small><b>{s.requests||0}</b><span>{s.successes||0} successful · {s.errors||0} errors</span></article><article><small>TOTAL TOKEN USAGE · 30 DAYS</small><b>{(s.total_tokens||0).toLocaleString()}</b><span>{(s.input_tokens||0).toLocaleString()} input · {(s.output_tokens||0).toLocaleString()} output</span></article><article><small>AVERAGE / P95 LATENCY</small><b>{Math.round(s.avg_latency_ms||0)} / {Math.round(s.p95_latency_ms||0)} ms</b><span>Across model and embedding calls</span></article><article><small>MODEL RECOVERY ESTIMATE (NOT INCIDENT MTTR)</small><b>{s.model_recovery_estimate_ms==null?'—':`${Math.round(s.model_recovery_estimate_ms)} ms`}</b><span>Time from an API error to a later success for that operation</span></article></section>
    <section className="stats metrics-cards overview-counts"><article><small>CASES STORED</small><b>{counts.cases||0}</b></article><article><small>ACTIVE ACCOUNTS</small><b>{counts.active_users||0}</b></article><article><small>POLICY DOCUMENTS</small><b>{counts.policy_documents||0}</b></article><article><small>TEST / EVALUATION RUNS</small><b>{(counts.pytest_runs||0)+(counts.evaluation_runs||0)}</b><span>{counts.pytest_runs||0} pytest · {counts.evaluation_runs||0} DeepEval</span></article></section>
    <section className="overview-grid"><article className="admin-card"><h2>LLM and gateway health</h2><div className="health-grid"><span>Gateway reachable</span><b>{llm.gateway_reachable?'Yes':'No'}</b><span>Provider key configured</span><b>{llm.provider_key_configured?'Yes':'No'}</b><span>Model calls · last 24h</span><b>{llm.calls_24h||0}</b><span>Successful / failed · last 24h</span><b>{llm.successes_24h||0} / {llm.errors_24h||0}</b><span>Last successful LLM operation</span><b>{stamp(llm.last_success_at)}</b></div></article><article className="admin-card"><h2>Guardrails and corpus</h2><div className="health-grid"><span>Guardrail fallbacks · 30 days</span><b>{s.guardrail_triggers||0}</b><span>Stored model metric rows</span><b>{counts.model_requests||0}</b><span>Audit events</span><b>{counts.audit_events||0}</b><span>Dashboard reporting window</span><b>{data?.days||30} days</b></div></article></section>
    <section className="admin-card"><h2>Daily token usage</h2>{!data?.daily?.length&&<p>No model calls recorded yet.</p>}<div className="usage-bars">{(data?.daily||[]).map(day=><div className="usage-day" key={day.date} title={`${day.date}: ${day.tokens.toLocaleString()} tokens, ${day.calls} calls`}><div style={{height:`${Math.max(4,day.tokens/maxTokens*100)}%`}}/><small>{day.date.slice(5)}</small></div>)}</div></section>
    <section className="admin-card"><h2>Token and latency use by operation/model</h2><div className="table-scroll"><table className="metrics-table"><thead><tr><th>Operation</th><th>Model</th><th>Calls</th><th>Tokens</th><th>Errors</th></tr></thead><tbody>{(data?.breakdown||[]).map(row=><tr key={`${row.operation}-${row.model}`}><td>{row.operation}</td><td>{row.model}</td><td>{row.calls}</td><td>{row.tokens.toLocaleString()}</td><td>{row.errors}</td></tr>)}</tbody></table>{!data?.breakdown?.length&&<p>No operation data for this period.</p>}</div></section>
    <section className="admin-card"><h2>Recent model requests · token use per request</h2><div className="table-scroll"><table className="metrics-table"><thead><tr><th>Time</th><th>Operation / model</th><th>Status</th><th>Input</th><th>Output</th><th>Total</th><th>Latency</th><th>Guardrail</th></tr></thead><tbody>{(data?.recent_requests||[]).map((row,i)=><tr key={`${row.created_at}-${i}`}><td>{stamp(row.created_at)}</td><td>{row.operation}<small>{row.model}</small></td><td>{row.status}</td><td>{row.input_tokens.toLocaleString()}</td><td>{row.output_tokens.toLocaleString()}</td><td>{row.total_tokens.toLocaleString()}</td><td>{Math.round(row.latency_ms)} ms</td><td>{row.guardrail_triggered?'Triggered':'—'}</td></tr>)}</tbody></table>{!data?.recent_requests?.length&&<p>No requests recorded yet.</p>}</div></section>
    <section className="admin-card"><h2>Pytest runs</h2><div className="table-scroll"><table className="metrics-table"><thead><tr><th>Finished</th><th>Collected</th><th>Passed</th><th>Failed</th><th>Skipped</th><th>Errors</th><th>Duration</th></tr></thead><tbody>{(data?.pytest_runs||[]).map(row=><tr key={row.run_id}><td>{stamp(row.finished_at)}</td><td>{row.collected}</td><td>{row.passed}</td><td>{row.failed}</td><td>{row.skipped}</td><td>{row.errors}</td><td>{(row.duration_ms/1000).toFixed(1)} s</td></tr>)}</tbody></table>{!data?.pytest_runs?.length&&<p>No pytest run recorded yet. Run `python -m pytest tests -q` from backend; this project records the aggregate run summary.</p>}</div></section>
    <section className="admin-card"><h2>DeepEval quality runs</h2>{(data?.evaluations||[]).map((run,i)=><div className="eval-row" key={`${run.created_at}-${i}`}><b>{run.label}</b><small>{run.evaluator} · {run.sample_count} synthetic samples · {run.passed} checks passed / {run.failed} failed · {stamp(run.created_at)}</small><code>{JSON.stringify(run.scores)}</code></div>)}{!data?.evaluations?.length&&<p>No DeepEval run recorded. Run `python -m app.run_evaluations` from backend.</p>}</section>
    <section className="overview-grid"><article className="admin-card"><h2>Backend process lifetime</h2><div className="health-grid"><span>Current process active</span><b>{runtime.running?'Yes':'No'}</b><span>Process start time</span><b>{stamp(runtime.started_at)}</b><span>Current / last uptime</span><b>{duration(runtime.uptime_seconds)}</b></div></article><article className="admin-card"><h2>Requester session duration</h2><div className="health-grid"><span>Total sessions</span><b>{sessions.total||0}</b><span>Currently active</span><b>{sessions.active||0}</b><span>Average completed duration</span><b>{duration(sessions.avg_duration_seconds)}</b><span>Longest completed duration</span><b>{duration(sessions.max_duration_seconds)}</b></div></article></section>
    <section className="admin-card"><h2>End-to-end API workflows · grouped by request ID</h2><p>Combines embedding, rerank, and response token use produced by one API request.</p><div className="table-scroll"><table className="metrics-table"><thead><tr><th>Request ID</th><th>Operations</th><th>Calls</th><th>Input</th><th>Output</th><th>Total tokens</th><th>Combined latency</th><th>Status</th></tr></thead><tbody>{(data?.workflows||[]).map(row=><tr key={row.request_id}><td>{row.request_id.slice(0,12)}…</td><td>{row.operations.join(', ')}</td><td>{row.calls}</td><td>{row.input_tokens.toLocaleString()}</td><td>{row.output_tokens.toLocaleString()}</td><td>{row.total_tokens.toLocaleString()}</td><td>{Math.round(row.latency_ms)} ms</td><td>{row.status}</td></tr>)}</tbody></table>{!data?.workflows?.length&&<p>No traced API workflows recorded yet.</p>}</div></section>
    <section className="admin-card"><h2>Document intake and OCR processing</h2><div className="health-grid"><span>Documents stored</span><b>{documents.total||0}</b><span>OCR completed / failed</span><b>{documents.completed||0} / {documents.failed||0}</b><span>Total pages processed</span><b>{documents.pages||0}</b><span>Document bytes stored</span><b>{(documents.total_bytes||0).toLocaleString()}</b><span>Average processing time</span><b>{Math.round(documents.avg_processing_ms||0)} ms</b><span>OCR methods</span><b>{(documents.methods||[]).map(x=>`${x.method}: ${x.files}`).join(' · ')||'—'}</b></div><div className="table-scroll"><table className="metrics-table"><thead><tr><th>Processed</th><th>Status</th><th>Method</th><th>Pages</th><th>Size</th><th>Duration</th><th>Request submitted</th></tr></thead><tbody>{(documents.recent||[]).map((row,i)=><tr key={`${row.created_at}-${i}`}><td>{stamp(row.created_at)}</td><td>{row.ocr_status}</td><td>{row.ocr_method||'—'}</td><td>{row.page_count}</td><td>{row.size_bytes.toLocaleString()} bytes</td><td>{Math.round(row.processing_ms)} ms</td><td>{row.request_created?'Yes':'No'}</td></tr>)}</tbody></table></div></section>
    <section className="admin-card"><h2>Recent requester sessions</h2><div className="table-scroll"><table className="metrics-table"><thead><tr><th>Role</th><th>Started</th><th>Ended</th><th>Duration</th><th>End reason</th></tr></thead><tbody>{(sessions.recent||[]).map((row,i)=><tr key={`${row.created_at}-${i}`}><td>{row.role.replaceAll('_',' ')}</td><td>{stamp(row.created_at)}</td><td>{stamp(row.ended_at)}</td><td>{duration(row.duration_seconds)}</td><td>{row.end_reason||'Active or not yet closed'}</td></tr>)}</tbody></table></div></section>
    <small className="mttr-note">Model recovery estimate: time from a recorded API operation error to a later success for that operation within the selected window. It is not incident MTTR.</small>
  </main>;
}

function AdminPanel({request,user,onLogout,onMetrics}) {
  const [users,setUsers]=useState([]); const [error,setError]=useState(''); const [form,setForm]=useState({username:'',password:'',role:'nurse_reviewer',provider_npi:''});
  const [showRoi,setShowRoi]=useState(false);
  const reload=useCallback(()=>request('/admin/users').then(setUsers).catch(e=>setError(e.message)),[request]); useEffect(()=>{reload();},[reload]);
  async function create(event){event.preventDefault();try{await request('/admin/users',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...form,provider_npi:form.role==='provider'?form.provider_npi:null})});setForm({username:'',password:'',role:'nurse_reviewer',provider_npi:''});reload();}catch(e){setError(e.message);}}
  async function toggle(row){try{await request(`/admin/users/${row.user_id}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({is_active:!row.is_active})});reload();}catch(e){setError(e.message);}}
  return <main className="admin-wrap admin-panel">
    <header>
      <div><h1>{showRoi?'ROI scenario calculator':'Account administration'}</h1><p>Signed in as {user.username}</p></div>
      <div className="actions">
        <button onClick={onMetrics}>Performance &amp; quality</button>
        <button onClick={()=>setShowRoi(value=>!value)}>{showRoi?'Back to accounts':'ROI calculator'}</button>
        <button onClick={onLogout}>Sign out</button>
      </div>
    </header>
    {showRoi?<RoiCalculator/>:<>
      {error&&<div className="error">{error}</div>}
      <section className="admin-card">
        <h2>Create account</h2>
        <form className="admin-form" onSubmit={create}>
          <label>Username<input minLength="3" value={form.username} onChange={e=>setForm({...form,username:e.target.value})} required/></label>
          <label>Temporary password (12+ characters)<input minLength="12" type="password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} required/></label>
          <label>Role<select value={form.role} onChange={e=>setForm({...form,role:e.target.value})}>{['intake_coordinator','nurse_reviewer','physician_reviewer','provider','administrator'].map(role=><option key={role}>{role}</option>)}</select></label>
          {form.role==='provider'&&<label>Provider NPI<input minLength="10" maxLength="10" value={form.provider_npi} onChange={e=>setForm({...form,provider_npi:e.target.value})} required/></label>}
          <button>Create account</button>
        </form>
      </section>
      <section className="admin-card">
        <h2>Accounts</h2>
        {users.map(row=><div className="admin-user" key={row.user_id}>
          <span><b>{row.username}</b><small>{row.role.replaceAll('_',' ')}{row.provider_npi?` · NPI ${row.provider_npi}`:''}</small></span>
          <span>{row.is_active?'Active':'Inactive'}</span>
          {row.user_id!==user.user_id&&<button onClick={()=>toggle(row)}>{row.is_active?'Deactivate':'Activate'}</button>}
        </div>)}
      </section>
    </>}
  </main>;
}
