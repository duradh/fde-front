import React, { useEffect, useRef, useState } from 'react';
import { Bot, Check, ChevronDown, Copy, FileText, LoaderCircle, RotateCcw, Send, ShieldCheck, Sparkles, UserRound } from 'lucide-react';
import './copilot-chat.css';
import './copilot-presentation.css';
import CriteriaReview from './CriteriaReview';

const starters=[
  'Summarize the evidence in this request',
  'Which criteria are met, not met, or unclear?',
  'What information is still missing?',
];

function cleanReply(value='') {
  const textarea=document.createElement('textarea');
  textarea.innerHTML=String(value)
    .replace(/\\([*_`#>|-])/g,'$1')
    .replace(/\\n/g,'\n')
    .replace(/\\t/g,'\t');
  return textarea.value
    .replace(/â€[“”]/g,'"')
    .replace(/â€™/g,"'")
    .replace(/â€“|â€”/g,'—')
    .replace(/Â·/g,'·');
}

function renderInline(text,keyPrefix) {
  const parts=[];
  const pattern=/(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\*[^*]+\*|_[^_]+_)/g;
  let last=0,index=0,match;
  while((match=pattern.exec(text))){
    if(match.index>last)parts.push(text.slice(last,match.index));
    const raw=match[0],content=raw.slice(raw.startsWith('**')||raw.startsWith('__')?2:1,-(raw.startsWith('**')||raw.startsWith('__')?2:1));
    const Tag=raw.startsWith('**')||raw.startsWith('__')?'strong':raw.startsWith('`')?'code':'em';
    parts.push(<Tag key={`${keyPrefix}-${index++}`}>{content}</Tag>);
    last=pattern.lastIndex;
  }
  if(last<text.length)parts.push(text.slice(last));
  return parts;
}

function ChatReply({content}) {
  const lines=cleanReply(content).split(/\r?\n/);
  const blocks=[];
  let list=[],listType='',paragraph=[];
  const flushParagraph=()=>{if(paragraph.length){blocks.push(<p key={`p-${blocks.length}`}>{renderInline(paragraph.join(' '),`p-${blocks.length}`)}</p>);paragraph=[];}};
  const flushList=()=>{if(list.length){const Tag=listType==='ol'?'ol':'ul';blocks.push(<Tag key={`l-${blocks.length}`}>{list.map((item,i)=><li key={i}>{renderInline(item,`l-${blocks.length}-${i}`)}</li>)}</Tag>);list=[];listType='';}};
  lines.forEach((line,index)=>{
    const trimmed=line.trim();
    const item=trimmed.match(/^(?:[-*+]\s+|\d+[.)]\s+)(.*)$/);
    if(!trimmed){flushParagraph();flushList();return;}
    if(trimmed.startsWith('|')){
      flushParagraph();flushList();
      const rows=[];
      while(index<lines.length&&lines[index].trim().startsWith('|'))rows.push(lines[index++].trim());
      index--;
      const cells=row=>row.replace(/^\|/, '').replace(/\|$/, '').split('|').map(cell=>cell.trim());
      const header=cells(rows[0]);
      const body=rows.slice(1).filter(row=>!/^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(row)).map(cells);
      blocks.push(<div className="chat-table-wrap" key={`t-${index}`}><table><thead><tr>{header.map((cell,i)=><th key={i}>{renderInline(cell,`th-${index}-${i}`)}</th>)}</tr></thead><tbody>{body.map((row,i)=><tr key={i}>{row.map((cell,j)=><td key={j}>{renderInline(cell,`td-${index}-${i}-${j}`)}</td>)}</tr>)}</tbody></table></div>);
      return;
    }
    if(item){flushParagraph();const nextType=/^\d/.test(trimmed)?'ol':'ul';if(list.length&&listType!==nextType)flushList();listType=nextType;list.push(item[1]);return;}
    flushList();
    if(/^#{1,3}\s+/.test(trimmed)){flushParagraph();const level=trimmed.match(/^#+/)[0].length;const Tag=`h${level+2}`;blocks.push(<Tag key={`h-${index}`}>{renderInline(trimmed.replace(/^#{1,3}\s+/,''),`h-${index}`)}</Tag>);return;}
    paragraph.push(trimmed);
  });
  flushParagraph();flushList();
  return <div className="chat-reply">{blocks}</div>;
}

export default function CopilotChat({request,caseData}) {
  const [messages,setMessages]=useState([]);
  const [input,setInput]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [copied,setCopied]=useState('');
  const bottomRef=useRef(null);
  useEffect(()=>{const thread=bottomRef.current?.parentElement;if(thread)thread.scrollTo({top:thread.scrollHeight,behavior:'smooth'});},[messages,busy]);

  async function send(value=input) {
    const question=value.trim();
    if(!question||busy)return;
    const history=messages.filter(message=>message.role==='user'||message.role==='assistant').slice(-8).map(({role,content})=>({role,content:content.slice(0,4000)}));
    setInput('');setError('');setBusy(true);
    setMessages(current=>[...current,{id:crypto.randomUUID(),role:'user',content:question}]);
    try {
      const result=await request(`/cases/${encodeURIComponent(caseData.case_id)}/copilot`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question,history})});
      setMessages(current=>[...current,{id:crypto.randomUUID(),role:'assistant',content:cleanReply(result.answer),policies:result.policies||[],model:result.model,guardrail:result.guardrail_triggered}]);
    } catch(err) { setError(err.message||'The copilot could not answer. Please try again.'); }
    finally { setBusy(false); }
  }

  function onKeyDown(event) {
    if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();send();}
  }

  async function copyAnswer(message) {
    try { await navigator.clipboard.writeText(message.content);setCopied(message.id);setTimeout(()=>setCopied(''),1400); }
    catch { setError('Could not copy the response.'); }
  }

  return <section className="copilot-chat" aria-label="Reviewer copilot chat">
    <header className="copilot-chat-head"><div className="copilot-avatar"><Bot size={18}/></div><div className="copilot-chat-title"><h3>Reviewer copilot</h3><p>{caseData.service_name} · Evidence-grounded assistance</p></div><span className="copilot-safe"><ShieldCheck size={14}/> Masking on</span><button className="copilot-clear" type="button" onClick={()=>{setMessages([]);setError('');}} disabled={!messages.length||busy} title="Clear conversation" aria-label="Clear conversation"><RotateCcw size={15}/></button></header>
    <div className="copilot-chat-note"><Sparkles size={14}/><span>Ask about this request. Answers use the case evidence and cited policy references; clinicians make all coverage decisions.</span></div>
    <CriteriaReview request={request} caseData={caseData}/>
    <div className="copilot-thread" aria-live="polite">
      {!messages.length&&<div className="copilot-welcome"><span className="welcome-icon"><Sparkles size={20}/></span><b>What would you like to review?</b><p>I can summarize the submitted evidence, explain criteria, and point out missing information.</p><div className="copilot-starters">{starters.map(text=><button type="button" key={text} onClick={()=>send(text)} disabled={busy}>{text}</button>)}</div></div>}
      {messages.map(message=><article className={`chat-message ${message.role}`} key={message.id}><span className="message-avatar">{message.role==='assistant'?<Bot size={15}/>:<UserRound size={15}/>}</span><div className="message-main"><div className="message-meta"><b>{message.role==='assistant'?'Copilot':'You'}</b>{message.model&&<small>{message.model}</small>}</div><div className="message-bubble">{message.role==='assistant'?<ChatReply content={message.content}/>:message.content}</div>{message.role==='assistant'&&<div className="message-tools"><button type="button" onClick={()=>copyAnswer(message)}>{copied===message.id?<Check size={13}/>:<Copy size={13}/>} {copied===message.id?'Copied':'Copy'}</button>{message.policies.length>0&&<details className="chat-sources"><summary><FileText size={13}/> Evidence used ({message.policies.length}) <ChevronDown size={13}/></summary><div className="chat-source-list">{message.policies.map(policy=><article key={policy.id}><b>{policy.title}</b><small>{policy.source}{policy.citation?` · ${policy.citation}`:''}</small>{policy.excerpt&&<p>{policy.excerpt}</p>}</article>)}</div></details>}{message.guardrail&&<small className="chat-guardrail">Safe fallback used for this answer.</small>}</div>}</div></article>)}
      {busy&&<div className="chat-message assistant"><span className="message-avatar"><Bot size={15}/></span><div className="message-main"><div className="message-meta"><b>Copilot</b><small>Reviewing case and policy evidence</small></div><div className="message-bubble typing-indicator"><i/><i/><i/><span>Preparing a cited response…</span></div></div></div>}
      {error&&<div className="chat-error" role="alert">{error}</div>}
      <div ref={bottomRef}/>
    </div>
    <form className="copilot-composer" onSubmit={event=>{event.preventDefault();send();}}><label className="sr-only" htmlFor="copilot-question">Message the reviewer copilot</label><textarea id="copilot-question" value={input} onChange={event=>setInput(event.target.value)} onKeyDown={onKeyDown} rows="2" maxLength="4000" placeholder="Ask about evidence, criteria, or missing details…" disabled={busy}/><button type="submit" disabled={busy||!input.trim()} aria-label="Send message">{busy?<LoaderCircle className="spin" size={17}/>:<Send size={17}/>}</button><small>Enter to send · Shift+Enter for a new line</small></form>
  </section>;
}
