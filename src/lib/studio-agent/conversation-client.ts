export const studioConversationClientScript=String.raw`(()=>{
function checkedStudioVideoDelivery(out,owner,id,mode){
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 if(!out||out.ok!==true||!uuid.test(owner)||!uuid.test(id)||out.id!==id||typeof out.sha256!=='string'||!/^[a-f0-9]{64}$/.test(out.sha256)||!Number.isSafeInteger(out.byteLength)||out.byteLength<32||out.byteLength>50*1024*1024||typeof out.url!=='string')throw Error('delivery_proof');
 if(mode==='assembly'?out.spend!==false:!['download','preview'].includes(mode)||out.mode!==mode)throw Error('delivery_mode');
 const u=new URL(out.url),keys=Array.from(u.searchParams.keys()),tokens=u.searchParams.getAll('token'),downloads=u.searchParams.getAll('download');
 if(u.origin!=='https://yahegfagwxvixjnybkaw.supabase.co'||u.username||u.password||u.hash||u.pathname!=='/storage/v1/object/sign/studio-video-live-private/'+owner+'/'+id+'/'+out.sha256+'.mp4'||tokens.length!==1||!tokens[0].trim()||keys.some(k=>k!=='token'&&k!=='download'))throw Error('delivery_scope');
 if(mode==='preview'?downloads.length!==0:downloads.length!==1||(mode==='assembly'?downloads[0]!=='crelavo-film-'+id+'.mp4':!['','true'].includes(downloads[0])))throw Error('delivery_query');
 return u;
}
function checkedStudioFinalDelivery(out,owner,id,lane){
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 const specs={flux:['png',16,12582912],music:['mp3',1024,12582912],speech:['mp3',1024,12582912],voiceclone:['wav',1024,12582912],avatar:['mp4',1024,25165824],bundle:['zip',1024,45000000]};
 if(!Object.hasOwn(specs,lane))throw Error('delivery_lane');
 const [ext,min,max]=specs[lane],bytes=lane==='bundle'?out?.bytes:out?.byteLength;
 if(!out||out.ok!==true||!uuid.test(owner)||!uuid.test(id)||out.id!==id||typeof out.sha256!=='string'||!/^[a-f0-9]{64}$/.test(out.sha256)||!Number.isSafeInteger(bytes)||bytes<min||bytes>max||typeof out.url!=='string')throw Error('delivery_proof');
 if(['flux','music'].includes(lane)&&out.mode!=='download'||['speech','voiceclone','avatar'].includes(lane)&&out.ext!==ext)throw Error('delivery_mode');
 const u=new URL(out.url),keys=Array.from(u.searchParams.keys()),tokens=u.searchParams.getAll('token'),downloads=u.searchParams.getAll('download');
 if(u.origin!=='https://yahegfagwxvixjnybkaw.supabase.co'||u.username||u.password||u.hash||u.pathname!=='/storage/v1/object/sign/studio-final-private/'+lane+'/'+owner+'/'+id+'/'+out.sha256+'.'+ext||tokens.length!==1||!tokens[0].trim()||keys.some(k=>k!=='token'&&k!=='download')||downloads.length!==1||!['','true'].includes(downloads[0]))throw Error('delivery_scope');
 return u;
}
const $=selector=>document.querySelector(selector);
let session=null,project=null,mockState='',mode=window.__studioB2?.mockAllowed?'mock':'real',epoch=0,busy=false,pending=null,status=null,walletCache=null,uiError='';
let liveProductionBalance=null;
let activeVideoSelection=null,assistantImageReference=null,productionImageReference=null,productionAudioReference=null;
let exclusiveCanvasSelection=null;
const sceneDrafts=new Map(),activeSceneBatches=new Map();
let serverPlanning=null;let canvasState='empty',selectedProduction=null,websiteData=null,device='desktop',activeView='canvas',referenceFile=null,previewEpoch=0;
const availableStudioLanguages=['en','tr','de','es','fr','ar','zh'];
let storedStudioLanguage='en',siteLanguageExplicit=false;
try{const saved=localStorage.getItem('clipora_language');siteLanguageExplicit=Boolean(saved);storedStudioLanguage=saved||'en'}catch(_error){}
// Explicit uiLang always wins. Otherwise inherit the homepage choice.
const requestedStudioLanguage=new URLSearchParams(parent.location.search).get('uiLang');
let language=availableStudioLanguages.includes(requestedStudioLanguage)?requestedStudioLanguage:
 (siteLanguageExplicit?storedStudioLanguage:'en');
if(!availableStudioLanguages.includes(language))language='en';
const words={
tr:['Konuşma','Yeni sohbet projesi','Mesaj gönder','Dosya seç','Proje bağlamı','Önce oturum açın.','Bir mesaj yazın…','Mock demo: Yanıtlar ve bakiyeler simülasyondur. Hafıza tarayıcıda imzalı demo kaydıdır; gerçek AI/DB değildir.','Gerçek AI yalnızca atomik muhasebe ve sunucu tarifesi etkinse çalışır.','Dosya yalnızca seçildi; yükleme ve modele aktarım henüz bağlı değil.','Üretim ve revizyon araçları henüz bağlı değil.','Varsayılanları kullan','Kayıtlı Website projeleri','Salt okunur önizleme','İşlem tamamlanamadı. Otomatik tekrar yapılmadı.','Gönderiliyor…','Bu kategori için projenizi konuşarak hazırlayalım.','Kayıtlı sohbetler'],
en:['Conversation','New chat project','Send message','Choose file','Project context','Sign in first.','Write a message…','Mock demo: replies and balances are simulated. Memory is a signed browser demo, not real AI/database storage.','Real AI requires enabled atomic accounting and a server tariff.','File selected only; upload and model attachment are not connected yet.','Production and revision tools are not connected yet.','Use defaults','Saved Website projects','Read-only preview','The request failed. It was not retried automatically.','Sending…','Let’s prepare your project through conversation.','Saved conversations'],
de:['Gespräch','Neues Chat-Projekt','Nachricht senden','Datei auswählen','Projektkontext','Bitte zuerst anmelden.','Nachricht schreiben…','Mock-Demo: Antworten und Guthaben sind simuliert. Signierter Browser-Speicher, keine echte KI/Datenbank.','Echte KI benötigt atomare Abrechnung und einen Servertarif.','Datei nur ausgewählt; Upload und Modell-Anhang sind noch nicht verbunden.','Produktion und Überarbeitung sind noch nicht verbunden.','Standardwerte verwenden','Gespeicherte Websites','Schreibgeschützte Vorschau','Anfrage fehlgeschlagen. Keine automatische Wiederholung.','Wird gesendet…','Besprechen wir Ihr Projekt.','Gespeicherte Gespräche'],
es:['Conversación','Nuevo proyecto','Enviar mensaje','Elegir archivo','Contexto del proyecto','Inicia sesión primero.','Escribe un mensaje…','Demo mock: respuestas y saldos simulados. Memoria firmada en el navegador, no IA/base de datos real.','La IA real requiere contabilidad atómica y tarifa del servidor.','Archivo seleccionado; la carga y el adjunto al modelo aún no están conectados.','Producción y revisión aún no están conectadas.','Usar valores predeterminados','Sitios guardados','Vista de solo lectura','Falló la solicitud. No hubo reintento automático.','Enviando…','Preparemos tu proyecto conversando.','Conversaciones guardadas'],
fr:['Conversation','Nouveau projet','Envoyer','Choisir un fichier','Contexte du projet','Connectez-vous d’abord.','Écrivez un message…','Démo mock : réponses et soldes simulés. Mémoire signée du navigateur, pas une vraie IA/base de données.','L’IA réelle exige une comptabilité atomique et un tarif serveur.','Fichier sélectionné seulement ; téléversement et pièce jointe non connectés.','Production et révision non connectées.','Utiliser les valeurs par défaut','Sites enregistrés','Aperçu en lecture seule','La demande a échoué, sans nouvelle tentative automatique.','Envoi…','Préparons votre projet par la conversation.','Conversations enregistrées'],
ar:['المحادثة','مشروع محادثة جديد','إرسال رسالة','اختيار ملف','سياق المشروع','سجل الدخول أولاً.','اكتب رسالة…','عرض تجريبي: الردود والأرصدة محاكاة. ذاكرة موقعة في المتصفح وليست ذكاءً أو قاعدة بيانات حقيقية.','الذكاء الحقيقي يتطلب محاسبة ذرية وتسعير الخادم.','تم اختيار الملف فقط؛ الرفع وإرفاقه بالنموذج غير متصلين.','أدوات الإنتاج والمراجعة غير متصلة.','استخدام الإعدادات الافتراضية','المواقع المحفوظة','معاينة للقراءة فقط','فشل الطلب دون إعادة محاولة تلقائية.','جارٍ الإرسال…','لنجهز مشروعك عبر المحادثة.','المحادثات المحفوظة']};
words.zh=['对话','新建对话项目','发送消息','选择文件','项目背景','请先登录。','输入消息…','演示：回复和余额为模拟数据。','真实 AI 需要启用原子记账及服务器费率。','仅选择了文件，尚未连接上传和模型附件。','制作与修订工具尚未连接。','使用默认值','已保存的网站项目','只读预览','请求失败，未自动重试。','正在发送…','通过对话准备您的项目。','已保存的对话'];
if(!words[language])language='en';const t=index=>words[language][index];
const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const studioUiTranslations=[["Oluştur, düzenle ve üret","Create, edit and produce","Erstellen, bearbeiten und produzieren","Crea, edita y produce","Créer, modifier et produire","أنشئ وعدّل وأنتج"],["Kategoriler","Categories","Kategorien","Categorías","Catégories","الفئات"],["Assistant","Assistant","Assistent","Asistente","Assistant","المساعد"],["Projelerim","My projects","Meine Projekte","Mis proyectos","Mes projets","مشاريعي"],["Sohbet projeleri","Chat projects","Chatprojekte","Proyectos de chat","Projets de discussion","مشاريع المحادثة"],["Kayıtlı sohbetler","Saved chats","Gespeicherte Chats","Chats guardados","Discussions enregistrées","محادثات محفوظة"],["Projelerin için ortak çalışma alanı.","One workspace for all your projects.","Ein Arbeitsbereich für alle Projekte.","Un espacio para tus proyectos.","Un espace pour tous vos projets.","مساحة عمل لجميع مشاريعك"],["Üretim bu aşamada kapalı.","Production is not enabled for all tools.","Produktion ist nicht für alle Tools aktiviert.","La producción no está activa para todas las herramientas.","La production n'est pas activée pour tous les outils.","الإنتاج غير متاح لجميع الأدوات"],["Yeni proje","New project","Neues Projekt","Nuevo proyecto","Nouveau projet","مشروع جديد"],["Website çalışma alanı","Website workspace","Website-Arbeitsbereich","Espacio de sitios web","Espace de site web","مساحة عمل الموقع"],["Referanslar","References","Referenzen","Referencias","Références","المراجع"],["Henüz çıktı yok","No output yet","Noch keine Ausgabe","Sin resultados todavía","Aucun résultat","لا توجد نتائج"],["Website projen için boş bir Canvas","Your website Canvas is empty","Deine Website-Arbeitsfläche ist leer","El lienzo de tu sitio está vacío","Votre espace web est vide","مساحة موقعك فارغة"],["İstediğin siteyi sağdaki asistanla konuşarak hazırlayabilir veya kayıtlı bir Website projesini açabilirsin.","Describe your website to the assistant or open a saved project.","Beschreibe deine Website dem Assistenten oder öffne ein Projekt.","Describe tu web al asistente o abre un proyecto.","Décrivez votre site à l'assistant ou ouvrez un projet.","صف موقعك للمساعد أو افتح مشروعًا محفوظًا"],["Asistanla başla","Start with assistant","Mit Assistent starten","Empezar con asistente","Démarrer avec l'assistant","ابدأ مع المساعد"],["Proje aç","Open project","Projekt öffnen","Abrir proyecto","Ouvrir le projet","افتح المشروع"],["Mevcut Website kaynağı · salt okunur","Existing website · read only","Bestehende Website · schreibgeschützt","Sitio existente · solo lectura","Site existant · lecture seule","موقع موجود · قراءة فقط"],["Website sayfası","Website page","Website-Seite","Página web","Page du site","صفحة الموقع"],["Masaüstü","Desktop","Desktop","Escritorio","Ordinateur","سطح المكتب"],["Tablet","Tablet","Tablet","Tableta","Tablette","جهاز لوحي"],["Mobil","Mobile","Mobil","Móvil","Mobile","الهاتف"],["Crelavo AI Assistant","Crelavo AI Assistant","Crelavo KI-Assistent","Asistente IA de Crelavo","Assistant IA Crelavo","مساعد كريلافو الذكي"],["Yaratıcı çalışma arkadaşın","Your creative partner","Dein kreativer Partner","Tu socio creativo","Votre partenaire créatif","شريكك الإبداعي"],["Sohbet ayarları","Chat settings","Chat-Einstellungen","Ajustes del chat","Paramètres du chat","إعدادات المحادثة"],["Konuşma dili","Conversation language","Gesprächssprache","Idioma de conversación","Langue de conversation","لغة المحادثة"],["Çalışma modu","Workspace mode","Arbeitsmodus","Modo de trabajo","Mode de travail","وضع العمل"],["Yeni sohbet projesi","New chat project","Neues Chatprojekt","Nuevo proyecto de chat","Nouveau projet de chat","مشروع محادثة جديد"],["Proje bağlamı","Project context","Projektkontext","Contexto del proyecto","Contexte du projet","سياق المشروع"],["Varsayılanları kullan","Use defaults","Standardwerte nutzen","Usar valores predeterminados","Utiliser les paramètres par défaut","استخدم الإعدادات الافتراضية"],["Bir mesaj yazın…","Write a message…","Nachricht schreiben…","Escribe un mensaje…","Écrire un message…","اكتب رسالة…"],["Mesaj gönder ↗","Send message ↗","Nachricht senden ↗","Enviar mensaje ↗","Envoyer le message ↗","إرسال ↗"],["＋ Dosya","＋ File","＋ Datei","＋ Archivo","＋ Fichier","＋ ملف"],["Sohbet çıktısı, üretilmiş medya veya Website değildir.","A chat response is not a generated file or website.","Eine Chatantwort ist keine erstellte Datei oder Website.","Una respuesta de chat no es un archivo ni sitio generado.","Une réponse n'est pas un fichier ou un site généré.","رد المحادثة ليس ملفاً أو موقعاً مُنشأً"],["Website üretim planı","Website production plan","Website-Produktionsplan","Plan de producción web","Plan de production web","خطة إنشاء الموقع"],["Website oluştur","Create website","Website erstellen","Crear sitio web","Créer un site web","إنشاء موقع"],["Canvas önizleme","Canvas preview","Canvas-Vorschau","Vista previa","Aperçu du Canvas","معاينة اللوحة"],["ZIP indir","Download ZIP","ZIP herunterladen","Descargar ZIP","Télécharger ZIP","تنزيل ZIP"],["Planı Canvas'ta incele","Review plan in Canvas","Plan im Canvas prüfen","Revisar plan en Canvas","Voir le plan dans Canvas","راجع الخطة"],["Brief hazır · plan kontrolü bekleniyor","Brief ready · review plan","Brief bereit · Plan prüfen","Brief listo · revisar plan","Brief prêt · revoir le plan","الموجز جاهز · راجع الخطة"],["İşletme adını ve istediğin web sitesini anlat","Describe your business and website","Beschreibe Unternehmen und Website","Describe tu empresa y sitio","Décrivez votre entreprise et votre site","صف عملك والموقع المطلوب"],["Plan onaylandı","Plan approved","Plan bestätigt","Plan aprobado","Plan approuvé","تمت الموافقة على الخطة"],["Brief hazırlanıyor · eksik bilgileri tamamlayın","Preparing brief · add missing details","Brief vorbereiten · Angaben ergänzen","Preparando brief · completa datos","Préparation du brief · complétez","جارٍ إعداد الموجز"],["Henüz referans seçilmedi. Dosya seçimi sunucuya yükleme veya üretim başlatmaz.","No reference selected. Selecting a file does not upload it or start production.","Keine Referenz ausgewählt.","No hay referencia seleccionada.","Aucune référence sélectionnée.","لم يتم اختيار مرجع"]];
studioUiTranslations.push(...[["Sayfa yok","No pages","Keine Seiten","Sin páginas","Aucune page","لا توجد صفحات"],["Bu projede görüntülenebilir Website çıktısı yok","No website output to preview","Keine Website-Vorschau vorhanden","Sin sitio para previsualizar","Aucun site à prévisualiser","لا يوجد موقع للمعاينة"],["Kayıtlı proje ve mevcut site kaynağı kontrol ediliyor.","Loading saved project and existing website files.","Gespeichertes Projekt wird geladen.","Cargando proyecto guardado.","Chargement du projet enregistré.","جارٍ تحميل المشروع"],["Henüz kayıtlı Website yok.","No saved websites yet.","Noch keine Websites gespeichert.","No hay sitios guardados.","Aucun site enregistré.","لا توجد مواقع محفوظة"],["Kaydedilmiş proje","Saved project","Gespeichertes Projekt","Proyecto guardado","Projet enregistré","مشروع محفوظ"],["Güncel planı kontrol et","Review current plan","Aktuellen Plan prüfen","Revisar plan actual","Vérifier le plan actuel","راجع الخطة الحالية"],["Website üretimi henüz yayına açık değil.","Paid website production is not available yet.","Kostenpflichtige Website-Produktion ist noch nicht verfügbar.","La producción web de pago aún no está disponible.","La production web payante n'est pas encore disponible.","إنتاج المواقع المدفوع غير متاح بعد"],["İşlem tamamlanamadı. Otomatik tekrar yapılmadı.","The request failed. It was not retried automatically.","Anfrage fehlgeschlagen. Kein automatischer Versuch.","La solicitud falló sin reintento automático.","La demande a échoué sans nouvel essai.","فشل الطلب دون إعادة المحاولة"],["Website Builder taslağı oluştur","Create Website Builder draft","Website-Entwurf erstellen","Crear borrador web","Créer un brouillon web","إنشاء مسودة الموقع"],["Website üretim kontrolü","Website production review","Website-Produktion prüfen","Revisión de producción web","Vérification de production web","مراجعة إنشاء الموقع"],["Planı ve ","Review and approve ","Plan und ","Revisar y aprobar ","Vérifier et approuver ","مراجعة واعتماد "],["Durum: ","Status: ","Status: ","Estado: ","Statut : ","الحالة: "],["Paket: ","Package: ","Paket: ","Paquete: ","Forfait : ","الباقة: "],["Ücret: ","Cost: ","Kosten: ","Costo: ","Coût : ","التكلفة: "]]);
studioUiTranslations.push(...[["Website projesi","Website project","Website-Projekt","Proyecto web","Projet web","مشروع الموقع"],["Website Preview - Doğrulanmış kaynak, salt okunur","Website preview · Verified source · Read-only","Website-Vorschau · Nur lesen","Vista previa · Solo lectura","Aperçu du site · Lecture seule","معاينة الموقع · قراءة فقط"],["Website Preview · Doğrulanmış kaynak, salt okunur","Website preview · Verified source · Read-only","Website-Vorschau · Nur lesen","Vista previa · Solo lectura","Aperçu du site · Lecture seule","معاينة الموقع · قراءة فقط"],["Sayfalar / Cihaz / Tasarım","Pages / Device / Design","Seiten / Gerät / Design","Páginas / Dispositivo / Diseño","Pages / Appareil / Design","الصفحات / الجهاز / التصميم"],["Yenile","Refresh","Aktualisieren","Actualizar","Actualiser","تحديث"],["Tasarımı düzenle","Edit design","Design bearbeiten","Editar diseño","Modifier le design","تعديل التصميم"],["Revizyon","Revision","Überarbeitung","Revisión","Révision","مراجعة"],["Kaynak dışa aktar","Export source","Quellcode exportieren","Exportar código","Exporter le code","تصدير المصدر"],["Kaydet","Save","Speichern","Guardar","Enregistrer","حفظ"],["Sayfayı düzenle","Edit page","Seite bearbeiten","Editar página","Modifier la page","تعديل الصفحة"],["Yeniden boyutlandır","Resize","Größe ändern","Cambiar tamaño","Redimensionner","تغيير الحجم"],["Pages & Responsive Preview","Pages & Responsive Preview","Seiten & Vorschau","Páginas y vista previa","Pages et aperçu","الصفحات والمعاينة"],["Gerçek sohbet","Live chat","Live-Chat","Chat real","Discussion en direct","محادثة مباشرة"],["Bu kategori için projeni konuşarak hazırlayalım.","Describe your project to get started.","Beschreibe dein Projekt.","Describe tu proyecto.","Décrivez votre projet.","صف مشروعك للبدء"],["İşletme adını ve istediğin web sitesini anlat","Tell us about your business and website","Erzähle von Unternehmen und Website","Cuéntanos sobre tu empresa y sitio","Décrivez votre entreprise et votre site","أخبرنا عن عملك وموقعك"],["Proje oluştur","Create project","Projekt erstellen","Crear proyecto","Créer un projet","إنشاء مشروع"],["Kayıtlı Website projeleri","Saved website projects","Gespeicherte Website-Projekte","Proyectos web guardados","Projets web enregistrés","مشاريع المواقع المحفوظة"],["Kayıtlı Website yok.","No saved websites.","Keine gespeicherten Websites.","No hay sitios guardados.","Aucun site enregistré.","لا توجد مواقع محفوظة"],["Website Builder taslağı ve seçilen paket kaydedildi.","Website draft and selected package saved.","Website-Entwurf und Paket gespeichert.","Borrador y paquete guardados.","Brouillon et forfait enregistrés.","تم حفظ المسودة والباقة"],["Üretim başlatılmadı, kredi harcanmadı.","Production has not started. No credits spent.","Produktion nicht gestartet. Keine Credits verbraucht.","Producción no iniciada. Sin créditos gastados.","Production non lancée. Aucun crédit dépensé.","لم يبدأ الإنتاج ولم تُخصم أرصدة"],["Plan oluşturulmadı","No plan yet","Noch kein Plan","Sin plan aún","Aucun plan","لا توجد خطة"],["Üretim kapalı","Production disabled","Produktion deaktiviert","Producción desactivada","Production désactivée","الإنتاج معطل"],["Bilgi toplanıyor","Gathering requirements","Anforderungen sammeln","Recopilando requisitos","Collecte des besoins","جمع المتطلبات"],["Brief sürümü","Brief version","Brief-Version","Versión del brief","Version du brief","إصدار الموجز"],["Kategori planı · sohbet taslağı","Category plan · Draft","Kategorieplan · Entwurf","Plan de categoría · Borrador","Plan de catégorie · Brouillon","خطة الفئة · مسودة"],["Sohbet taslağı · üretim henüz başlatılmadı · kredi tahsil edilmedi","Draft chat · No production or credit charge","Entwurf · Keine Produktion oder Abbuchung","Borrador · Sin producción ni cobro","Brouillon · Pas de production ni débit","مسودة · دون إنتاج أو خصم"],["Brief & Plan","Brief & Plan","Briefing & Plan","Brief y plan","Brief et plan","الموجز والخطة"],["Website oluşturma, önizleme, revizyon ve ZIP","Website creation, preview, revisions and ZIP","Website-Erstellung, Vorschau und ZIP","Crear web, vista previa y ZIP","Créer, prévisualiser et exporter","إنشاء الموقع والمعاينة والتنزيل"],["Website üretim planı","Website production plan","Website-Produktionsplan","Plan de producción web","Plan de production web","خطة إنتاج الموقع"],["Üretim ve kredi tahsilatı başlatılmaz; sohbet sunucuya kaydedilir; kayıt doğrulanamazsa yalnız bu sekmede kalır.","This chat stays in this browser tab and does not start paid production.","Dieser Chat bleibt in diesem Browser-Tab.","Este chat permanece en esta pestaña.","Cette discussion reste dans cet onglet.","تبقى المحادثة في علامة التبويب هذه"]]);
studioUiTranslations.push(...[["Sahneler / Timeline","Scenes / Timeline","Szenen / Zeitleiste","Escenas / Cronología","Scènes / Chronologie","المشاهد / المخطط الزمني"],["0 klip","0 clips","0 Clips","0 clips","0 clips","٠ مقاطع"],["0 çıktı","0 outputs","0 Ausgaben","0 resultados","0 résultats","٠ نتائج"],["Süre henüz yok","Duration not available","Dauer nicht verfügbar","Duración no disponible","Durée indisponible","المدة غير متاحة"],["Henüz medya veya varyasyon yok. Sahte çıktı gösterilmez.","No media or variants yet. No simulated results are shown.","Noch keine Medien oder Varianten.","Aún no hay medios ni variantes.","Pas encore de médias ou de variantes.","لا توجد وسائط أو نسخ بعد"],["Asistanı odakla","Focus assistant","Assistent fokussieren","Ir al asistente","Afficher l'assistant","الانتقال إلى المساعد"],["Metin düzenleme henüz bağlı değil.","Text editing is not available yet.","Textbearbeitung noch nicht verfügbar.","La edición de texto aún no está disponible.","Modification du texte non disponible.","تحرير النص غير متاح"],["Katman düzenleme henüz bağlı değil.","Layer editing is not available yet.","Ebenenbearbeitung noch nicht verfügbar.","La edición de capas aún no está disponible.","Modification des calques indisponible.","تحرير الطبقات غير متاح"],["Görsel düzenleme henüz bağlı değil.","Image editing is not available yet.","Bildbearbeitung noch nicht verfügbar.","La edición de imágenes aún no está disponible.","Retouche d'image indisponible.","تحرير الصورة غير متاح"],["Referans dosyası seç","Choose reference file","Referenzdatei auswählen","Elegir archivo de referencia","Choisir un fichier de référence","اختر ملفًا مرجعيًا"],["16:9 önizleme · Video çıktısı yok","16:9 preview · No rendered video","16:9-Vorschau · Kein Video","Vista previa 16:9 · Sin vídeo","Aperçu 16:9 · Aucune vidéo","معاينة ١٦:٩ · لا يوجد فيديو"],["Karakter Canvas · Kimlik ve poz referansları","Character Canvas · Identity and poses","Charakter-Canvas · Identität und Posen","Lienzo de personaje · Identidad y poses","Canvas personnage · Identité et poses","لوحة الشخصية · الهوية والوضعيات"],["Görsel Canvas · Henüz varyasyon yok","Image Canvas · No variants yet","Bild-Canvas · Noch keine Varianten","Lienzo de imagen · Sin variantes","Canvas image · Aucune variante","لوحة الصورة · لا توجد نسخ"],["AI Character · Referanslar ve tutarlılık","AI Character · References and consistency","KI-Charakter · Referenzen und Konsistenz","Personaje IA · Referencias y coherencia","Personnage IA · Références et cohérence","شخصية AI · المراجع والاتساق"],["Henüz referans yok","No references yet","Noch keine Referenzen","Sin referencias todavía","Aucune référence","لا توجد مراجع"],["Henüz görsel veya varyasyon yok. Katman düzenleme bağlı değil.","No images or variants yet. Layer editing is unavailable.","Noch keine Bilder oder Varianten. Ebenenbearbeitung nicht verfügbar.","Sin imágenes ni variantes. La edición de capas no está disponible.","Aucune image ni variante. L'édition des calques est indisponible.","لا توجد صور أو نسخ. تحرير الطبقات غير متاح"],["Henüz doğrulanmış bir Website kaynağı veya sayfa yok. Sayfa üretilmedi.","No verified website source or pages yet.","Noch keine verifizierten Website-Dateien oder Seiten.","Aún no hay archivos ni páginas web verificados.","Aucune page ni source web vérifiée.","لا يوجد مصدر موقع أو صفحات تم التحقق منها"],["Henüz video veya ses klibi yok. Kaynak içe aktarma, klip ekleme ve düzenleme araçları bağlı değil.","No video or audio clips yet. Import and editing are unavailable.","Noch keine Video- oder Audioclips. Import und Bearbeitung sind nicht verfügbar.","Sin clips de vídeo ni audio. Importación y edición no disponibles.","Aucun clip vidéo ou audio. Import et montage indisponibles.","لا توجد مقاطع فيديو أو صوت. الاستيراد والتحرير غير متاحين"],["Henüz üretilmiş varyasyon yok. Örnek görsel veya video gösterilmez.","No generated variants yet. Sample media is not shown.","Noch keine Varianten. Keine Beispielmedien.","Sin variantes generadas. No se muestran ejemplos.","Aucune variante générée. Aucun média fictif.","لا توجد نسخ منتجة. لا تظهر عينات وهمية"],["Proje bilgileri","Project details","Projektdetails","Detalles del proyecto","Détails du projet","تفاصيل المشروع"],["Proje bilgileri henüz oluşturulmadı. Asistanla konuşarak brief hazırlayabilirsin.","No project details yet. Describe your brief to the assistant.","Noch keine Projektdaten. Beschreibe dein Projekt.","Aún no hay detalles. Describe tu idea al asistente.","Pas de détails du projet. Décrivez votre brief.","لا توجد تفاصيل بعد. صف فكرتك للمساعد"],["Bu alan brief bilgisidir; üretilmiş çıktı veya üretim onayı değildir.","This is brief information, not a generated output or approval.","Dies sind Briefing-Daten, keine Produktion.","Son datos del brief, no una producción aprobada.","Il s'agit du brief, pas d'un résultat produit.","هذه معلومات الموجز وليست إنتاجًا أو موافقة"],["Bu düzenleme işlevi henüz bağlı değil.","This editing feature is not available yet.","Diese Bearbeitungsfunktion ist noch nicht verfügbar.","Esta función de edición aún no está disponible.","Cette fonction d'édition n'est pas disponible.","وظيفة التحرير هذه غير متاحة"],["Bu işlev henüz bağlı değil.","This feature is not available yet.","Diese Funktion ist noch nicht verfügbar.","Esta función aún no está disponible.","Cette fonctionnalité n'est pas disponible.","هذه الوظيفة غير متاحة"],["Bu düzenleme aracı henüz bağlı değil; üretim veya kredi işlemi yapılmaz.","This editing tool is unavailable; no production or credits are used.","Bearbeitung nicht verfügbar; keine Credits.","Herramienta no disponible; sin cargos.","Outil indisponible ; aucun crédit débité.","الأداة غير متاحة ولا يتم خصم رصيد"],["Sahneyi düzenle","Edit scene","Szene bearbeiten","Editar escena","Modifier la scène","تحرير المشهد"],["Sayfayı düzenle","Edit page","Seite bearbeiten","Editar página","Modifier la page","تحرير الصفحة"],["Yeniden boyutlandır","Resize","Größe ändern","Cambiar tamaño","Redimensionner","تغيير الحجم"],["Düzenle","Edit","Bearbeiten","Editar","Modifier","تحرير"],["İşaretle","Mark","Markieren","Marcar","Marquer","تحديد"],["Timeline görünümü","Timeline view","Zeitleistenansicht","Ver cronología","Afficher la chronologie","عرض المخطط الزمني"],["Varyasyon oluştur","Generate variation","Variante erzeugen","Crear variante","Créer une variante","إنشاء نسخة"],["Henüz görüntülenebilir çıktı yok","No preview available yet","Noch keine Vorschau verfügbar","Aún no hay vista previa","Aucun aperçu disponible","لا توجد معاينة بعد"],["İşaretle","Mark","Markieren","Marcar","Marquer","تحديد"],["Not selected","Not selected","Nicht ausgewählt","No seleccionado","Non sélectionné","لم يتم الاختيار"],["Scenes / Timeline","Scenes / Timeline","Szenen / Zeitleiste","Escenas / Cronología","Scènes / Chronologie","المشاهد / المخطط الزمني"],["Versions & revisions","Versions & revisions","Versionen und Änderungen","Versiones y revisiones","Versions et révisions","الإصدارات والتعديلات"],["Edit content","Edit content","Inhalt bearbeiten","Editar contenido","Modifier le contenu","تحرير المحتوى"],["Download ZIP","Download ZIP","ZIP herunterladen","Descargar ZIP","Télécharger ZIP","تنزيل ZIP"],["Saved video outputs","Saved video outputs","Gespeicherte Videos","Vídeos guardados","Vidéos enregistrées","مقاطع الفيديو المحفوظة"],["Video production plan","Video production plan","Video-Produktionsplan","Plan de producción de vídeo","Plan de production vidéo","خطة إنتاج الفيديو"],["Video model","Video model","Videomodell","Modelo de vídeo","Modèle vidéo","نموذج الفيديو"],["Duration","Duration","Dauer","Duración","Durée","المدة"],["Aspect ratio","Aspect ratio","Seitenverhältnis","Relación de aspecto","Format d'image","نسبة العرض إلى الارتفاع"],["Quality","Quality","Qualität","Calidad","Qualité","الجودة"],["Saved output","Saved output","Gespeicherte Ausgabe","Resultado guardado","Sortie enregistrée","نتيجة محفوظة"],["Scenes / clips","Scenes / clips","Szenen / Clips","Escenas / clips","Scènes / clips","المشاهد / المقاطع"],["Open scenes","Open scenes","Szenen öffnen","Abrir escenas","Ouvrir les scènes","افتح المشاهد"],["Review plan","Review plan","Plan prüfen","Revisar plan","Vérifier le plan","راجع الخطة"],["Not specified","Not specified","Nicht angegeben","No especificado","Non précisé","غير محدد"]]);
const studioCategoryTr={"website":"Web sitesi","saas":"SaaS","mobile_app":"Mobil uygulama","admin_project":"Yönetim paneli","video":"Yapay zekâ videosu","talking_video":"Konuşan video","documentary":"Belgesel","animation":"Animasyon","music_video":"Müzik klibi","drama":"Dizi / kısa film","cinematic_video":"Sinematik video","video_clipping":"Video klip oluşturma","video_tools":"Video araçları","campaign":"Reklam kampanyası","ad_score_checker":"Reklam performans analizi","campaign_calendar":"Kampanya takvimi","ai_agent":"Yapay zekâ asistanı","localization":"Global yerelleştirme","cultural_localization":"Kültürel yerelleştirme","live_sales_agent":"Canlı satış asistanı","avatar":"Avatar","lip_sync":"Dudak senkronizasyonu","voice_clone":"Ses klonlama","visual_clone":"Görsel stil aktarımı","image":"Görsel oluşturma","brand_kit":"Marka kiti","document_pack":"Belge paketi","anime_short_film":"Anime kısa film","animal_video":"Hayvan videosu","nature_video":"Doğa videosu","planet_space_video":"Uzay videosu","drone_video":"Drone tarzı video","stickman_animation":"Çöp adam animasyonu","studio":"Film ve dizi stüdyosu","crelavo_academy":"Crelavo Akademi","community_showcase":"Topluluk galerisi","virtual_model_studio":"Sanal karakter stüdyosu"},studioGroupTr={"build":"Web ve uygulama","media":"Medya oluşturma","marketing":"Pazarlama ve büyüme","avatar_voice":"Avatar ve ses","brand":"Marka ve dosyalar","special_video":"Özel video"},studioSectorTr={"beauty":"Güzellik","fashion":"Moda","skincare":"Cilt bakımı","technology":"Teknoloji","lifestyle":"Yaşam tarzı","travel":"Seyahat","luxury":"Lüks","corporate":"Kurumsal","business":"İş dünyası","family":"Aile","wellness":"Sağlıklı yaşam","home":"Ev","UGC":"Kullanıcı içerikleri","education":"Eğitim","modest fashion":"Tesettür modası","fitness":"Fitness","real estate":"Emlak","finance":"Finans","food":"Gıda","health":"Sağlık","toys":"Oyuncaklar"},studioTrLabels={"Canvas":"Çalışma alanı","Create":"Oluştur","＋ Create":"＋ Oluştur","Enhance":"Geliştir","Upscale":"Çözünürlüğü artır","Translate":"Çevir","Export":"Dışa aktar","Brief & Plan":"Proje özeti ve plan","Assistant":"Asistan","Crelavo AI Assistant":"Crelavo Yapay Zekâ Asistanı","AI Studio":"Yapay Zekâ Stüdyosu","✦ AI Studio":"✦ Yapay Zekâ Stüdyosu","Not selected":"Seçilmedi","Scenes / Timeline":"Sahneler / zaman çizelgesi","Duration":"Süre","Aspect ratio":"En-boy oranı","Quality":"Kalite","Saved output":"Kayıtlı çıktı","Not specified":"Belirtilmedi","Versions & revisions":"Sürümler ve düzenlemeler","Edit content":"İçeriği düzenle","Open scenes":"Sahneleri aç","Review plan":"Planı incele","Video production plan":"Video üretim planı","Video model":"Video modeli","Scenes / clips":"Sahneler / klipler","Character library":"Karakter kütüphanesi","Saved video outputs":"Kayıtlı video çıktıları","Production Credits":"Üretim kredisi","Assistant Credits":"Asistan kredisi","Real conversation":"Gerçek sohbet"};
const studioZhLabels={"Create, edit and produce":"创建、编辑与制作","AI Studio":"AI 工作室","✦ AI Studio":"✦ AI 工作室","＋ Create":"＋ 创建","Create":"创建","Edit":"编辑","Enhance":"增强","Upscale":"提升分辨率","Translate":"翻译","Export":"导出","Categories":"分类","Canvas":"画布","Assistant":"助手","Crelavo AI Assistant":"Crelavo AI 助手","Your creative partner":"您的创意伙伴","Brief & Plan":"简报与计划","References":"参考素材","Chat projects":"对话项目","Saved chats":"已保存的对话","New project":"新建项目","One workspace for all your projects.":"所有项目共用一个工作空间。","Production is not enabled for all tools.":"部分工具尚未启用制作。","No output yet":"暂无输出","Character library":"角色库","Character and pose preview":"角色和姿势预览","Crelavo Exclusive · Production settings":"Crelavo Exclusive · 制作设置","Crelavo characters with your choice of voice and location. This is a planning preview only; no generation.":"选择 Crelavo 角色、声音及场景。仅用于规划预览，不生成内容。","Choose character":"选择角色","Character":"角色","All":"全部","Adult":"成年人","Mature":"成熟角色","Child concepts (disabled)":"儿童概念（停用）","Character default voice (pending)":"角色默认声音（待准备）","Choose library voice":"选择声音库","My own recording":"我的录音","My authorized voice (clone)":"我授权的声音（克隆）","Studio":"摄影棚","Office":"办公室","Home":"家中","Street":"街道","Outdoors":"户外","Retail":"商店","Describe location":"描述场景","My location reference":"我的场景参考","Image / ad creative":"图片 / 广告素材","Video / video ad":"视频 / 视频广告","Live sales presenter":"直播销售主持人","Location description":"场景描述","Choose your recording":"选择录音","Choose your location image":"选择场景图片","Load my voice and location references":"加载我的声音与场景参考","Load Crelavo models":"加载 Crelavo 模型","Validate draft":"验证草稿","Voice source":"声音来源","Library voice":"声音库","Private voice reference":"私有声音参考","Private location reference":"私有场景参考","Location":"场景","Location detail":"场景详情","Format":"格式","Content type":"内容类型","Production brief":"制作简报","Product, ad message, motion or sales scenario":"产品、广告信息、动作或销售场景","Main portrait":"主肖像","Choose reference":"选择参考素材","Image unavailable":"图片无法加载","Choose a character":"选择角色","Permanent voice not assigned · audio preview unavailable":"尚未分配固定声音 · 无法试听","Voice profile awaiting review":"声音资料待审核","Select a character in Canvas. Voice, location and format are draft settings only.":"在画布中选择角色。声音、场景及格式仅为草稿设置。","Not specified":"未指定","Duration":"时长","Aspect ratio":"宽高比","Quality":"质量","Saved output":"已保存输出","Real conversation":"真实对话","Language":"语言"},studioCategoryZh={"website":"网站","saas":"SaaS","mobile_app":"移动应用","admin_project":"管理面板","video":"AI 视频","talking_video":"数字人讲解视频","documentary":"纪录片","animation":"动画","music_video":"音乐视频","drama":"短剧","cinematic_video":"电影风格视频","video_clipping":"视频剪辑","video_tools":"视频工具","campaign":"广告活动","ad_score_checker":"广告表现分析","campaign_calendar":"活动日历","ai_agent":"AI 助手","localization":"全球本地化","cultural_localization":"文化本地化","live_sales_agent":"直播销售助手","avatar":"数字人","lip_sync":"口型同步","voice_clone":"声音克隆","visual_clone":"视觉风格转换","image":"图片生成","brand_kit":"品牌套件","document_pack":"文档套件","anime_short_film":"动漫短片","drone_video":"无人机风格视频","stickman_animation":"火柴人动画","studio":"影视工作室","community_showcase":"社区作品","virtual_model_studio":"虚拟角色工作室"},studioGroupZh={"build":"网站与应用","media":"媒体制作","marketing":"营销与增长","avatar_voice":"数字人与声音","brand":"品牌与文件","special_video":"特殊视频"};
Object.assign(studioZhLabels,{"My projects":"我的项目","Website workspace":"网站工作区","Your website Canvas is empty":"网站画布为空","Describe your website to the assistant or open a saved project.":"向助手描述您想创建的网站，或打开已保存的项目。","Start with assistant":"与助手开始","Open project":"打开项目","Existing website · read only":"现有网站 · 只读","Website page":"网站页面","Desktop":"桌面端","Tablet":"平板电脑","Mobile":"移动端","Chat settings":"聊天设置","Conversation language":"对话语言","Workspace mode":"工作区模式","New chat project":"新建对话项目","Project context":"项目背景","Use defaults":"使用默认设置","Write a message…":"输入消息…","Send message ↗":"发送消息 ↗","＋ File":"＋ 文件","A chat response is not a generated file or website.":"聊天回复并非生成的文件或网站。","Website production plan":"网站制作计划","Create website":"创建网站","Canvas preview":"画布预览","Download ZIP":"下载 ZIP","Review plan in Canvas":"在画布中查看计划","Brief ready · review plan":"简报已就绪 · 查看计划","Describe your business and website":"描述您的业务及网站","Plan approved":"计划已批准","Preparing brief · add missing details":"正在准备简报 · 请补充信息","No reference selected. Selecting a file does not upload it or start production.":"未选择参考素材。选择文件不会上传或开始制作。","No pages":"暂无页面","No website output to preview":"暂无可预览的网站输出","Loading saved project and existing website files.":"正在加载已保存项目及现有网站文件。","No saved websites yet.":"暂无已保存的网站。","Saved project":"已保存的项目","Review current plan":"查看当前计划","Paid website production is not available yet.":"付费网站制作尚未开放。","The request failed. It was not retried automatically.":"请求失败，未自动重试。","Create Website Builder draft":"创建网站草稿","Website production review":"网站制作审核","Review and approve":"查看并批准","Status:":"状态：","Package:":"套餐：","Cost:":"费用：","Website project":"网站项目","Website preview · Verified source · Read-only":"网站预览 · 已验证来源 · 只读","Pages / Device / Design":"页面 / 设备 / 设计","Refresh":"刷新","Edit design":"编辑设计","Revision":"修订","Export source":"导出源文件","Save":"保存","Edit page":"编辑页面","Resize":"调整尺寸","Pages & Responsive Preview":"页面与响应式预览","Live chat":"实时对话","Describe your project to get started.":"描述您的项目以开始。","Tell us about your business and website":"介绍您的业务及所需网站","Create project":"创建项目","Saved website projects":"已保存的网站项目","No saved websites.":"暂无已保存的网站。","Website draft and selected package saved.":"网站草稿及所选套餐已保存。","Production has not started. No credits spent.":"尚未开始制作，未扣除点数。","No plan yet":"暂无计划","Production disabled":"制作已停用","Gathering requirements":"正在收集需求","Brief version":"简报版本","Category plan · Draft":"分类计划 · 草稿","Draft chat · No production or credit charge":"对话草稿 · 未制作或扣费","Website creation, preview, revisions and ZIP":"网站创建、预览、修订与 ZIP 下载","This chat stays in this browser tab and does not start paid production.":"此对话保留在当前浏览器标签页，不会启动付费制作。","Scenes / Timeline":"场景 / 时间轴","0 clips":"0 个片段","0 outputs":"0 个输出","Duration not available":"暂无时长","No media or variants yet. No simulated results are shown.":"暂无媒体或变体，不显示模拟结果。","Focus assistant":"聚焦助手","Text editing is not available yet.":"文本编辑尚不可用。","Layer editing is not available yet.":"图层编辑尚不可用。","Image editing is not available yet.":"图片编辑尚不可用。","Choose reference file":"选择参考文件","16:9 preview · No rendered video":"16:9 预览 · 暂无渲染视频","Character Canvas · Identity and poses":"角色画布 · 身份与姿势","Image Canvas · No variants yet":"图片画布 · 暂无变体","AI Character · References and consistency":"AI 角色 · 参考素材与一致性","No references yet":"暂无参考素材","No images or variants yet. Layer editing is unavailable.":"暂无图片或变体，图层编辑不可用。","No verified website source or pages yet.":"暂无已验证的网站源文件或页面。","No video or audio clips yet. Import and editing are unavailable.":"暂无视频或音频片段，导入与编辑不可用。","No generated variants yet. Sample media is not shown.":"暂无生成的变体，不显示示例媒体。","Project details":"项目详情","No project details yet. Describe your brief to the assistant.":"暂无项目详情，请向助手描述需求。","This is brief information, not a generated output or approval.":"这是简报信息，并非生成结果或制作批准。","This editing feature is not available yet.":"此编辑功能尚不可用。","This feature is not available yet.":"此功能尚不可用。","This editing tool is unavailable; no production or credits are used.":"此编辑工具不可用，不会制作或扣除点数。","Edit scene":"编辑场景","Mark":"标记","Timeline view":"时间轴视图","Generate variation":"生成变体","No preview available yet":"暂无预览","Not selected":"未选择","Versions & revisions":"版本与修订","Edit content":"编辑内容","Saved video outputs":"已保存的视频输出","Video production plan":"视频制作计划","Video model":"视频模型","Scenes / clips":"场景 / 片段","Open scenes":"打开场景","Review plan":"查看计划","Open video model and credit quote":"打开视频模型及点数报价","Open video editor":"打开视频编辑器","Open avatar / voice quote":"打开数字人 / 声音报价","Open AI image quote":"打开 AI 图片报价","Open local image editor":"打开本地图片编辑器","Shared short-scene generation, not a full film, song or documentary; server quote and explicit approval required.":"共享短场景生成，不是完整电影、歌曲或纪录片；需要服务器报价和明确批准。","Import a source; editing and delivery options are verified in the editor.":"导入源文件；在编辑器内验证编辑及交付选项。","One output with owned, authorized references; server model, credit quote and explicit approval required.":"使用自有或已获授权的参考素材生成一个输出；需要服务器模型、点数报价和明确批准。","One FLUX image, 1024×1024 PNG; server quote and explicit approval required.":"一张 FLUX 图片，1024×1024 PNG；需要服务器报价及明确批准。","Local crop, rotation and PNG export. Not AI generation.":"本地裁剪、旋转及 PNG 导出，并非 AI 生成。","This category supports planning; direct production is not verified.":"此分类支持规划，直接制作尚未验证。","Unsaved conversation draft":"未保存的对话草稿","Retry save":"重新保存","Save separate copy":"保存独立副本","Check credit quote":"查询点数报价","Reserve 100 credits and queue":"预留 100 点数并加入队列","Image history":"图片历史记录","Cancel":"取消","Cancel reservation?":"取消点数预留？","Cancellation unconfirmed.":"取消尚未确认。","Download PNG":"下载 PNG","Delivery unconfirmed.":"交付尚未确认。","History unavailable.":"历史记录不可用。","Image generation is not enabled.":"图片生成尚未启用。","Quote unconfirmed.":"报价尚未确认。","Brand name":"品牌名称","Tagline":"品牌标语","Product / service":"产品 / 服务","Audience":"目标受众","Ad headline":"广告标题","Main benefit":"主要卖点","Call to action":"行动号召","Primary":"主色","Secondary":"辅助色","Accent":"强调色","Circle":"圆形","Diamond":"菱形","Square":"正方形","Select paid FLUX image":"选择已付费的 FLUX 图片","Select paid video":"选择已付费的视频","Load my media":"加载我的媒体","Get package quote":"获取套餐报价","Approve and create ZIP":"批准并创建 ZIP","Package history":"套餐历史记录","Choose image":"选择图片","Choose video":"选择视频","Media unavailable.":"媒体不可用。","ZIP unconfirmed.":"ZIP 交付尚未确认。","Package not enabled yet.":"套餐尚未启用。","Check fields and existing media selection.":"请检查字段及已选媒体。","Brand Kit · ZIP":"品牌套件 · ZIP","Campaign Starter · ZIP":"广告活动入门套件 · ZIP","Script":"脚本","Motion and expression (optional)":"动作与表情（可选）","Select authorized voice reference":"选择已授权的声音参考","Select authorized character image":"选择已授权的角色图片","I own or have explicit permission for these references and consent to transfer to the stated AI provider.":"我拥有这些参考素材或已取得明确授权，并同意将其传输给指定 AI 服务商。","Load private references":"加载私有参考素材","Approve and queue":"批准并加入队列","Production history":"制作历史记录","Choose audio":"选择音频","References unavailable.":"参考素材不可用。","Download":"下载","Generation not enabled yet.":"生成尚未启用。","Check script, references and consent.":"请检查脚本、参考素材及授权。","Avatar and voice production":"数字人与声音制作","Age group":"年龄组","Loading characters…":"正在加载角色…","Catalog unavailable.":"角色目录不可用。","Private references unavailable.":"私有参考素材不可用。","Draft verification failed. Check the brief, account wallet and authorized references.":"草稿验证失败，请检查简报、账户余额及已授权的参考素材。","Reusable character profile":"可重复使用的角色档案","Character name":"角色名称","Save reference profile":"保存参考档案","Load profile":"加载档案","Delete profile":"删除档案","Profile or reference permission could not be verified.":"无法验证档案或参考素材授权。","Profile saved to your account.":"档案已保存至您的账户。","Account profile loaded. Confirm permission before new generation.":"已加载账户档案。开始新的生成前请确认授权。","Account profile deleted. Reference files were not deleted.":"账户档案已删除，参考文件未删除。","Persistent Influencer — training references":"固定虚拟网红 — 训练参考素材","Training model name":"训练模型名称","Original fictional adult":"原创虚构成年角色","My own adult images":"我的成年照片","Consenting adult":"已同意授权的成年人","Load portrait references":"加载肖像参考素材","Prepare ten portraits":"准备十张肖像","Refresh training draft":"刷新训练草稿","Delete training draft":"删除训练草稿","Train model · 1000 credits":"训练模型 · 1000 点数","Generate portrait · 100 credits":"生成肖像 · 100 点数","New portrait scene":"新肖像场景","Download portrait":"下载肖像","No saved draft.":"暂无已保存的草稿。","Training draft deleted.":"训练草稿已删除。","Independent avatar and model tools":"独立数字人与模型工具","These tools are independent of the selected Crelavo Exclusive character.":"这些工具独立于所选的 Crelavo Exclusive 角色。","One original song · MP3 · 44.1 kHz · lyrics and style. Video is separate.":"一首原创歌曲 · MP3 · 44.1 kHz · 歌词与风格。视频单独制作。","Music style and mood (10–300 characters)":"音乐风格与情绪（10–300 字符）","Original lyrics (10–1000 characters)":"原创歌词（10–1000 字符）","Reserve 350 credits and queue":"预留 350 点数并加入队列","Song history":"歌曲历史记录","Download MP3":"下载 MP3","Music generation is not enabled.":"音乐生成尚未启用。","Provider":"服务商","Combine paid scenes, avatar, music and narration in editor":"在编辑器内组合已付费场景、数字人、音乐与旁白","MAGI-2 · Server credit quote":"MAGI-2 · 服务器点数报价","Video description":"视频描述","Optional: choose an MP3/WAV voice reference from the library.":"可选：从素材库选择 MP3/WAV 声音参考。","This only checks price and balance. No credits are reserved.":"仅检查价格及余额，不预留点数。","Reserve 600 credits and queue generation":"预留 600 点数并加入生成队列","Refresh production history":"刷新制作历史","No production yet.":"暂无制作记录。","Queued / review":"排队中 / 审核中","Completed":"已完成","Cancelled":"已取消","Refunded":"已退款","Cancel reservation":"取消点数预留","Cancel this reservation?":"取消此次点数预留？","Cancellation unconfirmed. Check history.":"取消尚未确认，请检查历史记录。","Download MP4":"下载 MP4","Open in editor":"在编辑器内打开","History unavailable. Refresh to retry.":"历史记录不可用，请刷新重试。","Generation queued.":"生成任务已加入队列。","Request a new quote for the updated settings.":"请为更新后的设置获取新报价。","Enter a video description.":"请输入视频描述。","Checking server tariff…":"正在检查服务器费率…","Balance sufficient.":"余额充足。","Balance unconfirmed.":"余额尚未确认。","No production started.":"尚未开始制作。","Paid generation access not yet verified.":"付费生成权限尚未验证。","Quote unavailable. No credits charged.":"报价不可用，未扣除点数。","Check Wan credit quote":"查询 Wan 点数报价","Confirm and generate":"确认并生成","Wan production history":"Wan 制作历史记录","Wan customer generation is not enabled.":"Wan 客户生成尚未启用。","Check Runway credit quote":"查询 Runway 点数报价","Runway production history":"Runway 制作历史记录","Choose an image from the reference library (optional).":"从参考素材库选择图片（可选）。","Runway customer generation is not enabled.":"Runway 客户生成尚未启用。","Multi-scene assembly plan and revision":"多场景组合计划与修订","One scene per line: location, character, motion, camera…":"每行一个场景：地点、角色、动作、镜头…","Shared continuity notes":"共享连续性说明","Scene model":"场景模型","Scene aspect":"场景宽高比","Calculate / revise scene plan":"计算 / 修订场景计划","Clear draft":"清除草稿","Plan changed; recalculate.":"计划已更改，请重新计算。","Draft cleared.":"草稿已清除。","Enter 1–30 scenes within the prompt limit.":"请输入 1–30 个符合提示词长度限制的场景。","Load scene into model":"将场景加载至模型","Sequential automatic scene production":"按顺序自动制作场景","First scene number":"起始场景编号","Last scene number":"结束场景编号","Approve range and generate in order":"批准范围并按顺序生成","Stop subsequent scenes":"停止后续场景","Open assembly editor":"打开组合编辑器","No further scenes will start. Check history for the submitted job.":"不会启动后续场景，请在历史记录中查看已提交任务。","Enter a valid scene range.":"请输入有效的场景范围。","Invalid scene prompt or model.":"场景提示词或模型无效。","Background scene production on server":"服务器后台场景制作","Submit selected range to server":"将所选范围提交至服务器","Refresh server history":"刷新服务器历史记录","Assemble one MP4 when complete (preserve native audio)":"完成后组合为一个 MP4（保留原生音频）","Download assembled MP4":"下载组合后的 MP4","Server queue available.":"服务器队列可用。","Server production not enabled.":"服务器制作尚未启用。","Check existing production history before starting another batch.":"开始新批次前，请检查现有制作历史。","Download MP4 file":"下载 MP4 文件","MP4 delivery could not be verified.":"无法验证 MP4 交付。","Paid generation requires server access, a verified price and explicit approval.":"付费生成需要服务器权限、已验证的价格及明确批准。","Elements · Reference Library":"元素 · 参考素材库","Private cloud reference library":"私有云端参考素材库","Reference name":"参考素材名称","Appearance and consistency notes":"外观与一致性说明","I have permission to use this face or voice":"我已获准使用此面孔或声音","Save reference":"保存参考素材","Reference type":"参考素材类型","Description / consistency notes":"描述 / 一致性说明","Image, video or audio file":"图片、视频或音频文件","No references saved yet":"暂无已保存的参考素材","Delete":"删除","Delete this reference?":"删除此参考素材？","Local storage unavailable. Check your browser storage settings.":"本地存储不可用，请检查浏览器存储设置。","Reference saved in this browser.":"参考素材已保存至此浏览器。","These are project requirements, not produced artifacts.":"这些是项目需求，并非制作结果。","Category expertise":"分类专业知识","Proposed outputs":"建议输出","Quality checks":"质量检查","Create draft plan":"创建计划草稿","Rebuild plan":"重新生成计划","Approve this version (Mock)":"批准此版本（模拟）","Revoke Mock approval":"撤销模拟批准","Plan revision instructions…":"计划修订说明…","Update with revision notes":"根据修订说明更新","Detach reference":"移除参考素材","Private reference could not be verified. Check the library.":"无法验证私有参考素材，请检查素材库。","This tab has an unsaved conversation. Your draft is preserved.":"此标签页有未保存的对话，草稿已保留。","Saved chat unavailable; this tab retains the draft.":"已保存的对话不可用，此标签页保留草稿。","Save unconfirmed. Draft retained; save a separate copy if necessary.":"保存尚未确认，草稿已保留；必要时请另存副本。"});
const studioCategoryLabel=c=>language==='tr'?(studioCategoryTr[c.id]||c.label):language==='zh'?(studioCategoryZh[c.id]||c.label):c.label;
const studioCountryLabel=code=>{try{return new Intl.DisplayNames([language],{type:'region'}).of(code)||code}catch{return code}};
const studioSectorZh={beauty:'美容',fashion:'时尚',skincare:'护肤',technology:'科技',lifestyle:'生活方式',travel:'旅行',luxury:'奢侈品',corporate:'企业',business:'商业',family:'家庭',wellness:'健康生活',home:'家居',UGC:'用户生成内容',education:'教育','modest fashion':'端庄时尚',fitness:'健身','real estate':'房地产',finance:'金融',food:'食品',health:'健康',toys:'玩具'};
const studioSectorLabel=name=>language==='tr'?(studioSectorTr[name]||name):language==='zh'?(studioSectorZh[name]||name):name;
studioUiTranslations.push(...[["Önizleme","Preview","Vorschau","Vista previa","Aperçu","معاينة"],["Sayfalar","Pages","Seiten","Páginas","Pages","الصفحات"],["Varlıklar","Assets","Medien","Recursos","Ressources","الأصول"],["Sürümler","Versions","Versionen","Versiones","Versions","الإصدارات"],["Ayrıntılar","Details","Details","Detalles","Détails","التفاصيل"],["Proje ayrıntıları","Project details","Projektdetails","Detalles del proyecto","Détails du projet","تفاصيل المشروع"],["Aç","Open","Öffnen","Abrir","Ouvrir","فتح"],["Medya kütüphanesi","Media Library","Medienbibliothek","Biblioteca multimedia","Médiathèque","مكتبة الوسائط"]]);Object.assign(studioZhLabels,{"Preview":"预览","Pages":"页面","Assets":"素材","Versions":"版本","Details":"详情","Open":"打开","Media Library":"媒体库"});
studioUiTranslations.unshift(...[["Web sitesi önizlemesi","Website Preview","Website-Vorschau","Vista previa del sitio","Aperçu du site","معاينة الموقع"],["Sayfaları düzenle","Edit pages","Seiten bearbeiten","Editar páginas","Modifier les pages","تحرير الصفحات"],["Duyarlı tasarım önizlemesi","Responsive preview","Responsive Vorschau","Vista previa adaptable","Aperçu adaptatif","معاينة متجاوبة"],["Cihaz önizlemesi","Device preview","Gerätevorschau","Vista previa del dispositivo","Aperçu sur appareil","معاينة الجهاز"],["Platform önizlemesi","Platform preview","Plattformvorschau","Vista previa de plataforma","Aperçu de la plateforme","معاينة المنصة"],["Kanıtları incele","Review evidence","Nachweise prüfen","Revisar evidencias","Vérifier les preuves","مراجعة الأدلة"],["Dili incele","Review language","Sprache prüfen","Revisar idioma","Vérifier la langue","مراجعة اللغة"],["Görevleri incele","Review tasks","Aufgaben prüfen","Revisar tareas","Vérifier les tâches","مراجعة المهام"],["Senaryoyu incele","Review script","Skript prüfen","Revisar guion","Vérifier le script","مراجعة النص"],["Web sitesi çalışma alanı","Website workspace","Website-Arbeitsbereich","Espacio web","Espace de site web","مساحة عمل الموقع"],["Web sitesi önizlemesi · Doğrulanmış kaynak, salt okunur","Website preview · Verified source · Read-only","Website-Vorschau · Verifizierte Quelle · Nur lesen","Vista previa · Fuente verificada · Solo lectura","Aperçu du site · Source vérifiée · Lecture seule","معاينة الموقع · مصدر موثّق · للقراءة فقط"]]);
Object.assign(studioZhLabels,{"Website Preview":"网站预览","Edit pages":"编辑多个页面","Responsive preview":"响应式预览","Device preview":"设备预览","Platform preview":"平台预览","Review evidence":"审核证据","Review language":"审核语言","Review tasks":"审核任务","Review script":"审核脚本","Website workspace":"网站工作区","Website preview · Verified source · Read-only":"网站预览 · 已验证来源 · 只读"});
Object.assign(studioTrLabels,{"Website Preview":"Web sitesi önizlemesi","Edit pages":"Sayfaları düzenle","Responsive preview":"Duyarlı tasarım önizlemesi","Device preview":"Cihaz önizlemesi","Platform preview":"Platform önizlemesi","Review evidence":"Kanıtları incele","Review language":"Dili incele","Review tasks":"Görevleri incele","Review script":"Senaryoyu incele","Website workspace":"Web sitesi çalışma alanı","Website preview · Verified source · Read-only":"Web sitesi önizlemesi · Doğrulanmış kaynak, salt okunur"});
studioUiTranslations.unshift(...[["Varyasyonlar","Variations","Varianten","Variaciones","Variations","البدائل"],["Varyasyonlar (0)","Variations (0)","Varianten (0)","Variaciones (0)","Variations (0)","البدائل (0)"],["Karakter referansları ve tutarlılık","Character References & Consistency","Charakterreferenzen und Konsistenz","Referencias y coherencia del personaje","Références et cohérence du personnage","مراجع الشخصية واتساقها"],["Kimlik","Identity","Identität","Identidad","Identité","الهوية"],["Yüz referansları","Face references","Gesichtsreferenzen","Referencias faciales","Références du visage","مراجع الوجه"],["Kıyafet","Outfit","Outfit","Vestuario","Tenue","الملابس"],["Poz","Pose","Pose","Pose","Pose","الوضعية"],["Tutarlılık notları","Consistency notes","Konsistenzhinweise","Notas de coherencia","Notes de cohérence","ملاحظات الاتساق"],["Karakter oluştur","Create character","Charakter erstellen","Crear personaje","Créer un personnage","إنشاء شخصية"],["Referans kimlik","Reference identity","Referenzidentität","Identidad de referencia","Identité de référence","هوية مرجعية"],["Poz seçenekleri","Pose options","Posenoptionen","Opciones de pose","Options de pose","خيارات الوضعية"],["Varyasyonlar · 0 çıktı","Variations · 0 outputs","Varianten · 0 Ausgaben","Variaciones · 0 resultados","Variations · 0 résultats","البدائل · ٠ نتائج"]]);
Object.assign(studioZhLabels,{"Variations":"变体","Variations (0)":"变体（0）","Character References & Consistency":"角色参考与一致性","Identity":"身份","Face references":"面部参考","Outfit":"服装","Pose":"姿势","Consistency notes":"一致性备注","Create character":"创建角色","Reference identity":"参考身份","Pose options":"姿势选项","Variations · 0 outputs":"变体 · 0 个输出"});
Object.assign(studioTrLabels,{"Variations":"Varyasyonlar","Variations (0)":"Varyasyonlar (0)","Character References & Consistency":"Karakter referansları ve tutarlılık","Identity":"Kimlik","Face references":"Yüz referansları","Outfit":"Kıyafet","Pose":"Poz","Consistency notes":"Tutarlılık notları","Create character":"Karakter oluştur","Reference identity":"Referans kimlik","Pose options":"Poz seçenekleri","Variations · 0 outputs":"Varyasyonlar · 0 çıktı"});
studioUiTranslations.unshift(...[["Sanal karakter stüdyosu","Virtual Model Studio","Virtuelles Charakterstudio","Estudio de personajes virtuales","Studio de personnages virtuels","استوديو الشخصيات الافتراضية"],["Çalışma alanı","Canvas","Arbeitsfläche","Lienzo","Canevas","لوحة العمل"],["Karakter çalışma alanı · Kimlik ve poz referansları","Karakter Canvas · Kimlik ve poz referansları","Charakter-Arbeitsfläche · Identität und Posenreferenzen","Lienzo del personaje · Identidad y referencias de pose","Canevas du personnage · Identité et références de pose","لوحة الشخصية · الهوية ومراجع الوضعية"],["Görsel çalışma alanı · Henüz varyasyon yok","Görsel Canvas · Henüz varyasyon yok","Bild-Arbeitsfläche · Noch keine Varianten","Lienzo de imagen · Sin variaciones","Canevas image · Pas encore de variantes","لوحة الصورة · لا توجد بدائل بعد"],["Çalışma alanında aç","Open in Canvas","Auf Arbeitsfläche öffnen","Abrir en lienzo","Ouvrir dans le canevas","فتح في لوحة العمل"],["Çalışma alanı önizlemesi","Canvas preview","Arbeitsflächenvorschau","Vista previa del lienzo","Aperçu du canevas","معاينة لوحة العمل"],["Karakter ve poz önizlemesi","Character and pose preview","Charakter- und Posenvorschau","Vista previa de personaje y pose","Aperçu du personnage et de la pose","معاينة الشخصية والوضعية"]]);
Object.assign(studioZhLabels,{"Virtual Model Studio":"虚拟角色工作室","Canvas":"画布","Karakter Canvas · Kimlik ve poz referansları":"角色画布 · 身份及姿势参考","Görsel Canvas · Henüz varyasyon yok":"图片画布 · 暂无变体","Open in Canvas":"在画布中打开","Canvas preview":"画布预览","Character and pose preview":"角色和姿势预览"});
Object.assign(studioTrLabels,{"Virtual Model Studio":"Sanal karakter stüdyosu","Canvas":"Çalışma alanı","Karakter Canvas · Kimlik ve poz referansları":"Karakter çalışma alanı · Kimlik ve poz referansları","Görsel Canvas · Henüz varyasyon yok":"Görsel çalışma alanı · Henüz varyasyon yok","Open in Canvas":"Çalışma alanında aç","Canvas preview":"Çalışma alanı önizlemesi","Character and pose preview":"Karakter ve poz önizlemesi"});
const studioUiLookup=new Map();
for(const row of studioUiTranslations){
 for(const value of row){if(value&&!studioUiLookup.has(value))studioUiLookup.set(value,row)}
}
const localizedUi=value=>{
 if(typeof value!=='string')return value;
 if(language==='zh'){const en=Object.keys(studioTrLabels).find(k=>studioTrLabels[k]===value)||studioUiLookup.get(value)?.[1]||value;return studioZhLabels[en]||en;}
 if(language==='tr'&&studioTrLabels[value])return studioTrLabels[value];
 if(language==='en'){const en=Object.keys(studioTrLabels).find(k=>studioTrLabels[k]===value)||Object.keys(studioZhLabels).find(k=>studioZhLabels[k]===value);if(en)return en;}
 const chineseSource=Object.keys(studioZhLabels).find(k=>studioZhLabels[k]===value);
 const row=studioUiLookup.get(value)||studioUiLookup.get(chineseSource);
 return row?(row[({en:1,tr:0,de:2,es:3,fr:4,ar:5}[language]??1)]||row[1]):(chineseSource||value);
};
function updateStudioLanguage(){
 document.documentElement.lang=language;
 document.documentElement.dir=language==='ar'?'rtl':'ltr';
 for(const b of document.querySelectorAll('.category[data-category]')){const c=byId.get(b.dataset.category);if(c){const label=studioCategoryLabel(c),t=Array.from(b.childNodes).find(n=>n.nodeType===Node.TEXT_NODE);if(t)t.textContent=label;}}
 for(const g of document.querySelectorAll('.category-group[data-group]')){const c=config.groups.find(x=>x.id===g.dataset.group),t=Array.from(g.querySelector('summary')?.childNodes||[]).find(n=>n.nodeType===Node.TEXT_NODE);if(c&&t)t.textContent=language==='tr'?(studioGroupTr[c.id]||c.label):language==='zh'?(studioGroupZh[c.id]||c.label):c.label;}
 const selector=$('#studio-ui-language');if(selector){selector.value=language;selector.title=language==='zh'?'中文界面（部分工具及助手使用英语）':'Studio interface language';}
 const label=$('#studio-language-label');if(label){const nextLabel=({en:'Language',tr:'Dil',de:'Sprache',es:'Idioma',fr:'Langue',ar:'اللغة',zh:'语言'})[language]||'Language';if(label.textContent!==nextLabel)label.textContent=nextLabel;}
 const scan=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 let item;
 while((item=scan.nextNode())){
  const parentNode=item.parentElement;
  if(!parentNode||parentNode.closest('script,style,textarea,option,.message,[data-user-content="true"],#b2-context,#studio-ui-language'))continue;
  const original=item.textContent||'';
  const trimmed=original.trim();
  if(!trimmed)continue;
  const translated=localizedUi(trimmed);
  if(translated!==trimmed)item.textContent=original.replace(trimmed,translated);
 }
 for(const element of document.querySelectorAll('[title],[aria-label],[placeholder]')){
  if(element.closest('textarea,.message,[data-user-content="true"],#b2-context'))continue;
  for(const attr of ['title','aria-label','placeholder']){
   const value=element.getAttribute(attr);
   if(value){const next=localizedUi(value);if(next!==value)element.setAttribute(attr,next);}
  }
 }
 const composer=$('#prompt');if(composer)composer.placeholder=localizedUi('Bir mesaj yazın…');
}
function setStudioLanguage(next){
 if(!availableStudioLanguages.includes(next))return;
 language=next;
 try{const url=new URL(parent.location.href);url.searchParams.set('uiLang',next);parent.history.replaceState(parent.history.state,'',url)}catch(_error){}
 try{localStorage.setItem('clipora_language',next);parent.dispatchEvent(new Event('clipora-language-change'))}catch(_error){}
 updateStudioLanguage();
 draw();
}
const key=()=> 'crelavo-studio-b2:'+session?.userId+':'+mode+':'+current.id;
async function request(path,body){if(!session?.accessToken)throw Error(t(5));const r=await fetch(path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+session.accessToken,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,credentials:'include',redirect:'error',cache:'no-store'});if(!/application\/(?:[\w.-]+\+)?json/i.test(r.headers.get('content-type')||''))throw Error(t(14));const data=await r.json();if(!r.ok||data.ok===false)throw Error(t(14)+' ('+(data.code||data.error||r.status)+')');return data;}
const api=body=>request('/api/studio/conversation',{mode,categoryId:current.id,uiLanguage:language==='zh'?'en':language,...body});
const valueNames={service_business_website:"Hizmet işletmesi sitesi",corporate_website:"Kurumsal web sitesi",landing_page:"Tanıtım sayfası",portfolio_website:"Portfolyo sitesi",turkish:"Türkçe",english:"İngilizce",german:"Almanca",french:"Fransızca",spanish:"İspanyolca",arabic:"Arapça",preview_first:"Yalnızca önizleme",preview_source_files:"Önizleme ve kaynak dosyaları",prompt_to_video:"Metinden video",image_to_video:"Görselden video",voice_to_video:"Sesten video",instrumental_bgm:"Enstrümantal müzik",ai_voice_over:"Seslendirme",no_music:"Müziksiz","8_seconds":"8 saniye","15_seconds":"15 saniye","16x9":"16:9 yatay","9x16":"9:16 dikey","1x1":"1:1 kare"};
 const valueLabel=(id,value)=>Array.isArray(value)?value.join(", "):valueNames[value]||current.fields?.find(f=>f.id===id)?.options?.find(o=>o.id===value)?.label||value;
 const fieldNames={brief:"Proje fikri",business_name:"İşletme adı",site_type:"Site türü",language:"İçerik dili",stack:"Teslim biçimi",aspect:"En-boy oranı",duration:"Süre",sound:"Ses tercihi",input:"Başlangıç kaynağı"};
 const fieldLabel=id=>fieldNames[id]||(window.__studioB2?.requirements?.[current.id]||[]).find(f=>f.id===id)?.label||id.replace(/_/g,' ');
window.studioBriefPresentation={label:fieldLabel,value:valueLabel,openPlan:()=>showAux("brief")};
function remember(data){project=data.project;serverPlanning=data.planning&&project?{...data.planning,projectId:project.id,categoryId:project.categoryId}:null;mockState=data.mockState||'';if(project&&session){try{sessionStorage.setItem(key(),JSON.stringify({projectId:project.id,mockState}));}catch(_error){/* Storage can be unavailable in private or restricted browser contexts. */}}if(project){try{const url=new URL(parent.location.href);url.searchParams.set('chatProject',project.id);url.searchParams.set('category',current.id);parent.history.replaceState(null,'',url);}catch(_error){/* A restricted embed may deny parent navigation; keep the conversation usable. */}}draw(data.wallets);}
function categoryHandoff(){
 switch(current.id){
 case 'website':return 'website_builder';
 case 'video':case 'documentary':case 'animation':case 'music_video':case 'drama':case 'cinematic_video':case 'anime_short_film':case 'drone_video':case 'stickman_animation':case 'studio':return 'video_quote';
 case 'video_tools':case 'video_clipping':return 'video_editor';
 case 'image':case 'brand_kit':return 'image_quote';
 case 'campaign':return 'video_quote';
 case 'avatar':case 'talking_video':case 'voice_clone':case 'ai_agent':case 'virtual_model_studio':return 'spoken_quote';
 case 'visual_clone':return 'image_editor';
 default:return 'planning_only';
 }
}
function appendAssistantHandoff(card){
 if(!session||mode!=='real'||status?.isolatedPreview)return;
 const action=categoryHandoff(),tr=language==='tr';
 const options={
  video_quote:[tr?'Video model ve kredi teklifine geç':'Open video model and credit quote',tr?'Ortak kısa sahne üretimi. Tam film, şarkı veya belgesel değildir. Sunucu teklifi ve ayrıca açık onay gerekir.':'Shared short-scene generation, not a full film, song or documentary; server quote and explicit approval required.'],
  video_editor:[tr?'Video düzenleyiciyi aç':'Open video editor',tr?'Kaynağı içe aktarın; düzenleme ve teslimat seçenekleri editörde doğrulanır.':'Import a source; editing and delivery options are verified in the editor.'],
  spoken_quote:[tr?'Avatar / ses üretim teklifine geç':'Open avatar / voice quote',tr?'Sahip olduğunuz ve izinli referanslarla tek çıktı; model, kredi ve üretim onayı ayrı doğrulanır.':'One output with owned, authorized references; server model, credit quote and explicit approval required.'],
  image_quote:[tr?'AI görsel ve kredi teklifine geç':'Open AI image quote',tr?'FLUX tek görsel, 1024×1024 PNG. Sunucu teklifi ve açık onay gerekir.':'One FLUX image, 1024×1024 PNG; server quote and explicit approval required.'],
  image_editor:[tr?'Yerel görsel düzenleyiciyi aç':'Open local image editor',tr?'Yerel kırpma, döndürme ve PNG dışa aktarma. AI görsel üretimi değildir.':'Local crop, rotation and PNG export. Not AI generation.']
 };
 if(action==='image_editor'&&!['image','character','brand'].includes(current.kind))return;
 if(!options[action]){card.append(node('small',tr?'Bu kategoride sohbet planı var; doğrudan üretim bağlantısı henüz doğrulanmadı.':'This category supports planning; direct production is not verified.'));return;}
 const [label,detail]=options[action],button=node('button',label);button.type='button';button.disabled=busy;
 button.onclick=()=>{
  if(!session||mode!=='real'||categoryHandoff()!==action)return;
  if(action==='video_quote'){const panel=$('.studio-video-plan');if(panel){panel.scrollIntoView({block:'nearest'});panel.querySelector('textarea')?.focus();}}
  else if(action==='video_editor')openStudioVideoEditor();
  else if(action==='spoken_quote'){const panel=$('.studio-spoken-quote');if(panel){panel.scrollIntoView({block:'nearest'});panel.querySelector('textarea,select')?.focus();}}
  else if(action==='image_quote'){const panel=$('.studio-image-quote');if(panel){panel.scrollIntoView({block:'nearest'});panel.querySelector('textarea')?.focus();}}
  else if(action==='image_editor')openStudioImageEditor();
 };
 card.append(node('small',detail),button);
}
function planning(){if(project&&serverPlanning?.projectId===project.id&&serverPlanning.categoryId===current.id&&serverPlanning.briefRevision===project.snapshot.revision)return {revision:serverPlanning.briefRevision,missing:serverPlanning.missingFields.map(fieldId=>({fieldId})),state:serverPlanning.state,advanced:serverPlanning.advanced};const fields=project?.snapshot.fields||{},missing=(window.__studioB2?.requirements?.[current.id]||[]).filter(f=>f.required&&!Object.prototype.hasOwnProperty.call(fields,f.id));return {revision:project?.snapshot.revision||0,missing,state:missing.length?"collecting":"draft_ready"};} function draw(wallets){
 if(wallets)walletCache=wallets;if($('#advanced-open-plan'))$('#advanced-open-plan').disabled=busy||!project;
 $('#exclusive-character-canvas')?.remove();const messages=$('#messages');messages.replaceChildren();(project?.messages||[]).forEach(message=>{const item=node('div',message.content,'message'+(message.role==='user'?' user':''));item.dataset.userContent='true';item.dataset.b2Role=message.role;messages.appendChild(item)});
 if(!project?.messages.length)messages.appendChild(node('div',session?t(16):t(5),'message'));
 if(busy&&$('#prompt').value.trim()){const draft=node('div',$('#prompt').value.trim(),'message user');draft.dataset.b2Role='pending';draft.dataset.userContent='true';messages.append(draft,node('div',t(15),'message'));}
 if(uiError)messages.appendChild(node('div',uiError,'message error'));
 if(cloudCategoryMode()&&project?.cloudDirty){
  const recovery=node('section',undefined,'studio-chat-recovery');recovery.append(node('small',language==='tr'?'Kaydedilmemiş sohbet taslağı':'Unsaved conversation draft'));
  for(const [copy,label] of [[false,language==='tr'?'Tekrar kaydet':'Retry save'],[true,language==='tr'?'Ayrı kopya kaydet':'Save separate copy']]){
   const button=node('button',label);button.type='button';button.disabled=busy;button.onclick=()=>recoverCloudDraft(copy);recovery.append(button);
  }messages.append(recovery);
 }
 if(current.id==='website'&&mode==='real'&&session){
  const progress=node('section',null,'studio-website-progress');
  progress.setAttribute('aria-label','Website proje durumu');
  progress.style.cssText='margin:8px 0;padding:11px;border:1px solid #355475;border-radius:10px;background:#121e36;display:grid;gap:7px';
  const w=websiteData?.website;
  const fields=project?.snapshot?.fields||{};
  progress.appendChild(node('strong','Website üretim planı'));
  const hasBrief=Boolean(fields.brief&&fields.business_name);
  const planLine=w?.approvedHash&&w.approvedHash===w.planHash?'Plan onaylandı':
    w?.review?.ready?'Brief hazır · plan kontrolü bekleniyor':
    hasBrief?'Brief hazırlanıyor · eksik bilgileri tamamlayın':
    'İşletme adını ve istediğin web sitesini anlat';
  progress.appendChild(node('div',planLine));
  if(w?.packId&&Number.isSafeInteger(w.credits)&&w.credits>0)
    progress.appendChild(node('small','Paket: '+w.packId+' · '+w.credits+' Production Credits'));
  if(Array.isArray(w?.missing)&&w.missing.length)
    progress.appendChild(node('small','Eksik bilgiler: '+w.missing.slice(0,5).join(', ')));
  const actions=node('div');actions.style.cssText='display:flex;flex-wrap:wrap;gap:6px';
  const brief=node('button','Brief & Plan');brief.type='button';brief.disabled=busy;brief.onclick=()=>showAux('brief');actions.appendChild(brief);
  const builder=node('button','Website oluştur');builder.type='button';builder.disabled=busy;builder.onclick=openFunctionalWebsiteBuilder;actions.appendChild(builder);
  if(selectedProduction&&canvasState==='ready'){
   const readyId=selectedProduction;
   const preview=node('button','Canvas önizleme');preview.type='button';preview.disabled=busy;preview.onclick=()=>previewWebsite(readyId);actions.appendChild(preview);
   const zip=node('button','ZIP indir');zip.type='button';zip.disabled=busy;zip.onclick=()=>downloadWebsiteZip(readyId);actions.appendChild(zip);
  }
  progress.appendChild(actions);
  messages.appendChild(progress);
 }else if(current.id!=='website'&&mode==='real'&&project?.messages?.length){
  const card=node('section',undefined,'studio-category-plan');
  card.setAttribute('aria-label','Kategori planlama taslağı');
  card.style.cssText='margin:10px 0;padding:12px;border:1px solid #355475;border-radius:10px;background:#18243d;display:grid;gap:7px';
  card.appendChild(node('strong',studioCategoryLabel(current)+' · plan taslağı'));
  card.appendChild(node('small','Sohbet taslağı · üretim henüz başlatılmadı · kredi tahsil edilmedi'));
  const button=node('button','Planı Canvas\'ta incele');button.type='button';button.disabled=busy;
  button.onclick=()=>showAux('brief');card.appendChild(button);
  appendAssistantHandoff(card);
  messages.appendChild(card);
 }
 if((categoryHandoff()==='image_quote'||current.id==='campaign')&&mode==='real'&&!status?.isolatedPreview&&session){
  const tr=language==='tr',owner=session.userId,scope=epoch,category=current.id;
  const panel=node('section',undefined,'studio-image-quote');panel.style.cssText='margin:10px 0;padding:13px;border:1px solid #355475;border-radius:12px;display:grid;gap:8px';
  if(category!=='image')panel.append(node('small',tr?'Tek görsel bileşeni; tam marka paketi veya reklam kampanyası değildir. Ortak görsel geçmişi kullanılır.':'Single image component, not a complete brand kit or campaign. Shared image history.'));
  panel.append(node('strong','FLUX.1 Schnell'),node('small',tr?'Tek özgün görsel · 1024×1024 PNG · metinden görsele · referans aktarılmaz.':'One original 1024×1024 PNG · text to image · no reference transfer.'));
  const prompt=node('textarea');prompt.rows=3;prompt.maxLength=1000;prompt.value=(project?.messages||[]).filter(m=>m.role==='user').slice(-8).map(m=>m.content).join('\n').slice(-1000);
  const q=node('button',tr?'Kredi teklifini kontrol et':'Check credit quote'),reserve=node('button',tr?'100 krediyi ayır ve sıraya al':'Reserve 100 credits and queue'),refresh=node('button',tr?'Görsel geçmişi':'Image history'),edit=node('button',tr?'Yerel görsel düzenleyiciyi aç':'Open local image editor'),msg=node('small'),history=node('div');
  for(const button of [q,reserve,refresh,edit])button.type='button';
  reserve.disabled=true;let offer=null,working=false,revision=0;
  const valid=()=>panel.isConnected&&session?.userId===owner&&epoch===scope&&current.id===category;
  const clear=()=>{revision++;offer=null;reserve.disabled=true;};
  prompt.oninput=clear;edit.onclick=()=>{if(valid())openStudioImageEditor();};
  const loadHistory=async()=>{if(!valid())return;refresh.disabled=true;try{const rows=await request('/api/studio/flux-customer');if(!valid())return;if(!Array.isArray(rows.entries))throw Error('history');history.replaceChildren();for(const j of rows.entries){if(!/^[a-f0-9-]{36}$/i.test(j.id))continue;const line=node('div');line.append(node('small',j.state+' · '+j.credits+' '+(tr?'kredi':'credits')));if(j.cancelEnabled===true){const cancel=node('button',tr?'İptal et':'Cancel');cancel.type='button';cancel.onclick=async()=>{if(!valid()||!confirm(tr?'Rezervasyonu iptal et?':'Cancel reservation?'))return;cancel.disabled=true;try{await request('/api/studio/flux-customer',{action:'cancel',id:j.id,confirmCancel:true});await loadHistory()}catch{if(valid())msg.textContent=tr?'İptal doğrulanamadı.':'Cancellation unconfirmed.'}};line.append(cancel)}if(j.downloadEnabled===true){const download=node('button',tr?'PNG indir':'Download PNG');download.type='button';download.onclick=async()=>{if(!valid())return;download.disabled=true;try{const out=await request('/api/studio/flux-customer?download='+encodeURIComponent(j.id));if(!valid())return;const u=checkedStudioFinalDelivery(out,owner,j.id,'flux');const a=node('a');a.href=u.href;a.download='crelavo-image.png';a.rel='noreferrer';document.body.append(a);a.click();a.remove()}catch{if(valid())msg.textContent=tr?'Teslimat doğrulanamadı.':'Delivery unconfirmed.'}finally{download.disabled=false}};line.append(download)}history.append(line)}}catch{if(valid())msg.textContent=tr?'Geçmiş alınamadı.':'History unavailable.'}finally{if(valid())refresh.disabled=false}};
  refresh.onclick=loadHistory;
  q.onclick=async()=>{if(!valid()||working||!prompt.value.trim())return;clear();const v=revision,text=prompt.value.trim();q.disabled=true;try{const a=await request('/api/studio/flux-customer',{action:'quote',prompt:text});if(!valid()||v!==revision||prompt.value.trim()!==text)return;if(a.credits!==100||a.spend!==false||a.productionStarted!==false)throw Error('quote');msg.textContent=a.tariffActive===true?('100 '+(tr?'kredi · Eksik: ':'credits · Shortfall: ')+a.shortfall):(tr?'Görsel üretim henüz açık değil.':'Image generation is not enabled.');if(a.canRequestProduction===true&&/^[a-f0-9]{64}$/.test(a.planHash)){offer={id:crypto.randomUUID(),prompt:text,planHash:a.planHash};reserve.disabled=false}}catch{if(valid())msg.textContent=tr?'Teklif doğrulanamadı.':'Quote unconfirmed.'}finally{if(valid())q.disabled=false}};
  reserve.onclick=async()=>{if(!valid()||!offer||working||offer.prompt!==prompt.value.trim())return;if(!confirm(tr?'Bir FLUX görseli için 100 üretim kredisi ayır?':'Reserve 100 production credits for one FLUX image?'))return;const a=offer;clear();working=true;prompt.disabled=true;q.disabled=true;try{const result=await request('/api/studio/flux-customer',{action:'reserve',...a,confirmHold:true});if(valid()){msg.textContent=String(result.state);await loadHistory()}}catch{if(valid()){msg.textContent=tr?'İşlem doğrulanamadı; tekrar üretmeden önce geçmişi kontrol edin.':'Unconfirmed; check history before submitting again.';await loadHistory()}}finally{if(valid()){working=false;prompt.disabled=false;q.disabled=false}}};
  panel.append(prompt,q,reserve,msg,refresh,history,edit);
  const staging=node('a',tr?'Sanal emlak dekorasyonu · Yerel önizleme':'Virtual staging · Local preview');staging.href='/dashboard/real-estate?lang='+(tr?'tr':'en');staging.target='_blank';staging.rel='noopener noreferrer';panel.append(staging);messages.append(panel);
 }
 if(['brand_kit','campaign'].includes(current.id)&&mode==='real'&&!status?.isolatedPreview&&session){
  const tr=language==='tr',owner=session.userId,scope=epoch,category=current.id,brand=category==='brand_kit';
  const panel=node('section',undefined,'studio-bundle-quote');panel.style.cssText='margin:10px 0;padding:13px;border:1px solid #355475;border-radius:12px;display:grid;gap:8px';
  const field=(placeholder,max)=>{const e=node('input');e.type='text';e.placeholder=placeholder;e.maxLength=max;return e};
  const select=(items)=>{const s=node('select');for(const [v,l] of items){const o=node('option',l);o.value=v;s.append(o)}return s};
  const name=field(tr?'Marka adı':'Brand name',42),tag=field(tr?'Slogan':'Tagline',85),product=field(tr?'Ürün / hizmet':'Product / service',100),audience=field(tr?'Hedef kitle':'Audience',120),headline=field(tr?'Reklam başlığı':'Ad headline',100),benefit=field(tr?'Ana fayda':'Main benefit',180),cta=field(tr?'Eylem çağrısı':'Call to action',32);
  const color=(v,label)=>{const e=node('input');e.type='color';e.value=v;e.setAttribute('aria-label',label);return e};
  const primary=color('#7c5cff',tr?'Ana renk':'Primary'),secondary=color('#17233b',tr?'İkincil renk':'Secondary'),accent=color('#e9b44c',tr?'Vurgu rengi':'Accent');
  const font=select([['modern','Modern'],['classic','Classic'],['technical','Technical']]),mark=select([['circle',tr?'Daire':'Circle'],['diamond',tr?'Elmas':'Diamond'],['square',tr?'Kare':'Square']]);
  const image=select([['',tr?'Ödenmiş FLUX görseli seç':'Select paid FLUX image']]),video=select([['',tr?'Ödenmiş video seç':'Select paid video']]);
  const assets=node('button',tr?'Kendi medya dosyalarımı getir':'Load my media'),q=node('button',tr?'Paket kredi teklifini al':'Get package quote'),go=node('button',tr?'Onayla ve ZIP oluştur':'Approve and create ZIP'),historyButton=node('button',tr?'Paket geçmişi':'Package history'),msg=node('small'),history=node('div');
  for(const b of [assets,q,go,historyButton])b.type='button';go.disabled=true;let offer=null,busyBundle=false,revision=0;
  const valid=()=>panel.isConnected&&session?.userId===owner&&epoch===scope&&current.id===category;
  const clear=()=>{revision++;offer=null;go.disabled=true};
  const brief=()=>brand?{kind:category,name:name.value.trim(),tagline:tag.value.trim(),primary:primary.value,secondary:secondary.value,accent:accent.value,font:font.value,mark:mark.value,locale:tr?'tr':'en'}:{kind:category,name:name.value.trim(),product:product.value.trim(),audience:audience.value.trim(),headline:headline.value.trim(),benefit:benefit.value.trim(),cta:cta.value.trim(),imageId:image.value,videoLane:video.value.split(':')[0],videoId:video.value.split(':')[1]||'',locale:tr?'tr':'en'};
  const fields=brand?[name,tag,primary,secondary,accent,font,mark]:[name,product,audience,headline,benefit,cta,image,video];
  for(const e of fields)e.oninput=clear;
  assets.onclick=async()=>{if(!valid())return;clear();assets.disabled=true;try{const r=await request('/api/studio/bundle-customer?assets=1');if(!valid()||!Array.isArray(r.entries))return;image.replaceChildren(node('option',tr?'Görsel seç':'Choose image'));image.firstChild.value='';video.replaceChildren(node('option',tr?'Video seç':'Choose video'));video.firstChild.value='';for(const j of r.entries){if(!/^[a-f0-9-]{36}$/i.test(j.id)||!['flux','wan','runway','avatar'].includes(j.lane))continue;const o=node('option',j.lane+' · '+String(j.date).slice(0,10)+' · '+j.id.slice(0,8));o.value=j.lane==='flux'?j.id:j.lane+':'+j.id;(j.lane==='flux'?image:video).append(o)}}catch{if(valid())msg.textContent=tr?'Medya alınamadı.':'Media unavailable.'}finally{if(valid())assets.disabled=false}};
  const loadHistory=async()=>{if(!valid())return;historyButton.disabled=true;try{const r=await request('/api/studio/bundle-customer?kind='+category);if(!valid()||!Array.isArray(r.entries))return;history.replaceChildren();for(const j of r.entries){if(!/^[a-f0-9-]{36}$/i.test(j.id))continue;const line=node('div');line.append(node('small',j.state+' · '+j.credits));if(j.state==='settled'){const d=node('button',tr?'ZIP indir':'Download ZIP');d.type='button';d.onclick=async()=>{if(!valid())return;d.disabled=true;try{const x=await request('/api/studio/bundle-customer?download='+j.id);if(!valid())return;const u=checkedStudioFinalDelivery(x,owner,j.id,'bundle');const a=node('a');a.href=u.href;a.download='crelavo-'+category+'.zip';a.rel='noreferrer';document.body.append(a);a.click();a.remove()}catch{if(valid())msg.textContent=tr?'ZIP doğrulanamadı.':'ZIP unconfirmed.'}finally{d.disabled=false}};line.append(d)}history.append(line)}}catch{if(valid())msg.textContent=tr?'Geçmiş alınamadı.':'History unavailable.'}finally{if(valid())historyButton.disabled=false}};
  historyButton.onclick=loadHistory;
  q.onclick=async()=>{if(!valid()||busyBundle)return;clear();const v=revision,raw=JSON.stringify(brief());q.disabled=true;try{const r=await request('/api/studio/bundle-customer',{action:'quote',brief:JSON.parse(raw)});if(!valid()||v!==revision||JSON.stringify(brief())!==raw)return;const credits=brand?3000:2500;if(r.kind!==category||r.credits!==credits||r.spend!==false||r.productionStarted!==false)throw Error('quote');msg.textContent=r.tariffActive===true?credits+' '+(tr?'kredi':'credits'):(tr?'Paket henüz açık değil.':'Package not enabled yet.');if(r.canRequestProduction===true&&/^[a-f0-9]{64}$/.test(r.planHash)){offer={id:crypto.randomUUID(),brief:JSON.parse(raw),planHash:r.planHash};go.disabled=false}}catch{if(valid())msg.textContent=tr?'Alanları ve mevcut medya seçimini kontrol edin.':'Check fields and existing media selection.'}finally{if(valid())q.disabled=false}};
  go.onclick=async()=>{if(!valid()||busyBundle||!offer||JSON.stringify(brief())!==JSON.stringify(offer.brief))return;const a=offer;if(!confirm((brand?3000:2500)+' '+(tr?'kredi karşılığında açıklanan ZIP paketini oluştur?':'credits for the described ZIP package?')))return;clear();busyBundle=true;q.disabled=assets.disabled=true;for(const e of fields)e.disabled=true;try{const x=await request('/api/studio/bundle-customer',{action:'produce',...a,confirmHold:true});if(valid()){msg.textContent=String(x.state);await loadHistory()}}catch{if(valid()){msg.textContent=tr?'İşlem doğrulanamadı; tekrar satın almadan önce geçmişi kontrol edin.':'Unconfirmed; check history before buying again.';await loadHistory()}}finally{if(valid()){busyBundle=false;q.disabled=assets.disabled=false;for(const e of fields)e.disabled=false}}};
  panel.append(node('strong',brand?(tr?'Marka Kiti · ZIP':'Brand Kit · ZIP'):(tr?'Kampanya Başlangıç Paketi · ZIP':'Campaign Starter · ZIP')),node('small',brand?(tr?'Seçtiğiniz marka, renk ve tipografi ile geometrik kelime logosu; SVG/PNG, profil ikonu, afiş ve marka kılavuzu. Marka tescili garanti edilmez.':'Custom geometric wordmark, SVG/PNG, profile icon, banner, palette and guidelines; no trademark guarantee.'):(tr?'Önceden satın alınmış doğrulanmış görsel ve videoyu, kendi reklam metniniz ve yayın planınızla ZIP halinde paketler. Yeni medya üretimi, URL taraması veya reklam yayını yapmaz. Paket ayrıca ücretlidir.':'Packages previously purchased verified image and video with your ad copy and publication plan. No new generation, URL scraping or ad publishing; separate package charge.')),...fields);
  if(!brand)panel.append(assets);panel.append(q,go,msg,historyButton,history);messages.append(panel);
 }
 if(categoryHandoff()==='spoken_quote'&&mode==='real'&&!status?.isolatedPreview&&session){
  const tr=language==='tr',owner=session.userId,scope=epoch,category=current.id,voiceMode=category==='voice_clone';
  const panel=node('section',undefined,'studio-spoken-quote');panel.style.cssText='margin:10px 0;padding:13px;border:1px solid #355475;border-radius:12px;display:grid;gap:8px';
  const select=(items)=>{const s=node('select');for(const [value,label] of items){const o=node('option',label);o.value=value;s.append(o)}return s};
  const kind=select(voiceMode?[['speech','ElevenLabs TTS · MP3'],['voiceclone','HeyGen Voice · WAV']]:[['avatar','HeyGen Avatar 6 Turbo · 1080p MP4']]);
  const languageSelect=select([['tr','Türkçe'],['en','English'],['de','Deutsch'],['fr','Français'],['es','Español'],['ar','العربية']]);
  const voice=select(['Rachel','Aria','Roger','Sarah','George','Daniel'].map(v=>[v,v]));
  const script=node('textarea');script.rows=4;script.maxLength=1000;script.placeholder=tr?'Okunacak metin':'Script';
  const motion=node('textarea');motion.rows=2;motion.maxLength=300;motion.placeholder=tr?'Hareket ve ifade (isteğe bağlı)':'Motion and expression (optional)';
  const audio=select([['',tr?'İzinli ses referansı seç':'Select authorized voice reference']]),image=select([['',tr?'İzinli karakter görseli seç':'Select authorized character image']]);
  const rights=node('input');rights.type='checkbox';const consent=node('label');consent.append(rights,node('span',tr?'Bu referansların haklarına sahibim veya açık iznim var; belirtilen AI sağlayıcısına aktarımı onaylıyorum.':'I own or have explicit permission for these references and consent to transfer to the stated AI provider.'));
  const reload=node('button',tr?'Özel referansları getir':'Load private references'),q=node('button',tr?'Kredi teklifini kontrol et':'Check credit quote'),reserve=node('button',tr?'Onayla ve sıraya al':'Approve and queue'),refresh=node('button',tr?'Üretim geçmişi':'Production history'),msg=node('small'),history=node('div');
  for(const b of [reload,q,reserve,refresh])b.type='button';reserve.disabled=true;let offer=null,working=false,revision=0;
  const valid=()=>panel.isConnected&&session?.userId===owner&&epoch===scope&&current.id===category;
  const clear=()=>{revision++;offer=null;reserve.disabled=true};
  const update=()=>{clear();script.hidden=kind.value==='avatar';languageSelect.hidden=kind.value==='avatar';voice.hidden=kind.value!=='speech';audio.hidden=kind.value==='speech';image.hidden=motion.hidden=kind.value!=='avatar';consent.hidden=reload.hidden=kind.value==='speech';history.replaceChildren();msg.textContent='';};
  const brief=()=>kind.value==='speech'?{kind:'speech',text:script.value.trim(),language:languageSelect.value,voice:voice.value}:kind.value==='voiceclone'?{kind:'voiceclone',text:script.value.trim(),language:languageSelect.value,audioId:audio.value,consent:rights.checked}:{kind:'avatar',imageId:image.value,audioId:audio.value,motion:motion.value.trim(),consent:rights.checked};
  kind.onchange=update;for(const e of [script,motion,languageSelect,voice,audio,image,rights])e.oninput=clear;
  reload.onclick=async()=>{if(!valid())return;clear();reload.disabled=true;try{const r=await request('/api/studio/spoken-customer?references=1');if(!valid()||!Array.isArray(r.entries))return;audio.replaceChildren(node('option',tr?'Ses seç':'Choose audio'));audio.firstChild.value='';image.replaceChildren(node('option',tr?'Görsel seç':'Choose image'));image.firstChild.value='';for(const a of r.entries){if(!/^[a-f0-9-]{36}$/i.test(a.id))continue;const s=a.kind==='voice'&&['audio/mpeg','audio/wav'].includes(a.mime)?audio:a.kind==='character'&&['image/png','image/jpeg','image/webp'].includes(a.mime)?image:null;if(s){const o=node('option',a.label);o.value=a.id;s.append(o)}}}catch{if(valid())msg.textContent=tr?'Referanslar alınamadı.':'References unavailable.'}finally{if(valid())reload.disabled=false}};
  const loadHistory=async()=>{const k=kind.value;if(!valid())return;refresh.disabled=true;try{const r=await request('/api/studio/spoken-customer?kind='+encodeURIComponent(k));if(!valid()||k!==kind.value||!Array.isArray(r.entries))return;history.replaceChildren();for(const j of r.entries){if(!/^[a-f0-9-]{36}$/i.test(j.id))continue;const line=node('div');line.append(node('small',j.state+' · '+j.credits));if(j.cancelEnabled){const b=node('button',tr?'İptal et':'Cancel');b.type='button';b.onclick=async()=>{if(!valid()||k!==kind.value||!confirm(tr?'Rezervasyonu iptal et?':'Cancel reservation?'))return;b.disabled=true;try{await request('/api/studio/spoken-customer',{action:'cancel',kind:k,id:j.id,confirmCancel:true});await loadHistory()}catch{if(valid())msg.textContent=tr?'İptal doğrulanamadı.':'Cancellation unconfirmed.'}};line.append(b)}if(j.downloadEnabled){const b=node('button',tr?'Dosyayı indir':'Download');b.type='button';b.onclick=async()=>{if(!valid()||kind.value!==k)return;b.disabled=true;try{const o=await request('/api/studio/spoken-customer?kind='+k+'&download='+j.id),ext={speech:'mp3',voiceclone:'wav',avatar:'mp4'}[k];if(!valid()||kind.value!==k)return;const u=checkedStudioFinalDelivery(o,owner,j.id,k);const a=node('a');a.href=u.href;a.download='crelavo-'+k+'.'+ext;a.rel='noreferrer';document.body.append(a);a.click();a.remove()}catch{if(valid())msg.textContent=tr?'Teslimat doğrulanamadı.':'Delivery unconfirmed.'}finally{b.disabled=false}};line.append(b)}history.append(line)}}catch{if(valid())msg.textContent=tr?'Geçmiş alınamadı.':'History unavailable.'}finally{if(valid())refresh.disabled=false}};
  refresh.onclick=loadHistory;
  q.onclick=async()=>{if(!valid()||working)return;clear();const v=revision,raw=JSON.stringify(brief());q.disabled=true;try{const a=await request('/api/studio/spoken-customer',{action:'quote',brief:JSON.parse(raw)});if(!valid()||v!==revision||JSON.stringify(brief())!==raw)return;const expected={speech:100,voiceclone:350,avatar:650}[kind.value];if(a.kind!==kind.value||a.credits!==expected||a.spend!==false||a.productionStarted!==false)throw Error('quote');msg.textContent=a.tariffActive===true?expected+' '+(tr?'kredi':'credits'):(tr?'Bu üretim henüz açık değil.':'Generation not enabled yet.');if(a.canRequestProduction===true&&/^[a-f0-9]{64}$/.test(a.planHash)){offer={id:crypto.randomUUID(),brief:JSON.parse(raw),planHash:a.planHash,credits:expected};reserve.disabled=false}}catch{if(valid())msg.textContent=tr?'Metni, referansları ve izinleri kontrol edin.':'Check script, references and consent.'}finally{if(valid())q.disabled=false}};
  reserve.onclick=async()=>{if(!valid()||!offer||working||JSON.stringify(offer.brief)!==JSON.stringify(brief()))return;const a=offer;if(!confirm((tr?'Tek çıktı için kredi ayır: ':'Reserve credits for one output: ')+a.credits))return;clear();working=true;q.disabled=true;for(const e of [kind,script,motion,languageSelect,voice,audio,image,rights,reload])e.disabled=true;try{const {credits,...payload}=a,r=await request('/api/studio/spoken-customer',{action:'reserve',...payload,confirmHold:true});if(valid()){msg.textContent=String(r.state);await loadHistory()}}catch{if(valid()){msg.textContent=tr?'İşlem doğrulanamadı; tekrar göndermeden geçmişi kontrol edin.':'Unconfirmed; check history before submitting again.';await loadHistory()}}finally{if(valid()){working=false;q.disabled=false;for(const e of [kind,script,motion,languageSelect,voice,audio,image,rights,reload])e.disabled=false}}};
  if(['ai_agent','virtual_model_studio'].includes(category))panel.append(node('small',tr?'Tek izinli konuşan avatar. Kalıcı influencer kimliği veya otomatik sosyal medya yayını değildir.':'One authorized talking avatar, not a persistent influencer identity or automatic social publishing.'));panel.append(node('strong',tr?'Avatar ve ses üretimi':'Avatar and voice production'),node('small',voiceMode?(tr?'Tek ses dosyası; kalıcı ses kimliği paketi değildir.':'One audio file, not a persistent voice identity package.'):(tr?'İzinli karakter görseli ve 2–8 saniyelik ses; tek konuşan avatar videosu.':'Authorized character image and 2–8 seconds of audio; one talking avatar video.')),kind,script,languageSelect,voice,motion,audio,image,consent,reload,q,reserve,msg,refresh,history);
  if(['ai_agent','virtual_model_studio'].includes(category)){
    const canvasMode=category==='virtual_model_studio';const exclusive=node('details');exclusive.dataset.exclusiveSettings='true';exclusive.append(node('summary',tr?'Crelavo Exclusive · Üretim ayarları':'Crelavo Exclusive · Production settings'),node('small',tr?'Hazır Crelavo karakterleri, kendi sesiniz ve seçtiğiniz mekân. Bu bölüm şu anda üretim yapmayan planlama önizlemesidir.':'Crelavo characters with your choice of voice and location. This is a planning preview only; no generation.'));
    const model=select([['',tr?'Karakter seç':'Choose character']]),group=select([['all',tr?'Tümü':'All'],['adult',tr?'Yetişkin':'Adult'],['mature',tr?'Olgun':'Mature'],['child',tr?'Çocuk konseptleri (kapalı)':'Child concepts (disabled)']]);
    const ev=select([['character_default',tr?'Karakterin kendi sesi (hazırlanıyor)':'Character default voice (pending)'],['library_voice',tr?'Hazır ses seç':'Choose library voice'],['own_recording',tr?'Kendi ses kaydım':'My own recording'],['own_voice_clone',tr?'İzinli kendi sesim (klonlama)':'My authorized voice (clone)']]);
    const loc=select([['studio',tr?'Stüdyo':'Studio'],['office',tr?'Ofis':'Office'],['home',tr?'Ev':'Home'],['street',tr?'Sokak':'Street'],['outdoors',tr?'Doğa':'Outdoors'],['retail',tr?'Mağaza':'Retail'],['custom_description',tr?'Mekânı tarif et':'Describe location'],['custom_reference',tr?'Kendi mekân referansım':'My location reference']]);
    const fmt=select([['image',tr?'Görsel / reklam görseli':'Image / ad creative'],['video',tr?'Video / reklam videosu':'Video / video ad'],['live',tr?'Canlı satış sunucusu':'Live sales presenter']]);
    const evLibrary=select(['Rachel','Aria','Roger','Sarah','George','Daniel'].map(v=>[v,v]));
    const exclusiveBrief=node('textarea');exclusiveBrief.rows=3;exclusiveBrief.maxLength=1000;exclusiveBrief.placeholder=tr?'Ürün, reklam mesajı, hareket veya satış senaryosu':'Product, ad message, motion or sales scenario';exclusiveBrief.setAttribute('aria-label',exclusiveBrief.placeholder);
    const locText=node('input');locText.maxLength=300;locText.placeholder=tr?'Mekân açıklaması':'Location description';
    const evRef=select([['',tr?'Kendi ses kaydını seç':'Choose your recording']]),locRef=select([['',tr?'Kendi mekân görselini seç':'Choose your location image']]),loadRefs=node('button',tr?'Kendi ses ve mekân referanslarımı getir':'Load my voice and location references');loadRefs.type='button';
    const status=node('small'),profile=node('small'),load=node('button',tr?'Crelavo modellerini getir':'Load Crelavo models'),check=node('button',tr?'Taslağı doğrula':'Validate draft');load.type=check.type='button';status.setAttribute('role','status');check.disabled=true;
    const labels=[[model,tr?'Karakter':'Character'],[group,tr?'Yaş grubu':'Age group'],[ev,tr?'Ses kaynağı':'Voice source'],[evLibrary,tr?'Hazır ses':'Library voice'],[evRef,tr?'Özel ses referansı':'Private voice reference'],[locRef,tr?'Özel mekân referansı':'Private location reference'],[loc,tr?'Mekân':'Location'],[locText,tr?'Mekân detayı':'Location detail'],[fmt,tr?'İçerik türü':'Format']];for(const [el,label] of labels)el.setAttribute('aria-label',label);
    const canvasRoot=node('section');canvasRoot.id='exclusive-character-canvas';canvasRoot.setAttribute('aria-label',tr?'Karakter ve poz önizlemesi':'Character and pose preview');const canvasToolbar=node('div',undefined,'exclusive-toolbar'),previewFrame=node('div',undefined,'exclusive-preview-frame'),previewTitle=node('strong'),canvasVoice=node('small',undefined,'exclusive-note'),canvasStatus=node('small',undefined,'exclusive-note');canvasStatus.setAttribute('role','status');const preview=node('img');preview.hidden=true;preview.alt='';preview.loading='eager';preview.style.cssText=canvasMode?'width:100%;height:100%;object-fit:contain':'width:100%;max-width:220px;aspect-ratio:1;object-fit:cover;border-radius:10px';preview.onerror=()=>{preview.hidden=true;previewTitle.textContent=tr?'Görsel yüklenemedi':'Image unavailable'};previewFrame.append(preview);
    const poseGallery=node('div');if(canvasMode)poseGallery.className='exclusive-pose-grid';else poseGallery.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:8px';const poseNote=node('small');let poseFor='',chosenPose='';
    let models=[],loading=false;let requestedExclusiveModel='';try{const v=new URLSearchParams(parent.location.search).get('exclusiveModel')||'';if(/^[a-z][a-z-]{0,63}$/.test(v))requestedExclusiveModel=v}catch{}const evalid=()=>valid()&&exclusive.isConnected,uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if(canvasMode&&exclusiveCanvasSelection?.owner===owner&&exclusiveCanvasSelection?.scope===scope){requestedExclusiveModel=exclusiveCanvasSelection.slug;chosenPose=exclusiveCanvasSelection.pose||'';}const chosen=()=>models.find(m=>m.slug===model.value);
    const setPose=(m,a)=>{if(!evalid()||!m)return;chosenPose=a?.id||'';const url=a?.url||m.portraitUrl;const expected=a?'/api/studio/exclusive-influencers/pose/'+m.slug+'/'+a.id:'/api/studio/exclusive-influencers/portrait/'+m.slug;if(url!==expected)return;preview.alt=m.name+' · '+(a?(tr?a.tr:a.en):(tr?'Ana portre':'Main portrait'));if(preview.getAttribute('src')!==url)preview.src=url;preview.hidden=false;previewTitle.textContent=preview.alt;for(const b of poseGallery.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.pose===chosenPose));if(canvasMode)exclusiveCanvasSelection={owner,scope,slug:m.slug,pose:chosenPose};};
    const changes=()=>{const m=chosen();status.textContent='';const p=m?.portraitUrl,expected=m?'/api/studio/exclusive-influencers/portrait/'+m.slug:'';const allowed=m&&m.ageGroup!=='child'&&m.status==='provider_tested'&&m.archiveRegistered===true&&p===expected;
      if(poseFor!==(allowed?m.slug:'')){const previous=poseFor;poseFor=allowed?m.slug:'';if(previous)chosenPose='';poseGallery.replaceChildren();const poses=allowed&&Array.isArray(m.poses)?m.poses:[];for(const a of poses.slice(0,18)){if(!/^[a-z0-9_]+$/.test(a.id)||a.url!=='/api/studio/exclusive-influencers/pose/'+m.slug+'/'+a.id)continue;const tile=node('button'),img=node('img');tile.type='button';tile.dataset.pose=a.id;tile.setAttribute('aria-pressed','false');img.src=a.url;img.alt=String(tr?a.tr:a.en);img.loading='lazy';if(!canvasMode)img.style.cssText='width:100%;aspect-ratio:1;object-fit:contain;border-radius:8px';tile.append(img,node('small',img.alt));tile.onclick=()=>{if(chosen()?.slug===m.slug){setPose(m,a);if(canvasMode)previewFrame.scrollIntoView({block:'nearest',behavior:'auto'})}};poseGallery.append(tile)}poseNote.textContent=allowed?(tr?'Ön kontrolden geçen pozlar: ':'Screened poses: ')+poseGallery.children.length+'/18':'';}
      if(allowed){const pose=Array.isArray(m.poses)?m.poses.find(a=>a.id===chosenPose&&/^[a-z0-9_]+$/.test(a.id)&&a.url==='/api/studio/exclusive-influencers/pose/'+m.slug+'/'+a.id):null;setPose(m,pose);canvasVoice.textContent=m.voiceStatus==='unassigned'?(tr?'Kalıcı ses henüz atanmadı · Ses dinleme hazır değil':'Permanent voice not assigned · audio preview unavailable'):(tr?'Ses profili inceleme bekliyor':'Voice profile awaiting review');}else{preview.hidden=true;preview.removeAttribute('src');previewTitle.textContent=tr?'Karakter seçin':'Choose a character';canvasVoice.textContent='';}
      profile.textContent=m?m.name+' · '+studioCountryLabel(m.country)+' · '+m.age+' · '+m.niches.map(studioSectorLabel).join(', ')+' · '+(m.commercialIdentityStatus==='correction_required'?(tr?'Model eğitildi; kimlik düzeltmesi gerekli, üretim kapalı':'Model trained; identity correction required, generation disabled'):m.status==='provider_tested'?(tr?'Model eğitildi; ticari kimlik onayı bekliyor, üretim kapalı':'Model trained; commercial identity review pending, generation disabled'):(tr?'Konsept, henüz eğitilmedi':'Concept, not trained')):'';evRef.hidden=fmt.value==='image'||!['own_recording','own_voice_clone'].includes(ev.value);evLibrary.hidden=fmt.value==='image'||ev.value!=='library_voice';if(canvasMode)ev.hidden=fmt.value==='image';locText.hidden=loc.value!=='custom_description';locRef.hidden=loc.value!=='custom_reference';loadRefs.hidden=evRef.hidden&&locRef.hidden;check.disabled=loading||!allowed;};
    const filter=()=>{model.replaceChildren(node('option',tr?'Karakter seç':'Choose character'));model.firstChild.value='';for(const m of models){if(canvasMode&&(m.ageGroup==='child'||m.status!=='provider_tested'||m.archiveRegistered!==true))continue;if(group.value!=='all'&&group.value!==m.ageGroup)continue;const o=node('option',m.name+' · '+studioCountryLabel(m.country)+' · '+m.age);o.value=m.slug;o.disabled=m.ageGroup==='child';model.append(o)}changes()};
    load.onclick=async()=>{if(!evalid()||loading)return;loading=true;load.disabled=true;canvasStatus.textContent=tr?'Karakterler yükleniyor…':'Loading characters…';try{const r=await request('/api/studio/exclusive-influencers');if(!evalid()||r.productionEnabled!==false||r.spend!==false||!Array.isArray(r.models))throw Error('catalog');models=r.models.filter(m=>typeof m.slug==='string'&&typeof m.name==='string'&&typeof m.country==='string'&&Array.isArray(m.niches)&&m.productionEnabled===false);filter();if(requestedExclusiveModel){const selected=models.find(m=>m.slug===requestedExclusiveModel&&m.ageGroup!=='child'&&m.status==='provider_tested'&&m.archiveRegistered===true);requestedExclusiveModel='';if(selected){model.value=selected.slug;changes()}}if(canvasMode&&!model.value&&model.options.length>1){model.selectedIndex=1;changes()}canvasStatus.textContent=''}catch{if(evalid()){status.textContent=tr?'Katalog doğrulanamadı.':'Catalog unavailable.';canvasStatus.textContent=status.textContent}}finally{loading=false;if(evalid()){load.disabled=false;check.disabled=!chosen()||chosen().ageGroup==='child'}}};
    group.onchange=filter;for(const x of [model,ev,loc,fmt,evLibrary,evRef,locText,locRef,exclusiveBrief])x.oninput=changes;
    loadRefs.onclick=async()=>{if(!evalid()||loading)return;loading=true;loadRefs.disabled=true;check.disabled=true;try{const r=await request('/api/studio/reference-context?exclusiveChoices=1');if(!evalid()||r.spend!==false||r.providerAttached!==false||!Array.isArray(r.entries))throw Error('references');for(const field of [evRef,locRef]){field.replaceChildren(node('option',tr?'Referans seç':'Choose reference'));field.firstChild.value=''}for(const a of r.entries){if(!uuid.test(a.id))continue;const field=a.kind==='voice'?evRef:a.kind==='location'?locRef:null;if(field){const o=node('option',a.label);o.value=a.id;field.append(o)}}changes()}catch{if(evalid())status.textContent=tr?'Özel referanslar alınamadı.':'Private references unavailable.'}finally{loading=false;if(evalid()){loadRefs.disabled=false;check.disabled=!chosen()||chosen().ageGroup==='child'}}};
    check.onclick=async()=>{if(!evalid()||loading)return;const m=chosen();if(!m||m.ageGroup==='child'||m.status!=='provider_tested'||m.archiveRegistered!==true)return;const draft={action:'prepare_exclusive',model:m.slug,version:m.identityVersion,pose:chosenPose,brief:exclusiveBrief.value.trim(),voiceMode:ev.value,voiceId:evRef.value.trim(),location:loc.value,locationDetail:loc.value==='custom_reference'?locRef.value:locText.value.trim(),libraryVoice:evLibrary.value,format:fmt.value};loading=true;check.disabled=true;try{for(const [id,k] of [[draft.format!=='image'&&['own_recording','own_voice_clone'].includes(draft.voiceMode)?draft.voiceId:'','voice'],[draft.location==='custom_reference'?draft.locationDetail:'','location']]){if(!id){if(k==='voice'&&draft.format!=='image'&&['own_recording','own_voice_clone'].includes(draft.voiceMode)||k==='location'&&draft.location==='custom_reference')throw Error('reference_missing');continue}if(!uuid.test(id))throw Error('reference_id');const r=await request('/api/studio/reference-context?id='+encodeURIComponent(id));if(!evalid()||r.reference?.kind!==k||r.reference?.id!==id||r.reference?.storageConfirmed!==true||k==='voice'&&!r.reference?.mime?.startsWith('audio/')||k==='location'&&!r.reference?.mime?.startsWith('image/'))throw Error('reference_scope')}if(draft.location==='custom_description'&&!draft.locationDetail)throw Error('location_missing');const proof=await request('/api/studio/reference-context',draft);if(!proof.ok||proof.model!==draft.model||proof.identityVersion!==draft.version||proof.format!==draft.format||proof.pose!==(draft.pose||'anchor')||proof.referenceVerified!==true||proof.manifestVerified!==true||proof.productionEnabled!==false||proof.spend!==false||proof.providerAttached!==false||proof.productionStarted!==false||proof.reservedCredits!==0||proof.tariffCredits!==null||!Array.isArray(proof.blockers)||!Array.isArray(proof.stages)||!Number.isSafeInteger(proof.availableCredits))throw Error('preflight');if(!evalid()||exclusiveBrief.value.trim()!==draft.brief||model.value!==draft.model||chosenPose!==draft.pose||ev.value!==draft.voiceMode||loc.value!==draft.location||fmt.value!==draft.format||evRef.value.trim()!==draft.voiceId||(loc.value==='custom_reference'?locRef.value:locText.value.trim())!==draft.locationDetail||evLibrary.value!==draft.libraryVoice)return;status.textContent=(tr?'Sunucu taslağı doğruladı. Kullanılabilir kredi: ':'Server verified the draft. Available credits: ')+proof.availableCredits+(tr?' · Üretim ve tarife henüz onaylı değil. 0 kredi ayrıldı.':' · Production and tariff not yet approved. 0 credits reserved.')}catch{if(evalid())status.textContent=tr?'Üretim taslağı doğrulanamadı. Talimatı, hesap bakiyesini ve izinli referansları kontrol edin.':'Draft verification failed. Check the brief, account wallet and authorized references.'}finally{loading=false;if(evalid())check.disabled=!chosen()||chosen().ageGroup==='child'}};
    const libraryLink=node('a',tr?'Karakter kütüphanesi':'Character library');libraryLink.href='/dashboard/character-library?uiLang='+(['en','tr','de','fr','zh'].includes(language)?language:'en');libraryLink.target='_top';libraryLink.onclick=e=>{e.preventDefault();if(evalid())parent.postMessage({type:'crelavo-studio-open-character-library',language},parent.location.origin)};
    if(canvasMode){const mainPortrait=node('button',tr?'Ana portre':'Main portrait');mainPortrait.type='button';mainPortrait.onclick=()=>{const m=chosen();if(m)setPose(m,null)};canvasToolbar.append(model,libraryLink,load,mainPortrait);canvasRoot.append(canvasToolbar,canvasStatus,profile,previewTitle,previewFrame,canvasVoice,poseNote,poseGallery);$('.preview-well').append(canvasRoot);const labeled=(el,label)=>{const row=node('label',label);row.append(el);return row};exclusive.append(node('small',tr?'Karakteri orta ekrandan seçin. Ses, mekân ve format yalnızca taslak ayarlarıdır.':'Select a character in Canvas. Voice, location and format are draft settings only.'),labeled(ev,tr?'Ses kaynağı':'Voice source'),labeled(evLibrary,tr?'Hazır ses':'Library voice'),labeled(evRef,tr?'Özel ses referansı':'Private voice reference'),labeled(loc,tr?'Mekân':'Location'),labeled(locText,tr?'Mekân açıklaması':'Location description'),labeled(locRef,tr?'Özel mekân referansı':'Private location reference'),loadRefs,labeled(fmt,tr?'İçerik türü':'Content type'),labeled(exclusiveBrief,tr?'Üretim talimatı':'Production brief'),check,status);exclusive.open=true;}
    else exclusive.append(libraryLink,load,group,model,preview,profile,poseNote,poseGallery,ev,evLibrary,evRef,loc,locText,locRef,loadRefs,fmt,exclusiveBrief,check,status);
    panel.append(exclusive);if(canvasMode||requestedExclusiveModel){exclusive.open=true;queueMicrotask(()=>{if(evalid())void load.onclick()})};changes();
  }
  if(kind.value==='avatar'){
    const identity=node('details');identity.append(node('summary',tr?'Yeniden kullanılabilir karakter profili':'Reusable character profile'),node('small',tr?'Aynı izinli yüz ve ses referanslarını hesabınızda saklayın ve diğer cihazlarda kullanın. Yeni üretimde izin yeniden istenir. Model eğitimi veya birebir tutarlılık garantisi değildir.':'Save the same authorized face and voice references to your account and reuse them across devices. Consent is required for each new generation. Not model training or guaranteed identity consistency.'));
    const name=node('input');name.maxLength=80;name.placeholder=tr?'Karakter adı':'Character name';name.setAttribute('aria-label',name.placeholder);
    const save=node('button',tr?'Referans profilini kaydet':'Save reference profile'),load=node('button',tr?'Profili yükle':'Load profile'),remove=node('button',tr?'Profili sil':'Delete profile'),statusLine=node('small','');statusLine.setAttribute('role','status');for(const b of [save,load,remove])b.type='button';
    const profileKey='crelavo-character-profile-v1:'+owner;
    const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    async function verifyPair(pair){if(!uuid.test(pair.imageId)||!uuid.test(pair.audioId))throw Error('profile_scope');const [i,a]=await Promise.all([request('/api/studio/reference-context?id='+encodeURIComponent(pair.imageId)),request('/api/studio/reference-context?id='+encodeURIComponent(pair.audioId))]);if(!valid()||i.reference?.id!==pair.imageId||i.reference?.kind!=='character'||!['image/png','image/jpeg','image/webp'].includes(i.reference?.mime)||i.reference?.storageConfirmed!==true||a.reference?.id!==pair.audioId||a.reference?.kind!=='voice'||!['audio/mpeg','audio/wav'].includes(a.reference?.mime)||a.reference?.storageConfirmed!==true)throw Error('profile_scope');return {image:i.reference,audio:a.reference}}
    let identityBusy=false;
    const act=async fn=>{if(identityBusy||working||!valid())return;identityBusy=true;save.disabled=load.disabled=remove.disabled=true;try{await fn()}catch{if(valid())statusLine.textContent=tr?'Profil veya referans izinleri doğrulanamadı.':'Profile or reference permission could not be verified.'}finally{identityBusy=false;if(valid())save.disabled=load.disabled=remove.disabled=false}};
    save.onclick=()=>void act(async()=>{const pair={name:name.value.trim().slice(0,80),imageId:image.value,audioId:audio.value};if(!pair.name||!rights.checked)throw Error('consent');await verifyPair(pair);if(!valid()||working||!rights.checked||image.value!==pair.imageId||audio.value!==pair.audioId)return;const saved=await request('/api/studio/reference-context',{action:'save_profile',...pair,confirmPermission:true});if(!valid()||saved.profile?.imageId!==pair.imageId||saved.profile?.audioId!==pair.audioId||saved.profile?.name!==pair.name)throw Error('profile_unconfirmed');try{localStorage.removeItem(profileKey)}catch{}statusLine.textContent=tr?'Profil hesabınıza kaydedildi.':'Profile saved to your account.'});
    load.onclick=()=>void act(async()=>{const response=await request('/api/studio/reference-context?profile=1');if(!valid()||working)return;let pair=response.profile,localOnly=false;if(!pair){const raw=localStorage.getItem(profileKey);if(!raw||raw.length>500)throw Error('profile_missing');pair=JSON.parse(raw);localOnly=true;}if(typeof pair.name!=='string'||pair.name.length>80)throw Error('profile_invalid');const refs=await verifyPair(pair);if(!valid()||working)return;for(const [field,ref] of [[image,refs.image],[audio,refs.audio]]){if(!Array.from(field.options).some(o=>o.value===ref.id)){const option=node('option',ref.label);option.value=ref.id;field.append(option)}field.value=ref.id}name.value=pair.name;rights.checked=false;clear();statusLine.textContent=localOnly?(tr?'Eski yerel profil yüklendi. Hesaba kaydetmek için izin kutusunu onaylayıp kaydedin.':'Previous local profile loaded. Confirm permission and save to your account.'):(tr?'Hesap profili yüklendi. Yeni üretim için izin kutusunu onaylayın.':'Account profile loaded. Confirm permission before new generation.')});
    remove.onclick=()=>void act(async()=>{const deleted=await request('/api/studio/reference-context',{action:'delete_profile'});if(!valid()||deleted.profile!==null)throw Error('profile_unconfirmed');try{localStorage.removeItem(profileKey)}catch{}name.value='';rights.checked=false;clear();statusLine.textContent=tr?'Hesap profili silindi. Referans dosyaları silinmedi.':'Account profile deleted. Reference files were not deleted.'});
    identity.append(name,save,load,remove,statusLine);panel.append(identity);
    const training=node('details');training.append(node('summary',tr?'Kalıcı Influencer — eğitim referansları':'Persistent Influencer — training references'),node('small',tr?'Aynı yetişkin karaktere ait 10 farklı izinli portre. Eğitim veri seti özel hesabınızda hazırlanır. Hazırlama ücretsizdir; bu işlem model eğitimi başlatmaz.':'Ten distinct authorized portraits of the same adult character. The training dataset is prepared privately in your account. Preparation is free and does not start model training.'));
    const tname=node('input');tname.maxLength=80;tname.placeholder=tr?'Eğitim modeli adı':'Training model name';tname.setAttribute('aria-label',tname.placeholder);
    const subject=node('select');for(const [v,l] of [['original_fictional_adult',tr?'Özgün kurgusal yetişkin':'Original fictional adult'],['self_adult',tr?'Kendi yetişkin görüntülerim':'My own adult images'],['consenting_adult',tr?'Açık izni olan yetişkin':'Consenting adult']]){const o=node('option',l);o.value=v;subject.append(o)}
    const choices=node('div'),trainStatus=node('small');trainStatus.setAttribute('role','status');
    const permission=node('input');permission.type='checkbox';const permissionLabel=node('label');permissionLabel.append(permission,node('span',tr?'10 görsel aynı yetişkine ait; eğitim için gerekli haklara ve açık izne sahibim.':'All ten images are of the same adult; I hold the rights and explicit consent for training.'));
    const external=node('input');external.type='checkbox';const externalLabel=node('label');externalLabel.append(external,node('span',tr?'Gelecekte ayrıca onaylayacağım eğitim için Fal.ai tarafından harici işlemeyi kabul ediyorum. Şimdi veri aktarılmaz.':'I consent to external processing by Fal.ai for a future separately approved training. Nothing is sent now.'));
    const listRefs=node('button',tr?'Portre referanslarını getir':'Load portrait references'),prepare=node('button',tr?'10 portreyi hazırla':'Prepare ten portraits'),inspect=node('button',tr?'Eğitim taslağı geçmişi':'Refresh training draft'),drop=node('button',tr?'Eğitim taslağını sil':'Delete training draft');for(const b of [listRefs,prepare,inspect,drop])b.type='button';
    const train=node('button',tr?'1000 kredi ile modeli eğit':'Train model · 1000 credits'),reuse=node('button',tr?'100 kredi ile yeni portre üret':'Generate portrait · 100 credits'),portraitPrompt=node('textarea'),jobHistory=node('div');train.type=reuse.type='button';train.disabled=reuse.disabled=true;portraitPrompt.rows=3;portraitPrompt.maxLength=1000;portraitPrompt.placeholder=tr?'Yeni portre sahnesi':'New portrait scene';let tbusy=false,tdraft=null,tjobs=[],tpaid=false;const tvalid=()=>valid()&&training.isConnected;
    const modelJob=()=>tjobs.find(j=>j.kind==='train'&&j.state==='settled'&&j.draftId===tdraft?.id),activeJob=()=>tjobs.some(j=>['reserved','claimed','submitted','review'].includes(j.state));
    const renderTraining=()=>{if(!tvalid())return;for(const b of [listRefs,inspect])b.disabled=tbusy;prepare.disabled=tbusy||!!tdraft;drop.disabled=tbusy||!tdraft||!['prepared','review'].includes(tdraft.state)||tjobs.some(j=>j.draftId===tdraft.id&&j.state!=='cancelled');train.disabled=tbusy||!tpaid||tdraft?.state!=='prepared'||activeJob()||Boolean(modelJob());reuse.disabled=tbusy||!tpaid||!modelJob()||activeJob();if(tdraft)trainStatus.textContent=tdraft.name+' · '+tdraft.state+(tdraft.archiveBytes?' · '+Math.round(tdraft.archiveBytes/1024)+' KB':'')+(tpaid?'':(tr?' · Ücretli eğitim henüz açık değil.':' · Paid training not yet enabled.'));jobHistory.replaceChildren();for(const j of tjobs){if(!uuid.test(j.id))continue;const row=node('div');row.append(node('small',j.kind+' · '+j.state+' · '+j.credits+' '+(tr?'kredi':'credits')));if(j.cancelEnabled){const b=node('button',tr?'İptal':'Cancel');b.type='button';b.disabled=tbusy;b.onclick=()=>void taction(async()=>{if(!confirm(tr?'Rezervasyon iptal edilsin mi?':'Cancel reservation?'))return;await request('/api/studio/influencer-training',{action:'cancel',id:j.id,confirmCancel:true});await tload()});row.append(b)}if(j.downloadEnabled){const b=node('button',tr?'Portre indir':'Download portrait');b.type='button';b.disabled=tbusy;b.onclick=()=>void taction(async()=>{const r=await request('/api/studio/influencer-training?download='+encodeURIComponent(j.id));if(!tvalid())return;const u=new URL(r.url);if(r.id!==j.id||!/^[a-f0-9]{64}$/.test(r.sha256)||u.origin!=='https://yahegfagwxvixjnybkaw.supabase.co'||u.pathname!=='/storage/v1/object/sign/studio-private/'+owner+'/influencer-model/'+j.id+'/00-'+r.sha256+'.png'||!u.searchParams.get('token'))throw Error('scope');const a=node('a');a.href=u.href;a.rel='noreferrer';a.download='crelavo-influencer.png';document.body.append(a);a.click();a.remove()});row.append(b)}jobHistory.append(row)}};
    const taction=async fn=>{if(tbusy||!tvalid())return;tbusy=true;renderTraining();try{await fn()}catch{if(tvalid())trainStatus.textContent=tr?'Taslak veya referans doğrulanamadı; yeniden göndermeden geçmişi yenileyin.':'Draft or references unconfirmed; refresh history before retrying.'}finally{tbusy=false;renderTraining()}};
    listRefs.onclick=()=>void taction(async()=>{const r=await request('/api/studio/spoken-customer?references=1');if(!tvalid()||!Array.isArray(r.entries))throw Error('refs');choices.replaceChildren();for(const a of r.entries){if(a.kind!=='character'||!['image/png','image/jpeg','image/webp'].includes(a.mime)||!uuid.test(a.id))continue;const c=node('input');c.type='checkbox';c.value=a.id;const l=node('label');l.style.display='block';l.append(c,node('span',a.label));choices.append(l)}if(!choices.children.length)trainStatus.textContent=tr?'Önce Elements alanına izinli portre yükleyin.':'Upload authorized portraits in Elements first.'});
    const tload=async()=>{const r=await request('/api/studio/influencer-training');if(!tvalid())return;tdraft=r.draft??null;tjobs=Array.isArray(r.jobs)?r.jobs:[];tpaid=r.trainingEnabled===true;trainStatus.textContent=tdraft?'':(tr?'Kayıtlı taslak yok.':'No saved draft.')};inspect.onclick=()=>void taction(tload);
    train.onclick=()=>void taction(async()=>{if(!tpaid||tdraft?.state!=='prepared'||activeJob()||modelJob())return;if(!confirm(tr?'1000 kredi ayırıp 10 izinli görseli Fal.ai portre model eğitimine göndermeyi onaylıyor musunuz?':'Reserve 1000 credits and send the ten authorized portraits to Fal.ai for model training?'))return;await request('/api/studio/influencer-training',{action:'train',id:crypto.randomUUID(),draftId:tdraft.id,credits:1000,confirmHold:true,confirmProviderTransfer:true});await tload()});
    reuse.onclick=()=>void taction(async()=>{const model=modelJob(),prompt=portraitPrompt.value.trim();if(!tpaid||!model||activeJob()||!prompt)return;if(!confirm(tr?'Eğitilmiş modeli Fal.ai üzerinde kullanmak ve 100 kredi ayırmak istiyor musunuz?':'Use the trained model on Fal.ai and reserve 100 credits?'))return;await request('/api/studio/influencer-training',{action:'image',id:crypto.randomUUID(),draftId:tdraft.id,modelId:model.id,prompt,credits:100,confirmHold:true,confirmProviderTransfer:true});await tload()});
    prepare.onclick=()=>void taction(async()=>{const imageIds=Array.from(choices.querySelectorAll('input:checked')).map(x=>x.value);if(!tname.value.trim()||imageIds.length!==10||new Set(imageIds).size!==10||!permission.checked||!external.checked)throw Error('consent');const r=await request('/api/studio/influencer-training',{action:'prepare',id:crypto.randomUUID(),name:tname.value.trim(),subject:subject.value,imageIds,confirmTrainingPermission:true,confirmExternalProcessing:true});if(!tvalid())return;tdraft=r.draft;if(!tdraft)throw Error('draft');permission.checked=external.checked=false;await tload();});
    drop.onclick=()=>void taction(async()=>{if(!tdraft||!confirm(tr?'Özel eğitim arşivi silinsin mi? Orijinal referanslar korunur.':'Delete the private training archive? Original references remain.'))return;await request('/api/studio/influencer-training',{action:'delete',id:tdraft.id,confirmDelete:true});if(tvalid()){tdraft=null;trainStatus.textContent=tr?'Eğitim taslağı silindi.':'Training draft deleted.'}});
    training.append(tname,subject,listRefs,choices,permissionLabel,externalLabel,prepare,inspect,drop,train,portraitPrompt,reuse,trainStatus,jobHistory);training.ontoggle=()=>{if(training.open)void taction(tload)};panel.append(training);renderTraining();

  }
  if(category==='virtual_model_studio'){const settings=panel.querySelector('[data-exclusive-settings="true"]');if(settings){const independent=node('details');independent.append(node('summary',tr?'Bağımsız avatar ve model araçları':'Independent avatar and model tools'),node('small',tr?'Bu araçlar seçilen Crelavo Exclusive karakterine bağlı değildir.':'These tools are independent of the selected Crelavo Exclusive character.'));for(const child of Array.from(panel.children)){if(child!==settings)independent.append(child)}panel.replaceChildren(settings,independent);}}
  messages.append(panel);update();
 }
 if(current.id==='music_video'&&mode==='real'&&!status?.isolatedPreview&&session){
  const tr=language==='tr',owner=session.userId,scope=epoch,category=current.id;
  const panel=node('section',undefined,'studio-music-quote');panel.style.cssText='margin:10px 0;padding:13px;border:1px solid #355475;border-radius:12px;display:grid;gap:8px';
  panel.append(node('strong','MiniMax Music 2.0'),node('small',tr?'Tek özgün şarkı · MP3 · 44,1 kHz · söz ve müzik stili. Klip üretimi ayrı.':'One original song · MP3 · 44.1 kHz · lyrics and style. Video is separate.'));
  const prompt=node('textarea');prompt.rows=3;prompt.maxLength=300;prompt.value=(project?.messages||[]).filter(m=>m.role==='user').slice(-8).map(m=>m.content).join('\n').slice(-300);prompt.placeholder=tr?'Müzik stili ve atmosfer (10–300 karakter)':'Music style and mood (10–300 characters)';
  const lyrics=node('textarea');lyrics.rows=5;lyrics.maxLength=1000;lyrics.placeholder=tr?'Özgün şarkı sözleri (10–1000 karakter)':'Original lyrics (10–1000 characters)';
  const brief=()=>({prompt:prompt.value.trim(),lyrics_prompt:lyrics.value.trim()});
  const q=node('button',tr?'Kredi teklifini kontrol et':'Check credit quote'),reserve=node('button',tr?'350 krediyi ayır ve sıraya al':'Reserve 350 credits and queue'),refresh=node('button',tr?'Şarkı geçmişi':'Song history'),msg=node('small'),history=node('div');
  for(const button of [q,reserve,refresh])button.type='button';
  reserve.disabled=true;let offer=null,working=false,revision=0;
  const valid=()=>panel.isConnected&&session?.userId===owner&&epoch===scope&&current.id===category;
  const clear=()=>{revision++;offer=null;reserve.disabled=true;};
  prompt.oninput=clear;lyrics.oninput=clear;
  const loadHistory=async()=>{if(!valid())return;refresh.disabled=true;try{const rows=await request('/api/studio/music-customer');if(!valid())return;if(!Array.isArray(rows.entries))throw Error('history');history.replaceChildren();for(const j of rows.entries){if(!/^[a-f0-9-]{36}$/i.test(j.id))continue;const line=node('div');line.append(node('small',j.state+' · '+j.credits+' '+(tr?'kredi':'credits')));if(j.cancelEnabled===true){const cancel=node('button',tr?'İptal et':'Cancel');cancel.type='button';cancel.onclick=async()=>{if(!valid()||!confirm(tr?'Rezervasyonu iptal et?':'Cancel reservation?'))return;cancel.disabled=true;try{await request('/api/studio/music-customer',{action:'cancel',id:j.id,confirmCancel:true});await loadHistory()}catch{if(valid())msg.textContent=tr?'İptal doğrulanamadı.':'Cancellation unconfirmed.'}};line.append(cancel)}if(j.downloadEnabled===true){const download=node('button',tr?'MP3 indir':'Download MP3');download.type='button';download.onclick=async()=>{if(!valid())return;download.disabled=true;try{const out=await request('/api/studio/music-customer?download='+encodeURIComponent(j.id));if(!valid())return;const u=checkedStudioFinalDelivery(out,owner,j.id,'music');const a=node('a');a.href=u.href;a.download='crelavo-song.mp3';a.rel='noreferrer';document.body.append(a);a.click();a.remove()}catch{if(valid())msg.textContent=tr?'Teslimat doğrulanamadı.':'Delivery unconfirmed.'}finally{download.disabled=false}};line.append(download)}history.append(line)}}catch{if(valid())msg.textContent=tr?'Geçmiş alınamadı.':'History unavailable.'}finally{if(valid())refresh.disabled=false}};
  refresh.onclick=loadHistory;
  q.onclick=async()=>{if(!valid()||working||brief().prompt.length<10||brief().lyrics_prompt.length<10)return;clear();const v=revision,text=JSON.stringify(brief());q.disabled=true;try{const a=await request('/api/studio/music-customer',{action:'quote',brief:JSON.parse(text)});if(!valid()||v!==revision||JSON.stringify(brief())!==text)return;if(a.credits!==350||a.spend!==false||a.productionStarted!==false)throw Error('quote');msg.textContent=a.tariffActive===true?('350 '+(tr?'kredi · Eksik: ':'credits · Shortfall: ')+a.shortfall):(tr?'Müzik üretimi henüz açık değil.':'Music generation is not enabled.');if(a.canRequestProduction===true&&/^[a-f0-9]{64}$/.test(a.planHash)){offer={id:crypto.randomUUID(),brief:JSON.parse(text),planHash:a.planHash};reserve.disabled=false}}catch{if(valid())msg.textContent=tr?'Teklif doğrulanamadı.':'Quote unconfirmed.'}finally{if(valid())q.disabled=false}};
  reserve.onclick=async()=>{if(!valid()||!offer||working||JSON.stringify(offer.brief)!==JSON.stringify(brief()))return;if(!confirm(tr?'Bir şarkı için 350 üretim kredisi ayır?':'Reserve 350 production credits for one song?'))return;const a=offer;clear();working=true;prompt.disabled=true;lyrics.disabled=true;q.disabled=true;try{const result=await request('/api/studio/music-customer',{action:'reserve',...a,confirmHold:true});if(valid()){msg.textContent=String(result.state);await loadHistory()}}catch{if(valid()){msg.textContent=tr?'İşlem doğrulanamadı; tekrar üretmeden önce geçmişi kontrol edin.':'Unconfirmed; check history before submitting again.';await loadHistory()}}finally{if(valid()){working=false;prompt.disabled=false;lyrics.disabled=false;q.disabled=false}}};
  panel.append(prompt,lyrics,q,reserve,msg,refresh,history);messages.append(panel);
 }
 if((categoryHandoff()==='video_quote'||['video','clips','video_edit','series','avatar','localization'].includes(current.kind))&&mode==='real'){
  const panel=node('section',undefined,'studio-video-plan');
  if(current.id==='campaign')panel.append(node('small',language==='tr'?'Tek kısa reklam sahnesi; ürün URL’si okunmaz, tam kampanya teslimatı değildir.':'One short ad scene; no product URL ingestion or full campaign delivery.'));
  panel.setAttribute('aria-label','Video production plan');
  panel.style.cssText='margin:10px 0;padding:13px;border:1px solid #355475;border-radius:12px;background:#121e36;display:grid;gap:8px';
  panel.appendChild(node('strong',language==='tr'?'Video üretim planı':'Video production plan'));
  // Preserve the customer's recent brief instead of treating the last "yes"
  // as a full generation prompt. The paid fields remain editable and require a quote.
  const userTurns=(project?.messages||[]).filter(item=>item.role==='user'&&typeof item.content==='string').slice(-12);
  const promptText=userTurns.map(item=>item.content.trim()).filter(Boolean).join('\n').slice(-1500);
  const model=promptText.match(/\b(magi-2|runway|kling|veo|pika|minimax|fal[.]ai)\b/i);
  const duration=promptText.match(/\b(\d{1,3})\s*(?:saniye|seconds?|secs?|sn)\b/i);
  const ratio=promptText.match(/\b(16:9|9:16|1:1|4:5)\b/);
  const quality=promptText.match(/\b(4k|1080p|720p)\b/i);
  const row=(label,value)=>{const line=node('div');line.style.cssText='display:flex;justify-content:space-between;gap:10px;border-bottom:1px solid #355475;padding:5px 0;font-size:12px';
   const head=node('span',label);head.style.color='#aeb8cc';line.append(head,node('strong',value));panel.append(line);};
  const unset=language==='tr'?'Belirtilmedi':'Not specified';
  const specs=activeVideoSelection?.specs||{};
  const seconds=Number(specs.durationSeconds);
  row(language==='tr'?'Video modeli':'Video model',specs.model||model?.[1]||unset);
  if(specs.provider)row(language==='tr'?'Sağlayıcı':'Provider',specs.provider);
  row(language==='tr'?'Süre':'Duration',Number.isFinite(seconds)&&seconds>0?seconds+'s':duration?duration[1]+'s':unset);
  row(language==='tr'?'Oran':'Aspect ratio',specs.aspectRatio||ratio?.[1]||unset);
  row(language==='tr'?'Kalite':'Quality',specs.quality||quality?.[1]||unset);
  if(activeVideoSelection){
   row(language==='tr'?'Kayıtlı çıktı':'Saved output',activeVideoSelection.title);
   row(language==='tr'?'Sahne / klip':'Scenes / clips',String(activeVideoSelection.scenes));
  }
  const controls=node('div');controls.style.cssText='display:flex;gap:7px;flex-wrap:wrap';
  const review=node('button',language==='tr'?'Planı görüntüle':'Review plan');review.onclick=()=>showAux('brief');controls.append(review);
  if(activeVideoSelection){
   const timeline=node('button',language==='tr'?'Sahneleri aç':'Open scenes');timeline.onclick=()=>showAux('timeline');controls.append(timeline);
  }
  panel.append(controls);
  if(session&&!status?.isolatedPreview){const library=node('button',language==='tr'?'Ödenmiş sahneler, avatar, müzik ve sesi editörde birleştir':'Combine paid scenes, avatar, music and narration in editor');library.type='button';library.onclick=()=>openStudioVideoEditor();panel.append(library,node('small',language==='tr'?'Kısa sahneler ayrı üretilir. Editörde en fazla 30 klip, müzik ve ses katmanları ile montaj yapılabilir; otomatik uzun film üretimi ve sınırsız MP4 dışa aktarımı değildir.':'Short scenes are generated separately. Assemble up to 30 clips with music and voice layers in the editor; not autonomous long-film generation or unlimited MP4 export.'));}
  if(categoryHandoff()==='video_quote'&&!status?.isolatedPreview){
   const tr=language==='tr',quoteOwner=session?.userId,quoteCategory=current.id;
   panel.append(node('small',tr?'Ortak kısa sahne üretimi ve video geçmişi. Bu işlem tam film, belgesel, müzik veya gerçek konum görüntüsü üretmez. Runway ilk kare görseli veya MAGI-2 ses referansı seçilebilir. Wan referans almaz.':'Shared short-scene generation and video history. This is not a full film, documentary, music or actual location footage. Runway accepts an explicitly selected first-frame image and MAGI-2 accepts a consented audio reference. Wan does not attach references.'));
   const quoteBox=node('div');quoteBox.style.cssText='display:grid;gap:8px;padding:10px;border:1px solid #355475;border-radius:10px';
   quoteBox.append(node('strong',tr?'MAGI-2 · Sunucu kredi teklifi':'MAGI-2 · Server credit quote'));
   quoteBox.append(node('small',tr?'4 saniye · 1080p · Metin veya onaylı tek MP3/WAV ses referansı. Ses dosyası 2–30 saniye, en çok 4 MiB.':'4 seconds · 1080p · Text or one approved MP3/WAV audio reference, 2–30 seconds, up to 4 MiB.'));
   const prompt=node('textarea');prompt.rows=3;prompt.maxLength=1500;prompt.value=promptText.slice(0,1500);prompt.placeholder=tr?'Video açıklamanız':'Video description';prompt.setAttribute('aria-label',prompt.placeholder);
   const aspect=node('select');aspect.setAttribute('aria-label',tr?'En-boy oranı':'Aspect ratio');for(const value of ['16:9','9:16','1:1']){const option=node('option',value);option.value=value;aspect.append(option);}
   if(['16:9','9:16','1:1'].includes(ratio?.[1]))aspect.value=ratio[1];
   const audioRef=productionAudioReference?.epoch===epoch&&productionAudioReference.owner===quoteOwner&&productionAudioReference.category===quoteCategory?productionAudioReference:null;
   const audioToggle=node('input');audioToggle.type='checkbox';audioToggle.disabled=!audioRef;
   const audioLabel=node('label');audioLabel.append(audioToggle,node('span',audioRef?(tr?'Özel ses dosyasını PoYo MAGI-2 ile paylaş: ':'Share private audio with PoYo MAGI-2: ')+audioRef.label:(tr?'İsteğe bağlı: kütüphaneden MP3/WAV ses referansı seçin.':'Optional: choose an MP3/WAV voice reference from the library.')));
   const audioParams=()=>audioToggle.checked&&audioRef&&productionAudioReference===audioRef&&audioRef.epoch===epoch?{audioReferenceId:audioRef.id,confirmAudioTransfer:true}:{};
   const quoteButton=node('button',tr?'Kredi teklifini kontrol et':'Check credit quote');quoteButton.type='button';quoteButton.disabled=!session;
   const quoteResult=node('p',tr?'Bu işlem yalnızca fiyat ve bakiyeyi kontrol eder. Kredi ayrılmaz.':'This only checks price and balance. No credits are reserved.');quoteResult.setAttribute('role','status');quoteResult.style.cssText='margin:0;overflow-wrap:anywhere';
   let quoteEpoch=0,approvedQuote=null,holdBusy=false;
   const reserveButton=node('button',tr?'600 krediyi ayır ve üretimi sıraya al':'Reserve 600 credits and queue generation');reserveButton.type='button';reserveButton.disabled=true;
   const history=node('div');history.style.cssText='display:grid;gap:8px';
   const refreshButton=node('button',tr?'Üretim geçmişini yenile':'Refresh production history');refreshButton.type='button';refreshButton.disabled=!session;
   const actionResult=node('p','');actionResult.setAttribute('role','status');
   const currentSession=()=>quoteBox.isConnected&&session?.userId===quoteOwner&&current.id===quoteCategory;
   const refreshHistory=async()=>{if(!currentSession()||!session)return;refreshButton.disabled=true;
    try{const list=await request('/api/studio/video-live-reservation');if(!currentSession())return;if(!Array.isArray(list.entries))throw Error('history_unconfirmed');
      history.replaceChildren();if(!list.entries.length)history.append(node('small',tr?'Henüz üretim yok.':'No production yet.'));
      for(const row of list.entries){if(!/^[0-9a-f-]{36}$/i.test(row.id))continue;const card=node('div');card.style.cssText='display:grid;gap:6px;border-top:1px solid #355475;padding:10px 0';
       const states={reserved:tr?'Sırada / inceleme':'Queued / review',settled:tr?'Tamamlandı':'Completed',cancelled:tr?'İptal edildi':'Cancelled',refunded:tr?'İade edildi':'Refunded'};
       card.append(node('strong',(states[row.state]||row.state)+' · '+row.duration+'s · '+row.aspect),node('small',String(row.credits)+' '+(tr?'kredi':'credits')+' · '+new Date(row.created_at).toLocaleString()));
       if(row.cancelEnabled===true){const cancel=node('button',tr?'Rezervasyonu iptal et':'Cancel reservation');cancel.type='button';cancel.onclick=async()=>{if(!currentSession()||!confirm(tr?'Bu rezervasyon iptal edilsin mi?':'Cancel this reservation?'))return;cancel.disabled=true;try{await request('/api/studio/video-live-reservation',{action:'cancel',id:row.id,confirmCancel:true});if(currentSession())await refreshHistory()}catch(_){if(currentSession())actionResult.textContent=tr?'İptal doğrulanamadı. Geçmişi kontrol edin.':'Cancellation unconfirmed. Check history.'}};card.append(cancel)}
       if(row.downloadEnabled===true){const download=node('button',tr?'MP4 indir':'Download MP4');download.type='button';download.onclick=async()=>{download.disabled=true;try{const result=await request('/api/studio/video-live-download?id='+encodeURIComponent(row.id)+'&mode=download',{});if(!currentSession())return;const u=checkedStudioVideoDelivery(result,quoteOwner,row.id,'download');const a=node('a');a.href=u.href;a.rel='noreferrer';a.download='crelavo-video.mp4';document.body.append(a);a.click();a.remove()}catch(_){if(currentSession())actionResult.textContent=tr?'Teslimat doğrulanamadı.':'Delivery unconfirmed.'}finally{download.disabled=false}};const edit=node('button',tr?'Editörde aç':'Open in editor');edit.type='button';edit.onclick=()=>{if(currentSession())openStudioVideoEditor({privateReservationId:row.id})};card.append(download,edit)}
       history.append(card);
      }
    }catch(_){if(currentSession())history.replaceChildren(node('small',tr?'Geçmiş alınamadı. Daha sonra yenileyin.':'History unavailable. Refresh to retry.'))}
    finally{if(currentSession())refreshButton.disabled=false}
   };
   refreshButton.onclick=refreshHistory;
   reserveButton.onclick=async()=>{if(!currentSession()||!approvedQuote||holdBusy)return;const a=approvedQuote;if((a.input.audioReferenceId||null)!==(audioParams().audioReferenceId||null))return;if(!confirm((tr?'600 üretim kredisi ayrılacak. Onaylıyor musunuz?':'Reserve 600 production credits?')+(a.input.audioReferenceId?(tr?' Seçilen ses PoYo ile paylaşılacak.':' Selected audio will be shared with PoYo.'):'')))return;holdBusy=true;reserveButton.disabled=true;quoteButton.disabled=true;prompt.disabled=true;aspect.disabled=true;audioToggle.disabled=true;try{const r=await request('/api/studio/video-live-reservation',{action:'reserve',id:a.id,quote:a.input,planHash:a.planHash,confirmHold:true});if(!currentSession())return;approvedQuote=null;actionResult.textContent=r.state==='reserved'?(tr?'Üretim sıraya alındı.':'Generation queued.'):(tr?'İşlem sonucu: ':'Request result: ')+String(r.state||'review');await refreshHistory()}catch(_){if(currentSession()){approvedQuote=null;actionResult.textContent=tr?'İşlem doğrulanamadı. Yeniden üretim istemeden önce geçmişi kontrol edin.':'Request unconfirmed. Check history before submitting again.';await refreshHistory()}}finally{if(currentSession()){holdBusy=false;quoteButton.disabled=false;prompt.disabled=false;aspect.disabled=false;audioToggle.disabled=!audioRef;reserveButton.disabled=true}}};
   const invalidate=()=>{quoteEpoch++;approvedQuote=null;reserveButton.disabled=true;quoteButton.disabled=!session;quoteResult.textContent=tr?'Yeni ayarlar için tekrar teklif alın.':'Request a new quote for the updated settings.';};
   prompt.addEventListener('input',invalidate);aspect.addEventListener('change',invalidate);audioToggle.addEventListener('change',invalidate);
   quoteButton.onclick=async()=>{
    const text=prompt.value.trim();if(!text){quoteResult.textContent=tr?'Video açıklaması gerekli.':'Enter a video description.';return;}
    const token=++quoteEpoch;quoteButton.disabled=true;quoteResult.textContent=tr?'Sunucu tarifesi kontrol ediliyor…':'Checking server tariff…';
    const stillCurrent=()=>quoteBox.isConnected&&quoteEpoch===token&&session?.userId===quoteOwner&&current.id===quoteCategory;
    try{const selected=audioParams();if(audioToggle.checked&&!selected.audioReferenceId)throw Error('reference_changed');const input={modelId:'magi-2',packId:'controlled_1080p_video_test',duration:4,aspect:aspect.value,prompt:text,...selected};approvedQuote=null;reserveButton.disabled=true;const q=await request('/api/studio/video-quote',input);
      if(!stillCurrent())return;
      if(q.modelId!=='magi-2'||q.packageCredits!==600||q.dispatchEnabled!==false||q.spend!==false||q.productionStarted!==false||q.audioReferenceId!==(input.audioReferenceId||null))throw Error('quote_unverified');
      const balance=q.creditCheck?.ok===true?(tr?'Bakiye yeterli.':'Balance sufficient.'):(Number.isSafeInteger(q.creditCheck?.shortfall)?(tr?'Eksik kredi: ':'Credit shortfall: ')+q.creditCheck.shortfall:(tr?'Bakiye doğrulanamadı.':'Balance unconfirmed.'));
      quoteResult.textContent=(tr?'600 üretim kredisi · ':'600 production credits · ')+balance+' '+(tr?'Üretim başlatılmadı.':'No production started.');if(q.canRequestProduction===true&&q.creditCheck?.ok===true&&/^[a-f0-9]{64}$/.test(q.planHash)){approvedQuote={id:crypto.randomUUID(),input,planHash:q.planHash};reserveButton.disabled=false;}else if(q.canRequestProduction!==true){quoteResult.textContent+=' '+(tr?'Ücretli üretim erişimi henüz doğrulanmadı.':'Paid generation access not yet verified.');}
    }catch(_error){if(stillCurrent())quoteResult.textContent=tr?'Teklif doğrulanamadı. Kredi tahsil edilmedi.':'Quote unavailable. No credits charged.';}
    finally{if(stillCurrent())quoteButton.disabled=false;}
   };
   quoteBox.append(prompt,aspect,audioLabel,quoteButton,quoteResult,reserveButton,actionResult,refreshButton,history);panel.append(quoteBox);
   const wanBox=node('div');wanBox.style.cssText='display:grid;gap:8px;padding:10px;border:1px solid #355475;border-radius:10px';
   wanBox.append(node('strong','Wan 2.2 Turbo · 480p · 5s · 16:9'));
   const wp=node('textarea');wp.rows=3;wp.maxLength=1000;wp.value=promptText.slice(0,1000);wp.placeholder=tr?'Video açıklamanız':'Video description';wp.setAttribute('aria-label',wp.placeholder);
   const wq=node('button',tr?'Wan kredi teklifini kontrol et':'Check Wan credit quote'),wr=node('button',tr?'Onayla ve üret':'Confirm and generate'),wh=node('button',tr?'Wan üretim geçmişi':'Wan production history'),ws=node('p',''),wl=node('div');let offer=null,wanBusy=false;const wCurrent=()=>wanBox.isConnected&&session?.userId===quoteOwner&&current.id===quoteCategory;ws.setAttribute('role','status');wr.disabled=true;wq.disabled=!session;wh.disabled=!session;
   wp.oninput=()=>{offer=null;wr.disabled=true;ws.textContent='';};
   const whistory=async()=>{if(!wCurrent())return;try{const res=await request('/api/studio/wan-customer');if(!wCurrent())return;wl.replaceChildren();for(const x of res.entries||[]){if(!/^[a-f0-9-]{36}$/i.test(x.id))continue;const c=node('div');c.style.cssText='display:grid;gap:5px;margin-top:8px';c.append(node('strong',String(x.state)+' · '+x.credits+' '+(tr?'kredi':'credits')));if(x.cancelEnabled){const btn=node('button',tr?'İptal et':'Cancel');btn.onclick=async()=>{if(!wCurrent()||!confirm(tr?'Rezervasyonu iptal et?':'Cancel reservation?'))return;try{await request('/api/studio/wan-customer',{action:'cancel',id:x.id,confirmCancel:true});await whistory()}catch{if(wCurrent())ws.textContent=tr?'İptal doğrulanamadı.':'Cancellation unconfirmed.'}};c.append(btn)}if(x.downloadEnabled){const btn=node('button',tr?'Editörde aç':'Open in editor');btn.onclick=()=>{if(wCurrent())openStudioVideoEditor({privateReservationId:x.id})};const dl=node('button','MP4');dl.onclick=async()=>{try{const res=await request('/api/studio/video-live-download?id='+encodeURIComponent(x.id)+'&mode=download',{});if(!wCurrent())return;const u=checkedStudioVideoDelivery(res,quoteOwner,x.id,'download');const link=node('a');link.href=u.href;link.rel='noreferrer';link.download='crelavo-wan.mp4';document.body.append(link);link.click();link.remove()}catch{if(wCurrent())ws.textContent=tr?'Teslimat doğrulanamadı.':'Delivery unconfirmed.'}};c.append(btn,dl)}wl.append(c)}}catch{if(wCurrent())ws.textContent=tr?'Geçmiş alınamadı.':'History unavailable.'}};
   wh.onclick=whistory;wq.onclick=async()=>{const text=wp.value.trim();if(!text||!wCurrent())return;offer=null;wr.disabled=true;wq.disabled=true;try{const q=await request('/api/studio/wan-customer',{action:'quote',prompt:text});if(!wCurrent()||wp.value.trim()!==text)return;if(q.spend!==false||q.productionStarted!==false||!Number.isSafeInteger(q.credits))throw Error('quote');ws.textContent=q.tariffActive===true?String(q.credits)+(tr?' kredi · Eksik: ':' credits · Shortfall: ')+q.shortfall:(tr?'Wan müşteri üretimi henüz açık değil.':'Wan customer generation is not enabled.');if(q.canRequestProduction===true&&/^[a-f0-9]{64}$/.test(q.planHash)){offer={id:crypto.randomUUID(),prompt:text,planHash:q.planHash,credits:q.credits};wr.disabled=false}}catch{if(wCurrent())ws.textContent=tr?'Teklif doğrulanamadı.':'Quote unconfirmed.'}finally{if(wCurrent())wq.disabled=false}};
   wr.onclick=async()=>{if(!wCurrent()||!offer||wanBusy)return;const q=offer;if(!confirm(String(q.credits)+(tr?' kredi ayır ve üretimi sıraya al?':' credits: reserve and queue generation?')))return;wanBusy=true;wr.disabled=true;wq.disabled=true;wp.disabled=true;try{const res=await request('/api/studio/wan-customer',{action:'reserve',id:q.id,prompt:q.prompt,planHash:q.planHash,confirmHold:true});if(wCurrent()){offer=null;ws.textContent=String(res.state);await whistory()}}catch{if(wCurrent()){offer=null;ws.textContent=tr?'İşlem doğrulanamadı; tekrar üretmeden önce geçmişi kontrol edin.':'Request unconfirmed; check history before resubmitting.';await whistory()}}finally{if(wCurrent()){wanBusy=false;wp.disabled=false;wq.disabled=false;wr.disabled=true}}};
   wanBox.append(wp,wq,wr,ws,wh,wl);panel.append(wanBox);
   {
   const runwayBox=node('div');runwayBox.style.cssText='display:grid;gap:8px;padding:10px;border:1px solid #355475;border-radius:10px';
   runwayBox.append(node('strong','Runway Gen-4.5 · 720p · 5s · 16:9'));
   const wp=node('textarea');wp.rows=3;wp.maxLength=1000;wp.value=promptText.slice(0,1000);wp.placeholder=tr?'Video açıklamanız':'Video description';wp.setAttribute('aria-label',wp.placeholder);
   const wq=node('button',tr?'Runway kredi teklifini kontrol et':'Check Runway credit quote'),wr=node('button',tr?'Onayla ve üret':'Confirm and generate'),wh=node('button',tr?'Runway üretim geçmişi':'Runway production history'),ws=node('p',''),wl=node('div');let offer=null,runwayBusy=false;const wCurrent=()=>runwayBox.isConnected&&session?.userId===quoteOwner&&current.id===quoteCategory;ws.setAttribute('role','status');wr.disabled=true;wq.disabled=!session;wh.disabled=!session;
   const ref=productionImageReference?.epoch===epoch&&productionImageReference.owner===quoteOwner&&productionImageReference.category===quoteCategory?productionImageReference:null;
   const refToggle=node('input');refToggle.type='checkbox';refToggle.disabled=!ref;
   const refLabel=node('label');refLabel.append(refToggle,node('span',ref?(tr?'Özel görseli Runway ilk karesi olarak paylaş: ':'Share private image with Runway as first frame: ')+ref.label:(tr?'Referans kütüphanesinden görsel seçin (isteğe bağlı).':'Choose an image from the reference library (optional).')));
   const refParams=()=>refToggle.checked&&ref&&productionImageReference===ref&&ref.epoch===epoch?{referenceId:ref.id,confirmReferenceTransfer:true}:{};
   wp.oninput=()=>{offer=null;wr.disabled=true;ws.textContent='';};refToggle.onchange=wp.oninput;
   const whistory=async()=>{if(!wCurrent())return;try{const res=await request('/api/studio/runway-customer');if(!wCurrent())return;wl.replaceChildren();for(const x of res.entries||[]){if(!/^[a-f0-9-]{36}$/i.test(x.id))continue;const c=node('div');c.style.cssText='display:grid;gap:5px;margin-top:8px';c.append(node('strong',String(x.state)+' · '+x.credits+' '+(tr?'kredi':'credits')));if(x.cancelEnabled){const btn=node('button',tr?'İptal et':'Cancel');btn.onclick=async()=>{if(!wCurrent()||!confirm(tr?'Rezervasyonu iptal et?':'Cancel reservation?'))return;try{await request('/api/studio/runway-customer',{action:'cancel',id:x.id,confirmCancel:true});await whistory()}catch{if(wCurrent())ws.textContent=tr?'İptal doğrulanamadı.':'Cancellation unconfirmed.'}};c.append(btn)}if(x.downloadEnabled){const btn=node('button',tr?'Editörde aç':'Open in editor');btn.onclick=()=>{if(wCurrent())openStudioVideoEditor({privateReservationId:x.id})};const dl=node('button','MP4');dl.onclick=async()=>{try{const res=await request('/api/studio/video-live-download?id='+encodeURIComponent(x.id)+'&mode=download',{});if(!wCurrent())return;const u=checkedStudioVideoDelivery(res,quoteOwner,x.id,'download');const link=node('a');link.href=u.href;link.rel='noreferrer';link.download='crelavo-runway.mp4';document.body.append(link);link.click();link.remove()}catch{if(wCurrent())ws.textContent=tr?'Teslimat doğrulanamadı.':'Delivery unconfirmed.'}};c.append(btn,dl)}wl.append(c)}}catch{if(wCurrent())ws.textContent=tr?'Geçmiş alınamadı.':'History unavailable.'}};
   wh.onclick=whistory;wq.onclick=async()=>{const text=wp.value.trim();if(!text||!wCurrent())return;offer=null;wr.disabled=true;wq.disabled=true;try{const selected=refParams();if(refToggle.checked&&!selected.referenceId)throw Error('reference_changed');const q=await request('/api/studio/runway-customer',{action:'quote',prompt:text,...selected});if(!wCurrent()||wp.value.trim()!==text||JSON.stringify(selected)!==JSON.stringify(refParams()))return;if(q.spend!==false||q.productionStarted!==false||!Number.isSafeInteger(q.credits)||q.referenceId!==(selected.referenceId||null))throw Error('quote');ws.textContent=q.tariffActive===true?String(q.credits)+(tr?' kredi · Eksik: ':' credits · Shortfall: ')+q.shortfall:(tr?'Runway müşteri üretimi henüz açık değil.':'Runway customer generation is not enabled.');if(q.canRequestProduction===true&&/^[a-f0-9]{64}$/.test(q.planHash)){offer={id:crypto.randomUUID(),prompt:text,planHash:q.planHash,credits:q.credits,...selected};wr.disabled=false}}catch{if(wCurrent())ws.textContent=tr?'Teklif doğrulanamadı.':'Quote unconfirmed.'}finally{if(wCurrent())wq.disabled=false}};
   wr.onclick=async()=>{if(!wCurrent()||!offer||runwayBusy)return;const q=offer;if((q.referenceId||null)!==(refParams().referenceId||null))return;if(!confirm(String(q.credits)+(tr?' kredi ayır ve üretimi sıraya al?':' credits: reserve and queue generation?')+(q.referenceId?(tr?' Seçilen görsel Runway ile paylaşılacak.':' Selected image will be shared with Runway.') :'')))return;runwayBusy=true;wr.disabled=true;wq.disabled=true;wp.disabled=true;refToggle.disabled=true;try{const res=await request('/api/studio/runway-customer',{action:'reserve',id:q.id,prompt:q.prompt,planHash:q.planHash,confirmHold:true,...(q.referenceId?{referenceId:q.referenceId,confirmReferenceTransfer:true}:{})});if(wCurrent()){offer=null;ws.textContent=String(res.state);await whistory()}}catch{if(wCurrent()){offer=null;ws.textContent=tr?'İşlem doğrulanamadı; tekrar üretmeden önce geçmişi kontrol edin.':'Request unconfirmed; check history before resubmitting.';await whistory()}}finally{if(wCurrent()){runwayBusy=false;wp.disabled=false;refToggle.disabled=!ref;wq.disabled=false;wr.disabled=true}}};
   runwayBox.append(wp,refLabel,wq,wr,ws,wh,wl);panel.append(runwayBox);
    if(['video','documentary','animation','music_video','drama','cinematic_video','anime_short_film','studio','stickman_animation'].includes(quoteCategory)){
      const plan=node('details');plan.style.cssText='border:1px solid #355475;border-radius:10px;padding:10px';
      plan.append(node('summary',tr?'Çok sahneli montaj planı ve revizyon':'Multi-scene assembly plan and revision'),node('small',tr?'Her satır ayrı sahne (1–30). Her sahneyi ayrı teklif ve onayla üretin. Otomatik film üretimi veya karakter tutarlılığı garantisi değildir.':'One scene per line (1–30). Each scene requires its own quote and approval. Not automatic film generation or guaranteed character consistency.'));
      const list=node('textarea');list.rows=5;list.maxLength=30030;list.placeholder=tr?'Her satırda bir sahne: mekân, karakter, hareket, kamera…':'One scene per line: location, character, motion, camera…';list.setAttribute('aria-label',list.placeholder);
      const common=node('textarea');common.rows=2;common.maxLength=300;common.placeholder=tr?'Ortak süreklilik notları · karakter, kıyafet, ses, ışık':'Shared continuity notes · character, outfit, voice, lighting';common.setAttribute('aria-label',common.placeholder);
      const select=node('select');select.setAttribute('aria-label',tr?'Sahne modeli':'Scene model');
      const specs={magi:{name:'MAGI-2',seconds:4,credits:600,res:'1080p'},wan:{name:'Wan 2.2 Turbo',seconds:5,credits:200,res:'480p'},runway:{name:'Runway Gen-4.5',seconds:5,credits:1200,res:'720p'}};
      for(const [key,model] of Object.entries(specs)){const o=node('option',model.name+' · '+model.seconds+'s · '+model.res+' · '+model.credits+(tr?' kredi':' credits'));o.value=key;select.append(o)}
      const planRatio=node('select');planRatio.setAttribute('aria-label',tr?'Sahne oranı':'Scene aspect');
      const ratios=()=>{const previous=planRatio.value;planRatio.replaceChildren();for(const v of select.value==='magi'?['16:9','9:16','1:1']:['16:9']){const o=node('option',v);o.value=v;planRatio.append(o)}if(Array.from(planRatio.options).some(o=>o.value===previous))planRatio.value=previous};
      const result=node('div'),info=node('p','');info.setAttribute('role','status');const build=node('button',tr?'Sahne planını hesapla / güncelle':'Calculate / revise scene plan');build.type='button';
      const clearDraft=node('button',tr?'Taslağı temizle':'Clear draft');clearDraft.type='button';
      // Tab memory only; exact verified session/project/category. Never send drafts to a provider.
      const draftOwner=session?.userId,projectId=project?.id||'',draftKey=JSON.stringify([draftOwner,projectId,quoteCategory]);
      const scoped=()=>currentSession()&&session?.userId===draftOwner&&(project?.id||'')===projectId;
      let overrides=[];
      const rememberDraft=()=>{if(!scoped())return;sceneDrafts.delete(draftKey);sceneDrafts.set(draftKey,{list:list.value.slice(0,30030),common:common.value.slice(0,300),model:select.value,aspect:planRatio.value,overrides:overrides.slice(0,30)});while(sceneDrafts.size>12)sceneDrafts.delete(sceneDrafts.keys().next().value)};
      const checkScenes=node('p');checkScenes.setAttribute('aria-live','polite');
      const reviewScenes=()=>{
        const lines=list.value.split('\n').map(x=>x.trim()).filter(Boolean);
        const counts=new Set(),dups=[],long=[];
        lines.forEach((line,i)=>{
          const normalized=line.toLowerCase().replace(/\s+/g,' ');
          if(counts.has(normalized))dups.push(i+1);counts.add(normalized);
          const limit=(overrides[i]||select.value)==='magi'?1500:1000;
          if(line.length+(common.value.trim()?common.value.trim().length+2:0)>limit)long.push(i+1);
        });
        checkScenes.textContent=[(tr?'Sahneler ':'Scenes ')+lines.length+'/30',lines.length>30?(tr?'En fazla 30 sahne':'Maximum 30 scenes'):'',
          dups.length?(tr?'Tekrarlanan sahneler ':'Repeated scenes ')+dups.join(', '):'',
          long.length?(tr?'Metin sınırını aşan sahneler ':'Over prompt limit ')+long.join(', '):'',
          lines.length>1&&!common.value.trim()?(tr?'Ortak karakter, kıyafet, ses ve ışık notlarını ekleyin.':'Add shared character, outfit, voice and lighting notes.'):''].filter(Boolean).join(' · ');
      };
      const invalidatePlan=()=>{reviewScenes();result.replaceChildren();info.textContent=tr?'Plan değişti; yeniden hesaplayın.':'Plan changed; recalculate.';rememberDraft()};
      select.onchange=()=>{overrides=[];ratios();invalidatePlan()};list.oninput=()=>{overrides=[];invalidatePlan()};common.oninput=planRatio.oninput=invalidatePlan;ratios();
      const draft=sceneDrafts.get(draftKey);if(draft){list.value=draft.list;common.value=draft.common;if(specs[draft.model])select.value=draft.model;ratios();if(Array.from(planRatio.options).some(o=>o.value===draft.aspect))planRatio.value=draft.aspect;overrides=draft.overrides.slice(0,30);plan.open=true;}
      clearDraft.onclick=()=>{if(!scoped())return;sceneDrafts.delete(draftKey);list.value=common.value='';overrides=[];reviewScenes();result.replaceChildren();info.textContent=tr?'Taslak temizlendi.':'Draft cleared.'};
      const targets={magi:{field:prompt,box:quoteBox,ratio:aspect},wan:{field:wanBox.querySelector('textarea'),box:wanBox},runway:{field:wp,box:runwayBox}};
      build.onclick=()=>{if(!scoped())return;result.replaceChildren();const rows=list.value.split('\n').map(x=>x.trim()).filter(Boolean),notes=common.value.trim();if(!rows.length||rows.length>30||rows.some(x=>x.length+(notes?notes.length+2:0)>1500)){info.textContent=tr?'1–30 geçerli sahne girin; metin sınırını aşmayın.':'Enter 1–30 scenes within the prompt limit.';return}
        const modelFor=i=>specs[overrides[i]]?overrides[i]:select.value;
        const summarize=()=>{const valid=rows.every((x,i)=>x.length+(notes?notes.length+2:0)<=(modelFor(i)==='magi'?1500:1000));const totals=rows.reduce((v,x,i)=>{const model=specs[modelFor(i)];return {seconds:v.seconds+model.seconds,credits:v.credits+model.credits}},{seconds:0,credits:0});info.textContent=rows.length+(tr?' sahne · ':' scenes · ')+totals.seconds+(tr?' saniye ham süre · ':' seconds raw duration · ')+totals.credits+(tr?' tahmini kredi (ses, tekrar üretim ve dışa aktarım hariç). Sunucu teklifi geçerlidir.':' estimated credits (excludes audio, regeneration and export). Server quote is authoritative.')+(valid?'':(tr?' Bazı sahneler seçili modelin metin sınırını aşıyor.':' Some scenes exceed their selected model prompt limit.'));rememberDraft()};
        rows.forEach((description,i)=>{const item=node('div'),scene=node('p',(i+1)+'. '+description),modelSelect=node('select'),use=node('button',tr?'Sahneyi model alanına aktar':'Load scene into model');modelSelect.setAttribute('aria-label',(tr?'Sahne modeli ':'Scene model ')+(i+1));for(const [key,model] of Object.entries(specs)){const o=node('option',model.name+' · '+model.seconds+'s · '+model.res+' · '+model.credits);o.value=key;modelSelect.append(o)}modelSelect.value=modelFor(i);const check=()=>{use.disabled=description.length+(notes?notes.length+2:0)>(modelFor(i)==='magi'?1500:1000)};modelSelect.onchange=()=>{if(!scoped())return;overrides[i]=modelSelect.value;reviewScenes();check();summarize()};use.type='button';use.onclick=()=>{const key=modelFor(i),target=targets[key],ratioValue=key==='magi'?planRatio.value:'16:9';if(!scoped()||use.disabled||!target.field||target.field.disabled||target.ratio?.disabled||!target.box.isConnected)return;target.field.value=notes?notes+'\n\n'+description:description;target.field.dispatchEvent(new Event('input',{bubbles:true}));if(target.ratio){target.ratio.value=ratioValue;target.ratio.dispatchEvent(new Event('change',{bubbles:true}))}target.box.scrollIntoView({block:'nearest'});target.field.focus()};check();item.append(scene,modelSelect,use);result.append(item)});summarize();
      };
      plan.append(node('small',tr?'Taslak bu sekmenin belleğinde korunur; her sahnenin modelini ayrı seçebilirsiniz. Wan ve Runway 16:9, MAGI-2 seçilen oranda çalışır.':'Draft stays in this tab; select each scene model separately. Wan and Runway use 16:9, MAGI-2 uses the selected aspect.'),list,common,checkScenes,select,planRatio,build,clearDraft,info,result);panel.append(plan);reviewScenes();if(draft&&list.value.trim())build.click();
      const batchPanel=node('details');batchPanel.append(node('summary',tr?'Sıralı otomatik sahne üretimi':'Sequential automatic scene production'),node('small',tr?'Açık onayla 1–30 metinden video sahnesi sırayla üretilir. Sekmeyi ve projeyi açık tutun. Mevcut kredi, günlük limit ve sağlayıcı kuralları geçerlidir. Belirsiz sonuçta yeniden gönderilmez. Montaj ve ses ekleme editörde yapılır.':'Approve 1–30 text-to-video scenes in order. Keep this tab and project open. Existing credit, daily and provider limits apply. Uncertain requests are never retried. Assembly and audio are handled in the editor.'));
      const from=node('input'),to=node('input');for(const e of [from,to]){e.type='number';e.min='1';e.max='30';e.step='1';e.value='1'}from.setAttribute('aria-label',tr?'İlk sahne numarası':'First scene number');to.setAttribute('aria-label',tr?'Son sahne numarası':'Last scene number');
      const beginBatch=node('button',tr?'Aralığı onayla ve sırayla üret':'Approve range and generate in order'),stopBatch=node('button',tr?'Sonraki sahneleri durdur':'Stop subsequent scenes'),openBatchEditor=node('button',tr?'Montaj editörünü aç':'Open assembly editor'),batchLog=node('div');batchLog.setAttribute('role','status');for(const b of [beginBatch,stopBatch,openBatchEditor])b.type='button';
      const recordsKey='crelavo-scene-batch-v2:'+draftKey;
      function referenceChoice(asset,title){
        const box=node('input');box.type='checkbox';box.checked=false;box.disabled=!asset;
        if(asset){const label=node('label',title+(asset.label||''));label.prepend(box);batchPanel.append(label)}
        return box
      }
      const frameChoice=referenceChoice(ref,tr?'Her sahnede Runway ilk karesi olarak paylaşın — ':'Share as first frame for every Runway scene — ');
      const voiceChoice=referenceChoice(audioRef,tr?'Her sahnede PoYo MAGI-2 ses referansı olarak paylaşın — ':'Share as audio reference for every PoYo MAGI-2 scene — ');
      const linkScenes=referenceChoice(true,tr?'Aynı modelde her sahneye önceki sahnenin metnini ekle (seçilen aralık içinde)':'Include the previous scene description within this range (same model only)');
      const inspectFrames=referenceChoice(true,tr?'Üç kareyi cihazda kontrol et. Boş veya hareketsiz görüntüde dur.':'Check three frames locally. Stop on blank or still footage.');
      async function verifySceneMedia(id,scene,inspect){
        async function checkFrames(video){
          const canvas=document.createElement('canvas');canvas.width=48;canvas.height=32;
          const ctx=canvas.getContext('2d',{willReadFrequently:true});
          let previous,changed=false,visible=false;
          for(const part of [0.15,0.5,0.85]){
            await new Promise((resolve,reject)=>{
              const timer=setTimeout(()=>reject(Error('seek')),12000);
              video.onseeked=()=>{clearTimeout(timer);resolve()};
              video.onerror=()=>{clearTimeout(timer);reject(Error('decode'))};
              video.currentTime=video.duration*part
            });
            ctx.drawImage(video,0,0,48,32);
            const pixels=ctx.getImageData(0,0,48,32).data;
            let low=255,high=0,diff=0;
            for(let i=0;i<pixels.length;i+=4){
              const light=(pixels[i]+2*pixels[i+1]+pixels[i+2])/4;
              low=Math.min(low,light);high=Math.max(high,light);
              if(previous)for(let j=i;j<i+3;j++)diff+=Math.abs(previous[j]-pixels[j])
            }
            if(high-low>10)visible=true;
            if(diff>48*32*3)changed=true;
            previous=pixels
          }
          if(!visible||!changed)throw Error('frame_review')
        }
        const delivery=await request('/api/studio/video-live-download?id='+encodeURIComponent(id)+'&mode=preview',{});
        const u=checkedStudioVideoDelivery(delivery,draftOwner,id,'preview');
        const video=document.createElement('video');
        try{
          await new Promise((resolve,reject)=>{
            const timeout=setTimeout(()=>reject(Error('timeout')),30000);
            video.onerror=()=>{clearTimeout(timeout);reject(Error('decode'))};
            video.onloadeddata=()=>{clearTimeout(timeout);resolve()};
            if(inspect)video.crossOrigin='anonymous';video.muted=true;video.playsInline=true;video.preload='auto';video.src=u.href
          });
          const [w,h]=scene.aspect.split(':').map(Number);
          if(!(video.videoWidth>0&&video.videoHeight>0&&Math.abs(video.videoWidth/video.videoHeight/(w/h)-1)<0.05&&Math.abs(video.duration-specs[scene.model].seconds)<=0.5))throw Error('media')
          if(inspect)await checkFrames(video)
        }finally{video.onseeked=null;video.onerror=video.onloadeddata=null;video.removeAttribute('src');video.load()}
      }
      function renderBatchLog(){if(!scoped())return;batchLog.replaceChildren();let rows=[];try{const raw=sessionStorage.getItem(recordsKey);if(raw&&raw.length<20000){const parsed=JSON.parse(raw);if(Array.isArray(parsed))rows=parsed.slice(-30)}}catch{}for(const r of rows){if(!r||!Number.isInteger(r.index)||!specs[r.model]||!/^[0-9a-f-]{36}$/i.test(r.id)||!['sending','reserved','settled','stopped','unconfirmed','settled_review'].includes(r.state))continue;batchLog.append(node('small','#'+r.index+' · '+specs[r.model].name+' · '+r.id.slice(0,8)+' · '+r.state))}const active=activeSceneBatches.get(draftOwner);beginBatch.disabled=Boolean(active);stopBatch.disabled=!active}
      function recordScene(row){if(session?.userId!==draftOwner)return;let rows=[];try{const raw=sessionStorage.getItem(recordsKey);if(raw&&raw.length<20000){const p=JSON.parse(raw);if(Array.isArray(p))rows=p.slice(-30)}}catch{}rows=rows.filter(x=>x?.id!==row.id);rows.push(row);sessionStorage.setItem(recordsKey,JSON.stringify(rows.slice(-30)));renderBatchLog()}
      stopBatch.onclick=()=>{const active=activeSceneBatches.get(draftOwner);if(active&&scoped()){active.stop=true;info.textContent=tr?'Yeni sahne başlatılmayacak. Gönderilmiş üretimi geçmişten kontrol edin.':'No further scenes will start. Check history for the submitted job.'}};
      openBatchEditor.onclick=()=>{if(scoped())openStudioVideoEditor()};
      beginBatch.onclick=async()=>{if(!scoped()||activeSceneBatches.has(draftOwner))return;
        const rows=list.value.split('\n').map(x=>x.trim()).filter(Boolean),notes=common.value.trim(),first=Number(from.value),last=Number(to.value);
        if(!Number.isInteger(first)||!Number.isInteger(last)||first<1||last<first||last>rows.length||rows.length>30){info.textContent=tr?'Geçerli sahne aralığı girin.':'Enter a valid scene range.';return}
        const link=linkScenes.checked,inspect=inspectFrames.checked;
        const chosen=rows.slice(first-1,last).map((text,i)=>{const model=specs[overrides[first-1+i]]?overrides[first-1+i]:select.value;return {index:first+i,model,prompt:notes?notes+'\n\n'+text:text,aspect:model==='magi'?planRatio.value:'16:9'}});
        if(link){
          if(chosen.some(r=>r.model!==chosen[0].model)){info.textContent=tr?'Bağlantı için tek model seçin.':'Choose one model for linked scenes.';return}
          for(let i=1;i<chosen.length;i++){
            chosen[i].prompt=(notes?notes+'\n\n':'')+(tr?'Önceki sahne: ':'Previous scene: ')+rows[first+i-2]+(tr?'\nKarakteri, kıyafeti ve ışığı koruyarak devam et: ':'\nContinue with consistent character, wardrobe and lighting: ')+rows[first+i-1]
          }
        }
        if(chosen.some(r=>!specs[r.model]||r.prompt.length>(r.model==='magi'?1500:1000)||!['16:9','9:16','1:1'].includes(r.aspect))){info.textContent=tr?'Sahne metni veya model geçersiz.':'Invalid scene prompt or model.';return}
        const frame=frameChoice.checked?ref:null,voice=voiceChoice.checked?audioRef:null;
        const referencesCurrent=()=> (!frame||productionImageReference===frame&&frame.owner===draftOwner&&frame.epoch===epoch)&&(!voice||productionAudioReference===voice&&voice.owner===draftOwner&&voice.epoch===epoch);
        if(!referencesCurrent()||chosen.some(r=>r.aspect!==chosen[0].aspect||frame&&r.model!=='runway'||voice&&r.model!=='magi')){info.textContent=tr?'Tüm sahneler aynı oranda olmalı. Görsel için yalnız Runway, ses için yalnız MAGI-2 seçin ve referansı kontrol edin.':'Use the same aspect ratio throughout. Check references and use only Runway for images or only MAGI-2 for audio.';return}
        const transfer=frame?'Runway · '+frame.label:voice?'PoYo MAGI-2 · '+voice.label:'';
        const cap=chosen.reduce((v,r)=>v+specs[r.model].credits,0);
        if(!confirm((link?(tr?'Önceki sahne metni aynı sağlayıcıyla paylaşılacak.\n':'Previous scene text will be shared with the same provider.\n'):'')+(transfer?(tr?'Her sahne için paylaşılacak referans — ':'Reference shared for each scene — ')+transfer+'\n':'')+(tr?'Seçilen '+chosen.length+' sahne için en fazla ':'Approve up to '+chosen.length+' scenes for a maximum of ')+cap+(tr?' üretim kredisi. Sahne metinleri seçili sağlayıcıya gönderilir. Yeni deneme öncesi geçmişi kontrol edin. Onaylıyor musunuz?':' production credits. Scene prompts are sent to the selected providers. Check history before restarting. Proceed?')))return;
        frameChoice.checked=voiceChoice.checked=false;const batch={stop:false};activeSceneBatches.set(draftOwner,batch);renderBatchLog();const live=()=>scoped()&&referencesCurrent()&&!batch.stop&&activeSceneBatches.get(draftOwner)===batch;let completed=0;
        try{
          for(const scene of chosen){if(!live())break;const model=scene.model,magi=model==='magi',endpoint=magi?'/api/studio/video-live-reservation':model==='wan'?'/api/studio/wan-customer':'/api/studio/runway-customer',input=magi?{modelId:'magi-2',packId:'controlled_1080p_video_test',duration:4,aspect:scene.aspect,prompt:scene.prompt,...(voice?{audioReferenceId:voice.id,confirmAudioTransfer:true}:{})}:{prompt:scene.prompt,...(frame?{referenceId:frame.id,confirmReferenceTransfer:true}:{})};
            const quote=await request(magi?'/api/studio/video-quote':endpoint,magi?input:{action:'quote',...input});if(!live())break;
            if(quote.canRequestProduction!==true||quote.spend!==false||quote.productionStarted!==false||!(/^[a-f0-9]{64}$/.test(quote.planHash))||(magi?(quote.packageCredits!==specs[model].credits||quote.creditCheck?.ok!==true||quote.modelId!=='magi-2'||quote.audioReferenceId!==(input.audioReferenceId||null)):(quote.credits!==specs[model].credits||quote.tariffActive!==true||quote.available<quote.credits))||model==='runway'&&quote.referenceId!==(input.referenceId||null))throw Error('quote_or_limit');
            const row={index:scene.index,model,id:crypto.randomUUID(),state:'sending'};recordScene(row);
            try{const payload=magi?{action:'reserve',id:row.id,quote:input,planHash:quote.planHash,confirmHold:true}:{action:'reserve',id:row.id,...input,planHash:quote.planHash,confirmHold:true};const response=await request(endpoint,payload);if(response.state!=='reserved'&&response.state!=='settled')throw Error('reserve_state');row.state='reserved';recordScene(row)}catch(error){row.state='unconfirmed';recordScene(row);throw error}
            const deadline=Date.now()+10*60*1000;let settled=false;
            while(live()&&Date.now()<deadline){const history=await request(endpoint);if(!live())break;if(!Array.isArray(history.entries))throw Error('history');const job=history.entries.find(x=>x.id===row.id);if(!job)throw Error('history_missing');if(job.state==='settled'&&job.downloadEnabled===true&&job.credits===specs[model].credits){row.state='settled_review';recordScene(row);try{await verifySceneMedia(row.id,scene,inspect)}catch{if(scoped())info.textContent=tr?'Üretim tamamlandı ancak video doğrulanamadı. Tekrar üretmeden geçmişten kontrol edin.':'Production settled but video verification failed. Review history before resubmitting.';return}row.state='settled';recordScene(row);completed++;settled=true;break}if(!['reserved','claimed','submitted','processing','running','queued'].includes(job.state)||['failed','refunded','cancelled','reconcile_required'].includes(job.attemptState)){row.state='unconfirmed';recordScene(row);throw Error('job_review')}await new Promise(resolve=>setTimeout(resolve,15000))}
            if(!settled){row.state='stopped';recordScene(row);break}
          }
          if(scoped())info.textContent=completed+(tr?' sahne doğrulandı. Kalanları başlatmadan önce üretim geçmişini kontrol edin.':' scenes verified. Check history before starting remaining scenes.');
        }catch{if(scoped())info.textContent=tr?'Sıralı üretim durdu: teklif, kota veya sonuç doğrulanamadı. Geçmişi incelemeden tekrar göndermeyin.':'Sequence stopped: quote, limit or result unverified. Do not resubmit before checking history.'}
        finally{if(activeSceneBatches.get(draftOwner)===batch)activeSceneBatches.delete(draftOwner);renderBatchLog()}
      };
      const firstLabel=node('label',tr?'İlk sahne ':'First scene '),lastLabel=node('label',tr?'Son sahne ':'Last scene ');firstLabel.append(from);lastLabel.append(to);batchPanel.append(firstLabel,lastLabel,beginBatch,stopBatch,openBatchEditor,batchLog);plan.append(batchPanel);renderBatchLog();
      const cloud=node('details');cloud.append(node('summary',tr?'Sunucuda arka planda sahne üretimi':'Background scene production on server'),node('small',tr?'Tarayıcı kapansa da onaylanan sahneler sırayla ilerler. Toplam kredi üst sınırı onaylanır, her sahne ayrı rezerve edilir. Kota, bakiye veya belirsiz sonuçta yeni sahne durur. Etkinse tamamlanan sahneleri tek MP4 olarak birleştirmeyi de seçebilirsiniz.':'Approved scenes run in sequence even after closing the browser. Approve a total cap; each scene is reserved separately. Quota, balance or uncertain result stops new scenes. If available, choose to assemble completed scenes into one MP4.'));
      const cloudBegin=node('button',tr?'Seçili aralığı sunucuya gönder':'Submit selected range to server'),cloudStop=node('button',tr?'Sonraki sahneleri durdur':'Stop subsequent scenes'),cloudRefresh=node('button',tr?'Sunucu geçmişini yenile':'Refresh server history'),cloudLog=node('div');cloudLog.setAttribute('role','status');for(const b of [cloudBegin,cloudStop,cloudRefresh])b.type='button';
      const assemblyChoice=node('input');assemblyChoice.type='checkbox';assemblyChoice.disabled=true;const assemblyLabel=node('label');assemblyLabel.append(assemblyChoice,node('span',tr?'Tamamlandığında tek MP4 olarak birleştir (yerel ses korunur)':'Assemble one MP4 when complete (preserve native audio)'));const assemblyDownload=node('button',tr?'Birleşik MP4 indir':'Download assembled MP4');assemblyDownload.type='button';assemblyDownload.disabled=true;const assemblyEdit=node('button',tr?'Birleşik filmi editörde aç':'Open assembled film in editor');assemblyEdit.type='button';assemblyEdit.disabled=true;
      const historyPanel=node('section'),historyLog=node('div'),historyPrev=node('button',tr?'Önceki':'Previous'),historyNext=node('button',tr?'Sonraki':'Next'),historyRefresh=node('button',tr?'Film geçmişini yenile':'Refresh film history');
      historyLog.setAttribute('role','status');for(const b of [historyPrev,historyNext,historyRefresh])b.type='button';
      historyPanel.append(node('h4',tr?'Film geçmişi':'Film history'),historyRefresh,historyLog,historyPrev,historyNext);
      let historyPage=0,historyMore=false,historyRows=[],historyBusy=false,historyLoaded=false,historyError=false;
      let serverBatch=null,serverEnabled=false,assemblyEnabled=false,serverBusy=false;
      function renderHistory(){if(!scoped())return;historyPrev.disabled=historyBusy||serverBusy||historyPage===0;historyNext.disabled=historyBusy||serverBusy||!historyMore;historyRefresh.disabled=historyBusy||serverBusy;historyLog.replaceChildren();
        if(historyBusy){historyLog.append(node('small',tr?'Yükleniyor…':'Loading…'));return}
        if(historyError)historyLog.append(node('small',tr?'Geçmiş doğrulanamadı. Yenileyin.':'History could not be verified. Refresh.'));
        else if(!historyLoaded)historyLog.append(node('small',tr?'Film geçmişini yenileyin.':'Refresh film history.'));
        else if(!historyRows.length)historyLog.append(node('small',tr?'Bu sayfada film yok.':'No films on this page.'));
        else for(const row of historyRows){const item=node('div');item.append(node('p',new Date(row.createdAt).toLocaleString(tr?'tr-TR':'en-US')+' · '+row.completed+'/'+row.total+' · '+row.state));if(row.assemblyState!=='not_requested')item.append(node('small',(tr?'Montaj: ':'Assembly: ')+row.assemblyState));if(row.assemblyReady===true){const dl=node('button',tr?'MP4 indir':'Download MP4');dl.type='button';dl.disabled=serverBusy;dl.onclick=()=>void downloadAssembly(row.id);const edit=node('button',tr?'Editörde aç':'Open in editor');edit.type='button';edit.disabled=serverBusy;edit.onclick=()=>openAssembly(row.id);item.append(dl,edit)}historyLog.append(item)}
        if(historyLoaded)historyLog.append(node('small',(tr?'Sayfa ':'Page ')+(historyPage+1)));
      }
      async function loadHistory(page){if(!scoped()||historyBusy||serverBusy||!Number.isInteger(page)||page<0||page>2000)return;historyBusy=true;historyError=false;renderHistory();
        try{const r=await request('/api/studio/server-scene-batch?history=1&page='+page);if(!scoped())return;if(r.ok!==true||r.page!==page||!Array.isArray(r.batches)||r.batches.length>8||typeof r.hasMore!=='boolean')throw Error('history');historyRows=r.batches;historyPage=page;historyMore=r.hasMore;historyLoaded=true}
        catch{if(scoped()){historyError=true;historyRows=[];historyMore=false}}finally{historyBusy=false;renderHistory()}
      }
      historyRefresh.onclick=()=>void loadHistory(historyPage);historyPrev.onclick=()=>void loadHistory(historyPage-1);historyNext.onclick=()=>void loadHistory(historyPage+1);
      const cloudActive=()=>serverBatch&&['queued','dispatching','waiting','review'].includes(serverBatch.state);
      function renderCloud(){if(!scoped())return;cloudBegin.disabled=serverBusy||!serverEnabled||Boolean(cloudActive())||activeSceneBatches.has(draftOwner);cloudStop.disabled=serverBusy||!serverBatch||!['queued','waiting','review'].includes(serverBatch.state);cloudRefresh.disabled=serverBusy;assemblyChoice.disabled=serverBusy||!assemblyEnabled;if(!assemblyEnabled)assemblyChoice.checked=false;assemblyDownload.disabled=serverBusy||serverBatch?.assemblyReady!==true;assemblyEdit.disabled=assemblyDownload.disabled;cloudLog.replaceChildren();cloudLog.append(node('small',serverEnabled?(tr?'Sunucu kuyruğu kullanılabilir.':'Server queue available.'):(tr?'Sunucu üretimi etkin değil.':'Server production not enabled.')));if(serverBatch){cloudLog.append(node('p',serverBatch.completed+'/'+serverBatch.total+' · '+serverBatch.state+' · '+serverBatch.capCredits+(tr?' kredi üst sınırı':' credit cap')));if(serverBatch.assemblyState&&serverBatch.assemblyState!=='not_requested')cloudLog.append(node('small',(tr?'Montaj: ':'Assembly: ')+serverBatch.assemblyState+(serverBatch.assemblyReady?' · '+serverBatch.assemblySeconds+' s · '+serverBatch.assemblyWidth+'×'+serverBatch.assemblyHeight:'')));if(serverBatch.state==='review')cloudLog.append(node('small',tr?'Yeni üretimden önce mevcut üretim geçmişini kontrol edin.':'Check existing production history before starting another batch.'));for(const row of serverBatch.scenes||[]){if(!specs[row.model])continue;cloudLog.append(node('small','#'+row.index+' · '+specs[row.model].name+' · '+String(row.jobId).slice(0,8)+' · '+row.state))}}}
      async function cloudLoad(){if(serverBusy||!scoped())return;serverBusy=true;renderCloud();try{const r=await request('/api/studio/server-scene-batch');if(!scoped())return;serverEnabled=r.enabled===true;assemblyEnabled=r.assemblyEnabled===true;serverBatch=r.batch??null;}catch{if(scoped())serverEnabled=false}finally{serverBusy=false;renderCloud()}}
      cloudRefresh.onclick=()=>void cloudLoad();cloud.ontoggle=async()=>{if(cloud.open){await cloudLoad();if(!historyLoaded)void loadHistory(0)}};
      cloudBegin.onclick=async()=>{if(!scoped()||serverBusy||!serverEnabled||cloudActive()||activeSceneBatches.has(draftOwner))return;
        const rows=list.value.split('\n').map(x=>x.trim()).filter(Boolean),notes=common.value.trim(),first=Number(from.value),last=Number(to.value);
        if(!Number.isInteger(first)||!Number.isInteger(last)||first<1||last<first||last>rows.length||rows.length>30){info.textContent=tr?'Geçerli sahne aralığı girin.':'Enter a valid scene range.';return}
        const scenes=rows.slice(first-1,last).map((text,i)=>{const model=specs[overrides[first-1+i]]?overrides[first-1+i]:select.value;return {index:first+i,model,prompt:notes?notes+'\n\n'+text:text,aspect:model==='magi'?planRatio.value:'16:9'}});
        if(scenes.some(r=>!specs[r.model]||r.prompt.length>(r.model==='magi'?1500:1000)||!['16:9','9:16','1:1'].includes(r.aspect))){info.textContent=tr?'Sahne metni veya model geçersiz.':'Invalid scene prompt or model.';return}
        const capCredits=scenes.reduce((v,r)=>v+specs[r.model].credits,0),assemble=assemblyEnabled&&assemblyChoice.checked;
        if(!confirm((tr?'Tarayıcı kapalı olsa da sırayla üretilecek '+scenes.length+' sahne için en fazla ':'Approve background production of '+scenes.length+' scenes, up to ')+capCredits+(tr?' kredi. Her sahne ayrı rezerve edilir; toplam bakiye önceden ayrılmaz. Metinler seçili sağlayıcılara gönderilir. Kota veya belirsizlikte durur. Onaylıyor musunuz?':' credits. Each scene is reserved separately; the full balance is not held upfront. Prompts go to selected providers. Stops at quota or uncertainty. Proceed?')))return;
        if(!scoped())return;serverBusy=true;renderCloud();try{const r=await request('/api/studio/server-scene-batch',{action:'start',id:crypto.randomUUID(),scenes,capCredits,assemble,confirmHold:true});if(scoped())serverBatch=r.batch}catch{if(scoped()){serverEnabled=false;info.textContent=tr?'Kuyruk doğrulanamadı. Tekrar göndermeden sunucu geçmişini yenileyin.':'Queue unconfirmed. Refresh server history before resubmitting.'}}finally{serverBusy=false;renderCloud()}
      };
      cloudStop.onclick=async()=>{if(!scoped()||serverBusy||!serverBatch||!['queued','waiting','review'].includes(serverBatch.state))return;const id=serverBatch.id;if(!confirm(tr?'Sonraki sahneler durdurulsun mu? Gönderilmiş üretimler mevcut kurallarla tamamlanabilir; geçmişi kontrol edin.':'Stop subsequent scenes? Submitted jobs may finish under existing rules; check history.'))return;if(!scoped())return;serverBusy=true;renderCloud();try{const r=await request('/api/studio/server-scene-batch',{action:'stop',id,confirmStop:true});if(scoped())serverBatch=r.batch}catch{if(scoped()){serverEnabled=false;info.textContent=tr?'Durdurma doğrulanamadı; geçmişi yenileyin.':'Stop unconfirmed; refresh history.'}}finally{serverBusy=false;renderCloud()}};
      async function downloadAssembly(id){if(!scoped()||serverBusy||historyBusy)return;serverBusy=true;renderCloud();renderHistory();try{const r=await request('/api/studio/server-scene-batch?download='+encodeURIComponent(id));if(!scoped())return;const u=checkedStudioVideoDelivery(r,draftOwner,id,'assembly');const a=node('a');a.href=u.href;a.rel='noopener noreferrer';a.download='crelavo-film-'+id+'.mp4';document.body.append(a);a.click();a.remove();}catch{if(scoped())info.textContent=tr?'MP4 teslimatı doğrulanamadı.':'MP4 delivery could not be verified.'}finally{serverBusy=false;renderCloud();renderHistory()}}
      function openAssembly(id){if(scoped()&&!serverBusy&&!historyBusy&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))openStudioVideoEditor({assemblyBatchId:id})}
      assemblyEdit.onclick=()=>{if(serverBatch?.assemblyReady===true)openAssembly(serverBatch.id)};
      assemblyDownload.onclick=()=>{if(serverBatch?.assemblyReady===true)void downloadAssembly(serverBatch.id)};
      cloud.append(assemblyLabel,cloudBegin,cloudStop,cloudRefresh,assemblyDownload,assemblyEdit,cloudLog,historyPanel);batchPanel.append(cloud);renderCloud();renderHistory();


    }
   }
  }
  const status=node('small',language==='tr'?'Ücretli üretim için sunucu erişimi, doğrulanmış fiyat ve açık onay gerekir.':'Paid generation requires server access, a verified price and explicit approval.');
  status.style.color='#aeb8cc';panel.append(status);
  messages.append(panel);
 }

 $('#category-title').textContent=studioCategoryLabel(current)+({en:' workspace',tr:' çalışma alanı',de:' Arbeitsbereich',es:' espacio de trabajo',fr:' espace de travail',ar:' مساحة العمل',zh:' 工作区'}[language]||' workspace');
 const fields=Object.entries(project?.snapshot.fields||{});$('#b2-context').textContent=project?project.title+'\n'+fields.map(([k,v])=>fieldLabel(k)+': '+valueLabel(k,v)).join('\n'):current.label;$('#b2-context').dataset.userContent='true';
 const title=activeVideoSelection?.title||websiteData?.title||(
 project?.title&&!/ (brief|projesi|project)$/i.test(project.title)?project.title:
 studioCategoryLabel(current)+({tr:' projesi',en:' project',de:' Projekt',es:' proyecto',fr:' projet',ar:' مشروع',zh:' 项目'}[language]||' project'));
 $('#project-title').textContent=title;
 for(const account of ['assistant','production'])$('#b2-'+account+'-balance').textContent=(language==='tr'?(account==='assistant'?'Asistan kredisi: ':'Üretim kredisi: '):language==='zh'?(account==='assistant'?'助手点数: ':'制作点数: '):(account==='assistant'?'Assistant Credits: ':'Production Credits: '))+(walletCache?walletCache[account].available:(account==='production'&&Number.isFinite(liveProductionBalance)?liveProductionBalance:'—'))+(mode==='mock'?' (mock)':'');
 $('#mode-badge').textContent=mode==='mock'?'Demo · simülasyon':'Gerçek sohbet';$('#b2-mode-note').textContent=current.id==='website'&&mode==='real'&&!status?.realEnabled
 ?'Website brief sohbeti etkin. Site üretimi için Canvas üzerindeki Website oluştur aracını kullanın; otomatik kredi tahsilatı kapalı.'
 :mode==='real'&&!status?.realEnabled?'Planlama sohbeti mevcut asistan API ile çalışır. Üretim ve kredi tahsilatı başlatılmaz; sohbet yalnız bu tarayıcı sekmesinde saklanır.'
 :mode==='mock'?(project?.advanced?.memory==='isolated_postgres'?(language==='tr'?'Yerel PostgreSQL hafızası · Yanıtlar ve bakiyeler Mock simülasyondur. Gerçek AI kapalı.':'Isolated local PostgreSQL memory · Replies and balances are Mock simulations. Real AI disabled.'):t(7)):t(8);
 const choices=$('#b2-choices');choices.replaceChildren();if(project){const missing=(window.__studioB2?.requirements?.[current.id]||[]).find(f=>f.required&&!Object.prototype.hasOwnProperty.call(project.snapshot.fields,f.id)&&!f.serverOnly);missing?.options.slice(0,5).forEach(value=>{const b=node('button',valueLabel(missing.id,value));b.disabled=busy;b.onclick=()=>{$('#prompt').value=valueLabel(missing.id,value);sendMessage()};choices.appendChild(b)});}
 $('#send').disabled=busy||!session||(mode==='mock'&&!status?.mockAllowed);$('#send').textContent=busy?t(15):t(2)+' ↗';$('#send').setAttribute('aria-busy',String(busy));$('#prompt').disabled=busy||!session;$('#prompt').placeholder=t(6);$('#b2-new-project').disabled=busy||!session;$('#b2-defaults').disabled=busy||!session;$('.assistant').setAttribute('dir',language==='ar'?'rtl':'ltr');
 if(project){const p=planning();$('#b2-context').textContent+='\n'+planSummary(p);if(p.advanced)$('#b2-context').textContent+='\n'+p.advanced.decisions.length+' '+(language==='tr'?'kayıtlı karar':'saved decisions');$('.canvas').dataset.planState=p.state;$('.canvas').dataset.briefRevision=String(p.revision);}else{delete $('.canvas').dataset.planState;delete $('.canvas').dataset.briefRevision;} if(activeView==='brief')showAux('brief');window.studioWorkspace?.refresh(project,websiteData,referenceFile);if(project){const p=planning(),caption=$('#canvas-caption');caption.textContent=caption.textContent.split(' · Brief r')[0]+' · Brief r'+p.revision+' · '+planSummary(p);} $('.chat').scrollTop=$('.chat').scrollHeight;
}
function resetProjectNav(){$('#saved-websites').replaceChildren();$('#saved-websites').hidden=true;$('#b2-projects').replaceChildren(node('option',t(17)));}
function clearCanvas(){previewEpoch++;selectedProduction=null;websiteData=null;canvasState='empty';$('#site-wrapper').replaceChildren();$('#website-pages').replaceChildren(node('option','Sayfa yok'));$('#website-pages').disabled=true;$('#preview-scale').textContent='';showCanvas('empty');}
function showCanvas(state,reason){
 canvasState=state;$('.canvas').dataset.state=state;
 $('#empty').hidden=state==='ready';$('#site-stage').hidden=state!=='ready';
 $('#canvas-source').hidden=state!=='ready';$('#website-controls').hidden=current.id!=='website';
 const locales={
  en:{ready:'Existing site · read-only',loading:'Loading…',none:'No output yet',project:'Loading saved project…',noPreview:'No website output to preview',noSource:'No verified website source is available. No additional production or charge was made.',notReady:'This project is not ready for preview.',site:'Your website Canvas is empty',other:' Canvas is empty',siteHint:'Describe your website to the assistant or open a saved project.',otherHint:'Describe the work you want to create to the assistant. No generated output is available yet.'},
  tr:{ready:'Mevcut site · salt okunur',loading:'Yükleniyor…',none:'Henüz çıktı yok',project:'Kayıtlı proje yükleniyor…',noPreview:'Bu projede görüntülenebilir Website çıktısı yok',noSource:'Doğrulanmış site kaynağı bulunamadı. Yeni üretim veya kredi tahsilatı yapılmadı.',notReady:'Proje henüz önizlemeye hazır değil.',site:'Website projen için boş bir Canvas',other:' için boş bir Canvas',siteHint:'İstediğin siteyi sağdaki asistanla konuşarak hazırlayabilir veya kayıtlı bir Website projesini açabilirsin.',otherHint:'İstediğin üretimi asistanla planlayabilirsin. Henüz bir çıktı oluşturulmadı.'}
 };
 const local=locales[language]||locales.en;
 $('#view-status').textContent=state==='ready'?local.ready:state==='loading'?local.loading:local.none;
 $('#empty-title').textContent=state==='loading'?local.project:state==='unavailable'?local.noPreview:current.id==='website'?local.site:studioCategoryLabel(current)+local.other;
 $('#empty-description').textContent=state==='loading'?local.project:state==='unavailable'?(reason==='output_not_ready'?local.notReady:local.noSource):current.id==='website'?local.siteHint:local.otherHint;
 $('#start-conversation').hidden=state==='loading';
 $('#open-projects').hidden=state==='loading'||current.id!=='website';
}
// Native Assets panel avoids navigating a full dashboard inside a srcDoc iframe.
// It uses the same owner-keyed IndexedDB records as the standalone Elements tool.
async function studioElementsDb(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('crelavo-studio-local-elements-v1',1);
  req.onupgradeneeded=()=>{
   const db=req.result;
   if(!db.objectStoreNames.contains('elements')){
    const store=db.createObjectStore('elements',{keyPath:'key'});
    store.createIndex('owner','owner',{unique:false});
   }
  };
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error);
 });
}
async function studioElementsOperation(operation,record,key){
 const db=await studioElementsDb();
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction('elements',operation==='list'?'readonly':'readwrite');
  const store=tx.objectStore('elements');
  const req=operation==='list'?store.index('owner').getAll(session.userId):
   operation==='get'?store.get(key):operation==='save'?store.put(record):store.delete(key);
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error);
 })}finally{db.close()}
}
async function showStudioElements(){
 const root=$('#aux-panel');root.hidden=false;root.style.padding='16px';root.style.overflow='auto';root.replaceChildren();
 const heading=node('h2',language==='tr'?'Elements · Referans Kütüphanesi':'Elements · Reference Library');
 const help=node('p',language==='tr'?'Karakter, ürün, mekân ve ses referanslarını bu tarayıcıda kaydedin. AI üretimine dosya gönderilmez.':'Save character, product, location and voice references in this browser. Media is not sent to AI production.');
 root.append(heading,help);
 if(!session?.userId){root.append(node('p','Sign in to access your library.'));return;}
 const cloudButton=node('button',language==='tr'?'Özel bulut referans kütüphanesi':'Private cloud reference library');
 cloudButton.type='button';cloudButton.disabled=!!status?.isolatedPreview;
 cloudButton.onclick=()=>parent.postMessage({type:'crelavo-studio-open-cloud-elements',category:current.id},parent.location.origin);
 root.append(cloudButton);
 const kinds=['character','product','location','wardrobe','voice','style','reference'];
 const controls=node('div');controls.className='studio-elements-controls';
 controls.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:14px;margin:18px 0;align-items:end;padding:16px;border-radius:13px;background:#18243d;border:1px solid #355475;max-width:100%;box-sizing:border-box';
 const category=node('select');kinds.forEach(k=>{const option=node('option',k);option.value=k;category.append(option)});
 const name=node('input');name.placeholder=language==='tr'?'Referans adı':'Reference name';name.maxLength=100;
 const description=node('input');description.placeholder=language==='tr'?'Görünüm ve tutarlılık notları':'Appearance and consistency notes';description.maxLength=500;
 const file=node('input');file.type='file';file.accept='image/*,audio/*,video/*';
 const consentWrap=node('label');const consent=node('input');consent.type='checkbox';consentWrap.append(consent,node('span',language==='tr'?'Yüz veya ses için kullanım iznim var':'I have permission to use this face or voice'));
 const save=node('button',language==='tr'?'Referansı kaydet':'Save reference');save.type='button';
 const note=node('p','');note.style.color='#dbeafe';
 const field=(title,input)=>{
  const label=node('label');label.style.cssText='display:flex;flex-direction:column;gap:7px;font-size:12px;color:#dbeafe;min-width:0';
  label.append(node('span',title),input);
  input.style.cssText='display:block;min-width:0;max-width:100%;width:100%;box-sizing:border-box;background:#101a35;color:#f8fbff;border:1px solid #355475;border-radius:8px;padding:10px;min-height:38px;font:inherit';
  return label;
 };
 file.style.height='auto';file.style.padding='8px';
 consentWrap.style.cssText='display:flex;gap:9px;align-items:center;min-height:38px;font-size:12px;color:#dbeafe';
 save.style.cssText='background:#2563eb;border:1px solid #7c5cff;color:white;padding:11px 14px;border-radius:9px;font-weight:700;min-height:40px;cursor:pointer';
 controls.append(field(language==='tr'?'Tür':'Reference type',category),
 field(language==='tr'?'Referans adı':'Reference name',name),
 field(language==='tr'?'Açıklama ve tutarlılık notları':'Description / consistency notes',description),
 field(language==='tr'?'Resim, video veya ses dosyası':'Image, video or audio file',file),consentWrap,save);
 const listing=node('div');listing.style.cssText='display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,190px),1fr));gap:12px;min-width:0';
 root.append(controls,note,listing);
 const feedback=message=>note.textContent=message;
 const render=async()=>{
  listing.replaceChildren();
  try{
   const records=await studioElementsOperation('list');
   if(!root.isConnected)return;
   const items=Array.isArray(records)?records.filter(item=>item&&item.owner===session.userId).slice(-80).reverse():[];
   if(!items.length){listing.append(node('p',language==='tr'?'Henüz kayıtlı referans yok':'No references saved yet'));return;}
   for(const item of items){
    const card=node('div');card.style.cssText='padding:11px;border:1px solid #355475;border-radius:10px;background:#121e36;min-width:0';
    const label=node('strong',String(item.name||'Reference').slice(0,100));label.style.cssText='display:block;overflow-wrap:anywhere;margin:8px 0 3px';
    if(typeof item.mime==='string'&&item.mime.startsWith('image/')&&item.blob instanceof Blob){
      const image=node('img');image.alt=String(item.name||'Reference').slice(0,80);
      image.style.cssText='display:block;width:100%;aspect-ratio:4/3;object-fit:contain;background:#0b1228;border-radius:8px';
      const localUrl=URL.createObjectURL(item.blob);image.src=localUrl;
      image.addEventListener('load',()=>URL.revokeObjectURL(localUrl),{once:true});
      image.addEventListener('error',()=>URL.revokeObjectURL(localUrl),{once:true});
      card.append(image);
    }
    card.append(label,node('small',String(item.kind||'reference')));
    const use=node('button',language==='tr'?'Brief\'te kullan':'Use in brief');use.type='button';
    use.onclick=()=>{
     const message='Reference ('+String(item.kind).slice(0,30)+'): '+String(item.name).slice(0,100)+
      (item.description?' — '+String(item.description).slice(0,400):'')+
      '\\nLocal reference notes only; file is not attached to the AI.';
     $('#prompt').value=($('#prompt').value.trim()?$('#prompt').value.trim()+'\\n':'')+message;
     showAux('canvas');$('#prompt').focus();
    };
    const remove=node('button',language==='tr'?'Sil':'Delete');remove.type='button';
    remove.onclick=async()=>{
     if(!confirm(language==='tr'?'Bu referans silinsin mi?':'Delete this reference?'))return;
     try{await studioElementsOperation('delete',null,item.key);await render()}catch(_error){feedback('Could not remove this reference.')}
    };
    const controls=node('div');controls.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin-top:10px';
    for(const button of [use,remove])button.style.cssText='font-size:11px;padding:8px;border:1px solid #355475;border-radius:7px;background:#233650;color:#fff;cursor:pointer';
    controls.append(use,remove);card.append(controls);listing.append(card);
   }
  }catch(_error){feedback(language==='tr'?'Yerel kütüphane kullanılamıyor. Tarayıcı depolamasını kontrol edin.':'Local storage unavailable. Check your browser storage settings.')}
 };
 save.onclick=async()=>{
  const media=file.files?.[0],label=name.value.trim();
  if(!media||!label){feedback('Choose a file and enter a reference name.');return;}
  if(media.size>25_000_000||!['image/','audio/','video/'].some(prefix=>media.type.startsWith(prefix))){feedback('Use an image, audio or video file smaller than 25 MB.');return;}
  if(['character','voice'].includes(category.value)&&!consent.checked){feedback('Please confirm face or voice usage permission.');return;}
  try{
   const records=await studioElementsOperation('list');
   if(Array.isArray(records)&&records.length>=80){feedback('Maximum 80 saved references.');return;}
   await studioElementsOperation('save',{
    key:session.userId+':'+crypto.randomUUID(),owner:session.userId,
    name:label.slice(0,100),description:description.value.trim().slice(0,500),
    kind:category.value,mime:media.type,size:media.size,createdAt:Date.now(),
    blob:media,permission:consent.checked
   });
   name.value='';description.value='';file.value='';consent.checked=false;
   feedback(language==='tr'?'Referans kaydedildi (yalnızca bu tarayıcı).':'Reference saved in this browser.');
   await render();
  }catch(_error){feedback('Could not save file in this browser.')}
 };
 await render();
}
function showAux(view){activeView=view;window.studioWorkspace?.setView(view);document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));$('#aux-panel').hidden=view==='canvas';if(view==='canvas')return;
 if(view==='assets'){void showStudioElements();return;}if(!['brief','assets'].includes(view)){window.studioWorkspace?.showView(view);return;}
 const root=$('#aux-panel');root.replaceChildren(node('h2',view==='brief'?'Brief & Plan':'Referanslar'));
 if(view==='brief'){const p=planning();root.appendChild(node('p',planSummary(p)));
  if(current.id!=='website'&&!status?.realEnabled&&mode==='real'&&project?.messages?.length){
   const title=node('h3','Kategori planı · sohbet taslağı');root.appendChild(title);
   const latest=[...project.messages].reverse().find(item=>item.role==='assistant');
   if(latest){const detail=node('p',latest.content);detail.style.whiteSpace='pre-wrap';root.appendChild(detail);}
   root.appendChild(node('p','Bu plan görüşme taslağıdır. Henüz onaylanmış üretim, kredi hesaplaması, dosya veya medya çıktısı yoktur.'));
  }if(current.id==='website'){const packs=window.__studioB2?.websitePacks||[];if(packs.length){const pricing=node('section');pricing.appendChild(node('h3','Website Builder paketleri'));for(const pack of packs){const option=node('button',pack.label+' — '+pack.credits+' Production Credits'+(/admin|commerce|checkout/i.test(pack.label)?' (statik üretimde desteklenmiyor)':''));option.type='button';option.disabled=busy||/admin|commerce|checkout/i.test(pack.label);option.setAttribute('aria-pressed',String(websiteSelectedPackId===pack.id));option.onclick=()=>{if(websiteSelectedPackId!==pack.id){websiteSelectedPackId=pack.id;websiteData=null;}showAux('brief');};pricing.appendChild(option);}pricing.appendChild(node('p','Seçilen paket: '+(packs.find(pack=>pack.id===websiteSelectedPackId)?.label||'Henüz seçilmedi')));pricing.appendChild(node('p','Paket seçimi taslak için kullanılır. Açık onay ayrıca alınır; bu ekranda otomatik kredi tahsilatı yapılmaz. Production Credits bakiyesi üst bölümde gösterilir.'));root.appendChild(pricing);}}if(current.id==='website'&&mode==='real'&&project&&!status?.isolatedPreview){const handoff=node('button',selectedProduction?'Website taslağını güncelle':'Website Builder taslağı oluştur');handoff.type='button';handoff.disabled=busy;handoff.onclick=()=>handoffWebsiteDraft();root.appendChild(handoff);root.appendChild(node('p','Taslak kaydı üretim başlatmaz ve kredi harcamaz. Paket seçimi ve açık onay ayrıca gereklidir.'));if(project.productionId){const review=node('button','Website taslağının onay durumunu kontrol et');review.type='button';review.disabled=busy;review.onclick=()=>reviewWebsiteDraft();root.appendChild(review);if(websiteData?.productionId===project.productionId&&websiteData.website){const w=websiteData.website;const summary=node('section');summary.appendChild(node('h3','Website üretim kontrolü'));summary.appendChild(node('p','Durum: '+String(websiteData.status||'bilinmiyor')));summary.appendChild(node('p','Paket: '+String(w.packId||'seçilmedi')+' · Ücret: '+(Number.isFinite(w.credits)?w.credits+' Production Credits':'belirlenmedi')));summary.appendChild(node('p','Onaya hazır: '+(w.review?.ready?'Evet':'Hayır')));if(Array.isArray(w.review?.blockers)&&w.review.blockers.length)summary.appendChild(node('p','Engeller: '+w.review.blockers.join(', ')));summary.appendChild(node('p','Kontrol işlemi salt okunurdur; kredi tahsilatı yapmaz.'));if(w.approvedHash===w.planHash&&w.planHash){summary.appendChild(node('p','Plan onaylandı. Ücretli üretim yalnız ayrıca başlatılır.'));if(websiteData.status==='ready'){summary.appendChild(node('p','Site hazır. Kaydedilen dosyaları açabilir veya ZIP paketini indirebilirsiniz.'));const view=node('button','Site önizlemesini aç');view.type='button';view.disabled=busy;view.onclick=()=>previewWebsite(project.productionId);summary.appendChild(view);const zip=node('button','Kaynak ZIP dosyasını indir');zip.type='button';zip.disabled=busy;zip.onclick=()=>downloadWebsiteZip(project.productionId);summary.appendChild(zip);}else if(window.__studioB2?.websitePaidReady===true){const render=node('button','Onaylanan web sitesini üret ('+w.credits+' Production Credits)');render.type='button';render.disabled=busy;render.onclick=()=>renderApprovedWebsite();summary.appendChild(render);}else{summary.appendChild(node('p','Ücretli Website üretimi henüz yayına açık değil. Onaylı plan kaydedildi; kredi tahsil edilmedi.'));}}else if(w.review?.ready&&w.planHash&&Number.isSafeInteger(w.credits)&&w.credits>0){const approve=node('button','Planı ve '+w.credits+' Production Credits tutarını onayla');approve.type='button';approve.disabled=busy;approve.onclick=()=>approveWebsitePlan();summary.appendChild(approve);}root.appendChild(summary);}}}root.dataset.planState=p.state;const fields=Object.entries(project?.snapshot.fields||{});if(!fields.length){root.appendChild(node('p','Brief henüz oluşmadı. Asistanla konuşarak proje bilgilerini ekleyebilirsin.'));return;}const dl=node('dl');fields.forEach(([k,v])=>dl.append(node('dt',fieldLabel(k)),node('dd',valueLabel(k,v))));root.append(dl,node('p',language==='tr'?'Bu bilgiler proje brief’idir; üretim sonucu değildir.':'These are project requirements, not produced artifacts.'));renderAdvancedPlan(root,p);}
 else root.appendChild(node('p',referenceFile?referenceFile.name+' — '+t(9):'Henüz referans seçilmedi. Dosya seçimi sunucuya yükleme veya üretim başlatmaz.'));
}
function planSummary(p){const a=p.advanced;return (p.state==='collecting'?(language==='tr'?'Bilgi toplanıyor · ':'Collecting requirements · ')+p.missing.length+' · ':'')+(language==='tr'?'Brief sürümü ':'Brief version ')+(a?.briefVersion??p.revision)+' · '+(a?.plan?'Plan v'+a.planVersion+' · '+a.planState:(language==='tr'?'Plan oluşturulmadı':'No plan yet'))+' · '+(language==='tr'?'Üretim kapalı':'Production disabled');}
async function planAction(operation,note){if(busy||!project||mode!=='mock')return;const seq=epoch,a=planning().advanced;busy=true;uiError='';draw();try{const data=await api({action:'plan',projectId:project.id,requestId:crypto.randomUUID(),operation,expectedPlanVersion:a?.planVersion??0,expectedPlanHash:a?.planHash??null,...(note?{note}:{}) ,mockState});if(seq!==epoch)return;remember(data);}catch(error){if(seq===epoch)showError(error);}finally{if(seq===epoch){busy=false;draw();}}}
function renderAdvancedPlan(root,p){const a=p.advanced;if(!project||mode!=='mock'||!a){root.appendChild(node('p',language==='tr'?'Gelişmiş planlama yalnız Mock modunda bağlı.':'Advanced planning is connected only in Mock mode.'));return;}
 root.append(node('h3',language==='tr'?'Kategori uzmanlığı':'Category expertise'),node('p',a.expertise));
 root.appendChild(node('p',a.memory==='isolated_postgres'?(language==='tr'?'Deterministik Mock taslak · İzole yerel PostgreSQL hafızası · Gerçek AI kapalı.':'Deterministic Mock draft · Isolated local PostgreSQL memory · Real AI disabled.'):(language==='tr'?'Deterministik taslak · İmzalı tarayıcı hafızası · Gerçek AI/veritabanı değil.':'Deterministic draft · Signed browser memory · Not real AI or durable database storage.')));
 if(a.conflicts.length)root.appendChild(node('p',(language==='tr'?'Çelişkiler: ':'Conflicts: ')+a.conflicts.map(c=>fieldLabel(c.fieldId)+' ('+c.values.join(' / ')+')').join('; ')));
 if(a.plan){const plan=a.plan;root.append(node('h3',plan.title+' · v'+plan.version),node('p',plan.expertise));const steps=node('ol');plan.steps.forEach(step=>{const item=node('li');item.append(node('strong',step.title),node('p',step.detail));steps.appendChild(item)});root.appendChild(steps);
 root.append(node('h4',language==='tr'?'Önerilen çıktılar':'Proposed outputs'),node('p',plan.outputs.join(' · ')),node('h4',language==='tr'?'Kalite kontrolleri':'Quality checks'),node('p',plan.qualityChecks.join(' · ')));
 if(plan.notes)root.appendChild(node('p',(language==='tr'?'Revizyon talebi (kural tabanlı kaydedildi): ':'Revision instructions (stored, not interpreted by a real model): ')+plan.notes));
 if(plan.blockers.length)root.appendChild(node('p',(language==='tr'?'Doğrulama bekleyen alanlar: ':'Unresolved verification: ')+plan.blockers.map(fieldLabel).join(', ')));
 }
 const controls=node('div');const button=(label,operation,disabled,note)=>{const b=node('button',label);b.type='button';b.disabled=busy||disabled;b.dataset.planAction=operation;b.onclick=()=>planAction(operation,note?.());controls.appendChild(b);};
 button(language==='tr'?'Taslak plan oluştur':'Create draft plan','create',!a.canDraft||Boolean(a.plan));button(language==='tr'?'Planı yeniden oluştur':'Rebuild plan','rebuild',!a.canDraft||!a.plan);
 button(language==='tr'?'Bu sürümü Mock olarak onayla':'Approve this version (Mock)','approve',!a.canApprove||a.approved);button(language==='tr'?'Mock onayı kaldır':'Revoke Mock approval','revoke',!a.approved);
 const note=node('textarea');note.id='advanced-plan-note';note.maxLength=1000;note.placeholder=language==='tr'?'Plan revizyon notu…':'Plan revision instructions…';note.setAttribute('aria-label',note.placeholder);note.disabled=busy;root.appendChild(note);
 button(language==='tr'?'Revizyon notuyla güncelle':'Update with revision notes','revise',!a.plan||!a.canDraft,()=>note.value.trim());const fresh=node('button',language==='tr'?'Yeni sohbet projesi':'New chat project');fresh.type='button';fresh.dataset.planAction='new_project';fresh.disabled=busy;fresh.onclick=()=>$('#b2-new-project').click();controls.appendChild(fresh);root.appendChild(controls);
 root.appendChild(node('p',language==='tr'?'Mock onay sürüme bağlıdır; brief/plan değişirse geçersiz olur. Hiçbir üretim aracı veya Production Credit işlemi bağlı değildir.':'Mock approval is tied to this version and invalidated by brief/plan changes. No production adapters or Production Credit operations are connected.'));
}
function resizePreview(){const frame=$('#website-frame');if(!frame)return;const stage=$('#site-stage'),available=Math.max(100,stage.clientWidth-24),width=device==='desktop'?1280:device==='tablet'?768:390,scale=Math.min(1,available/width),height=Math.max(160,(stage.clientHeight-50)/scale);frame.style.cssText='border:0;background:white;width:'+width+'px;height:'+height+'px;transform:scale('+scale+');transform-origin:top left';$('#site-wrapper').style.cssText='width:'+width*scale+'px;height:'+height*scale+'px';$('#preview-scale').textContent=width+'px · '+Math.round(scale*100)+'%';}
function setDevice(value){device=value;document.querySelectorAll('[data-device]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.device===device)));resizePreview();}
function installWebsite(data){websiteData=data;if(data.state!=='ready'||typeof data.html!=='string'){showCanvas('unavailable',data.reason);draw();return;}
 const doc=new DOMParser().parseFromString(data.html,'text/html');doc.querySelectorAll('script,base,iframe,object,embed,meta[http-equiv],link[rel="preload"],link[rel="modulepreload"]').forEach(n=>n.remove());doc.querySelectorAll('*').forEach(n=>{for(const a of [...n.attributes])if(/^on/i.test(a.name)||['srcdoc','formaction'].includes(a.name))n.removeAttribute(a.name)});doc.querySelectorAll('a[href]').forEach(n=>n.removeAttribute('href'));doc.querySelectorAll('form').forEach(n=>n.removeAttribute('action'));const policy=doc.createElement('meta');policy.httpEquiv='Content-Security-Policy';policy.content="default-src 'none'; style-src 'unsafe-inline' https:; img-src data: https:; font-src https:; script-src 'none'; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'";doc.head.prepend(policy);
 const frame=node('iframe');frame.id='website-frame';frame.title='Doğrulanmış Website kaynağı — salt okunur';frame.setAttribute('sandbox','');frame.referrerPolicy='no-referrer';frame.srcdoc='<!doctype html>'+doc.documentElement.outerHTML;$('#site-wrapper').replaceChildren(frame);
 const pages=$('#website-pages');pages.replaceChildren();data.pages.forEach(p=>{const option=node('option',p.label);option.value=p.path;pages.appendChild(option)});pages.disabled=false;pages.value=data.page||'index.html';showCanvas('ready');showAux('canvas');resizePreview();draw();
}
async function previewWebsite(id,page='index.html'){const seq=epoch,load=++previewEpoch;showCanvas('loading');try{const data=await request('/api/studio/website-preview?projectId='+encodeURIComponent(id)+'&page='+encodeURIComponent(page));if(seq!==epoch||load!==previewEpoch||current.id!=='website'||selectedProduction!==id)return;if(data.projectId!==id)throw Error('Önizleme proje eşleşmesi doğrulanamadı.');installWebsite({...data,page});}catch(error){if(seq===epoch&&load===previewEpoch){websiteData=null;showCanvas('unavailable');uiError=error.message;draw();}}}
// Explicit handoff to the existing Website Builder draft API. This does not approve,
// render, spend credits, or silently create a production from a chat message.
async function reviewWebsiteDraft(){
 if(busy||!session||!project||mode!=='real'||current.id!=='website'||status?.isolatedPreview||!project.productionId)return;
 const seq=epoch;busy=true;uiError='';draw();
 try{
  const result=await websiteAssistantRequest({action:'website_open',productionId:project.productionId});
  if(seq!==epoch)return;
  websiteData=result;
  selectedProduction=result.productionId;
  websiteSelectedPackId=result.website?.packId||'';
 }catch(error){if(seq===epoch)showError(error);}finally{if(seq===epoch){busy=false;draw();if(activeView==='brief')showAux('brief');}}
}
async function approveWebsitePlan(){
 if(busy||!session||!project||mode!=='real'||current.id!=='website'||status?.isolatedPreview||!project.productionId)return;
 const w=websiteData?.website;
 if(websiteData?.productionId!==project.productionId||!w?.review?.ready||!w.planHash||!w.packId||!Number.isSafeInteger(w.credits)||w.credits<=0){uiError='Önce güncel Website planını ve fiyatını kontrol edin.';draw();return;}
 const packs=window.__studioB2?.websitePacks||[];
 const pack=packs.find(p=>p.id===w.packId&&p.credits===w.credits&&!/admin|commerce|checkout/i.test(p.label));
 if(!pack){uiError='Paket veya kredi fiyatı değişmiş. Planı yeniden kontrol edin.';draw();return;}
 const productionId=project.productionId,planHash=w.planHash,credits=w.credits;
 const confirmed=window.confirm(pack.label+' paketini '+credits+' Production Credits tutarıyla onaylıyor musunuz? Bu işlem site üretimini BAŞLATMAZ ve kredi HARCAMAZ.');
 if(!confirmed)return;
 const seq=epoch;busy=true;uiError='';draw();
 try{
  const result=await websiteAssistantRequest({action:'website_approve',productionId,planHash});
  if(seq!==epoch)return;
  if(result.productionId!==productionId||result.website?.approvedHash!==planHash)throw Error('Website onayı doğrulanamadı. Planı yeniden açın.');
  websiteData=result;
  uiError='Website planı onaylandı. Gerçek üretim ve kredi tahsilatı henüz başlatılmadı.';
 }catch(error){if(seq===epoch){websiteData=null;showError(error);}}finally{if(seq===epoch){busy=false;draw();if(activeView==='brief')showAux('brief');}}
}
let websiteSelectedPackId='';
async function downloadWebsiteZip(id){
 if(busy||!session?.accessToken||mode!=='real'||current.id!=='website'||status?.isolatedPreview||id!==selectedProduction)return;
 const seq=epoch;busy=true;uiError='';draw();
 try{
  const response=await fetch('/api/productions/'+encodeURIComponent(id)+'/delivery?file=zip',{method:'GET',headers:{Authorization:'Bearer '+session.accessToken},credentials:'include',redirect:'error',cache:'no-store'});
  if(!response.ok||!/^application\/zip(?:;|$)/i.test(response.headers.get('content-type')||''))throw Error('ZIP paketi henüz teslimata hazır değil ('+response.status+').');
  const file=await response.blob();if(seq!==epoch)return;
  if(file.size===0||file.size>25000000)throw Error('ZIP paket boyutu beklenen aralıkta değil.');
  const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download='crelavo-website-'+id+'.zip';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
 }catch(error){if(seq===epoch)showError(error);}finally{if(seq===epoch){busy=false;draw();}}
}
async function renderApprovedWebsite(){
 if(window.__studioB2?.websitePaidReady!==true||busy||!session||!project||mode!=='real'||current.id!=='website'||status?.isolatedPreview||!project.productionId)return;
 const w=websiteData?.website;
 if(websiteData?.productionId!==project.productionId||w?.approvedHash!==w?.planHash||!w?.planHash||!Number.isSafeInteger(w.credits)||w.credits<=0){uiError='Güncel plan onayı gerekli.';draw();return;}
 const pack=(window.__studioB2?.websitePacks||[]).find(p=>p.id===w.packId&&p.credits===w.credits&&!/admin|commerce|checkout/i.test(p.label));
 if(!pack){uiError='Paket fiyatı değişti. Yeniden onaylayın.';draw();return;}
 if(!window.confirm('Bu web sitesinin üretimi için '+w.credits+' Production Credits rezervasyonu yapılacaktır. Üretim başarılı olursa kredi tahsil edilir. Başlatılsın mı?'))return;
 const seq=epoch,productionId=project.productionId,planHash=w.planHash;
 busy=true;uiError='';draw();
 try{
  const result=await websiteAssistantRequest({action:'render',productionId,planHash});
  if(seq!==epoch)return;
  if((result.state!=='ready'&&result.status!=='ready')||result.productionId!==productionId)throw Error('Website teslimatı henüz doğrulanmadı. Tekrar üretim başlatmayın; proje durumunu kontrol edin.');
  const fresh=await websiteAssistantRequest({action:'website_open',productionId});
  if(seq!==epoch)return;
  if(fresh.productionId!==productionId)throw Error('Website proje bağlantısı doğrulanamadı.');
  websiteData=fresh;
  uiError='Web sitesi hazır. Kaydedilmiş projeden önizleme ve ZIP teslimatını açabilirsiniz.';
 }catch(error){if(seq===epoch){websiteData=null;showError(error);}}
 finally{if(seq===epoch){busy=false;draw();if(activeView==='brief')showAux('brief');}}
}

async function handoffWebsiteDraft(){
 if(busy||!session||!project||mode!=='real'||current.id!=='website'||status?.isolatedPreview)return;
 const fields=project.snapshot?.fields||{};
 if(typeof fields.brief!=='string'||!fields.brief.trim()||typeof fields.business_name!=='string'||!fields.business_name.trim()){
  uiError='Önce proje fikrini ve işletme adını tamamlayın.';draw();return;
 }
 const seq=epoch;busy=true;uiError='';draw();
 try{
  const websiteBrief={brand:fields.business_name,brief:fields.brief,...(fields.audience?{audience:String(fields.audience)}:{}),...(fields.site_type?{siteType:String(fields.site_type)}:{}),...(fields.design_style?{style:String(fields.design_style)}:{}),...(fields.pages?{pages:String(fields.pages)}:{}),...(fields.language?{locale:String(fields.language)}:{})};
  if(project.productionId&&selectedProduction!==project.productionId)throw Error('Website proje bağlantısı güncel değil. Taslağı yeniden açıp kontrol edin.');
  const packs=window.__studioB2?.websitePacks||[];
  const chosen=packs.find(pack=>pack.id===websiteSelectedPackId);
  if(!chosen)throw Error('Önce Website paketini seçin.');
  if(/admin|commerce|checkout/i.test(chosen.label))throw Error('Bu paket statik Website üretiminde desteklenmiyor.');
  const result=await websiteAssistantRequest({action:'revise',prompt:fields.brief,packId:chosen.id,websiteBrief,...(project.productionId&&selectedProduction===project.productionId?{productionId:project.productionId}:{})});
  if(seq!==epoch)return;
  if(!result.productionId)throw Error('Website taslağı kimliği alınamadı.');
  if(!status?.realEnabled){applyWebsiteChat(result);}
  else {
    const linked=await api({action:'bind_website',projectId:project.id,productionId:result.productionId});
    if(seq!==epoch)return;
    remember(linked);
  }
  selectedProduction=result.productionId;
  websiteData=result;
  websiteSelectedPackId=result.website?.packId||chosen.id;
  showCanvas('unavailable','output_not_ready');
  uiError='Website Builder taslağı ve seçilen paket kaydedildi. Üretim başlatılmadı, kredi harcanmadı. Güncel planı kontrol ederek ayrıca onaylayın.';
 }catch(error){if(seq===epoch)showError(error);}finally{if(seq===epoch){busy=false;draw();if(activeView==='brief')showAux('brief');}}
}
async function createProject(productionId){const seq=epoch;const data=await api({action:'create',...(productionId?{productionId}:{})});if(seq!==epoch)return;pending=null;remember(data);}
async function restore(){const seq=epoch;try{let saved=null;try{saved=JSON.parse(sessionStorage.getItem(key())||'null');}catch(_error){/* Continue without persisted conversation when browser storage is blocked. */}if(saved){const data=await api({action:'load',projectId:saved.projectId,...(saved.mockState?{mockState:saved.mockState}:{})});if(seq!==epoch)return;remember(data);if(current.id==='website'&&data.project.productionId){selectedProduction=data.project.productionId;await previewWebsite(selectedProduction);}}else await createProject();}catch(error){if(seq===epoch)showError(error)}}
function showError(error){uiError=error.message;draw();}
async function openWebsite(id){
 epoch++;project=null;websiteData=null;mockState='';pending=null;busy=false;uiError='';clearCanvas();selectedProduction=id;showAux('canvas');showCanvas('loading');draw();
 const seq=epoch;const preview=previewWebsite(id);
 try{
  if(current.id==='website'&&!status?.realEnabled){
   const result=await websiteAssistantRequest({action:'website_open',productionId:id});
   if(seq===epoch)applyWebsiteChat(result);
  }else await createProject(id);
 }catch(error){
  if(seq===epoch&&current.id==='website'&&!status?.realEnabled){
   uiError='Eski Website Builder projesi: Canvas önizlemesini ve Website oluştur aracını kullanabilirsiniz.';draw();
  }else if(seq===epoch)showError(error);
 }
 await preview;
}
function applyWebsiteChat(result){
 if(!result||!result.productionId||!result.website)throw Error('Website sohbet projesi doğrulanamadı.');
 const b=result.website.brief||{};
 const fields={};
 const mapping={brief:'brief',brand:'business_name',audience:'audience',siteType:'site_type',style:'design_style',locale:'language'};
 Object.keys(mapping).forEach(key=>{if(typeof b[key]==='string'&&b[key].trim())fields[mapping[key]]=b[key]});
 if(Array.isArray(b.pages)&&b.pages.length)fields.pages=b.pages.join(', ');
 if(Array.isArray(b.features)&&b.features.length)fields.features_and_integrations=b.features.join(', ');
 const messages=Array.isArray(result.website.messages)?result.website.messages
   .filter(item=>item&&['user','assistant'].includes(item.role)&&typeof item.content==='string').slice(-30):[];
 const previous=project?.id===result.productionId?project:null;
 project={id:result.productionId,userId:session.userId,categoryId:'website',title:result.title||'Website projesi',
  productionId:result.productionId,snapshot:{categoryId:'website',revision:(previous?.snapshot?.revision||0)+1,fields},
  messages};
 serverPlanning=null;
 websiteData=result;
 selectedProduction=result.productionId;
 websiteSelectedPackId=result.website.packId||websiteSelectedPackId;
 if(result.status==='ready'){
  void previewWebsite(result.productionId);
 }else{
  // A revised brief is not a published website. Never leave a previous
  // production's preview visible against a new draft.
  if(canvasState==='ready'){
   $('#site-wrapper').replaceChildren();
   $('#website-pages').replaceChildren(node('option','Sayfa yok'));
   $('#website-pages').disabled=true;
   showCanvas('unavailable','output_not_ready');
  }
 }
 draw();
}
function websiteAssistantRequest(payload){
 return request('/api/assistant-work',{category:'website',type:'Website',prompt:'',...payload});
}
async function restoreCloudReferenceSelection(){
 if(!session||mode!=='real'||status?.isolatedPreview)return;
 const seq=epoch,owner=session.userId,category=current.id;
 const storageKey='crelavo-studio-cloud-reference-v1';
 let picked;try{picked=JSON.parse(sessionStorage.getItem(storageKey)||'null')}catch{return}
 if(!picked)return;
 if(picked.owner!==owner){try{sessionStorage.removeItem(storageKey)}catch{}return;}
 if(picked.category!==category||typeof picked.id!=='string'||! /^[a-f0-9-]{36}$/i.test(picked.id))return;
 try{
  const result=await request('/api/studio/reference-context?id='+encodeURIComponent(picked.id));
  if(seq!==epoch||session?.userId!==owner||current.id!==category)return;
  const ref=result.reference;
  if(ref?.id!==picked.id||ref.storageConfirmed!==true||result.providerAttached!==false||result.spend!==false)throw Error('reference_unconfirmed');
  const note=language==='tr'?'Özel referans: ':'Private reference: ';
  const details=note+ref.label+' — '+ref.kind+(ref.description?' — '+ref.description:'');
  const prompt=$('#prompt');
  if(!prompt.value.includes(details))prompt.value=(prompt.value?prompt.value+'\n':'')+details;
  const eligible=current.id!=='website'&&!status?.realEnabled&&['image/png','image/jpeg','image/webp'].includes(ref.mime)&&Number.isSafeInteger(ref.bytes)&&ref.bytes>0&&ref.bytes<=4*1024*1024;
  assistantImageReference=eligible?{id:ref.id,epoch:seq,owner,category,label:ref.label}:null;
  productionImageReference=eligible&&categoryHandoff()==='video_quote'?{id:ref.id,epoch:seq,owner,category,label:ref.label}:null;
  const audioEligible=categoryHandoff()==='video_quote'&&ref.kind==='voice'&&['audio/mpeg','audio/wav'].includes(ref.mime)&&Number.isSafeInteger(ref.bytes)&&ref.bytes>0&&ref.bytes<=4*1024*1024;
  productionAudioReference=audioEligible?{id:ref.id,epoch:seq,owner,category,label:ref.label}:null;
  $('#b2-attachment').textContent=eligible?(language==='tr'?'Görsel seçildi. Gönderirken OpenAI ile paylaşım onayı alınacak.':'Image selected. Sending requires permission to share with OpenAI.'):(language==='tr'?'Referans özel depoda doğrulandı; dosya henüz modele aktarılmadı.':'Private reference storage confirmed; media is not attached to a model.');
  if(audioEligible)$('#b2-attachment').textContent=language==='tr'?'Özel ses seçildi. MAGI-2 teklifinde aktarım onayı verin.':'Private audio selected. Confirm transfer in the MAGI-2 quote.';
  if(eligible||audioEligible){const remove=node('button',language==='tr'?'Referansı ayır':'Detach reference');remove.type='button';remove.onclick=()=>{assistantImageReference=null;productionImageReference=null;productionAudioReference=null;$('#b2-attachment').textContent='';draw();};$('#b2-attachment').append(' ',remove);}
  sessionStorage.removeItem(storageKey);
  draw();prompt.focus();
 }catch(error){if(seq===epoch){uiError=language==='tr'?'Özel referans doğrulanamadı. Referans kütüphanesini kontrol edin.':'Private reference could not be verified. Check the library.';draw();}}
}
function localCategoryKey(){return 'crelavo-studio-category-chat:'+session?.userId+':'+current.id;}
function restoreLocalCategoryChat(){
 if(current.id==='website'||!session||status?.realEnabled)return;
 let saved=null;try{saved=JSON.parse(sessionStorage.getItem(localCategoryKey())||'null');}catch(_error){}
 const envelope=saved&&typeof saved==='object'&&!Array.isArray(saved)&&saved.owner===session.userId&&saved.category===current.id&&/^[a-f0-9-]{36}$/i.test(saved.id||'')&&Number.isSafeInteger(saved.version)&&saved.version>=0?saved:null;
 const source=envelope?.messages||(Array.isArray(saved)?saved:[]);
 const messages=(Array.isArray(source)?source:[]).filter(item=>item&&['user','assistant'].includes(item.role)&&typeof item.content==='string')
  .slice(-24).map(item=>({role:item.role,content:item.content.slice(0,6000)}));
 project={id:envelope?.id||crypto.randomUUID(),userId:session.userId,categoryId:current.id,title:typeof envelope?.title==='string'?envelope.title.slice(0,120):current.label,
  productionId:null,snapshot:{categoryId:current.id,revision:messages.length,fields:{}},messages,cloudVersion:envelope?.version||0,cloudDirty:!!messages.length&&(!envelope||envelope.dirty!==false)};
 serverPlanning=null;walletCache=null;draw();
}
function cloudCategoryMode(){return mode==='real'&&!status?.realEnabled&&current.id!=='website'&&!!session;}
function applyCloudThread(thread){
 if(!thread||typeof thread.id!=='string'||!Number.isSafeInteger(thread.version)||thread.version<1||!Array.isArray(thread.messages))throw Error('Sohbet kaydı doğrulanamadı.');
 const messages=thread.messages.filter(m=>m&&['user','assistant'].includes(m.role)&&typeof m.content==='string').slice(-24);
 project={id:thread.id,userId:session.userId,categoryId:current.id,title:thread.title||current.label,productionId:null,
 snapshot:{categoryId:current.id,revision:messages.length,fields:{}},messages,cloudVersion:thread.version,cloudDirty:false};
 serverPlanning=null;walletCache=null;saveLocalCategoryChat();draw();
}
async function restoreCloudCategoryChat(){
 if(!cloudCategoryMode())return;
 const seq=epoch;restoreLocalCategoryChat();busy=true;draw();
 try{
  const data=await request('/api/studio/category-chat-memory',{action:'list',category:current.id});
  if(seq!==epoch||!cloudCategoryMode())return;
  // Never overwrite a draft whose previous save failed, even when another device
  // has a newer version. The user can retry or explicitly save a separate copy.
  if(project?.cloudDirty){uiError=language==='tr'?'Bu sekmede kaydedilmemiş sohbet var. Taslağınız korundu.':'This tab has an unsaved conversation. Your draft is preserved.';return;}
  const latest=project?.cloudVersion>0?{id:project.id}:data.threads?.[0];
  if(latest){const loaded=await request('/api/studio/category-chat-memory',{action:'load',category:current.id,id:latest.id});if(seq===epoch&&cloudCategoryMode())applyCloudThread(loaded.thread);}
 }catch(error){if(seq===epoch)uiError=language==='tr'?'Sunucu sohbet kaydı yüklenemedi; bu sekmedeki taslak korunuyor.':'Saved chat unavailable; this tab retains the draft.';}
 finally{if(seq===epoch){busy=false;draw();}}
}
async function saveCloudCategoryChat(){
 if(!cloudCategoryMode()||!project||!project.messages?.length)return;
 const seq=epoch,id=project.id,version=project.cloudVersion||0;
 project.cloudDirty=true;saveLocalCategoryChat();
 let messages=project.messages.slice(-24).map(m=>({role:m.role,content:m.content.slice(0,6000)}));
 while(messages.length>2&&new TextEncoder().encode(JSON.stringify(messages)).length>85000)messages=messages.slice(2);
 const data=await request('/api/studio/category-chat-memory',{action:'save',category:current.id,id,version,title:String(project.title||current.label).slice(0,120),messages});
 if(seq===epoch&&project?.id===id){if(data.version!==version+1)throw Error('Sohbet kaydı doğrulanamadı.');project.cloudVersion=data.version;project.cloudDirty=false;saveLocalCategoryChat();}
}
function saveLocalCategoryChat(){
 if(current.id==='website'||!session||!project)return;
 try{sessionStorage.setItem(localCategoryKey(),JSON.stringify({owner:session.userId,category:current.id,id:project.id,version:project.cloudVersion||0,dirty:project.cloudDirty!==false,title:project.title,messages:project.messages.slice(-24)}));}catch(_error){}
}
async function recoverCloudDraft(asCopy){
 if(busy||!cloudCategoryMode()||!project?.cloudDirty)return;
 const seq=epoch;
 if(asCopy){project.id=crypto.randomUUID();project.cloudVersion=0;saveLocalCategoryChat();}
 busy=true;uiError='';draw();
 try{await saveCloudCategoryChat();}catch(error){if(seq===epoch)uiError=language==='tr'?'Sunucu kaydı doğrulanamadı. Taslak korunuyor; gerekirse ayrı kopya kaydedin.':'Save unconfirmed. Draft retained; save a separate copy if necessary.';}
 finally{if(seq===epoch){busy=false;draw();}}
}
async function sendMessage(defaults=[]){
 const message=$('#prompt').value.trim();if(!message||busy||!session)return;
 const seq=epoch;
 const image=assistantImageReference?.epoch===seq&&assistantImageReference.owner===session.userId&&assistantImageReference.category===current.id&&cloudCategoryMode()?assistantImageReference:null;
 if(image&&!confirm(language==='tr'?'Bu özel görselin küçültülmüş kopyasını yalnızca bu sohbet mesajını analiz etmek için OpenAI ile paylaşmayı onaylıyor musunuz? Üretim başlatılmaz.':'Share a resized copy of this private image with OpenAI for this message only? No production will start.'))return;
 busy=true;uiError='';draw();
 try{
  if(current.id==='website'&&mode==='real'&&!status?.realEnabled){
   const result=await websiteAssistantRequest({action:'revise',prompt:message,
     ...(websiteData?.website&&websiteData.productionId?{productionId:websiteData.productionId}:{})});
   if(seq!==epoch)return;
   $('#prompt').value='';pending=null;applyWebsiteChat(result);return;
  }
  if(mode==='real'&&!status?.realEnabled&&current.id!=='website'){
   if(!project||project.categoryId!==current.id)restoreLocalCategoryChat();
   const history=(project?.messages||[]).slice(-12);
   const response=await request('/api/assistant-work',{category:current.id,type:current.label,
     prompt:message,messages:history,render:false,...(image?{referenceId:image.id,analyzeReference:true}:{})});
   if(seq!==epoch)return;
   if(typeof response.reply!=='string'||!response.reply.trim()||response.spend!==false||response.category!==current.id||response.handoff!==categoryHandoff()||(image&&response.referenceSent!==true))
     throw Error('Planlama sohbeti yanıtı doğrulanamadı; üretim yapılmadı.');
   project.messages=[...(project.messages||[]),{role:'user',content:message},
     {role:'assistant',content:response.reply.slice(0,6000)}].slice(-24);
   project.snapshot.revision+=1;project.cloudDirty=true;
   if(image&&assistantImageReference===image){assistantImageReference=null;$('#b2-attachment').textContent=language==='tr'?'Görsel bu sohbet mesajında modele gönderildi. Üretim yapılmadı.':'Image sent to the model for this message. No production started.';}
   $('#prompt').value='';pending=null;saveLocalCategoryChat();try{await saveCloudCategoryChat();}catch(error){if(seq===epoch)uiError=language==='tr'?'Yanıt hazır; sunucuya kaydedilemedi. Sekme taslağı korunuyor.':'Reply ready; server save failed. The tab draft is retained.';}if(seq===epoch)draw();return;
  }
  if(!project)await createProject();
  if(seq!==epoch||!project)return;
  const signature=JSON.stringify([project.id,message,defaults]);
  if(!pending||pending.signature!==signature)pending={signature,requestId:crypto.randomUUID()};
  const data=await api({action:'message',projectId:project.id,requestId:pending.requestId,message,acceptedDefaults:defaults,...(mockState?{mockState}:{})});
  if(seq!==epoch)return;$('#prompt').value='';pending=null;remember(data);
 }catch(error){if(seq===epoch)showError(error)}
 finally{if(seq===epoch){busy=false;draw();}}
}
async function savedConversations(){if(cloudCategoryMode()){const seq=epoch,data=await request('/api/studio/category-chat-memory',{action:'list',category:current.id});if(seq!==epoch)return;const select=$('#b2-projects');select.replaceChildren(node('option',t(17)));for(const thread of data.threads||[]){const o=node('option',thread.title+' · '+String(thread.updated_at||'').slice(0,10));o.value=thread.id;select.appendChild(o);}return;}if(current.id==='website'&&!status?.realEnabled){await savedWebsites();return;}if(mode==='mock'){await restore();return;}const seq=epoch,data=await api({action:'projects'});if(seq!==epoch)return;const select=$('#b2-projects');select.replaceChildren(node('option',t(17)));for(const p of data.projects||[]){const o=node('option',p.title);o.value=p.id;select.appendChild(o);}}
async function loadReadyVideoCanvas(){
 if(!session||!current||!['video','clips','video_edit','series','avatar','localization'].includes(current.kind))return;
 const startEpoch=epoch;
 const loading=$('#view-status');if(loading)loading.textContent=language==='tr'?'Videolar yükleniyor…':'Loading saved videos…';
 const empty=$('#empty-title');if(empty)empty.textContent=language==='tr'?'Kayıtlı videolar yükleniyor…':'Loading saved video projects…';
 try{
  const results=await request('/api/studio/video-library');
  if(startEpoch!==epoch||!session||current.kind!=='video'&&
    !['clips','video_edit','series','avatar','localization'].includes(current.kind))return;
  window.studioWorkspace?.showVideoLibrary(Array.isArray(results.projects)?results.projects:[]);
  if(results.projects?.length)$('#view-status').textContent=results.projects.length+' saved video outputs';
 }catch(error){
  if(startEpoch!==epoch)return;
  window.studioWorkspace?.showVideoLibrary([]);
  const note=$('#view-status');
  if(note)note.textContent='Video library unavailable';
 }
}
async function savedWebsites(){if(status?.isolatedPreview){uiError='İzole Preview: Production projelerine erişim kapalı; yalnızca demo brief ve plan gösterilir.';draw();return;} if(current.id!=='website'){await savedConversations();return;}const seq=epoch;const root=$('#saved-websites');root.hidden=false;root.replaceChildren(node('span','Projeler yükleniyor…'));const data=await request('/api/websites?user_id='+encodeURIComponent(session.userId));if(seq!==epoch)return;root.replaceChildren();if(!data.websites?.length)root.appendChild(node('span','Henüz kayıtlı Website yok.'));for(const item of data.websites||[]){const button=node('button',item.title||'Website projesi');button.dataset.productionId=item.id;button.onclick=()=>openWebsite(item.id).catch(showError);root.appendChild(button);}}
function tools(){const root=$('#category-tools');root.replaceChildren(node('strong',localizedUi(current.panel.title)));current.panel.tools.forEach(name=>{const button=node('button',localizedUi(name));const free=['Responsive preview','Device preview','Platform preview','Review evidence','Review language','Review tasks','Review script'].includes(name);button.disabled=!free;button.dataset.tool=name;button.dataset.requiresProduction=String(!free);button.title=free?'Ücretsiz çalışma alanı görünümü':'Bu araç bu aşamada bağlı değil; üretim veya kredi işlemi yapılmaz.';if(free)button.onclick=()=>showAux(name.includes('preview')?'canvas':name.includes('evidence')?'assets':'brief');root.appendChild(button);});}
function studioWebsiteBrief(){
 const stored=websiteData?.website?.brief||{};
 const fields=project?.snapshot?.fields||{};
 const entries=value=>Array.isArray(value)?value:String(value||'').split(',').map(item=>item.trim()).filter(Boolean);
 return {
  brand:stored.brand||fields.business_name||'',
  brief:stored.brief||fields.brief||'',
  audience:stored.audience||fields.audience||'',
  siteType:stored.siteType||fields.site_type||'',
  style:stored.style||fields.design_style||'',
  pages:entries(stored.pages||fields.pages),
  features:entries(stored.features||fields.features_and_integrations)
 };
}
function openFunctionalWebsiteBuilder(panel='builder'){
 if(current.id!=='website')return;
 activeView='builder';
 document.querySelectorAll('[data-view]').forEach(button=>button.classList.remove('active'));
 const root=$('#aux-panel');
 root.hidden=false;
 root.replaceChildren();
 root.style.padding='0';
 root.style.overflow='hidden';
 const frame=document.createElement('iframe');
 frame.id='studio-website-builder-frame';
 frame.title='Crelavo Website Builder: gerçek üretim, önizleme, revizyon ve ZIP';
 frame.src='/dashboard/website-builder';
 frame.setAttribute('loading','eager');
 frame.style.cssText='display:block;width:100%;height:100%;border:0;background:#070b18';
 frame.addEventListener('load',()=>{
  if(!frame.isConnected||!frame.contentWindow)return;
  frame.contentWindow.postMessage({type:'crelavo-studio-website-brief',brief:studioWebsiteBrief()},parent.location.origin);
  if(selectedProduction&&canvasState==='ready')
   frame.contentWindow.postMessage({type:'crelavo-studio-website-open',productionId:selectedProduction,panel:typeof panel==='string'?panel:'builder'},parent.location.origin);
 });
 root.appendChild(frame);
}
addEventListener('message',event=>{
 const library=$('#aux-panel iframe[src="/dashboard/studio-elements"]');
 if(!session||!library||event.origin!==parent.location.origin||
     event.source!==library.contentWindow||
     event.data?.type!=='crelavo-studio-asset-reference'||
     event.data.owner!==session.userId)return;
 const name=typeof event.data.name==='string'?event.data.name.trim().slice(0,100):'';
 const kind=typeof event.data.kind==='string'?event.data.kind.trim().slice(0,30):'';
 const description=typeof event.data.description==='string'?event.data.description.trim().slice(0,400):'';
 if(!name||!/^(character|product|location|wardrobe|voice|style|reference)$/.test(kind))return;
 const next='Reference ('+kind+'): '+name+(description?' — '+description:'')+
  '\\nNote: source file is saved locally; file content is not attached to the AI.';
 const composer=$('#prompt');
 composer.value=(composer.value.trim()?composer.value.trim()+'\\n':'')+next;
 composer.focus();
 showAux('canvas');
});
function openStudioImageEditor(){
 if(!session||!['image','character','brand'].includes($('.studio')?.dataset?.kind||''))return;
 activeView='image-editor';
 const root=$('#aux-panel');root.replaceChildren();root.hidden=false;
 root.style.padding='0';root.style.overflow='hidden';
 const frame=node('iframe');frame.id='studio-image-editor-frame';
 frame.title='Crelavo local image editor';frame.src='/dashboard/studio-image-editor';
 frame.setAttribute('loading','eager');
 frame.style.cssText='display:block;width:100%;height:100%;border:0;background:#0f1b3d';
 root.append(frame);
}
addEventListener('crelavo-studio-open-image-editor',openStudioImageEditor);
function openStudioVideoEditor(options){
 if(!session||(categoryHandoff()!=='video_quote'&&!['video','clips','video_edit','series','avatar','localization'].includes(current.kind)))return;
 activeView='video-editor';
 const root=$('#aux-panel');
 root.replaceChildren();
 root.hidden=false;
 root.style.padding='0';
 root.style.overflow='hidden';
 const frame=node('iframe');
 frame.id='studio-video-editor-frame';
 frame.title='Crelavo local video timeline editor';
 const privateId=options?.privateReservationId,assemblyId=options?.assemblyBatchId,uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 const handoff=uuid.test(assemblyId||'')&&!privateId?'&assemblyBatchId='+encodeURIComponent(assemblyId):uuid.test(privateId||'')&&!assemblyId?'&privateReservationId='+encodeURIComponent(privateId):'';
 frame.src='/dashboard/studio-video-editor?uiLang='+encodeURIComponent(language)+'&studioCategory='+encodeURIComponent(current.id)+handoff;
 frame.setAttribute('loading','eager');
 frame.style.cssText='display:block;border:0;width:100%;height:100%;background:#0b1228';
 root.append(frame);
}
addEventListener('crelavo-studio-open-video-editor',openStudioVideoEditor);
function studioWebsiteAction(action){
 if(current.id!=='website'||!session)return;
 if(['edit','history','design','create'].includes(action)){openFunctionalWebsiteBuilder(action==='history'?'history':'editor');return;}
 if(action==='zip'&&selectedProduction&&canvasState==='ready'){
  void downloadWebsiteZip(selectedProduction);return;
 }
 if(action==='preview'&&selectedProduction)void previewWebsite(selectedProduction);
}
addEventListener('crelavo-studio-action',event=>{
 const action=event?.detail?.action;
 if(typeof action==='string')studioWebsiteAction(action);
});
function setup(){
 window.studioWorkspace?.configure(current,project,websiteData,referenceFile);
  if(!$('#advanced-open-plan')){const b=node('button','≡');b.id='advanced-open-plan';b.type='button';b.title='Brief & Plan';b.setAttribute('aria-label','Brief & Plan');b.onclick=()=>showAux('brief');$('.canvas-rail').appendChild(b);}
 const studioLang=$('#studio-ui-language');if(studioLang){studioLang.value=language;studioLang.onchange=()=>setStudioLanguage(studioLang.value);}
 updateStudioLanguage();
 const lang=$('#b2-language');lang.replaceChildren();['tr','en','de','es','fr','ar'].forEach(code=>{const o=node('option',code.toUpperCase());o.value=code;lang.appendChild(o)});lang.value=language;lang.onchange=()=>setStudioLanguage(lang.value);
 // Use the original top-toolbar Create action, not an extra button
 // pasted over the reference Canvas artwork.
 $('#exclusive-header-button')?.remove();if(current.id==='virtual_model_studio'){const b=node('button',language==='tr'?'Karakter değiştir':'Change character');b.id='exclusive-header-button';b.type='button';b.onclick=()=>{setPanel('canvas');showAux('canvas');$('#exclusive-character-canvas select')?.focus()};$('.global-modes').append(b);}
 const createControl=$('[data-global="create"]');
 if(createControl){
  createControl.disabled=current.id!=='website';
  createControl.title=current.id==='website'?'Open Website Builder':'Production not enabled for this category';
  createControl.onclick=current.id==='website'?openFunctionalWebsiteBuilder:null;
 }
 $('#website-builder-open')?.remove();
 if(current.id==='website'){
  if(!$('#website-builder-rail')){
   const button=node('button','▣');
   button.id='website-builder-rail';button.type='button';button.title='Website Builder';
   button.onclick=openFunctionalWebsiteBuilder;
   $('.canvas-rail').appendChild(button);
  }
 }else $('#website-builder-rail')?.remove();
 const modes=$('#b2-mode');modes.replaceChildren();['mock','real'].forEach(value=>{const o=node('option',value==='mock'?'Mock demo':'Real AI');o.value=value;o.disabled=value==='mock'?!status?.mockAllowed:false;modes.appendChild(o)});modes.value=mode;modes.onchange=()=>{mode=modes.value;epoch++;project=null;mockState='';walletCache=null;pending=null;busy=false;uiError='';resetProjectNav();clearCanvas();setup();if(status?.realEnabled||mode==='mock'&&status?.mockAllowed)restore();else if(current.id!=='website')void restoreCloudCategoryChat()};
 $('#b2-new-project').onclick=()=>{if(busy)return;if(project?.cloudDirty&&!confirm(language==='tr'?'Bu sekmede kaydedilmemiş sohbet var. Yeni proje açmak için taslağı bırakmak istiyor musunuz?':'Unsaved conversation. Discard the tab draft and open a new project?'))return;epoch++;project=null;websiteData=null;selectedProduction=null;mockState='';pending=null;uiError='';clearCanvas();draw();if(!status?.realEnabled){if(current.id==='website'){$('#prompt').focus();return;}try{sessionStorage.removeItem(localCategoryKey());}catch(_error){}restoreLocalCategoryChat();$('#prompt').focus();return;}createProject().catch(showError)};
 $('#b2-defaults').onclick=()=>{const list=Object.keys(window.__studioB2?.defaults?.[current.id]||{});if(!list.length)return;$('#prompt').value=language==='tr'?'Önerilen varsayılanları kullan.':'Use the proposed defaults.';sendMessage(list)};
 $('#b2-projects').onfocus=()=>savedConversations().catch(showError);$('#b2-projects').onchange=async()=>{const value=$('#b2-projects').value;if(!value||busy)return;if(project?.cloudDirty&&!confirm(language==='tr'?'Kaydedilmemiş taslağı bırakıp kayıtlı sohbeti açmak istiyor musunuz?':'Discard the unsaved draft and open the saved conversation?'))return;epoch++;clearCanvas();const seq=epoch;try{if(cloudCategoryMode()){busy=true;draw();try{const data=await request('/api/studio/category-chat-memory',{action:'load',category:current.id,id:value});if(seq===epoch)applyCloudThread(data.thread);}finally{if(seq===epoch){busy=false;draw();}}return;}const data=await api({action:'load',projectId:value});if(seq!==epoch)return;remember(data);if(current.id==='website'&&project.productionId){selectedProduction=project.productionId;await previewWebsite(selectedProduction)}}catch(error){if(seq===epoch)showError(error)}};
 $('#send').onclick=()=>sendMessage();$('#prompt').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();sendMessage()}};
 $('#file').accept=current.panel.accept||'image/*,audio/*,video/*,.pdf,.txt';$('#file').onchange=()=>{assistantImageReference=null;productionImageReference=null;productionAudioReference=null;referenceFile=$('#file').files?.[0]||null;$('#b2-attachment').textContent=referenceFile?referenceFile.name+' — '+t(9):'';window.studioWorkspace?.refresh(project,websiteData,referenceFile);if(activeView==='assets')showAux('assets')};$('#b2-file-button').onclick=()=>$('#file').click();$('#add-reference').onclick=()=>$('#file').click();
 $('#b2-saved-sites').onclick=()=>savedWebsites().catch(showError);$('#open-projects').onclick=()=>{if(innerWidth<=900)setPanel('categories');savedWebsites().catch(showError)};$('#start-conversation').onclick=()=>{if(innerWidth<=900)setPanel('assistant');$('#prompt').focus()};$('#studio-home').onclick=()=>setPanel('canvas');document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>showAux(b.dataset.view));document.querySelectorAll('[data-device]').forEach(b=>b.onclick=()=>setDevice(b.dataset.device));$('#website-pages').onchange=()=>{if(selectedProduction)previewWebsite(selectedProduction,$('#website-pages').value)};$('#refresh-preview').onclick=()=>{if(selectedProduction)previewWebsite(selectedProduction,$('#website-pages').value||'index.html');else showCanvas('empty')};tools();showCanvas(canvasState);draw();
}
addEventListener('crelavo-studio-video-metadata',event=>{
 const data=event.detail||{};
 if(!activeVideoSelection||activeVideoSelection.id!==data.id)return;
 const specs={...(activeVideoSelection.specs||{})};
 const duration=Number(data.durationSeconds);
 if(!Number.isFinite(Number(specs.durationSeconds))||Number(specs.durationSeconds)<=0)
  if(Number.isFinite(duration)&&duration>0&&duration<=7200)specs.durationSeconds=Math.round(duration*10)/10;
 if(!specs.aspectRatio&&typeof data.aspectRatio==='string'&&data.aspectRatio.length<30)
  specs.aspectRatio=data.aspectRatio;
 activeVideoSelection={...activeVideoSelection,specs};
 draw();
});
addEventListener('crelavo-studio-video-selected',event=>{
 if(!current||!['video','clips','video_edit','series','avatar','localization'].includes(current.kind))return;
 const detail=event.detail||{};
 if(typeof detail.id!=='string'||typeof detail.title!=='string')return;
 activeVideoSelection={id:detail.id,title:detail.title,scenes:Number(detail.scenes)||1,
  specs:detail.specs&&typeof detail.specs==='object'?detail.specs:{}};
 $('#project-title').textContent=detail.title;
 draw();
});
const originalSelect=selectCategory;selectCategory=function(...args){epoch++;assistantImageReference=null;productionImageReference=null;productionAudioReference=null;activeVideoSelection=null;project=null;mockState='';pending=null;busy=false;uiError='';referenceFile=null;$('#file').value='';$('#b2-attachment').textContent='';resetProjectNav();originalSelect(...args);clearCanvas();showAux('canvas');setup();if(session){
 if(status?.realEnabled||mode==='mock'&&status?.mockAllowed)restore();
 else if(current.id!=='website')void restoreCloudCategoryChat();
 void loadReadyVideoCanvas();
}};send=()=>sendMessage();
// Only accept a finished production ID from the currently mounted, same-origin
// Website Builder frame. The preview endpoint independently verifies ownership.
addEventListener('message',event=>{
 const builder=$('#studio-website-builder-frame');
 if(event.origin!==parent.location.origin||!builder||event.source!==builder.contentWindow||
    !['crelavo-studio-website-created','crelavo-studio-website-updated'].includes(event.data?.type))return;
 const id=String(event.data.productionId||'');
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return;
 if(current.id!=='website'||!session)return;
 selectedProduction=id;
 websiteData=null;
 showAux('canvas');
 void previewWebsite(id);
});
addEventListener('resize',resizePreview);new ResizeObserver(resizePreview).observe($('.canvas'));
addEventListener('message',async event=>{if(event.source!==parent||event.origin!==parent.location.origin||event.data?.type!=='crelavo-studio-session')return;const incoming=event.data.accessToken&&event.data.userId?{accessToken:event.data.accessToken,userId:event.data.userId}:null;if(session&&incoming&&session.userId===incoming.userId){session=incoming;return;}epoch++;sceneDrafts.clear();for(const batch of activeSceneBatches.values())batch.stop=true;assistantImageReference=null;productionImageReference=null;productionAudioReference=null;session=incoming;status=null;walletCache=null;liveProductionBalance=null;$('#prompt').value='';$('#file').value='';$('#b2-attachment').textContent='';referenceFile=null;project=null;mockState='';busy=false;pending=null;uiError='';resetProjectNav();clearCanvas();setup();if(!session)return;try{status=await request('/api/studio/conversation');
 try{
  const credits=await request('/api/credits/balance?user_id='+encodeURIComponent(session.userId));
  liveProductionBalance=Number.isFinite(credits.available)?credits.available:null;
 }catch(_error){liveProductionBalance=null;}
 setup();
 if(status.realEnabled||status.mockAllowed){
  await restore();
 }else{
  uiError='';
  if(current.id!=='website')await restoreCloudCategoryChat();
  else draw();
  void loadReadyVideoCanvas();
 }await restoreCloudReferenceSelection();}catch(error){showError(error)}});
let localeRefreshPending=false,localeRefreshActive=false;
const localizeObserver=new MutationObserver(()=>{
 if(localeRefreshActive||localeRefreshPending)return;
 localeRefreshPending=true;
 requestAnimationFrame(()=>{
  localeRefreshPending=false;
  localeRefreshActive=true;
  try{updateStudioLanguage()}finally{localeRefreshActive=false}
 });
});
// Only new DOM content is localized. Observing each text mutation caused
// repeated translations and visible flicker during initial loading.
localizeObserver.observe(document.body,{subtree:true,childList:true});
setup();
updateStudioLanguage();
})();`;