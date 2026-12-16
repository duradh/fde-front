import React, { useEffect, useState } from 'react';

const STATES=['received','processing','needs_information','ready_for_review','in_review','decided'];
const labels={received:'Received',processing:'Processing',needs_information:'Needs information',ready_for_review:'Ready for review',in_review:'In review',decided:'Decided'};

export default function WorkflowTracker({request, caseId: initialCaseId = ''}) {
  const [caseId,setCaseId]=useState(initialCaseId);
  const [data,setData]=useState(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  async function refresh(id=caseId) {
    if(!id.trim())return;
    try { const result=await request(`/cases/${encodeURIComponent(id.trim())}/workflow`); setData(result); setError(''); }
    catch(err) { setData(null); setError(err.message); }
  }
  useEffect(()=>{ if(initialCaseId){ setCaseId(initialCaseId); refresh(initialCaseId); } },[initialCaseId,request]);
  async function lookup(event) { event.preventDefault(); setBusy(true); try { await refresh(); } finally { setBusy(false); } }
  useEffect(()=>{
    if(!data||data.status==='decided')return;
    const timer=window.setInterval(()=>refresh(data.case_id),5000);
    return()=>window.clearInterval(timer);
  },[data?.case_id,data?.status,request]);
  const current=STATES.indexOf(data?.status);
  return <section className={`workflow-tracker ${initialCaseId?'workflow-inline':''}`}>
    <div className="workflow-heading"><div><span className="eyebrow">REQUEST WORKFLOW</span><h2>{initialCaseId?'Request progress':'Track a request'}</h2><p>{initialCaseId?'Live status and recorded decisions. Active requests refresh every 5 seconds.':'Enter a request ID. Active requests refresh every 5 seconds.'}</p></div>
      {!initialCaseId&&<form onSubmit={lookup}><label htmlFor="workflow-case-id">Request ID</label><input id="workflow-case-id" value={caseId} onChange={e=>setCaseId(e.target.value)} placeholder="PA-…"/><button disabled={busy||!caseId.trim()}>{busy?'Loading…':'Show flow'}</button></form>}
    </div>
    {error&&<p className="workflow-error" role="alert">{error}</p>}
    {data&&<>
      <div className="workflow-meta"><b>{data.case_id}</b><span className="badge blue">{labels[data.status]||data.status}</span>{data.decision_outcome&&<span>Outcome: {data.decision_outcome}</span>}<span>Due {new Date(data.due_at).toLocaleString()}</span></div>
      <ol className="workflow-steps">{STATES.map((state,index)=><li key={state} className={index<current?'complete':index===current?'current':''}><span className="workflow-dot">{index<current?'✓':index+1}</span><b>{labels[state]}</b></li>)}</ol>
      <div className="workflow-events"><b>Recorded transitions</b>{data.events.map((event,index)=><article key={`${event.created_at}-${index}`}><span className="workflow-event-dot"/><div><strong>{event.to_status==='received'?'Request received':`${labels[event.from_status]||'Start'} → ${labels[event.to_status]||event.to_status}`}</strong><p>{event.note||'State recorded'} · {event.actor} ({event.actor_role.replaceAll('_',' ')})</p><time dateTime={event.created_at}>{new Date(event.created_at).toLocaleString()}</time></div></article>)}</div>
    </>}
  </section>;
}
