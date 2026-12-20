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

function ageGroup(dob){
  const m=(dob||"").match(/(\d+)\/(\d+)\/(\d{4})/);
  if(!m) return "Tweens (9–12)";
  const now=new Date();
  let age=now.getFullYear()-Number(m[3]);
  if(now.getMonth()+1<Number(m[1])||(now.getMonth()+1===Number(m[1])&&now.getDate()<Number(m[2]))) age--;
  if(age<=8) return "Young Kids (5–8)";
  if(age<=12) return "Tweens (9–12)";
  return "Teens (13–17)";
}

const KEYWORDS=["swimming","music","sports","soccer","trains","puzzles","paint","drawing","dance","singing","jumping","outdoor","snacks","books","bubbles","swings","legos","basketball","friends"];
const lab=(pairs)=>pairs.filter(([,v])=>!empty(v)).map(([l,v])=>l+": "+v).join(" ");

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
    const know=g("know");
    const interests=KEYWORDS.filter(k=>know.toLowerCase().includes(k)).map(k=>k[0].toUpperCase()+k.slice(1));
    const allergy=/allerg|gluten|lactose|dairy|choking|swallow/i.test(g("eat"))?g("eat"):"";
    list.push({
      id:Date.now()+i,
      name,
      photo:"🌟",photoUrl:null,
      ageGroup:ageGroup(g("dob")),
      interests:interests.length?interests:["Getting to know them"],
      personalityTips:empty(know)?"Parent shared details; see notes.":know,
      communicationTips:lab([["Communication",g("comm")],["Sensory and transitions",g("sens")]])||"See parent notes.",
      favoriteActivities:empty(know)?"To be discovered!":know,
      volunteerNotes:lab([["Support needs",g("dx")],["Toileting",g("toilet")],["Eating",g("eat")],["Behavior",g("beh")],["Safety",g("safe")],["Mobility",g("mob")]])||"New participant. Get to know them!",
      medicalNotes:lab([["Medical",g("med")],["Food",allergy]]),
      parentName:g("parent"),
      addedByParent:true,
    });
  });
  return {list,headers:rows[hi]};
}

export default function ChildImport({children,setChildren,notify}){
  const [preview,setPreview]=useState([]);
  const [headers,setHeaders]=useState([]);
  const [loaded,setLoaded]=useState(false);
  const box={fontFamily:"'Nunito',sans-serif"};

  const readFile=(file)=>{
    const r=new FileReader();
    r.onload=ev=>{
      const out=parseChildren(ev.target.result);
      setPreview(out.list);setHeaders(out.headers);setLoaded(true);
    };
    r.readAsText(file);
  };

  const existing=new Set(children.map(c=>c.name.trim().toLowerCase()));
  const fresh=preview.filter(c=>!existing.has(c.name.trim().toLowerCase()));

  const confirm=()=>{
    setChildren(prev=>[...prev,...fresh]);
    notify("✅ Added "+fresh.length+" children ("+(preview.length-fresh.length)+" already existed)");
    setPreview([]);setLoaded(false);
  };

  return (
    <div>
      <div style={{fontFamily:"'Fredoka One',cursive",fontSize:16,color:"#1e3a8a",marginBottom:3}}>📋 Import Child Profiles</div>
      <div style={{...box,fontSize:11,color:"#6b7280",marginBottom:10}}>Upload the CSV exported from the parent intake form. Staff only. Review every profile afterward.</div>
      <input type="file" accept=".csv" onChange={e=>{const f=e.target.files[0];if(f)readFile(f);}} style={{marginBottom:12}}/>
      {loaded&&preview.length===0&&(
        <div style={{...box,background:"#fef2f2",border:"2px solid #fca5a5",borderRadius:10,padding:12,fontSize:12,color:"#991b1b"}}>
          Found 0 children. The headings found were: <strong>{headers.join(" | ").slice(0,400)||"(none)"}</strong>
        </div>
      )}
      {preview.length>0&&(
        <div style={{background:"white",border:"2px solid #dbeafe",borderRadius:12,padding:12}}>
          <div style={{fontFamily:"'Fredoka One',cursive",fontSize:15,color:"#1e3a8a",marginBottom:6}}>Found {preview.length} children ({fresh.length} new)</div>
          {preview.slice(0,6).map(c=>(
            <div key={c.id} style={{...box,fontSize:12,color:"#374151",marginBottom:3}}>• {c.name} · {c.ageGroup}{c.medicalNotes?" · ⚠️ medical info":""}</div>
          ))}
          <button onClick={confirm} disabled={fresh.length===0}
            style={{...box,marginTop:10,width:"100%",background:fresh.length?"linear-gradient(135deg,#2563eb,#60a5fa)":"#e5e7eb",color:fresh.length?"white":"#9ca3af",border:"none",borderRadius:9,padding:"10px 0",fontWeight:800,cursor:fresh.length?"pointer":"not-allowed"}}>
            Add {fresh.length} children ✓
          </button>
        </div>
      )}
    </div>
  );
}
