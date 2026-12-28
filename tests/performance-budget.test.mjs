import test from "node:test";
import assert from "node:assert/strict";
import {performanceMetrics,comparePerformance} from "../scripts/check-performance-budget.mjs";
const fixture=()=>({schema:2,javascript:{bytes:1000,gzipBytes:300},css:{bytes:100,gzipBytes:40},entries:{"index.html":{javascript:{bytes:500,gzipBytes:150}},"background.html":{javascript:{bytes:800,gzipBytes:240}}},files:[{file:"assets/a.js",bytes:500},{file:"assets/b.js",bytes:500},{file:"assets/a.css",bytes:100}]});
const baseline={schema:1,version:"test",commit:"test",headroomPercent:5,metrics:performanceMetrics(fixture())};
test("performance budget warns above baseline and fails only beyond headroom",()=>{
 const report=fixture();
 assert.equal(comparePerformance(report,baseline).passed,true);
 report.entries["background.html"].javascript.bytes=840;
 let result=comparePerformance(report,baseline);
 assert.equal(result.passed,true);
 assert.equal(result.metrics.find(m=>m.name==="backgroundJs").status,"warn");
 report.entries["background.html"].javascript.bytes=841;
 result=comparePerformance(report,baseline);
 assert.equal(result.passed,false);
 assert.equal(result.metrics.find(m=>m.name==="backgroundJs").status,"fail");
});
test("performance budget is independent of chunk names and rejects missing measurements",()=>{
 const report=fixture();report.files[0].file="assets/renamed.js";
 assert.equal(comparePerformance(report,baseline).passed,true);
 delete report.entries["index.html"];
 assert.throws(()=>comparePerformance(report,baseline),/mainJs/);
 assert.throws(()=>comparePerformance(fixture(),{...baseline,metrics:{}}),/baseline metric/);
 assert.throws(()=>performanceMetrics({schema:1}),/schema 2/);
});
