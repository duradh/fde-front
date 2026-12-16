import React, { useEffect, useState } from 'react';
import './gateway-metrics.css';

export function WorkflowMetrics({request}) {
  const [data,setData]=useState(null);
  useEffect(()=>{let active=true;const load=()=>request('/metrics/overview?days=30').then(value=>{if(active)setData(value);}).catch(()=>{});load();const timer=setInterval(load,30000);return()=>{active=false;clearInterval(timer);};},[request]);
  const metrics=data?.workflow_performance||{}; const states=metrics.by_status||{};
  const duration=value=>value==null?'—':`${Math.round(value/3600)}h ${Math.round(value%3600/60)}m`;
  const quality=data?.evaluations?.[0]?.scores||{};
  return <><section className="admin-card workflow-metrics"><h2>Request workflow performance</h2><p>Decision turnaround is measured from request receipt to recorded decision. Open requests are excluded.</p>
    <div className="workflow-stat-grid"><article><small>INTAKE TO DECISION · MEDIAN</small><b>{duration(metrics.median_intake_to_decision_seconds)}</b></article><article><small>INTAKE TO DECISION · P95</small><b>{duration(metrics.p95_intake_to_decision_seconds)}</b></article><article><small>DECISIONS BEFORE DEADLINE</small><b>{metrics.deadline_performance_pct==null?'—':`${metrics.deadline_performance_pct}%`}</b><span>{metrics.on_time_decisions||0} / {metrics.decided||0} decided requests</span></article><article><small>REQUESTS BY STATE</small><b>{metrics.total_requests||0}</b><span>{Object.entries(states).map(([key,value])=>`${key.replaceAll('_',' ')} ${value}`).join(' · ')||'No requests'}</span></article></div>
    <div className="quality-metrics"><b>Latest synthetic workflow evaluation</b><p>Field extraction accuracy: {quality.field_extraction_accuracy==null?'not run':`${Math.round(quality.field_extraction_accuracy*100)}%`} · Exact match: {quality.field_extraction_exact_match==null?'not run':`${Math.round(quality.field_extraction_exact_match*100)}%`} · Provenance complete: {quality.provenance_complete==null?'not run':`${Math.round(quality.provenance_complete*100)}%`} · Retrieval recall@5: {quality.recall_at_5==null?'not run':`${Math.round(quality.recall_at_5*100)}%`} · Ranking MRR: {quality.reciprocal_rank==null?'not run':`${Math.round(quality.reciprocal_rank*100)}%`} · Citation correctness: {quality.citation_correctness==null?'not run':`${Math.round(quality.citation_correctness*100)}%`} · Masking: {quality.masking_behavior==null?'not run':`${Math.round(quality.masking_behavior*100)}%`} · Response safety: {quality.response_safety==null?'not run':`${Math.round(quality.response_safety*100)}%`}</p></div>
  </section></>;
}

export function GatewayApiMetrics({metrics}) {
  const operations=Object.entries(metrics?.operations||{});
  const maxCalls=Math.max(1,...operations.map(([,value])=>value.calls||0));
  const maxLatency=Math.max(1,...operations.map(([,value])=>value.p95_latency_ms||0));
  const seconds=metrics?.uptime_seconds;
  const uptime=seconds==null?'—':`${Math.floor(seconds/3600)}h ${Math.floor(seconds%3600/60)}m`;
  return <section className="admin-card gateway-metrics"><div className="gateway-metrics-heading"><div><h2>Gateway API calls and response time</h2><p>Gateway HTTP duration includes validation, network handling, and the provider round trip. Counts reset on restart; latency percentiles use up to the latest 1,000 calls per operation.</p></div><span className={`gateway-live ${metrics?.available?'online':''}`}>{metrics?.available?'Live':'Unavailable'}</span></div>
    {!metrics?.available?<p className="gateway-empty">Gateway telemetry is unavailable. API-side historical request metrics remain available above.</p>:<>
      <div className="gateway-summary"><article><small>CALLS SINCE RESTART</small><b>{metrics.calls||0}</b></article><article><small>SUCCEEDED</small><b>{metrics.successes||0}</b></article><article><small>CLIENT / SERVER ERRORS</small><b>{metrics.client_errors||0} / {metrics.server_errors||0}</b></article><article><small>GATEWAY UPTIME</small><b>{uptime}</b></article></div>
      {!operations.length?<p className="gateway-empty">No gateway API calls have been recorded since this process started.</p>:<GatewayOperationCharts operations={operations} maxCalls={maxCalls} maxLatency={maxLatency}/>}
      <div className="table-scroll"><table className="metrics-table"><thead><tr><th>Gateway operation</th><th>Calls</th><th>Success</th><th>4xx / 5xx</th><th>Average</th><th>P50</th><th>P95</th><th>Recent samples</th></tr></thead><tbody>{operations.map(([name,value])=><tr key={`table-${name}`}><td>{name.replaceAll('_',' ')}</td><td>{value.calls}</td><td>{value.successes}</td><td>{value.client_errors} / {value.server_errors}</td><td>{Math.round(value.avg_latency_ms)} ms</td><td>{Math.round(value.p50_latency_ms)} ms</td><td>{Math.round(value.p95_latency_ms)} ms</td><td>{value.sampled_calls}</td></tr>)}</tbody></table></div>
      <GatewayMaskingActivity masking={metrics.masking}/>
    </>}
  </section>;
}

function GatewayOperationCharts({operations,maxCalls,maxLatency}) {
  return <div className="gateway-charts">
    <div className="gateway-chart"><h3>API calls by operation</h3>{operations.map(([name,value])=><div className="gateway-chart-row" key={`calls-${name}`}><span>{name.replaceAll('_',' ')}</span><div className="gateway-track"><i style={{width:`${Math.max(value.calls?2:0,value.calls/maxCalls*100)}%`}}/></div><b>{value.calls}</b></div>)}</div>
    <div className="gateway-chart"><h3>P95 gateway response time</h3>{operations.map(([name,value])=><div className="gateway-chart-row latency" key={`latency-${name}`}><span>{name.replaceAll('_',' ')}</span><div className="gateway-track"><i style={{width:`${Math.max(value.p95_latency_ms?2:0,value.p95_latency_ms/maxLatency*100)}%`}}/></div><b>{Math.round(value.p95_latency_ms||0)} ms</b></div>)}</div>
  </div>;
}

function GatewayMaskingActivity({masking}) {
  const categories=masking?.by_category||[];
  const operations=masking?.by_operation||{};
  return <div className="gateway-masking"><div><h3>Gateway masking activity</h3><p>Detected values are replaced before provider calls. The gateway counts categories only; original values are never stored or shown here.</p></div>
    <b className="masking-total">{(masking?.total_replacements||0).toLocaleString()} replacements</b>
    {!categories.length?<p className="gateway-empty">No typed identifier replacements have reached the gateway yet.</p>:<div className="masking-list">{categories.map(item=><article key={item.category}><span><b>{item.category.replaceAll('_',' ')}</b><small>Replacement: <code>{item.replacement}</code></small></span><strong>{item.count}</strong></article>)}</div>}
    {Object.keys(operations).length>0&&<details className="masking-by-operation"><summary>Break down by gateway operation</summary><div className="table-scroll"><table className="metrics-table"><thead><tr><th>Operation</th><th>Masked category</th><th>Replacement</th><th>Occurrences</th></tr></thead><tbody>{Object.entries(operations).flatMap(([operation,counts])=>Object.entries(counts).map(([category,count])=><tr key={`${operation}-${category}`}><td>{operation.replaceAll('_',' ')}</td><td>{category.replaceAll('_',' ')}</td><td><code>{masking.by_category?.find(item=>item.category===category)?.replacement||'masked'}</code></td><td>{count}</td></tr>))}</tbody></table></div></details>}
  </div>;
}

export function FieldProvenance({document,draft}) {
  const suggestions=document?.fields||{}; const provenance=document?.field_provenance||{};
  const entries=Object.entries(suggestions).filter(([key,value])=>value!==''&&value!=null&&(!Array.isArray(value)||value.length));
  return <section className="field-provenance"><h3>Extraction sources</h3><p>Suggested values are kept separately from the values you submit.</p>{entries.map(([key,value])=>{
    const source=provenance[key]||{}; const current=draft?.[key];
    const changed=JSON.stringify(current)!==JSON.stringify(value);
    return <article key={key}><div><b>{key.replaceAll('_',' ')}</b><span className={changed?'correction-tag':''}>{changed?'Requester corrected':'Machine suggestion'}</span></div><p>{source.source_text||'No source text found for this suggested value.'}</p><small>Page {source.source_page??'—'} · {source.extraction_method||document.ocr_method} · confidence {source.confidence==null?'—':`${Math.round(source.confidence*100)}%`}</small>{changed&&<small className="submitted-value">Submitted value: {Array.isArray(current)?current.join(', '):String(current??'')}</small>}</article>;
  })}</section>;
}

export function CaseFieldProvenance({intake}) {
  if(!intake)return null;
  const suggestions=intake.machine_suggestions||{};const submitted=intake.requester_submitted_values||{};const provenance=intake.provenance||{};
  return <section className="field-provenance case-field-provenance"><h3>Extracted field sources</h3><p>Original machine suggestions and requester-entered values.</p>{Object.entries(suggestions).filter(([,value])=>value!==''&&value!=null&&(!Array.isArray(value)||value.length)).map(([key,value])=>{const source=provenance[key]||{};const submittedValue=submitted[key];const changed=source.corrected_by_requester;return <article key={key}><div><b>{key.replaceAll('_',' ')}</b><span className={changed?'correction-tag':''}>{changed?'Requester corrected':'As suggested'}</span></div><p>{source.source_text||'Source text unavailable.'}</p><small>Page {source.source_page??'—'} · {source.extraction_method||'unknown method'} · confidence {source.confidence==null?'—':`${Math.round(source.confidence*100)}%`}</small>{changed&&<small className="submitted-value">Requester value: {Array.isArray(submittedValue)?submittedValue.join(', '):String(submittedValue??'')}</small>}</article>;})}</section>;
}

export function SupplementalInformationForm({request,cases,onUpdated}) {
  const [caseId,setCaseId]=useState('');const [text,setText]=useState('');const [message,setMessage]=useState('');const [busy,setBusy]=useState(false);
  const waiting=cases.filter(item=>item.status==='needs_information');
  if(!waiting.length)return <p className="supplemental-note">No requests are waiting for more information.</p>;
  async function submit(event){event.preventDefault();if(!caseId||text.trim().length<20)return;setBusy(true);setMessage('');try{const result=await request(`/cases/${caseId}/information`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({clinical_text:text})});setMessage(`Request moved to “${result.status.replaceAll('_',' ')}”.`);setText('');onUpdated();}catch(err){setMessage(err.message);}finally{setBusy(false);}}
  return <form className="supplemental-form" onSubmit={submit}><h3>Provide requested information</h3><label>Request<select value={caseId} onChange={event=>setCaseId(event.target.value)} required><option value="">Choose a request</option>{waiting.map(item=><option key={item.case_id} value={item.case_id}>{item.case_id} · {item.service_name}</option>)}</select></label><label>Additional clinical information<textarea value={text} onChange={event=>setText(event.target.value)} minLength={20} maxLength={200000} rows={3} required/></label><button disabled={busy||text.trim().length<20}>{busy?'Submitting…':'Submit information'}</button>{message&&<span role="status">{message}</span>}</form>;
}
