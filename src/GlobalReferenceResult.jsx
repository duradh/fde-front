import React, { useState } from 'react';
import { ChevronDown, FileText, LoaderCircle } from 'lucide-react';

const isClinical=type=>type==='clinical_example'||type==='synthea_example';
const isTranscription=type=>type==='clinical_example';

export default function GlobalReferenceResult({result,rank,request}) {
  const [expanded,setExpanded]=useState(false);
  const [detail,setDetail]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function toggle(){
    if(expanded){setExpanded(false);return;}
    setExpanded(true);
    if(detail)return;
    setBusy(true);setError('');
    try{setDetail(await request(`/global-search/references/${encodeURIComponent(result.id)}`));}
    catch(err){setError(err.message);}
    finally{setBusy(false);}
  }
  return <article className={`global-result-card reference-result ${expanded?'expanded':''}`}>
    <div className="global-result-top"><span className="result-rank">{String(rank).padStart(2,'0')}</span><div className="result-title"><h3>{result.title}</h3><p>{result.resource_type||result.specialty||result.citation||result.service_code}</p></div><span className="reference-kind">{result.type==='synthea_example'?'Synthetic FHIR reference':isClinical(result.type)?'Clinical example':'Coverage reference'}</span></div>
    {result.description&&<p className="reference-description">{result.description}</p>}
    <div className="reference-source">{result.source}</div>
    <button className="show-request-toggle" type="button" aria-expanded={expanded} onClick={toggle}>{busy?<LoaderCircle className="spin" size={15}/>:<ChevronDown className={expanded?'rotated':''} size={16}/>}<span>{expanded?'Hide document':isTranscription(result.type)?'Show transcription':'Show reference'}</span></button>
    {expanded&&<div className="search-request-summary reference-summary">
      {busy&&<p className="summary-loading">Loading reference…</p>}
      {error&&<p className="summary-error" role="alert">{error}</p>}
      {detail&&<>
        {detail.keywords&&<div className="reference-keywords"><b>Keywords</b><span>{detail.keywords}</span></div>}
        <div className="reference-content-head"><FileText size={14}/><span>{isTranscription(result.type)?'Public sample transcription. This is a reference example, not a PA request.':result.type==='synthea_example'?'Patientless summary of coded concepts from synthetic FHIR records; not a PA request or coverage rule.':'Reference material only; it is not an executable plan rule.'}</span></div>
        <pre className="reference-transcription">{detail.transcription||detail.reference_text||detail.description||'No document text is available.'}</pre>
        <small className="reference-citation">{detail.citation||detail.source}</small>
      </>}
    </div>}
  </article>;
}
