// Prints how well each vehicle can get around each bigger map, and where they park.
import { loadMap, MAP_LIST } from '../src/sim/maps.js';
import { driveNav, Garage, VEHICLES } from '../src/sim/vehicles.js';
for(const {id,size} of MAP_LIST){if(size==='s')continue;const m=loadMap(id);const t=performance.now();for(const ty of ['jeep','apc','tank']){const n=driveNav(m,ty);console.log(id,ty,'cells',n.size,(n.size/n.cost.length).toFixed(2),m.flags.map(f=>{const k=n.near(f.x,f.z,14);return f.name+Math.hypot(n.x(k)-f.x,n.z(k)-f.z).toFixed(1)+(m.world.clear(f.x,1.2,f.z,n.x(k),1.2,n.z(k))?'':'x')}).join(' '),'path',n.path(...m.spawns.a,...m.spawns.b)?.length)}
 const g=Object.assign({map:m,mode:'dom',world:m.world,sp:[m.spawns.a,m.spawns.b],time:0},Garage);g.setupVehicles();console.log('  ',(performance.now()-t|0)+'ms',g.vehicles.map(v=>`${v.type}@${v.x},${v.z}/${(v.yaw*57|0)}`).join(' '))}
