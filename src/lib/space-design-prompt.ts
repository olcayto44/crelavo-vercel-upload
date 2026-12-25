import {spaceGroups} from "./space-design-options";
const layouts:Record<string,string>={
 residential:"Arrange movable furniture for daily living, comfortable circulation and practical storage.",
 office:"Plan workstations, meeting furniture, reception and accessible circulation without changing partitions.",
 retail:"Arrange product displays, shelves, checkout and customer circulation appropriate to the selected trade. Keep entrances, exits and sightlines clear.",
 hospitality:"Arrange guest seating, service furniture and movable equipment; separate guest and service circulation where visible.",
 industrial:"Conceptual equipment and storage layout only. Keep loading access, marked aisles, emergency exits and existing safety equipment unobstructed. Do not invent engineering specifications.",
 outdoor:"Use weather-appropriate movable seating, planters and outdoor furnishings. Preserve terrain, existing trees, boundaries, drainage and access.",
 services:"Arrange service stations, waiting furniture and equipment appropriate to the business; preserve privacy and circulation."
};
export function spaceDesignPrompt(property:string,area:string,style:string,budget:string){
 const group=spaceGroups.find(g=>g.types.some(t=>t===property));
 return ["Create a photorealistic conceptual design of the supplied "+property+" / "+area+" in "+style+" style.",layouts[group?.id||"residential"],"Budget direction: "+budget,"Apply budget to appropriate movable furnishings and equipment, not structural alterations.","Preserve original camera position, perspective, room proportions, walls, columns, doors, windows, stairs, flooring, permanent fixtures, exterior views and image margins. Preserve all visible damage and safety equipment. Do not add or remove openings. Do not obstruct circulation or emergency access.","Use realistic object scale, contact shadows and existing light direction. No people, text or logos. This is a visual concept, not a measured architectural, engineering or safety plan."].join(" ");
}
