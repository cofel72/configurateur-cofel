(function(){
"use strict";
const $=id=>document.getElementById(id);
const KEY="cofel_admin_sr_tiers_drafts_v1";
const money=n=>n.toLocaleString("fr-FR",{style:"currency",currency:"EUR"});
let drafts=[],loaded=false,dirty=false;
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
 return {email:$("srTierClient").value,year:number("srTierYear"),ca:number("srTierCA"),
  base:number("srTierBase"),minimum:number("srTierMinimum"),enabled:$("srTierEnabled").checked};
}
function preview(){
 try{
  const v=current(),r=CofelSRTiers.calculate(v.ca,v.base,v.minimum,v.enabled);
  $("srTierResult").textContent="Palier "+r.tier+" / 12 · réduction théorique : "+r.reduction+" point(s) · réduction retenue : "+r.applied.toLocaleString("fr-FR")+" point(s) · majoration finale : +"+r.final.toLocaleString("fr-FR")+" %.";
  $("srTierExample").textContent="Exemple : un complexe à 100 € HT chez Megamark donnerait "+money(r.price100)+" HT pour ce client. "+(r.next===null?"Palier maximal atteint.":"Prochain seuil : "+money(r.next)+" de CA HT.");
 }catch(e){$("srTierResult").textContent=e.message;$("srTierExample").textContent="";}
}
function loadSelection(){
 const d=drafts.find(r=>r.email===$("srTierClient").value);
 $("srTierYear").value=d?.year??new Date().getFullYear()-1;
 $("srTierCA").value=d?.ca??"";
 $("srTierBase").value=d?.base??"";
 $("srTierMinimum").value=d?.minimum??1;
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
  const select=$("srTierClient");select.replaceChildren(new Option("Choisir un client",""));
  const emails=new Set();
  clients.forEach(c=>{const email=String(c.email||"").trim().toLowerCase();if(!email||emails.has(email))return;emails.add(email);select.add(new Option((c.company||email)+" — "+email,email));});
  drafts.forEach(d=>{if(!emails.has(d.email)){select.add(new Option(d.email+" (fiche sauvegardée)",d.email));emails.add(d.email);}});
  loaded=true;
 }catch(e){message("Impossible de charger la liste des clients. Cliquez sur Réessayer.",true);}
}
readDrafts();
document.querySelector('[data-tab="sr-tiers"]').addEventListener("click",loadClients);
$("srTierRetry").addEventListener("click",()=>{loaded=false;loadClients();});
let selected="";
$("srTierClient").addEventListener("change",()=>{
 if(dirty&&!confirm("Changer de client et abandonner les modifications non enregistrées ?")){$("srTierClient").value=selected;return;}
 selected=$("srTierClient").value;loadSelection();
});
["srTierYear","srTierCA","srTierBase","srTierMinimum","srTierEnabled"].forEach(id=>$(id).addEventListener("input",()=>{dirty=true;preview();}));
$("srTierSave").addEventListener("click",()=>{
 try{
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
  drafts=records;loaded=false;await loadClients();selected="";$("srTierClient").value="";loadSelection();
  message(incoming.length+" fiche(s) préparatoire(s) importée(s).");
 }catch(e){message(e.message,true);}finally{$("srTierImport").value="";}
});
window.addEventListener("beforeunload",e=>{if(dirty){e.preventDefault();e.returnValue="";}});
$("srTierYear").value=new Date().getFullYear()-1;
preview();
})();
