(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const esc = (x) => String(x ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  const pretty = (v) => JSON.stringify(v, null, 2);
  const money = (n) => typeof n === "number" ? new Intl.NumberFormat("en-US", {style:"currency",currency:"USD", maximumFractionDigits:0}).format(n) : "—";
  const fmt = (n) => typeof n === "number" ? n.toLocaleString("en-US") : (n ?? "—");
  const human = (s) => String(s ?? "").replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase()).replace(/\bCrm\b/g,"CRM").replace(/\bHr\b/g,"HR").replace(/\bId\b/g,"ID").replace(/\bUsd\b/g,"USD");
  const time = () => new Date().toLocaleTimeString("en-GB",{hour12:false});
  const pause = ms => new Promise(r => setTimeout(r,ms));
  const preview = document.documentElement.dataset.environment === "recorded";
  const pages = {room:["Operations room","network"], signals:["Live signals","radio"], data:["Company records","database"], integrations:["Connected systems","plug"]};
  const shapes = {
    network:'<circle cx="12" cy="12" r="3"/><circle cx="4" cy="5" r="2"/><circle cx="20" cy="5" r="2"/><circle cx="4" cy="19" r="2"/><circle cx="20" cy="19" r="2"/><path d="m6 7 4 3m4 0 4-3M6 17l4-3m4 0 4 3"/>',
    radio:'<circle cx="12" cy="12" r="2"/><path d="M7 7a7 7 0 0 0 0 10M17 7a7 7 0 0 1 0 10M3 3a13 13 0 0 0 0 18M21 3a13 13 0 0 1 0 18"/>',
    git:'<circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="7" r="2"/><path d="M6 7v10m12-8c0 5-4 6-12 6"/>',
    database:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',
    plug:'<path d="M8 3v5m8-5v5M6 8h12v3a6 6 0 0 1-6 6v4M6 11a6 6 0 0 0 6 6"/>',
    arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
    send:'<path d="m4 12 16-8-5 16-3-7-8-1Zm8 1 8-9"/>',
    plus:'<path d="M12 5v14M5 12h14"/>', stop:'<rect x="6" y="6" width="12" height="12" rx="1"/>',
    terminal:'<path d="m4 6 5 6-5 6m8 0h8"/>', refresh:'<path d="M20 8a8 8 0 0 0-14-3L3 8m0-5v5h5M4 16a8 8 0 0 0 14 3l3-3m0 5v-5h-5"/>',
    moon:'<path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z"/>',
    sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/>',
    shield:'<path d="m12 3 8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6l8-3Z"/><path d="m8 12 3 3 5-6"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6l4 2"/>',
    calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18M7 14h3m4 0h3m-10 4h3"/>',
    briefcase:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 13h18m-9 0v3"/>',
    video:'<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
    chat:'<path d="M4 4h16v12H9l-5 4V4Z"/><path d="M8 9h8m-8 4h5"/>',
    dollar:'<path d="M12 3v18m5-14H9a3 3 0 0 0 0 6h6a3 3 0 0 1 0 6H7"/>',
    person:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
    download:'<path d="M12 4v11m0 0 4-4m-4 4-4-4M5 20h14"/>', sparkle:'<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Zm7 11 .9 2.1 2.1.9-2.1.9L19 20l-.9-2.1-2.1-.9 2.1-.9L19 14Z"/>',
    check:'<path d="m5 12 4 4L19 6"/>', layers:'<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 5 9 4 9-4"/>'
  };
  const icon = (n) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(shapes[n]||shapes.network)+'</svg>';
  const roles = {
    orchestrator:["Dispatch","Coordinates requests",0],
    specialist_crm:["Sales & CRM","Customers and pipeline",1],
    specialist_engineering:["Engineering","Delivery and work",2],
    specialist_hr:["People","Availability and teams",3],
    specialist_finance:["Finance","Invoices and budgets",4],
    specialist_calendar:["Calendar","Schedules and meetings",5],
    synthesizer:["Synthesis","Evidence-backed answer",6],
    impact:["Impact","Dependency investigator",2],
    hr_resource:["Resource","Capacity and bookings",3],
    finance:["Finance","Cost and cash exposure",4],
    planner:["Planner","Recovery options",0],
    verifier:["Verifier","Independent feasibility",6],
    human:["You","Human operator",7]
  };
  function avatar(id){
    const variant=roles[id]?.[2]??6;
    const face = [
      '<rect x="9" y="12" width="30" height="25" rx="9"/><path d="M24 12V7m-4 0h8M9 21H5v7h4m30-7h4v7h-4"/>',
      '<path d="M10 16 24 8l14 8v18l-14 8-14-8Z"/><path d="M12 15 24 22l12-7m-12 7v-7"/>',
      '<rect x="8" y="10" width="32" height="28" rx="5"/><path d="M4 17h4m-4 7h4m-4 7h4m32-14h4m-4 7h4m-4 7h4"/>',
      '<path d="M10 24c0-11 6-16 14-16s14 5 14 16-6 16-14 16-14-5-14-16Z"/><path d="M15 12c-4 3-7 7-7 12m25-12c4 3 7 7 7 12"/>',
      '<path d="M10 12h28v24H10Z"/><path d="M16 12V8h16v4M14 18h20M14 33h20"/>',
      '<circle cx="24" cy="24" r="16"/><path d="M24 8v4m0 24v4M8 24h4m24 0h4"/>',
      '<path d="m24 6 15 7v13c0 9-15 16-15 16S9 35 9 26V13l15-7Z"/><path d="m20 31 3 3 6-7"/>',
      '<circle cx="24" cy="24" r="15"/><path d="M17 35c1-6 13-6 14 0"/>'
    ][variant];
    return '<span class="avatar" aria-hidden="true"><svg viewBox="0 0 48 48"><g class="face">'+face+'</g><g class="outline">'+face+'</g><circle class="eye" cx="19" cy="24" r="2"/><circle class="eye" cx="29" cy="24" r="2"/><path class="mouth" d="M21 29q3 3 6 0"/></svg></span>';
  }
  const state = {
    page:"room", health:null, snapshot:null, status:"connecting", passcode:"",
    seed:null,overview:null, signals:[],selectedSignal:null,receipts:{},dispatches:[],
    connectors:[],selectedConnector:null,connectorSample:null,tools:[],area:"crm",tool:null,result:null,
    ask:{trace:[],nodes:{},busy:false,history:[],budget:null,toolBudget:null,runId:null,question:"",controller:null},
    recovery:{trace:[],nodes:{},busy:false,budget:null,runId:null,presetId:null,model:null,event:null,calendar:null,source:null,plans:[],recommended:null,selected:null,verified:false,applied:null,outcome:null,controller:null},
    feed:[], room:{mode:"ask"},
  };
  state.ask.trace=state.feed;state.recovery.trace=state.feed;
  function toast(s){$("toast").textContent=s;$("toast").classList.add("visible");clearTimeout(toast.timer);toast.timer=setTimeout(()=>$("toast").classList.remove("visible"),4500);}
  function statusText(str,cls=""){return '<span class="status-text '+cls+'">'+esc(str)+'</span>';}
  function btn(label,id,kind="btn",ic=""){return '<button class="'+kind+'" id="'+id+'">'+(ic?icon(ic):"")+esc(label)+'</button>';}
  function heading(k,title,desc,action=""){return '<div class="page-heading"><div><div class="heading-kicker mono">'+esc(k)+'</div><h1>'+esc(title)+'</h1><p>'+esc(desc)+'</p></div>'+action+'</div>';}
  function head(title,meta=""){return '<div class="section-head"><h2>'+esc(title)+'</h2><small>'+esc(meta)+'</small></div>';}
  function notice(text,cls=""){return '<div class="notice '+cls+'">'+esc(text)+'</div>';}
  function renderNav(){
    $("nav").innerHTML='<div class="nav-section">Workspace</div>'+Object.entries(pages).map(([key,[name,ic]])=>
      '<a href="#'+key+'" class="nav-item '+(state.page===key?"active":"")+'" '+(state.page===key?'aria-current="page"':"")+'>'+icon(ic)+'<span>'+name+'</span>'+(key==="signals"?'<span class="nav-count">06</span>':"")+'</a>').join("");
    $("breadcrumb").textContent=pages[state.page][0];
  }
  function connectionStatus(){
    const label=preview?"Recorded workspace":state.health?.llm_configured?"Team online":state.health?"Team setup needed":"Team offline";
    $("mode").innerHTML='<span class="status-dot"></span>'+label;
    $("mode").className="mode-pill "+(preview?"recorded":state.health?.llm_configured?"live":"");
    $("rail-status").textContent=preview?"Recorded data":state.health?"Your team is online":"Connecting…";
    $("rail-dot").classList.toggle("on",!!state.health&&!preview);
  }
  async function request(path,options={}){
    const h={"Accept":"application/json",...(options.headers||{})};
    if(state.passcode) h["X-Demo-Passcode"]=state.passcode;
    let body=options.raw;
    if(options.body!==undefined){h["Content-Type"]="application/json";body=JSON.stringify(options.body);}
    const res=await fetch(path,{method:options.method||"GET",headers:h,body,signal:options.signal});
    if(!res.ok){
      let d;try{d=await res.json();}catch{d={};}
      const e=new Error(d.error||"Request failed ("+res.status+").");e.code=d.code;e.status=res.status;throw e;
    }
    return res;
  }
  async function api(path,opt={}){return (await request(path,opt)).json();}
  async function sse(path,body,signal,onEvent){
    const res=await request(path,{method:"POST",body,signal,headers:{Accept:"text/event-stream"}});
    if(!res.headers.get("content-type")?.includes("text/event-stream"))throw Error("The server did not return an event stream.");
    const reader=res.body.getReader();const decoder=new TextDecoder();let buffer="",final=false;
    function frame(raw){
      let type="message", data=[];for(const l of raw.split(/\r?\n/)){if(l.startsWith("event:"))type=l.slice(6).trim();else if(l.startsWith("data:"))data.push(l.slice(5).trimStart());}
      if(!data.length)return;const value=JSON.parse(data.join("\n"));onEvent(type,value);
      if(type==="done"||type==="failed")final=true;
    }
    try{
      while(true){const {value,done}=await reader.read();buffer+=decoder.decode(value||new Uint8Array(),{stream:!done});
        let match;while((match=/\r?\n\r?\n/.exec(buffer))){frame(buffer.slice(0,match.index));buffer=buffer.slice(match.index+match[0].length);}
        if(done){if(buffer.trim())frame(buffer);break;}
      }
    }finally{reader.releaseLock();}
    if(!final)throw Error("The event stream ended before a final result. Nothing has been approved.");
  }
  function openConnection(){
    $("dialog-title").textContent="Connection settings";
    $("dialog-content").innerHTML=preview?'<p>This hosted workspace uses captured repository data, real deterministic solver outputs, and a recorded agent run. It does not make live model calls or send webhooks to external systems.</p><div class="notice">Run this same frontend through the FastAPI application in your repository to enable natural-language agent conversations, live SSE, and server-side webhook verification.</div>':
      '<p>Requests are sent to the same FastAPI server. The model key remains server-side.</p>'+notice(state.health?(state.health.llm_configured?"AI provider configured.":"Set the provider variables on the server to enable agent runs."):"The server is not reachable.")+(state.health?.passcodeRequired?'<label for="passcode">Demo passcode</label><input id="passcode" class="field-input" type="password" autocomplete="off" maxlength="200" value="'+esc(state.passcode)+'">':"")+btn("Refresh connection","save-connection","btn","refresh");
    $("dialog").showModal();
    $("save-connection")?.addEventListener("click",async()=>{state.passcode=$("passcode")?.value||"";$("dialog").close();await initializeLive();state.signals=[];state.tools=[];state.connectors=[];state.tool=null;route();});
  }
  function setTheme(){const light=document.documentElement.dataset.theme==="light";$("theme").innerHTML=icon(light?"moon":"sun")+(light?"Dark appearance":"Light appearance");if(window.Council)window.Council.refreshTheme();if(window.SignalFlow)window.SignalFlow.refreshTheme();}
  function nodeState(obj,id){return obj.nodes[id]?.status||"idle";}
  function nodeLabel(obj,id){return ({idle:"Ready",active:"Working…",complete:"Done",failed:"Stopped",tool:"Checking records",rejected:"Pushing back",revised:"Revised"})[nodeState(obj,id)]||nodeState(obj,id);}
  function node(obj,id,x,y,center=false){
    return '<button class="agent-node '+nodeState(obj,id)+' '+(center?"center":"")+'" data-agent="'+id+'" style="--x:'+x+'%;--y:'+y+'%" title="'+esc(roles[id]?.[1]||id)+'">'+avatar(id)+'<span class="agent-name">'+esc(roles[id]?.[0]||human(id))+'</span><span class="agent-state">'+esc(nodeLabel(obj,id))+'</span></button>';
  }
  const askPositions={specialist_crm:[23,26],specialist_engineering:[76,26],specialist_hr:[15,56],specialist_finance:[85,56],specialist_calendar:[28,80],synthesizer:[72,80],orchestrator:[50,51]};
  function graph(){
    const obj=state.ask;
    const wires=Object.entries(askPositions).filter(([id])=>id!=="orchestrator").map(([id,[x,y]])=>'<path data-wire="'+id+'" class="wire '+(nodeState(obj,id)==="active"||nodeState(obj,id)==="tool"?"active":nodeState(obj,id)==="complete"?"complete":"")+'" d="M500 255 L'+(x*10)+' '+(y*5)+'"/>').join("");
    return '<div class="graph" id="graph"><div class="graph-head"><span class="label">Your specialist team</span><span id="graph-detail">7 specialists</span></div><svg class="graph-lines" viewBox="0 0 1000 500" preserveAspectRatio="none" aria-hidden="true"><ellipse class="orbit" cx="500" cy="255" rx="350" ry="182"/><ellipse class="orbit" cx="500" cy="255" rx="260" ry="128"/><ellipse class="orbit" cx="500" cy="255" rx="143" ry="74"/><path class="graph-cross" d="M500 35v430M55 255h890"/>'+wires+'</svg>'+Object.entries(askPositions).map(([id,[x,y]])=>node(obj,id,x,y,id==="orchestrator")).join("")+'<div class="graph-caption"><span>Northstar · specialist agents</span><span id="network-count">0 working</span></div></div>';
  }
  function openAgentDialog(id){
    const obj=state.room.mode==="recovery"?state.recovery:state.ask;
    $("dialog-title").textContent=roles[id]?.[0]||human(id);
    const entries=obj.trace.filter(t=>t.node===id);
    $("dialog-content").innerHTML='<div class="signal-heading">'+avatar(id)+'<div><h3>'+esc(roles[id]?.[1]||id)+'</h3><small>'+esc(nodeLabel(obj,id))+'</small></div></div>'+(entries.length?entries.map(traceHtml).join(""):'<p>No events for this agent yet. Its status updates when the server emits activity.</p>');
    $("dialog").showModal();
  }
  const askNodes=["orchestrator","specialist_crm","specialist_engineering","specialist_hr","specialist_finance","specialist_calendar","synthesizer"];
  function buildAgents(ids){return ids.map(id=>({id,name:roles[id]?.[0]||id,role:roles[id]?.[1]||"",variant:roles[id]?.[2]??6}));}
  function attachAgents(){
    document.querySelectorAll("[data-agent]").forEach(b=>b.onclick=()=>openAgentDialog(b.dataset.agent));
  }
  function paintNodes(obj){
    document.querySelectorAll("[data-agent]").forEach(b=>{
      const id=b.dataset.agent; b.classList.remove("idle","active","complete","failed","tool","rejected","revised");b.classList.add(nodeState(obj,id));
      b.querySelector(".agent-state").textContent=nodeLabel(obj,id);
    });
    document.querySelectorAll("[data-wire]").forEach(w=>{
      const st=nodeState(obj,w.dataset.wire);w.setAttribute("class","wire "+(["active","tool"].includes(st)?"active":st==="complete"?"complete":""));
    });
    if($("network-count"))$("network-count").textContent=Object.values(obj.nodes).filter(n=>["active","tool"].includes(n.status)).length+" working";
  }
  function md(src){
    const inline=s=>esc(s)
      .replace(/`([^`]+)`/g,"<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g,"<strong>$1</strong>")
      .replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\*)/g,"$1<em>$2</em>")
      .replace(/\[c(\d+)\]/g,'<sup class="cite">c$1</sup>');
    const cells=l=>l.trim().replace(/^\|/,"").replace(/\|$/,"").split("|").map(c=>c.trim());
    const lines=String(src??"").replace(/\r/g,"").split("\n"),out=[];
    let para=[],list=null;
    const flushPara=()=>{if(para.length){out.push("<p>"+para.map(inline).join("<br>")+"</p>");para=[];}};
    const flushList=()=>{if(list){out.push("<"+list.tag+">"+list.items.map(i=>"<li>"+inline(i)+"</li>").join("")+"</"+list.tag+">");list=null;}};
    for(let i=0;i<lines.length;i++){
      const line=lines[i];let m;
      if(!line.trim()){flushPara();flushList();continue;}
      if(/^\s*(-{3,}|\*{3,})\s*$/.test(line)){flushPara();flushList();out.push("<hr>");continue;}
      if(m=line.match(/^\s*#{1,4}\s+(.*)$/)){flushPara();flushList();out.push("<h4>"+inline(m[1])+"</h4>");continue;}
      if(line.trim().startsWith("|")&&i+1<lines.length&&/^\s*\|?\s*:?-{2,}/.test(lines[i+1])){
        flushPara();flushList();const head=cells(line);i+=2;const rows=[];
        while(i<lines.length&&lines[i].trim().startsWith("|")){rows.push(cells(lines[i]));i++;}
        i--;out.push("<table><thead><tr>"+head.map(c=>"<th>"+inline(c)+"</th>").join("")+"</tr></thead><tbody>"+rows.map(r=>"<tr>"+r.map(c=>"<td>"+inline(c)+"</td>").join("")+"</tr>").join("")+"</tbody></table>");continue;
      }
      if(m=line.match(/^\s*[-*•]\s+(.*)$/)){flushPara();if(!list||list.tag!=="ul"){flushList();list={tag:"ul",items:[]};}list.items.push(m[1]);continue;}
      if(m=line.match(/^\s*\d+[.)]\s+(.*)$/)){flushPara();if(!list||list.tag!=="ol"){flushList();list={tag:"ol",items:[]};}list.items.push(m[1]);continue;}
      flushList();para.push(line.trim());
    }
    flushPara();flushList();
    return out.join("");
  }
  function reportHTML(a){
    const c=a.report;if(!c)return "";const n=c.cites||0;
    return '<section class="surface ans-card" id="report-card"><div class="ans-head"><div class="ans-title"><span class="opt-badge rec">Report</span><strong>'+esc(c.title)+'</strong></div><small>'+(n?fmt(n)+" record lookup"+(n===1?"":"s")+" cited":"No lookups cited")+'</small></div>'+(c.question?'<p class="ans-q">'+esc(c.question)+'</p>':"")+'<div class="ans-body md">'+md(c.text)+'</div>'+(c.unverified?.length?'<div class="ans-warn">Worth double-checking: '+c.unverified.map(esc).join(", ")+'</div>':"")+'<div class="ans-foot">Read-only: built from company records. Nothing was changed.</div><div class="ans-actions"><button class="btn" data-pdf="room">'+icon("download")+' Download PDF</button></div></section>';
  }
  // PDF without any library: the report is laid out in a hidden frame and the browser's print dialog saves it as PDF.
  function reportPdf(r){
    if(!r||!r.text)return toast("There is no report to download yet.");
    const n=r.cites||0,when=new Date().toLocaleString("en-GB",{day:"numeric",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit"});
    const css='body{font:12.5px/1.6 "Segoe UI",Arial,sans-serif;color:#1d1c16;margin:0;padding:30px 36px}.brand{font-size:10.5px;letter-spacing:.8px;text-transform:uppercase;color:#8a5d1e;margin:0 0 6px}h1{font-size:21px;margin:0 0 6px}.q{margin:0 0 6px;color:#4a493e;font-style:italic}.meta{margin:0 0 18px;color:#6b6a5e;font-size:11px;border-bottom:1px solid #d8cfbe;padding-bottom:12px}p{margin:0 0 9px}ul,ol{margin:4px 0 10px;padding-left:20px}li{margin:2px 0}h4{font-size:13px;margin:14px 0 4px}code{font:11px Consolas,monospace;background:#f1ecdf;padding:0 4px;border-radius:3px}table{border-collapse:collapse;width:100%;margin:8px 0;font-size:11px}th,td{border-bottom:1px solid #d8cfbe;padding:5px 8px;text-align:left;vertical-align:top}th{color:#6b6a5e}hr{border:0;border-top:1px solid #d8cfbe;margin:12px 0}sup.cite{font-size:8px;color:#8a5d1e;margin-left:1px}.warn{margin-top:14px;padding:8px 10px;border:1px solid #e6b86a;border-radius:6px;background:#fbf3e2;font-size:11px}.foot{margin-top:22px;padding-top:10px;border-top:1px solid #d8cfbe;color:#86857a;font-size:10px}@page{margin:14mm}';
    const html='<!doctype html><html><head><meta charset="utf-8"><title>'+esc("Northstar report - "+r.title)+'</title><style>'+css+'</style></head><body><p class="brand">Northstar Systems · CompanyTwin AI</p><h1>'+esc(r.title)+'</h1>'+(r.question?'<p class="q">'+esc(r.question)+'</p>':"")+'<p class="meta">Generated '+esc(when)+' · '+(n?fmt(n)+" record lookup"+(n===1?"":"s")+" cited":"No lookups cited")+'</p><div>'+md(r.text)+'</div>'+(r.unverified?.length?'<div class="warn">Worth double-checking: '+r.unverified.map(esc).join(", ")+'</div>':"")+'<p class="foot">Read-only report written by the specialist agents from fabricated demo company data. Nothing was changed.</p></body></html>';
    const f=document.createElement("iframe");f.setAttribute("aria-hidden","true");f.style.cssText="position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    document.body.appendChild(f);
    const w=f.contentWindow;w.document.open();w.document.write(html);w.document.close();
    setTimeout(()=>{try{w.focus();w.print();}finally{setTimeout(()=>f.remove(),60000);}},250);
    toast("In the print window, choose “Save as PDF” as the destination.");
  }
  document.addEventListener("click",e=>{
    const b=e.target.closest?.("[data-pdf]");if(!b)return;
    if(b.dataset.pdf==="room")reportPdf(state.ask.report);
    else{const i=state.insights?.[state.insightOpen];reportPdf(i&&i.text?{title:"What this means for us",question:i.question,text:i.text,cites:i.cites,unverified:i.unverified}:null);}
  });
  function paintReport(){
    const a=state.ask;if(state.page!=="room"||state.room.mode!=="ask"||!$("plans"))return;
    $("plans").innerHTML=reportHTML(a);
    if(a.report)$("plans").scrollIntoView({behavior:"smooth",block:"nearest"});
  }
  function traceHtml(t){
    const id=t.node||"orchestrator";
    const rich=t.kind==="answer"||t.kind==="finding";
    return '<div class="trace-item '+esc(t.kind||"")+'">'+avatar(id)+'<div class="trace-top"><strong>'+esc(t.title||roles[id]?.[0]||human(id))+'</strong><time>'+esc(t.time||"")+'</time></div>'+(t.text?'<div class="trace-text'+(rich?" md":"")+'">'+(rich?md(t.text):esc(t.text))+'</div>':"")+(t.facts?.length?'<div class="facts">'+t.facts.map(f=>'<div class="fact"><span>'+esc(f.label)+'</span><span>'+esc(f.value)+' <span class="fact-tag">['+esc(f.tag)+']</span></span></div>').join("")+'</div>':"")+(t.evidence?.length?'<details><summary>Evidence used ('+t.evidence.length+')</summary><pre>'+esc(pretty(t.evidence))+'</pre></details>':"")+(t.data!==undefined?'<details><summary>'+esc(t.detail||"Inspect data")+'</summary><pre>'+esc(pretty(t.data))+'</pre></details>':"")+(t.event?'<div class="action-row"><button class="btn" data-event="'+esc(JSON.stringify(t.event))+'">Open recovery '+icon("arrow")+'</button></div>':"")+'</div>';
  }
  function addTrace(obj,t){
    obj.trace.push({...t,time:time()});
    if(state.page==="room") {
      const list=$("trace-scroll");if(list){if(list.querySelector(".empty-trace"))list.innerHTML="";list.insertAdjacentHTML("beforeend",traceHtml(obj.trace.at(-1)));list.scrollTop=list.scrollHeight;attachEventButtons();}
    }
  }
  function attachEventButtons(){document.querySelectorAll("[data-event]").forEach(b=>b.onclick=async()=>{try{await openTypedEvent(JSON.parse(b.dataset.event));}catch(e){toast(e.message);}});}
  function budgetHTML(obj){return "";}
  function pct(b){return b&&b.max?Math.min(100,100*b.used/b.max):0;}
  function paintStats(obj){
    if($("model-budget"))$("model-budget").textContent=obj.budget?obj.budget.used+" / "+obj.budget.max:"—";
    if($("model-meter"))$("model-meter").style.width=pct(obj.budget)+"%";
    if($("tool-budget"))$("tool-budget").textContent=obj===state.ask?(obj.toolBudget?obj.toolBudget.used+" / "+obj.toolBudget.max:"—"):(obj.verified?"Complete":"Pending");
    if($("tool-meter"))$("tool-meter").style.width=(obj===state.ask?pct(obj.toolBudget):obj.verified?100:0)+"%";
    if($("session-id"))$("session-id").textContent=obj.runId?String(obj.runId).slice(0,12):"No active run";
    if($("session-state"))$("session-state").innerHTML=obj.busy?'<span class="spinner"></span> In progress':obj.trace.length?"Session history":"Awaiting request";
    paintNodes(obj);
  }
  function transcript(obj,kind){
    const empty=kind==="ask"?'<div class="empty-trace"><div class="empty-symbol">'+icon("radio")+'</div><h3>Your team is ready.</h3><p>Ask a question and watch the specialists look things up and answer — or describe an event (or pick a scenario below) to see them investigate and recommend a plan.</p><span class="label">Everything the team does shows up here, in order</span></div>':'<div class="empty-trace"><div class="empty-symbol">'+icon("git")+'</div><h3>Ready for investigation.</h3><p>Start a scenario to see agents assess impact, balance resources and challenge the recovery options.</p></div>';
    return '<div class="surface transcript">'+head(kind==="ask"?"Team activity":"Recovery activity",preview?"Recorded":"As it happens")+'<div class="session-meta"><span id="session-state">'+(obj.busy?"Working…":obj.trace.length?"Activity log":"Nothing yet")+'</span></div><div class="trace-scroll" id="trace-scroll" role="log" aria-live="polite">'+(obj.trace.length?obj.trace.map(traceHtml).join(""):empty)+'</div>'+budgetHTML(obj)+'</div>';
  }
  const prompts=["How many leads are in our CRM?","Which projects are active?","What invoices are overdue?","How many meetings tomorrow?","What is our headcount?"];
  function renderRoom(){
    const mode=state.room.mode,a=state.ask,r=state.recovery,active=mode==="recovery"?r:a,o=state.overview?.rows?.[0]||{};
    const presets=state.seed?.presets||[],busy=a.busy||r.busy,p=r.model?.presets?.find(x=>x.id===r.presetId);
    const use3d=!!(window.Council&&window.Council.available);
    const councilMount='<div id="council-mount" class="council-mount"><div class="council-hint">drag to orbit</div></div>';
    const teamView=use3d
      ? councilMount
      : '<div class="case-flow">'+recoveryNodes.map(id=>node(r,id,0,0)).join("")+'</div>';
    const left=mode==="recovery"
      ? '<div class="section-head"><h2>Your team at work</h2><small>'+esc(p?.label||"Working on it")+'</small></div>'+teamView+'<div class="section-head"><h2>How it connects</h2><small>What this change touches</small></div>'+chainHTML(r)
      : (use3d
        ? '<div class="section-head"><h2>Your specialist team</h2><small>7 specialists</small></div>'+councilMount
        : graph());
    $("main").innerHTML=heading("Operations room","Your company, in conversation","One place to ask questions and work through decisions. Your specialists answer, investigate, and recommend — you approve.",btn("New session","new-session","ghost","plus"))+
      '<div class="room-layout"><section class="surface room-left">'+left+'<form class="composer" id="ask-form"><div class="composer-title"><strong>Ask a question or describe what happened</strong><span class="label">In plain English</span></div><div class="composer-box"><textarea id="question" rows="2" maxlength="1000" aria-label="Ask the team or describe an event" placeholder="e.g. “What invoices are overdue?”  or  “Maria is on leave for 5 days”">'+esc(a.question)+'</textarea><button class="btn" type="submit" id="send" '+(busy?"disabled":"")+'>'+icon("send")+' Send</button><button class="ghost '+(busy?"":"hidden")+'" type="button" id="stop-ask">'+icon("stop")+' Stop</button></div><div class="suggestions"><span class="label" style="align-self:center">Ask about</span>'+prompts.slice(0,3).map(pp=>'<button type="button" class="suggestion" data-prompt="'+esc(pp)+'">'+esc(pp)+'</button>').join("")+'</div>'+(presets.length?'<div class="suggestions"><span class="label" style="align-self:center">Try a scenario</span>'+presets.map(x=>'<button type="button" class="suggestion scenario" data-scenario="'+esc(x.id)+'">'+esc(x.label)+'</button>').join("")+'</div>':"")+'</form></section>'+transcript(active,"ask")+'</div>'+
      '<div id="plans">'+(mode==="recovery"?plansHTML(r):reportHTML(a))+'</div>'+
      '<div class="room-footer"><div class="footer-item"><small>Company employees</small><strong>'+fmt(o.employees)+'</strong>HR • company records</div><div class="footer-item"><small>Active projects</small><strong>'+fmt(o.active_projects)+'</strong>Engineering • delivery</div><div class="footer-item"><small>CRM leads</small><strong>'+fmt(o.leads)+'</strong>Sales • pipeline</div></div>';
    $("question").oninput=e=>a.question=e.target.value;
    $("question").onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==="Enter"){e.preventDefault();$("ask-form").requestSubmit();}};
    $("ask-form").onsubmit=e=>{e.preventDefault();sendAsk();};
    $("stop-ask").onclick=()=>{(a.busy?a.controller:r.controller)?.abort();};
    $("new-session").onclick=()=>{if(a.busy||r.busy)return toast("Please wait for the current task to finish.");state.feed.length=0;a.nodes={};a.history=[];a.budget=null;a.toolBudget=null;a.runId=null;a.question="";a.pendingEvent=null;a.report=null;Object.assign(r,{nodes:{},plans:[],selected:null,recommended:null,verified:false,applied:null,outcome:null,budget:null,runId:null});state.room.mode="ask";renderRoom();};
    document.querySelectorAll("[data-prompt]").forEach(b=>b.onclick=()=>{a.question=b.dataset.prompt;$("question").value=a.question;$("question").focus();});
    document.querySelectorAll("[data-scenario]").forEach(b=>b.onclick=()=>startScenario(b.dataset.scenario));
    attachAgents();attachEventButtons();attachPlanActions();paintStats(active);if(state.feed.length&&$("trace-scroll"))$("trace-scroll").scrollTop=$("trace-scroll").scrollHeight;
    if(window.Council){if(use3d){window.Council.onAgent=openAgentDialog;const cids=mode==="recovery"?recoveryNodes:askNodes;window.Council.mount($("council-mount"),buildAgents(cids),(mode==="recovery"?r:a).nodes);}else window.Council.unmount();}
  }
  function handleAsk(type,d){
    const a=state.ask;
    if(type==="run_started"){a.runId=d.runId;a.budget=d.budget;a.toolBudget=d.toolBudget;}
    else if(type==="node_started"){a.nodes[d.node]={status:"active",role:d.role};addTrace(a,{node:d.node,title:d.role,text:"On it",kind:"system"});}
    else if(type==="budget")a.budget=d;
    else if(type==="tool_call"){a.nodes[d.node]={...a.nodes[d.node],status:"tool"};}
    else if(type==="tool_result"){a.nodes[d.node]={...a.nodes[d.node],status:"active"};if(a.toolBudget)a.toolBudget={...a.toolBudget,used:Math.min(a.toolBudget.max,(a.toolBudget.used||0)+1)};const count=d.total!=null?d.total:d.rowCount;if(d.ok)addTrace(a,{node:d.node,title:"Looked through the records",text:"Found "+fmt(count)+" matching record"+(count===1?"":"s"),kind:"tool"});else addTrace(a,{node:d.node,title:"Couldn't read those records",text:d.error,kind:"error"});}
    else if(type==="node_completed"){a.nodes[d.node]={status:"complete",role:d.role};if(d.budget)a.budget=d.budget;if(d.output)addTrace(a,{node:d.node,title:d.role,text:d.output,kind:"finding"});}
    else if(type==="answer"){
      const label={company:"Here's what we found",general:"General answer — not from company records",event:"This looks like an event — putting the team on it",clarify:"Need a little more detail"}[d.mode]||"Answer";
      if(d.mode==="company"){
        a.report={title:label,question:a.sent,text:d.text,cites:(d.citations||[]).length,unverified:d.unverifiedNumbers||[]};
        addTrace(a,{node:"synthesizer",title:label,text:"The report is ready in the card below the chat.",kind:"answer"});
        paintReport();
      } else addTrace(a,{node:"synthesizer",title:label,text:d.text+(d.unverifiedNumbers?.length?"\n\nWorth double-checking: "+d.unverifiedNumbers.join(", "):""),kind:"answer"});
      if(d.mode==="event"&&d.event)a.pendingEvent=d.event;
      a.history.push({role:"user",content:a.sent.slice(0,1000)},{role:"assistant",content:String(d.text).slice(0,1000)});a.history=a.history.slice(-12);
    } else if(type==="done"){a.budget=d.budget;a.toolBudget=d.toolBudget;}
    else if(type==="failed"){a.nodes[d.node]={status:"failed"};addTrace(a,{node:d.node,title:"The team couldn't finish",text:d.message,kind:"error"});}
    if(window.Council&&state.page==="room"&&state.room.mode==="ask"){
      if(type==="node_started")window.Council.feed("node_started",d);
      else if(type==="node_completed")window.Council.feed("node_completed",{node:d.node,status:"complete",output:d.output,role:d.role});
      else if(type==="answer")window.Council.feed("node_completed",{node:"synthesizer",status:"complete",output:d.text,role:"Synthesis"});
      else if(type==="failed")window.Council.feed("failed",d);
      else if(type==="done")window.Council.feed("done",d);
    }
    if(state.page==="room")paintStats(a);
  }
  async function sendAsk(){
    const a=state.ask,q=a.question.trim();if(!q||a.busy||state.recovery.busy)return;
    state.room.mode="ask";a.pendingEvent=null;a.report=null;
    a.sent=q;a.question="";a.busy=true;a.budget=null;a.toolBudget=null;a.runId=null;a.nodes={};a.controller=new AbortController();
    if(window.Council&&window.Council.available)window.Council.begin(buildAgents(askNodes),{flow:"hub",hub:"orchestrator",sink:"synthesizer"});
    addTrace(a,{node:"human",title:"Your brief",text:q,kind:"question"});renderRoom();
    try{
      if(preview){
        const query=state.snapshot?.queries?.[q]||Object.entries(state.snapshot?.queries||{}).find(([k])=>k.toLowerCase().replace(/\?$/,"")===q.toLowerCase().replace(/\?$/,""))?.[1];
        if(!query){addTrace(a,{node:"orchestrator",title:"Live agent dispatch unavailable",text:"This hosted workspace contains captured company records. Use one of the suggested questions for a real data lookup, or run the frontend on the FastAPI server for free-form, live agent answers.",kind:"system"});}
        else {
          a.nodes[query.node]={status:"tool"};paintStats(a);addTrace(a,{node:query.node,title:"Recorded query",text:"Reading repository snapshot · "+query.tool,kind:"tool",data:{path:query.path},detail:"Request path"});
          await pause(680);if(a.controller.signal.aborted)throw new DOMException("Stopped","AbortError");a.nodes[query.node]={status:"complete"};
          const rows=query.result.rows||[];addTrace(a,{node:query.node,title:"Captured company records",text:(query.result.total!=null?fmt(query.result.total)+" matching records":rows.length+" result rows")+". These figures come from the repository’s data tool, not a model-generated answer.",kind:"answer",data:query.result,detail:"Inspect complete result"});paintStats(a);
        }
      }else await sse("/api/ask/stream",{question:q,history:a.history},a.controller.signal,handleAsk);
    }catch(e){addTrace(a,{node:"orchestrator",title:e.name==="AbortError"?"Request stopped":"Dispatch failed",text:e.name==="AbortError"?"You stopped the stream.":e.message,kind:"error"});}
    finally{a.busy=false;a.controller=null;Object.values(a.nodes).forEach(n=>{if(["active","tool"].includes(n.status))n.status="failed";});const ev=a.pendingEvent;a.pendingEvent=null;if(ev){await startEventRecovery(ev);}else if(state.page==="room")renderRoom();}
  }
  const sourceIcons={hris:"person",gcal:"calendar",slack:"chat",travel:"briefcase",meet:"video",crm:"layers",tracker:"git",erp:"dollar",calendar:"calendar"};
  function sourceMark(id){return '<span class="source-mark">'+icon(sourceIcons[id]||"plug")+'</span>';}
  // Readable key/value view of an event (instead of raw JSON). Everything is escaped.
  function kvLabel(k){const s=String(k).replace(/[_.#-]+/g," ").replace(/([a-z0-9])([A-Z])/g,"$1 $2").trim().toLowerCase();return human(s.charAt(0).toUpperCase()+s.slice(1)).replace(/\b(?!ID|CRM|HR|USD)([A-Z])(\w*)/g,(m,a,b,off)=>off===0?m:a.toLowerCase()+b);}
  function kvValue(v){
    if(v===null||v===undefined||v==="")return "—";
    if(typeof v==="boolean")return v?"Yes":"No";
    if(typeof v==="number")return fmt(v);
    const s=String(v);
    if(/^\d{4}-\d{2}-\d{2}$/.test(s)){const d=new Date(s+"T00:00:00Z");return isNaN(d)?s:d.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});}
    if(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)){const d=new Date(s);return isNaN(d)?s:d.toLocaleString("en-GB",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",timeZone:"UTC"})+" UTC";}
    return s;
  }
  function kv(v,depth=0){
    const flat=x=>x===null||typeof x!=="object";
    if(Array.isArray(v))return v.every(flat)?'<span class="kv-v">'+esc(v.map(kvValue).join(", ")||"—")+'</span>':'<div class="kv-items">'+v.map(x=>'<div class="kv-item">'+kv(x,depth+1)+'</div>').join("")+'</div>';
    if(v&&typeof v==="object")return '<dl class="kv'+(depth?" nested":"")+'">'+Object.entries(v).map(([k,x])=>{const block=!flat(x)&&!(Array.isArray(x)&&x.every(flat));return '<div class="kv-row'+(block?" block":"")+'"><dt>'+esc(kvLabel(k))+'</dt><dd>'+kv(x,depth+1)+'</dd></div>';}).join("")+'</dl>';
    return '<span class="kv-v">'+esc(kvValue(v))+'</span>';
  }
  // "Generate insights": reuses the Ask endpoint (the same one the chat uses) with the event written as a question.
  function insightPrompt(s,receipt){
    return ((receipt.summary||s.title)+" Using our company records, what does this mean for us? Which people, projects, commitments or invoices are affected, and what should we look at first? Please answer as a short report with the facts you found. This is a question for information, not a request to start a recovery plan.").slice(0,1000);
  }
  function insightBody(i){
    if(i.error)return notice(i.error,"error");
    if(!i.text){
      const live=!!(window.Council&&window.Council.available);
      return (live?'<div id="insight-mount" class="council-mount"><div class="council-hint">drag to orbit</div></div>':"")+'<div class="insight-wait"><span class="spinner"></span><span id="insight-status">'+esc(i.status||"Your team is looking through company records…")+'</span></div>';
    }
    const n=i.cites||0,eventNote=i.mode==="event"?'<div class="ans-warn">This kind of event can be planned in detail. Close this and use “Start a recovery plan”.</div>':"";
    return '<section class="surface ans-card"><div class="ans-head"><div class="ans-title"><span class="opt-badge rec">Insights</span><strong>What this means for us</strong></div><small>'+(n?fmt(n)+" record lookup"+(n===1?"":"s")+" cited":"No lookups cited")+'</small></div><div class="ans-body md">'+md(i.text)+'</div>'+(i.unverified?.length?'<div class="ans-warn">Worth double-checking: '+i.unverified.map(esc).join(", ")+'</div>':"")+eventNote+'<div class="ans-foot">Read-only: written by your team from company records. Nothing was changed.</div></section>';
  }
  async function generateInsight(s,force=false){
    const receipt=state.receipts[s.id]?.data;if(!receipt)return;
    state.insights=state.insights||{};
    const d=$("dialog"),existing=state.insights[s.id];
    let i=existing;
    const show=()=>{
      if(!d.open||state.insightOpen!==s.id||state.insights[s.id]!==i)return;
      $("dialog-title").textContent="Insights · "+s.title;
      $("dialog-content").innerHTML=insightBody(i)+(i.busy?"":'<div class="action-row">'+(i.text?'<button class="btn" data-pdf="insight">'+icon("download")+' Download PDF</button>':"")+btn("Generate again","insight-redo","ghost","refresh")+'</div>');
      $("insight-redo")?.addEventListener("click",()=>generateInsight(s,true));
      const m=$("insight-mount");if(m&&window.Council){window.Council.onAgent=null;window.Council.mount(m,buildAgents(askNodes),i.nodes||{});}
    };
    state.insightOpen=s.id;
    d.classList.add("opts-dialog");d.addEventListener("close",()=>d.classList.remove("opts-dialog"),{once:true});
    if(existing&&!force){if(!d.open)d.showModal();show();return;}
    if(existing?.busy)return;
    if(state.ask.busy||state.recovery.busy)return toast("Please wait for the current task to finish.");
    i=state.insights[s.id]={busy:true,nodes:{},question:receipt.summary||s.title,status:"Your team is looking through company records…"};
    const live=!!(window.Council&&window.Council.available);
    if(live)window.Council.begin(buildAgents(askNodes),{flow:"hub",hub:"orchestrator",sink:"synthesizer"});
    if(!d.open)d.showModal();show();
    const ctl=new AbortController();
    d.addEventListener("close",()=>{if(i.busy)ctl.abort();},{once:true});
    const feed=(t,p)=>{if(live)window.Council.feed(t,p);};
    try{
      await sse("/api/ask/stream",{question:insightPrompt(s,receipt),history:[]},ctl.signal,(type,x)=>{
        if(type==="node_started"){i.nodes[x.node]={status:"active",role:x.role};i.status=(x.role||"The team")+" is working…";const st=$("insight-status");if(st&&state.insights[s.id]===i)st.textContent=i.status;feed("node_started",x);}
        else if(type==="tool_call")i.nodes[x.node]={...i.nodes[x.node],status:"tool"};
        else if(type==="node_completed"){i.nodes[x.node]={status:"complete",role:x.role};feed("node_completed",{node:x.node,status:"complete",output:x.output,role:x.role});}
        else if(type==="answer"){Object.assign(i,{text:x.text,mode:x.mode,cites:(x.citations||[]).length,unverified:x.unverifiedNumbers||[]});i.nodes.synthesizer={status:"complete"};feed("node_completed",{node:"synthesizer",status:"complete",output:x.text,role:"Synthesis"});}
        else if(type==="failed"){i.error=x.message||"The team couldn’t finish.";i.nodes[x.node]={status:"failed"};feed("failed",x);}
        else if(type==="done")feed("done",x);
      });
    }catch(e){
      if(e.name==="AbortError"){delete state.insights[s.id];if(state.page==="signals")renderSignals();return;}
      i.error=e.message;
    }
    if(live&&i.text&&d.open)await pause(1600);  // let the last bubble land before the report replaces the animation
    i.busy=false;if(!i.text&&!i.error)i.error="The team didn’t return an answer.";
    show();if(state.page==="signals")renderSignals();
  }
  async function loadSignals(){try{state.signals=preview?state.snapshot.webhooks:await api("/api/webhooks/samples");if(!state.selectedSignal)state.selectedSignal=state.signals[0]?.id;state.signalError=null;}catch(e){state.signalError=e.message;}if(state.page==="signals")renderSignals();}
  function renderSignals(){
    const s=state.signals.find(x=>x.id===state.selectedSignal),receipt=s&&state.receipts[s.id],busy=state.dispatching===s?.id;
    const stage=receipt?.ok?"done":receipt?"bad":busy?"active":"";
    const flow3d=!!(window.SignalFlow&&window.SignalFlow.available);
    let detail=s?'<div class="detail-pad"><div class="signal-heading">'+sourceMark(s.source)+'<div><h2>'+esc(s.title)+'</h2><small>'+esc(s.system)+' · '+esc(s.department)+'</small></div></div><p>'+esc(s.description)+'</p><div class="pipeline"><div class="pipe '+(receipt||busy?"done":"")+'"><b>Step 1</b><strong>Event arrives</strong></div><div class="pipe '+stage+'"><b>Step 2</b><strong>Security check</strong></div><div class="pipe '+(receipt?.ok?"done":"")+'"><b>Step 3</b><strong>Team understands it</strong></div><div class="pipe '+(state.recovery.source===s.id?"done":"")+'"><b>Step 4</b><strong>Ready to plan</strong></div></div><div class="payload-head"><span>What the system sent</span><span class="label">'+esc(human(s.eventType))+'</span></div><div class="kv-wrap">'+kv(s.payload)+'</div><details><summary>Technical details (for reviewers)</summary><pre>'+esc(s.body+'\n\nSignature: '+s.signature)+'</pre></details><div class="action-row">'+btn(busy?"Receiving…":"Receive this event","deliver","btn","send")+btn("Try a tampered copy","tamper","ghost","shield")+'</div>'+
      (receipt?'<div style="margin-top:16px" class="notice '+(receipt.ok?"success":"error")+'"><strong>'+esc(receipt.ok?"Verified — the signature checked out":"Rejected — the signature didn’t match")+'</strong><br>'+esc(receipt.ok?receipt.data.summary:receipt.error)+'</div>':"")+
      (receipt?.ok?'<div class="fetch-log"><div class="label">What the team understood</div><div class="kv-wrap">'+kv(receipt.data.event)+'</div>'+(receipt.data.fetched?.length?'<div class="label">The team then checked</div>'+receipt.data.fetched.map(f=>'<p class="muted">'+esc(f.summary)+'</p>').join(""):"")+''+(preview?"":'<p class="insight-hint">'+icon("sparkle")+' New: get a plain-English summary and insights for this event, using company records.</p>')+'<div class="action-row">'+btn("Start a recovery plan","open-case","btn","arrow")+(preview?"":btn(state.insights?.[s.id]?.text?"View insights":state.insights?.[s.id]?.busy?"Generating…":"Generate insights","gen-insight","btn insight-btn"+(state.insights?.[s.id]?.text?" done":""),"sparkle"))+'</div></div>':"")+'</div>':notice(state.signalError||"Loading…");
    $("main").innerHTML=heading("Live signals","When something happens, the team hears it","Real systems send events — a leave request, a booking, a signed deal. Each one is security-checked, then your team can act on it.",btn("Refresh","reload-signals","ghost","refresh"))+
      (flow3d?'<div id="signal-flow" class="signal-flow"></div>':"")+
      '<div class="signal-layout"><section class="surface">'+head("Incoming","6 systems")+'<div class="signal-list">'+state.signals.map(x=>{const r=state.receipts[x.id];return '<button class="signal-row '+(s?.id===x.id?"active":"")+'" data-signal="'+esc(x.id)+'">'+sourceMark(x.source)+'<span class="signal-info"><strong>'+esc(x.title)+'</strong><small>'+esc(x.system)+'</small></span><span class="signal-state '+(r?.ok?"ok":r?"bad":"")+'">'+(r?.ok?"Verified":r?"Rejected":"Ready")+'</span></button>';}).join("")+'</div></section><section class="surface">'+head("Event details","Security-checked") + detail+'</section></div>'+
      '<section class="surface events-table">'+head("Recent events","This session")+(state.dispatches.length?table(state.dispatches.map(x=>({time:x.time,system:x.system,event:human(x.event),status:x.ok?"Verified":"Rejected"}))):'<div class="empty">Nothing yet. Pick an event on the left and receive it.</div>')+'</section>';
    $("reload-signals").onclick=loadSignals;document.querySelectorAll("[data-signal]").forEach(b=>b.onclick=()=>{state.selectedSignal=b.dataset.signal;renderSignals();});
    if(s){$("deliver").disabled=!!state.dispatching;$("tamper").disabled=!!state.dispatching;$("deliver").onclick=()=>deliver(s,false);$("tamper").onclick=()=>deliver(s,true);if($("open-case"))$("open-case").onclick=()=>openSignalCase(s);if($("gen-insight"))$("gen-insight").onclick=()=>generateInsight(s);}
    if(flow3d&&$("signal-flow")){window.SignalFlow.mount($("signal-flow"));window.SignalFlow.setState(stage||"idle");}
  }
  async function deliver(s,tampered){
    if(state.dispatching)return;state.dispatching=s.id;renderSignals();
    let r;
    try{
      if(preview){await pause(450);if(tampered){const failure=state.snapshot.tamperedReceipts[s.source];throw Error("Recorded HTTP "+failure.status+" · "+failure.code+": "+failure.error);}r=state.snapshot.webhookReceipts[s.source];}
      else r=await api("/api/webhooks/"+encodeURIComponent(s.source),{method:"POST",raw:tampered?s.tamperedBody:s.body,headers:{"Content-Type":"application/json","X-Demo-Signature":s.signature}});
      state.receipts[s.id]={ok:true,data:r};
    }catch(e){state.receipts[s.id]={ok:false,error:e.message};}
    state.dispatches.unshift({time:time(),system:s.system,event:s.eventType,ok:state.receipts[s.id].ok});state.dispatching=null;if(window.SignalFlow)window.SignalFlow.pulse(state.receipts[s.id].ok);if(state.page==="signals")renderSignals();
  }
  async function openSignalCase(s){
    try{const receipt=state.receipts[s.id]?.data;if(!receipt)return;
      if(!preview){
        // Live engine: hand the event to the chat as a ready-written prompt; the user reviews it and presses Send.
        const a=state.ask;
        if(!a.busy)a.question=((receipt.summary||s.title)+" What is the impact, and what are our recovery options?").slice(0,1000);
        state.room.mode="ask";navigate("room");
        setTimeout(()=>{const q=$("question");if(q){q.focus();q.setSelectionRange(q.value.length,q.value.length);}},120);
        toast("Added to the chat in the Operations room. Review it and press Send.");
        return;
      }
      const value=preview?state.snapshot.webhookCases[s.source]:await api("/api/event/state",{method:"POST",body:receipt.event});
      setCase(value.state,value.presetId,receipt.event,value.calendar,s.id);
      navigate("recovery");
    }catch(e){toast(e.message);}
  }
  async function openTypedEvent(event){
    if(preview)throw Error("Typed business events require the live engine.");
    await startEventRecovery(event);
  }
  function startScenario(id){
    const a=state.ask,r=state.recovery;if(a.busy||r.busy)return toast("Please wait for the current task to finish.");
    try{setCase(state.seed,id);}catch(e){return toast(e.message);}
    const p=state.seed?.presets?.find(x=>x.id===id);
    state.room.mode="recovery";
    addTrace(r,{node:"human",title:"Scenario",text:p?.label||id,kind:"question"});
    renderRoom();runRecovery();
  }
  async function startEventRecovery(event){
    const r=state.recovery;if(r.busy)return;
    try{const value=await api("/api/event/state",{method:"POST",body:event});setCase(value.state,value.presetId,event,value.calendar,"typed");}
    catch(e){addTrace(r,{node:"planner",title:"Couldn’t open that case",text:e.message,kind:"error"});if(state.page==="room")renderRoom();return;}
    state.room.mode="recovery";renderRoom();await runRecovery();
  }
  function setCase(model,presetId,event=null,calendar=null,source=null){
    const r=state.recovery;if(r.busy||r.approving)throw Error("Finish or stop the active recovery operation before changing the case.");
    Object.assign(r,{model,presetId,event,calendar,source,nodes:{},plans:[],selected:null,recommended:null,verified:false,applied:null,outcome:null,budget:null,runId:null});
  }
  function chainHTML(r){
    let chain=r.model?.chain||[];const preset=r.model?.presets?.find(p=>p.id===r.presetId);
    if(preset?.event?.demand && !chain.some(c=>JSON.stringify(c).includes(preset.event.demand.taskId))) {
      const d=preset.event.demand;chain=[{type:"Demand",label:d.taskName},{type:"Commitment",label:d.commitment},{type:"Invoice",label:money(d.invoiceAmount)}];
    }
    return chain.length?'<div class="chain">'+chain.map((x,i)=>'<div class="chain-node"><strong>'+esc(x.label||x.name||x.id||human(x.type))+'</strong><p>'+esc(human(x.type||x.kind||"Dependency"))+'</p></div>').join("")+'</div>':'<div class="empty">This appears once you pick a scenario.</div>';
  }
  const recoveryNodes=["impact","hr_resource","finance","planner","verifier"];
  function renderRecovery(){
    const r=state.recovery, p=r.model?.presets?.find(x=>x.id===r.presetId), options=state.seed?.presets||[];
    const liveRun=preview?(r.presetId===state.snapshot?.recordedRun?.presetId&&!r.event?"Replay recorded agent run":"Compute-plan snapshot"):"Run recovery agents";
    $("main").innerHTML=heading("Plan a recovery","Decisions, before consequences","See how one change ripples through deadlines and cash flow. Your team investigates and challenges the options; you decide.",btn("Start over","reset-case","ghost","refresh"))+
      '<div class="case-toolbar"><select id="preset" aria-label="Choose a recovery scenario" '+(r.busy?"disabled":"")+'>'+(r.event?'<option value="'+esc(r.presetId)+'" selected>'+esc(p?.label||"Incoming event")+'</option>':"")+options.map(x=>'<option value="'+esc(x.id)+'" '+(x.id===r.presetId?"selected":"")+'>'+esc(x.label)+'</option>').join("")+'</select><button class="btn" id="run-case" '+(r.busy||r.approving||!p?"disabled":"")+'>'+icon("radio")+' '+esc(liveRun)+'</button><button class="ghost '+(r.busy?"":"hidden")+'" id="stop-case">'+icon("stop")+' Stop</button></div>'+
      '<section class="surface case-note"><div><div class="label">Selected business event</div><h3>'+esc(p?.label||"Choose a scenario")+'</h3><p>'+esc(p?.description||"Waiting for company state")+'</p></div>'+statusText(r.event?"Inbound case":"Seed scenario","accent")+'</section>'+
      '<div class="recovery-grid"><section class="surface">'+head("Your team at work","Specialists working together")+'<div class="case-flow">'+recoveryNodes.map(id=>node(r,id,0,0)).join("")+'</div><div class="section-head"><h2>How it connects</h2><small>What this change touches</small></div>'+chainHTML(r)+'</section>'+transcript(r,"recovery")+'</div>'+
      '<div id="plans">'+plansHTML(r)+'</div>';
    $("preset").onchange=e=>{if(e.target.value===r.presetId)return;setCase(state.seed,e.target.value);renderRecovery();};
    $("run-case").onclick=runRecovery;$("stop-case").onclick=()=>r.controller?.abort();
    $("reset-case").onclick=async()=>{if(r.busy||r.approving)return toast("Finish or stop the active operation first.");try{if(!preview)state.seed=await api("/api/reset",{method:"POST"});else state.seed=state.snapshot.state;setCase(state.seed,state.seed.presets[0]?.id);renderRecovery();}catch(e){toast(e.message);}};
    attachAgents();paintStats(r);attachPlanActions();if(r.trace.length)$("trace-scroll").scrollTop=$("trace-scroll").scrollHeight;
  }
  function plansHTML(r){
    if(!r.plans.length)return '<section class="surface plans-cta idle">'+head("Recovery options","Awaiting analysis")+'<div class="empty">Options appear once the team finishes. Each is checked against the independent scheduling solver before you approve.</div></section>';
    const n=r.plans.length, rec=r.plans.find(p=>p.id===r.recommended)||r.plans.find(p=>p.status!=="rejected")||r.plans[0];
    const done=r.outcome?('<span class="cta-flag '+(r.outcome.match?"ok":"bad")+'">'+icon(r.outcome.match?"check":"shield")+(r.outcome.match?" Approved · outcome verified":" Approved · outcome mismatch")+'</span>'):"";
    return '<section class="surface plans-cta'+(r.verified&&!r.outcome?" ready":"")+'"><div class="cta-left"><div class="cta-kicker mono">'+(r.verified?"Recovery options ready":"Analysing options…")+'</div><strong>'+esc(n)+' option'+(n>1?"s":"")+(rec?' · recommended: '+esc(rec.name):"")+'</strong><p>'+(r.verified?"The team checked each one against the scheduling solver. Open to compare and approve.":"The team is still checking feasibility.")+'</p></div><div class="cta-right">'+done+'<button class="btn cta-btn" id="see-options">'+icon("layers")+' See '+esc(n)+' option'+(n>1?"s":"")+'</button></div></section>';
  }
  function optionsHTML(r){
    if(!r.plans.length)return '<div class="empty">No options yet.</div>';
    const cards=r.plans.map(p=>{
      const met=p.deadlines?.filter(x=>x.met).length||0,total=p.deadlines?.length||0;
      const isRec=p.id===r.recommended, rej=p.status==="rejected", proposed=p.status==="proposed";
      const can=r.verified&&!rej&&!proposed&&!r.busy&&!r.approving&&!r.outcome;
      const badge=isRec?'<span class="opt-badge rec">Recommended</span>':rej?'<span class="opt-badge bad">Not safe</span>':p.status==="revised"?'<span class="opt-badge amb">Revised</span>':"";
      return '<article class="opt-card'+(isRec?" rec":"")+(rej?" rej":"")+'"><div class="opt-head"><strong>'+esc(p.name)+'</strong>'+badge+'</div>'+(p.summary?'<p class="opt-summary">'+esc(p.summary)+'</p>':"")+
        '<div class="opt-stats"><div><b>'+money(p.incrementalCost)+'</b><small>Added cost</small></div><div><b>'+met+'/'+total+'</b><small>Deadlines met</small></div><div class="'+(p.invoiceEligible?"green":"red")+'"><b>'+(p.invoiceEligible?"Eligible":"At risk")+'</b><small>Invoice</small></div><div><b>'+(p.budgetFit?"Within":"Over")+'</b><small>Budget</small></div></div>'+
        (rej&&p.violatedConstraints?.length?'<ul class="opt-warn">'+p.violatedConstraints.map(c=>'<li>'+esc(c)+'</li>').join("")+'</ul>':"")+
        '<div class="opt-foot"><span class="status-text '+(rej?"red":"green")+'">'+(rej?"Can’t approve":proposed?"Still checking":"Checked and safe")+'</span><div class="opt-actions"><button class="ghost" data-day="'+esc(p.id)+'">Day-by-day</button><button class="btn" data-approve="'+esc(p.id)+'" '+(can?"":"disabled")+'>'+icon("check")+' Approve</button></div></div><div class="opt-gantt hidden" id="day-'+esc(p.id)+'"></div></article>';
    }).join("");
    return '<div class="opt-grid">'+cards+'</div>'+(r.outcome?'<div class="notice '+(r.outcome.match?"success":"error")+'" style="margin-top:14px"><strong>'+(r.outcome.match?"Approved — the result matches the plan":"Approved — the result didn’t match")+'</strong><br>The team re-checked the applied schedule on its own.</div>':'<p class="opt-note small">This only updates the practice company — nothing real is changed.</p>');
  }
  function openOptions(){
    const d=$("opts-dialog");if(!d)return;
    $("opts-content").innerHTML=optionsHTML(state.recovery);
    $("opts-close").onclick=()=>d.close();
    bindOptionActions();
    if(!d.open)d.showModal();
  }
  function bindOptionActions(){
    document.querySelectorAll("[data-approve]").forEach(b=>b.onclick=()=>{state.recovery.selected=b.dataset.approve;approveFromModal();});
    document.querySelectorAll("[data-day]").forEach(b=>b.onclick=()=>{const id=b.dataset.day,el=$("day-"+id);if(!el)return;const nowHidden=el.classList.toggle("hidden");if(!nowHidden){if(!el.innerHTML)el.innerHTML=gantt(state.recovery.plans.find(p=>p.id===id),state.recovery);b.textContent="Hide schedule";}else b.textContent="Day-by-day";});
  }
  async function approveFromModal(){
    await approvePlan();
    if($("opts-dialog")?.open){$("opts-content").innerHTML=optionsHTML(state.recovery);bindOptionActions();}
  }
  function gantt(plan,r){
    const segs=plan.schedule||[],days=Math.max(6,Math.min(r.model?.horizonDays||30,Math.max(1,...segs.map(s=>s.endDay),...plan.deadlines.map(x=>x.dueDay))+1));
    let html='<div class="gantt"><div class="gantt-row"><b class="label">Task / assignment</b><div class="gantt-days head" style="--days:'+days+'">'+Array.from({length:days},(_,i)=>'<div title="'+esc(r.calendar?.[i]||"Working day "+(i+1))+'">'+(i+1)+'</div>').join("")+'</div></div>';
    for(const s of segs){const demand=r.model?.presets?.find(x=>x.id===r.presetId)?.event?.demand;const t=r.model?.tasks?.find(x=>x.id===s.taskId)||(demand?.taskId===s.taskId?{name:demand.taskName}:null), person=r.model?.people?.find(x=>x.id===s.personId);html+='<div class="gantt-row"><div>'+esc(t?.name||s.taskId)+'<small>'+esc(person?.name||s.personId)+'</small></div><div class="gantt-days" style="--days:'+days+'"><span style="grid-column:'+s.startDay+'/'+(s.endDay+1)+'" title="'+esc("Day "+s.startDay+"–"+s.endDay)+'">'+s.startDay+'–'+s.endDay+'</span></div></div>';}
    return html+'</div>';
  }
  function attachPlanActions(){const so=$("see-options");if(so)so.onclick=openOptions;}
  function updatePlans(){if(state.page!=="room"||!$("plans"))return;$("plans").innerHTML=plansHTML(state.recovery);attachPlanActions();}
  function handleRecovery(type,d){
    const r=state.recovery;
    if(type==="run_started"){r.runId=d.runId;r.budget=d.budget;}
    else if(type==="node_started"){r.nodes[d.node]={status:"active",role:d.role};addTrace(r,{node:d.node,title:d.role,text:"Looking into it"});}
    else if(type==="budget")r.budget=d;
    else if(type==="node_completed"){r.nodes[d.node]={status:d.status==="rejected"?"rejected":d.status==="revised"?"revised":"complete",role:d.role};if(d.budget)r.budget=d.budget;addTrace(r,{node:d.node,title:d.role+(d.status==="rejected"?" · pushing back":d.status==="revised"?" · revised the plan":""),text:d.output,kind:d.status==="rejected"?"error":"finding",facts:d.derivedFacts});if(d.plans){r.plans=d.plans;r.recommended=d.recommendedPlanId;r.selected=r.recommended;updatePlans();}}
    else if(type==="done"){r.plans=d.plans||[];r.recommended=d.recommendedPlanId;r.selected=r.recommended||r.plans[0]?.id;r.verified=true;r.budget=d.budget;addTrace(r,{node:"verifier",title:"Options are ready for your review",text:"The team checked each option. Ones that aren't safe can't be approved.",kind:"answer"});updatePlans();if(state.page==="room")setTimeout(()=>$("see-options")?.scrollIntoView({behavior:"smooth",block:"center"}),120);}
    else if(type==="failed"){r.nodes[d.node]={status:"failed"};r.verified=false;addTrace(r,{node:d.node,title:"The run stopped early",text:d.message,kind:"error"});}
    if(window.Council&&state.page==="room"&&state.room.mode==="recovery")window.Council.feed(type,d);
    if(state.page==="room")paintStats(r);
  }
  function replayData(r){return r.event?state.snapshot?.webhookCases[r.source]:state.snapshot?.presets[r.presetId];}
  async function runRecovery(){
    const r=state.recovery;if(r.busy||!r.presetId)return;
    Object.assign(r,{nodes:{},busy:true,plans:[],recommended:null,selected:null,verified:false,applied:null,outcome:null,budget:null,runId:null,controller:new AbortController()});
    if(window.Council&&window.Council.available&&state.room.mode==="recovery")window.Council.begin(buildAgents(recoveryNodes));
    renderRoom();
    try{
      if(preview){
        const record=state.snapshot.recordedRun;
        if(!r.event&&r.presetId===record.presetId){addTrace(r,{node:"orchestrator",title:"Recorded session playback",text:"Replaying the actual engine stream stored in the repository. No live model calls."});
          for(const e of record.runStreamEvents){if(r.controller.signal.aborted)throw new DOMException("Stopped","AbortError");handleRecovery(e.event,e.data);await pause(e.event==="node_completed"?440:e.event==="node_started"?300:75);}
        }else{const d=replayData(r);if(!d)throw Error("No captured solver output for this case.");addTrace(r,{node:"impact",title:"Captured deterministic analysis",text:"This case uses the backend solver snapshot. No live agents have run.",facts:d.impact.facts,evidence:d.impact.chain});r.plans=d.plans;r.selected=r.plans.find(p=>p.status!=="rejected"&&p.deadlines.every(x=>x.met))?.id||r.plans.find(p=>p.status!=="rejected")?.id;r.verified=true;addTrace(r,{node:"verifier",title:"Captured feasibility results",text:"Plans were evaluated by the repository scheduling solver; no model recommendation is claimed.",kind:"answer"});}
      }else await sse("/api/run/stream",{presetId:r.presetId,...(r.event?{event:r.event}:{})},r.controller.signal,handleRecovery);
    }catch(e){r.verified=false;addTrace(r,{node:"verifier",title:e.name==="AbortError"?"Run stopped":"Recovery failed",text:e.name==="AbortError"?"Stream stopped by human operator.":e.message,kind:"error"});}
    finally{r.busy=false;r.controller=null;Object.values(r.nodes).forEach(n=>{if(["active","tool"].includes(n.status))n.status="failed";});if(state.page==="room")renderRoom();}
  }
  async function approvePlan(){
    const r=state.recovery,p=r.plans.find(x=>x.id===r.selected);if(!r.verified||!p||p.status==="rejected"||p.status==="proposed"||r.approving)return;
    r.approving=true;updatePlans();
    try{
      if(preview){const replay=replayData(r)?.outcomes[p.id];if(!replay)throw Error("No feasible captured outcome for this plan.");r.applied=replay.execute.twin;r.outcome=replay.outcome;}
      else {const payload={presetId:r.presetId,approvedPlanId:p.id,...(r.event?{event:r.event}:{})};const applied=await api("/api/execute",{method:"POST",body:payload});r.applied=applied.twin;r.outcome=await api("/api/outcome",{method:"POST",body:{...payload,twin:r.applied}});}
      addTrace(r,{node:"human",title:"Human approval",text:"Approved "+p.name+" for the simulated twin.",kind:"question"});addTrace(r,{node:"verifier",title:r.outcome.match?"Outcome matched":"Outcome mismatch",text:preview?"Captured independent solver check.":"Server independently re-checked the applied schedule.",kind:"answer",data:r.outcome,detail:"Verification response"});
    }catch(e){toast(e.message);addTrace(r,{node:"verifier",title:"Approval refused",text:e.message,kind:"error"});}
    finally{r.approving=false;updatePlans();}
  }
  function table(rows){if(!rows?.length)return '<div class="empty">No matching records.</div>';const keys=[...new Set(rows.flatMap(x=>Object.keys(x)))];return '<div class="table-wrap"><table><thead><tr>'+keys.map(k=>'<th>'+esc(human(k))+'</th>').join("")+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+keys.map(k=>'<td>'+esc(typeof r[k]==="object"&&r[k]!==null?JSON.stringify(r[k]):fmt(r[k]))+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';}
  async function loadData(){try{state.tools=preview?state.snapshot.tools:(await api("/api/data/tools")).tools;state.dataError=null;if(!state.tool)state.tool=state.tools.find(t=>t.area===state.area);await queryData({});}catch(e){state.dataError=e.message;}if(state.page==="data")renderData();}
  function renderData(){
    const o=state.overview?.rows?.[0]||{},t=state.tool,areas=["crm","engineering","hr","finance","calendar"],list=state.tools.filter(x=>x.area===state.area);
    $("main").innerHTML=heading("Company records","Everything your team can see","Browse the same company information your specialists use when they answer you.",btn("Refresh","refresh-data","ghost","refresh"))+
      '<div class="overview-metrics">'+[["employees","Employees"],["accounts","Accounts"],["projects","Projects"],["tickets","Work tickets"],["invoices","Invoices"]].map(([key,label])=>'<div><small>'+label+'</small><strong>'+fmt(o[key])+'</strong><span class="label">Company records</span></div>').join("")+'</div>'+
      '<div class="data-layout"><section class="surface data-menu"><div class="nav-section">Data domains</div>'+areas.map(a=>'<button class="nav-item '+(a===state.area?"active":"")+'" data-area="'+a+'">'+icon(sourceIcons[a]|| (a==="engineering"?"git":a==="finance"?"dollar":a==="hr"?"person":"database"))+human(a)+'</button>').join("")+'<div class="tool-list"><div class="nav-section">Views</div>'+list.map(x=>'<button class="tool-item '+(x.name===t?.name?"active":"")+'" data-tool="'+esc(x.name)+'">'+esc(human(x.name.replace(x.area+"_","")))+'</button>').join("")+'</div></section>'+
      '<section class="surface"><div class="data-title"><h2>'+esc(t?human(t.name):"Data tools")+'</h2><p>'+esc(t?.description||state.dataError||"Select a data tool.")+'</p><div class="action-row"><select id="mobile-tool" aria-label="Select data tool">'+list.map(x=>'<option value="'+esc(x.name)+'" '+(x.name===t?.name?"selected":"")+'>'+esc(human(x.name.replace(x.area+"_","")))+'</option>').join("")+'</select></div></div>'+
      '<div class="data-results" id="data-results">'+resultHTML()+'</div></section></div>';
    $("refresh-data").onclick=loadData;
    document.querySelectorAll("[data-area]").forEach(b=>b.onclick=()=>{state.area=b.dataset.area;state.tool=state.tools.find(t=>t.area===state.area);state.result=null;renderData();queryData({});});
    function choose(name){state.tool=state.tools.find(t=>t.name===name);state.result=null;renderData();queryData({});}
    document.querySelectorAll("[data-tool]").forEach(b=>b.onclick=()=>choose(b.dataset.tool));if($("mobile-tool"))$("mobile-tool").onchange=e=>choose(e.target.value);
    if($("query-form"))$("query-form").onsubmit=e=>{e.preventDefault();const args=Object.fromEntries([...new FormData(e.target)].filter(([,v])=>v!==""));queryData(args);};
  }
  function resultHTML(){const r=state.result;if(state.dataLoading)return '<div class="loading"><span class="spinner"></span> Reading records…</div>';if(state.dataError)return '<div class="error-text">'+esc(state.dataError)+'</div>';if(!r)return '<div class="empty">Choose a read tool to inspect company data.</div>';
    return '<div class="data-result-meta">'+esc(r.total!=null?fmt(r.total)+" records · showing "+r.rows.length:r.rows.length+" records")+'</div>'+table(r.rows);
  }
  async function queryData(args){
    const t=state.tool;if(!t)return;state.dataLoading=true;state.dataError=null;if($("data-results"))$("data-results").innerHTML=resultHTML();
    try{let r;if(preview){r=state.snapshot.toolResults[t.name];if(!r)throw Error("This tool requires a specific argument. Use the live FastAPI system to query records by ID or name.");}else r=await api(t.path+(Object.keys(args).length?"?"+new URLSearchParams(args):""));if(state.tool!==t)return;state.result=r;}
    catch(e){if(state.tool!==t)return;state.dataError=e.message;}
    finally{if(state.tool===t){state.dataLoading=false;if(state.page==="data"&&$("data-results"))$("data-results").innerHTML=resultHTML();}}
  }
  async function loadIntegrations(){try{state.connectorError=null;state.connectors=preview?state.snapshot.connectors:await api("/api/integrations");if(!state.selectedConnector)state.selectedConnector=state.connectors[0]?.id;await loadConnector(state.selectedConnector);}catch(e){state.connectorError=e.message;}if(state.page==="integrations")renderIntegrations();}
  async function loadConnector(id){
    state.selectedConnector=id;state.connectorSample=null;state.connectorError=null;
    try{const sample=preview?state.snapshot.connectorSamples[id]:await api("/api/integrations/"+encodeURIComponent(id)+"/sample");if(state.selectedConnector===id)state.connectorSample=sample;}catch(e){if(state.selectedConnector===id)state.connectorError=e.message;}if(state.page==="integrations")renderIntegrations();
  }
  function renderIntegrations(){
    const c=state.connectors.find(x=>x.id===state.selectedConnector);
    $("main").innerHTML=heading("Connected systems","Where the information comes from","Your team reads from these systems. Everything here is a safe simulation — nothing real is connected or changed.",'<div class="heading-actions">'+btn("Add a system","add-connector","btn","plus")+'<a class="ghost" href="#signals">'+icon("radio")+' See live signals</a></div>')+
      '<div class="connector-layout"><section class="surface">'+head("Systems","Safe simulation")+state.connectors.map(x=>'<button class="connector-row '+(x.id===c?.id?"active":"")+'" data-connector="'+esc(x.id)+'">'+sourceMark(x.id)+'<div><strong>'+esc(x.category)+'</strong><small>'+esc(x.label)+'</small></div>'+statusText("Connected","green")+'</button>').join("")+'</section><section class="surface">'+head("Details",c?esc(c.category):"")+(c?'<div class="detail-pad"><div class="signal-heading">'+sourceMark(c.id)+'<div><h2>'+esc(c.category)+'</h2><small>'+fmt(c.recordCount)+' records in this demo</small></div></div><div class="notice">A stand-in for a real '+esc(c.label)+'. Nothing is actually connected, and your team can only read it — never change it.</div><div class="label" style="margin-top:14px">What your team can do here</div><p class="muted">Read records only, kept in sync automatically.</p></div>':'<div class="empty">'+esc(state.connectorError||"Loading…")+'</div>')+'</section></div>';
    document.querySelectorAll("[data-connector]").forEach(b=>b.onclick=()=>loadConnector(b.dataset.connector));
    if($("add-connector"))$("add-connector").onclick=addConnectorDialog;
  }
  function addConnectorDialog(){
    $("dialog-title").textContent="Add a system";
    $("dialog-content").innerHTML='<p>Connect another system so your team can read from it too.</p><label for="new-system">System name</label><input id="new-system" class="field-input" placeholder="e.g. Zendesk, Jira, Stripe" autocomplete="off">'+notice("This is a demo — new systems can’t be connected yet.")+btn("Connect","confirm-add","btn","plus");
    $("dialog").showModal();
    $("confirm-add").onclick=()=>{$("dialog").close();toast("Connecting new systems is coming soon.");};
  }
  function render(){
    renderNav();connectionStatus();
    if(state.page==="room")renderRoom();else if(state.page==="signals")renderSignals();else if(state.page==="recovery")renderRecovery();else if(state.page==="data")renderData();else renderIntegrations();
  }
  function navigate(page){if(!pages[page])page="room";if(location.hash!=="#"+page)location.hash=page;else route();}
  function route(){const previous=state.page;state.page=pages[location.hash.slice(1)]?location.hash.slice(1):"room";if(previous!==state.page)window.scrollTo(0,0);$("rail").classList.remove("open");render();if(state.page==="signals"&&!state.signals.length)loadSignals();if(state.page==="data"&&!state.tools.length)loadData();if(state.page==="integrations"&&!state.connectors.length)loadIntegrations();}
  async function initializeLive(){
    try{state.health=await api("/api/health");state.seed=await api("/api/state");if(!state.recovery.model)setCase(state.seed,state.seed.presets[0]?.id);
      try{state.overview=await api("/api/data/calendar/company_overview");}catch(e){if(e.code==="Unauthorized")toast("This server requires a demo passcode. Open Connection settings.");}
    }catch(e){state.health=null;toast(e.message);}connectionStatus();
  }
  async function init(){
    $("theme").onclick=()=>{document.documentElement.dataset.theme=document.documentElement.dataset.theme==="light"?"dark":"light";try{localStorage.setItem("companytwin-room-theme",document.documentElement.dataset.theme);}catch{}setTheme();};
    try{const saved=localStorage.getItem("companytwin-room-theme");if(saved==="light"||saved==="dark")document.documentElement.dataset.theme=saved;}catch{}setTheme();
    $("user-settings").onclick=openConnection;const cbtn=$("connection");if(cbtn)cbtn.onclick=openConnection;$("close-dialog").onclick=()=>$("dialog").close();$("menu").onclick=()=>$("rail").classList.toggle("open");window.addEventListener("hashchange",route);
    if(preview){try{state.snapshot=await (await fetch("/static/ops/snapshot.json")).json();state.seed=state.snapshot.state;state.overview=state.snapshot.overview;setCase(state.seed,state.seed.presets[0]?.id);}catch(e){toast("Recorded workspace unavailable: "+e.message);}}
    else await initializeLive();
    route();
  }
  init();
})();