"use strict";
const $=id=>document.getElementById(id);
let token="",timer=null,busy=false;
const msg=s=>{$("message").textContent=s};
async function request(path,method="GET",body) {
  const headers={Authorization:"Bearer "+token};
  if(body!==undefined)headers["Content-Type"]="application/json";
  const res=await fetch(path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:"no-store"});
  const data=await res.json();
  if(!res.ok)throw Error(data.error||"HTTP "+res.status);
  return data;
}
function el(tag,text,cls) {
  const item=document.createElement(tag); if(text!==undefined)item.textContent=text;if(cls)item.className=cls;return item;
}
async function action(fn) {
  if(busy)return;
  busy=true;msg("");
  try {await fn();await refresh()}catch(e){msg(e.message)}finally{busy=false}
}
function deviceRow(e) {
  const row=el("article",undefined,"device"),head=el("div",undefined,"device-title"),info=el("div");
  info.append(el("h3",e.name),el("span",e.nodeId+" / EP "+e.endpoint,"muted"));
  const controls=el("div",undefined,"controls");
  controls.append(el("span",!e.online?"Offline":e.state===null?"Unbekannt":e.state?"EIN":"AUS","device-status"));
  for (const [label,state] of [["EIN",true],["AUS",false]]) {
    const button=el("button",label,"secondary");
    button.disabled=!e.online;
    button.addEventListener("click",()=>action(()=>request("/api/nodes/"+e.nodeId+"/"+e.endpoint+"/state","PUT",{state})));
    controls.append(button);
  }
  const remove=el("button","Trennen","danger");
  remove.disabled=!e.online;
  remove.addEventListener("click",()=>{if(confirm("Das gesamte Matter-Gerät und alle seine Endpunkte aus diesem Controller entfernen?"))action(()=>request("/api/nodes/"+e.nodeId,"DELETE"))});
  controls.append(remove);head.append(info,controls);row.append(head);
  const topics=el("div",undefined,"topics");
  for (const [name,value] of [["Befehl",e.commandTopic],["Rückmeldung",e.stateTopic],["Online",e.onlineTopic]])topics.append(el("span",name),el("code",value));
  row.append(topics);return row;
}
async function refresh() {
  const data=await request("/api/status");
  $("status").textContent=data.simulated?"Simulation":"Verbunden";
  $("count").textContent=data.endpoints.length;$("online").textContent=data.endpoints.filter(e=>e.online).length;
  $("mqtt").textContent=data.mqtt?"Verbunden":"Getrennt";
  $("simulation").hidden=!data.simulated;
  $("devices").replaceChildren(...data.endpoints.map(deviceRow));
  if(!data.endpoints.length)$("devices").append(el("p","Noch keine On/Off-Endpunkte vorhanden."));
}
$("login-form").addEventListener("submit",async e=>{
  e.preventDefault();token=$("token").value.trim();$("token").value="";msg("");
  try {await refresh();$("login").hidden=true;$("dashboard").hidden=false;
    timer=setInterval(()=>{if(!busy)refresh().catch(e=>msg(e.message))},2500);
  }catch(e){token="";msg(e.message)}
});
$("pair-form").addEventListener("submit",e=>{
  e.preventDefault();const code=$("pair-code").value.trim();$("pair-code").value="";
  $("pair-button").disabled=true;
  action(()=>request("/api/commission","POST",{code})).finally(()=>$("pair-button").disabled=false);
});
$("refresh").addEventListener("click",()=>action(()=>Promise.resolve()));
$("logout").addEventListener("click",()=>{clearInterval(timer);token="";busy=false;$("dashboard").hidden=true;$("login").hidden=false;$("devices").replaceChildren();$("status").textContent="Nicht verbunden";msg("")});
