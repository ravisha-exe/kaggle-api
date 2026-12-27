import {ApiError,route,getProfile,getResources} from './api.js';
import {html,css,js,docs} from './web.js';
const base={'x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-frame-options':'DENY','permissions-policy':'camera=(),microphone=(),geolocation=()','access-control-allow-origin':'*','access-control-allow-methods':'GET, OPTIONS','access-control-allow-headers':'Accept, Content-Type','access-control-expose-headers':'Retry-After, X-Cache'};
const csp="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' https://storage.googleapis.com; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";
const page=(text,type='text/html; charset=utf-8',status=200)=>new Response(text,{status,headers:{...base,'content-type':type,'cache-control':type.startsWith('text/html')?'no-cache':'public, max-age=300','content-security-policy':csp}});
const json=(value,status=200,extra={})=>new Response(JSON.stringify(value),{status,headers:{...base,'content-type':'application/json; charset=utf-8','cache-control':'no-store','vary':'Accept',...extra}});
const browser=r=>r.headers.get('accept')?.includes('text/html');
export const createHandler=({fetcher=fetch,localCache=null}={})=>async(request,env={},ctx={})=>{const url=new URL(request.url),path=url.pathname,render=browser(request)&&url.searchParams.get('format')!=='json';try{
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers:base});
 if(request.method!=='GET')throw new ApiError(405,'method_not_allowed','Use GET for read-only data.');
 if(path==='/'||path==='/dashboard')return page(html);
 if(path==='/style.css')return page(css,'text/css; charset=utf-8');
 if(path==='/app.js')return page(js,'text/javascript; charset=utf-8');
 if(path==='/docs'||path==='/docs/')return page(docs);
 if(path==='/robots.txt')return page('User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: '+url.origin+'/sitemap.xml\n','text/plain; charset=utf-8');
 if(path==='/sitemap.xml')return page('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://kaggleapi.devhubx.workers.dev/</loc></url><url><loc>https://kaggleapi.devhubx.workers.dev/docs</loc></url></urlset>','application/xml; charset=utf-8');
 if(path==='/api/v1/health')return render?page(docs):json({status:'ok',service:'kaggle-lens',version:'1.0.0',mode:'public anonymous'});
 const spec=route(path,url.searchParams);
 if(!spec)throw new ApiError(404,'not_found','Page or API route not found.');
 if(render){const target=new URL('/',url.origin);target.searchParams.set('user',spec.user);if(spec.kind)target.searchParams.set('tab',spec.kind);return Response.redirect(target,302)}
 if(env.API_RATE_LIMIT){const r=await env.API_RATE_LIMIT.limit({key:request.headers.get('CF-Connecting-IP')||'unknown'});if(!r.success)throw new ApiError(429,'rate_limit','Too many requests. Retry shortly.','60')}
 const cacheKey=new Request(url.origin+'/_cache/v1/'+encodeURIComponent(JSON.stringify(spec)));
 const edge=typeof caches!=='undefined'?caches.default:null;let hit=null;if(edge)try{hit=await edge.match(cacheKey)}catch{}else if(localCache){const item=localCache.get(cacheKey.url);if(item?.expiry>Date.now())hit=new Response(item.body,{headers:item.headers});else localCache.delete(cacheKey.url)}
 if(hit){const h=new Headers(hit.headers);h.set('x-cache','HIT');return new Response(hit.body,{status:hit.status,headers:h})}
 const data=spec.kind?await getResources(fetcher,spec.user,spec.kind,spec):await getProfile(fetcher,spec.user);
 const response=json({data,source:'Kaggle official SDK public API'},200,{'cache-control':'public, max-age=300','x-cache':'MISS'});
 if(edge&&ctx.waitUntil)ctx.waitUntil(edge.put(cacheKey,response.clone()).catch(()=>{}));else if(localCache){if(localCache.size>=128)localCache.delete(localCache.keys().next().value);localCache.set(cacheKey.url,{expiry:Date.now()+300000,body:await response.clone().text(),headers:[...response.headers]})}
 return response
 }catch(e){const err=e instanceof ApiError?e:new ApiError(500,'internal_error','Something went wrong. Please try again.');if(render){const msg=err.message.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');return page('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Kaggle Lens | Request error</title><link rel="stylesheet" href="/style.css"><body><main class="shell"><section class="errorPage"><span class="eyebrow">REQUEST ERROR · '+err.status+'</span><h1>We could not complete that request.</h1><p>'+msg+'</p><a class="primary" href="/">Back to dashboard</a></section></main></body></html>','text/html; charset=utf-8',err.status)}return json({error:{code:err.code,message:err.message}},err.status,{...(err.retry?{'retry-after':err.retry}:{}),...(err.status===405?{'allow':'GET, OPTIONS'}:{})})}}
export default {fetch:createHandler()};