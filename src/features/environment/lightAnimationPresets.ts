export const LIGHT_ANIMATIONS=["steady","flicker","pulse","breathe","candleFlicker","campfireFlicker","embersGlow","windFlame","magicWave","heartbeat","arcaneSurge","unstableNeon","emergencyPulse","reactorPulse","bioluminescence","lighthouse"] as const;
export type LightAnimation=typeof LIGHT_ANIMATIONS[number];
export const LIGHT_ANIMATION_PRESETS:Record<LightAnimation,{animationStrength:number;animationSpeed:number}>={
 steady:{animationStrength:0,animationSpeed:1},
 flicker:{animationStrength:85,animationSpeed:1.15},
 pulse:{animationStrength:85,animationSpeed:1},
 breathe:{animationStrength:90,animationSpeed:0.75},
 candleFlicker:{animationStrength:80,animationSpeed:1},
 campfireFlicker:{animationStrength:90,animationSpeed:1.1},
 embersGlow:{animationStrength:80,animationSpeed:0.55},
 windFlame:{animationStrength:95,animationSpeed:1},
 magicWave:{animationStrength:85,animationSpeed:0.8},
 heartbeat:{animationStrength:90,animationSpeed:0.8},
 arcaneSurge:{animationStrength:95,animationSpeed:0.65},
 unstableNeon:{animationStrength:85,animationSpeed:0.9},
 emergencyPulse:{animationStrength:95,animationSpeed:0.8},
 reactorPulse:{animationStrength:90,animationSpeed:0.75},
 bioluminescence:{animationStrength:85,animationSpeed:0.65},
 lighthouse:{animationStrength:90,animationSpeed:0.65}
};
export function lightAnimationCode(mode:LightAnimation){return Math.max(0,LIGHT_ANIMATIONS.indexOf(mode));}
export function animationPreset(mode:LightAnimation){return {animation:mode,...LIGHT_ANIMATION_PRESETS[mode]};}
