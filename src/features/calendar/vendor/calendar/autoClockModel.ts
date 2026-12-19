export const CLOCK_RATES=[0,1,2,4,6,12,24,48,96,144,288] as const;
export const MAX_CLOCK_RATE=288;
export type ClockRate=number;
export const isClockRate=(v:unknown):v is ClockRate=>typeof v==="number"&&Number.isFinite(v)&&(v===0||v>=1&&v<=MAX_CLOCK_RATE&&Math.abs(v*100-Math.round(v*100))<1e-8);
// Legacy saved presets below 1 represented a percentage; preserve the
// actual speed of 0.6.71 rather than suddenly accelerating existing scenes.
export function readClockRate(value:unknown):ClockRate|null{
 if(isClockRate(value))return value;
 switch(value){case .75:return 1.25;case .5:return 1.5;case .25:return 1.75;case .1:return 1.9;default:return null;}
}
export function clockMultiplier(rate:ClockRate):number{return isClockRate(rate)?rate:0;}
// No catch-up after sleep/disconnection. Accumulate fractional campaign minutes
// while the elected clock is active, with a bounded delay for timer throttling.
export function clockStep(carry:number,elapsed:number,rate:ClockRate){
 if(!isClockRate(rate)||rate===0||!Number.isFinite(carry)||carry<0||carry>=60000||!Number.isFinite(elapsed)||elapsed<0||elapsed>120000)return {minutes:0,carry:0};
 const total=carry+elapsed*clockMultiplier(rate),minutes=Math.floor((total+1e-7)/60000);
 return {minutes,carry:Math.max(0,total-minutes*60000)};
}
