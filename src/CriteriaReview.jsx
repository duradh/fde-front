import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import './criteria-review.css';

const label = value => value === 'not_met' ? 'Not met' : value === 'met' ? 'Met' : 'Unclear';

export default function CriteriaReview({ request, caseData }) {
  const [rows, setRows] = useState(caseData.criteria || []);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editResult, setEditResult] = useState('unclear');
  const canReview = ['nurse_reviewer', 'physician_reviewer'].includes(caseData.viewer_role);
  const open = caseData.status !== 'decided';

  useEffect(() => { setRows(caseData.criteria || []); }, [caseData.case_id, caseData.criteria]);

  async function save(row) {
    setError(''); setStatus('');
    try {
      const updated = await request(`/cases/${encodeURIComponent(caseData.case_id)}/criteria/${row.id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ result: editResult }),
      });
      const nextRows=rows.map(item => item.id === updated.id ? updated : item);
      setRows(nextRows);
      window.dispatchEvent(new CustomEvent('careflow-criteria-updated', { detail: { caseId: caseData.case_id, criteria: nextRows } }));
      setStatus('Criterion status saved to the case review history.');
      setEditingId(null);
    } catch (err) { setError(err.message || 'Could not save this criterion.'); }
  }

  return <section className="criteria-review" aria-label="Policy criterion assessment">
    <div className="criteria-review-heading"><div><h3>Policy criteria</h3><p>Review the recorded status and evidence for each criterion.</p></div>
    </div>
    {canReview && !open && <p className="criteria-review-locked">This request is closed; criterion statuses are read-only.</p>}
    {error && <p className="criteria-review-error" role="alert">{error}</p>}
    {status && <p className="criteria-review-status" role="status">{status}</p>}
    {rows.length === 0 && <p className="criteria-review-locked">No policy criteria are available for this case.</p>}
    <div className="criteria-review-list">{rows.map(row => <article className="criteria-review-item" key={row.id || row.criterion}>
      <div className="criteria-review-title"><b>{row.criterion}</b><span className={`criteria-status ${row.result}`}>{label(row.result)}</span></div>
      {row.policy_id && <small className="criteria-source">Policy source: {row.policy_id}</small>}
      {!row.policy_id && row.source === 'ai' && <small className="criteria-source">Derived from retrieved policy text</small>}
      {row.source === 'reviewer' && <small className="criteria-edit-by">Reviewed by {row.updated_by || 'reviewer'}</small>}
      {row.suggested_result && row.source === 'reviewer' && <small className="criteria-original">AI suggested: {label(row.suggested_result)}</small>}
      {row.evidence && <blockquote>{row.evidence}</blockquote>}
      {row.explanation && <p className="criteria-explanation">{row.explanation}</p>}
      {row.citation && <small className="criteria-citation">{row.citation}</small>}
      {canReview && open && (editingId === row.id ? <div className="criteria-edit-form">
        <label>Status<select value={editResult} onChange={event=>setEditResult(event.target.value)}><option value="unclear">Unclear</option><option value="met">Met</option><option value="not_met">Not met</option></select></label>
        <div className="criteria-edit-actions"><button type="button" onClick={()=>save(row)}><Check size={14}/> Save</button><button type="button" className="criteria-cancel-edit" onClick={()=>setEditingId(null)}>Cancel</button></div>
      </div> : <button type="button" className="criteria-edit-button" onClick={()=>{setEditingId(row.id);setEditResult(row.result);}}>Edit status</button>)}
    </article>)}</div>
  </section>;
}
