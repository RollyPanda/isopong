import {build} from "esbuild";
await build({entryPoints:["server/index.ts"],bundle:true,platform:"node",target:"node22",format:"cjs",outfile:"server/generated/party.cjs",external:["bufferutil","utf-8-validate"]});
