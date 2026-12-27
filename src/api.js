const ROOT='https://api.kaggle.com/v1/';
const PAGE=20, LIMIT=2*1024*1024;
export class ApiError extends Error {constructor(status,code,message,retry){super(message);this.status=status;this.code=code;this.retry=retry}}
const bad=(code,message,status=400)=>{throw new ApiError(status,code,message)};
export const validHandle=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,49}$/.test(s);
const n=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0?x:null;
const str=(x,max=220)=>typeof x==='string'?x.slice(0,max):null;
const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(x)&&Number.isFinite(Date.parse(x))?x:null;
const slug=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,199}$/.test(s);
const same=(a,b)=>typeof a==='string'&&a.toLowerCase()===b.toLowerCase();
function ownRef(ref,user){if(typeof ref!=='string')return null;const p=ref.split('/');return p.length===2&&same(p[0],user)&&slug(p[1])?p:null}
const resourceURL=(kind,user,id)=>'https://www.kaggle.com/'+kind+'/'+encodeURIComponent(user)+'/'+encodeURIComponent(id);
function avatar(s){try{const u=new URL(s);if(u.protocol==='https:'&&u.hostname==='storage.googleapis.com'&&u.pathname.startsWith('/kaggle-avatars/thumbnails/'))return u.href}catch{}return null}
function ensureObject(x){if(!x||typeof x!=='object'||Array.isArray(x))bad('upstream_schema','Unexpected Kaggle response',502);return x}
function array(j,k){if(!(k in j))return [];if(!Array.isArray(j[k]))bad('upstream_schema','Unexpected Kaggle response',502);return j[k]}
const token=x=>typeof x==='string'&&x.length>0&&x.length<=2048?x:null;
export const endpointNames={search:'search.SearchApiService/ListEntities',datasets:'datasets.DatasetApiService/ListDatasets',models:'models.ModelApiService/ListModels'};
async function bounded(r){const len=Number(r.headers.get('content-length'));if(len>LIMIT)bad('upstream_limit','Kaggle response exceeds the size limit',502);if(!r.body)bad('upstream_schema','Kaggle returned no response body',502);
 const reader=r.body.getReader();let total=0,parts=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>LIMIT){await reader.cancel();bad('upstream_limit','Kaggle response exceeds the size limit',502)}parts.push(value)}}finally{reader.releaseLock()}
 const bytes=new Uint8Array(total);let at=0;for(const p of parts){bytes.set(p,at);at+=p.length}try{return ensureObject(JSON.parse(new TextDecoder().decode(bytes)))}catch(e){if(e instanceof ApiError)throw e;bad('upstream_schema','Kaggle returned an unreadable response',502)}}
export async function official(fetcher,method,body){const path=endpointNames[method];if(!path)bad('internal_error','Invalid upstream method',500);let r;
 try{r=await fetcher(ROOT+path,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json','User-Agent':'KaggleLens/1.0'},body:JSON.stringify(body),redirect:'manual',signal:AbortSignal.timeout(9000)})}
 catch(e){if(e?.name==='TimeoutError'||e?.name==='AbortError')bad('upstream_timeout','Kaggle took too long to respond. Please retry.',504);bad('upstream_unavailable','Could not reach Kaggle. Please retry.',502)}
 if(r.status===429){throw new ApiError(429,'upstream_rate_limit','Kaggle is temporarily rate limiting requests.',r.headers.get('Retry-After')||'60')}
 if(r.status===401||r.status===403)bad('upstream_access','Kaggle has restricted anonymous access to this public endpoint.',503);
 if(!r.ok)bad('upstream_unavailable','Kaggle returned an error. Please retry.',502);
 if(!/application\/json/i.test(r.headers.get('content-type')||''))bad('upstream_schema','Kaggle returned a non-JSON response.',502);
 return bounded(r)}
function exactProfile(doc,handle){const o=doc?.ownerUser,u=doc?.userDocument;
 if(doc?.documentType!=='USER'||doc?.isPrivate!==false||!same(o?.userName,handle)||!u||typeof u!=='object')return null;
 const optOut=o.progressionOptOut===true;
 const ranks={competitions:{rank:n(u.competitionRanking),points:n(u.competitionPoints)},notebooks:{rank:n(u.kernelRanking),points:n(u.kernelPoints)},datasets:{rank:n(u.datasetRanking),points:n(u.datasetPoints)}};
 return {username:o.userName,display_name:str(o.displayName)||str(doc.title)||o.userName,profile_url:'https://www.kaggle.com/'+encodeURIComponent(o.userName),avatar_url:avatar(o.thumbnailUrl),tier:optOut?null:str(o.tier,40),grandmaster_tier:optOut?null:n(u.grandmasterTierLevel),progression_opt_out:optOut,location:str(u.userLocation),organization:str(u.occupationOrganizationName),joined_at:date(doc.createTime),ranks:optOut?null:ranks,votes:n(doc.votes)}
}
export function datasets(j,user){return array(j,'datasets').filter(x=>x?.isPrivate!==true&&ownRef(x?.ref,user)).map(x=>({ref:x.ref,title:str(x.title)||x.ref,description:str(x.subtitle,400),url:resourceURL('datasets',user,ownRef(x.ref,user)[1]),updated_at:date(x.lastUpdated),votes:n(x.voteCount),downloads:n(x.downloadCount),views:n(x.viewCount),notebooks_using:n(x.kernelCount),bytes:n(x.totalBytes),license:str(x.licenseName),version:n(x.currentVersionNumber)}))}
export function models(j,user){return array(j,'models').filter(x=>x?.isPrivate!==true&&ownRef(x?.ref,user)).map(x=>({ref:x.ref,title:str(x.title)||x.ref,description:str(x.subtitle,400),url:resourceURL('models',user,ownRef(x.ref,user)[1]),updated_at:date(x.updateTime),published_at:date(x.publishTime),votes:n(x.voteCount),instances:Array.isArray(x.instances)?x.instances.length:null}))}
export function notebooks(j,user){return array(j,'documents').filter(x=>x?.documentType==='KERNEL'&&x?.isPrivate===false&&same(x?.ownerUser?.userName,user)&&slug(x?.slug)).map(x=>({ref:user+'/'+x.slug,title:str(x.title)||x.slug,url:resourceURL('code',user,x.slug),updated_at:date(x.updateTime),created_at:date(x.createTime),votes:n(x.votes)}))}
function querySearch(q,type,pageToken){return {filters:{query:q,documentTypes:[type],privacy:'PUBLIC'},pageSize:type==='USER'?100:PAGE,...(pageToken?{pageToken}:{})}}
export async function getProfile(fetcher,user){let cursor=null,seen=new Set();for(let i=0;i<3;i++){const j=await official(fetcher,'search',querySearch(user,'USER',cursor));const match=array(j,'documents').map(x=>exactProfile(x,user)).find(Boolean);if(match)return match;cursor=token(j.nextPageToken);if(!cursor||seen.has(cursor))break;seen.add(cursor)}
 bad('profile_not_found','No exact public username match was found in Kaggle search.',404)}
export async function getResources(fetcher,user,kind,{page=1,cursor=null}={}){let j,items,raw,next,coverage;
 if(kind==='datasets'){j=await official(fetcher,'datasets',{group:'DATASET_SELECTION_GROUP_USER',user,page,pageSize:PAGE,...(cursor?{pageToken:cursor}:{})});raw=array(j,'datasets');items=datasets(j,user);next=token(j.nextPageToken);coverage='Official user-filtered listing, exact owned public references only. Groups and collaborations are excluded.'}
 else if(kind==='models'){j=await official(fetcher,'models',{owner:user,pageSize:PAGE,...(cursor?{pageToken:cursor}:{})});raw=array(j,'models');items=models(j,user);next=token(j.nextPageToken);coverage='Official owner-filtered listing, exact owned public references only.'}
 else if(kind==='notebooks'){j=await official(fetcher,'search',querySearch(user,'KERNEL',cursor));raw=array(j,'documents');items=notebooks(j,user);next=token(j.nextPageToken);coverage='Public notebook discovery: official search by username, exact owner match. It may omit notebooks; this is not an exhaustive notebook count.'}
 else bad('not_found','Resource type not found.',404);
 return {username:user,kind,items,coverage,raw_results_in_page:raw.length,matching_results_in_page:items.length,next_cursor:next,next_page:kind==='datasets'&&!next&&raw.length>=PAGE&&page<100?page+1:null,search_discovery:kind==='notebooks',total_count:kind==='models'&&raw.length===items.length?n(j.totalResults):null,source:'Kaggle official SDK API',fetched_at:new Date().toISOString()}}
export function route(path,params){const match=/^\/api\/v1\/users\/([^/]+)(?:\/(datasets|models|notebooks))?\/?$/.exec(path);if(!match)return null;let user;try{user=decodeURIComponent(match[1])}catch{bad('invalid_username','Enter a valid Kaggle username.')}if(!validHandle(user))bad('invalid_username','Use a Kaggle username (letters, numbers, hyphens and underscores, up to 50 characters).');const kind=match[2]||null;let page=1,cursor=null;
 for(const k of params.keys()){if(!['page','cursor','format'].includes(k)||params.getAll(k).length!==1)bad('invalid_query','Unsupported or repeated parameter.')}
 if(params.has('format')&&params.get('format')!=='json')bad('invalid_query','format must be json.');
 if(params.has('page')){if(kind!=='datasets'||!/^[1-9]\d{0,2}$/.test(params.get('page'))||Number(params.get('page'))>100)bad('invalid_query','page must be 1–100 for datasets.');page=Number(params.get('page'))}
 if(params.has('cursor')){if(!kind||!token(params.get('cursor'))||/[\u0000-\u001f\u007f]/.test(params.get('cursor'))||params.has('page'))bad('invalid_query','Invalid pagination cursor.');cursor=params.get('cursor')}
 return {user:user.toLowerCase(),kind,page,cursor}
}