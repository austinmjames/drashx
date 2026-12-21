// Never pass raw advisory paths, credential fragments or scanner output to a release log.
const levels=["info","low","moderate","high","critical"];
export function dependencyGate(report){
 const counts=report?.metadata?.vulnerabilities;
 if(report?.auditReportVersion!==2||report?.error||!counts||!levels.every(level=>Number.isSafeInteger(counts[level])&&counts[level]>=0))return {passed:false,reason:"audit report missing or invalid"};
 if(counts.critical>0)return {passed:false,reason:"critical dependency vulnerabilities",critical:counts.critical};
 return {passed:true,high:counts.high,moderate:counts.moderate,low:counts.low};
}
export function secretGate(report,exitCode){
 if(!Array.isArray(report)||exitCode!==0)return {passed:false,reason:"secret scanner failed or detected findings",findings:Array.isArray(report)?report.length:null};
 return report.length?{passed:false,reason:"secret findings",findings:report.length}:{passed:true,findings:0};
}
