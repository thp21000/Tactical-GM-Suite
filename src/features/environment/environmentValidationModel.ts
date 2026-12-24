export const ENVIRONMENT_VALIDATION_CASES=["lifecycle","weather","lighting","fluids","calendar","ambience","statTracker","initiativeBoss","tavern","motion","fog","drafts","performance","visionIsolation","visionWalls","lightSwitching","lightFx","lightStorage","lightRecovery","lightStress"] as const;
export type EnvironmentValidationCase=typeof ENVIRONMENT_VALIDATION_CASES[number];
export type EnvironmentValidationResult="untested"|"pass"|"fail";
export type EnvironmentValidationResults=Partial<Record<EnvironmentValidationCase,EnvironmentValidationResult>>;
export function environmentValidationSummary(results:EnvironmentValidationResults){
 const checks=ENVIRONMENT_VALIDATION_CASES.map(id=>({id,result:results[id]==="pass"?"pass" as const:results[id]==="fail"?"fail" as const:"untested" as const}));
 const pass=checks.filter(c=>c.result==="pass").length,fail=checks.filter(c=>c.result==="fail").length;
 return {checks,pass,fail,untested:checks.length-pass-fail,complete:pass===checks.length};
}
// Export only explicit manual outcomes and release identifiers, never room,
// scene, player, token, raw metadata or browser fingerprint.
export function environmentValidationReport(results:EnvironmentValidationResults,version:string,commit:string,exportedAt:number){
 return {schema:1,kind:"environment-manual-validation",version,commit,exportedAt:new Date(exportedAt).toISOString(),source:"manual-gm",...environmentValidationSummary(results)};
}
