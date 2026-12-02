// Local preview only. Production uses api/rooms.js and shared Redis storage.
const http = require("node:http");
const path = require("node:path");
const fs = require("node:fs/promises");
const {handle,ttl} = require("../lib/rooms.cjs");
const root = path.resolve(__dirname,"../site");
const mime = {".html":"text/html",".js":"text/javascript",".css":"text/css",".png":"image/png",".svg":"image/svg+xml",".webmanifest":"application/manifest+json"};
function memoryStore() {
  const rows = new Map();
  function get(key) {
    const row = rows.get(key);
    if (row && row.until > Date.now()) return row.value;
    rows.delete(key); return null;
  }
  return {
    get,create(key,value){ if (get(key)) return false;rows.set(key,{value,until:Date.now()+ttl*1000});return true; },
    swap(key,before,after){ if(get(key)!==before)return false;rows.get(key).value=after;return true; },
    limit(key){ const value=(get(key)||0)+1;rows.set(key,{value,until:rows.get(key)?.until||Date.now()+600000});return value; }
  };
}
function server() {
  const store = memoryStore();
  return http.createServer(async(req,res)=>{
    res.setHeader("Cache-Control","no-store");
    try {
      const route = new URL(req.url,"http://localhost").pathname;
      if (route === "/api/rooms") {
        res.setHeader("Content-Type","application/json");
        if(req.method === "GET") return res.end('{"available":true}');
        if(req.method !== "POST" || !req.headers["content-type"]?.startsWith("application/json")) {res.writeHead(405);return res.end();}
        let body=""; for await(const part of req){body+=part;if(body.length>4096){res.writeHead(413);return res.end();}}
        const data=await handle(store,JSON.parse(body),req.socket.remoteAddress);
        return res.end(JSON.stringify(data));
      }
      let file=path.resolve(root,"."+decodeURIComponent(route));
      if(file===root) file=path.join(root,"index.html");
      if(!file.startsWith(root+path.sep)){res.writeHead(404);return res.end();}
      if(!path.extname(file))file+=".html";
      const body=await fs.readFile(file);res.setHeader("Content-Type",mime[path.extname(file)]||"application/octet-stream");res.end(body);
    }catch(e){res.writeHead(e.status || (e.code==="ENOENT"?404:400));res.end(JSON.stringify({error:e.message}));}
  });
}
if(require.main===module) {
  const port=Number(process.env.PORT||3033);server().listen(port,"127.0.0.1",()=>console.log("Say More: http://127.0.0.1:"+port));
}
module.exports={server,memoryStore};
