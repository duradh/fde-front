import React, { useCallback, useEffect, useState } from 'react';
import { GatewayApiMetrics } from './WorkflowMetrics';

export default function GatewayDashboard({request}) {
  const [data,setData]=useState(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const refresh=useCallback(async()=>{
    setBusy(true);
    try { setData(await request('/metrics/overview?days=30')); setError(''); }
    catch(err) { setError(err.message); }
    finally { setBusy(false); }
  },[request]);
  useEffect(()=>{refresh();const timer=setInterval(refresh,10000);return()=>clearInterval(timer);},[refresh]);
  return <main className="admin-wrap metrics-wrap gateway-page">
    <header><div><span className="eyebrow">SERVICE OBSERVABILITY</span><h1>AI Gateway</h1><p>Live gateway API traffic, response time, errors, and masking activity. Refreshes every 10 seconds.</p></div><div className="actions"><a href="/dashboard">System dashboard</a><button onClick={refresh} disabled={busy}>{busy?'Refreshing…':'Refresh now'}</button></div></header>
    <nav className="public-dashboard-tabs" aria-label="Performance dashboards"><a href="/dashboard">System</a><a className="active" href="/gateway" aria-current="page">AI Gateway</a><a href="/evaluations">RAG Evaluations</a></nav>
    {error&&<div className="error">Could not load gateway telemetry: {error}</div>}
    <GatewayApiMetrics metrics={data?.gateway_runtime}/>
    <p className="gateway-page-note">This view shows aggregate gateway telemetry and masking category counts only. Original values, prompts, and clinical text are not retained in gateway metrics.</p>
  </main>;
}
