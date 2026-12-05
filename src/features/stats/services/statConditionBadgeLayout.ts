import type { BoundingBox, Vector2 } from "@owlbear-rodeo/sdk";

export type OccupiedSides = {top:boolean;bottom:boolean};
const BASE_BADGE_SCALE=0.2574;
const MAX_BADGES_PER_RING=12;
const BADGE_RING_GAP=1.08;
const FIRST_RING_RADIAL_OFFSET_BADGE_RATIO=0.22;

export function conditionBadgeScale(bounds:BoundingBox, dpi:number, sides:OccupiedSides):number {
  const diameter=Math.max(bounds.width,bounds.height);
  if (!(dpi>0) || !Number.isFinite(dpi) || !(diameter>0)) return BASE_BADGE_SCALE;
  // Only for exceptionally flat tokens with BOTH sides occupied: fit the
  // badge inside the available vertical strip rather than cover a dock.
  const size=sides.top&&sides.bottom ? Math.min(diameter*BASE_BADGE_SCALE,bounds.height*.8) : diameter*BASE_BADGE_SCALE;
  return size/dpi;
}

function legacyPlacement(index:number,total:number,bounds:BoundingBox,diameter:number):Vector2 {
  const ring=Math.floor(index/MAX_BADGES_PER_RING);
  const count=Math.min(MAX_BADGES_PER_RING,total-ring*MAX_BADGES_PER_RING);
  const start=count===2?0:count===4?-45:-90;
  const angle=(start+(index%MAX_BADGES_PER_RING)*360/Math.max(1,count))*Math.PI/180;
  const tokenRadius=Math.max(bounds.width,bounds.height)/2;
  const radius=tokenRadius+diameter*FIRST_RING_RADIAL_OFFSET_BADGE_RATIO+ring*diameter*BADGE_RING_GAP;
  return {x:bounds.center.x-tokenRadius*.03+Math.cos(angle)*radius,
    y:bounds.center.y-tokenRadius*.025+Math.sin(angle)*radius};
}

/** Entire badge squares stay out of occupied upper/lower strips. */
export function conditionBadgePositions(total:number,bounds:BoundingBox,diameter:number,sides:OccupiedSides):Vector2[] {
  if(total<=0||!(diameter>0)||!Number.isFinite(diameter))return [];
  if(!sides.top&&!sides.bottom) return Array.from({length:total},(_,i)=>legacyPlacement(i,total,bounds,diameter));
  const result:Vector2[]=[];
  // Use the diagonal of the badge image, not just its diameter, for spacing:
  // even the bounding squares of adjacent badges cannot touch each other.
  const spacing=diameter*Math.SQRT2*1.04;
  const clearance=diameter*.04;
  const half=diameter/2;
  if(sides.top&&sides.bottom) {
    const usable=Math.max(0,bounds.height-diameter-2*clearance);
    const perSide=Math.max(1,Math.floor(usable/spacing)+1);
    for(let i=0;i<total;){
      const column=Math.floor(i/(perSide*2));
      const count=Math.min(perSide*2,total-i);
      const left=Math.ceil(count/2),right=Math.floor(count/2);
      for(let j=0;j<count;j++){
        const side=j%2===0?-1:1;
        const row=Math.floor(j/2),n=side===-1?left:right;
        result.push({x:side===-1?bounds.min.x-half-clearance-column*spacing:bounds.max.x+half+clearance+column*spacing,
          y:bounds.center.y+(row-(n-1)/2)*spacing});
      }
      i+=count;
    }
    return result;
  }
  const direction=sides.top?1:-1;
  const centerY=sides.top?Math.max(bounds.center.y,bounds.min.y+half+clearance):
    Math.min(bounds.center.y,bounds.max.y-half-clearance);
  const baseRadius=Math.max(bounds.width,bounds.height)/2+diameter*FIRST_RING_RADIAL_OFFSET_BADGE_RATIO;
  for(let ring=0;result.length<total;ring++){
    const radius=baseRadius+ring*spacing;
    // Chord spacing guarantees non-intersection inside a semicircle.
    const minAngle=2*Math.asin(Math.min(1,spacing/(2*radius)));
    const capacity=Math.max(1,Math.floor(Math.PI/minAngle)+1);
    const count=Math.min(capacity,total-result.length);
    for(let i=0;i<count;i++){
      const angle=count===1?Math.PI/2:i*Math.PI/(count-1);
      result.push({x:bounds.center.x+Math.cos(angle)*radius,
        y:centerY+direction*Math.sin(angle)*radius});
    }
  }
  return result;
}
