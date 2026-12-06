// An in-flight operation must never resume in another room/scene, even if
// the user switches away and back before the awaited SDK request finishes.
export function createOperationScope(readRoom:()=>string){
 const roomId=readRoom();
 let invalidated=false,closed=false;
 return {
  roomId,
  invalidate(){invalidated=true;},
  close(){closed=true;},
  assertCurrent(){
   if(closed||readRoom()!==roomId)throw Error("roomMismatch");
   if(invalidated)throw Error("sceneMismatch");
  },
 };
}
