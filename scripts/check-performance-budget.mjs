import {readFileSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";

// Compare actual emitted bytes, never per-module renderedLength estimates.
export function performanceMetrics(report){
 if(report?.schema!==2)throw Error("Expected build report schema 2");
 const main=report.entries?.["index.html"]?.javascript;
 const background=report.entries?.["background.html"]?.javascript;
 const chunks=report.files?.filter(f=>f.file.endsWith(".js"));
 if(!chunks?.length)throw Error("Missing emitted JavaScript chunks");
 const result={
  totalJs:report.javascript?.bytes,totalJsGzip:report.javascript?.gzipBytes,
  totalCss:report.css?.bytes,totalCssGzip:report.css?.gzipBytes,
  mainJs:main?.bytes,mainJsGzip:main?.gzipBytes,
  backgroundJs:background?.bytes,backgroundJsGzip:background?.gzipBytes,
  largestJs:Math.max(...chunks.map(f=>f.bytes))
 };
 for(const [name,value] of Object.entries(result)){
  if(!Number.isSafeInteger(value)||value<0||(!name.startsWith("totalCss")&&value===0))throw Error("Missing or invalid metric: "+name);
 }
 return result;
}
export function comparePerformance(report,baseline){
 const current=performanceMetrics(report);
 if(baseline?.schema!==1||!Number.isFinite(baseline.headroomPercent)||baseline.headroomPercent<0||baseline.headroomPercent>100)throw Error("Invalid performance baseline");
 const metrics=Object.entries(current).map(([name,value])=>{
  const reference=baseline.metrics?.[name];
  if(!Number.isSafeInteger(reference)||reference<=0)throw Error("Invalid baseline metric: "+name);
  const limit=Math.ceil(reference*(1+baseline.headroomPercent/100));
  const delta=value-reference;
  return {name,reference,value,delta,deltaPercent:Number((100*delta/reference).toFixed(3)),limit,status:value>limit?"fail":delta>0?"warn":"ok"};
 });
 return {schema:1,baselineVersion:baseline.version,baselineCommit:baseline.commit,headroomPercent:baseline.headroomPercent,metrics,passed:metrics.every(m=>m.status!=="fail")};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const [reportPath,baselinePath,outputPath]=process.argv.slice(2);
 if(!reportPath||!baselinePath)throw Error("Usage: node scripts/check-performance-budget.mjs report.json baseline.json [output.json]");
 const result=comparePerformance(JSON.parse(readFileSync(reportPath,"utf8")),JSON.parse(readFileSync(baselinePath,"utf8")));
 const json=JSON.stringify(result,null,2)+"\n";
 if(outputPath)writeFileSync(outputPath,json);
 console.log(json);
 for(const metric of result.metrics.filter(m=>m.status!=="ok")){
  const level=metric.status==="fail"?"error":"warning";
  console.log("::"+level+"::Performance "+metric.name+": "+metric.value+" bytes (baseline "+metric.reference+", limit "+metric.limit+")");
 }
 if(!result.passed)process.exitCode=1;
}
