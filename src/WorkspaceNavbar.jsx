import React from 'react';
import { Activity, FileSearch, FileText, LayoutDashboard } from 'lucide-react';

export default function WorkspaceNavbar({page,onNavigate,caseCount}) {
  return <aside className="sidebar"><button type="button" className="brand brand-home" onClick={()=>onNavigate('dashboard')} aria-label="CareFlow dashboard"><div className="logo"><Activity/></div><div><b>CareFlow</b><small>PRIOR AUTHORIZATION</small></div></button>
    <nav className="workspace-nav" aria-label="Main navigation">
      <button className={page==='dashboard'?'active':''} onClick={()=>onNavigate('dashboard')}><LayoutDashboard size={18}/> Dashboard</button>
      <button className={page==='global-search'?'active':''} onClick={()=>onNavigate('global-search')}><FileSearch size={18}/> Global Search</button>
      <button className={page==='cases'?'active':''} onClick={()=>{onNavigate('cases');if(window.matchMedia('(max-width: 700px)').matches)window.requestAnimationFrame(()=>document.querySelector('.layout')?.scrollIntoView({behavior:'smooth',block:'start'}));}}><FileText size={18}/> Cases <span>{caseCount}</span></button>
    </nav>
    <div className="sidefoot"><Activity/> Case workbench<br/><small>Review requests and decisions</small></div>
  </aside>;
}
