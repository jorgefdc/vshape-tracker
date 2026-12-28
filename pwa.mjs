// Version the offline cache from the compiled shell and all its assets.
import {readFileSync,writeFileSync,readdirSync} from "node:fs";
import {createHash} from "node:crypto";
const root="dist/";
const html=readFileSync(root+"index.html","utf8");
const worker=readFileSync(root+"sw.js","utf8");
const files=readdirSync(root,{recursive:true}).map(p=>p.replaceAll("\\","/"))
  .filter(p=>/^(assets\/|exercise-images\/|d1[.-]|shape\.bin$|apple-touch-icon|favicon|manifest\.webmanifest)/.test(p)).sort();
const hash=createHash("sha256").update(html).update(worker);
for(const path of files) hash.update(path).update(readFileSync(root+path));
const version=hash.digest("hex").slice(0,12);
writeFileSync(root+"index.html",html.replace("</head>",'<meta name="ns-build" content="'+version+'"></head>'));
writeFileSync(root+"sw.js",worker.replace("__BUILD__",version).replace("/* FILES */",JSON.stringify(files).slice(1,-1)));
