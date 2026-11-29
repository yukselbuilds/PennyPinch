export const activityRequestId='7132bced-3ce0-4c1b-8f48-d93d7b96f7ce';
export const activityNow='2026-11-05T12:00:00Z';
export const hash=c=>c.repeat(64);
export const activityMetadata=()=>({total_ms:null,optimization_ms:null,first_token_ms:null,outcome:'unknown',cache_reported_hit:null,transforms_count:null,conflicted:false});
const totals=(saved=50,excluded=0)=>({status:'measured',comparable_events:1,excluded_events:excluded,before_tokens:100,after_tokens:100-saved,saved_tokens:saved,saved_percent:saved});
export function activityRows(){return [
 {origin_id:hash('a'),timestamp_utc:activityNow,identity:{model:'test-model-a',provider:'test-provider',client:'codex',upstream_id:hash('d'),agent:{id:hash('a'),parent_id:null,role:'main'},conflicted:false},
  metadata:{...activityMetadata(),total_ms:0,optimization_ms:0,outcome:'no_error_reported',cache_reported_hit:true,transforms_count:2},totals:totals(50,1),measurement:'measured',events:2,layers:['headroom','rtk']},
 {origin_id:hash('b'),timestamp_utc:'2026-11-05T11:59:00Z',identity:{model:'test-model-b',provider:'test-provider',client:'codex',upstream_id:hash('d'),agent:{id:hash('b'),parent_id:hash('a'),role:'subagent'},conflicted:false},
  metadata:{...activityMetadata(),total_ms:12.5,outcome:'error_reported',cache_reported_hit:false,transforms_count:0},totals:totals(-25),measurement:'measured',events:1,layers:['headroom']},
 {origin_id:hash('c'),timestamp_utc:null,identity:{model:null,provider:null,client:null,upstream_id:null,agent:null,conflicted:false},metadata:activityMetadata(),
  totals:{status:'no_comparable_events',comparable_events:0,excluded_events:1,before_tokens:null,after_tokens:null,saved_tokens:null,saved_percent:null},measurement:'unmeasurable',events:1,layers:['headroom']},
];}
export function activityMatches(r,f){return (f.client==='any'||(f.client==='unknown'?r.identity.client===null:r.identity.client===f.client))
 &&(f.model.kind==='any'||(f.model.kind==='unknown'?r.identity.model===null:r.identity.model===f.model.value))
 &&(f.outcome==='any'||r.metadata.outcome===f.outcome)&&(f.measurement==='any'||r.measurement===f.measurement);}
function comparisonRows(){
 const [reduced,increased,unknown]=activityRows();
 const common={...increased,identity:{...increased.identity,agent:null},metadata:activityMetadata()};
 return [
  reduced,increased,
  {...common,origin_id:hash('1'),identity:{...common.identity,model:'fixture-unchanged'},totals:totals(0)},
  {...common,origin_id:hash('2'),identity:{...common.identity,model:'fixture-zero-baseline'},
   totals:{...totals(-10),before_tokens:0,after_tokens:10,saved_percent:null}},
  {...unknown,origin_id:hash('3'),identity:{...common.identity,model:'fixture-mixed'},timestamp_utc:common.timestamp_utc,
   totals:{...unknown.totals,status:'mixed_bases',comparable_events:2,excluded_events:0},measurement:'measured',events:2},
  {...unknown,origin_id:hash('4'),identity:{...common.identity,model:'fixture-conflict'},timestamp_utc:common.timestamp_utc,measurement:'conflict'},
  unknown,
 ];
}
export function activityList(period='today',filter={client:'any',model:{kind:'any'},outcome:'any',measurement:'any'},comparisons=false){
 const all=comparisons?comparisonRows():activityRows();
 const rows=all.filter(r=>activityMatches(r,filter));
 return {schema_version:1,request_id:activityRequestId,status:'ok',observed_at_utc:activityNow,
  data:{monitoring_session_id:'7132bced-3ce0-4c1b-8f48-d93d7b96f7cf',period,from_utc:period==='session'?null:period==='today'?'2026-11-05T00:00:00Z':'2026-10-30T00:00:00Z',to_utc:activityNow,retention_days:30,
   coverage:{events:all.reduce((sum,row)=>sum+row.events,0),distinct_origins:all.length,unplaced_events:1,rolling_window:true,aggregate_only:false,unidentified_rows_observed:false,complete_traffic:false},
   matched_requests:rows.length,shown_requests:rows.length,limit:100,has_more:false,unplaced_requests:rows.filter(r=>r.timestamp_utc===null).length,rows},
  collection:{status:'recording',interval_seconds:5,last_capture_utc:activityNow,runtime_generation:'7132bced3ce04c1b8f48d93d7b96f7d0',last_error:null,sampling_interrupted_since_start:false}};
}
export function activityDetail(period='today',origin=hash('a'),comparisons=false){
 const row=(comparisons?comparisonRows():activityRows()).find(r=>r.origin_id===origin);if(!row)return {schema_version:1,request_id:activityRequestId,status:'error',code:'not_found',retryable:false};
 const measured=row.measurement==='measured';
 const mixed=row.totals.status==='mixed_bases';
 const reading=(tokens,basis='e')=>({tokens,basis_kind:measured?'local_estimate':'unknown',basis_id:measured?hash(basis):null,component:'message_input'});
 const item={event_id:row.origin_id,timestamp_utc:row.timestamp_utc,observed_via:['proxy'],optimizer:'headroom',
  status:measured?'measured':row.measurement==='conflict'?'conflict':'unknown_basis',
  before:reading(row.totals.before_tokens??100),after:reading(row.totals.after_tokens??20),
  saved_tokens:mixed?80:row.totals.saved_tokens,saved_percent:mixed?80:row.totals.saved_percent,main_metric_eligible:measured,
  provider_usage:{input:null,output:null,cached_input:null},metadata:row.metadata};
 const measurements=[item];if(origin===hash('a'))measurements.push({...item,event_id:hash('f'),optimizer:'rtk',after:reading(10),saved_tokens:90,saved_percent:90,main_metric_eligible:false,metadata:activityMetadata()});
 if(mixed)measurements.push({...item,event_id:hash('5'),before:reading(100,'f'),after:reading(20,'f')});
 return {schema_version:1,request_id:activityRequestId,status:'ok',observed_at_utc:activityNow,data:{period,row,measurements,omitted_measurements:0}};
}
