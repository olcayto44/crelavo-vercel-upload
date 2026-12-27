import type { AlternativePage } from "./alternative-pages";

// Product scope checked against the official sources below on 2026-12-27.
// No competitor pricing, performance, or contractual guarantees are inferred.
type Entry = readonly [slug:string,name:string,kind:"business"|"space",source:string,focus:string,scenario:string,decision:string,dimension:string,check:string,criteria:string];
const entries: readonly Entry[] = [
  [
    "superside",
    "Superside",
    "business",
    "https://www.superside.com/about-us",
    "AI-supported creative agency services",
    "An enterprise marketing team needs campaign design capacity across multiple brands.",
    "Compare how a creative brief is assigned, which disciplines the agency covers, and how approval and staffing work.",
    "Creative team capacity",
    "Ask how delivery capacity is allocated across simultaneous briefs.",
    "Brief ownership, capacity allocation, brand approval"
  ],
  [
    "design-pickle",
    "Design Pickle",
    "business",
    "https://designpickle.com/how-design-pickle-works",
    "subscription design services with allocated creative hours",
    "A team has a regular queue of marketing design requests.",
    "Evaluate the number of design hours, active queue and request complexity against Crelavo's listed monthly image/video allowances.",
    "Queue and design time",
    "Compare a week of recurring requests with the daily hours and prioritization rules in the intended plan.",
    "Daily design hours, queue priority, request complexity"
  ],
  [
    "soona",
    "soona",
    "business",
    "https://soona.co/faqs",
    "studio product photography, video and creator content",
    "A physical product brand needs photographs of its actual inventory.",
    "Check product shipping, shot lists and whether physical photography is needed instead of synthetic visuals.",
    "Physical product capture",
    "For packaging accuracy, use a real product as the reference and confirm which workflow requires sending physical inventory.",
    "Shipping, shot list, product fidelity"
  ],
  [
    "penji",
    "Penji",
    "business",
    "https://penji.co/",
    "on-demand creative talent for marketing teams",
    "A marketing team wants additional design specialists without hiring internally.",
    "Compare design disciplines, request volume, brand familiarity and who owns the project review process.",
    "Design expertise",
    "Ask what specialists are assigned to each request and how brand guidelines are handed over.",
    "Design disciplines, team allocation, brand brief"
  ],
  [
    "kimp",
    "Kimp",
    "business",
    "https://www.kimp.io/pricing/",
    "subscription-based graphics and related creative design services",
    "A business needs recurring print and digital marketing design.",
    "Compare required graphic design formats, animation needs and plan-specific scope rather than treating every output as an interchangeable asset.",
    "Design formats",
    "Prepare a sample list of print, web and GIF deliverables to check which plan covers them.",
    "Print formats, animation, source files"
  ],
  [
    "manypixels",
    "ManyPixels",
    "business",
    "https://www.manypixels.co/help/how-manypixels-works",
    "recurring graphic design through a designer request queue",
    "A small in-house team needs frequent design requests.",
    "Evaluate expected queue throughput and designer continuity for repeated social or web visuals.",
    "Recurring graphic work",
    "Compare the weekly design queue against your monthly product imagery and video brief.",
    "Designer continuity, request queue, brand assets"
  ],
  [
    "billo",
    "Billo",
    "business",
    "https://help.billo.app/en/articles/10368596-how-does-billo-work",
    "creator-produced UGC videos and creator advertising workflows",
    "A consumer brand needs real people to demonstrate or review a product.",
    "Decide whether a real creator must handle the product, which permissions are needed and how the brand brief will be approved.",
    "Real creator participation",
    "A synthetic spokesperson is not a real consumer testimonial; verify releases and disclosure requirements separately.",
    "Creator selection, product shipment, usage permissions"
  ],
  [
    "insense",
    "Insense",
    "business",
    "https://insense.pro/contact-us",
    "creator marketplace for UGC, creator ads and organic posting",
    "A brand plans creative collaborations with social media creators.",
    "Check whether the project needs organic creator posting, paid usage of assets or only visual creative production.",
    "Creator distribution",
    "Compare creator participation and media usage terms before assessing the cost of a creative package.",
    "Creator brief, organic posting, paid usage"
  ],
  [
    "cohley",
    "Cohley",
    "business",
    "https://www.cohley.com/faq",
    "creator content and product seeding for consumer brands",
    "A brand needs creator-produced assets across a product catalog.",
    "Evaluate product seeding logistics, creator selection and asset rights for an ongoing content program.",
    "Product seeding",
    "Separate authentic creator involvement and product reviews from synthetic campaign concepts.",
    "Product logistics, creator approval, asset rights"
  ],
  [
    "influee",
    "Influee",
    "business",
    "https://influee.co/",
    "creator-produced UGC photos and videos with influencer marketing",
    "A brand is preparing localized social ad assets across markets.",
    "Check creator language, market coverage, licensing and whether the brand needs a creator posting workflow.",
    "Market-specific creators",
    "Check availability in the intended country and language; a brand query does not establish local service coverage.",
    "Creator language, usage rights, market eligibility"
  ],
  [
    "flocksy",
    "Flocksy",
    "business",
    "https://help.flocksy.com/what-can-i-request-an-overview-of-creative-services",
    "subscription creative services covering several design disciplines",
    "A marketing team has a mix of graphics, web imagery and creative work.",
    "Map each requested asset to the service category and review process before comparing a subscription with fixed deliverables.",
    "Cross-discipline scope",
    "Review the mix of illustration, web imagery and other creative requests before deciding.",
    "Service scope, source format, review process"
  ],
  [
    "nolimit-creatives",
    "NoLimit Creatives",
    "business",
    "https://help.nlc.com/en/articles/10560484-understanding-our-subscription-plans",
    "graphic and video design subscriptions configured around design scope and slots",
    "An ecommerce advertiser needs a mixture of social graphics and short video edits.",
    "Compare the available design slots, asset types and expected monthly output mix.",
    "Design capacity and slots",
    "Check whether your planned combination of static and video ads fits the selected subscription scope.",
    "Design slots, static/video mix, approvals"
  ],
  [
    "video-husky",
    "Video Husky",
    "business",
    "https://www.videohusky.com/",
    "video editing services working with submitted footage",
    "A creator or marketing team already has filmed footage and needs edited videos.",
    "Compare the editing queue, revisions, raw footage requirements and export formats rather than assuming footage generation is included.",
    "Editing existing footage",
    "Decide whether your campaign begins with recorded footage or needs new product visuals and video concepts.",
    "Raw footage, edit scope, output formats"
  ],
  [
    "flair-ai",
    "Flair.ai",
    "business",
    "https://flair.ai/",
    "AI product imagery and advertising asset creation",
    "An ecommerce brand needs visual concepts for a product catalog.",
    "Compare source product fidelity, packaging text and whether the team needs self-service editing or a scoped creative package.",
    "Product reference fidelity",
    "Try the same product reference and inspect label text, color accuracy and realistic proportions.",
    "Label fidelity, reference images, brand consistency"
  ],
  [
    "sofabrain",
    "SofaBrain",
    "space",
    "https://sofabrain.com/en/",
    "photo-based AI design for interiors, exteriors and commercial rooms",
    "A property owner wants style variations for an existing room photo.",
    "Compare style controls, scene preservation and whether the design retains the original openings and geometry.",
    "Room and style controls",
    "Use one room photo and inspect whether doors, windows and structural features stay recognizable.",
    "Style selection, room geometry, reference image"
  ],
  [
    "spacely-ai",
    "Spacely AI",
    "space",
    "https://www.spacely.ai/use-cases",
    "visual rendering workflows from photos, sketches and 3D design references",
    "An interior designer needs early render options for a client presentation.",
    "Check supported reference formats and whether specific surface edits can be isolated while protecting the rest of the scene.",
    "Reference formats and edits",
    "Test a sketch and a photo separately if both are required; confirm export rights and detail retention.",
    "Reference formats, targeted edits, export rights"
  ],
  [
    "mnml-ai",
    "mnml.ai",
    "space",
    "https://mnml.ai/press/mnml-launches-design-assistant",
    "AI architecture visualization and design assistant workflows",
    "An architecture team needs presentation visuals from a design brief.",
    "Compare render, video and board requirements against the intended workflow, and keep technical documentation separate.",
    "Architectural visualization workflow",
    "Check which design inputs, presentation assets and review steps your project requires.",
    "Design brief, visual outputs, professional review"
  ],
  [
    "promeai",
    "PromeAI",
    "space",
    "https://www.promeai.pro/architecture-sketch-transformation",
    "architectural sketch and model-view rendering",
    "An architect wants to explore materials or lighting from an existing sketch.",
    "Evaluate how faithfully a render follows a sketch, CAD view or model screenshot; do not rely on it for measured geometry.",
    "Sketch-to-render fidelity",
    "Use a fixed design reference and check how the output changes materials without altering essential geometry.",
    "Sketch fidelity, material variation, lighting"
  ],
  [
    "apply-design",
    "Apply Design",
    "space",
    "https://www.applydesign.io/",
    "virtual staging with customizable furniture arrangements",
    "A property marketer needs variations of the same vacant room.",
    "Compare placement controls, removal of clutter, furniture consistency across photos and export terms.",
    "Staging consistency",
    "Review photographs of the same room from two angles and check whether virtual furnishings remain consistent.",
    "Furniture consistency, object removal, editing"
  ],
  [
    "styldod",
    "Styldod",
    "space",
    "https://www.styldod.com/virtual-staging",
    "property photo virtual staging services",
    "A brokerage wants to present an empty listing with furnishings.",
    "Compare room disclosure requirements, service delivery and correction options for each photo.",
    "Listing-photo staging",
    "Confirm that staged imagery accurately represents what is virtual and what belongs to the property.",
    "Disclosure, delivery, corrections"
  ],
  [
    "boxbrownie",
    "BoxBrownie",
    "space",
    "https://www.boxbrownie.com/gallery/virtual-staging",
    "property photography editing and virtual furnishing",
    "A real estate photographer needs edited images for live listings.",
    "Compare human-assisted image service needs against a concept-only preview and check the current editing scope.",
    "Property photo editing",
    "For listing delivery, confirm export specifications and disclosure practices; a draft concept cannot replace a final edited photo.",
    "Edited imagery, turnaround terms, disclosure"
  ],
  [
    "roomstage",
    "RoomStage",
    "space",
    "https://www.roomstage.ai/features/instant-staging",
    "AI staging from uploaded vacant room photographs",
    "An agent wants staged imagery for a vacant listing.",
    "Evaluate which furniture styles, input photos and final export sizes are suitable for the listing.",
    "Vacant-room imagery",
    "Use an actual vacant room image and inspect permanent features before labeling an image as virtually staged.",
    "Input photo, furnishing styles, export size"
  ],
  [
    "homebyme",
    "HomeByMe",
    "space",
    "https://home.by.me/en/",
    "2D floor planning and 3D home furnishing software",
    "A homeowner needs editable room layouts and 3D furniture arrangements.",
    "Determine if editable measurements and 3D floor plans are essential, rather than a visual idea based on a photo.",
    "Editable floor plans",
    "Compare floor plan editing, furniture dimensions and room visualization as separate requirements.",
    "Floor plans, furniture sizes, 3D views"
  ],
  [
    "archivinci",
    "ArchiVinci",
    "space",
    "https://www.archivinci.com/about",
    "architecture-focused rendering from sketches, photos and model screenshots",
    "A design studio wants architectural visual variants for concept review.",
    "Test whether the original design remains identifiable across exterior, interior and lighting variations.",
    "Architectural reference fidelity",
    "Use the same elevation or reference photo to inspect continuity of openings, proportions and material choices.",
    "Elevations, render variants, material continuity"
  ],
  [
    "ai-homedesign",
    "AI HomeDesign",
    "space",
    "https://aihomedesign.com/virtual-staging",
    "virtual staging with regenerated and refined listing images",
    "A real estate marketer needs multiple staging options for an empty room.",
    "Evaluate which edits, export options and virtual furniture are appropriate for the original room photograph.",
    "Staged image revisions",
    "Check fixed architecture, furniture scale and listing disclosure before evaluating regenerated alternatives.",
    "Room scale, revisions, listing disclosure"
  ],
  [
    "decor8-ai",
    "Decor8.ai",
    "space",
    "https://prod-app.decor8.ai/",
    "photo-based room redesign, style transfer and color visualization",
    "A homeowner wants to compare wall colors and furniture styles.",
    "Check whether the tool previews paint and furniture ideas while preserving permanent room details.",
    "Color and style preview",
    "Use a room photo in representative light and compare the visual color concept with a physical sample.",
    "Paint appearance, reference style, room details"
  ],
  [
    "paintit-ai",
    "Paintit.ai",
    "space",
    "https://paintit.ai/for-business/ai-for-interior-designers/",
    "interior concept refinement from photos, sketches and natural-language instructions",
    "A designer wants to iterate on furniture and material concepts with a client.",
    "Compare conversational revision controls and sourcing requirements; separately verify export and commercial usage conditions.",
    "Concept revision and sourcing",
    "Check whether visual suggestions need exact purchasable furniture and whether output rights suit client work.",
    "Revision controls, item sourcing, commercial rights"
  ],
  ["designity","Designity","business","https://www.designity.com/design-as-a-service","ongoing creative and marketing services led by a creative director","A marketing team needs several creative disciplines under one recurring partnership.","Compare team assignment, creative direction, project scope and review ownership against fixed monthly image and video allowances.","Creative direction","Use one campaign brief to check who directs the work, which specialists participate and how revisions are approved.","Creative direction, specialist allocation, approval"],
  ["vidpros","Vidpros","business","https://vidpros.com/pricing/","subscription video editing for short and long-form footage","A creator or agency has existing footage and needs recurring edits.","Separate editing supplied footage from generating new advertising visuals; check the selected plan's output mix and delivery terms.","Video editing","Provide one raw video and a brief for a short cut and a longer edit; compare caption accuracy and revision scope.","Raw footage, short and long edits, revisions"],
  ["pixelcut","Pixelcut","business","https://www.pixelcut.ai/ai-product-photography","AI product photography with scene and background generation","An online seller needs several catalog and lifestyle images from one product reference.","Inspect original product shape, text, shadows and edge quality rather than assuming every generated variant is accurate.","Product scene generation","Compare a clean marketplace image and a lifestyle scene from the same reference product.","Packaging fidelity, edge detail, output size"],
  ["pebblely","Pebblely","business","https://www.pebblely.com/blog/introducing-new-pebblely/","AI product photography from uploaded reference photos and scene descriptions","A brand wants to explore new visual settings for a product without altering the product identity.","Check how reference cropping, background changes and lighting affect labels, materials and transparent edges.","Product background variations","Use the same transparent or reflective product reference in two scene descriptions and inspect the resulting edges.","Transparency, label legibility, scene consistency"],
  ["claid-ai","Claid.ai","business","https://help.claid.ai/en/article/ai-photoshoot-76as8m/","AI product photoshoots with styling, lighting and composition controls","An ecommerce team needs campaign hero images with coherent visual direction.","Compare a written scene brief, lighting, crop, composition and accurate product identity across variants.","Product photoshoot direction","Use an approved product reference and consistent brand brief for a hero image and a social crop.","Scene brief, lighting, product identity"],
  ["roomsketcher","RoomSketcher","space","https://www.roomsketcher.com/","measured floor planning, 3D interiors and visualization","A homeowner or retail designer needs an editable layout with dimensions.","Decide whether the project needs a scaled plan and furniture measurements or only a visual style concept.","Measured layout","Check an actual room's measurements, door clearance and editable plan requirements separately from rendered imagery.","Editable plan, verified dimensions, 3D views"],
  ["remodel-ai","Remodel AI","space","https://remodelai.app/","photo-based interior, exterior and landscaping remodel visualization","A property owner wants to explore changes to floors, walls, furniture or outdoor spaces.","Differentiate surface or furniture changes from structural changes, and inspect whether the existing openings and proportions remain recognizable.","Renovation visualization","Compare two material or furnishing alternatives from the same image; validate real materials, measurements and feasibility separately.","Original geometry, materials, exterior options"],
  ["magicplan","magicplan","space","https://magicplan.app/pricing","property capture, floor plans and project documentation","A field team needs measured room documentation for a property project.","Decide whether measured capture, annotated photos and estimates are required; those are distinct from a concept preview.","Field documentation","Verify dimensions on site and check the plan, documentation and report formats needed for the project.","Measured capture, annotated photos, reports"]
];
const group = (space:boolean) => entries.filter(e=>(e[2]==="space")===space);
const slugFor = (entry:Entry) => entry[0]+"-alternative";
export const categoryComparisonSources = Object.fromEntries(entries.map(e=>[slugFor(e),e[3]])) as Record<string,string>;
export const categoryComparisonSlugs = entries.map(slugFor);
export const categoryComparisonPages: AlternativePage[] = entries.map(entry=>{
 const [id,name,kind,,focus,scenario,decision,dimension,check,criteria]=entry;
 const space=kind==="space",slug=slugFor(entry);
 const crelavoFit=space?"Crelavo offers a space design preview for home and commercial furnishing concepts at four budget levels. Automatic AI production and commercial downloads are not currently available.":"Crelavo Business presents monthly and annual ecommerce creative packages with listed image, video and revision allowances. Confirm availability, scope and rights on the current package page before ordering.";
 const relatedGroup=group(space).filter(e=>e!==entry);
 const index=group(space).indexOf(entry);
 const relatedSlugs=[slugFor(relatedGroup[index%relatedGroup.length]),slugFor(relatedGroup[(index+1)%relatedGroup.length]),space?"virtual-staging-ai-alternative":"creatify-alternative"];
 const points=criteria.split(", ");
 return {slug,competitor:name,category:space?"AI space design":"Business creative services",title:name+" alternative",metaTitle:name+" vs Crelavo: "+(space?"Space Design":"Business Creative Services")+" Comparison",metaDescription:"Compare "+name+" and Crelavo for "+focus+". Review use cases, workflow fit and limitations before choosing.",h1:name+" vs Crelavo: "+(space?"Space design comparison":"Business creative comparison"),summary:name+" focuses on "+focus+". "+crelavoFit,bestFor:scenario,competitorFit:focus,crelavoFit,primaryKeyword:name+" alternative",secondaryKeywords:[name+" vs Crelavo",name+" comparison",space?"AI space design alternatives":"ecommerce creative services"],h2Sections:[{title:dimension+": what matters",body:scenario+" "+decision,bullets:points},{title:"How to evaluate "+name+" and Crelavo",body:check+" "+(space?"Compare an identical reference image and verify the output independently before relying on any design.":"Use one representative campaign brief and compare actual deliverables, usage rights and availability."),bullets:[]}],comparison:[{feature:"Primary workflow",competitor:focus,crelavo:space?"Residential and commercial furnishing concept preview":"Scoped ecommerce image and video package comparison"},{feature:dimension,competitor:decision,crelavo:check},{feature:"Current availability",competitor:"Check the linked official product information and current plan terms.",crelavo:space?"Preview only; automatic production and commercial downloads are not currently available.":"Confirm available packages and current ordering terms."}],faq:[{question:"Should I choose "+name+" or Crelavo?",answer:decision+" "+crelavoFit},{question:space?"Are the concepts suitable for construction or measured planning?":"How should I compare costs?",answer:space?"No. Verify actual dimensions, feasibility, property representation and safety independently.":"Compare the actual number and type of deliverables, revision terms, usage rights and current package availability; a subscription fee alone is not a like-for-like comparison."}],relatedSlugs};
});
