// Retain the latest project and compact notification outputs, not intermediate
// project snapshots. Callers must defer side effects until their save succeeds.
export function collectAdvanceOutputs<Project,Output>(
 initial:Project,minutes:number,minuteSteps:boolean,
 advance:(project:Project,step:number)=>{project:Project;outputs:readonly Output[]}
):{project:Project;outputs:Output[]}{
 if(!Number.isInteger(minutes)||minutes<0||minutes>1440)throw Error("invalidCalendarAdvance");
 let project=initial;
 const outputs:Output[]=[];
 for(let remaining=minutes;remaining>0;){
  const step=minuteSteps?1:remaining;
  const result=advance(project,step);
  project=result.project;
  for(const output of result.outputs)outputs.push(output);
  remaining-=step;
 }
 return {project,outputs};
}
