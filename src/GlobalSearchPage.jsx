import React, { useState } from 'react';
import { Search, Sparkles } from 'lucide-react';
import GlobalSearchResult from './GlobalSearchResult';
import GlobalReferenceResult from './GlobalReferenceResult';

export default function GlobalSearchPage({request}) {
  const [query,setQuery]=useState('');
  const [searchedQuery,setSearchedQuery]=useState('');
  const [results,setResults]=useState([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');

  async function search(event){
    event.preventDefault();
    const value=query.trim();
    if(value.length<2)return;
    setBusy(true);setError('');setSearchedQuery(value);
    try{const data=await request(`/global-search?q=${encodeURIComponent(value)}`);setResults(data.results||[]);}
    catch(err){setResults([]);setError(err.message);}
    finally{setBusy(false);}
  }

  return <div className="global-search-page">
    <section className="global-search-hero"><span className="global-search-orb"><Sparkles size={22}/></span><span className="eyebrow">CARE KNOWLEDGE SEARCH</span><h2>Search across your data</h2><p>Search PA cases, synthetic FHIR concepts, clinical transcriptions, and CMS coverage references together.</p>
      <form className="global-search-form" onSubmit={search}><Search size={19}/><input aria-label="Search requests and clinical terms" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Try “lumbar pain”, “leg weakness”, or a PA ID"/><button disabled={busy||query.trim().length<2}>{busy?'Searching…':'Search'}</button></form>
      <small className="search-privacy-note">Results include requests you are authorized to view. Top 5 matches are ranked with BM25.</small>
    </section>
    {error&&<div className="error" role="alert">{error}</div>}
    {searchedQuery&&!error&&<section className="global-results"><div className="global-results-heading"><div><span className="eyebrow">SEARCH RESULTS</span><h3>Matches for “{searchedQuery}”</h3></div><span>{results.length} {results.length===1?'result':'results'} · BM25</span></div>
      {results.map((result,index)=>result.type==='case'?<GlobalSearchResult key={result.id} result={result} rank={index+1} request={request}/>:<GlobalReferenceResult key={result.id} result={result} rank={index+1} request={request}/>)}
      {!results.length&&<div className="global-no-results">No matching requests. Try a symptom, body area, service name, or PA ID.</div>}
    </section>}
    {!searchedQuery&&<section className="global-search-hints"><b>Search ideas</b><div><span>lumbar spine</span><span>leg weakness</span><span>physical therapy</span><span>PA-…</span></div></section>}
  </div>;
}
