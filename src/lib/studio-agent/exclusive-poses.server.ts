import "server-only";
import type {ExclusivePoseSlot} from "./exclusive-pose-contract";
// Only manually visually screened, checksum-verified fictional adult reference images. No review-only assets, weights or user media.
export const exclusiveAcceptedPoses:Readonly<Record<string,{slug:string;pose:ExclusivePoseSlot;path:string;sha256:string;bytes:number;mime:"image/jpeg"}>>={
  "amara/fullbody_front": {
    "slug": "amara",
    "pose": "fullbody_front",
    "path": "crelavo-exclusive/amara/v1/poses/accepted/fullbody_front-a7760501af8de08b54fef0c818e2f01b3b72faac16396536d67bfc175c8679ec.jpg",
    "sha256": "a7760501af8de08b54fef0c818e2f01b3b72faac16396536d67bfc175c8679ec",
    "bytes": 530310,
    "mime": "image/jpeg"
  },
  "amara/fullbody_angle": {
    "slug": "amara",
    "pose": "fullbody_angle",
    "path": "crelavo-exclusive/amara/v1/poses/accepted/fullbody_angle-8d2272d1fdb94dd7e765489c67d89915d27bcc03d299b07f739e13f96cd28fd1.jpg",
    "sha256": "8d2272d1fdb94dd7e765489c67d89915d27bcc03d299b07f739e13f96cd28fd1",
    "bytes": 524051,
    "mime": "image/jpeg"
  },
  "amara/fullbody_back": {
    "slug": "amara",
    "pose": "fullbody_back",
    "path": "crelavo-exclusive/amara/v1/poses/accepted/fullbody_back-b52f3d4ab026ebbc9bbed5282529230c202b17f5b002a201692234d63a321d1e.jpg",
    "sha256": "b52f3d4ab026ebbc9bbed5282529230c202b17f5b002a201692234d63a321d1e",
    "bytes": 533280,
    "mime": "image/jpeg"
  },
  "amara/sitting_front": {
    "slug": "amara",
    "pose": "sitting_front",
    "path": "crelavo-exclusive/amara/v1/poses/accepted/sitting_front-e19d9665428a3acba395837da14e2c80e49f319502d13f85f2d075ba5d96d41f.jpg",
    "sha256": "e19d9665428a3acba395837da14e2c80e49f319502d13f85f2d075ba5d96d41f",
    "bytes": 595572,
    "mime": "image/jpeg"
  },
  "amara/halfbody_front": {
    "slug": "amara",
    "pose": "halfbody_front",
    "path": "crelavo-exclusive/amara/v1/poses/accepted/halfbody_front-c48ee8aa65c40cff23a13d64d567a7491c769898e98162535b57050843946d6f.jpg",
    "sha256": "c48ee8aa65c40cff23a13d64d567a7491c769898e98162535b57050843946d6f",
    "bytes": 653566,
    "mime": "image/jpeg"
  },
  "kwame/fullbody_front": {
    "slug": "kwame",
    "pose": "fullbody_front",
    "path": "crelavo-exclusive/kwame/v1/poses/accepted/fullbody_front-a926b71db2e6c86503ac51bbc4eaea14a87747d45f79a5c015b622a6d3b07604.jpg",
    "sha256": "a926b71db2e6c86503ac51bbc4eaea14a87747d45f79a5c015b622a6d3b07604",
    "bytes": 507880,
    "mime": "image/jpeg"
  },
  "kwame/fullbody_angle": {
    "slug": "kwame",
    "pose": "fullbody_angle",
    "path": "crelavo-exclusive/kwame/v1/poses/accepted/fullbody_angle-5bdd741aace1b8e8c53b46c6c5cc4a533bedd38361f33e43ebc2455ddfe31dd3.jpg",
    "sha256": "5bdd741aace1b8e8c53b46c6c5cc4a533bedd38361f33e43ebc2455ddfe31dd3",
    "bytes": 509314,
    "mime": "image/jpeg"
  },
  "kwame/fullbody_back": {
    "slug": "kwame",
    "pose": "fullbody_back",
    "path": "crelavo-exclusive/kwame/v1/poses/accepted/fullbody_back-e50b0e42822714955be362e73201422b32979e1fa5648ae912a5788108851dc2.jpg",
    "sha256": "e50b0e42822714955be362e73201422b32979e1fa5648ae912a5788108851dc2",
    "bytes": 529539,
    "mime": "image/jpeg"
  },
  "kwame/sitting_front": {
    "slug": "kwame",
    "pose": "sitting_front",
    "path": "crelavo-exclusive/kwame/v1/poses/accepted/sitting_front-f6bebbab7e4c539990302a4db26a042463d2fecd53cb1634de8e493d4239ed07.jpg",
    "sha256": "f6bebbab7e4c539990302a4db26a042463d2fecd53cb1634de8e493d4239ed07",
    "bytes": 558664,
    "mime": "image/jpeg"
  },
  "kwame/sitting_angle": {
    "slug": "kwame",
    "pose": "sitting_angle",
    "path": "crelavo-exclusive/kwame/v1/poses/accepted/sitting_angle-0bccdac331173d361b54ad16f5bf534196b4c6db2e8310ea48d9ad07d4d0ac3a.jpg",
    "sha256": "0bccdac331173d361b54ad16f5bf534196b4c6db2e8310ea48d9ad07d4d0ac3a",
    "bytes": 589894,
    "mime": "image/jpeg"
  },
  "kwame/halfbody_front": {
    "slug": "kwame",
    "pose": "halfbody_front",
    "path": "crelavo-exclusive/kwame/v1/poses/accepted/halfbody_front-706ca2f1562de453eaed94b0670e698aea7b129481d77860fc37a24ac1ed035d.jpg",
    "sha256": "706ca2f1562de453eaed94b0670e698aea7b129481d77860fc37a24ac1ed035d",
    "bytes": 667824,
    "mime": "image/jpeg"
  }
};
