(function(){
"use strict";
const $=id=>document.getElementById(id);
const KEY="cofel_admin_sr_tiers_drafts_v1";
const money=n=>n.toLocaleString("fr-FR",{style:"currency",currency:"EUR"});
let drafts=[],loaded=false,dirty=false,searchClients=[];
let selected="",selectedLabel="";
function message(text,error=false){$("srTierMsg").textContent=text;$("srTierMsg").style.color=error?"#ffb3b3":"#ddd";}
function readDrafts(){
 try{
  const data=JSON.parse(localStorage.getItem(KEY)||'{"version":1,"records":[]}');
  if(data.version!==1||!Array.isArray(data.records))throw Error("format");
  drafts=data.records.map(CofelSRTiers.validate);
 }catch(e){drafts=[];message("Les fiches locales n’ont pas pu être lues. Importez une sauvegarde ou enregistrez une nouvelle fiche.",true);}
}
function current(){
 const number=id=>$(id).value.trim()===""?NaN:Number($(id).value);
 const previous=drafts.find(r=>r.email===$("srTierClient").value);
 return {email:$("srTierClient").value,year:number("srTierYear"),ca:number("srTierCA"),
  base:previous?.base??0,minimum:previous?.minimum??0,enabled:$("srTierEnabled").checked};
}
function preview(){
 try{
  const v=current();
  // Le palier dépend du CA, indépendamment des hypothèses internes de majoration.
  const r=CofelSRTiers.calculate(v.ca,12,0,true);
  $("srTierResult").textContent="Palier "+r.tier+" — avantage : "+r.tier+" %.";
  $("srTierExample").textContent=(!v.enabled?"Avantage non retenu pour ce client. ":"Avantage prévu pour ce client. ")+(r.next===null?"Palier maximal atteint.":"Prochain palier : "+money(r.next)+" de CA HT.");
 }catch(e){$("srTierResult").textContent="Renseignez le chiffre d’affaires annuel HT.";$("srTierExample").textContent="";}
}
function loadSelection(){
 const d=drafts.find(r=>r.email===$("srTierClient").value);
 $("srTierYear").value=d?.year??new Date().getFullYear()-1;
 $("srTierCA").value=d?.ca??"";
 $("srTierEnabled").checked=d?.enabled??false;
 dirty=false;preview();
 message(d?"Fiche préparatoire chargée depuis ce navigateur.":"Renseignez les valeurs puis enregistrez la fiche préparatoire.");
}
async function loadClients(){
 if(loaded)return;
 try{
  const r=await fetch("https://cofel-auth.sonveven.workers.dev/clients");
  if(!r.ok)throw Error("HTTP");
  const data=await r.json();if(!Array.isArray(data.clients))throw Error("format");
  const clients=data.clients.slice().sort((a,b)=>String(a.company||a.email).localeCompare(String(b.company||b.email),"fr"));
  const emails=new Set();
  searchClients=[];
  clients.forEach(c=>{
    const email=String(c.email||"").trim().toLowerCase();
    if(!email||emails.has(email))return;
    emails.add(email);
    searchClients.push({email,label:(c.company||email)+" — "+email});
  });
  drafts.forEach(d=>{
    if(!emails.has(d.email)){searchClients.push({email:d.email,label:d.email+" (fiche sauvegardée)"});emails.add(d.email);}
  });
  renderClientResults();
  loaded=true;
 }catch(e){message("Impossible de charger la liste des clients. Cliquez sur Réessayer.",true);}
}
readDrafts();
document.querySelector('[data-tab="sr-tiers"]').addEventListener("click",loadClients);
$("srTierRetry").addEventListener("click",()=>{loaded=false;loadClients();});
function searchKey(value){
 return String(value).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
}
function chooseClient(client){
 if(client.email!==selected && dirty && !confirm("Changer de client et abandonner les modifications non enregistrées ?"))return;
 const changed=client.email!==selected;
 selected=client.email;selectedLabel=client.label;
 $("srTierClient").value=selected;
 $("srTierClientSearch").value=selectedLabel;
 $("srTierChosen").textContent="Client sélectionné : "+selectedLabel;
 $("srTierClientResults").hidden=true;
 $("srTierSave").disabled=false;
 if(changed)loadSelection();
}
function renderClientResults(){
 const query=searchKey($("srTierClientSearch").value);
 const box=$("srTierClientResults");box.replaceChildren();
 if(!query){box.hidden=true;return;}
 const matches=searchClients.filter(c=>searchKey(c.label).includes(query));
 matches.slice(0,20).forEach(client=>{
  const button=document.createElement("button");button.type="button";button.textContent=client.label;
  button.addEventListener("click",()=>chooseClient(client));box.append(button);
 });
 if(!matches.length||matches.length>20){
  const info=document.createElement("p");
  info.textContent=matches.length?"20 premiers résultats : précisez votre recherche.":"Aucun client trouvé.";
  box.append(info);
 }
 box.hidden=false;
}
$("srTierSave").disabled=true;
$("srTierClientSearch").addEventListener("input",()=>{
 $("srTierSave").disabled=!selected||$("srTierClientSearch").value!==selectedLabel;
 renderClientResults();
});
$("srTierClientSearch").addEventListener("keydown",event=>{
 if(event.key==="Enter"){
  event.preventDefault();
  const button=$("srTierClientResults").querySelector("button");
  if(button)button.click();
 }else if(event.key==="ArrowDown"){
  event.preventDefault();$("srTierClientResults").querySelector("button")?.focus();
 }else if(event.key==="Escape"){
  $("srTierClientSearch").value=selectedLabel;
  $("srTierClientResults").hidden=true;
  $("srTierSave").disabled=!selected;
 }
});
["srTierYear","srTierCA","srTierEnabled"].forEach(id=>$(id).addEventListener("input",()=>{dirty=true;preview();}));
$("srTierSave").addEventListener("click",()=>{
 try{
  if(!selected || $("srTierClientSearch").value!==selectedLabel)throw new Error("Choisissez un client dans les résultats de recherche.");
  const record=CofelSRTiers.validate(current());
  // Relire la dernière version pour conserver les fiches enregistrées dans un autre onglet.
  const data=JSON.parse(localStorage.getItem(KEY)||'{"version":1,"records":[]}');
  if(data.version!==1||!Array.isArray(data.records))throw Error("La sauvegarde locale est invalide. Exportez-la avant de continuer.");
  const others=data.records.map(CofelSRTiers.validate).filter(r=>r.email!==record.email);
  const records=[...others,record];
  localStorage.setItem(KEY,JSON.stringify({version:1,records}));
  drafts=records;dirty=false;message("Fiche préparatoire enregistrée dans ce navigateur. Aucun tarif client n’a été modifié.");
 }catch(e){message(e.message||"Enregistrement impossible.",true);}
});
function download(name,text){
 const url=URL.createObjectURL(new Blob([text],{type:"application/json;charset=utf-8"}));
 const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
$("srTierExport").addEventListener("click",()=>{
 try{
  const data=JSON.parse(localStorage.getItem(KEY)||'{"version":1,"records":[]}');
  if(data.version!==1||!Array.isArray(data.records))throw Error("Sauvegarde illisible.");
  const records=data.records.map(CofelSRTiers.validate);
  download("paliers-sr-preparation.json",JSON.stringify({version:1,records},null,2));
  message(dirty?"Sauvegarde exportée. Les modifications non enregistrées ne sont pas incluses.":"Sauvegarde exportée.");
 }catch(e){message(e.message,true);}
});
$("srTierImport").addEventListener("change",async()=>{
 const file=$("srTierImport").files[0];if(!file)return;
 try{
  if(file.size>2000000)throw Error("Fichier trop volumineux.");
  const data=JSON.parse(await file.text());
  if(data.version!==1||!Array.isArray(data.records)||data.records.length>10000)throw Error("Format de sauvegarde invalide.");
  const incoming=data.records.map(CofelSRTiers.validate);
  if(!confirm("Importer ces fiches préparatoires ? Les fiches existantes des mêmes clients seront remplacées."))return;
  const saved=JSON.parse(localStorage.getItem(KEY)||'{"version":1,"records":[]}');
  if(saved.version!==1||!Array.isArray(saved.records))throw Error("Sauvegarde locale illisible.");
  const merged=new Map(saved.records.map(CofelSRTiers.validate).map(r=>[r.email,r]));
  incoming.forEach(r=>merged.set(r.email,r));
  const records=[...merged.values()];
  localStorage.setItem(KEY,JSON.stringify({version:1,records}));
  drafts=records;loaded=false;await loadClients();selected="";selectedLabel="";$("srTierClient").value="";$("srTierClientSearch").value="";$("srTierClientResults").hidden=true;$("srTierChosen").textContent="Aucun client sélectionné.";$("srTierSave").disabled=true;loadSelection();
  message(incoming.length+" fiche(s) préparatoire(s) importée(s).");
 }catch(e){message(e.message,true);}finally{$("srTierImport").value="";}
});
window.addEventListener("beforeunload",e=>{if(dirty){e.preventDefault();e.returnValue="";}});
$("srTierYear").value=new Date().getFullYear()-1;
preview();
})();
