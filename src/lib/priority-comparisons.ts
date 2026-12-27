// Public comparison facts, checked against the linked first-party sources on 2026-12-27.
// Never treat a self-serve generation credit as equivalent to a managed deliverable.
export const priorityComparisons = {
 "heygen-alternative": {name:"HeyGen", price:"$29", plan:"Creator", source:"https://www.heygen.com/pricing", mode:"monthly"},
 "creatify-alternative": {name:"Creatify", price:"$15", plan:"Starter", source:"https://creatify.ai/compare/higgsfield", mode:"monthly"},
 "topview-alternative": {name:"Topview", price:null, plan:"Basic / Plus / Ultra", source:"https://www.topview.ai/pricing", mode:"dynamic"},
 "reimaginehome-alternative": {name:"REimagineHome", price:"$119", plan:"Agency (900 credits)", source:"https://www.reimaginehome.ai/pricing", mode:"monthly"},
 "roomgpt-alternative": {name:"RoomGPT", price:null, plan:"Credit packs", source:"https://www.roomgpt.io/buy-credits", mode:"dynamic"},
 "higgsfield-alternative": {name:"Higgsfield", price:"$19", plan:"Starter", source:"https://higgsfield.ai/blog/higgsfield-pricing-explained", mode:"monthly"},
 "pollo-ai-alternative": {name:"Pollo AI", price:"$15", plan:"Lite", source:"https://pollo.ai/hub/what-is-pollo-ai", mode:"monthly"},
 "openart-alternative": {name:"OpenArt", price:"$14", plan:"Starter", source:"https://openart.ai/suite/pricing?interval=month", mode:"monthly"}
} as const;
export type PrioritySlug=keyof typeof priorityComparisons;
export const priorityComparisonSlugs=Object.keys(priorityComparisons) as PrioritySlug[];
export const extraPrioritySlugs=["heygen-alternative","higgsfield-alternative","pollo-ai-alternative","openart-alternative"] as const;
export function priorityComparison(slug:string) {
 const canonical=slug==="crelavo-vs-heygen"?"heygen-alternative":slug==="crelavo-vs-creatify"?"creatify-alternative":slug;
 return Object.hasOwn(priorityComparisons,canonical)?priorityComparisons[canonical as PrioritySlug]:undefined;
}
// Localized editorial scope for the four additional prior-research competitors.
// Each sentence describes what to test, rather than claiming equivalent capabilities.
const additionalFocus={
 tr:["Konuşan avatarlar, sunucu videoları ve video yerelleştirme","Sinematik çekim kontrolü, görsel ve video üretimi","Birden fazla modelle görsel ve video üretimi ve düzenleme","Görsel üretimi, tutarlı karakterler ve hikâye odaklı video"],
 de:["Sprechende Avatare, Präsentationsvideos und Videolokalisierung","Filmische Kameraführung sowie Bild- und Videogenerierung","Bild- und Videoerstellung mit mehreren Modellen und Bearbeitung","Bilderstellung, konsistente Figuren und erzählerische Videos"],
 fr:["Avatars parlants, vidéos de présentation et localisation vidéo","Contrôle des plans cinématographiques, création d’images et de vidéos","Création et montage d’images et de vidéos avec plusieurs modèles","Création d’images, personnages cohérents et vidéos narratives"],
 es:["Avatares parlantes, vídeos de presentadores y localización de vídeo","Control cinematográfico y generación de imágenes y vídeos","Generación y edición de imágenes y vídeos con múltiples modelos","Creación de imágenes, personajes coherentes y vídeos narrativos"],
 zh:["口播数字人、主持人视频与视频本地化","电影镜头控制与图像、视频生成","多模型图像与视频生成及编辑","图像创作、一致性角色与叙事视频"],
 ar:["شخصيات ناطقة وفيديوهات تقديم وترجمة الفيديو","التحكم في اللقطات السينمائية وتوليد الصور والفيديو","إنتاج الصور والفيديو وتحريرهما باستخدام نماذج متعددة","إنشاء الصور والشخصيات المتسقة وفيديوهات سرد القصص"],
 nl:["Sprekende avatars, presentatievideo’s en videolokalisatie","Filmische cameraregie en beeld- en videogeneratie","Beeld- en videoproductie en bewerking met meerdere modellen","Beeldcreatie, consistente personages en verhalende video’s"],
 it:["Avatar parlanti, video con presentatori e localizzazione video","Controllo delle inquadrature cinematografiche e generazione di immagini e video","Generazione e modifica di immagini e video con più modelli","Creazione di immagini, personaggi coerenti e video narrativi"],
 el:["Ομιλούντα άβαταρ, βίντεο παρουσιαστών και τοπική προσαρμογή βίντεο","Κινηματογραφικός έλεγχος πλάνων και παραγωγή εικόνων και βίντεο","Δημιουργία και επεξεργασία εικόνων και βίντεο με πολλά μοντέλα","Δημιουργία εικόνων, συνεπείς χαρακτήρες και αφηγηματικά βίντεο"],
 ro:["Avataruri vorbitoare, videoclipuri de prezentare și localizare video","Control cinematografic al cadrelor și generare de imagini și videoclipuri","Generare și editare de imagini și videoclipuri cu mai multe modele","Creare de imagini, personaje consecvente și videoclipuri narative"],
 az:["Danışan avatarlar, aparıcı videoları və videonun lokallaşdırılması","Kinematoqrafik kadr nəzarəti, şəkil və video yaratma","Bir neçə modellə şəkil və video yaratma və redaktə","Şəkil yaratma, ardıcıl personajlar və hekayə əsaslı videolar"]
} as const;
export function priorityLocalizedFocus(locale:keyof typeof additionalFocus,slug:string){
 const i=extraPrioritySlugs.findIndex(s=>s===slug);
 return i<0?undefined:additionalFocus[locale][i];
}
// [decision, price, monthly, dynamic price, advertised preview plan, unavailable, free tools, Business]
export const priorityUi={
 en:["Who should choose which?","Example plan price (USD)","/ month","Current price not shown — check provider","Proposed Starter: $19","Checkout not available","Free tools","Business packages"],
 tr:["Kim için hangisi daha iyi?","Örnek paket fiyatı (USD)","/ ay","Güncel fiyat gösterilmiyor — sağlayıcıdan kontrol edin","Planlanan Starter: $19","Satın alma henüz açık değil","Ücretsiz araçlar","Business paketleri"],
 de:["Welches Tool passt zu wem?","Beispielpreis (USD)","/ Monat","Aktueller Preis nicht angezeigt — beim Anbieter prüfen","Geplanter Starter: $19","Kauf noch nicht möglich","Kostenlose Tools","Business-Pakete"],
 fr:["Quel outil choisir selon vos besoins ?","Prix indicatif d’une offre (USD)","/ mois","Prix actuel non affiché — consulter le fournisseur","Starter prévu : $19","Achat indisponible","Outils gratuits","Offres Business"],
 es:["¿Qué herramienta conviene a cada usuario?","Precio de ejemplo (USD)","/ mes","Precio actual no visible — consultar al proveedor","Starter previsto: $19","Compra no disponible","Herramientas gratuitas","Paquetes Business"],
 zh:["哪种工具适合哪类用户？","方案示例价格（美元）","/ 月","暂未显示价格，请查询供应商","计划 Starter：$19","尚未开放购买","免费工具","Business 套餐"],
 ar:["أي أداة تناسب احتياجاتك؟","سعر مثال للباقة (دولار)","/ شهر","السعر الحالي غير ظاهر — تحقق من المزود","Starter المخطط: $19","الشراء غير متاح بعد","أدوات مجانية","باقات Business"],
 nl:["Welke tool past bij wie?","Voorbeeldprijs (USD)","/ maand","Actuele prijs niet getoond — controleer bij de aanbieder","Geplande Starter: $19","Aankoop nog niet beschikbaar","Gratis tools","Business-pakketten"],
 it:["Quale strumento è più adatto?","Prezzo indicativo (USD)","/ mese","Prezzo attuale non visualizzato — verificare dal fornitore","Starter previsto: $19","Acquisto non disponibile","Strumenti gratuiti","Pacchetti Business"],
 el:["Ποιο εργαλείο ταιριάζει σε ποιον;","Ενδεικτική τιμή (USD)","/ μήνα","Η τρέχουσα τιμή δεν εμφανίζεται — ελέγξτε τον πάροχο","Προτεινόμενο Starter: $19","Η αγορά δεν είναι διαθέσιμη","Δωρεάν εργαλεία","Πακέτα Business"],
 ro:["Ce instrument se potrivește fiecăruia?","Preț exemplificativ (USD)","/ lună","Prețul actual nu este afișat — verificați furnizorul","Starter planificat: $19","Achiziția nu este disponibilă","Instrumente gratuite","Pachete Business"],
 az:["Hansı alət kimə uyğundur?","Nümunə paket qiyməti (USD)","/ ay","Cari qiymət göstərilmir — provayderdən yoxlayın","Planlaşdırılan Starter: $19","Alış hələ mümkün deyil","Pulsuz alətlər","Business paketləri"]
} as const;
