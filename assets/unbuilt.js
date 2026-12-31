// The map of cancelled plans in history/. Data: data/unbuilt.json, made by tools/more.mjs from tools/unbuilt.mjs.
import {makeMap,load,whenSeen,box,css,esc,FC,FT} from "./map.js?v=20261231b";
const el=document.querySelector("#umap"),only=el?.dataset.only,bar=document.querySelector("#ubar"),tip=document.querySelector("#utip");let M=null,kind="";
const show=()=>{document.querySelectorAll(".prj[data-k]").forEach(p=>p.hidden=!!kind&&p.dataset.k!==kind);if(!M)return;const f=kind?["==",["get","k"],kind]:null;["ub-bed","ub","ub-s","ub-hit","ub-t"].forEach(l=>M.map.setFilter(l,l==="ub-s"?["all",["==",["get","b"],1],f||true]:l==="ub"?["all",["==",["get","b"],0],f||true]:f))};
if(bar){bar.hidden=false;bar.onclick=e=>{const b=e.target.closest("button");if(!b)return;kind=b.dataset.k;bar.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x===b));show()}}
if(el)whenSeen(el,async()=>{M=await makeMap(el,{label:only?"Map of this unbuilt plan":"Map of transit and road plans that Toronto did not build"});if(!M)return;const m=M.map;let D;
 try{D=(await load("data/unbuilt.json")).filter(u=>!only||u.slug===only)}catch(_){tip&&(tip.textContent="The plans could not load. The list below still works.");return}
 const w=(a,b)=>["interpolate",["linear"],["zoom"],10,a,15,b],pan=css("--panel"),col=["get","c"];
 m.addSource("ub",{type:"geojson",data:FC(D.flatMap(u=>[...u.lines.map(l=>[l,0]),...u.solid.map(l=>[l,1])].map(([l,b])=>FT("LineString",l,{slug:u.slug,n:u.n,c:u.c,k:u.k,b,y:u.y}))))});
 m.addSource("ubs",{type:"geojson",data:FC(only?D.flatMap(u=>u.stops.map(s=>FT("Point",[s[1],s[2]],{n:s[0],c:u.c}))):[])});
 const L=(id,f,p,x={})=>m.addLayer({id,type:"line",source:"ub",...(f?{filter:f}:{}),layout:{"line-join":"round",...x},paint:p});
 L("ub-bed",null,{"line-color":pan,"line-width":w(7,13)},{"line-cap":"round"});L("ub",["==",["get","b"],0],{"line-color":col,"line-width":w(3.4,8),"line-dasharray":[1.6,.9]});L("ub-s",["==",["get","b"],1],{"line-color":col,"line-width":w(3.4,8)},{"line-cap":"round"});
 L("ub-hit",null,{"line-color":"#000","line-opacity":0,"line-width":18});
 m.addLayer({id:"ub-t",type:"symbol",source:"ub",minzoom:only?22:10.6,layout:{"symbol-placement":"line","text-field":["get","n"],"text-font":["Noto Sans Bold"],"text-size":12.5,"text-offset":[0,1]},paint:{"text-color":css("--text"),"text-halo-color":pan,"text-halo-width":2}});
 m.addLayer({id:"ubs",type:"circle",source:"ubs",paint:{"circle-color":pan,"circle-stroke-color":col,"circle-stroke-width":3,"circle-radius":w(4,8)}});
 m.addLayer({id:"ubs-t",type:"symbol",source:"ubs",layout:{"text-field":["get","n"],"text-font":["Noto Sans Bold"],"text-size":w(11,14),"text-offset":[0,.9],"text-anchor":"top","text-optional":true},paint:{"text-color":css("--text"),"text-halo-color":pan,"text-halo-width":2}});
 m.setPaintProperty("rail-ttc","line-opacity",.45);if(only)m.setLayerZoomRange("stn-t",24,24);
 m.fitBounds(box(D.flatMap(u=>[...u.lines,...u.solid].flat()).filter(p=>only||p[0]<-79.1&&p[0]>-79.65)),{padding:only?48:34,maxZoom:14,duration:0});show();
 if(only)return;m.on("mousemove",e=>{m.getCanvas().style.cursor=m.queryRenderedFeatures(e.point,{layers:["ub-hit"]}).length?"pointer":""});
 m.on("click",e=>{const a=new Map(m.queryRenderedFeatures(e.point,{layers:["ub-hit"]}).map(f=>[f.properties.slug,f.properties]));if(a.size)tip.innerHTML=[...a.values()].map(p=>`<b><a href="${esc(p.slug)}.html">${esc(p.n)}</a></b>, ${esc(p.y)}`).join(". ")+"."})});
