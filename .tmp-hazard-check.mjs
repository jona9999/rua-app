import { fetchGlobalHazards } from './server/global-hazards.ts';  
const r = await fetchGlobalHazards();  
console.log('sources', r.sources.length, 'events', r.events.length);  
console.log(r.events.slice(0,3).map((e) = id: e.id, kind: e.kind, alert: e.alertLevel })));  
