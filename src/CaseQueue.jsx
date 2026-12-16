import React, { useState } from 'react';
import { Clock3, Search } from 'lucide-react';

const FILTERS=[['all','All'],['open','Open'],['expedited','Expedited'],['needs_information','Needs info'],['closed','Closed']];
export function matchesCaseFilter(item,filter) {
  if(filter==='all')return true;
  if(filter==='open')return item.status!=='decided';
  if(filter==='closed')return item.status==='decided';
  if(filter==='expedited')return item.urgency==='expedited';
  return item.status===filter;
}

export default function CaseQueue({cases,selected,onOpenCase,filter,onFilter}) {
  const [caseIdQuery,setCaseIdQuery]=useState('');
  const visible=cases.filter(item=>matchesCaseFilter(item,filter)).filter(item=>item.case_id.toLowerCase().includes(caseIdQuery.trim().toLowerCase()));
  const formatDate=value=>value?new Date(value).toLocaleString():'';
  return <section className="queue"><div className="sectionhead"><div><h2>Cases</h2><p>All requests assigned to your queue</p></div></div>
    <div className="cases-toolbar"><div className="case-filters">{FILTERS.map(([value,title])=><button key={value} className={filter===value?'active':''} onClick={()=>onFilter(value)}>{title}</button>)}</div><label className="case-id-search"><Search size={15}/><input value={caseIdQuery} onChange={event=>setCaseIdQuery(event.target.value)} placeholder="Filter by PA ID" aria-label="Filter cases by PA request ID"/></label><span className="case-count">{visible.length} cases</span></div>
    {visible.map(item=><button className={'case '+(selected===item.case_id?'chosen':'')} key={item.case_id} onClick={()=>onOpenCase(item.case_id)}><div className="row"><b>{item.service_name}</b><span className={'badge '+(item.urgency==='expedited'?'red':'gray')}>{item.urgency}</span></div><p>{item.case_id} · {item.member_id}</p><div className="row bottom"><span>{item.status.replaceAll('_',' ')}</span><span><Clock3 size={14}/> Due {formatDate(item.due_at)}</span></div></button>)}
    {!visible.length&&<p className="dashboard-empty">No cases match this view.</p>}
  </section>;
}
