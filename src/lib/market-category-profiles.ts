import {finalCategoryProfiles} from "./final-category-locales";
import {workflowLocaleProfiles} from "./creative-workflow-locales";
import {expandedCreativeProfiles} from "./creative-category-expansion";
import {creativeMarketProfiles} from "./creative-locale-profiles";
export const marketCategoryProfiles=[
  {
    "locale": "ar",
    "id": "video",
    "slug": "ai-video-generator",
    "title": "إنشاء فيديو بالذكاء الاصطناعي",
    "description": "خطط لمقاطع الفيديو من النصوص والصور والمواد المصرح بها، وحدد المدة والنموذج والجمهور.",
    "intro": "ابدأ بتحديد هدف الفيديو والمنصة والمشهد واللغة. لفيديو منتج في الإمارات أو قطر، استخدم مواصفات واقعية ومواد تملك حق استخدامها.",
    "question": "كيف أختار نموذج الفيديو؟",
    "answer": "قارن المدخلات المدعومة والمدة والدقة والتكلفة قبل الموافقة. راجع الحركة والوجوه والنصوص قبل نشر النتيجة."
  },
  {
    "locale": "ar",
    "id": "image",
    "slug": "ai-image-generator",
    "title": "توليد الصور بالذكاء الاصطناعي",
    "description": "خطط لصور إبداعية وإعلانية من وصف مكتوب أو مرجع مصرح به، مع تحديد الأسلوب والإضاءة والتكوين.",
    "intro": "حدد الغرض من الصورة ونسبة الأبعاد والألوان. لصور المنتجات، وضح التفاصيل التي يجب أن تبقى مطابقة للمنتج الحقيقي.",
    "question": "هل يمكن استخدام صورة مرجعية؟",
    "answer": "يعتمد دعم المراجع على النموذج. راجع الحقوق والتكلفة والتفاصيل البصرية قبل الإنتاج والنشر."
  },
  {
    "locale": "ar",
    "id": "avatar",
    "slug": "ai-avatar-generator",
    "title": "إنشاء أفاتار بالذكاء الاصطناعي",
    "description": "خطط لشخصية رقمية أو مقدم افتراضي مع تحديد مظهره ونصه ولغته وحقوق استخدام المواد.",
    "intro": "حدد دور الشخصية والجمهور وأسلوب الكلام والمظهر. استخدم صوراً وأصواتاً مصرح بها، ولا تنسب تأييداً إلى شخص حقيقي دون موافقته.",
    "question": "هل يمكن استخدام وجه أو صوت حقيقي؟",
    "answer": "يتطلب ذلك إذناً مناسباً. تحقق من دعم النموذج وتزامن الصوت والحركة والتكلفة قبل الإنتاج."
  },
  {
    "locale": "ar",
    "id": "video_tools",
    "slug": "video-editor",
    "title": "تحرير الفيديو وإزالة خلفية الفيديو بالذكاء الاصطناعي",
    "description": "حدد احتياجات القص والترجمة والتحسين أو إزالة الخلفية من فيديو تملك حق استخدامه، وراجع الأدوات المتاحة.",
    "intro": "احتفظ بنسخة أصلية، وحدد اللقطات والمناطق التي تريد تعديلها. عند إزالة الخلفية، افحص حواف الشعر والأجسام المتحركة والشفافية في النتيجة.",
    "question": "هل تدعم كل المقاطع إزالة الخلفية؟",
    "answer": "تختلف الأدوات والصيغ والمدة والجودة حسب مسار العمل. تحقق من الخيارات والتكلفة قبل الموافقة."
  },
  {
    "locale": "ar",
    "id": "website",
    "slug": "ai-website-builder",
    "title": "تصميم موقع بالذكاء الاصطناعي",
    "description": "خطط لموقع أعمال أو صفحة هبوط متجاوبة مع هيكل المحتوى وهوية العلامة ومتطلبات التسليم.",
    "intro": "حدد الجمهور والصفحات والرسالة والإجراءات المطلوبة. للمواقع العربية، حدد اتجاه الكتابة من اليمين إلى اليسار وتحقق من سهولة الاستخدام على الهاتف.",
    "question": "هل تشمل الخدمة الاستضافة والنطاق؟",
    "answer": "Crelavo يركز على إعداد مشروع الموقع ومخرجاته. الاستضافة والنطاق ليسا ضمن الخدمة؛ راجع نطاق التسليم والتكلفة."
  },
  {
    "locale": "es",
    "id": "video",
    "slug": "generador-de-videos-ia",
    "title": "Generador de videos con IA",
    "description": "Planifica videos a partir de textos, imágenes y referencias autorizadas. Define formato, escena, duración y modelo.",
    "intro": "Empieza por el objetivo, público y canal. Para anuncios de producto, describe beneficios verificables y conserva las características reales.",
    "question": "¿Cómo elijo el modelo?",
    "answer": "Compara entradas, resolución, duración y créditos. Revisa movimiento, texto y detalles antes de publicar."
  },
  {
    "locale": "es",
    "id": "image",
    "slug": "generador-de-imagenes-ia",
    "title": "Generador de imágenes con IA",
    "description": "Prepara imágenes creativas y comerciales con instrucciones o referencias autorizadas, definiendo composición, estilo e iluminación.",
    "intro": "Define el uso de la imagen, el encuadre y los elementos que deben conservarse. Para un catálogo, utiliza referencias fieles al producto.",
    "question": "¿Puedo utilizar una imagen de referencia?",
    "answer": "Depende del modelo. Comprueba derechos, coste y precisión visual antes de aprobar la producción."
  },
  {
    "locale": "es",
    "id": "avatar",
    "slug": "generador-de-avatares-ia",
    "title": "Generador de avatares con IA",
    "description": "Planifica personajes digitales y presentadores virtuales, con apariencia, voz, guion y permisos de uso definidos.",
    "intro": "Describe el papel del avatar, público, idioma y estilo. Usa imágenes y voces autorizadas; no atribuyas testimonios reales sin permiso.",
    "question": "¿Puedo utilizar el rostro o voz de otra persona?",
    "answer": "Solo con los derechos necesarios. Comprueba las funciones del modelo y los requisitos de sincronización y coste."
  },
  {
    "locale": "es",
    "id": "video_tools",
    "slug": "editor-de-video-ia",
    "title": "Editor de video con IA",
    "description": "Planifica recortes, subtítulos, ajustes visuales y otras ediciones de videos autorizados, revisando las opciones disponibles.",
    "intro": "Conserva el original y especifica los segmentos, formato y cambios. Si necesitas retirar el fondo, revisa contornos y movimiento antes de exportar.",
    "question": "¿Todas las funciones están disponibles en cualquier archivo?",
    "answer": "Depende de la herramienta y el formato. Revisa las opciones, límites y coste antes de confirmar."
  },
  {
    "locale": "es",
    "id": "website",
    "slug": "crear-pagina-web-ia",
    "title": "Crear una página web con IA",
    "description": "Prepara la estructura de un sitio de empresa, tienda, portafolio o página de aterrizaje, con diseño adaptable y contenido de marca.",
    "intro": "Define páginas, público, navegación, textos y acciones principales. Revisa el diseño móvil, accesibilidad y requisitos de entrega.",
    "question": "¿Incluye alojamiento y dominio?",
    "answer": "No. Crelavo se centra en el proyecto y sus entregables; comprueba el alcance y coste antes de contratar."
  },
  {
    "locale": "pt",
    "id": "video",
    "slug": "gerador-de-video-ia",
    "title": "Gerador de vídeo com IA",
    "description": "Planeje vídeos a partir de texto, imagens ou referências autorizadas. Defina cena, formato, duração e modelo.",
    "intro": "Comece pelo objetivo, público e canal. Para anúncios, use benefícios comprováveis e referências fiéis ao produto.",
    "question": "Como escolher o modelo?",
    "answer": "Compare entradas, resolução, duração e créditos. Confira movimento, textos e detalhes antes de publicar."
  },
  {
    "locale": "pt",
    "id": "image",
    "slug": "gerador-de-imagens-ia",
    "title": "Gerador de imagens com IA",
    "description": "Planeje imagens criativas ou comerciais com descrições e referências autorizadas, definindo composição, estilo e luz.",
    "intro": "Determine o uso da imagem, enquadramento e elementos a preservar. Para produtos, utilize informações e referências reais.",
    "question": "Posso usar uma imagem de referência?",
    "answer": "Depende do modelo. Confira direitos de uso, custos e precisão visual antes de autorizar a produção."
  },
  {
    "locale": "pt",
    "id": "avatar",
    "slug": "avatar-ia",
    "title": "Gerador de avatar com IA",
    "description": "Planeje personagens digitais e apresentadores virtuais, com aparência, roteiro, voz e direitos de uso definidos.",
    "intro": "Descreva o público, a função do personagem e o idioma. Utilize imagens e vozes autorizadas; não atribua depoimentos reais sem permissão.",
    "question": "Posso usar o rosto ou a voz de outra pessoa?",
    "answer": "Somente com autorização adequada. Confira os recursos do modelo, sincronização e créditos."
  },
  {
    "locale": "pt",
    "id": "video_tools",
    "slug": "editor-de-video-ia",
    "title": "Editor de vídeo com IA",
    "description": "Planeje cortes, legendas, ajustes de imagem e outras edições em vídeos autorizados, conforme as ferramentas disponíveis.",
    "intro": "Guarde o arquivo original e especifique trechos, formato e alterações. Para remover fundo, revise contornos e movimento antes de exportar.",
    "question": "Todos os arquivos aceitam os mesmos recursos?",
    "answer": "Depende da ferramenta, formato e duração. Confira limites e custos antes de confirmar."
  },
  {
    "locale": "pt",
    "id": "website",
    "slug": "criar-site-ia",
    "title": "Criar site com IA",
    "description": "Planeje um site institucional, portfólio, loja ou página de conversão, com estrutura responsiva e identidade visual.",
    "intro": "Defina público, páginas, navegação, conteúdo e ações principais. Revise a experiência em dispositivos móveis e os requisitos de entrega.",
    "question": "Inclui hospedagem e domínio?",
    "answer": "Não. O Crelavo se concentra no projeto e seus entregáveis. Confira escopo e custo antes de contratar."
  },
  {
    "locale": "hi",
    "id": "video",
    "slug": "ai-video-generator",
    "title": "एआई वीडियो जनरेटर",
    "description": "टेक्स्ट, तस्वीरों और अधिकृत संदर्भों से वीडियो की योजना बनाएं। दृश्य, अवधि, प्रारूप और मॉडल तय करें।",
    "intro": "पहले लक्ष्य, दर्शक और चैनल तय करें। विज्ञापन में उत्पाद की सत्यापित विशेषताएं और अधिकृत सामग्री इस्तेमाल करें।",
    "question": "मॉडल कैसे चुनें?",
    "answer": "इनपुट, अवधि, रिज़ॉल्यूशन और क्रेडिट की तुलना करें। प्रकाशित करने से पहले गति, टेक्स्ट और उत्पाद विवरण जांचें।"
  },
  {
    "locale": "hi",
    "id": "image",
    "slug": "ai-image-generator",
    "title": "एआई इमेज जनरेटर",
    "description": "टेक्स्ट और अधिकृत संदर्भ से रचनात्मक या व्यावसायिक चित्रों की योजना बनाएं। शैली, रोशनी और फ्रेम तय करें।",
    "intro": "चित्र का उद्देश्य, अनुपात और बनाए रखने वाले विवरण बताएं। उत्पाद चित्र के लिए वास्तविक रंग और आकार का संदर्भ दें।",
    "question": "क्या संदर्भ फोटो का उपयोग कर सकते हैं?",
    "answer": "यह मॉडल पर निर्भर है। मंजूरी से पहले उपयोग अधिकार, लागत और चित्र की सटीकता जांचें।"
  },
  {
    "locale": "hi",
    "id": "website",
    "slug": "ai-website-builder",
    "title": "एआई वेबसाइट बिल्डर",
    "description": "व्यावसायिक वेबसाइट, पोर्टफोलियो या लैंडिंग पेज के लिए पेज संरचना, ब्रांड सामग्री और उत्तरदायी डिज़ाइन की योजना बनाएं।",
    "intro": "दर्शक, आवश्यक पेज, नेविगेशन, सामग्री और मुख्य कार्रवाई तय करें। मोबाइल पर उपयोग और वितरण की शर्तें जांचें।",
    "question": "क्या होस्टिंग और डोमेन शामिल हैं?",
    "answer": "नहीं। Crelavo वेबसाइट प्रोजेक्ट और उसकी डिलीवरी पर केंद्रित है। काम शुरू करने से पहले दायरा और लागत जांचें।"
  }
,...creativeMarketProfiles,...expandedCreativeProfiles,...workflowLocaleProfiles,...finalCategoryProfiles] as const;
export type MarketCategoryLocale="ar"|"es"|"pt"|"hi"|"nl"|"it"|"el"|"ro"|"az";
export function marketCategoryTag(locale:MarketCategoryLocale){return locale==="pt"?"pt-BR":locale;}
export function marketCategoryBySlug(locale:MarketCategoryLocale,slug:string){return marketCategoryProfiles.find(p=>p.locale===locale&&p.slug===slug)}
export function marketCategoryAlternates(id:string):Record<string,string>{return Object.fromEntries(marketCategoryProfiles.filter(p=>p.id===id).map(p=>[marketCategoryTag(p.locale),"/"+p.locale+"/"+p.slug]));}
export const marketCategoryLanguageNames:Record<string,string>={"en-US":"English","tr-TR":"Türkçe","de-DE":"Deutsch","fr-FR":"Français","zh-Hans":"简体中文",ar:"العربية",es:"Español","pt-BR":"Português",hi:"हिन्दी",nl:"Nederlands",it:"Italiano",el:"Ελληνικά",ro:"Română",az:"Azərbaycanca"};
