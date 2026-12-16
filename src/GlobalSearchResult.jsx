import React, { useState } from 'react';
import { ChevronDown, Clock3, LoaderCircle } from 'lucide-react';

const pretty=value=>String(value||'').replaceAll('_',' ');
const stamp=value=>value?new Date(value).toLocaleString(): '—';

export default function GlobalSearchResult({result,rank,request}) {
  const [expanded,setExpanded]=useState(false);
  const [detail,setDetail]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');

  async function toggle(){
    if(expanded){setExpanded(false);return;}
    setExpanded(true);
    if(detail)return;
    setBusy(true);setError('');
    try{setDetail(await request(`/cases/${encodeURIComponent(result.case_id)}`));}
    catch(err){setError(err.message);}
    finally{setBusy(false);}
  }

  return <article className={`global-result-card ${expanded?'expanded':''}`}>
    <div className="global-result-top"><span className="result-rank">{String(rank).padStart(2,'0')}</span><div className="result-title"><h3>{result.title}</h3><p>{result.case_id} · {result.service_code} · {pretty(result.status)}</p></div><span className={`badge ${result.urgency==='expedited'?'red':'gray'}`}>{result.urgency}</span></div>
    <button className="show-request-toggle" type="button" aria-expanded={expanded} onClick={toggle}>{busy?<LoaderCircle className="spin" size={15}/>:<ChevronDown className={expanded?'rotated':''} size={16}/>}<span>{expanded?'Hide request':'Show request'}</span></button>
    {expanded&&<div className="search-request-summary">
      {busy&&<p className="summary-loading">Loading request details…</p>}
      {error&&<p className="summary-error" role="alert">{error}</p>}
      {detail&&<>
        <div className="summary-status-row"><span className="badge blue">{pretty(detail.status)}</span><span><Clock3 size={13}/> Received {stamp(detail.received_at)}</span><span><Clock3 size={13}/> Due {stamp(detail.due_at)}</span></div>
        <div className="summary-fields">
          {detail.member_id&&<div><small>MEMBER</small><b>{detail.member_id}</b></div>}
          {detail.provider_npi&&<div><small>PROVIDER NPI</small><b>{detail.provider_npi}</b></div>}
          <div><small>SERVICE</small><b>{detail.service_name||detail.service_code}</b></div>
          <div><small>URGENCY</small><b>{pretty(detail.urgency)}</b></div>
          {detail.channel&&<div><small>CHANNEL</small><b>{pretty(detail.channel)}</b></div>}
          {detail.diagnosis_codes?.length>0&&<div><small>DIAGNOSIS CODES</small><b>{detail.diagnosis_codes.join(', ')}</b></div>}
          <div><small>DECISION AUTHORITY</small><b>Physician reviewer</b></div>
        </div>
        {detail.workflow?.length>0&&<div className="summary-history"><h4>Request history</h4>{detail.workflow.map((event,index)=><div className="summary-history-item" key={`${event.created_at}-${index}`}><i/><span><b>{pretty(event.to_status)}</b><small>{event.note||'Status updated'} · {pretty(event.actor_role)}</small></span><time>{stamp(event.created_at)}</time></div>)}</div>}
        {detail.missing_info?.length>0&&<div className="summary-callout"><b>Information requested</b><span>{detail.missing_info.join(', ')}</span></div>}
        {detail.criteria?.length>0&&<div className="summary-criteria"><h4>Policy criteria</h4>{detail.criteria.map((item,index)=><div className="summary-criterion" key={`${item.criterion}-${index}`}><div><b>{item.criterion}</b><span className={`badge ${item.result==='met'?'green':'amber'}`}>{pretty(item.result)}</span></div>{item.evidence&&<p>{item.evidence}</p>}{item.citation&&<small>{item.citation}</small>}</div>)}</div>}
        {detail.clinical_text&&<details className="summary-notes"><summary>Clinical notes</summary><p>{detail.clinical_text}</p></details>}
      </>}
    </div>}
  </article>;
}
