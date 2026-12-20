import { useState } from "react";

function parseCSV(text){
  const rows=[];let row=[],cell="",inQ=false;
  for(let i=0;i<text.length;i++){
    const c=text[i],n=text[i+1];
    if(inQ){
      if(c==='"'&&n==='"'){cell+='"';i++;}
      else if(c==='"'){inQ=false;}
      else cell+=c;
    } else {
      if(c==='"') inQ=true;
      else if(c===","){row.push(cell);cell="";}
      else if(c==="\n"||c==="\r"){
        if(c==="\r"&&n==="\n") i++;
        row.push(cell);cell="";
        if(row.some(x=>x.trim()!=="")) rows.push(row);
        row=[];
      } else cell+=c;
    }
  }
  row.push(cell);
  if(row.some(x=>x.trim()!=="")) rows.push(row);
  return rows;
}

const empty=(t)=>{const x=(t||"").trim().toLowerCase().replace(/[.!]/g,"");return !x||["n/a","na","no","none","nothing","not","no issues"].includes(x);};
const norm=(s)=>(s||"").trim().toLowerCase();
const lab=(pairs)=>pairs.filter(([,v])=>!empty(v)).map(([l,v])=>l+": "+v).join(" ");
const MARK="\n\n[Parent form] ";
const base=(t)=>String(t||"").split(MARK)[0];
const addSection=(old,extra)=>extra?base(old)+MARK+extra:old;

function ageGroup(dob){
  const m=(dob||"").match(/(\d+)\/(\d+)\/(\d{4})/);
  if(!m) return null;
  const now=new Date();
  let age=now.getFullYear()-Number(m[3]);
  if(now.getMonth()+1<Number(m[1])||(now.getMonth()+1===Number(m[1])&&now.getDate()<Number(m[2]))) age--;
  if(age<=8) return "Young Kids (5–8)";
  if(age<=12) return "Tweens (9–12)";
  return "Teens (13–17)";
}

const KEYWORDS=["swimming","music","sports","soccer","trains","puzzles","paint","drawing","dance","singing","jumping","outdoor","snacks","books","bubbles","swings","legos","basketball","friends"];

function parseChildren(text){
  const rows=parseCSV(text.replace(/^\uFEFF/,""));
  const hi=rows.findIndex(r=>r.some(c=>c.toLowerCase().includes("participant")));
  if(hi<0) return {list:[],headers:rows[0]||[]};
  const heads=rows[hi].map(h=>h.toLowerCase());
  const f=(k)=>heads.findIndex(h=>h.includes(k));
  const c={name:f("participant"),dob:f("date of birth"),parent:f("parent"),dx:f("diagnosis"),comm:f("communication"),toilet:f("toileting"),eat:f("eating & drinking"),med:f("medical needs"),beh:f("behavioral"),safe:f("safety & supervision"),sens:f("sensory needs"),mob:f("mobility"),know:f("getting to know")};
  const list=[];
  rows.slice(hi+1).forEach((r,i)=>{
    const g=(k)=>c[k]>=0?(r[c[k]]||"").trim():"";
    const name=g("name");
    if(!name) return;
    const know=empty(g("know"))?"":g("know");
    const interests=KEYWORDS.filter(k=>know.toLowerCase().includes(k)).map(k=>k[0].toUpperCase()+k.slice(1));
    const allergy=/allerg|gluten|lactose|dairy|choking|swallow/i.test(g("eat"))?g("eat"):"";
    list.push({
      id:Date.now()+i,
      name,
      ageGroup:ageGroup(g("dob")),
      interests,
      know,
      comm:lab([["Communication",g("comm")],["Sensory and transitions",g("sens")]]),
      vol:lab([["Support needs",g("dx")],["Toileting",g("toilet")],["Eating",g("eat")],["Behavior",g("beh")],["Safety",g("safe")],["Mobility",g("mob")]]),
      med:lab([["Medical",g("med")],["Food",allergy]]),
      parentName:g("parent"),
    });
  });
  return {list,headers:rows[hi]};
}

export default function ChildImport({children,setChildren,notify}){
  const [rows,setRows]=useState([]);
  const [headers,setHeaders]=useState([]);
  const [loaded,setLoaded]=useState(false);
  const [off,setOff]=useState({});
  const box={fontFamily:"'Nunito',sans-serif"};

  const findMatch=(imp)=>
    children.find(c=>norm(c.name)===norm(imp.name))||
    children.find(c=>!norm(c.name).includes(" ")&&norm(c.name)===norm(imp.name).split(" ")[0]);

  const readFile=(file)=>{
    const r=new FileReader();
    r.onload=ev=>{
      const out=parseChildren(ev.target.result);
      setRows(out.list.map(imp=>({imp,match:findMatch(imp)||null})));
      setHeaders(out.headers);setOff({});setLoaded(true);
    };
    r.readAsText(file);
  };

  const selected=rows.filter(r=>!off[r.imp.id]);
  const updates=selected.filter(r=>r.match).length;
  const adds=selected.length-updates;

  const confirm=()=>{
    setChildren(prev=>{
      let next=[...prev];
      selected.forEach(({imp,match})=>{
        if(match){
          next=next.map(c=>c.id!==match.id?c:{
            ...c,
            ageGroup:imp.ageGroup||c.ageGroup,
            interests:[...new Set([...(c.interests||[]),...imp.interests])],
            personalityTips:addSection(c.personalityTips,imp.know),
            communicationTips:addSection(c.communicationTips,imp.comm),
            favoriteActivities:addSection(c.favoriteActivities,imp.know),
            volunteerNotes:addSection(c.volunteerNotes,imp.vol),
            medicalNotes:addSection(c.medicalNotes,imp.med)||c.medicalNotes,
            parentName:imp.parentName||c.parentName,
          });
        } else {
          next.push({
            id:imp.id,name:imp.name,photo:"🌟",photoUrl:null,
            ageGroup:imp.ageGroup||"Tweens (9–12)",
            interests:imp.interests.length?imp.interests:["Getting to know them"],
            personalityTips:imp.know||"Parent shared details; see notes.",
            communicationTips:imp.comm||"See parent notes.",
            favoriteActivities:imp.know||"To be discovered!",
            volunteerNotes:imp.vol||"New participant. Get to know them!",
            medicalNotes:imp.med,
            parentName:imp.parentName,
            addedByParent:true,
          });
        }
      });
      return next;
    });
    notify("✅ Updated "+updates+" profiles, added "+adds+" new");
    setRows([]);setLoaded(false);setOff({});
  };

  return (
    <div>
      <div style={{fontFamily:"'Fredoka One',cursive",fontSize:16,color:"#1e3a8a",marginBottom:3}}>📋 Import Parent Responses</div>
      <div style={{...box,fontSize:11,color:"#6b7280",marginBottom:10}}>Upload the CSV from the intake form. Existing children are updated, new ones are added, and the parent name is linked. Staff only. Birthdates are not saved.</div>
      <input type="file" accept=".csv" onChange={e=>{const f=e.target.files[0];if(f)readFile(f);}} style={{marginBottom:12}}/>
      {loaded&&rows.length===0&&(
        <div style={{...box,background:"#fef2f2",border:"2px solid #fca5a5",borderRadius:10,padding:12,fontSize:12,color:"#991b1b"}}>
          Found 0 children. Headings found: <strong>{headers.join(" | ").slice(0,400)||"(none)"}</strong>
        </div>
      )}
      {rows.length>0&&(
        <div style={{background:"white",border:"2px solid #dbeafe",borderRadius:12,padding:12}}>
          <div style={{fontFamily:"'Fredoka One',cursive",fontSize:15,color:"#1e3a8a",marginBottom:6}}>{rows.length} responses found</div>
          <div style={{...box,fontSize:11,color:"#6b7280",marginBottom:8}}>Untick any row that matched the wrong child.</div>
          <div style={{maxHeight:300,overflowY:"auto"}}>
            {rows.map(({imp,match})=>(
              <label key={imp.id} style={{...box,display:"flex",gap:8,alignItems:"flex-start",fontSize:12,color:"#374151",padding:"5px 0",borderBottom:"1px solid #f1f5f9"}}>
                <input type="checkbox" checked={!off[imp.id]} onChange={()=>setOff(o=>({...o,[imp.id]:!o[imp.id]}))}/>
                <span>
                  <strong>{imp.name}</strong>{" "}
                  <span style={{color:match?"#b45309":"#047857",fontWeight:800}}>{match?"UPDATE → "+match.name:"NEW"}</span>
                  {imp.parentName&&<span> · parent: {imp.parentName}</span>}
                  {imp.med&&<span> · ⚠️ medical info</span>}
                </span>
              </label>
            ))}
          </div>
          <button onClick={confirm} disabled={selected.length===0}
            style={{...box,marginTop:10,width:"100%",background:selected.length?"linear-gradient(135deg,#2563eb,#60a5fa)":"#e5e7eb",color:selected.length?"white":"#9ca3af",border:"none",borderRadius:9,padding:"10px 0",fontWeight:800,cursor:selected.length?"pointer":"not-allowed"}}>
            Update {updates}, add {adds} ✓
          </button>
        </div>
      )}
    </div>
  );
}
