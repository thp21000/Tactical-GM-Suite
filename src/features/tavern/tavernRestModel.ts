import type {GameSystemPreference} from "../../core/config/appOptions";
export type RestInput={level?:number;constitution?:number;amount?:number};
const int=(n:unknown,min:number,max:number):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=min&&n<=max;
// HP-only recovery; the GM must establish that an eligible rest occurred.
export function restRecovery(system:GameSystemPreference,current:number,max:number,input:RestInput):number|undefined{
 if(!Number.isFinite(current)||!Number.isFinite(max)||current<=0||max<current||max<=0)return;
 let amount:number;
 if(system==="PF2E"){
  if(!int(input.level,1,20)||!int(input.constitution,-10,20))return;
  amount=input.level*Math.max(1,input.constitution);
 }else if(system==="DND5E")amount=max-current;
 else{if(!int(input.amount,0,100000000))return;amount=input.amount;}
 return Math.min(max-current,amount);
}
