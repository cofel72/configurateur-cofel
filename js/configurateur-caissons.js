(function(){
  "use strict";
  const $ = id=>document.getElementById(id);
  const fields=["typeCaisson","largeur","hauteur","profil","finition","ral","quantite"];
  const money=n=>n.toLocaleString("fr-FR",{style:"currency",currency:"EUR"});
  function readDiscount(){
    try{
      const p=JSON.parse(localStorage.getItem("cofel_client_profile")||"{}");
      return typeof p?.discountRate==="number" && Number.isFinite(p.discountRate) && p.discountRate>=0 && p.discountRate<=1 ? p.discountRate : 0;
    }catch(_){return 0;}
  }
  function values(){
    return {type:$("typeCaisson").value,largeur:$("largeur").value,hauteur:$("hauteur").value,
      profil:$("profil").value,finition:$("finition").value,quantite:$("quantite").value,discount:readDiscount()};
  }
  function render(){
    const double=$("typeCaisson").value==="double";
    Array.from($("profil").options).forEach(o=>{o.disabled=double && o.value!=="160";});
    if(double) $("profil").value="160";
    $("retour").textContent=$("profil").value==="160" ? "40 mm" : $("profil").value==="70" ? "15 mm" : "21 mm";
    $("limites").textContent=double
      ? "Double face : largeur maximale 1 000 mm ; pourtour maximal 6 m."
      : "Simple face : hauteur maximale 1 000 mm ; pourtour maximal 9 m en profil 70 mm et 14 m en profils 115 / 160 mm.";
    $("ralField").hidden=$("finition").value!=="laque";
    $("composition").textContent=double
      ? "Deux faces PMMA blanc diffusant 4 mm et éclairage LED sur les deux surfaces."
      : "Une face PMMA blanc diffusant 4 mm, éclairage LED et fond ACM 3 mm type Dibond.";
    const r=window.CofelCaissons.calculate(values());
    $("perimetre").textContent=Number.isFinite(r.perimetre)?r.perimetre.toLocaleString("fr-FR",{maximumFractionDigits:3})+" m":"—";
    $("surface").textContent=Number.isFinite(r.surface)?r.surface.toLocaleString("fr-FR",{maximumFractionDigits:3})+" m²":"—";
    $("surfaceFaces").textContent=Number.isFinite(r.surface)?(r.surface*r.faces).toLocaleString("fr-FR",{maximumFractionDigits:3})+" m²":"—";
    $("status").textContent=r.valid?"":r.message;
    $("status").hidden=r.valid;
    $("prixUHT").textContent=r.valid?money(r.unitHT):r.surDevis?"Sur devis":"—";
    $("prixHT").textContent=r.valid?money(r.totalHT):"—";
    $("prixTTC").textContent=r.valid?money(r.totalTTC):"—";
    // La restauration du devis gère elle-même l'état du bouton pendant son chargement.
    $("btnAddDevis").disabled=!r.valid || window.CofelConfig?.isRestoring===true;
    $("recap").textContent=r.valid?window.CofelCaissons.designation(r,$("ral").value):"";
    return r;
  }
  fields.forEach(id=>["input","change"].forEach(event=>$(id).addEventListener(event,render)));
  window.addEventListener("focus",render);
  $("btnAddDevis").addEventListener("click",()=>{
    try{
      const r=render();
      if(!r.valid) return;
      if(!window.Devis || !window.CofelConfig) throw new Error("Le moteur de devis n’est pas chargé. Rechargez la page.");
      window.Devis.addLine({
        type:"Caisson lumineux",
        designation:window.CofelCaissons.designation(r,$("ral").value),
        quantite:r.quantite,
        pu_public_ht:r.unitHT,pu_remise_ht:r.unitHT,pu_net_ht:r.unitHT
      });
      $("saved").textContent="✓ Caisson enregistré dans le devis.";
    }catch(e){$("saved").textContent=e.message;}
  });
  render();
  window.CofelConfig?.markReady();
})();