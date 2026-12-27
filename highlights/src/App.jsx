import { useEffect, useState } from "react";
import { Archive, ArrowLeft, Check, ChevronRight, Clapperboard, FileVideo, FolderOpen, HardDrive, Import, Music2, Plus, Search, ShieldCheck, Sparkles, Video } from "lucide-react";

const api = window.highlights;
const initialForm = { eventName: "", clientName: "", date: new Date().toISOString().slice(0, 10), eventType: "celebration" };
const bytes = n => n < 1048576 ? Math.round(n / 1024) + " KB" : (n / 1048576).toFixed(1) + " MB";

export default function App() {
  const [workspace,setWorkspace] = useState("");
  const [projects,setProjects] = useState([]);
  const [active,setActive] = useState(null);
  const [view,setView] = useState("home");
  const [form,setForm] = useState(initialForm);
  const [creating,setCreating] = useState(false);
  const [notice,setNotice] = useState("");
  const [busy,setBusy] = useState(false);
  const [selected,setSelected] = useState(null);
  const [search,setSearch] = useState("");
  const [version,setVersion] = useState("0.1.0");

  useEffect(()=>{ if(api) api.version().then(setVersion).catch(()=>{}); },[]);
  const refresh = async root => { const list = await api.listProjects(root || workspace); setProjects(list); };
  const chooseWorkspace = async () => { const root = await api.chooseWorkspace(); if(root){setWorkspace(root);await refresh(root);setNotice("Workspace connected. Project files stay on this computer or drive.");} };
  const createProject = async e => {
    e.preventDefault(); if(!workspace || !form.eventName.trim()) return;
    setBusy(true);
    try { const p = await api.createProject(workspace,form); setProjects(old=>[p,...old]);setActive(p);setView("project");setCreating(false);setForm(initialForm);setNotice("Event project created. Import guest recordings to begin."); }
    catch(err){setNotice(err.message || "Could not create project.");} finally{setBusy(false);}
  };
  const openProject = p => {setActive(p);setSelected(null);setView("project");setNotice("");};
  const importMedia = async () => {
    setBusy(true);
    try { const r = await api.importMedia(active.projectPath); if(r){setActive({...r.project,projectPath:active.projectPath});await refresh();setNotice(r.imported.length+" recording(s) copied into Originals. Source files were not moved or modified.");} }
    catch(err){setNotice(err.message || "Import failed.");} finally{setBusy(false);}
  };
  const updateClip = async (id,patch) => {
    const next = {...active,media:active.media.map(m=>m.id===id?{...m,...patch}:m)};
    await api.saveProject(active.projectPath,next);setActive({...next,projectPath:active.projectPath});setSelected({...selected,...patch});
  };
  const addMusic = async () => { const track=await api.chooseMusic();if(!track)return;const next={...active,music:{...active.music,path:track.path,title:track.name}};await api.saveProject(active.projectPath,next);setActive({...next,projectPath:active.projectPath});setNotice("Music added. Verify usage and distribution rights before delivery."); };

  if(!api) return <div className="unsupported"><Clapperboard/><h1>Video Memento Highlights</h1><p>Launch the desktop app with <code>npm run electron:dev</code> from the highlights folder.</p></div>;

  return <div className="app">
    <aside className="sidebar">
      <div className="brand"><div className="brand-icon"><Clapperboard/></div><div><b>VIDEO MEMENTO</b><span>HIGHLIGHTS STUDIO</span></div></div>
      <small className="overline">WORKSPACE</small>
      <button className="workspace" onClick={chooseWorkspace}><HardDrive size={16}/><span>{workspace ? workspace.split(/[\\/]/).filter(Boolean).slice(-1)[0] : "Choose workspace"}</span></button>
      <nav><button className={view==="home"?"nav active":"nav"} onClick={()=>{setView("home");setActive(null)}}><Archive size={16}/> All projects</button>{active&&<button className={view==="project"?"nav active":"nav"} onClick={()=>setView("project")}><Video size={16}/> Current event</button>}</nav>
      <div className="privacy"><ShieldCheck size={16}/> LOCAL-FIRST WORKFLOW<br/>Original recordings stay yours.</div>
    </aside>
    <main className="main">
      <header><div className="crumb">VIDEO MEMENTO <ChevronRight size={13}/> <b>{view==="home"?"Projects":active?.eventName}</b></div><span className="local">● LOCAL WORKSPACE · v{version}</span></header>
      {notice&&<div className="notice"><Check size={15}/>{notice}<button onClick={()=>setNotice("")}>×</button></div>}
      {view==="home"&&<section className="content">
        <div className="heading"><div><small className="overline">YOUR PRODUCTION DESK</small><h1>Every voice has a story.</h1><p>Bring the moments together. Shape the memory.</p></div><button className="primary" disabled={!workspace} onClick={()=>setCreating(true)}><Plus size={16}/> New event project</button></div>
        <div className="hero"><small className="overline">THE HIGHLIGHTS WORKFLOW</small><h2>From individual messages<br/>to one unforgettable film.</h2><p>Import guest recordings, curate the moments, and prepare a film that feels like the event itself.</p><div className="steps">01 IMPORT　—　02 CURATE　—　03 ASSEMBLE　—　04 DELIVER</div><Sparkles className="spark"/></div>
        {!workspace?<div className="empty"><HardDrive size={27}/><h3>Choose where your projects live</h3><p>Select a folder on this computer or an external drive. Each event gets its own project folder.</p><button className="secondary" onClick={chooseWorkspace}><FolderOpen size={16}/> Choose workspace folder</button></div>:
        <><div className="section-title"><h2>Event projects</h2><span>{projects.length} projects</span></div>{projects.length===0?<div className="empty"><Archive/><h3>No event projects yet</h3><p>Create your first event project to begin producing highlights.</p><button className="primary" onClick={()=>setCreating(true)}><Plus size={16}/> Create event project</button></div>:
        <div className="project-grid">{projects.map(p=><button className="project-card" key={p.id} onClick={()=>openProject(p)}><div className="project-art"><Clapperboard size={26}/><small>{p.eventType}</small></div><div className="project-copy"><b>{p.eventName}</b><span>{p.clientName||"Private event"} · {p.eventDate}</span><small>{p.media?.length||0} recordings <ChevronRight size={13}/></small></div></button>)}</div>}</>}
      </section>}
      {view==="project"&&active&&<section className="content">
        <button className="back" onClick={()=>{setView("home");setActive(null)}}><ArrowLeft size={15}/> All projects</button>
        <div className="heading"><div><small className="overline">{active.id} · {active.eventDate}</small><h1>{active.eventName}</h1><p>{active.clientName||"Event production"} · {active.media.length} imported recordings</p></div><button className="primary" disabled={busy} onClick={importMedia}><Import size={16}/>{busy?"Importing…":"Import recordings"}</button></div>
        <div className="stats"><div><small>RECORDINGS</small><b>{active.media.length}</b></div><div><small>IN FILM</small><b>{active.media.filter(m=>m.include).length}</b></div><div><small>ORIGINAL MEDIA</small><b>{bytes(active.media.reduce((n,m)=>n+m.size,0))}</b></div><div><small>BACKGROUND MUSIC</small><b className="music-name">{active.music?.title||"Not selected"}</b></div></div>
        <div className="section-title"><div><h2>Media library</h2><p>Review and curate guest messages.</p></div><div className="actions"><button className="secondary" onClick={addMusic}><Music2 size={14}/> Add music</button><button className="secondary" onClick={()=>api.openProjectFolder(active.projectPath)}><FolderOpen size={14}/> Open folder</button></div></div>
        {!active.media.length?<div className="empty"><FileVideo size={28}/><h3>Your media library is ready</h3><p>Import WebM recordings from Video Memento Booth. Originals are copied into this project; source files remain untouched.</p><button className="primary" onClick={importMedia}><Import size={16}/> Import guest recordings</button></div>:
        <div className="media-layout"><div className="media-list">{active.media.filter(m=>(m.guestName+" "+m.filename).toLowerCase().includes(search.toLowerCase())).map(m=><button key={m.id} className={selected?.id===m.id?"media-row chosen":"media-row"} onClick={()=>setSelected(m)}><FileVideo size={20}/><span><b>{m.guestName||m.filename}</b><small>{m.filename} · {bytes(m.size)}</small></span><i className={m.include?"included":"excluded"}>{m.include?"IN FILM":"EXCLUDED"}</i></button>)}</div>
        <aside className="inspector">{selected?<><small className="overline">CLIP INSPECTOR</small><h3>{selected.guestName}</h3><p>{selected.filename}</p><button className="secondary full" onClick={()=>updateClip(selected.id,{include:!selected.include})}>{selected.include?"Included in film · Click to exclude":"Excluded · Click to include"}</button><label>Guest name<input value={selected.guestName} onChange={e=>setSelected({...selected,guestName:e.target.value})} onBlur={()=>updateClip(selected.id,{guestName:selected.guestName})}/></label><label>Prompt<textarea value={selected.prompt||""} onChange={e=>setSelected({...selected,prompt:e.target.value})} onBlur={()=>updateClip(selected.id,{prompt:selected.prompt})}/></label><label>Editor notes<textarea value={selected.notes||""} onChange={e=>setSelected({...selected,notes:e.target.value})} onBlur={()=>updateClip(selected.id,{notes:selected.notes})}/></label><small className="safe"><ShieldCheck size={13}/> Original file preserved.</small></>:<div className="inspect-empty"><Search/><b>Select a recording</b><span>Clip details and editorial controls appear here.</span></div>}</aside></div>}
        <div className="next"><div><small className="overline">NEXT IN THE WORKFLOW</small><h3>Ready to shape the story?</h3><p>The montage builder will assemble your selected clips into a proposed sequence.</p></div><button className="primary" disabled={!active.media.some(m=>m.include)}><Sparkles size={15}/> Montage builder <small>COMING NEXT</small></button></div>
      </section>}
      <footer>VIDEO MEMENTO HIGHLIGHTS <i>BY TADHANA</i><span>CAPTURED MOMENTS. THOUGHTFULLY TOLD.</span></footer>
    </main>
    {creating&&<div className="overlay"><form className="modal" onSubmit={createProject}><div className="modal-title"><div><small className="overline">NEW PRODUCTION</small><h2>Create an event project</h2></div><button type="button" onClick={()=>setCreating(false)}>×</button></div><label>Event name<input autoFocus required value={form.eventName} onChange={e=>setForm({...form,eventName:e.target.value})} placeholder="e.g. Johnnie Walkers Christmas Reunion"/></label><label>Client / host<input value={form.clientName} onChange={e=>setForm({...form,clientName:e.target.value})} placeholder="e.g. The Johnnie Walkers"/></label><div className="form-row"><label>Event date<input type="date" value={form.date} onChange={e=>setForm({...form,date:e.target.value})}/></label><label>Event type<select value={form.eventType} onChange={e=>setForm({...form,eventType:e.target.value})}><option value="wedding">Wedding</option><option value="birthday">Birthday</option><option value="anniversary">Anniversary</option><option value="reunion">Reunion</option><option value="corporate">Corporate</option><option value="celebration">Celebration</option></select></label></div><p className="modal-note"><ShieldCheck size={15}/> Originals will be copied into this project, never moved.</p><button className="primary full" disabled={busy}>{busy?"Creating…":"Create project"} <ChevronRight size={15}/></button></form></div>}
  </div>;
}
