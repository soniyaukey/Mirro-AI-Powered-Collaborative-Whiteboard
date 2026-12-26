import { useEffect, useMemo, useRef, useState } from 'react';
import { Ellipse, Group, Layer, Line, Rect, Stage, Text, Transformer } from 'react-konva';
import Konva from 'konva';
import { io, Socket } from 'socket.io-client';

type ObjectType = 'sticky'|'rect'|'ellipse'|'text'|'connector';
type BoardObject = { id:string; type:ObjectType; x:number; y:number; w?:number; h?:number; text?:string; color?:string; points?:number[] };
type Comment = { id:string; author:string; text:string; createdAt:string };
const colors = ['#fff2a8','#c8f0d1','#ffd4d4','#cfe7ff','#dcd1ff'];
const initialObjects: BoardObject[] = [
  {id:'sticky-1',type:'sticky',x:170,y:150,w:190,h:130,text:'Authentication\n• Login flow\n• JWT sessions',color:colors[0]},
  {id:'sticky-2',type:'sticky',x:430,y:120,w:190,h:130,text:'Dashboard\n• Board list\n• Team activity',color:colors[1]},
  {id:'sticky-3',type:'sticky',x:690,y:190,w:190,h:130,text:'API integration\n• REST endpoints\n• Role checks',color:colors[2]},
  {id:'rect-1',type:'rect',x:390,y:390,w:230,h:110,text:'Frontend',color:'#9bc8ff'},
  {id:'ellipse-1',type:'ellipse',x:760,y:410,w:180,h:110,text:'Backend',color:'#a8edbf'},
  {id:'connector-1',type:'connector',x:0,y:0,points:[620,250,760,410]},
];

export default function App() {
  const [objects,setObjects] = useState<BoardObject[]>(initialObjects);
  const [selectedId,setSelectedId] = useState<string|null>(null);
  const [tool,setTool] = useState<ObjectType|'select'|'pan'>('select');
  const [zoom,setZoom] = useState(1);
  const [position,setPosition] = useState({x:0,y:0});
  const [comments,setComments] = useState<Comment[]>([{id:'c1',author:'Soniya',text:'Please review this API flow.',createdAt:'Just now'}]);
  const [commentText,setCommentText] = useState('');
  const [aiPrompt,setAiPrompt] = useState('');
  const [aiResult,setAiResult] = useState('');
  const [sidebar,setSidebar] = useState<'comments'|'ai'>('comments');
  const [showLogin,setShowLogin] = useState(false);
  const [loggedIn,setLoggedIn] = useState(false);
  const [name,setName] = useState('Guest');
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [authError,setAuthError] = useState('');
  const [history,setHistory] = useState<BoardObject[][]>([]);
  const [future,setFuture] = useState<BoardObject[][]>([]);
  const transformerRef = useRef<Konva.Transformer>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const socketRef = useRef<Socket|null>(null);

  useEffect(() => {
    const saved = localStorage.getItem('mirro-board');
    if (saved) { try { setObjects(JSON.parse(saved)); } catch {} }
    socketRef.current = io();
    socketRef.current.on('board:update',(next:BoardObject[])=>setObjects(next));
    return () => { socketRef.current?.disconnect(); };
  },[]);
  useEffect(()=>{localStorage.setItem('mirro-board',JSON.stringify(objects));},[objects]);
  useEffect(()=>{
    const stage=stageRef.current; const node=transformerRef.current;
    if(!stage||!node)return;
    const selected=selectedId?stage.findOne(`#${selectedId}`):undefined;
    node.nodes(selected?[selected]:[]);
    node.getLayer()?.batchDraw();
  },[selectedId,objects]);

  const canUndo=history.length>0, canRedo=future.length>0;
  function commit(next:BoardObject[]) { setHistory(h=>[...h.slice(-40),objects]); setFuture([]); setObjects(next); socketRef.current?.emit('board:update',next); }
  function addObject(type:ObjectType) {
    const id=`${type}-${Date.now()}`; const center={x:(900-position.x)/zoom,y:(600-position.y)/zoom}; let item:BoardObject;
    if(type==='sticky') item={id,type,x:center.x-90,y:center.y-60,w:180,h:120,text:'New sticky note',color:colors[0]};
    else if(type==='rect') item={id,type,x:center.x-100,y:center.y-55,w:200,h:110,text:'Rectangle',color:'#d9d6ff'};
    else if(type==='ellipse') item={id,type,x:center.x-90,y:center.y-55,w:180,h:110,text:'Ellipse',color:'#c9f2d8'};
    else if(type==='text') item={id,type,x:center.x-80,y:center.y-20,w:160,h:40,text:'Text',color:'#222222'};
    else item={id,type,x:0,y:0,points:[center.x-100,center.y,center.x+100,center.y]};
    commit([...objects,item]); setSelectedId(id); setTool('select');
  }
  function updateObject(id:string,patch:Partial<BoardObject>) { setObjects(items=>items.map(item=>item.id===id?{...item,...patch}:item)); }
  function finishDrag(){socketRef.current?.emit('board:update',objects);}
  function undo(){if(!history.length)return; const previous=history.at(-1)!; setFuture(f=>[objects,...f]);setHistory(h=>h.slice(0,-1));setObjects(previous);socketRef.current?.emit('board:update',previous);}
  function redo(){if(!future.length)return; const next=future[0];setHistory(h=>[...h,objects]);setFuture(f=>f.slice(1));setObjects(next);socketRef.current?.emit('board:update',next);}
  function deleteSelected(){if(!selectedId)return;commit(objects.filter(item=>item.id!==selectedId));setSelectedId(null);}
  function handleWheel(event:Konva.KonvaEventObject<WheelEvent>) {
    event.evt.preventDefault(); const stage=stageRef.current; if(!stage)return;
    const pointer=stage.getPointerPosition(); if(!pointer)return;
    const direction=event.evt.deltaY>0?-1:1; const nextScale=Math.min(3,Math.max(.35,zoom*(direction>0?1.08:.92))); const oldScale=zoom;
    const point={x:(pointer.x-position.x)/oldScale,y:(pointer.y-position.y)/oldScale};
    setZoom(nextScale);setPosition({x:pointer.x-point.x*nextScale,y:pointer.y-point.y*nextScale});
  }
  async function login(){
    setAuthError('');
    try{
      const response=await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})});
      const data=await response.json(); if(!response.ok)throw new Error(data.error||'Login failed');
      setName(data.user.name);setLoggedIn(true);setShowLogin(false);
    }catch(error){setAuthError(error instanceof Error?error.message:'Login failed');}
  }
  function runAi(){
    if(!aiPrompt.trim())return; const prompt=aiPrompt.toLowerCase();
    let result='Meeting summary:\nMain topics: authentication, dashboard development, API integration.\nAction items:\n1. Complete login flow.\n2. Design dashboard views.\n3. Review API contract.';
    if(prompt.includes('cluster')||prompt.includes('note')) result='I reviewed the board and found these themes:\n1. Authentication and security\n2. Dashboard and analytics\n3. API integration\n\nSuggested next step: Assign owners and deadlines to the highest-impact theme.';
    if(prompt.includes('diagram')||prompt.includes('architect')) result='Architecture draft:\nClient -> REST API -> Authentication + Workspaces\nBackend -> PostgreSQL\nBackend -> Redis cache\nRealtime server -> WebSocket clients';
    setAiResult(result);
  }
  function addComment(){if(!commentText.trim())return;setComments(items=>[...items,{id:`c-${Date.now()}`,author:name,text:commentText.trim(),createdAt:'Just now'}]);setCommentText('');}
  const participantCount=useMemo(()=>3,[]);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand"><span className="brand-mark">M</span><b>Mirro</b></div>
        <div className="board-title"><b>Product Sprint</b><span>Saved locally</span></div>
        <div className="top-actions"><div className="avatars"><span>SU</span><span>PP</span><span>+{participantCount}</span></div><button className="share-button" onClick={()=>navigator.clipboard.writeText(location.href)}>Share</button><button className="profile-button" onClick={()=>setShowLogin(true)}>{loggedIn?name:'Guest'}</button></div>
      </header>
      <aside className="toolbar">
        {(['select','pan','sticky','rect','ellipse','text','connector'] as const).map(item=>(
          <button key={item} className={tool===item?'active':''} title={item} onClick={()=>item==='select'||item==='pan'?setTool(item):addObject(item)}>
            {item==='select'?'↖':item==='pan'?'✋':item==='sticky'?'▣':item==='rect'?'□':item==='ellipse'?'○':item==='text'?'T':'⌁'}
          </button>
        ))}
        <div className="toolbar-divider"/><button title="Undo" onClick={undo} disabled={!canUndo}>↶</button><button title="Redo" onClick={redo} disabled={!canRedo}>↷</button><button title="Delete" onClick={deleteSelected} disabled={!selectedId}>⌫</button>
      </aside>
      <main className="canvas-wrap">
        <Stage ref={stageRef} width={Math.max(900,window.innerWidth-384)} height={window.innerHeight-64} scaleX={zoom} scaleY={zoom} x={position.x} y={position.y} draggable={tool==='pan'} onWheel={handleWheel} onMouseDown={e=>{if(e.target===e.target.getStage())setSelectedId(null)}} onDragEnd={e=>setPosition({x:e.target.x(),y:e.target.y()})}>
          <Layer>
            {objects.map(item=>{
              const common={id:item.id,x:item.x,y:item.y,draggable:tool!== 'pan',onClick:()=>setSelectedId(item.id),onTap:()=>setSelectedId(item.id),onDragEnd:(event:Konva.KonvaEventObject<DragEvent>)=>{updateObject(item.id,{x:event.target.x(),y:event.target.y()});finishDrag();}};
              if(item.type==='sticky')return <Group key={item.id}{...common}><Rect width={item.w} height={item.h} fill={item.color} cornerRadius={8} shadowColor="rgba(0,0,0,.12)" shadowBlur={10} shadowOffsetY={4}/><Text text={item.text} width={item.w} height={item.h} padding={18} fontSize={16} fill="#25252a"/></Group>;
              if(item.type==='rect')return <Group key={item.id}{...common}><Rect width={item.w} height={item.h} fill={item.color} cornerRadius={10} shadowBlur={8}/><Text text={item.text} width={item.w} height={item.h} align="center" verticalAlign="middle" fontSize={17} fontStyle="bold"/></Group>;
              if(item.type==='ellipse')return <Group key={item.id}{...common}><Ellipse x={(item.w||180)/2} y={(item.h||110)/2} radiusX={(item.w||180)/2} radiusY={(item.h||110)/2} fill={item.color} shadowBlur={8}/><Text text={item.text} width={item.w} height={item.h} align="center" verticalAlign="middle" fontSize={17} fontStyle="bold"/></Group>;
              if(item.type==='text')return <Text key={item.id}{...common} text={item.text} width={item.w} height={item.h} fontSize={22} fill={item.color}/>;
              return <Line key={item.id}{...common} points={item.points} stroke="#7c68ff" strokeWidth={3} lineCap="round" hitStrokeWidth={12}/>;
            })}
            <Transformer ref={transformerRef} rotateEnabled={false} borderStroke="#765df6" anchorStroke="#765df6" anchorFill="#fff"/>
          </Layer>
        </Stage>
        <div className="zoom-controls"><button onClick={()=>setZoom(z=>Math.max(.35,z-.1))}>−</button><span>{Math.round(zoom*100)}%</span><button onClick={()=>setZoom(z=>Math.min(3,z+.1))}>+</button></div>
      </main>
      <aside className="right-panel">
        <div className="panel-tabs"><button className={sidebar==='comments'?'active':''} onClick={()=>setSidebar('comments')}>Comments</button><button className={sidebar==='ai'?'active':''} onClick={()=>setSidebar('ai')}>AI</button></div>
        {sidebar==='comments'?<div className="panel-content"><h3>Comments</h3><div className="comment-list">{comments.map(comment=><div className="comment" key={comment.id}><div className="comment-avatar">{comment.author.slice(0,2).toUpperCase()}</div><div><b>{comment.author}</b><small>{comment.createdAt}</small><p>{comment.text}</p></div></div>)}</div><div className="comment-compose"><input value={commentText} onChange={e=>setCommentText(e.target.value)} onKeyDown={e=>e.key==='Enter'&&addComment()} placeholder="Write a comment…"/><button onClick={addComment}>Send</button></div></div>:<div className="panel-content ai-panel"><h3>AI Facilitator</h3><textarea value={aiPrompt} onChange={e=>setAiPrompt(e.target.value)} placeholder="Cluster these sticky notes, draw an architecture, or summarize the board…"/><button className="ai-run" onClick={runAi}>Generate</button>{aiResult&&<pre>{aiResult}</pre>}</div>}
      </aside>
      {showLogin&&<div className="modal-backdrop" onMouseDown={()=>setShowLogin(false)}><div className="login-modal" onMouseDown={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setShowLogin(false)}>×</button><div className="login-logo">M</div><h2>Welcome to Mirro</h2><p>Sign in to collaborate and save your workspace.</p>{authError&&<div className="auth-error">{authError}</div>}<input value={email} onChange={e=>setEmail(e.target.value)} placeholder="Email"/><input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Password"/><button className="login-submit" onClick={login}>Sign in</button><small>Demo: use any valid email and password</small></div></div>}
    </div>
  );
}
