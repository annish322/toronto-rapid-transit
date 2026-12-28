// exports layers of the City's geodatabase to GeoPackage, one file each
import fs0 from "fs";fs0.mkdirSync("out",{recursive:true});
import {createRequire} from "module";import fs from "fs";const r=createRequire(import.meta.url),init=r("gdal3.js/node");
const G=await init({path:"node_modules/gdal3.js/dist/package",useWorker:false});const ds=(await G.open(process.argv[2])).datasets[0];
let Ls=process.argv.slice(3);if(/^\d+\/\d+$/.test(Ls[0])){const[a,b]=Ls[0].split("/").map(Number);Ls=ds.info.layers.map(l=>l.name).filter((_,i)=>i%b===a)}
for(const L of Ls){if(fs.existsSync("out/"+L+".gpkg"))continue;const o=await G.ogr2ogr(ds,["-f","GPKG","-lco","SPATIAL_INDEX=NO","-nln","t","-nlt","GEOMETRYZ",L],"x_"+L);const b=await G.getFileBytes(o);fs.writeFileSync("out/"+L+".gpkg",b);try{G.Module.FS.unlink(o.local||"/output/x_"+L+".gpkg")}catch{}}
console.log("done",Ls.length);
