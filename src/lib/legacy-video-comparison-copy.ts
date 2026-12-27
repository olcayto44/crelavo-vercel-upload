// Editorial selection criteria reviewed against official documentation, 2026-12-28.
export const legacyVideoSlugs=["runway-alternative","kling-alternative","synthesia-alternative"] as const;
const copy={
  "tr": [
    [
      "Metinden veya görselden sinematik video ve kamera hareketleri",
      "Runway Gen-4.5 için bir ürün çekiminde aynı başlangıç görselini, planlanan kamera hareketini ve zamanlamayı kullanın. Ambalajın biçimini, kamera hareketinin istenen yönde ilerlemesini ve dışa aktarılan çözünürlüğü kontrol edin."
    ],
    [
      "Referans videoyla karakter hareketi ve yüz ifadesi kontrolü",
      "Kling Motion Control ile izinli karakter görseli ve hareket referansını eşleştirin. Hareketin referansa uyumunu, yüzün farklı açılardaki tutarlılığını ve tekrar üretim maliyetini değerlendirin."
    ],
    [
      "Avatar sunuculu eğitim videoları ve çok dilli yerelleştirme",
      "Synthesia’da aynı kısa eğitim senaryosunun iki dilli sürümünü planlayın. Terimlerin telaffuzunu, altyazı doğruluğunu, uzman onayını ve eğitim platformuna uygun teslim biçimini ayrı ayrı kontrol edin."
    ]
  ],
  "de": [
    [
      "Filmische Text- und Bild-zu-Video-Erstellung mit Kameraführung",
      "Vergleichen Sie für einen Produktclip in Runway Gen-4.5 dasselbe Ausgangsbild, die geplante Kamerabewegung und das Timing. Prüfen Sie Verpackungsform, Bewegungsrichtung und tatsächliche Exportauflösung."
    ],
    [
      "Figurenbewegung und Mimik anhand eines Referenzvideos steuern",
      "Ordnen Sie in Kling Motion Control einem autorisierten Figurenbild eine Bewegungsreferenz zu. Prüfen Sie Bewegungsübereinstimmung, Gesichtskonsistenz aus verschiedenen Blickwinkeln und Wiederholungskosten."
    ],
    [
      "Schulungsvideos mit Avatar und mehrsprachige Lokalisierung",
      "Planen Sie in Synthesia zwei Sprachversionen eines kurzen Schulungsskripts. Prüfen Sie Fachwortaussprache, Untertitel, Expertenfreigabe und das für die Lernplattform passende Ausgabeformat."
    ]
  ],
  "fr": [
    [
      "Création vidéo cinématographique à partir de texte ou d’image et mouvements de caméra",
      "Pour un clip produit avec Runway Gen-4.5, comparez la même image initiale, le mouvement de caméra prévu et le rythme. Vérifiez la forme de l’emballage, le sens du mouvement et la résolution exportée."
    ],
    [
      "Contrôle des mouvements et des expressions d’un personnage par vidéo de référence",
      "Dans Kling Motion Control, associez une image de personnage autorisée à une référence de mouvement. Vérifiez la fidélité des gestes, la cohérence du visage sous plusieurs angles et le coût des nouvelles tentatives."
    ],
    [
      "Vidéos de formation avec avatars et localisation multilingue",
      "Préparez dans Synthesia deux versions linguistiques d’un court script pédagogique. Vérifiez la prononciation des termes, les sous-titres, la validation par les experts et le format adapté à la plateforme de formation."
    ]
  ],
  "es": [
    [
      "Vídeo cinematográfico a partir de texto o imagen con control de cámara",
      "Para un anuncio de producto en Runway Gen-4.5, compara la misma imagen inicial, el movimiento de cámara previsto y el ritmo. Revisa la forma del envase, la dirección del movimiento y la resolución de exportación."
    ],
    [
      "Control de movimientos y expresiones de personajes con vídeo de referencia",
      "En Kling Motion Control, vincula una imagen autorizada del personaje con una referencia de movimiento. Comprueba la fidelidad de los gestos, la coherencia del rostro desde varios ángulos y el coste de los reintentos."
    ],
    [
      "Vídeos de formación con avatares y localización multilingüe",
      "Prepara en Synthesia dos versiones lingüísticas de un breve guion formativo. Revisa la pronunciación de términos, los subtítulos, la aprobación de expertos y el formato adecuado para la plataforma educativa."
    ]
  ],
  "zh": [
    [
      "电影感文生视频、图生视频与镜头运动控制",
      "用 Runway Gen-4.5 规划商品短片时，采用相同起始图像、镜头运动和时间安排。检查包装形状、镜头运动方向及实际导出分辨率。"
    ],
    [
      "利用参考视频控制角色动作和面部表情",
      "在 Kling Motion Control 中为已获授权的角色图像匹配动作参考。检查动作还原度、不同角度的面部一致性与重试成本。"
    ],
    [
      "数字人培训视频与多语言本地化",
      "在 Synthesia 中规划同一短培训脚本的两种语言版本。分别核对专业术语发音、字幕准确性、专家审核及学习平台需要的交付格式。"
    ]
  ],
  "ar": [
    [
      "توليد فيديو سينمائي من النص أو الصورة والتحكم في حركة الكاميرا",
      "عند إعداد مقطع لمنتج باستخدام Runway Gen-4.5، قارن الصورة الابتدائية نفسها وحركة الكاميرا المقررة والتوقيت. تحقق من شكل العبوة واتجاه الحركة ودقة التصدير الفعلية."
    ],
    [
      "التحكم في حركة الشخصية وتعابير الوجه عبر فيديو مرجعي",
      "في Kling Motion Control، اربط صورة شخصية مصرح بها بمرجع للحركة. تحقق من تطابق الحركات وثبات الوجه من زوايا مختلفة وتكلفة إعادة المحاولة."
    ],
    [
      "فيديوهات تدريب بأفاتار وتوطين متعدد اللغات",
      "خطط في Synthesia لنسختين لغويتين من نص تدريبي قصير. تحقق من نطق المصطلحات ودقة الترجمة النصية وموافقة الخبراء وصيغة التسليم المناسبة لمنصة التعلم."
    ]
  ],
  "nl": [
    [
      "Filmische tekst- en beeld-naar-video met camerabeweging",
      "Vergelijk voor een productclip in Runway Gen-4.5 hetzelfde startbeeld, de geplande camerabeweging en timing. Controleer de vorm van de verpakking, bewegingsrichting en werkelijke exportresolutie."
    ],
    [
      "Personagebewegingen en gezichtsuitdrukkingen sturen met referentievideo",
      "Koppel in Kling Motion Control een geautoriseerde personageafbeelding aan een bewegingsreferentie. Controleer de overeenstemming van gebaren, gezichtsconsistentie vanuit verschillende hoeken en kosten van nieuwe pogingen."
    ],
    [
      "Trainingsvideo’s met avatars en meertalige lokalisatie",
      "Plan in Synthesia twee taalversies van hetzelfde korte trainingsscript. Controleer de uitspraak van vaktermen, ondertitels, goedkeuring door experts en de uitvoer die bij het leerplatform past."
    ]
  ],
  "it": [
    [
      "Video cinematografici da testo o immagini con controllo della camera",
      "Per un breve video prodotto in Runway Gen-4.5 confronta la stessa immagine iniziale, il movimento di camera previsto e i tempi. Verifica forma della confezione, direzione del movimento e risoluzione effettiva di esportazione."
    ],
    [
      "Controllo di movimenti ed espressioni del personaggio con video di riferimento",
      "In Kling Motion Control associa un’immagine autorizzata del personaggio a un riferimento di movimento. Verifica fedeltà dei gesti, coerenza del viso da angolazioni diverse e costo dei nuovi tentativi."
    ],
    [
      "Video formativi con avatar e localizzazione multilingue",
      "Prepara in Synthesia due versioni linguistiche di un breve copione formativo. Controlla pronuncia dei termini, sottotitoli, approvazione degli esperti e formato adatto alla piattaforma didattica."
    ]
  ],
  "el": [
    [
      "Κινηματογραφική παραγωγή βίντεο από κείμενο ή εικόνα με κίνηση κάμερας",
      "Για ένα βίντεο προϊόντος στο Runway Gen-4.5 συγκρίνετε την ίδια αρχική εικόνα, την προγραμματισμένη κίνηση κάμερας και τον χρονισμό. Ελέγξτε το σχήμα της συσκευασίας, την κατεύθυνση κίνησης και την πραγματική ανάλυση εξαγωγής."
    ],
    [
      "Έλεγχος κίνησης και εκφράσεων χαρακτήρα με βίντεο αναφοράς",
      "Στο Kling Motion Control συνδέστε μια εξουσιοδοτημένη εικόνα χαρακτήρα με αναφορά κίνησης. Ελέγξτε την πιστότητα χειρονομιών, τη συνέπεια του προσώπου από διαφορετικές γωνίες και το κόστος νέων προσπαθειών."
    ],
    [
      "Εκπαιδευτικά βίντεο με άβαταρ και πολυγλωσσική προσαρμογή",
      "Σχεδιάστε στο Synthesia δύο γλωσσικές εκδόσεις ενός σύντομου εκπαιδευτικού σεναρίου. Ελέγξτε την προφορά όρων, τους υπότιτλους, την έγκριση ειδικών και τη μορφή που απαιτεί η πλατφόρμα μάθησης."
    ]
  ],
  "ro": [
    [
      "Generare video cinematografică din text sau imagine cu mișcări de cameră",
      "Pentru un clip de produs în Runway Gen-4.5 comparați aceeași imagine inițială, mișcarea planificată a camerei și sincronizarea. Verificați forma ambalajului, direcția mișcării și rezoluția reală la export."
    ],
    [
      "Controlul mișcărilor și expresiilor personajului cu video de referință",
      "În Kling Motion Control asociați o imagine autorizată a personajului cu o referință de mișcare. Verificați fidelitatea gesturilor, coerența feței din unghiuri diferite și costul încercărilor repetate."
    ],
    [
      "Videoclipuri de instruire cu avatar și localizare multilingvă",
      "Planificați în Synthesia două versiuni lingvistice ale unui scurt scenariu de instruire. Verificați pronunția termenilor, subtitrările, aprobarea specialiștilor și formatul potrivit platformei de învățare."
    ]
  ],
  "az": [
    [
      "Mətn və ya şəkildən kinematoqrafik video və kamera hərəkəti",
      "Runway Gen-4.5 ilə məhsul videosu üçün eyni başlanğıc şəklini, nəzərdə tutulan kamera hərəkətini və vaxtlamanı müqayisə edin. Qablaşdırmanın formasını, hərəkətin istiqamətini və faktiki ixrac ayırdetməsini yoxlayın."
    ],
    [
      "Referans video ilə personajın hərəkət və üz ifadələrinə nəzarət",
      "Kling Motion Control-da icazəli personaj şəklini hərəkət referansı ilə uyğunlaşdırın. Jestlərin dəqiqliyini, müxtəlif bucaqlarda üzün sabitliyini və təkrar cəhdlərin xərcini yoxlayın."
    ],
    [
      "Avatarla təlim videoları və çoxdilli lokallaşdırma",
      "Synthesia-da eyni qısa təlim ssenarisinin iki dil versiyasını planlaşdırın. Terminlərin tələffüzünü, altyazıları, ekspert təsdiqini və təlim platformasına uyğun çıxış formatını yoxlayın."
    ]
  ]
} as const;
export function legacyVideoCopy(locale:keyof typeof copy,slug:string){const i=legacyVideoSlugs.findIndex(s=>s===slug);if(i<0)return undefined;const [focus,body]=copy[locale][i];return {focus,body};}
