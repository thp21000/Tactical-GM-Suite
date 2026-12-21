// The single compositing pass is shared, but each module owns its own inputs.
export function visionLightingPolicy(environment:boolean,vision:boolean,quality:"off"|"low"|"medium"|"high",paused:boolean){
 const active=!paused&&quality!=="off";return {environment:active&&environment,vision:active&&vision,requested:active&&(environment||vision)};
}
