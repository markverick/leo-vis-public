const $=id=>document.getElementById(id), canvas=$('map'),ctx=canvas.getContext('2d');
const fmt=new Intl.NumberFormat('en-US'), ns='http://www.w3.org/2000/svg';
let data,radius=1000,minimum=1,minimumGateways=3,eligibility=[],rankings=[],counts=[],selected=null,bin=null,zoom=1,pan=[0,0],width=0,height=0,drag=null,moved=false;
const svg=(tag,attrs={},text)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text!==undefined)n.textContent=text;return n;};
const text=(tag,content)=>{const e=document.createElement(tag);e.textContent=content;return e;};
function project(lon,lat){const s=Math.min(width/360,height/180)*zoom;return [width/2+pan[0]+lon*s,height/2+pan[1]-lat*s];}
function arc(a,b){
 const rad=Math.PI/180,vector=p=>{const lat=p.lat*rad,lon=p.lon*rad;return [Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)];};
 const u=vector(a),v=vector(b),theta=Math.acos(Math.max(-1,Math.min(1,u.reduce((s,x,i)=>s+x*v[i],0))));
 if(theta<1e-8)return [[a.lon,a.lat],[b.lon,b.lat]];
 const points=[];for(let i=0;i<=24;i++){const t=i/24,x=u.map((n,j)=>(Math.sin((1-t)*theta)*n+Math.sin(t*theta)*v[j])/Math.sin(theta));points.push([Math.atan2(x[1],x[0])/rad,Math.atan2(x[2],Math.hypot(x[0],x[1]))/rad]);}return points;
}
let arcs=[];
function path(points,closed=false){let previous=null;for(const [lon,lat] of points){const [x,y]=project(lon,lat);if(previous===null||Math.abs(lon-previous)>180)ctx.moveTo(x,y);else ctx.lineTo(x,y);previous=lon;}if(closed)ctx.closePath();}
function highlighted(i){return (selected===null||selected===i)&&(bin===null||counts[i]===bin);}
function draw(){
 if(!data)return;const rect=canvas.getBoundingClientRect(),dpr=window.devicePixelRatio||1;width=rect.width;height=rect.height;
 if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)){canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);}
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
 ctx.lineWidth=.6;ctx.strokeStyle='#d6e4ec';
 for(let lon=-180;lon<=180;lon+=30){ctx.beginPath();path([[lon,-90],[lon,90]]);ctx.stroke();}
 for(let lat=-60;lat<=60;lat+=30){ctx.beginPath();path([[-180,lat],[0,lat],[180,lat]]);ctx.stroke();}
 ctx.fillStyle='#d9e3d9';ctx.strokeStyle='#aabfae';
 for(const f of data.land.features){const polygons=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;for(const polygon of polygons){ctx.beginPath();for(const ring of polygon)path(ring,true);ctx.fill('evenodd');ctx.stroke();}}
 if($('links').checked){ctx.strokeStyle=selected!==null?'rgba(184,85,22,.65)':'rgba(24,111,139,.14)';ctx.lineWidth=selected!==null?1.4:.7;ctx.beginPath();for(let i=0;i<data.gateways.length;i++){if(!highlighted(i))continue;for(let j=0;j<data.pops.length;j++)if(eligibility[i][j]&&data.distances_km[i][j]<=radius)path(arcs[i][j]);}ctx.stroke();ctx.strokeStyle='rgba(184,85,22,.7)';ctx.setLineDash([4,3]);ctx.beginPath();for(let i=0;i<data.gateways.length;i++){if(!highlighted(i))continue;for(let j=0;j<data.pops.length;j++)if(eligibility[i][j]&&data.distances_km[i][j]>radius)path(arcs[i][j]);}ctx.stroke();ctx.setLineDash([]);}
 const linked=new Set();for(let i=0;i<counts.length;i++)if(highlighted(i))for(let j=0;j<data.pops.length;j++)if(eligibility[i][j])linked.add(j);
 for(let i=0;i<data.gateways.length;i++){const g=data.gateways[i],[x,y]=project(g.lon,g.lat);ctx.globalAlpha=highlighted(i)?1:.22;ctx.beginPath();ctx.arc(x,y,selected===i?6:3.4,0,Math.PI*2);ctx.fillStyle=counts[i]?'#126c88':'#fff';ctx.strokeStyle=selected===i?'#b75417':'#126c88';ctx.lineWidth=selected===i?2:1.2;ctx.fill();ctx.stroke();}
 ctx.globalAlpha=1;for(let j=0;j<data.pops.length;j++){const p=data.pops[j],[x,y]=project(p.lon,p.lat);ctx.globalAlpha=linked.has(j)?1:.35;ctx.fillStyle='#b75417';ctx.beginPath();ctx.moveTo(x,y-4);ctx.lineTo(x+4,y);ctx.lineTo(x,y+4);ctx.lineTo(x-4,y);ctx.closePath();ctx.fill();}ctx.globalAlpha=1;
}
function histogram(){
 const el=$('histogram');el.replaceChildren();const n=Math.max(...counts,0),bins=Array(n+1).fill(0);counts.forEach(c=>bins[c]++);
 const max=Math.max(...bins,1),left=45,top=15,w=460,h=230,bar=w/(n+1);
 el.append(svg('line',{x1:left,y1:top+h,x2:left+w,y2:top+h,stroke:'#7892a2'}));
 for(let t=0;t<=4;t++){const value=Math.ceil(max*t/4),y=top+h-h*value/max;el.append(svg('line',{x1:left,y1:y,x2:left+w,y2:y,stroke:'#e5ecf0'}),svg('text',{x:left-6,y:y+4,'text-anchor':'end'},fmt.format(value)));}
 bins.forEach((value,i)=>{if(value){const r=svg('rect',{x:left+i*bar+1,y:top+h-h*value/max,width:Math.max(.5,bar-1),height:h*value/max,tabindex:0,role:'button','aria-label':`${i} PoPs: ${value} gateways`,'aria-pressed':bin===i});if(bin===i)r.style.fill='#bd5b1a';r.append(svg('title',{},`${i} PoPs: ${value} gateways`));const choose=()=>{bin=bin===i?null:i;update(false);};r.addEventListener('click',choose);r.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose();}});el.append(r);}if(i%5===0||i===n)el.append(svg('text',{x:left+(i+.5)*bar,y:top+h+18,'text-anchor':'middle'},i));});
 el.append(svg('text',{x:left+w/2,y:294,'text-anchor':'middle'},'PoPs per gateway (N)'),svg('text',{x:12,y:135,transform:'rotate(-90 12 135)','text-anchor':'middle'},'Gateways'));
 $('filter').textContent=bin===null?'Click a histogram bar to highlight its gateways.':`Highlighting ${bins[bin]} gateways with ${bin} PoPs. Click the bar again to clear.`;
}
function details(){
 const el=$('details');el.replaceChildren();if(selected===null){el.append(text('p','Select a gateway to see its eligible PoPs and advertised prefixes.'));return;}
 const g=data.gateways[selected];el.append(text('h3',g.name),text('p',`${g.lat.toFixed(4)}°, ${g.lon.toFixed(4)}° · ${counts[selected]} prefixes`));
 const matches=data.pops.map((p,j)=>({p,j,d:data.distances_km[selected][j]})).filter(r=>eligibility[selected][r.j]).sort((a,b)=>a.d-b.d||a.p.id.localeCompare(b.p.id));
 if(!matches.length){el.append(text('p','No eligible PoPs at this radius. No prefix is assigned.'));return;}
 const table=document.createElement('table'),head=document.createElement('tr');for(const label of ['PoP / prefix','Distance'])head.append(text('th',label));table.append(head);
 for(const {p,d} of matches){const row=document.createElement('tr'),cell=document.createElement('td');cell.append(text('span',p.name),document.createElement('br'),text('code',p.prefix));row.append(cell,text('td',`${fmt.format(Math.round(d))} km${d>radius?" (beyond radius)":""}`));table.append(row);}el.append(table);
}
function update(recount=true){
 if(!data)return;if(recount){eligibility=data.distances_km.map((row,i)=>{const flags=row.map(d=>d<=radius);for(const j of rankings[i].slice(0,minimum))flags[j]=true;return flags;});
 for(let j=0;j<data.pops.length;j++){
  let missing=Math.max(0,minimumGateways-eligibility.filter(row=>row[j]).length);
  const nearest=data.gateways.map((_,i)=>i).sort((a,b)=>data.distances_km[a][j]-data.distances_km[b][j]||(data.gateways[a].id<data.gateways[b].id?-1:data.gateways[a].id>data.gateways[b].id?1:0));
  for(const i of nearest){if(!missing)break;if(!eligibility[i][j]){eligibility[i][j]=true;missing--;}}
 }
 counts=eligibility.map(row=>row.filter(Boolean).length);}
 const sorted=[...counts].sort((a,b)=>a-b),total=counts.reduce((a,b)=>a+b,0),zero=counts.filter(c=>c===0).length;
 $('status').textContent=`${data.gateways.length} gateways · ${data.pops.length} PoPs · ${fmt.format(total)} associations · Mean N ${(total/counts.length).toFixed(2)} · Median N ${((sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.ceil((sorted.length-1)/2)])/2).toFixed(1)} · ${zero} gateways with no PoP`;
 const extra=eligibility.reduce((sum,row,i)=>sum+row.filter((yes,j)=>yes&&data.distances_km[i][j]>radius).length,0);$('status').textContent+=` · ${extra} beyond-radius additions`;
 const perPop=data.pops.map((_,j)=>eligibility.filter(row=>row[j]).length);
 $('status').textContent+=` · Minimum gateways per PoP ${Math.min(...perPop)} · ${perPop.filter(n=>n===0).length} PoPs without gateways`;
 $('minimum-label').textContent=minimum;$('minimum-gateways-label').textContent=minimumGateways;
 $('radius-label').textContent=`${fmt.format(radius)} km`;histogram();details();draw();
}
let pending=false;function radiusChange(value){const n=Number(value);if(!Number.isFinite(n))return;radius=Math.max(0,Math.min(20020,Math.round(n)));$('radius').value=radius;$('distance').value=radius;if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;update();});}}
$('minimum-gateways').addEventListener('input',e=>{minimumGateways=Math.max(0,Math.min(data?.gateways.length??310,Number(e.target.value)));bin=null;update();});
$('minimum').addEventListener('input',e=>{minimum=Math.max(0,Math.min(data?.pops.length??52,Number(e.target.value)));bin=null;update();});
$('radius').addEventListener('input',e=>radiusChange(e.target.value));$('distance').addEventListener('change',e=>radiusChange(e.target.value));$('links').addEventListener('change',draw);
$('gateway').addEventListener('change',e=>{selected=e.target.value===''?null:Number(e.target.value);bin=null;update(false);});
$('reset').addEventListener('click',()=>{selected=null;bin=null;zoom=1;pan=[0,0];$('gateway').value='';update(false);});
canvas.addEventListener('wheel',e=>{e.preventDefault();const r=canvas.getBoundingClientRect(),x=e.clientX-r.left-width/2,y=e.clientY-r.top-height/2,old=zoom;zoom=Math.max(1,Math.min(10,zoom*Math.exp(-e.deltaY*.001)));pan=[x-(x-pan[0])*zoom/old,y-(y-pan[1])*zoom/old];if(zoom===1)pan=[0,0];draw();},{passive:false});
canvas.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY,...pan];moved=false;canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{if(!drag||!data)return;const dx=e.clientX-drag[0],dy=e.clientY-drag[1];if(Math.hypot(dx,dy)>4)moved=true;if(moved){pan=[drag[2]+dx,drag[3]+dy];draw();}});
canvas.addEventListener('pointercancel',()=>{drag=null;});
canvas.addEventListener('pointerup',e=>{if(!drag)return;drag=null;if(moved||!data)return;const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;let best=null,distance=12;data.gateways.forEach((g,i)=>{const [a,b]=project(g.lon,g.lat),d=Math.hypot(a-x,b-y);if(d<distance){best=i;distance=d;}});selected=best;bin=null;$('gateway').value=best===null?'':String(best);update(false);});
new ResizeObserver(draw).observe(canvas);
try{
 const response=await fetch('data.json');if(!response.ok)throw new Error(`Data request failed (${response.status})`);data=await response.json();
 if(data.schema!==1||data.distances_km.length!==data.gateways.length||data.distances_km.some(row=>row.length!==data.pops.length||row.some(d=>!Number.isFinite(d)||d<0)))throw new Error('Invalid gateway/PoP data');
 rankings=data.distances_km.map(row=>row.map((_,j)=>j).sort((a,b)=>row[a]-row[b]||(data.pops[a].id<data.pops[b].id?-1:data.pops[a].id>data.pops[b].id?1:0)));
 $('minimum').max=data.pops.length;$('minimum-gateways').max=data.gateways.length;
 arcs=data.gateways.map(g=>data.pops.map(p=>arc(g,p)));
 data.gateways.map((g,i)=>({g,i})).sort((a,b)=>a.g.name.localeCompare(b.g.name)).forEach(({g,i})=>{const option=text('option',g.name);option.value=i;$('gateway').append(option);});
 update();
}catch(error){$('status').textContent=`Unable to load visualization: ${error.message}`;console.error(error);}
