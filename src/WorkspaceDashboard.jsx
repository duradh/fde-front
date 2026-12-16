import React from 'react';
import { AlertCircle, ArrowRight, Clock3, FileCheck2, FileClock, ShieldCheck } from 'lucide-react';

const label=value=>value.replaceAll('_',' ');
const timestamp=value=>value?new Date(value).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'—';

export default function WorkspaceDashboard({cases,onOpenCases,onOpenCase}) {
  const now=Date.now();
  const open=cases.filter(item=>item.status!=='decided');
  const expedited=open.filter(item=>item.urgency==='expedited');
  const waiting=open.filter(item=>item.status==='needs_information');
  const dueSoon=open.filter(item=>new Date(item.due_at).getTime()-now<24*60*60*1000);
  const closed=cases.filter(item=>item.status==='decided');
  const counts=cases.reduce((map,item)=>({...map,[item.status]:(map[item.status]||0)+1}),{});
  const recent=[...cases].sort((a,b)=>new Date(b.received_at)-new Date(a.received_at)).slice(0,5);
  const tiles=[
    {title:'Open cases',value:open.length,caption:'Requests still moving through review',icon:FileClock,filter:'open',tone:'blue'},
    {title:'Expedited',value:expedited.length,caption:'Priority deadlines to keep an eye on',icon:Clock3,filter:'expedited',tone:'orange'},
    {title:'Needs information',value:waiting.length,caption:'Waiting for an updated submission',icon:AlertCircle,filter:'needs_information',tone:'amber'},
    {title:'Closed',value:closed.length,caption:'Decisions recorded',icon:FileCheck2,filter:'closed',tone:'green'},
  ];
  return <div className="workspace-dashboard">
    <section className="dashboard-welcome"><div><span className="eyebrow">YOUR WORKSPACE</span><h2>Case overview</h2><p>See what needs attention and jump straight into a request.</p></div><button onClick={()=>onOpenCases('all')}>Browse all cases <ArrowRight size={16}/></button></section>
    <section className="dashboard-tiles" aria-label="Case summary">
      {tiles.map(({title,value,caption,icon:Icon,filter,tone})=><button className={`dashboard-tile ${tone}`} key={title} onClick={()=>onOpenCases(filter)}><span className="tile-icon"><Icon size={18}/></span><span className="tile-title">{title}</span><b>{value}</b><small>{caption}</small></button>)}
    </section>
    <div className="dashboard-columns">
      <section className="dashboard-panel"><div className="dashboard-panel-title"><div><h3>Requests by stage</h3><p>Current status across your queue</p></div><ShieldCheck size={18}/></div>
        {Object.entries(counts).length?Object.entries(counts).map(([status,count])=><button className="status-summary" key={status} onClick={()=>onOpenCases(status==='decided'?'closed':status)}><span>{label(status)}</span><div><i style={{width:`${Math.max(5,count/Math.max(cases.length,1)*100)}%`}}/></div><b>{count}</b></button>):<p className="dashboard-empty">No cases are available yet.</p>}
      </section>
      <section className="dashboard-panel attention-panel"><div className="dashboard-panel-title"><div><h3>Needs attention</h3><p>Overdue or due within the next 24 hours</p></div><Clock3 size={18}/></div>
        {dueSoon.slice(0,4).map(item=><button className="attention-row" key={item.case_id} onClick={()=>onOpenCase(item.case_id)}><span><b>{item.case_id}</b><small>{item.service_name} · {item.urgency}</small></span><time>{timestamp(item.due_at)}</time></button>)}
        {!dueSoon.length&&<p className="dashboard-empty">No open cases are due in the next 24 hours.</p>}
      </section>
    </div>
    <section className="dashboard-panel recent-panel"><div className="dashboard-panel-title"><div><h3>Recently received</h3><p>Latest requests in your case queue</p></div><button onClick={()=>onOpenCases('all')}>All cases <ArrowRight size={14}/></button></div>
      <div className="recent-list">{recent.map(item=><button className="recent-case" key={item.case_id} onClick={()=>onOpenCase(item.case_id)}><span className="recent-symbol"><FileClock size={16}/></span><span className="recent-main"><b>{item.service_name}</b><small>{item.case_id} · {item.status.replaceAll('_',' ')}</small></span><span className={`badge ${item.urgency==='expedited'?'red':'gray'}`}>{item.urgency}</span><time>{timestamp(item.received_at)}</time><ArrowRight size={15}/></button>)}{!recent.length&&<p className="dashboard-empty">No requests to show.</p>}</div>
    </section>
  </div>;
}
