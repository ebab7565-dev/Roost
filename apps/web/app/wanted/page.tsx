"use client";
import { useCallback, useEffect, useState } from "react";
import type { WantedPost } from "@roost/core";
import { CITIES, anchorsForCity, cityBySlug, type CitySlug } from "../anchors";
import DemoNotice, { friendlyErrors } from "../DemoNotice";
type Row = WantedPost & { matchCount: number };
export default function WantedPage() {
  const [rows,setRows]=useState<Row[]>([]); const [note,setNote]=useState("");
  const [city,setCity]=useState<CitySlug>("melbourne");
  const [v,setV]=useState({displayName:"",campusSlug:"monash-clayton",suburbs:"Clayton",maxTrueCost:300,moveInBy:"",leaseWeeks:26,type:"room",notes:"",occupation:"",ageRange:"",lifestyle:"",pets:"",smoking:"",cleanliness:"",socialLevel:"",visibility:"public"});
  const [reply,setReply]=useState<Record<string,{name:string;message:string}>>({});
  const load=useCallback(()=>{fetch(`/api/wanted?campus=${v.campusSlug}`).then(r=>r.json()).then(d=>setRows(d.wanted??[]));},[v.campusSlug]);
  useEffect(load,[load]);
  const set=(k:string,val:unknown)=>setV(p=>({...p,[k]:val}));
  const submit=async()=>{const r=await fetch("/api/wanted",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({...v,city:cityBySlug(city).name,suburbs:v.suburbs.split(",").map(s=>s.trim()).filter(Boolean),types:[v.type],moveInBy:v.moveInBy||undefined,replyMode:"roost_only"})});const d=await r.json();setNote(r.ok?"Submitted for moderation. Replies stay inside Roost; share contact details later only if you choose.":`Not posted: ${friendlyErrors(d.errors)}.`);load();};
  const sendReply=async(id:string)=>{const r=await fetch("/api/wanted/replies",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({wantedId:id,senderName:reply[id]?.name??"",message:reply[id]?.message??""})});const d=await r.json();setNote(r.ok?"Reply sent inside Roost and held for moderation. No contact details shared.":`Reply not sent: ${friendlyErrors(d.errors)}.`);};
  const facts=(w:Row)=>[w.occupation,w.ageRange,w.lifestyle,w.pets,w.smoking,w.cleanliness,w.socialLevel].filter(Boolean) as string[];
  const field=(label:string,key:string,ph="")=>(<label>{label}<input value={String(v[key as keyof typeof v])} placeholder={ph} onChange={e=>set(key,e.target.value)} /></label>);
  return(<section className="results"><div className="wantedHero"><h1>Room wanted</h1><DemoNotice action="Room Wanted posting and replies" />
    <p className="muted">Post who you are and what you need. Replies happen inside Roost first. You choose if and when to share contact details later. No public email or phone.</p></div>
    <form className="formGrid" onSubmit={e=>e.preventDefault()}>
      {field("Display name","displayName","First name or nickname")}
      <label>City<select value={city} onChange={e=>{const c=cityBySlug(e.target.value);setCity(c.slug);set("campusSlug",c.defaultAnchor);}}>{CITIES.map(c=><option key={c.slug} value={c.slug}>{c.name}</option>)}</select></label>
      <label>Near<select value={v.campusSlug} onChange={e=>set("campusSlug",e.target.value)}>{anchorsForCity(city).map(a=><option key={a.slug} value={a.slug}>{a.name}</option>)}</select></label>
      {field("Suburbs (comma separated)","suburbs")}
      <label>Max true cost/week $<input type="number" value={v.maxTrueCost} onChange={e=>set("maxTrueCost",Number(e.target.value))} /></label>
      <label>Move in by<input type="date" value={v.moveInBy} onChange={e=>set("moveInBy",e.target.value)} /></label>
      <label>Lease weeks<input type="number" value={v.leaseWeeks} onChange={e=>set("leaseWeeks",Number(e.target.value))} /></label>
      <label>Type<select value={v.type} onChange={e=>set("type",e.target.value)}><option value="room">Room</option><option value="sublet">Sublet</option><option value="lease_transfer">Lease transfer</option><option value="studio">Studio</option><option value="homestay">Spare room / homestay</option></select></label>
      <label>Visibility<select value={v.visibility} onChange={e=>set("visibility",e.target.value)}><option value="public">Public on Room Wanted</option><option value="matched_only">Matched posters only</option></select></label>
      {field("Occupation / study (optional)","occupation")}{field("Age range (optional)","ageRange","e.g. 20s")}
      {field("Lifestyle (optional)","lifestyle","Early riser, gym, quiet weeknights")}{field("Pets (optional)","pets")}
      {field("Smoking (optional)","smoking")}{field("Cleanliness (optional)","cleanliness")}
      {field("Social level (optional)","socialLevel","Friendly, mostly independent")}
      <label>About you (no email/phone)<textarea rows={4} value={v.notes} onChange={e=>set("notes",e.target.value)} /></label>
    </form>
    <button type="button" className="primaryBtn" onClick={submit}>Submit for moderation</button>
    {note&&<p role="status">{note}</p>}
    <h2>Looking now ({rows.length})</h2><div className="wantedGrid">
    {rows.map(w=><article key={w.id} className="wantedCard"><h3>{w.displayName||"Room seeker"}</h3>
      <p><strong>Up to ${w.maxTrueCost}/week</strong> · {w.suburbs.join(", ")||"any suburb"} · {w.types.join(", ")}{w.moveInBy?` · by ${w.moveInBy}`:""} · {w.matchCount} current match{w.matchCount===1?"":"es"} in the research snapshot</p>
      <p><a className="sourceLink" href={`/search?campus=${w.campusSlug}&max=${w.maxTrueCost}`}>See matching places →</a></p>
      {facts(w).length>0&&<div className="profileFacts">{facts(w).map(f=><span key={f}>{f}</span>)}</div>}
      {w.notes&&<p>{w.notes}</p>}
      <label>Your display name<input value={reply[w.id]?.name??""} onChange={e=>setReply(p=>({...p,[w.id]:{name:e.target.value,message:p[w.id]?.message??""}}))} /></label>
      <label>Reply in Roost<textarea rows={3} value={reply[w.id]?.message??""} placeholder="Tell them about the room. Contact details are scrubbed." onChange={e=>setReply(p=>({...p,[w.id]:{name:p[w.id]?.name??"",message:e.target.value}}))} /></label>
      <button type="button" className="primaryBtn" onClick={()=>sendReply(w.id)}>Reply in Roost</button>
      <button type="button" className="linkBtn" onClick={async()=>{const r=await fetch("/api/report",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({id:w.id,targetType:"wanted",reason:"reported from wanted board"})});setNote(r.ok?"Thanks — reported for moderator review.":"Report not sent: public demo is read-only. Email roost.rooms@gmail.com instead.");load();}}>Report</button>
    </article>)}</div>
    {rows.length===0&&<p className="muted">No public wanted posts near this anchor yet. Matched-only posts stay private.</p>}
  </section>);
}
