(function(){
"use strict";
const $=id=>document.getElementById(id);
const API="https://cofel-auth.sonveven.workers.dev";
const KEY="cofel_admin_sr_tiers_drafts_v1";
const model=window.CofelSRTiers;
const money=n=>n.toLocaleString("fr-FR",{style:"currency",currency:"EUR"});
const norm=s=>String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
let store={version:2,records:[],groups:[]},clients=[],groups=[],targets=[],selected=null,selectedLabel="",dirty=false,loaded=false,busy=false;
function message(text,error=false){$("srTierMsg").textContent=text;$("srTierMsg").style.color=error?"#ffb3b3":"#ddd";}
function read(){return model.readStore(localStorage.getItem(KEY));}
try{store=read();}catch(e){message(e.message+" Importez une sauvegarde.",true);}
function values(){
 const number=id=>$(id).value.trim()===""?NaN:Number($(id).value);
 return {year:number("srTierYear"),ca:number("srTierCA"),enabled:$("srTierEnabled").checked};
}
function memberList(id){return clients.filter(c=>String(c.group_id??"")===id);}
function label(target){
 return target.kind==="group"?"Groupe — "+target.name+" ("+memberList(target.id).length+" client(s))":"Client — "+target.name+" — "+target.email;
}
function updateSave(){
 ["srTierClientSearch","srTierSearchScope","srTierYear","srTierCA","srTierEnabled","srTierRetry","srTierImport","srTierExport"].forEach(id=>$(id).disabled=busy);
 $("srTierSave").disabled=busy||!selected||$("srTierClientSearch").value!==selectedLabel;
 $("srTierSave").textContent=selected?.kind==="group"?"Enregistrer pour tout le groupe":"Enregistrer";
}
function preview(){
 try{
  const v=values(),r=model.calculate(v.ca,12,0,true);
  $("srTierResult").textContent="Palier "+r.tier+" — avantage : "+r.tier+" %.";
  $("srTierExample").textContent=(!v.enabled?"Avantage non retenu. ":"Avantage prévu. ")+(r.next===null?"Palier maximal atteint.":"Prochain palier : "+money(r.next)+" de CA HT.");
 }catch(e){$("srTierResult").textContent="Renseignez le chiffre d’affaires annuel HT.";$("srTierExample").textContent="";}
}
function renderMembers(){
 const isGroup=selected?.kind==="group";
 $("srTierMembers").hidden=!isGroup;
 $("srTierMembersList").replaceChildren();
 if(!isGroup)return;
 const members=memberList(selected.id);
 $("srTierMembersTitle").textContent=members.length+" client(s) concernés";
 members.forEach(c=>{const li=document.createElement("li");li.textContent=(c.company||c.email)+" — "+c.email;$("srTierMembersList").append(li);});
}
function selectionForm(){
 let record=null;
 if(selected?.kind==="group")record=store.groups.find(g=>g.id===selected.id);
 else if(selected)record=store.records.find(r=>r.email===selected.email);
 $("srTierYear").value=record?.year??new Date().getFullYear()-1;
 $("srTierCA").value=record?.ca??"";
 $("srTierEnabled").checked=record?.enabled??false;
 $("srTierCALabel").textContent=selected?.kind==="group"?"CA annuel HT du groupe (€)":"CA annuel HT de référence (€)";
 $("srTierEnabledLabel").textContent=selected?.kind==="group"?"Prévoir cet avantage pour tous les clients du groupe":"Prévoir l’avantage par palier pour ce client";
 $("srTierScopeInfo").textContent=selected?.kind==="group"
  ?"Saisissez le CA total du groupe : son palier sera reporté sur chacun de ses membres actuels."
  :record?.sourceGroup?"Cette fiche reprend le CA et le palier du groupe "+record.sourceGroup.name+". Enregistrer ici modifiera uniquement ce client.":"";
 dirty=false;preview();renderMembers();updateSave();
 message(record?"Fiche préparatoire chargée depuis ce navigateur.":"Renseignez le CA puis enregistrez.");
}
function resetSelection(){
 selected=null;selectedLabel="";
 $("srTierClient").value="";$("srTierClientSearch").value="";
 $("srTierChosen").textContent="Aucun client ou groupe sélectionné.";
 $("srTierClientResults").hidden=true;selectionForm();
}
function choose(target){
 if(busy)return;
 if(selected?.key!==target.key && dirty&&!confirm("Changer de sélection et abandonner les modifications non enregistrées ?"))return;
 const changed=selected?.key!==target.key;
 selected=target;selectedLabel=label(target);
 $("srTierClient").value=target.key;$("srTierClientSearch").value=selectedLabel;
 $("srTierChosen").textContent="Sélection : "+selectedLabel;
 $("srTierClientResults").hidden=true;
 if(changed)selectionForm();else{renderMembers();updateSave();}
}
function rebuild(){
 targets=groups.map(g=>({kind:"group",id:String(g.id),name:String(g.name),key:"group:"+g.id}));
 const emails=new Set();
 clients.forEach(c=>{
  const email=String(c.email||"").trim().toLowerCase();if(!email||emails.has(email))return;emails.add(email);
  const group=groups.find(g=>String(g.id)===String(c.group_id??""));
  targets.push({kind:"client",email,name:String(c.company||email),key:"client:"+email,search:[c.company,email,c.contact_name,group?.name].filter(Boolean).join(" ")});
 });
 store.records.forEach(r=>{if(!emails.has(r.email)){targets.push({kind:"client",email:r.email,name:r.email+" (fiche sauvegardée)",key:"client:"+r.email,search:r.email});emails.add(r.email);}});
 targets.sort((a,b)=>a.kind===b.kind?a.name.localeCompare(b.name,"fr"):a.kind==="group"?-1:1);
}
function results(){
 const query=norm($("srTierClientSearch").value),scope=$("srTierSearchScope").value,box=$("srTierClientResults");
 box.replaceChildren();if(!query){box.hidden=true;return;}
 const matches=targets.filter(t=>(scope==="all"||scope===t.kind)&&norm(t.kind==="group"?t.name:t.search).includes(query));
 matches.slice(0,20).forEach(t=>{
  const button=document.createElement("button");button.type="button";button.textContent=label(t);
  button.addEventListener("click",()=>choose(t));box.append(button);
 });
 if(!matches.length||matches.length>20){const p=document.createElement("p");p.textContent=matches.length?"20 premiers résultats : précisez votre recherche.":"Aucun client ou groupe trouvé.";box.append(p);}
 box.hidden=false;
}
async function fetchLists(){
 const responses=await Promise.all([fetch(API+"/clients"),fetch(API+"/client-groups")]);
 if(responses.some(r=>!r.ok))throw new Error("Impossible de charger les clients et groupes.");
 const [a,b]=await Promise.all(responses.map(r=>r.json()));
 if(!Array.isArray(a.clients)||!b.ok||!Array.isArray(b.groups))throw new Error("Réponse clients ou groupes invalide.");
 return {clients:a.clients,groups:b.groups};
}
async function load(force=false){
 if(loaded&&!force)return;
 try{
  const data=await fetchLists();clients=data.clients;groups=data.groups;rebuild();loaded=true;
  if(selected){const target=targets.find(t=>t.key===selected.key);if(target){selected=target;selectedLabel=label(target);$("srTierClientSearch").value=selectedLabel;$("srTierChosen").textContent="Sélection : "+selectedLabel;renderMembers();}else{resetSelection();message("Cette sélection n’est plus disponible.",true);}}
  updateSave();results();
 }catch(e){message(e.message+" Utilisez Recharger.",true);}
}
document.querySelector('[data-tab="sr-tiers"]').addEventListener("click",()=>load());
$("srTierRetry").addEventListener("click",()=>load(true));
$("srTierClientSearch").addEventListener("input",()=>{updateSave();results();});
$("srTierSearchScope").addEventListener("change",results);
$("srTierClientSearch").addEventListener("keydown",event=>{
 if(event.key==="Enter"){event.preventDefault();if(!$("srTierClientResults").hidden)$("srTierClientResults").querySelector("button")?.click();}
 else if(event.key==="ArrowDown"){event.preventDefault();$("srTierClientResults").querySelector("button")?.focus();}
 else if(event.key==="Escape"){$("srTierClientSearch").value=selectedLabel;$("srTierClientResults").hidden=true;updateSave();}
});
["srTierYear","srTierCA","srTierEnabled"].forEach(id=>$(id).addEventListener("input",()=>{dirty=true;preview();}));
$("srTierSave").addEventListener("click",async()=>{
 if(busy)return;
 try{
  if(!selected||$("srTierClientSearch").value!==selectedLabel)throw new Error("Choisissez un client ou un groupe dans les résultats.");
  const target={...selected},v=values();
  let next;
  if(target.kind==="group"){
   // Valider avant l'appel réseau ; rafraîchir les membres avant l'application groupée.
   model.validateGroup({id:target.id,name:target.name,...v});
   busy=true;updateSave();
   const data=await fetchLists();
   const liveGroup=data.groups.find(g=>String(g.id)===target.id);
   if(!liveGroup)throw new Error("Ce groupe n’existe plus.");
   const members=data.clients.filter(c=>String(c.group_id??"")===target.id);
   if(!members.length)throw new Error("Aucun client dans ce groupe.");
   const tier=model.calculate(v.ca,12,0,true).tier;
   if(!confirm("Enregistrer le palier "+tier+" ("+(v.enabled?tier:0)+" % prévu) pour les "+members.length+" client(s) du groupe « "+liveGroup.name+" » ?\n\nLes fiches préparatoires de ces clients seront remplacées. Aucun tarif en production ne change."))return;
   next=model.applyGroup(read(),{id:target.id,name:String(liveGroup.name),...v},members);
   localStorage.setItem(KEY,JSON.stringify(next));store=next;clients=data.clients;groups=data.groups;rebuild();
   dirty=false;message("Palier préparatoire enregistré pour "+members.length+" client(s) du groupe "+liveGroup.name+".");
   renderMembers();
  }else{
   next=read();
   const old=next.records.find(r=>r.email===target.email);
   const record=model.validate({email:target.email,...v,base:old?.base??0,minimum:old?.minimum??0});
   next.records=next.records.filter(r=>r.email!==record.email).concat(record);
   localStorage.setItem(KEY,JSON.stringify(next));store=next;dirty=false;
   $("srTierScopeInfo").textContent="";
   message("Fiche client enregistrée dans ce navigateur. Aucun tarif actuel modifié.");
  }
 }catch(e){message(e.message||"Enregistrement impossible.",true);}
 finally{busy=false;updateSave();}
});
function download(text){
 const url=URL.createObjectURL(new Blob([text],{type:"application/json;charset=utf-8"}));
 const a=document.createElement("a");a.href=url;a.download="paliers-sr-preparation.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
$("srTierExport").addEventListener("click",()=>{try{download(JSON.stringify(read(),null,2));message(dirty?"Sauvegarde exportée sans les modifications non enregistrées.":"Fiches clients et groupes exportées.");}catch(e){message(e.message,true);}});
$("srTierImport").addEventListener("change",async()=>{
 const file=$("srTierImport").files[0];if(!file)return;
 try{
  if(file.size>2000000)throw new Error("Fichier trop volumineux.");
  const incoming=model.readStore(await file.text());
  if(incoming.records.length+incoming.groups.length>10000)throw new Error("Trop de fiches.");
  if(!confirm("Importer les fiches clients et groupes ? Les fiches de mêmes identifiants seront remplacées."))return;
  const old=read(),records=new Map(old.records.map(r=>[r.email,r])),grps=new Map(old.groups.map(g=>[g.id,g]));
  incoming.records.forEach(r=>records.set(r.email,r));incoming.groups.forEach(g=>grps.set(g.id,g));
  const next={version:2,records:[...records.values()],groups:[...grps.values()]};
  localStorage.setItem(KEY,JSON.stringify(next));store=next;dirty=false;resetSelection();await load(true);
  message("Sauvegarde importée. Aucun tarif actuel modifié.");
 }catch(e){message(e.message,true);}finally{$("srTierImport").value="";}
});
window.addEventListener("beforeunload",e=>{if(dirty){e.preventDefault();e.returnValue="";}});
$("srTierYear").value=new Date().getFullYear()-1;updateSave();preview();
})();
