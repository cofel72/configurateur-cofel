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
    return {email:record.email.trim().toLowerCase(),year:record.year,ca:record.ca,base:record.base,minimum:record.minimum,enabled:record.enabled};
  }
  root.CofelSRTiers={calculate,validate};
})(typeof window!=="undefined"?window:globalThis);
