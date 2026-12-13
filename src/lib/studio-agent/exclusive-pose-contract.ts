// The 18-view target is a reference library, not a claim of completed model training.
export const exclusivePoseSlots = [
 ["front_close","Önden yakın portre","Front close-up"],
 ["left_3q","Sol üç çeyrek portre","Left three-quarter portrait"],
 ["right_3q","Sağ üç çeyrek portre","Right three-quarter portrait"],
 ["left_profile","Sol profil","Left profile"],
 ["right_profile","Sağ profil","Right profile"],
 ["back_shoulders","Arkadan baş ve omuz","Rear head and shoulders"],
 ["halfbody_front","Yarım boy önden","Half-body front"],
 ["halfbody_angle","Yarım boy açılı","Half-body angle"],
 ["fullbody_front","Tam boy önden","Full-body front"],
 ["fullbody_angle","Tam boy üç çeyrek","Full-body three-quarter"],
 ["fullbody_side","Tam boy yandan","Full-body side"],
 ["fullbody_back","Tam boy arkadan","Full-body rear"],
 ["sitting_front","Oturarak önden","Seated front"],
 ["sitting_angle","Oturarak açılı","Seated angle"],
 ["walking","Yürüyüş","Walking"],
 ["hands_relaxed","Eller serbest","Relaxed hands"],
 ["hands_front","Eller önde","Hands in front"],
 ["product_ready","Ürün tutmaya uygun","Product-ready pose"],
] as const;
export type ExclusivePoseSlot = typeof exclusivePoseSlots[number][0];
export const exclusivePoseTargets = {identity:10, poses:18, commercial:6} as const;
