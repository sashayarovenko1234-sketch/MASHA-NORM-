# ATLAS 2 · Figma handoff

[Open Foundations in Figma](https://www.figma.com/design/jTDSRT7meOPuqLVXV3c9fJ/ATLAS-TRAVEL?node-id=33-401)

Figma returned frame `33:401` on page `0:1` at (0, 23000), 1920 × 1080. The earlier frames remain unchanged. The new English board includes two search components (`33:412` and `33:449`), each using a nested search action instance, plus two 10-step scales. The displayed 7/10 demonstrates the scale, with no destination attached.

## Color

Collection `Atlas 2 / Desktop` (`VariableCollectionId:33:371`) contains 12 semantic aliases and their 12 palette values. Day and Night are separate groups. Match the root and dark theme selectors in `src/style.css`.

| CSS variable | Day | Night |
| --- | --- | --- |
| --ink | #172923 | #f2f0e5 |
| --paper | #f7f5ef | #15231e |
| --surface | #fffdf8 | #20332a |
| --accent | #a94429 | #e5a181 |
| --line | #d6d9cd | #47584c |
| --muted | #586962 | #c0c6b8 |

## Text styles at 1920 px

| Atlas 2 style | Family | Face | Size | Tracking |
| --- | --- | --- | --- | --- |
| Title | PT Serif | Regular | 120 px | −4% |
| Italic | PT Serif | Italic | 120 px | −4% |
| Eyebrow | Inter | Medium | 14 px | 15% |
| Nav | Inter | Medium | 18 px | 0% |
| Lead | Inter | Regular | 24 px | −1% |

## Verification and remaining work

Figma returned the new variable, text style, component and child layer IDs. The Starter plan [MCP call limit](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/) blocked both the screenshot check and the home frame creation. Visual verification, home frame assembly and prototype connections are pending.

### Pending Figma Plugin API script

Before resuming, inspect the board, verify that the target area is still free, and align the proposed home layout with the latest working site. The following draft was blocked before execution. Use once with Figma MCP after checking the active file and source layers.

```js
const p=await figma.getNodeByIdAsync('0:1');
if(p?.type!=='PAGE')throw Error('page');
await figma.setCurrentPageAsync(p);
const fonts=[['Inter','Medium'],['Inter','Regular'],['PT Serif','Italic'],['PT Serif','Regular']].map(([family,style])=>({family,style}));
await Promise.all(fonts.map(f=>figma.loadFontAsync(f)));
const {ids,styles}={"id":"VariableCollectionId:33:371","ids":{"Dayink":["VariableID:33:372","VariableID:33:373"],"Daypaper":["VariableID:33:374","VariableID:33:375"],"Dayaccent":["VariableID:33:376","VariableID:33:377"],"Dayline":["VariableID:33:378","VariableID:33:379"],"Daysurface":["VariableID:33:380","VariableID:33:381"],"Daymuted":["VariableID:33:382","VariableID:33:383"],"Nightink":["VariableID:33:384","VariableID:33:385"],"Nightpaper":["VariableID:33:386","VariableID:33:387"],"Nightaccent":["VariableID:33:388","VariableID:33:389"],"Nightline":["VariableID:33:390","VariableID:33:391"],"Nightsurface":["VariableID:33:392","VariableID:33:393"],"Nightmuted":["VariableID:33:394","VariableID:33:395"]},"styles":{"Title":"S:755b7d6a1cd3cf504152db187cdb6690d8532e6d,","Italic":"S:65a5417e07e08dd7bd17ed169c9795b5e06ac0a4,","Eyebrow":"S:217298dba66136063cefa0edb24316b6d58e1a9c,","Nav":"S:3b67003a6bff855e34e8606db8ee2c3131a801da,","Lead":"S:d38148508d88fe00eb4d3d01a088e99c51236cc9,"}},colors={},nodes=[];
for(const [k,pair] of Object.entries(ids)){const v=await figma.variables.getVariableByIdAsync(pair[1]);
if(!v)throw Error(k);
colors[k]=[figma.variables.setBoundVariableForPaint(figma.util.solidPaint('#FFFFFF'),'color',v)]}
function add(parent,n,name,x,y,w,h,key){parent.appendChild(n);
n.name=name;
n.x=x;
n.y=y;
if(w)n.resize(w,h);
n.fills=key?colors[key]:[];
nodes.push(n.id);
return n}
function box(...a){return add(a.shift(),figma.createRectangle(),...a)}
async function label(parent,s,x,y,style='Nav',key='Nightink'){const n=add(parent,figma.createText(),s,x,y,0,0,key);
await n.setTextStyleIdAsync(styles[style]);
n.characters=s;
return n}
function frame(...a){return add(a.shift(),figma.createFrame(),...a)}
function comp(...a){return add(a.shift(),figma.createComponent(),...a)}
const photo=await figma.getNodeByIdAsync('2:2'),s=await figma.getNodeByIdAsync('33:412');
if(photo?.type!=='RECTANGLE'||s?.type!=='COMPONENT')throw Error('assets');

const a=frame(p,'ATLAS 2  ·  02  /  Home  —  Japan',2020,23000,1920,1080,'Nightpaper');
const im=box(a,'Mount Fuji',0,0,1920,1080);
im.fills=photo.fills;

const shade=box(a,'Light falloff',0,0,1920,1080);
shade.fills=[{type:'GRADIENT_LINEAR',gradientTransform:[[1,0,0],[0,1,0]],gradientStops:[{position:0,color:{r:.01,g:.06,b:.1,a:.74}},{position:1,color:{r:.01,g:.06,b:.1,a:.1}}]}];
await label(a,'ATLAS    /    TRAVEL',96,48,'Lead');
await label(a,'Home             Destinations             Countries             World map             Compare',602,54);
await label(a,'My trips',1732,54);
box(a,'Horizon',96,125,1728,1,'Nightink').opacity=.35;
await label(a,'FIELD NOTES      /      01       —       JAPAN',96,319,'Eyebrow');
await label(a,'The world is closer',89,360,'Title');
await label(a,'than you think.',89,485,'Italic');
const i=s.createInstance();
a.appendChild(i);
i.x=96;
i.y=716;
nodes.push(i.id);
await label(a,'01    /    03            Mount Fuji, Japan',96,968,'Nav');
await label(a,'Next     /     Lake Como',1590,968,'Nav');
return{hero:a.id,nodes}
```
