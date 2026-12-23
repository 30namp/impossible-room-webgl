const GALLERY = 0, FOREST = 1;
function resolveMovement(previousPosition, nextPosition, worldId) {
 const candidatePosition = nextPosition.slice();
 const previousZ = previousPosition[2];
 const nextZ = candidatePosition[2];
 const crossedPlane =
   (previousZ < 0 && nextZ >= 0) ||
   (previousZ > 0 && nextZ <= 0);
 if (crossedPlane) {
   const crossingT = -previousZ / (nextZ - previousZ);
   const crossingX = previousPosition[0]
     + (candidatePosition[0] - previousPosition[0]) * crossingT;
   const insideOpening = Math.abs(crossingX) < .79;
   const movingIntoOtherWorld = (worldId === GALLERY && nextZ >= 0)
     || (worldId === FOREST && nextZ <= 0);
   if (insideOpening && movingIntoOtherWorld) {
     const nextWorld = worldId === GALLERY ? FOREST : GALLERY;
     const safeZ = worldId === GALLERY
       ? Math.max(.015, nextZ) : Math.min(-.04, nextZ);
     return {
       p: [candidatePosition[0], candidatePosition[1], safeZ],
       w: nextWorld
     };
   }
 }
 if (worldId === GALLERY) {
   if (Math.abs(candidatePosition[0]) < 1.79
       && candidatePosition[2] > -.035 && candidatePosition[2] < 3.50)
     return {p: previousPosition.slice(), w: worldId};
   candidatePosition[0] = Math.max(-10, Math.min(10, candidatePosition[0]));
   candidatePosition[2] = Math.max(-11, Math.min(11, candidatePosition[2]));
 } else {
   candidatePosition[0] = Math.max(-7.3, Math.min(7.3, candidatePosition[0]));
   candidatePosition[2] = Math.max(.025, Math.min(17.5, candidatePosition[2]));
   for (let k=0;k<6;k++) {
     const treeZ = 3 + 4.4*k;
     if (Math.abs(Math.abs(candidatePosition[0])-5.7)<.73
         && Math.abs(candidatePosition[2]-treeZ)<.72)
       return {p: previousPosition.slice(), w: worldId};
   }
 }
 return {p: candidatePosition, w: worldId};
}

import assert from 'node:assert/strict';
let a=resolveMovement([0,1.68,-.08],[0,1.68,.04],0);assert.equal(a.w,1);assert(a.p[2]>0);
let b=resolveMovement([0,1.68,.08],[0,1.68,-.01],1);assert.equal(b.w,0);assert(b.p[2]<0);
let blocked=resolveMovement([1.2,1.68,-.08],[1.2,1.68,.04],0);assert.equal(blocked.w,0);assert(blocked.p[2]<0);
let blockedIn=resolveMovement([1.2,1.68,.08],[1.2,1.68,-.04],1);assert.equal(blockedIn.w,1);assert(blockedIn.p[2]>0);
console.log('PASS: forward, reverse, blocked outside, blocked inside');
