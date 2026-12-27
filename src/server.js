import http from 'node:http';
import {createHandler} from './worker.js';
const handler=createHandler({localCache:new Map()});
const port=Number(process.env.PORT)||8080;
http.createServer(async(req,res)=>{try{const r=await handler(new Request('http://127.0.0.1:'+port+req.url,{method:req.method,headers:req.headers}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))}catch{res.writeHead(500);res.end('Unexpected request error')}}).listen(port,'127.0.0.1',()=>console.log('Kaggle Lens running on http://127.0.0.1:'+port));