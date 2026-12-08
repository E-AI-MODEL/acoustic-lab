export const PDOK_CATALOG='https://api.pdok.nl/kadaster/3d-geluid/ogc/v1/collections?f=json';
const ids=['gebouwen','bodemvlakken','tin'];
export function parseCatalog(payload){
 if(!Array.isArray(payload?.collections))throw Error('Onverwacht PDOK-antwoord.');
 const clean=payload.collections.filter(c=>ids.includes(c?.id)).map(c=>({id:c.id,title:String(c.title??c.id).slice(0,150),description:String(c.description??'').slice(0,1200),url:'https://api.pdok.nl/kadaster/3d-geluid/ogc/v1/collections/'+c.id+'?f=html'}));
 if(!clean.length||new Set(clean.map(c=>c.id)).size!==clean.length)throw Error('Geen geldige collecties gevonden.');return clean;
}
// Local 2D preview only. RFC 7946 longitude/latitude coordinates (CRS84).
// Projected coordinate files and non-polygon geometry are explicitly rejected.
export function inspectGeoJSON(text){
 if(typeof text!=='string'||text.length>5e6)throw Error('GeoJSON-bestand is te groot (maximaal 5 MB).');
 const doc=JSON.parse(text);if(doc?.type!=='FeatureCollection'||!Array.isArray(doc.features)||!doc.features.length||doc.features.length>1000||doc.crs!==undefined)throw Error('Gebruik een RFC 7946 FeatureCollection met 1–1000 polygonen, zonder afwijkende CRS.');
 let count=0,minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 function ring(r){if(!Array.isArray(r)||r.length<4)throw Error('Ongeldige polygoonring.');const clean=r.map(p=>{
   if(!Array.isArray(p)||p.length<2||p.length>3||!p.every(Number.isFinite)||Math.abs(p[0])>180||Math.abs(p[1])>90)throw Error('Ongeldige lengte-/breedtegraad.');
   if(++count>30000)throw Error('Te veel coördinaten (maximaal 30.000).');minX=Math.min(minX,p[0]);maxX=Math.max(maxX,p[0]);minY=Math.min(minY,p[1]);maxY=Math.max(maxY,p[1]);return p.slice(0,2);
 });if(clean[0][0]!==clean.at(-1)[0]||clean[0][1]!==clean.at(-1)[1])throw Error('Polygoonring is niet gesloten.');return clean;}
 function polygon(p){if(!Array.isArray(p)||!p.length)throw Error('Lege polygoon.');return p.map(ring);}
 const polygons=[];
 for(const f of doc.features){const g=f?.geometry;if(f?.type!=='Feature')throw Error('Ongeldige feature.');if(g?.type==='Polygon')polygons.push(polygon(g.coordinates));else if(g?.type==='MultiPolygon'&&Array.isArray(g.coordinates)&&g.coordinates.length)polygons.push(...g.coordinates.map(polygon));else throw Error('Alleen Polygon en MultiPolygon worden ondersteund.');}
 if(maxX-minX>180||maxX===minX||maxY===minY)throw Error('Kaartbereik niet geschikt voor deze eenvoudige preview.');
 return {featureCount:doc.features.length,coordinateCount:count,bounds:[minX,minY,maxX,maxY],polygons};
}
