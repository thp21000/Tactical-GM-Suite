export const CLOCK_RATES=[0,1,.75,.5,.25,.1] as const;
export type ClockRate=typeof CLOCK_RATES[number];
export const isClockRate=(v:unknown):v is ClockRate=>typeof v==="number"&&(CLOCK_RATES as readonly number[]).includes(v);
// The persisted rate is a pacing preset, not a direct speed multiplier.
// 75% means 25% faster than reality, 10% means 90% faster. Zero stops.
export function clockMultiplier(rate:ClockRate):number{
 return !isClockRate(rate)||rate===0?0:(200-Math.round(rate*100))/100;
}
// No catch-up after sleep/disconnection. Accumulate fractional campaign minutes
// while the elected clock is active, with a bounded delay for timer throttling.
export function clockStep(carry:number,elapsed:number,rate:ClockRate){
 if(!isClockRate(rate)||rate===0||!Number.isFinite(carry)||carry<0||carry>=60000||!Number.isFinite(elapsed)||elapsed<0||elapsed>120000)return {minutes:0,carry:0};
 const total=carry+elapsed*clockMultiplier(rate),minutes=Math.floor(total/60000);
 return {minutes,carry:total-minutes*60000};
}
