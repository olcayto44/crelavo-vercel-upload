import {creativePhotoProfiles} from "./creative-locale-profiles";
export const additionalServiceLocales=["es","pt","hi","de","fr","nl","it","el","ro","az"] as const;
export type AdditionalServiceLocale=typeof additionalServiceLocales[number];
export const additionalServiceProfiles=[
  {
    "locale": "es",
    "enSlug": "text-to-video",
    "slug": "texto-a-video",
    "title": "Texto a video con IA",
    "description": "Planifica un video a partir de un texto o guion. Define escena, movimiento y duración; revisa el modelo y los créditos antes de autorizar la producción.",
    "intro": "El texto a video utiliza una descripción escrita para orientar una escena animada. En Crelavo puedes organizar el objetivo, el público y el formato antes de comprobar las opciones disponibles.",
    "sections": [
      [
        "Cómo escribir una instrucción útil",
        "Describe el sujeto, el entorno, la iluminación y un movimiento de cámara claro. Evita pedir acciones incompatibles en una misma escena."
      ],
      [
        "Videos para publicidad y redes sociales",
        "Define una ventaja verificable y el público. Considera una composición vertical para videos cortos u horizontal para la web; la duración depende del modelo."
      ]
    ],
    "faq": [
      [
        "¿Hace falta una imagen?",
        "Algunos modelos aceptan solo texto. Comprueba los tipos de entrada y el coste antes de empezar."
      ]
    ]
  },
  {
    "locale": "es",
    "enSlug": "image-to-video",
    "slug": "imagen-a-video",
    "title": "Convertir imagen a video con IA",
    "description": "Planifica una animación desde una foto autorizada, con movimiento de cámara y requisitos de composición y entrega.",
    "intro": "Una imagen estática sirve como referencia de una escena en movimiento. Define qué elementos deben mantenerse y revisa la compatibilidad del modelo.",
    "sections": [
      [
        "Elegir una imagen de referencia",
        "Utiliza una foto nítida con derechos de uso. Si es un producto, muestra bien su forma, color y embalaje."
      ],
      [
        "Controlar movimiento y calidad",
        "Empieza con un movimiento sencillo; comprueba etiquetas, proporciones y colores después. No se garantiza una coincidencia exacta con la imagen original."
      ]
    ],
    "faq": [
      [
        "¿Puedo exportar MP4?",
        "Depende del flujo y modelo seleccionado. Consulta la disponibilidad de exportación, duración y créditos."
      ]
    ]
  },
  {
    "locale": "es",
    "enSlug": "ai-product-photography",
    "slug": "fotos-de-productos-ia",
    "title": "Fotos de productos con IA para ecommerce",
    "description": "Prepara imágenes de catálogo y anuncios con referencias autorizadas, fondos, luz y detalles fieles al producto real.",
    "intro": "El objetivo es planificar escenas visuales para una tienda o campaña a partir de materiales del producto que puedas utilizar. Revisa las herramientas de imagen disponibles.",
    "sections": [
      [
        "Fotos de catálogo frente a escenas de uso",
        "En catálogo prioriza forma y color; en anuncios, contexto e iluminación. Revisa las reglas vigentes del marketplace."
      ],
      [
        "Conservar la información del producto",
        "Compara cada imagen con el producto real. No añadas accesorios ni prestaciones inexistentes; revisa también el texto de los envases."
      ]
    ],
    "faq": [
      [
        "¿La IA conserva todos los detalles?",
        "No se garantiza una reproducción exacta. Revisa las imágenes y el coste del modelo antes de publicarlas."
      ]
    ]
  },
  {
    "locale": "es",
    "enSlug": "voice-over",
    "slug": "voz-en-off-ia",
    "title": "Voz en off con IA y texto a voz",
    "description": "Prepara un guion de voz para anuncios, tutoriales y videos de producto, con idioma, tono y pronunciación.",
    "intro": "La voz en off añade una narración a un contenido. Define el público y el estilo de lectura antes de consultar las voces y formatos disponibles.",
    "sections": [
      [
        "Preparar el guion",
        "Escribe frases naturales y señala pausas, nombres de marca y pronunciaciones difíciles."
      ],
      [
        "Español y adaptación regional",
        "Indica si necesitas español de España u otra variedad; comprueba los idiomas y acentos disponibles y escucha el resultado antes de publicar."
      ]
    ],
    "faq": [
      [
        "¿Se puede clonar una voz?",
        "Es un flujo distinto y requiere autorización expresa. Consulta las opciones y créditos de la herramienta."
      ]
    ]
  },
  {
    "locale": "es",
    "enSlug": "ai-product-video-generator",
    "slug": "video-publicitario-ia",
    "title": "Videos publicitarios con IA para productos",
    "description": "Planifica videos de producto con referencias autorizadas, mensaje verificable, público y requisitos de entrega.",
    "intro": "Un video publicitario útil explica un beneficio real o muestra un uso concreto. Organiza la información del producto y la propuesta antes de confirmar el alcance.",
    "sections": [
      [
        "Guion de un video de producto",
        "Presenta el producto, demuestra una ventaja verificable y termina con una llamada a la acción clara. Adapta el formato al canal."
      ],
      [
        "Revisión antes de publicar",
        "Comprueba que el precio, las características y la disponibilidad son reales. Confirma los formatos y costes; no se garantiza la aprobación publicitaria ni las ventas."
      ]
    ],
    "faq": [
      [
        "¿Puedo usar un enlace de tienda?",
        "Puedes preparar el proyecto con información y materiales autorizados; la lectura del enlace depende del flujo de producción."
      ]
    ]
  },
  {
    "locale": "pt",
    "enSlug": "text-to-video",
    "slug": "texto-para-video",
    "title": "Texto para vídeo com IA",
    "description": "Planeje vídeos a partir de texto ou roteiro. Defina cena, movimento, duração e formato e confira o modelo e os créditos antes da produção.",
    "intro": "Texto para vídeo usa uma descrição escrita para orientar uma cena animada. No Crelavo, organize o objetivo, o público e o resultado esperado antes de verificar as ferramentas disponíveis.",
    "sections": [
      [
        "Como escrever uma descrição",
        "Indique objeto, ambiente, iluminação e movimento da câmera. Evite instruções conflitantes na mesma cena."
      ],
      [
        "Vídeos para anúncios e redes sociais",
        "Defina o benefício real e o público. Considere formato vertical para vídeos curtos ou horizontal para a web; a duração depende do modelo."
      ]
    ],
    "faq": [
      [
        "Preciso enviar uma imagem?",
        "Alguns modelos aceitam apenas texto. Confira as entradas e os créditos antes de autorizar a produção."
      ]
    ]
  },
  {
    "locale": "pt",
    "enSlug": "image-to-video",
    "slug": "imagem-para-video",
    "title": "Imagem para vídeo com IA",
    "description": "Planeje a animação de fotos autorizadas ou imagens de produtos. Especifique movimento, enquadramento e requisitos de entrega.",
    "intro": "Imagem para vídeo utiliza uma referência visual estática para orientar uma cena em movimento. Defina quais detalhes precisam permanecer e confira a capacidade do modelo.",
    "sections": [
      [
        "Escolher a imagem de referência",
        "Use uma foto nítida e autorizada. Para produtos, preserve referências claras de cor, forma e embalagem."
      ],
      [
        "Movimento e controle de qualidade",
        "Comece com um movimento simples de câmera. Compare proporções, rótulos e cores com a imagem original; a reprodução perfeita não é garantida."
      ]
    ],
    "faq": [
      [
        "É possível exportar MP4?",
        "A disponibilidade depende do modelo e do fluxo escolhido. Confira o formato e o custo antes da produção."
      ]
    ]
  },
  {
    "locale": "pt",
    "enSlug": "ai-product-photography",
    "slug": "fotos-de-produtos-ia",
    "title": "Fotos de produtos com IA para lojas virtuais",
    "description": "Planeje fotos de catálogo e anúncios com referências autorizadas, iluminação e fundos adequados ao produto real.",
    "intro": "A fotografia de produto com IA ajuda a planejar cenários visuais para catálogos e campanhas. Use informações reais e materiais autorizados, e confira os recursos de imagem disponíveis.",
    "sections": [
      [
        "Fotos para catálogo e publicidade",
        "O catálogo prioriza clareza e cor real; a publicidade destaca contexto e uso. Verifique as regras atuais da plataforma."
      ],
      [
        "Conferir a fidelidade do produto",
        "Compare as imagens com o produto verdadeiro. Não acrescente acessórios ou benefícios que não fazem parte da oferta."
      ]
    ],
    "faq": [
      [
        "A IA preserva todos os detalhes?",
        "Não há garantia de correspondência perfeita. Revise as imagens, os créditos e as condições do modelo."
      ]
    ]
  },
  {
    "locale": "pt",
    "enSlug": "voice-over",
    "slug": "voz-ia",
    "title": "Locução com IA e texto para voz",
    "description": "Prepare roteiros de locução para anúncios, tutoriais e vídeos de produtos, definindo idioma, tom e pronúncia.",
    "intro": "A locução adiciona narração ao conteúdo. Defina o público e o estilo de leitura antes de conferir as vozes e formatos disponíveis.",
    "sections": [
      [
        "Preparar o texto da locução",
        "Escreva frases claras e indique pausas, nomes de marcas e pronúncias especiais."
      ],
      [
        "Português brasileiro e outros sotaques",
        "Informe a variedade de português desejada. A disponibilidade de vozes e sotaques depende da ferramenta; escute e revise o resultado."
      ]
    ],
    "faq": [
      [
        "Posso clonar a voz de alguém?",
        "A clonagem é um fluxo separado que exige autorização explícita. Confira a ferramenta e os créditos."
      ]
    ]
  },
  {
    "locale": "pt",
    "enSlug": "ai-product-video-generator",
    "slug": "video-publicitario-ia",
    "title": "Vídeo publicitário com IA para produtos",
    "description": "Planeje vídeos de produtos com referências autorizadas, público, mensagem verdadeira e requisitos de entrega.",
    "intro": "Um vídeo de produto demonstra um uso ou benefício real. Organize as informações do produto, o público e o objetivo da campanha antes de confirmar o escopo.",
    "sections": [
      [
        "Roteiro de anúncio de produto",
        "Mostre o produto, apresente um benefício verificável e termine com uma chamada clara. Adapte o enquadramento ao canal."
      ],
      [
        "Revisar antes de publicar",
        "Confira preço, características, disponibilidade e tradução. Revise os custos e formatos de entrega; vendas e aprovação de anúncios não são garantidas."
      ]
    ],
    "faq": [
      [
        "Posso começar com o link de uma loja?",
        "Use informações e materiais autorizados no briefing. A leitura automática de links depende do fluxo escolhido."
      ]
    ]
  },
  {
    "locale": "hi",
    "enSlug": "text-to-video",
    "slug": "text-to-video",
    "title": "AI से टेक्स्ट को वीडियो में बदलें",
    "description": "टेक्स्ट या स्क्रिप्ट से वीडियो की योजना बनाएं। दृश्य, कैमरा, अवधि और उपलब्ध मॉडल व क्रेडिट की जानकारी उत्पादन से पहले जांचें।",
    "intro": "टेक्स्ट से वीडियो बनाने में लिखित विवरण के आधार पर दृश्य तैयार किया जाता है। Crelavo में लक्ष्य, दर्शक और अपेक्षित प्रारूप का विवरण तैयार करके उपलब्ध विकल्प देख सकते हैं।",
    "sections": [
      [
        "स्पष्ट निर्देश कैसे लिखें",
        "विषय, स्थान, रोशनी और कैमरे की गति अलग-अलग बताएं। एक दृश्य में विरोधी निर्देश देने से बचें।"
      ],
      [
        "विज्ञापन और छोटे वीडियो",
        "उत्पाद की सत्यापित विशेषता और दर्शक तय करें। छोटे वीडियो के लिए लंबवत फ्रेम पर विचार करें; अवधि और रिज़ॉल्यूशन मॉडल पर निर्भर हैं।"
      ]
    ],
    "faq": [
      [
        "क्या फोटो जरूरी है?",
        "कुछ मॉडल केवल टेक्स्ट स्वीकार करते हैं। उत्पादन से पहले इनपुट, लागत और क्रेडिट जांचें।"
      ]
    ]
  },
  {
    "locale": "hi",
    "enSlug": "image-to-video",
    "slug": "image-to-video",
    "title": "AI से फोटो को वीडियो में बदलें",
    "description": "अधिकृत फोटो या उत्पाद की तस्वीर से गतिशील दृश्य की योजना बनाएं। कैमरे की गति, फ्रेम और उपलब्ध मॉडल की जानकारी जांचें।",
    "intro": "फोटो से वीडियो में स्थिर तस्वीर को दृश्य के संदर्भ के रूप में इस्तेमाल किया जाता है। किन तत्वों को बनाए रखना है, यह बताएं और मॉडल की क्षमता जांचें।",
    "sections": [
      [
        "सही संदर्भ फोटो चुनें",
        "स्पष्ट और उपयोग की अनुमति वाली तस्वीर चुनें। उत्पाद की आकृति, रंग और पैकेजिंग ठीक से दिखनी चाहिए।"
      ],
      [
        "गति और गुणवत्ता जांचें",
        "सरल कैमरा गति से शुरू करें। परिणाम में रंग, लेबल और आकार की मूल तस्वीर से तुलना करें; पूरी समानता की गारंटी नहीं है।"
      ]
    ],
    "faq": [
      [
        "क्या MP4 मिल सकता है?",
        "यह चुने गए मॉडल और प्रक्रिया पर निर्भर है। उत्पादन से पहले प्रारूप और क्रेडिट देखें।"
      ]
    ]
  },
  {
    "locale": "hi",
    "enSlug": "voice-over",
    "slug": "ai-voice-over",
    "title": "AI वॉइस जनरेटर और टेक्स्ट से आवाज़",
    "description": "विज्ञापन, ट्यूटोरियल और उत्पाद वीडियो के लिए वॉइसओवर स्क्रिप्ट, भाषा, लहजा और उच्चारण तय करें।",
    "intro": "AI वॉइसओवर में लिखित सामग्री को निर्धारित आवाज़ और शैली में पढ़ने की योजना बनाई जाती है। उपलब्ध आवाज़ और वितरण विकल्प उत्पादन से पहले जांचें।",
    "sections": [
      [
        "स्क्रिप्ट तैयार करें",
        "छोटे वाक्य लिखें और ब्रांड नाम, कठिन शब्दों, अंकों व विराम का उच्चारण बताएं।"
      ],
      [
        "हिंदी और अन्य भाषाएं",
        "दर्शकों के अनुसार भाषा और लहजा तय करें। हिंदी आवाज़ों और उच्चारण का समर्थन मॉडल पर निर्भर है; परिणाम सुनकर जांचें।"
      ]
    ],
    "faq": [
      [
        "क्या किसी और की आवाज़ इस्तेमाल कर सकते हैं?",
        "आवाज़ की नकल के लिए स्पष्ट अनुमति चाहिए। यह अलग प्रक्रिया है; मॉडल और क्रेडिट पहले जांचें।"
      ]
    ]
  }
,{
  "locale": "de",
  "enSlug": "text-to-video",
  "slug": "text-zu-video-ki",
  "title": "Text zu Video mit KI",
  "description": "Planen Sie ein Video aus einem Text oder Drehbuch. Definieren Sie Szene, Bewegung und Dauer und prüfen Sie Modell und Credits vor der Produktion.",
  "intro": "Text-zu-Video nutzt eine schriftliche Beschreibung als Grundlage für bewegte Bilder. Mit Crelavo bereiten Sie das Ziel, die Zielgruppe und das gewünschte Format vor und prüfen anschließend die verfügbaren Modelle.",
  "sections": [
    [
      "Einen klaren Videoprompt schreiben",
      "Beschreiben Sie Motiv, Umgebung, Licht und Kamerabewegung einzeln. Vermeiden Sie widersprüchliche Bewegungen in derselben Szene."
    ],
    [
      "Werbevideo und Social Media",
      "Legen Sie eine überprüfbare Produkteigenschaft und das gewünschte Format fest. Für kurze Clips kommt Hochformat infrage, für Webseiten Querformat. Dauer und Auflösung hängen vom Modell ab."
    ]
  ],
  "faq": [
    [
      "Ist ein Referenzbild erforderlich?",
      "Einige Modelle akzeptieren reine Texteingaben. Prüfen Sie Eingaben, Ausgaben und Kosten vor der Freigabe."
    ]
  ]
},
{
  "locale": "de",
  "enSlug": "image-to-video",
  "slug": "bild-zu-video-ki",
  "title": "Bild zu Video mit KI: Fotos animieren",
  "description": "Planen Sie aus autorisierten Fotos oder Produktbildern eine animierte Szene. Definieren Sie Bewegung, Bildausschnitt und Anforderungen.",
  "intro": "Bild-zu-Video verwendet ein statisches Bild als Referenz für eine bewegte Szene. Legen Sie fest, welche Details erhalten bleiben sollen, und prüfen Sie die Referenzfunktionen des Modells.",
  "sections": [
    [
      "Geeignete Referenz auswählen",
      "Verwenden Sie ein scharfes Bild mit Nutzungsrechten. Form, Farbe und Verpackung des Produkts sollten klar erkennbar sein."
    ],
    [
      "Bewegung und Qualität prüfen",
      "Beginnen Sie mit einer einfachen Kamerabewegung. Kontrollieren Sie Proportionen, Etiketten und Farben anhand des Originals. Eine exakte Übereinstimmung ist nicht garantiert."
    ]
  ],
  "faq": [
    [
      "Kann ich MP4 exportieren?",
      "Das hängt vom gewählten Modell und Produktionsablauf ab. Prüfen Sie verfügbare Formate, Dauer und Credits."
    ]
  ]
},
{
  "locale": "de",
  "enSlug": "ai-product-photography",
  "slug": "ki-produktfotos",
  "title": "KI-Produktfotos für Onlineshops",
  "description": "Planen Sie Katalogbilder und Werbemotive mit autorisierten Produktreferenzen, Licht, Hintergrund und überprüfbaren Produktdetails.",
  "intro": "KI-Produktfotografie dient der Planung von Produktmotiven für Kataloge und Werbung. Nutzen Sie reale Produktinformationen und erlaubte Bildvorlagen und prüfen Sie die verfügbaren Bildwerkzeuge.",
  "sections": [
    [
      "Katalogfoto oder Lifestyle-Motiv",
      "Ein Katalogbild soll Form und Farbe klar zeigen; ein Lifestyle-Motiv stellt das Produkt in einen Nutzungskontext. Prüfen Sie die aktuellen Bildregeln des Zielmarktplatzes."
    ],
    [
      "Produktdetails korrekt darstellen",
      "Vergleichen Sie die Bilder mit dem tatsächlichen Produkt. Fügen Sie keine nicht vorhandenen Eigenschaften oder Zubehörteile hinzu. Kontrollieren Sie die Verpackungsbeschriftung."
    ]
  ],
  "faq": [
    [
      "Bleibt jedes Produktdetail erhalten?",
      "Eine perfekte Wiedergabe ist nicht garantiert. Prüfen Sie Ergebnis, Modellkosten und Nutzungsrechte vor der Veröffentlichung."
    ]
  ]
},
{
  "locale": "de",
  "enSlug": "voice-over",
  "slug": "ki-sprecherstimme",
  "title": "KI-Sprecherstimme und Text zu Sprache",
  "description": "Bereiten Sie Sprechertexte für Werbung, Tutorials und Produktvideos vor. Bestimmen Sie Sprache, Ton und Aussprache.",
  "intro": "Ein Voiceover ergänzt Inhalte durch eine gesprochene Erzählung. Definieren Sie Zielgruppe, Lesestil und Aussprache und prüfen Sie danach die verfügbaren Stimmen.",
  "sections": [
    [
      "Sprechertext vorbereiten",
      "Schreiben Sie kurze natürliche Sätze. Kennzeichnen Sie Pausen, Markennamen, Zahlen und schwierige Aussprachen."
    ],
    [
      "Deutschsprachige Stimmen und Dialekte",
      "Geben Sie gewünschte Sprache und regionale Aussprache an. Die Verfügbarkeit hängt vom Werkzeug ab. Hören Sie das Ergebnis vor der Veröffentlichung an."
    ]
  ],
  "faq": [
    [
      "Kann ich eine fremde Stimme klonen?",
      "Stimmklonen erfordert einen separaten Ablauf und die ausdrückliche Berechtigung zur Nutzung der Aufnahmen. Prüfen Sie Werkzeug und Kosten."
    ]
  ]
},
{
  "locale": "fr",
  "enSlug": "text-to-video",
  "slug": "texte-en-video-ia",
  "title": "Texte en vidéo avec l’IA",
  "description": "Préparez une vidéo à partir d’un texte ou scénario. Définissez scène, mouvement, durée et format avant de vérifier modèle et crédits.",
  "intro": "Le texte en vidéo utilise une description écrite pour orienter la création d’une scène animée. Préparez votre objectif, votre public et le format souhaité, puis consultez les options disponibles.",
  "sections": [
    [
      "Rédiger une consigne précise",
      "Décrivez séparément le sujet, le décor, la lumière et le mouvement de caméra. Évitez les actions incompatibles dans une même scène."
    ],
    [
      "Publicité et vidéos courtes",
      "Choisissez un avantage vérifiable et le public cible. Envisagez un format vertical pour les clips courts ou horizontal pour le web. La durée et la résolution dépendent du modèle."
    ]
  ],
  "faq": [
    [
      "Une image de référence est-elle nécessaire ?",
      "Certains modèles acceptent le texte seul. Vérifiez les entrées, les crédits et les formats proposés avant de lancer la production."
    ]
  ]
},
{
  "locale": "fr",
  "enSlug": "image-to-video",
  "slug": "image-en-video-ia",
  "title": "Transformer une image en vidéo avec l’IA",
  "description": "Planifiez l’animation d’une photo autorisée ou d’une image produit en précisant mouvement, cadrage et livraison.",
  "intro": "La conversion image en vidéo utilise un visuel fixe comme référence d’une scène animée. Indiquez les éléments à conserver et vérifiez la capacité du modèle.",
  "sections": [
    [
      "Choisir un visuel de référence",
      "Utilisez une image nette dont vous détenez les droits. Pour un produit, rendez sa forme, sa couleur et son emballage bien visibles."
    ],
    [
      "Mouvement et contrôle qualité",
      "Commencez par un mouvement simple de caméra. Comparez les proportions, les étiquettes et les couleurs à la référence. La fidélité parfaite n’est pas garantie."
    ]
  ],
  "faq": [
    [
      "Le format MP4 est-il disponible ?",
      "Cela dépend du modèle et du parcours de production. Vérifiez les options d’export, la durée et les crédits."
    ]
  ]
},
{
  "locale": "fr",
  "enSlug": "ai-product-photography",
  "slug": "photo-produit-ia",
  "title": "Photo produit IA pour le commerce en ligne",
  "description": "Préparez des images de catalogue et des visuels publicitaires avec des références autorisées, un fond et un éclairage adaptés.",
  "intro": "La photographie produit assistée par IA permet de planifier des scènes visuelles à partir des informations réelles du produit. Consultez les outils d’image disponibles avant de confirmer la production.",
  "sections": [
    [
      "Catalogue et mise en situation",
      "Le catalogue privilégie la lisibilité, la forme et les couleurs réelles. Une publicité met en avant le contexte d’utilisation. Vérifiez les règles de la plateforme ciblée."
    ],
    [
      "Contrôler les caractéristiques du produit",
      "Comparez chaque visuel avec le produit réel. N’ajoutez ni accessoires ni avantages inexistants. Vérifiez également les inscriptions et les proportions."
    ]
  ],
  "faq": [
    [
      "L’IA conserve-t-elle tous les détails ?",
      "La reproduction exacte n’est pas garantie. Vérifiez le résultat, les droits d’utilisation et le coût du modèle."
    ]
  ]
},
{
  "locale": "fr",
  "enSlug": "voice-over",
  "slug": "voix-off-ia",
  "title": "Voix off IA et conversion du texte en parole",
  "description": "Préparez un texte de narration pour publicité, tutoriel ou vidéo produit, en précisant langue, ton et prononciation.",
  "intro": "Une voix off ajoute une narration à un contenu. Définissez le public et le style de lecture, puis consultez les voix et formats disponibles.",
  "sections": [
    [
      "Préparer le texte de narration",
      "Rédigez des phrases naturelles et signalez les pauses, les noms de marque, les nombres et les mots difficiles à prononcer."
    ],
    [
      "Voix françaises et variantes régionales",
      "Précisez le français souhaité selon le public. La disponibilité des voix et accents dépend de l’outil. Écoutez et contrôlez le résultat."
    ]
  ],
  "faq": [
    [
      "Puis-je cloner la voix d’une autre personne ?",
      "Le clonage vocal suit un parcours distinct et nécessite une autorisation explicite. Vérifiez l’outil et les crédits."
    ]
  ]
}
,...creativePhotoProfiles] as const;
export function additionalServiceBySlug(locale:AdditionalServiceLocale,slug:string){return additionalServiceProfiles.find(p=>p.locale===locale&&p.slug===slug)}
export function additionalServiceAlternates(enSlug:string):Record<string,string>{return Object.fromEntries(additionalServiceProfiles.filter(p=>p.enSlug===enSlug).map(p=>[additionalServiceLanguageTag(p.locale),"/"+p.locale+"/"+p.slug]));}

export function additionalServiceLanguageTag(locale:AdditionalServiceLocale){return locale==="pt"?"pt-BR":locale==="de"?"de-DE":locale==="fr"?"fr-FR":locale;}
