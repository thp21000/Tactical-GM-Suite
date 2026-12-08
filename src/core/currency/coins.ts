export const COIN_FACTORS={pc:1,pa:10,pe:50,po:100,pp:1000} as const;
export type Coin=keyof typeof COIN_FACTORS;
export const toCopper=(amount:number,coin:Coin)=>amount*COIN_FACTORS[coin];
export function coinOptions(system:"PF2E"|"DND5E"):Coin[]{return system==="DND5E"?["pc","pa","pe","po","pp"]:["pc","pa","po","pp"];}
export function coinCode(value:string):Coin|undefined{const map:Record<string,Coin>={pc:"pc",cp:"pc",pa:"pa",sp:"pa",pe:"pe",ep:"pe",po:"po",gp:"po",pp:"pp"};const k=value.trim().toLowerCase();return Object.prototype.hasOwnProperty.call(map,k)?map[k]:undefined;}
export function coinLabel(coin:Coin,language:string){return language==="en"?({pc:"cp",pa:"sp",pe:"ep",po:"gp",pp:"pp"} as const)[coin]:coin;}
