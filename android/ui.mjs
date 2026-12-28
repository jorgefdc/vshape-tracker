// Deterministic archive. Sign only on the release workstation, never in a web build.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHash, sign, verify } from "node:crypto";
const root = "dist/";
const paths = readdirSync(root, {recursive:true}).map(s=>s.replaceAll("\\","/"))
 .filter(path=>/^[\w./-]+\.(html|js|css|svg|png|ico|bin|webmanifest|webp|jpg|woff2)$/.test(path)
 && !["sw.js","ns-ui.bin"].includes(path) && !path.startsWith("previews/"))
 .sort();
const parts = [];
for (const path of paths) {
 const data = readFileSync(root+path);
 parts.push(Buffer.from(path+" "+data.length+"\n"),data);
}
const bytes = Buffer.concat(parts);
const hash = createHash("sha256").update(bytes).digest("hex");
const file = "android/ui-release.txt";
const key = readFileSync("android/ui-public.pem");
if (process.argv.includes("--sign")) {
 const revision = Date.now();
 const message = "NS1 "+revision+" "+hash;
 const signature = sign("sha256",Buffer.from(message),readFileSync(process.env.NS_UI_KEY));
 writeFileSync(file,message+" "+signature.toString("base64")+"\n");
}
const release = readFileSync(file,"utf8").trim();
const [protocol,id,digest,sig] = release.split(" ");
if (protocol!=="NS1" || !verify("sha256",Buffer.from([protocol,id,digest].join(" ")),key,Buffer.from(sig,"base64")))
 throw Error("Invalid UI signature");
if (hash!==digest) {
 if(process.env.VERCEL_ENV==="production")throw Error("Run npm run release:ui and commit android/ui-release.txt");
 console.warn("Local build differs from signed release. Skipping Android publication.");
} else {
 writeFileSync(root+"ns-ui.bin",bytes);
 writeFileSync(root+"ns-ui.txt",release);
 console.log("Android UI",id,hash,bytes.length);
}
if(process.env.VERCEL_ENV==="production"){
 const {copyFileSync}=await import("node:fs");
 copyFileSync("android/install/Natural-Shape.apk",root+"Natural-Shape.apk");
}
