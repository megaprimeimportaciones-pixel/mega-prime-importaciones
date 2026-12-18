import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const url=Deno.env.get("SUPABASE_URL")!,serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin=createClient(url,serviceKey,{auth:{persistSession:false}});
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json"}});
async function listAll(bucket:string,prefix="",depth=0):Promise<any[]>{
 if(depth>5)return [];const output:any[]=[];
 for(let offset=0;;offset+=1000){
  const {data,error}=await admin.storage.from(bucket).list(prefix,{limit:1000,offset,sortBy:{column:"name",order:"asc"}});
  if(error)throw new Error(bucket+" listing failed: "+error.message);
  const page=data||[];
  for(const item of page){const path=prefix?prefix+"/"+item.name:item.name;if(item.id)output.push({name:path,created_at:item.created_at||null,updated_at:item.updated_at||null,last_accessed_at:item.last_accessed_at||null,metadata:item.metadata||{}});else output.push(...await listAll(bucket,path,depth+1))}
  if(page.length<1000)break;
 }return output;
}
async function cleanBucket(bucket:"media"|"product-documents",objects:any[],cutoffMs:number){
 const candidates=objects.filter(o=>{const dates=[o.created_at,o.updated_at,o.last_accessed_at].map(v=>v?Date.parse(v):NaN).filter(Number.isFinite);return dates.length>0&&Math.max(...dates)<cutoffMs});
 let referenced=0,deleted=0,failed=0,bytes=0;const failures:string[]=[];
 for(let i=0;i<candidates.length;i+=500){
  const batch=candidates.slice(i,i+500),rpc=bucket==="media"?"find_referenced_storage_objects":"find_referenced_product_document_objects";
  const {data:names,error}=await admin.rpc(rpc,{p_object_names:batch.map(o=>o.name)});
  if(error)throw new Error("Reference check failed for "+bucket+": "+error.message);
  const protectedNames=new Set<string>(names||[]);referenced+=batch.filter(o=>protectedNames.has(o.name)).length;
  const safe=batch.filter(o=>!protectedNames.has(o.name));
  for(let j=0;j<safe.length;j+=100){const chunk=safe.slice(j,j+100),{data:removed,error:removeError}=await admin.storage.from(bucket).remove(chunk.map(o=>o.name));
   if(removeError){failed+=chunk.length;failures.push(bucket+": "+removeError.message.slice(0,240));continue}
   const removedNames=new Set((removed||[]).map((o:any)=>o.name));
   for(const item of chunk){if(removedNames.has(item.name)){deleted++;bytes+=Number(item.metadata?.size||0)}else failed++}
  }
 }
 return {scanned:objects.length,candidates:candidates.length,referenced,deleted,failed,bytes,failures};
}
Deno.serve(async req=>{
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 const token=req.headers.get("x-mpi-retention-token")||"";
 if(!token||token.length<32)return json({error:"Unauthorized"},401);
 const {data:allowed,error:authError}=await admin.rpc("verify_storage_retention_secret",{p_token:token});
 if(authError||allowed!==true)return json({error:"Unauthorized"},401);
 const started=new Date(),cutoffMs=Date.now() - 30 * 24 * 60 * 60 * 1000,summaries:Record<string,any>={},failures:string[]=[];
 try{for(const bucket of ["media","product-documents"] as const){const objects=await listAll(bucket);const result=await cleanBucket(bucket,objects,cutoffMs);summaries[bucket]=result;failures.push(...result.failures)}}catch(error){return json({error:String(error),partial_results:summaries},500)}
 const scanned=Object.values(summaries).reduce((n:number,x:any)=>n+x.scanned,0),referenced=Object.values(summaries).reduce((n:number,x:any)=>n+x.referenced,0),deleted=Object.values(summaries).reduce((n:number,x:any)=>n+x.deleted,0),failed=Object.values(summaries).reduce((n:number,x:any)=>n+x.failed,0),bytes=Object.values(summaries).reduce((n:number,x:any)=>n+x.bytes,0);
 const {data:storageUsage,error:usageError}=await admin.rpc("get_storage_usage_summary");if(usageError)failures.push("Storage usage monitor: "+usageError.message.slice(0,240));
 const finished=new Date(),{error:logError}=await admin.rpc("record_storage_retention_run",{p_started_at:started.toISOString(),p_finished_at:finished.toISOString(),p_scanned:scanned,p_referenced:referenced,p_deleted:deleted,p_failed:failed,p_bytes:bytes,p_details:{cutoff:new Date(cutoffMs).toISOString(),grace_days:30,buckets:summaries,storage_usage:storageUsage||null,failures}});
 if(logError)console.error("retention log insert failed",logError.message);
 return json({ok:true,policy:{buckets:["media","product-documents"],grace_days:30,excluded_buckets:["trade-agreements","preliquidacion-privada"]},scanned_objects:scanned,candidate_objects:Object.values(summaries).reduce((n:number,x:any)=>n+x.candidates,0),retained_referenced:referenced,deleted_objects:deleted,failed_objects:failed,bytes_reclaimed:bytes,buckets:summaries,storage_usage:storageUsage||null});
});
