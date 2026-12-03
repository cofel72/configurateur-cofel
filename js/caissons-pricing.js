/* Tarifs caissons : fiches fournies, règles validées le 03/12/2026.
   Chaque paire = [€/ml, forfait €]. Seule la structure reçoit +40 %.
   PMMA, LED et ACM sont des prix nets de référence à 43 % de remise. */
(function(root){
  "use strict";
  const tarifs = {
    simple: [
      {max:5000, profils:{70:{brut:[17,51],ans:[19,52],laque:[24,56]},115:{brut:[21,51],ans:[23,52],laque:[38,56]},160:{brut:[24,53],ans:[26,54],laque:[39,58]}}},
      {max:9000, profils:{70:{brut:[18,51],ans:[20,56],laque:[25,58]},115:{brut:[24,50],ans:[26,52],laque:[38,58]},160:{brut:[27,52],ans:[29,52],laque:[39,54]}}},
      {max:14000, profils:{115:{brut:[31,57],ans:[32,60],laque:[38,61]},160:{brut:[34,60],ans:[36,60],laque:[41,61]}}}
    ],
    double: [
      {max:5000, profils:{160:{brut:[19,80],ans:[21,80],laque:[38,88]}}},
      {max:6000, profils:{160:{brut:[21,86],ans:[23,86],laque:[38,95]}}}
    ]
  };
  const round = n => Math.round((n + Number.EPSILON) * 100) / 100;
  function calculate(input){
    const {type, finition} = input;
    const largeur = Number(input.largeur), hauteur = Number(input.hauteur);
    const profil = Number(input.profil), quantite = Number(input.quantite);
    const discount = input.discount === undefined ? 0 : Number(input.discount);
    if(![largeur,hauteur,quantite,discount].every(Number.isFinite) ||
       largeur<=0 || hauteur<=0 || !Number.isInteger(quantite) || quantite<1 ||
       discount<0 || discount>1 || !tarifs[type] ||
       !["brut","ans","laque"].includes(finition) ||
       !(type==="double" ? profil===160 : [70,115,160].includes(profil))){
      return {valid:false, message:"Renseignez des dimensions positives, une quantité entière et les options du caisson."};
    }
    const perimetreMM = 2*(largeur+hauteur);
    const perimetre = perimetreMM/1000;
    const surface = largeur*hauteur/1e6;
    const faces = type==="double" ? 2 : 1;
    const retour = profil===160 ? 40 : profil===70 ? 15 : 21;
    const common = {type,finition,profil,largeur,hauteur,quantite,perimetre,surface,faces,retour,discount};
    const limit = type==="simple" ? hauteur<=1000 : largeur<=1000;
    const tranche = tarifs[type].find(t=>perimetreMM<=t.max);
    const rate = tranche?.profils[profil]?.[finition];
    if(!limit || !rate){
      const reason = !limit
        ? (type==="simple" ? "Hauteur maximale : 1 000 mm en simple face." : "Largeur maximale : 1 000 mm en double face.")
        : "Pourtour hors tarif pour ce profil (maximum : "+(type==="double" ? "6" : profil===70 ? "9" : "14")+" m).";
      return {...common, valid:false, surDevis:true, message:"Sur devis — "+reason};
    }
    const structure = (perimetre*rate[0]+rate[1])*1.40;
    const pmma = surface*faces*46.20;
    const led = surface*faces*120;
    const fond = type==="simple" ? surface*35 : 0;
    const reference = structure+pmma+led+fond;
    // Diviser le prix net cible par 0,57, puis appliquer UNE SEULE remise client.
    const publicHT = reference/0.57;
    const unitHT = round(publicHT*(1-discount));
    const totalHT = round(unitHT*quantite);
    const tva = round(totalHT*0.20);
    const totalTTC = round(totalHT+tva);
    if(![publicHT,unitHT,totalHT,totalTTC].every(Number.isFinite))
      return {valid:false,message:"Dimensions ou quantité trop élevées."};
    return {...common,valid:true,structure,pmma,led,fond,reference,publicHT,unitHT,totalHT,tva,totalTTC};
  }
  function designation(r, ral){
    const finishes={brut:"brut",ans:"ANS",laque:"laqué RAL"};
    const parts=[
      "Caisson lumineux "+(r.type==="simple" ? "simple face" : "double face"),
      r.largeur+" × "+r.hauteur+" mm",
      "Profil aluminium "+finishes[r.finition]+(r.finition==="laque" && ral ? " "+ral.trim() : ""),
      "Relief "+r.profil+" mm · retour sur la face "+r.retour+" mm",
      r.faces+" face"+(r.faces>1?"s":"")+" PMMA blanc diffusant 4 mm",
      "Éclairage LED"
    ];
    if(r.type==="simple") parts.push("Fond ACM 3 mm type Dibond");
    return parts.join(" — ");
  }
  root.CofelCaissons = {calculate,designation};
})(typeof window!=="undefined" ? window : globalThis);
