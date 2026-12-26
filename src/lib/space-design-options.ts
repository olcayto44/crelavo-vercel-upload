// Canonical property-specific catalog shared by the public explorer, Studio and server validation.
// Existing property and style IDs remain stable; areas are intentionally restricted by type.
const definitions=[
  {
    "id": "residential",
    "en": "Residential",
    "tr": "Konut",
    "properties": {
      "Apartment": [
        "Living room",
        "Bedroom",
        "Dining room",
        "Kitchen",
        "Bathroom",
        "Home office",
        "Studio apartment",
        "Balcony",
        "Entrance",
        "Sitting room",
        "Primary bedroom",
        "En-suite bathroom",
        "Children's bedroom",
        "Nursery",
        "Guest bedroom",
        "Guest bathroom",
        "Dressing room",
        "Study room",
        "Home library",
        "Bookshelf area",
        "Laundry room",
        "Pantry",
        "Hallway",
        "Storage room",
        "Multipurpose room",
        "Veranda",
        "Sunroom",
        "Terrace"
      ],
      "Villa": [
        "Living room",
        "Bedroom",
        "Dining room",
        "Kitchen",
        "Bathroom",
        "Home office",
        "Terrace",
        "Garden",
        "Entrance",
        "Sitting room",
        "Primary bedroom",
        "En-suite bathroom",
        "Children's bedroom",
        "Nursery",
        "Guest bedroom",
        "Guest bathroom",
        "Dressing room",
        "Study room",
        "Home library",
        "Bookshelf area",
        "Laundry room",
        "Pantry",
        "Hallway",
        "Storage room",
        "Multipurpose room",
        "Veranda",
        "Sunroom",
        "Garage",
        "Attic",
        "Basement",
        "Utility room"
      ],
      "House": [
        "Living room",
        "Bedroom",
        "Dining room",
        "Kitchen",
        "Bathroom",
        "Home office",
        "Terrace",
        "Garden",
        "Entrance",
        "Sitting room",
        "Primary bedroom",
        "En-suite bathroom",
        "Children's bedroom",
        "Nursery",
        "Guest bedroom",
        "Guest bathroom",
        "Dressing room",
        "Study room",
        "Home library",
        "Bookshelf area",
        "Laundry room",
        "Pantry",
        "Hallway",
        "Storage room",
        "Multipurpose room",
        "Veranda",
        "Sunroom",
        "Garage",
        "Attic",
        "Basement",
        "Utility room"
      ]
    }
  },
  {
    "id": "office",
    "en": "Office spaces",
    "tr": "Ofis alanları",
    "properties": {
      "Office": [
        "Open office",
        "Meeting room",
        "Reception",
        "Home office",
        "Executive office",
        "Break room",
        "Private office",
        "Boardroom",
        "Training room",
        "Staff kitchenette",
        "Staff restroom",
        "Storage room"
      ],
      "Co-working space": [
        "Open office",
        "Meeting room",
        "Reception",
        "Quiet work area",
        "Break room",
        "Private office",
        "Boardroom",
        "Training room",
        "Staff kitchenette",
        "Staff restroom",
        "Storage room"
      ],
      "Business center": [
        "Reception",
        "Open office",
        "Executive office",
        "Meeting room",
        "Break room",
        "Private office",
        "Boardroom",
        "Training room",
        "Staff kitchenette",
        "Staff restroom",
        "Storage room"
      ]
    }
  },
  {
    "id": "retail",
    "en": "Retail",
    "tr": "Mağaza",
    "properties": {
      "Commercial unit": [
        "Sales floor",
        "Checkout area",
        "Display window",
        "Stockroom",
        "Entrance",
        "Back office",
        "Staff room",
        "Staff restroom",
        "Customer waiting area"
      ],
      "Clothing store": [
        "Sales floor",
        "Checkout area",
        "Display window",
        "Stockroom",
        "Fitting room",
        "Entrance",
        "Back office",
        "Staff room",
        "Staff restroom",
        "Customer waiting area"
      ],
      "Supermarket": [
        "Sales floor",
        "Checkout area",
        "Fresh produce area",
        "Stockroom",
        "Entrance",
        "Back office",
        "Staff room",
        "Staff restroom",
        "Customer waiting area"
      ],
      "Boutique": [
        "Sales floor",
        "Checkout area",
        "Display window",
        "Stockroom",
        "Fitting room",
        "Back office",
        "Staff room",
        "Staff restroom",
        "Customer waiting area"
      ],
      "Electronics store": [
        "Sales floor",
        "Checkout area",
        "Display window",
        "Product demo area",
        "Stockroom",
        "Back office",
        "Staff room",
        "Staff restroom",
        "Customer waiting area"
      ],
      "Pharmacy": [
        "Sales floor",
        "Checkout area",
        "Stockroom",
        "Consultation area",
        "Back office",
        "Staff room",
        "Staff restroom",
        "Customer waiting area"
      ],
      "Cosmetics store": [
        "Sales floor",
        "Checkout area",
        "Display window",
        "Product demo area",
        "Stockroom",
        "Back office",
        "Staff room",
        "Staff restroom",
        "Customer waiting area"
      ],
      "Furniture store": [
        "Showroom floor",
        "Checkout area",
        "Display window",
        "Stockroom",
        "Back office",
        "Staff room",
        "Staff restroom",
        "Customer waiting area"
      ],
      "Bookstore": [
        "Sales floor",
        "Reading area",
        "Checkout area",
        "Display window",
        "Stockroom",
        "Back office",
        "Staff room",
        "Staff restroom",
        "Customer waiting area"
      ],
      "Jewelry store": [
        "Sales floor",
        "Checkout area",
        "Display window",
        "Consultation area",
        "Back office",
        "Staff room",
        "Staff restroom",
        "Customer waiting area"
      ],
      "Hardware store": [
        "Sales floor",
        "Checkout area",
        "Stockroom",
        "Loading area",
        "Back office",
        "Staff room",
        "Staff restroom",
        "Customer waiting area"
      ],
      "Shopping mall": [
        "Entrance",
        "Retail corridor",
        "Food court",
        "Reception",
        "Common seating area",
        "Back office",
        "Staff room",
        "Staff restroom",
        "Customer waiting area"
      ]
    }
  },
  {
    "id": "hospitality",
    "en": "Hospitality",
    "tr": "Yeme içme ve konaklama",
    "properties": {
      "Restaurant": [
        "Dining area",
        "Service counter",
        "Commercial kitchen",
        "Outdoor seating",
        "Entrance",
        "Restroom",
        "Staff room",
        "Storage room",
        "Veranda"
      ],
      "Cafe": [
        "Dining area",
        "Service counter",
        "Commercial kitchen",
        "Outdoor seating",
        "Entrance",
        "Restroom",
        "Staff room",
        "Storage room",
        "Veranda"
      ],
      "Hotel": [
        "Lobby",
        "Guest room",
        "Dining area",
        "Reception",
        "Terrace",
        "Commercial kitchen",
        "Restroom",
        "Staff room",
        "Storage room",
        "En-suite bathroom",
        "Guest bathroom",
        "Veranda"
      ],
      "Bakery": [
        "Sales floor",
        "Service counter",
        "Commercial kitchen",
        "Stockroom",
        "Restroom",
        "Staff room",
        "Storage room",
        "Veranda"
      ],
      "Guesthouse": [
        "Guest room",
        "Reception",
        "Dining area",
        "Terrace",
        "Restroom",
        "Staff room",
        "Storage room",
        "En-suite bathroom",
        "Guest bathroom",
        "Veranda"
      ]
    }
  },
  {
    "id": "industrial",
    "en": "Industrial",
    "tr": "Endüstriyel",
    "properties": {
      "Factory": [
        "Production floor",
        "Assembly area",
        "Storage area",
        "Loading area",
        "Staff area",
        "Staff restroom",
        "Staff room",
        "Private office",
        "Utility room"
      ],
      "Warehouse": [
        "Storage area",
        "Packing area",
        "Loading area",
        "Staff area",
        "Staff restroom",
        "Staff room",
        "Private office",
        "Utility room"
      ],
      "Workshop": [
        "Production floor",
        "Workstation area",
        "Storage area",
        "Staff area",
        "Staff restroom",
        "Staff room",
        "Private office",
        "Utility room"
      ],
      "Distribution center": [
        "Storage area",
        "Packing area",
        "Loading area",
        "Staff area",
        "Staff restroom",
        "Staff room",
        "Private office",
        "Utility room"
      ],
      "Auto service workshop": [
        "Workstation area",
        "Reception",
        "Storage area",
        "Staff area",
        "Staff restroom",
        "Staff room",
        "Private office",
        "Utility room"
      ]
    }
  },
  {
    "id": "outdoor",
    "en": "Outdoor",
    "tr": "Dış mekân",
    "properties": {
      "Garden": [
        "Garden",
        "Patio",
        "Terrace",
        "Outdoor seating",
        "Entrance",
        "Play area",
        "Veranda"
      ],
      "Courtyard": [
        "Garden",
        "Patio",
        "Outdoor seating",
        "Entrance",
        "Veranda"
      ],
      "Outdoor venue": [
        "Outdoor seating",
        "Event area",
        "Entrance",
        "Service area",
        "Veranda"
      ],
      "Park": [
        "Garden",
        "Outdoor seating",
        "Play area",
        "Entrance"
      ],
      "Pool terrace": [
        "Terrace",
        "Outdoor seating",
        "Patio",
        "Entrance",
        "Veranda"
      ]
    }
  },
  {
    "id": "services",
    "en": "Services",
    "tr": "Hizmet işletmeleri",
    "properties": {
      "Salon": [
        "Reception",
        "Service area",
        "Waiting area",
        "Styling stations",
        "Restroom",
        "Staff room",
        "Storage room"
      ],
      "Gym": [
        "Reception",
        "Training area",
        "Waiting area",
        "Locker room",
        "Restroom",
        "Staff room",
        "Storage room"
      ],
      "Clinic": [
        "Reception",
        "Waiting area",
        "Consultation area",
        "Treatment room",
        "Staff area",
        "Restroom",
        "Staff room",
        "Storage room"
      ],
      "Showroom": [
        "Reception",
        "Display area",
        "Showroom floor",
        "Consultation area",
        "Restroom",
        "Staff room",
        "Storage room"
      ],
      "Barbershop": [
        "Reception",
        "Styling stations",
        "Waiting area",
        "Restroom",
        "Staff room",
        "Storage room"
      ],
      "Spa": [
        "Reception",
        "Waiting area",
        "Treatment room",
        "Relaxation area",
        "Restroom",
        "Staff room",
        "Storage room"
      ],
      "Dental clinic": [
        "Reception",
        "Waiting area",
        "Treatment room",
        "Staff area",
        "Restroom",
        "Staff room",
        "Storage room"
      ],
      "Auto showroom": [
        "Reception",
        "Showroom floor",
        "Consultation area",
        "Display area",
        "Restroom",
        "Staff room",
        "Storage room"
      ]
    }
  },
  {
    "id": "education",
    "en": "Education",
    "tr": "Eğitim",
    "properties": {
      "School": [
        "Classroom",
        "Library room",
        "Science lab",
        "Computer lab",
        "Art room",
        "School cafeteria",
        "Reception",
        "Staff area",
        "Restroom",
        "Staff room",
        "Storage room"
      ],
      "Kindergarten": [
        "Classroom",
        "Play room",
        "Play area",
        "Reading area",
        "Reception",
        "Rest area",
        "Restroom",
        "Staff room",
        "Storage room"
      ],
      "University": [
        "Lecture hall",
        "Classroom",
        "Seminar room",
        "Library room",
        "Computer lab",
        "Science lab",
        "Staff area",
        "Restroom",
        "Staff room",
        "Storage room"
      ],
      "Training center": [
        "Classroom",
        "Seminar room",
        "Computer lab",
        "Workshop classroom",
        "Reception",
        "Restroom",
        "Staff room",
        "Storage room"
      ],
      "Library": [
        "Reading area",
        "Bookshelf area",
        "Quiet study area",
        "Reception",
        "Children's reading area",
        "Restroom",
        "Staff room",
        "Storage room"
      ]
    }
  }
] as const;
export type SpaceGroupId=typeof definitions[number]["id"];
export type SpaceGroup={id:SpaceGroupId;en:string;tr:string;types:readonly string[];areas:readonly string[]};
export const spaceGroups:readonly SpaceGroup[]=definitions.map(g=>({id:g.id,en:g.en,tr:g.tr,types:Object.keys(g.properties),areas:[...new Set(Object.values(g.properties).flatMap(v=>Array.from(v as readonly string[])))]}));
const properties=new Map<string, {group:SpaceGroupId;areas:readonly string[]}>();
for(const g of definitions)for(const [property,areas] of Object.entries(g.properties))properties.set(property,{group:g.id,areas});
export function getSpaceGroup(property:string){return properties.get(property)?.group;}
export function getSpaceAreas(property:string):readonly string[]{return properties.get(property)?.areas??[];}
export const spaceStyles=["Modern","Scandinavian","Warm minimalist","Contemporary luxury","Industrial","Classic","Mediterranean","Natural","Brand-led"] as const;
export function isSpaceSelection(property:string,room:string,style:string):boolean {
 return getSpaceAreas(property).includes(room)&&spaceStyles.some(value=>value===style);
}
export function resolveSpaceSelection(property?:string|null,area?:string|null){
 const selected=typeof property==="string"&&properties.has(property)?property:spaceGroups[0].types[0];
 const areas=getSpaceAreas(selected);
 return {property:selected,area:typeof area==="string"&&areas.includes(area)?area:areas[0],group:getSpaceGroup(selected)!};
}
export const spacePurposes=["concept","sale","rent"] as const;
export type SpacePurpose=typeof spacePurposes[number];

