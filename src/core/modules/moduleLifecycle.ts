// A module preference controls local services, not room-wide permissions.
export function createModuleLifecycle(start:()=>()=>void){
 let stop:(()=>void)|undefined,disposed=false;
 return {
  update(enabled:boolean){
   if(disposed)return;
   if(enabled&&!stop)stop=start();
   else if(!enabled&&stop){const cleanup=stop;stop=undefined;cleanup();}
  },
  dispose(){
   if(disposed)return;
   disposed=true;
   const cleanup=stop;stop=undefined;cleanup?.();
  }
 };
}
