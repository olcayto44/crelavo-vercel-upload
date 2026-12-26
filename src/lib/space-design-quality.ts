export const spaceGeometryCriteria=["cameraPerspective","wallGeometry","openings","fixedStructures","floorCeilingGeometry","siteBoundaries","safetyFeatures"] as const;
export type SpaceGeometryCriterion=typeof spaceGeometryCriteria[number];
export type SpaceGeometryReview={originalAssetId:string;designAssetId:string;criteria:Record<SpaceGeometryCriterion,"pass"|"fail"|"uncertain"|"not_applicable">;reviewer:"vision"|"human";reviewedAt:string};
export function assessSpaceGeometry(review:SpaceGeometryReview,originalAssetId:string,designAssetId:string){
 const valid=!!originalAssetId&&!!designAssetId&&originalAssetId!==designAssetId&&review.originalAssetId===originalAssetId&&review.designAssetId===designAssetId&&["vision","human"].includes(review.reviewer)&&Number.isFinite(Date.parse(review.reviewedAt));
 const required:SpaceGeometryCriterion[]=spaceGeometryCriteria.filter(k=>k!=="siteBoundaries"&&k!=="safetyFeatures");
 const failed=spaceGeometryCriteria.filter(k=>review.criteria?.[k]!=="pass"&&!(review.criteria?.[k]==="not_applicable"&&!required.includes(k)));
 return {approved:valid&&failed.length===0,failed,valid};
}
// A trusted server-side reviewer must inspect the actual original/design pair.
// Never accept review evidence supplied by a customer. This gate alone does not perform visual analysis.
