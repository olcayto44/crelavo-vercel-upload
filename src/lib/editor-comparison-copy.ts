// Original editorial selection criteria; checked against official product documentation on 2026-12-28.
import type {AlternativePage} from "./alternative-pages";
export const editorComparisonSlugs=["capcut-alternative","descript-alternative","invideo-alternative","kapwing-alternative","pictory-alternative","veed-alternative"] as const;
const sources=["https://www.capcut.com/tools/desktop-ai-power","https://www.descript.com/tools/video-editor","https://invideo.io/tools/script-generator/","https://www.kapwing.com/ai","https://pictory.ai/bloggers","https://www.veed.io/tools/add-subtitles"] as const;
const copy={
  "en": [
    [
      "AI video editing, automatic captions and reframing",
      "Use one authorized landscape product clip to make a vertical social version with CapCut. Check whether the subject stays in frame, captions preserve product names, and the export has the expected quality and usage terms."
    ],
    [
      "Transcript-based video and audio editing",
      "Use the same interview in Descript and remove a repeated sentence through the transcript. Check the resulting cut, speech continuity, audio quality and manual correction options."
    ],
    [
      "Prompt and script-based video assembly",
      "Give Invideo the same product brief, audience, duration and voice requirements. Review the script, scene selection, pronunciation and the rights and provenance of media before accepting the export."
    ],
    [
      "Browser-based timeline editing, clipping and resizing",
      "Prepare a short and a vertical variant from the same footage in Kapwing. Inspect timeline edits, safe text areas, subtitle timing and whether team feedback is included in the final approved version."
    ],
    [
      "Turning written posts and scripts into narrated videos",
      "Use the same authorized article in Pictory and compare the source with the resulting scene sequence. Check factual omissions, relevance and licenses of visuals, narration and captions."
    ],
    [
      "AI captions with editable timing and separate subtitle export",
      "Use the same spoken clip in VEED to create subtitles and a captioned social version. Check technical terms, timing, brand styling and whether the chosen plan includes the required SRT, VTT or video export."
    ]
  ],
  "tr": [
    [
      "Yapay zekâ video düzenleme, otomatik altyazı ve kadraj değiştirme",
      "CapCut ile izinli bir yatay ürün videosundan dikey sosyal medya sürümü hazırlayın. Ürünün kadrajda kalmasını, altyazıda marka adlarının doğruluğunu, çıktı kalitesini ve kullanım koşullarını kontrol edin."
    ],
    [
      "Konuşma metni üzerinden video ve ses düzenleme",
      "Descript’te aynı röportajın konuşma dökümünden tekrar eden bir cümleyi çıkarın. Kesme noktasını, konuşma akışını, ses kalitesini ve elle düzeltme seçeneklerini kontrol edin."
    ],
    [
      "Komut ve senaryo temelli video oluşturma",
      "Invideo’ya aynı ürün briefini, hedef kitleyi, süreyi ve seslendirme isteğini verin. Teslimden önce senaryoyu, sahne seçimini, telaffuzu ve kullanılan medyanın kaynağı ile haklarını inceleyin."
    ],
    [
      "Tarayıcıda zaman çizelgesi, klip oluşturma ve yeniden boyutlandırma",
      "Kapwing’de aynı görüntüden kısa ve dikey sürüm hazırlayın. Zaman çizelgesi düzenini, güvenli metin alanlarını, altyazı zamanlamasını ve ekip geri bildirimlerinin son onaylı sürüme yansımasını kontrol edin."
    ],
    [
      "Makale ve senaryodan seslendirmeli video oluşturma",
      "Pictory’de aynı izinli makalenin video sahnelerini kaynakla karşılaştırın. Atlanan bilgileri, görsellerin ilgisini ve kullanım haklarını, seslendirmeyi ve altyazıları inceleyin."
    ],
    [
      "Düzenlenebilir zamanlamalı AI altyazı ve ayrı altyazı dosyası",
      "VEED’de aynı konuşmalı klip için altyazı ve sosyal medya sürümü oluşturun. Teknik terimleri, zamanlamayı, marka stilini ve seçilen planın gereken SRT, VTT veya video çıktısını içerip içermediğini kontrol edin."
    ]
  ],
  "de": [
    [
      "KI-Videobearbeitung, automatische Untertitel und Bildausschnitt",
      "Erstellen Sie mit CapCut aus demselben autorisierten Produktclip im Querformat eine Hochkantversion. Prüfen Sie Motivposition, Produktnamen in Untertiteln, Exportqualität und Nutzungsbedingungen."
    ],
    [
      "Video- und Audiobearbeitung über das Transkript",
      "Entfernen Sie in Descript aus demselben Interview einen wiederholten Satz über das Transkript. Prüfen Sie Schnitt, Sprachfluss, Tonqualität und manuelle Korrekturen."
    ],
    [
      "Videoerstellung anhand von Prompts und Skripten",
      "Geben Sie Invideo dasselbe Produktbriefing mit Zielgruppe, Dauer und Stimme. Prüfen Sie Skript, Szenenauswahl, Aussprache sowie Herkunft und Rechte der Medien vor der Abnahme."
    ],
    [
      "Browserbasierter Videoschnitt, Clips und Formatwechsel",
      "Erstellen Sie in Kapwing aus demselben Material eine kurze und eine vertikale Fassung. Prüfen Sie die Timeline, sichere Textbereiche, Untertiteltiming und umgesetztes Teamfeedback."
    ],
    [
      "Aus Artikeln und Skripten vertonte Videos erstellen",
      "Vergleichen Sie in Pictory die Szenenfolge eines autorisierten Artikels mit dem Ausgangstext. Prüfen Sie ausgelassene Fakten, Relevanz und Lizenzen der Bilder, Vertonung und Untertitel."
    ],
    [
      "KI-Untertitel mit bearbeitbarem Timing und separatem Export",
      "Erstellen Sie in VEED aus demselben gesprochenen Clip Untertitel und eine Social-Media-Fassung. Prüfen Sie Fachbegriffe, Timing, Markenstil und ob der Tarif SRT, VTT oder den gewünschten Videoexport umfasst."
    ]
  ],
  "fr": [
    [
      "Montage vidéo IA, sous-titres automatiques et recadrage",
      "Avec CapCut, adaptez le même clip produit horizontal autorisé en version verticale. Vérifiez le cadrage du sujet, les noms de produits dans les sous-titres, la qualité d’export et les droits d’utilisation."
    ],
    [
      "Montage audio et vidéo à partir de la transcription",
      "Dans Descript, retirez une phrase répétée du même entretien via le texte transcrit. Vérifiez la coupe, la fluidité de la parole, le son et les possibilités de correction manuelle."
    ],
    [
      "Création vidéo à partir d’instructions et de scripts",
      "Donnez à Invideo le même brief produit, le public, la durée et la voix souhaitée. Contrôlez le script, le choix des scènes, la prononciation, la provenance et les droits des médias avant validation."
    ],
    [
      "Montage sur navigateur, découpage et redimensionnement",
      "Dans Kapwing, créez une version courte et une verticale avec les mêmes rushes. Vérifiez la timeline, les zones de texte sûres, la synchronisation des sous-titres et l’intégration des retours de l’équipe."
    ],
    [
      "Transformer articles et scripts en vidéos narrées",
      "Dans Pictory, comparez la suite de scènes produite à partir d’un article autorisé avec le texte source. Vérifiez les omissions, la pertinence et les droits des visuels, la narration et les sous-titres."
    ],
    [
      "Sous-titres IA au timing modifiable et export séparé",
      "Dans VEED, créez des sous-titres et une version sociale du même clip parlé. Vérifiez les termes techniques, le timing, le style de marque et la présence de l’export SRT, VTT ou vidéo dans le forfait choisi."
    ]
  ],
  "es": [
    [
      "Edición de vídeo con IA, subtítulos automáticos y reencuadre",
      "Con CapCut adapta el mismo vídeo horizontal de producto autorizado a una versión vertical. Comprueba el encuadre, los nombres de producto en los subtítulos, la calidad y las condiciones de exportación."
    ],
    [
      "Edición de audio y vídeo mediante transcripciones",
      "En Descript elimina una frase repetida de la misma entrevista desde la transcripción. Revisa el corte, la continuidad de la voz, la calidad del audio y la corrección manual."
    ],
    [
      "Creación de vídeos a partir de instrucciones y guiones",
      "Da a Invideo el mismo brief del producto, público, duración y voz deseada. Comprueba el guion, las escenas, la pronunciación, la procedencia y los derechos de los medios antes de aprobar."
    ],
    [
      "Edición en navegador, clips y cambio de formato",
      "En Kapwing crea una versión corta y otra vertical del mismo material. Revisa la línea de tiempo, las zonas seguras del texto, la sincronía de subtítulos y los comentarios incorporados del equipo."
    ],
    [
      "Conversión de artículos y guiones en vídeos narrados",
      "En Pictory compara las escenas de un artículo autorizado con el texto fuente. Revisa datos omitidos, pertinencia y licencias de imágenes, narración y subtítulos."
    ],
    [
      "Subtítulos IA con tiempos editables y archivo independiente",
      "En VEED crea subtítulos y una versión social del mismo clip hablado. Comprueba términos técnicos, tiempos, estilo de marca y si el plan incluye la exportación SRT, VTT o vídeo necesaria."
    ]
  ],
  "zh": [
    [
      "AI 视频剪辑、自动字幕与画幅重构",
      "用 CapCut 将同一获授权的横屏商品素材制作成竖屏版本。检查主体是否出框、字幕中的商品名、实际导出质量及使用条款。"
    ],
    [
      "基于转写文本的视频与音频剪辑",
      "在 Descript 中通过转写文本删除同一采访中的重复句子。检查剪切点、语音连贯性、音质和人工修正选项。"
    ],
    [
      "基于提示词和脚本的视频制作",
      "为 Invideo 提供同一商品简报、受众、时长和配音要求。验收前核对脚本、场景选择、发音及媒体来源和使用权。"
    ],
    [
      "浏览器视频时间线、片段剪辑与画幅调整",
      "在 Kapwing 中用同一素材制作短版和竖屏版。检查时间线、文字安全区、字幕同步及团队反馈是否落实到最终版本。"
    ],
    [
      "将文章或脚本转换为配音视频",
      "在 Pictory 中用同一获授权文章生成视频，并对比原文与场景顺序。检查遗漏事实、素材相关性和授权、配音及字幕。"
    ],
    [
      "可调整时间轴并独立导出的 AI 字幕",
      "在 VEED 中为同一口播片段制作字幕及社交媒体版本。检查专业术语、同步、品牌样式，以及套餐是否包含所需 SRT、VTT 或视频导出。"
    ]
  ],
  "ar": [
    [
      "تحرير الفيديو بالذكاء الاصطناعي والترجمة التلقائية وإعادة التأطير",
      "استخدم CapCut لتحويل مقطع منتج أفقي مصرح به إلى نسخة عمودية. تحقق من بقاء المنتج داخل الإطار وصحة الأسماء في الترجمة وجودة التصدير وحقوق الاستخدام."
    ],
    [
      "تحرير الفيديو والصوت من خلال النص المفرغ",
      "في Descript احذف جملة مكررة من المقابلة نفسها عبر النص المفرغ. تحقق من نقطة القطع واستمرارية الكلام وجودة الصوت وخيارات التصحيح اليدوي."
    ],
    [
      "إنشاء الفيديو من التعليمات والنصوص",
      "أعط Invideo موجز المنتج نفسه والجمهور والمدة والصوت المطلوب. راجع النص والمشاهد والنطق ومصدر الوسائط وحقوقها قبل الموافقة."
    ],
    [
      "تحرير الفيديو عبر المتصفح واقتطاع المقاطع وتغيير الأبعاد",
      "في Kapwing أنشئ نسخة قصيرة وأخرى عمودية من اللقطات نفسها. تحقق من الخط الزمني ومناطق النص الآمنة وتوقيت الترجمة وإدراج ملاحظات الفريق."
    ],
    [
      "تحويل المقالات والنصوص إلى فيديوهات بسرد صوتي",
      "في Pictory قارن تسلسل المشاهد لمقال مصرح به مع النص الأصلي. تحقق من المعلومات المحذوفة وملاءمة الصور وتراخيصها والسرد والترجمة."
    ],
    [
      "ترجمة نصية بالذكاء الاصطناعي بتوقيت قابل للتحرير وتصدير مستقل",
      "في VEED أنشئ ترجمة ونسخة اجتماعية للمقطع الصوتي نفسه. تحقق من المصطلحات والتوقيت وهوية العلامة وما إذا كانت الباقة تتضمن تصدير SRT أو VTT أو الفيديو المطلوب."
    ]
  ],
  "nl": [
    [
      "AI-videobewerking, automatische ondertiteling en herkadrering",
      "Maak met CapCut van dezelfde toegestane horizontale productclip een verticale versie. Controleer het onderwerp in beeld, productnamen in ondertitels, exportkwaliteit en gebruiksvoorwaarden."
    ],
    [
      "Video en audio bewerken via het transcript",
      "Verwijder in Descript een herhaalde zin uit hetzelfde interview via het transcript. Controleer de montage, spraakcontinuïteit, geluidskwaliteit en handmatige correcties."
    ],
    [
      "Videoproductie op basis van instructies en scripts",
      "Geef Invideo dezelfde productbriefing, doelgroep, duur en gewenste stem. Controleer script, scènes, uitspraak en herkomst en rechten van media vóór goedkeuring."
    ],
    [
      "Browsergebaseerde montage, clips en formaatwijziging",
      "Maak met Kapwing een korte en een verticale variant uit hetzelfde materiaal. Controleer de tijdlijn, veilige tekstzones, timing van ondertitels en verwerking van teamfeedback."
    ],
    [
      "Artikelen en scripts omzetten in video's met vertelling",
      "Vergelijk in Pictory de scènes uit hetzelfde geautoriseerde artikel met de brontekst. Controleer ontbrekende feiten, relevantie en licenties van beelden, vertelling en ondertiteling."
    ],
    [
      "AI-ondertitels met bewerkbare timing en afzonderlijke export",
      "Maak in VEED ondertitels en een sociale versie van dezelfde gesproken clip. Controleer vaktermen, timing, merkstijl en of het plan de vereiste SRT-, VTT- of video-export omvat."
    ]
  ],
  "it": [
    [
      "Montaggio video IA, sottotitoli automatici e riquadratura",
      "Con CapCut ricava una versione verticale dallo stesso video orizzontale di prodotto autorizzato. Verifica inquadratura, nomi del prodotto nei sottotitoli, qualità di esportazione e diritti d’uso."
    ],
    [
      "Montaggio audio e video attraverso la trascrizione",
      "In Descript elimina una frase ripetuta della stessa intervista tramite la trascrizione. Verifica il taglio, la continuità del parlato, la qualità audio e le correzioni manuali."
    ],
    [
      "Creazione video da istruzioni e copioni",
      "Fornisci a Invideo lo stesso brief del prodotto, pubblico, durata e voce desiderata. Controlla copione, scene, pronuncia, provenienza e diritti dei media prima dell’approvazione."
    ],
    [
      "Montaggio nel browser, clip e ridimensionamento",
      "In Kapwing crea una versione breve e una verticale dello stesso filmato. Verifica timeline, aree sicure del testo, sincronizzazione dei sottotitoli e recepimento del feedback del team."
    ],
    [
      "Trasformazione di articoli e copioni in video narrati",
      "In Pictory confronta la sequenza delle scene di un articolo autorizzato con il testo originale. Verifica omissioni, pertinenza e licenze delle immagini, narrazione e sottotitoli."
    ],
    [
      "Sottotitoli IA con tempi modificabili ed esportazione separata",
      "In VEED crea sottotitoli e una versione social dello stesso video parlato. Verifica termini tecnici, tempi, stile del marchio e se il piano comprende l’esportazione SRT, VTT o video necessaria."
    ]
  ],
  "el": [
    [
      "Επεξεργασία βίντεο με AI, αυτόματοι υπότιτλοι και προσαρμογή κάδρου",
      "Με το CapCut δημιουργήστε κάθετη έκδοση από το ίδιο εξουσιοδοτημένο οριζόντιο βίντεο προϊόντος. Ελέγξτε το κάδρο, τα ονόματα προϊόντων στους υπότιτλους, την ποιότητα εξαγωγής και τους όρους χρήσης."
    ],
    [
      "Επεξεργασία βίντεο και ήχου μέσω απομαγνητοφώνησης",
      "Στο Descript αφαιρέστε μια επαναλαμβανόμενη πρόταση της ίδιας συνέντευξης από την απομαγνητοφώνηση. Ελέγξτε την τομή, τη ροή ομιλίας, τον ήχο και τις χειροκίνητες διορθώσεις."
    ],
    [
      "Δημιουργία βίντεο από οδηγίες και σενάρια",
      "Δώστε στο Invideo την ίδια περιγραφή προϊόντος, κοινό, διάρκεια και επιθυμητή φωνή. Ελέγξτε σενάριο, σκηνές, προφορά, προέλευση και δικαιώματα πολυμέσων πριν την έγκριση."
    ],
    [
      "Μοντάζ στον φυλλομετρητή, αποσπάσματα και αλλαγή μεγέθους",
      "Στο Kapwing δημιουργήστε σύντομη και κάθετη έκδοση από το ίδιο υλικό. Ελέγξτε τη γραμμή χρόνου, τις ασφαλείς περιοχές κειμένου, τους υπότιτλους και την ενσωμάτωση σχολίων της ομάδας."
    ],
    [
      "Μετατροπή άρθρων και σεναρίων σε βίντεο με αφήγηση",
      "Στο Pictory συγκρίνετε τις σκηνές ενός εξουσιοδοτημένου άρθρου με το αρχικό κείμενο. Ελέγξτε παραλείψεις στοιχείων, συνάφεια και άδειες εικόνων, αφήγηση και υπότιτλους."
    ],
    [
      "Υπότιτλοι AI με επεξεργάσιμο χρονισμό και ξεχωριστή εξαγωγή",
      "Στο VEED δημιουργήστε υπότιτλους και έκδοση κοινωνικών δικτύων του ίδιου αποσπάσματος ομιλίας. Ελέγξτε ορολογία, χρονισμό, εταιρικό ύφος και αν το πακέτο περιλαμβάνει την επιθυμητή εξαγωγή SRT, VTT ή βίντεο."
    ]
  ],
  "ro": [
    [
      "Editare video cu AI, subtitrări automate și reîncadrare",
      "Cu CapCut creați o versiune verticală din același clip orizontal autorizat al produsului. Verificați încadrarea, denumirile produsului în subtitrări, calitatea exportului și drepturile de utilizare."
    ],
    [
      "Editare video și audio prin transcriere",
      "În Descript eliminați o propoziție repetată din același interviu prin transcriere. Verificați tăietura, fluența vorbirii, calitatea sunetului și corecturile manuale."
    ],
    [
      "Creare video pornind de la instrucțiuni și scenarii",
      "Furnizați Invideo același brief de produs, public, durată și voce. Verificați scenariul, scenele, pronunția, originea și drepturile materialelor înainte de aprobare."
    ],
    [
      "Montaj în browser, clipuri și redimensionare",
      "În Kapwing creați o versiune scurtă și una verticală din același material. Verificați cronologia, zonele sigure pentru text, sincronizarea subtitrărilor și integrarea feedbackului echipei."
    ],
    [
      "Transformarea articolelor și scenariilor în videoclipuri narate",
      "În Pictory comparați scenele unui articol autorizat cu textul sursă. Verificați informațiile omise, relevanța și licențele imaginilor, narațiunea și subtitrările."
    ],
    [
      "Subtitrări AI cu sincronizare editabilă și export separat",
      "În VEED creați subtitrări și o versiune socială pentru același clip vorbit. Verificați termenii tehnici, sincronizarea, stilul brandului și dacă planul include exportul SRT, VTT sau video necesar."
    ]
  ],
  "az": [
    [
      "Süni intellektlə video montajı, avtomatik altyazı və kadrın dəyişdirilməsi",
      "CapCut ilə eyni icazəli üfüqi məhsul videosundan şaquli versiya hazırlayın. Məhsulun kadrda qalmasını, altyazıda məhsul adlarını, ixrac keyfiyyətini və istifadə şərtlərini yoxlayın."
    ],
    [
      "Transkript üzərindən video və səs montajı",
      "Descript-də eyni müsahibənin transkriptindən təkrarlanan cümləni silin. Kəsim nöqtəsini, nitqin axıcılığını, səs keyfiyyətini və əl ilə düzəlişləri yoxlayın."
    ],
    [
      "Təlimat və ssenaridən video yaratma",
      "Invideo-ya eyni məhsul brifini, auditoriyanı, müddəti və səs tələbini verin. Təsdiqdən əvvəl ssenarini, səhnələri, tələffüzü, media mənbəyini və hüquqları yoxlayın."
    ],
    [
      "Brauzerdə montaj, kliplər və ölçü dəyişikliyi",
      "Kapwing-də eyni çəkilişdən qısa və şaquli versiya hazırlayın. Zaman xəttini, təhlükəsiz mətn sahələrini, altyazı sinxronunu və komandanın rəylərinin tətbiqini yoxlayın."
    ],
    [
      "Məqalə və ssenariləri səsləndirilmiş videoya çevirmə",
      "Pictory-də eyni icazəli məqalənin səhnələrini mənbə mətni ilə müqayisə edin. Buraxılan faktları, vizualların uyğunluğunu və lisenziyalarını, səsləndirməni və altyazıları yoxlayın."
    ],
    [
      "Redaktə edilən vaxtlama və ayrıca ixracla AI altyazıları",
      "VEED-də eyni danışıq klipindən altyazı və sosial şəbəkə versiyası yaradın. Texniki terminləri, vaxtlamanı, brend üslubunu və paketin tələb olunan SRT, VTT və ya video ixracını əhatə etməsini yoxlayın."
    ]
  ]
} as const;
export const editorWorkflowCopy={
  "en": [
    "AI video editing tools",
    "Edit the same authorized source footage and compare cuts, audio, subtitle timing, aspect ratios and export availability. New video generation is a separate task."
  ],
  "tr": [
    "Yapay zekâ video düzenleme araçları",
    "Aynı izinli kaynak videoda kesimleri, sesi, altyazı zamanlamasını, en-boy oranlarını ve çıktı erişimini karşılaştırın. Yeni video üretimi ayrı bir işlemdir."
  ],
  "de": [
    "KI-Videobearbeitung",
    "Vergleichen Sie am selben freigegebenen Ausgangsmaterial Schnitt, Ton, Untertiteltiming, Seitenverhältnis und Export. Neue Videogenerierung ist eine separate Aufgabe."
  ],
  "fr": [
    "Outils de montage vidéo IA",
    "Comparez sur les mêmes rushes autorisés les coupes, le son, les sous-titres, les formats et les exports. La création de nouveaux plans est une tâche distincte."
  ],
  "es": [
    "Herramientas de edición de vídeo IA",
    "Compara en el mismo material autorizado los cortes, audio, tiempos de subtítulos, formatos y exportación. Generar vídeo nuevo es una tarea distinta."
  ],
  "zh": [
    "AI 视频编辑工具",
    "使用同一获授权视频比较剪切、音频、字幕同步、画幅及导出选项。生成新视频属于另一项任务。"
  ],
  "ar": [
    "أدوات تحرير الفيديو بالذكاء الاصطناعي",
    "قارن القص والصوت وتوقيت الترجمة ونسب الأبعاد والتصدير باستخدام اللقطات المصرح بها نفسها. توليد فيديو جديد مهمة منفصلة."
  ],
  "nl": [
    "AI-videobewerkingstools",
    "Vergelijk in hetzelfde toegestane bronmateriaal montage, geluid, ondertiteltiming, beeldverhoudingen en export. Nieuwe video genereren is een aparte taak."
  ],
  "it": [
    "Strumenti IA di montaggio video",
    "Confronta sullo stesso materiale autorizzato tagli, audio, tempi dei sottotitoli, proporzioni ed esportazione. Generare nuovi video è un’attività distinta."
  ],
  "el": [
    "Εργαλεία επεξεργασίας βίντεο AI",
    "Συγκρίνετε στο ίδιο εξουσιοδοτημένο υλικό τομές, ήχο, χρονισμό υποτίτλων, αναλογίες και εξαγωγή. Η νέα παραγωγή βίντεο αποτελεί ξεχωριστή εργασία."
  ],
  "ro": [
    "Instrumente AI de editare video",
    "Comparați pe același material autorizat tăieturile, sunetul, sincronizarea subtitrărilor, formatele și exportul. Generarea unui videoclip nou este o sarcină separată."
  ],
  "az": [
    "Süni intellektlə video montaj alətləri",
    "Eyni icazəli mənbə çəkilişində kəsimləri, səsi, altyazı vaxtlamasını, kadr nisbətlərini və ixracı müqayisə edin. Yeni video yaratmaq ayrıca işdir."
  ]
} as const;
export const editorComparisonSources=Object.fromEntries(editorComparisonSlugs.map((slug,i)=>[slug,sources[i]]));
export function editorComparisonCopy(locale:keyof typeof copy,slug:string){const i=editorComparisonSlugs.findIndex(s=>s===slug);if(i<0)return undefined;const [focus,body]=copy[locale][i];return {focus,body};}
// Keep the English URL and related links, but align its decision guide with localized variants.
export function updateEnglishEditorComparison(page:AlternativePage):AlternativePage {
 const local=editorComparisonCopy("en",page.slug);if(!local)return page;
 const edit=page.slug!=="invideo-alternative"&&page.slug!=="pictory-alternative";
 const fit=edit?"Crelavo lists video editing and clipping workflows. Confirm the supported operations, input format, export availability and credits in the selected workspace.":"Crelavo lists AI video and campaign planning workflows. Verify model access, supported length, credits and delivery before approving a project.";
 const title=page.competitor+" vs Crelavo: "+(edit?"Video Editing Comparison":"AI Video Creation Comparison");
 const desc="Compare "+page.competitor+" and Crelavo for "+local.focus.toLowerCase()+". Review a representative project, format, rights and availability.";
 return {...page,title:page.competitor+" alternative",metaTitle:title,metaDescription:desc,h1:title,summary:local.focus+". "+fit,bestFor:local.focus,competitorFit:local.focus,crelavoFit:fit,h2Sections:[{title:"Compare the same project",body:local.body,bullets:["Use a reference you have permission to use.","Confirm the selected plan and export rights."]},{title:"Check the Crelavo workflow",body:fit,bullets:[]}],comparison:[{feature:"Workflow",competitor:local.focus,crelavo:fit},{feature:"Project test",competitor:local.body,crelavo:"Compare the same input or brief and the actual output."},{feature:"Availability and cost",competitor:"Consult official documentation for the selected plan.",crelavo:"Review the available tools, credit quote and output specifications."}],faq:[{question:"Which workflow suits my project?",answer:local.body+" "+fit},{question:"Are commercial use and exports guaranteed?",answer:"No. Review applicable licenses, plan limitations, export options and Crelavo availability separately before approving production."}]};
}
