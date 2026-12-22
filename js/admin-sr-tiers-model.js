/* Préparation SR : calcul sans écriture des remises en production. */
(function(root){
  "use strict";
  function calculate(ca, base, minimum, enabled){
    if(!Number.isFinite(ca)||ca<0) throw new Error("Saisissez un CA annuel HT positif ou nul.");
    const tier=Math.min(12,Math.floor(ca/25000));
    if(!Number.isFinite(base)||base<0||base>1000) throw new Error("Renseignez une majoration de départ entre 0 et 1 000 %.");
    if(!Number.isFinite(minimum)||minimum<0||minimum>base) throw new Error("Le minimum doit être compris entre 0 et la majoration de départ.");
    const reduction=enabled?tier:0;
    const final=Math.max(minimum,base-reduction);
    return {tier,reduction,applied:base-final,final,next:tier<12?(tier+1)*25000:null,price100:Math.round((100+final)*100)/100};
  }
  function validate(record){
    if(!record || typeof record.email!=="string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.email) ||
       !Number.isInteger(record.year)||record.year<2000||record.year>2100||typeof record.enabled!=="boolean") throw new Error("Fiche client invalide.");
    calculate(record.ca,record.base,record.minimum,record.enabled);
    const result={email:record.email.trim().toLowerCase(),year:record.year,ca:record.ca,base:record.base,minimum:record.minimum,enabled:record.enabled};
    if(record.sourceGroup){
      if(typeof record.sourceGroup.id!=="string"||!record.sourceGroup.id||typeof record.sourceGroup.name!=="string")throw new Error("Groupe de référence invalide.");
      result.sourceGroup={id:record.sourceGroup.id,name:record.sourceGroup.name};
    }
    return result;
  }
  function validateGroup(record){
    if(!record||typeof record.id!=="string"||!record.id||typeof record.name!=="string"||!record.name.trim()||
      !Number.isInteger(record.year)||record.year<2000||record.year>2100||typeof record.enabled!=="boolean")throw new Error("Fiche groupe invalide.");
    calculate(record.ca,12,0,record.enabled);
    return {id:record.id,name:record.name,year:record.year,ca:record.ca,enabled:record.enabled};
  }
  function readStore(text){
    const data=JSON.parse(text||'{"version":2,"records":[],"groups":[]}');
    if(![1,2].includes(data.version)||!Array.isArray(data.records)||
      (data.version===2&&!Array.isArray(data.groups)))throw new Error("Sauvegarde des paliers invalide.");
    return {version:2,records:data.records.map(validate),groups:(data.groups||[]).map(validateGroup)};
  }
  function applyGroup(store,group,members){
    group=validateGroup(group);
    const emails=[...new Set(members.map(c=>String(c.email||"").trim().toLowerCase()).filter(Boolean))];
    if(!emails.length)throw new Error("Aucun client dans ce groupe.");
    const map=new Map(store.records.map(r=>[r.email,r]));
    emails.forEach(email=>{
      const old=map.get(email);
      map.set(email,validate({email,year:group.year,ca:group.ca,enabled:group.enabled,
        base:old?.base??0,minimum:old?.minimum??0,sourceGroup:{id:group.id,name:group.name}}));
    });
    const groups=new Map(store.groups.map(g=>[g.id,g]));
    groups.set(group.id,group);
    return {version:2,records:[...map.values()],groups:[...groups.values()]};
  }
  root.CofelSRTiers={calculate,validate,validateGroup,readStore,applyGroup};
})(typeof window!=="undefined"?window:globalThis);
