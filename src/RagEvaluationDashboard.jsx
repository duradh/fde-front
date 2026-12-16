import React, { useCallback, useEffect, useState } from 'react';
import './rag-evaluation-dashboard.css';

const METRIC_LABELS = {
  hit_at_5: 'Hit@5', recall_at_5: 'Recall@5', precision_at_5: 'Precision@5',
  reciprocal_rank: 'Mean reciprocal rank', ndcg_at_5: 'nDCG@5',
  AnswerRelevancyMetric: 'Answer relevance', FaithfulnessMetric: 'Faithfulness',
  ContextualRelevancyMetric: 'Context relevance',
};

export default function RagEvaluationDashboard({ request }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    setBusy(true);
    try { setData(await request('/metrics/overview?days=30')); setError(''); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }, [request]);
  useEffect(() => { refresh(); const timer = setInterval(refresh, 30000); return () => clearInterval(timer); }, [refresh]);

  const runs = (data?.evaluations || []).filter(run => run.evaluator === 'RAG retrieval + DeepEval' && run.label.includes('cms-ncd-rag-golden-v2'));
  const latest = runs[0];
  const stamp = value => value ? new Date(value).toLocaleString() : '—';
  return <main className="admin-wrap metrics-wrap public-overview rag-public-page">
    <header><div><span className="eyebrow">QUALITY MONITORING</span><h1>RAG Evaluations</h1><p>CMS policy retrieval and answer quality on a source-derived held-out test set. Read-only dashboard.</p></div><div className="actions"><span>Auto-refreshes every 30 seconds</span><button onClick={refresh} disabled={busy}>{busy ? 'Refreshing…' : 'Refresh now'}</button></div></header>
    <nav className="public-dashboard-tabs" aria-label="Performance dashboards"><a href="/dashboard">System</a><a href="/gateway">AI Gateway</a><a className="active" href="/evaluations" aria-current="page">RAG Evaluations</a></nav>
    {error && <div className="error" role="alert">Could not load RAG evaluation metrics: {error}</div>}
    <p className="metrics-note">Only aggregate scores and run metadata are displayed. Golden cases are synthetic; scores are software regression signals, not clinical validation.</p>
    {latest ? <>
      <section className="stats metrics-cards rag-run-summary"><article><small>GOLDEN SET</small><b>{latest.sample_count} queries</b><span>CMS NCD title queries · held-out test split</span></article><article><small>METRIC CHECKS</small><b>{latest.passed} / {latest.passed + latest.failed} passed</b><span>Average score threshold: 70%</span></article><article><small>LAST RUN</small><b>{stamp(latest.created_at)}</b><span>{latest.model}</span></article><article><small>RUN TIME</small><b>{(latest.duration_ms / 1000).toFixed(1)} s</b><span>Evaluation pipeline duration</span></article></section>
      <section className="admin-card"><h2>Latest run metrics</h2><div className="rag-public-scores">{Object.entries(latest.scores || {}).map(([key, value]) => <article className="rag-public-score" key={key}><div><b>{METRIC_LABELS[key] || key.replaceAll('_', ' ')}</b><strong>{Math.round(value * 100)}%</strong></div><div className="rag-score-track"><i className={value >= 0.7 ? 'pass' : 'below'} style={{ width: `${Math.max(0, Math.min(value, 1) * 100)}%` }} /></div><small>{value >= 0.7 ? 'At or above threshold' : 'Below threshold'}</small></article>)}</div></section>
    </> : <section className="admin-card"><h2>No RAG runs recorded yet</h2><p>Authorized reviewers can start a run from Performance & quality in the signed-in application. Saved results will appear here.</p></section>}
    <section className="admin-card"><h2>Run history</h2><div className="table-scroll"><table className="metrics-table"><thead><tr><th>Run time</th><th>Suite</th><th>Samples</th><th>Passed</th><th>Below threshold</th><th>Duration</th><th>Metrics</th></tr></thead><tbody>{runs.map((run, index) => <tr key={`${run.created_at}-${index}`}><td>{stamp(run.created_at)}</td><td>{run.label}</td><td>{run.sample_count}</td><td>{run.passed}</td><td>{run.failed}</td><td>{(run.duration_ms / 1000).toFixed(1)} s</td><td>{Object.entries(run.scores || {}).map(([key, value]) => `${METRIC_LABELS[key] || key}: ${Math.round(value * 100)}%`).join(' · ')}</td></tr>)}</tbody></table>{!runs.length && <p>No saved RAG evaluation runs yet.</p>}</div></section>
    <p className="rag-eval-method-note">Retrieval metrics use CMS NCD IDs and source titles. Answer reference context comes from the matched CMS entry; relevance, faithfulness, and context relevance are model-judged estimates from the configured AI gateway. CMS NCD data is reference material, not a plan coverage rule.</p>
  </main>;
}
