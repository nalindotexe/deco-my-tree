import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronRight, Gift, Heart, Home, Lock, LogOut, Maximize2, Plus, RefreshCw, RotateCcw, Share2, Snowflake, Sparkles, TreePine, User, X } from 'lucide-react';
import TreeScene, { COLORS, ORNAMENTS } from './TreeScene';
import { api, DEMO, SAMPLE_MESSAGES, errorMessage, saveToken } from './api';
import './christmas.css';

const dateLabel=s=>new Date(s).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
const ORNAMENT_GLYPH=Object.fromEntries(ORNAMENTS.map(o=>[o.id,o.glyph]));
function OrnamentIcon({ornament='ball',color='gold',size='normal'}){
  return <span className={`ornament-icon ${size}`} style={{'--ornament':COLORS[color]||COLORS.gold}} aria-hidden="true">
    {ORNAMENT_GLYPH[ornament]||'●'}
  </span>
}
function Modal({title,description,eyebrow,children,onClose}){
  const ref=useRef(null);
  useEffect(()=>{
    const prior=document.activeElement;
    const oldOverflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    ref.current?.focus();
    const onKey=e=>{
      if(e.key==='Escape'){e.preventDefault();onClose();return}
      if(e.key!=='Tab'||!ref.current)return;
      const elements=[...ref.current.querySelectorAll('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href], [tabindex="0"]')].filter(el=>el.getClientRects().length>0);
      if(!elements.length){e.preventDefault();return}
      const first=elements[0],last=elements[elements.length-1];
      if(e.shiftKey&&(document.activeElement===first||document.activeElement===ref.current)){e.preventDefault();last.focus()}
      else if(!e.shiftKey&&(document.activeElement===last||document.activeElement===ref.current)){e.preventDefault();first.focus()}
    };
    document.addEventListener('keydown',onKey);
    return()=>{document.removeEventListener('keydown',onKey);document.body.style.overflow=oldOverflow;if(prior?.isConnected)prior.focus()};
  },[onClose]);
  return <div className="modal-scrim" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}>
    <section className="christmas-modal" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
      <button className="icon-button close-modal" onClick={onClose} aria-label="Close"><X size={21}/></button>
      {eyebrow&&<div className="eyebrow">{eyebrow}</div>}
      <h2>{title}</h2>{description&&<p className="modal-description">{description}</p>}{children}
    </section>
  </div>
}
function AuthModal({onClose,onSuccess,continueToCreate=false}){
  const [signup,setSignup]=useState(false),[username,setUsername]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const submit=async e=>{e.preventDefault();if(busy)return;setError('');setBusy(true);try{const u=await api.login(username,password,signup);await onSuccess(u,continueToCreate)}catch(e){setError(errorMessage(e))}finally{setBusy(false)}};
  return <Modal onClose={onClose} eyebrow="YOUR CHRISTMAS" title={DEMO?'Try the owner experience':signup?'Start a tradition':'Welcome back'} description={DEMO?'This is a private demo. No real account or password is needed.':signup?'Create an account to start your own Christmas tree.':'Your existing account and previous Christmas trees are waiting for you.'}>
    <form className="modal-form" onSubmit={submit}>
      {!DEMO&&<><label>Username<input autoComplete="username" required maxLength={256} value={username} onChange={e=>setUsername(e.target.value)} placeholder="Your username"/></label><label>Password<input type="password" autoComplete={signup?'new-password':'current-password'} required minLength={signup?8:1} maxLength={1024} value={password} onChange={e=>setPassword(e.target.value)} placeholder={signup?'At least 8 characters':'Your password'}/></label></>}
      {error&&<p className="form-error" role="alert">{error}</p>}
      <button className="gold-button full" disabled={busy}>{busy?'One moment…':DEMO?'Continue as demo owner':signup?'Create account':'Sign in'} <Sparkles size={17}/></button>
    </form>
    {!DEMO&&<button className="text-button switch-auth" onClick={()=>{setSignup(!signup);setError('')}}>{signup?'Already have an account? Sign in':'New here? Create an account'}</button>}
  </Modal>
}
function WriteModal({onClose,onSend,treeName}){
  const [shape,setShape]=useState('star'),[color,setColor]=useState('gold'),[sender,setSender]=useState(''),[content,setContent]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const send=async e=>{e.preventDefault();if(busy)return;setBusy(true);setError('');try{await onSend({ornament:shape,color,sender:sender.trim()||'Anonymous',content:content.trim()});onClose()}catch(e){setError(errorMessage(e))}finally{setBusy(false)}};
  return <Modal onClose={onClose} eyebrow="A LITTLE CHRISTMAS MAGIC" title="Hang a wish" description={`Leave a decoration and a secret message on ${treeName}.`}>
    <form className="modal-form" onSubmit={send}>
      <div className="ornament-builder">
        <div className="chosen-decoration"><span className="spark-dot one">✦</span><span className="spark-dot two">✧</span><OrnamentIcon ornament={shape} color={color} size="big"/><span>{ORNAMENTS.find(o=>o.id===shape).label}</span></div>
        <div className="ornament-options"><label>Choose a decoration</label><div className="shape-grid">{ORNAMENTS.map(o=><button key={o.id} type="button" title={o.label} aria-label={o.label} aria-pressed={shape===o.id} className={shape===o.id?'chosen':''} onClick={()=>setShape(o.id)}><span>{o.glyph}</span><small>{o.label}</small></button>)}</div></div>
      </div>
      <div><label>Choose a colour</label><div className="colour-row">{Object.entries(COLORS).map(([name,value])=><button key={name} type="button" aria-label={name} aria-pressed={color===name} title={name} className={color===name?'selected':''} style={{background:value}} onClick={()=>setColor(name)}>{color===name&&<Check size={18}/>}</button>)}</div></div>
      <label>Your name <span className="optional">(optional)</span><input value={sender} onChange={e=>setSender(e.target.value)} maxLength={20} placeholder="Santa, a friend, or anonymous"/></label>
      <label>Your Christmas wish<textarea required maxLength={300} rows={3} value={content} onChange={e=>setContent(e.target.value)} placeholder="Something kind, funny, or heartfelt…"/><span className="char-count">{content.length}/300</span></label>
      {error&&<p className="form-error" role="alert">{error}</p>}
      <button className="gold-button full" disabled={!content.trim()||busy}>{busy?'Hanging your wish…':'Hang on the tree'} <Gift size={18}/></button>
      <span className="secure-hint"><Lock size={13}/> Only the owner can read this wish on Christmas morning.</span>
    </form>
  </Modal>
}
function ReadModal({message,tree,onClose,onDelete}){
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[confirmRemove,setConfirmRemove]=useState(false);
  const canRead=message.canRead===true&&tree.isOwner;
  return <Modal onClose={onClose} eyebrow={canRead?'A CHRISTMAS WISH':'A LITTLE SECRET'} title={canRead?`From ${message.sender||'Anonymous'}`:tree.isOwner?`From ${message.sender||'Anonymous'}`:'Wrapped with love'}>
    <div className="read-ornament"><OrnamentIcon ornament={message.ornament} color={message.color} size="big"/></div>
    <div className="message-paper">{canRead?<p>{message.content}</p>:<><Lock size={21}/><strong>{tree.isOwner?'Not quite Christmas yet':'A private wish'}</strong><p>{tree.isOwner?`Unwraps on ${dateLabel(tree.unlockAt)}.`:'Only the owner will be able to unwrap this decoration.'}</p></>}</div>
    <span className="caption-line">Hung {new Date(message.createdAt).toLocaleDateString()}</span>
    {tree.isOwner&&!tree.archived&&(confirmRemove?
      <div className="remove-confirm"><p>Remove this decoration and its message permanently?</p><div className="confirm-actions"><button type="button" className="outline-button" disabled={busy} onClick={()=>setConfirmRemove(false)}>Cancel</button><button type="button" className="danger-button" disabled={busy} onClick={async()=>{if(busy)return;setBusy(true);try{await onDelete(message.id);onClose()}catch(e){setError(errorMessage(e));setBusy(false)}}}>{busy?'Removing…':'Confirm removal'}</button></div></div>:
      <button type="button" className="danger-button" onClick={()=>setConfirmRemove(true)}>Remove decoration</button>)}
    {error&&<p className="form-error">{error}</p>}
  </Modal>
}
function CreateModal({season,onClose,onCreate}){
  const [name,setName]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  return <Modal onClose={onClose} eyebrow={`CHRISTMAS ${season}`} title="Make it yours" description="Give your tree a name and share it with your favourite people.">
    <form className="modal-form" onSubmit={async e=>{e.preventDefault();if(busy)return;setBusy(true);setError('');try{await onCreate(name.trim());onClose()}catch(e){setError(errorMessage(e))}finally{setBusy(false)}}}>
      <label>Tree name<input required value={name} onChange={e=>setName(e.target.value)} maxLength={100} placeholder="e.g. Nalin’s Christmas tree"/></label>
      {error&&<p className="form-error">{error}</p>}
      <button className="gold-button full" disabled={!name.trim()||busy}><TreePine size={19}/>{busy?'Growing your tree…':'Create my tree'}</button>
    </form>
  </Modal>
}
function Countdown({unlockAt,archived,onUnlock}){
  const target=Date.parse(unlockAt);
  const [now,setNow]=useState(Date.now());
  useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(id)},[]);
  const remaining=Math.max(0,Math.ceil((target-now)/1000));
  const previous=useRef(remaining);
  useEffect(()=>{if(previous.current>0&&remaining===0&&!archived)onUnlock?.();previous.current=remaining},[remaining,archived,onUnlock]);
  if(remaining<=0||archived)return <div className="unlock-status"><Check size={15}/> Christmas memories are ready</div>;
  const items=[['Days',Math.floor(remaining/86400)],['Hrs',Math.floor(remaining/3600)%24],['Min',Math.floor(remaining/60)%60],['Sec',remaining%60]];
  return <div className="countdown-wrap"><div className="small-heading"><Lock size={13}/> Wishes unlock in</div><div className="countdown">{items.map(([label,v])=><div key={label}><strong>{String(v).padStart(2,'0')}</strong><small>{label}</small></div>)}</div></div>
}
function ShareModal({url,onClose,onCopied}){
  const ref=useRef(null),[status,setStatus]=useState('');
  async function copy(){
    try{
      if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');
      await navigator.clipboard.writeText(url);onCopied();onClose();
    }catch{
      ref.current?.focus();ref.current?.select();
      try{if(document.execCommand('copy')){onCopied();onClose();return}}catch{}
      setStatus('Link selected. Press Ctrl+C (or long-press and Copy on mobile).');
    }
  }
  async function nativeShare(){
    try{await navigator.share({title:'Deco My Tree',text:'Come decorate my Christmas tree!',url});onClose()}
    catch(e){if(e.name!=='AbortError')setStatus('Sharing is unavailable. You can still copy the link.')}
  }
  return <Modal title="Share your tree" description={DEMO?'This preview uses browser-local demo data. The sample tree link works across devices; custom demo trees and decorations stay in this browser.':'Send the link to friends so they can add a wish without an account.'} onClose={onClose}>
    <label className="share-label" htmlFor="share-url">Tree link</label>
    <input id="share-url" ref={ref} className="share-input" readOnly value={url} onFocus={e=>e.target.select()}/>
    <div className="share-actions"><button className="gold-button full" onClick={copy}><Check size={17}/> Copy link</button>{typeof navigator.share==='function'&&<button className="outline-button full" onClick={nativeShare}><Share2 size={16}/> Share using device</button>}</div>
    {status&&<p className="secure-hint" role="status">{status}</p>}
  </Modal>
}
const sampleTree={id:'sample',name:'The magic of Christmas',season:2026,isOwner:false,archived:false,unlockAt:'2026-12-25T00:00:00Z'};
export default function DecoMyTree(){
  const [user,setUser]=useState(null),[season,setSeason]=useState(2026),[tree,setTree]=useState(null),[messages,setMessages]=useState([]),[trees,setTrees]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState(''),[modal,setModal]=useState(null),[selectedId,setSelectedId]=useState(null),[rotating,setRotating]=useState(false),[resetKey,setResetKey]=useState(0),[showAll,setShowAll]=useState(false),[expanded,setExpanded]=useState(false);
  const routeVersion=useRef(0);
  const [refreshing,setRefreshing]=useState(false);
  const urlTree=()=>{const params=new URLSearchParams(location.search);return params.get('treeId')||(DEMO&&!params.has('home')?'preview-2026':null)};
  function setRoute(id){const url=new URL(location.href);if(id){url.searchParams.set('treeId',id);url.searchParams.delete('home')}else{url.searchParams.delete('treeId');if(DEMO)url.searchParams.set('home','1')}history.pushState({},'',url)}
  async function refreshTrees(u){if(u)try{setTrees(await api.trees())}catch(e){setNotice(errorMessage(e))}else setTrees([])}
  async function loadTree(id,{push=false}={}){
    const v=++routeVersion.current;setLoading(true);setError('');setSelectedId(null);setShowAll(false);setRefreshing(false);
    if(push)setRoute(id);
    if(!id){setTree(null);setMessages([]);setLoading(false);return}
    try{const [t,m]=await Promise.all([api.tree(id),api.messages(id)]);if(v!==routeVersion.current)return;setTree(t);setMessages(m)}
    catch(e){if(v!==routeVersion.current)return;if(e.response?.status===401&&!DEMO){saveToken(null);setUser(null);setTrees([]);return loadTree(id)}setError(errorMessage(e));setTree(null);setMessages([])}
    finally{if(v===routeVersion.current)setLoading(false)}
  }
  useEffect(()=>{
    localStorage.removeItem('deco_user_account');
    let active=true;
    (async()=>{let u=null;try{setSeason(await api.season());if(api.token())u=await api.me()}catch(e){if(e.response?.status===401)saveToken(null)}if(!active)return;setUser(u);await refreshTrees(u);await loadTree(urlTree())})();
    const onPop=()=>{setModal(null);loadTree(urlTree())};window.addEventListener('popstate',onPop);
    return()=>{active=false;window.removeEventListener('popstate',onPop)}
  },[]);
  useEffect(()=>{if(notice){const t=setTimeout(()=>setNotice(''),3500);return()=>clearTimeout(t)}},[notice]);
  async function loginSuccess(u,continueToCreate=false){setUser(u);await refreshTrees(u);await loadTree(urlTree());setModal(continueToCreate?'create':null);setNotice('Welcome back!')}
  async function logout(){++routeVersion.current;setModal(null);setUser(null);setTrees([]);setMessages([]);setSelectedId(null);setTree(null);try{await api.logout()}catch{setNotice('Signed out locally. Server session revocation failed.')}await loadTree(urlTree())}
  const activeTree=tree||{...sampleTree,season,unlockAt:`${season}-12-25T00:00:00Z`};
  const shownMessages=tree?messages:error?[]:SAMPLE_MESSAGES;
  const selected=shownMessages.find(m=>m.id===selectedId);
  const isSample=!tree;
  const select=id=>{if(!loading){setSelectedId(id);setModal('read')}};
  const refresh=async()=>{if(!tree)return;const id=tree.id,v=routeVersion.current;
    try{const [t,m]=await Promise.all([api.tree(id),api.messages(id)]);if(v===routeVersion.current){setTree(t);setMessages(m)}}
    catch(e){if(v!==routeVersion.current)return;if(e.response?.status===401&&!DEMO){saveToken(null);setUser(null);setTrees([]);await loadTree(id);throw Error('Session expired. Sign in again.')}throw e}
  };
  const refreshDecorations=async()=>{if(!tree||refreshing)return;setRefreshing(true);try{await refresh();setNotice('Decorations refreshed')}catch(e){setNotice(errorMessage(e))}finally{setRefreshing(false)}};
  async function create(name){const t=await api.create(name);await refreshTrees(user);await loadTree(t.id,{push:true});setNotice('Your Christmas tree is ready!')}
  async function decorate(data){if(!tree)return;await api.decorate({...data,treeId:tree.id});try{await refresh();setNotice('Your wish is hanging on the tree!')}catch{setNotice('Wish saved. Refresh the decorations to see it.');}}
  const share=()=>{if(tree)setModal('share')};
  const sharedUrl=tree?new URL(location.pathname+'?treeId='+encodeURIComponent(tree.id),location.origin).href:'';
  const home=()=>{setRoute(null);loadTree(null);refreshTrees(user)};
  const openCreate=()=>setModal(user?'create':'auth-create');
  const closeModal=useCallback(()=>{setModal(null);setSelectedId(null)},[]);
  return <div className="deco-app">
    <header className="topbar">
      <button className="brand" onClick={home} aria-label="Deco My Tree home"><span className="brand-mark"><TreePine size={24} strokeWidth={1.8}/><span>✦</span></span><span>deco<span className="brand-accent">my</span>tree<small>CHRISTMAS {season}</small></span></button>
      <div className="topbar-actions">
        {DEMO&&<span className="preview-tag"><span/> Private preview</span>}
        {user?<><button className="nav-button" onClick={home}><Home size={16}/><span>My trees</span></button><button className="nav-button account" title="Sign out" aria-label={`Sign out of ${user.username}`} onClick={logout}><User size={16}/><span>{user.username}</span><LogOut size={14}/></button></>:<button className="nav-button account" onClick={()=>setModal('auth')}><User size={16}/><span>{DEMO?'Owner preview':'Sign in'}</span></button>}
      </div>
    </header>
    <main className="deco-main">
      <div className="title-row"><div><div className="eyebrow"><span className="tiny-star">✦</span> {tree?.archived?'CHRISTMAS MEMORIES':'A LITTLE MAGIC, TOGETHER'}</div><h1>{activeTree.name}<span>.</span></h1><p>{tree?tree.archived?'A little piece of Christmas, saved forever.':'Every decoration is a wish from someone who cares.':'Create a tree, share the link, and let your friends fill it with little wishes.'}</p></div>
        {tree&&!tree.archived&&<button className="outline-button desktop-share" disabled={loading} onClick={share}><Share2 size={17}/> Share tree</button>}
      </div>
      {error&&<div className="error-banner" role="alert">{error} <button className="text-button" onClick={home}>Go home</button></div>}
      <div className={`experience-grid ${expanded?'expanded':''}`}>
        <section className="viewer-card">
          <div className="scene-area"><TreeScene messages={shownMessages} onSelect={select} autoRotate={rotating} resetKey={resetKey}/>
            <div className="scene-top"><span className="world-tag"><span className="live-dot"/> {tree?.archived?'ARCHIVED FOREST':'WINTER FOREST'}</span><button className="glass-icon" aria-label={expanded?'Exit expanded view':'Expand tree view'} title={expanded?'Exit expanded view':'Expand tree view'} onClick={()=>setExpanded(!expanded)}><Maximize2 size={18}/></button></div>
            <div className="scene-bottom"><div className="scene-hint"><span className="orbit-glyph">⟲</span><span>Drag to orbit · Scroll or pinch to zoom</span></div><div className="scene-tools"><button aria-pressed={rotating} onClick={()=>setRotating(!rotating)} className={rotating?'active':''} title="Auto rotate"><RefreshCw size={15}/> <span>Auto</span></button><button onClick={()=>{setResetKey(k=>k+1);setRotating(false)}} title="Reset camera"><RotateCcw size={15}/> <span>Reset</span></button></div></div>
            {loading&&<div className="tree-loading-overlay"><RefreshCw size={20} className="spin"/> Loading tree…</div>}
          </div>
          <div className="viewer-footer"><div className="viewer-stat"><span className="small-stat-icon"><Sparkles size={18}/></span><div><strong>{shownMessages.length} decorations</strong><small>Little moments of joy</small></div></div><div className="viewer-stat"><span className="small-stat-icon"><Snowflake size={18}/></span><div><strong>{activeTree.season} Season</strong><small>{tree?.archived?'Read-only archive':'Christmas wishes'}</small></div></div><span className="interactive-label"><span/> Interactive 3D</span></div>
        </section>
        <aside className="tree-sidebar">
          <section className="side-card main-action">
            <span className="gift-emblem"><Gift size={25} strokeWidth={1.6}/><i>✦</i></span>
            <h2>{isSample?'Start a tradition':tree.archived?'A season to remember':'Leave a little magic'}</h2>
            <p>{isSample?'Grow your own tree and fill it with messages from the people you love.':tree.archived?'These wishes are saved from a previous Christmas. Make a new tree for this year.':'Choose an ornament, write a message, and make this tree a little brighter.'}</p>
            {isSample||tree.archived?<button className="gold-button full" disabled={loading} onClick={openCreate}><Plus size={19}/> Create my tree</button>:<button className="gold-button full" disabled={loading} onClick={()=>setModal('write')}><Gift size={19}/> Decorate tree</button>}
            <div className="sub-actions">{tree&&!tree.archived?<button className="outline-button full" disabled={loading} onClick={share}><Share2 size={16}/> Share with friends</button>:null}{!user&&<button className="text-button" onClick={()=>setModal('auth')}>{DEMO?'Try the owner view':'Already have an account? Sign in'}</button>}</div>
            <div className="card-rule"/><Countdown key={activeTree.id} unlockAt={activeTree.unlockAt} archived={activeTree.archived} onUnlock={()=>{if(tree)refreshDecorations()}}/>
          </section>
          {user&&!tree&&<section className="side-card my-trees-card"><div className="section-title"><h2>My trees</h2><button className="icon-button" onClick={openCreate} aria-label="Create a tree"><Plus size={18}/></button></div>{trees.length===0?<p className="muted">No trees yet. Start with one!</p>:trees.map(t=><button key={t.id} className="tree-link" onClick={()=>loadTree(t.id,{push:true})}><TreePine size={20}/><span><strong>{t.name}</strong><small>{t.season}{t.archived?' · Archive':' · Current season'}</small></span><ChevronRight size={16}/></button>)}</section>}
          <section className="side-card wishes-card"><div className="section-title"><h2>Decorations <span>{shownMessages.length}</span></h2><div className="wishes-actions"><span className="lock-label"><Lock size={13}/> {tree?.isOwner?'Owner':'Private'}</span>{tree&&<button className="icon-button refresh-button" type="button" title="Refresh decorations" aria-label="Refresh decorations" disabled={refreshing||loading} onClick={refreshDecorations}><RefreshCw className={refreshing?'spin':''} size={15}/></button>}</div></div><p className="muted">Tap any decoration to take a closer look.</p>
            <div className="wishes-list">{(showAll?shownMessages:shownMessages.slice(0,5)).map(m=><button key={m.id} className="wish-row" disabled={loading} onClick={()=>select(m.id)}><OrnamentIcon ornament={m.ornament} color={m.color}/><span><strong>{tree?.isOwner?m.sender||'Anonymous':'A Christmas wish'}</strong><small>{ORNAMENTS.find(o=>o.id===(m.ornament||'ball'))?.label||'Bauble'} · {m.color}</small></span><span className="wish-lock">{m.canRead&&tree?.isOwner?<ChevronRight size={16}/>:<Lock size={14}/>}</span></button>)}</div>
            {shownMessages.length===0&&<div className="empty-wishes"><Gift size={25}/><span>Room for the first wish.</span></div>}
            {shownMessages.length>5&&<button className="text-button view-all" onClick={()=>setShowAll(!showAll)}>{showAll?'Show fewer':`View all ${shownMessages.length} decorations`} <ChevronDown size={15}/></button>}
          </section>
        </aside>
      </div>
      <footer className="site-footer"><span><Heart size={14}/> Made with a little Christmas magic by Nalin.</span><span>{DEMO?'Preview data only — no connection to the production database.':`Deco My Tree · ${season}`}</span></footer>
    </main>
    {notice&&<div className="toast" role="status"><Check size={18}/>{notice}<button onClick={()=>setNotice('')} aria-label="Dismiss"><X size={15}/></button></div>}
    {(modal==='auth'||modal==='auth-create')&&<AuthModal onClose={closeModal} onSuccess={loginSuccess} continueToCreate={modal==='auth-create'}/>}
    {modal==='create'&&<CreateModal season={season} onClose={closeModal} onCreate={create}/>}
    {modal==='write'&&tree&&<WriteModal onClose={closeModal} onSend={decorate} treeName={tree.name}/>}
    {modal==='read'&&selected&&<ReadModal message={selected} tree={activeTree} onClose={closeModal} onDelete={async id=>{await api.remove(id);try{await refresh();setNotice('Decoration removed')}catch{setNotice('Decoration removed. Refresh the list to update it.')}}}/>}
    {modal==='share'&&tree&&<ShareModal url={sharedUrl} onClose={closeModal} onCopied={()=>setNotice('Tree link copied!')}/>}
  </div>
}
