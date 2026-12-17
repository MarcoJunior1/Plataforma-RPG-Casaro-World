import { IMG } from './data/images.js';
import { DEFAULT_POIS } from './data/pois.js';
import { DEFAULT_NPC_SHEETS } from './data/npcSheets.js';
import { getSupabaseConfig, getSupabaseClient, resetSupabaseClientCache } from './lib/supabase.js';

const GM_PASSWORD = 'casaroMestre07';
const PLAYER_PROFILES = ['Nathanael', 'Daniell', 'Kayo', 'Beto', 'Lemuell', 'Iago', 'Adão'];
const PLAYER_COLORS = { Nathanael: '#3f7a3a', Daniell: '#6b4fa0', Kayo: '#9a3328', Beto: '#a8682a', Lemuell: '#2f4858', Iago: '#2f7d7a', 'Adão': '#8a3f6b' };
const CLIENT_ID = (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now());
const USER = { role: null, name: '' };
const isGM = () => USER.role === 'gm';
const canControl = t => !!t && (isGM() || (!!USER.name && t.owner === USER.name));
const myToken = () => ALL.find(t => t.owner === USER.name) || null;
const tableState = {
  locks: {},
  turn_token_id: null,
  music_override: '',
  fog_enabled: true,
  active_scene: 'v',
  pull_nonce: 0,
  pois: structuredClone(DEFAULT_POIS),
  npc_sheets: structuredClone(DEFAULT_NPC_SHEETS),
};
let poiAddMode = false, selectedSheetId = DEFAULT_NPC_SHEETS[0].id, schemaWarned = false;
const PINGS = [];
const TRK = {};
let tracksLoading = false;
let supa = null, supaChannel = null, lobbyChannel = null, syncReady = false, seenRolls = new Set();
let gmOnline = false, lobbyChecked = false, gmDropTimer = null, lobbyWaiters = [];
const localMoveGuard = new Map();

const VS=2.8,HS=[[1009,1185,810,540,-0.08,'taverna','#7d4a30'],[2316,1056,420,390,0.12,'posto','#8a6a3c'],[1186,2086,450,330,0.2,'ferraria','#66543a'],[1686,2380,450,330,-0.2,'padaria','#80503a'],[2416,1937,450,330,0.2,'curandeira','#5d5a48'],[329,1344,450,330,-0.12,'miras','#86663a'],[666,2015,490,350,0.05,'tome','#6d4634'],[3695,1120,450,330,-0.2,'pescador','#75603c'],[3723,1819,450,330,0.18,'tecelao','#7a4632'],[2450,602,450,330,-0.14,'anciao','#6b5a3e'],[3630,2408,780,450,0.12,'serraria','#54452f'],[4225,2478,420,310,0.14,'deposito','#6a5334'],[1232,2688,450,330,-0.05,'capela','#6f6a5c'],[4200,1232,420,310,0.05,'estabulo','#7a5a34']];const W=1600,H=1100,TAU=Math.PI*2;let WW=W,HH=H,far=false;const inHouse=(x,y,p=0)=>[...HS,[4172,392,560,400]].some(([a,c,w,h])=>Math.abs(x*VS-a)<w/2+p&&Math.abs(y*VS-c)<h/2+p);let SB=null,cur='v',ALL=[],PT={},SC={};
let seed=11;const R=()=>{seed=(seed+0x6D2B79F5)|0;let t=Math.imul(seed^seed>>>15,1|seed);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296},r=(a,b)=>a+R()*(b-a);
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
function wob(p,a=2,close=true){const o=[];for(let i=0;i<p.length-(close?0:1);i++){const[x,y]=p[i],[u,v]=p[(i+1)%p.length],L=Math.hypot(u-x,v-y),n=Math.max(1,L/9|0),nx=-(v-y)/L,ny=(u-x)/L,bow=r(-a,a);for(let k=0;k<n;k++){const t=k/n,j=r(-a,a)*.5+bow*Math.sin(t*Math.PI);o.push([x+(u-x)*t+nx*j,y+(v-y)*t+ny*j])}}if(!close)o.push(p[p.length-1]);return o}
function path(g,p,close=true){g.beginPath();p.forEach((q,i)=>i?g.lineTo(...q):g.moveTo(...q));if(close)g.closePath()}
function fill(g,p,c){g.fillStyle=c;path(g,p);g.fill()}
function ink(g,p,w=1.6,c='rgba(38,26,14,.85)',close=true){g.strokeStyle=c;g.lineCap=g.lineJoin='round';g.lineWidth=w;path(g,p,close);g.stroke();g.lineWidth=w*.45;path(g,p.map(([x,y])=>[x+r(-1.3,1.3),y+r(-1.3,1.3)]),close);g.stroke()}
const line=(g,a,b,w,c)=>ink(g,wob([a,b],1.5,false),w,c,false);
function blob(x,y,rad,k=.28,n=22,sy=1){const p=[],a0=r(0,6);for(let i=0;i<n;i++){const a=i/n*TAU,d=rad*(1+r(-k,k)+.1*Math.sin(a*3+a0));p.push([x+Math.cos(a)*d,y+Math.sin(a)*d*sy])}return p}
function wash(g,p,c,al,n=4){g.globalAlpha=al;for(let i=0;i<n;i++)fill(g,p.map(([x,y])=>[x+r(-6,6),y+r(-6,6)]),c);g.globalAlpha=1}

let base=mk(W*VS,H*VS),b=base.getContext('2d'),segs=[],solids=[],crowns=[];b.scale(VS,VS);
const occl=p=>p.forEach((q,i)=>segs.push([...q,...p[(i+1)%p.length]]));
// chão
b.fillStyle='#8d8660';b.fillRect(0,0,W,H);
for(let i=0;i<700;i++)wash(b,blob(r(0,W),r(0,H),r(15,70),.4,14),['#5f6b3a','#7b7a45','#9a8a58','#4f5c34','#a3936a'][i%5],.07,3);
for(let i=0;i<6500;i++){const x=r(0,W),y=r(0,H);b.strokeStyle=`rgba(${R()<.5?'40,52,22':'172,166,104'},.55)`;b.lineWidth=r(.5,1.3);b.beginPath();b.moveTo(x,y);b.quadraticCurveTo(x+r(-3,3),y-4,x+r(-5,5),y-r(4,10));b.stroke()}
// rio
const river=[[1190,-20],[1150,130],[1185,280],[1120,420],[1135,560],[1060,700],[1085,860],[1000,980],[1010,1120]];
const bank=d=>river.map(([x,y])=>[x+d,y]);
const rp=[...wob(bank(-55),9,false),...wob(bank(55),9,false).reverse()];
wash(b,rp,'#6d6248',.5);fill(b,rp,'#27343a');
for(let i=0;i<14;i++)wash(b,blob(...river[1+i%7],r(25,45),.5),'#0e1416',.18,2);
for(let i=0;i<420;i++){const k=R()*(river.length-1)|0,t=R(),[x,y]=river[k],[u,v]=river[k+1],o=r(-45,45),px=x+(u-x)*t+o,py=y+(v-y)*t;line(b,[px,py],[px+(u-x)*.12,py+(v-y)*.12],r(.5,1.5),`rgba(150,176,170,${r(.12,.4)})`)}
ink(b,wob(bank(-55),7,false),2.6,undefined,false);ink(b,wob(bank(55),7,false),2.6,undefined,false);
for(let i=0;i<150;i++){const[x,y]=river[i%8+(i%2)],p=blob(x+(i%3?-58:58)+r(-9,9),y+r(-60,60),r(3,9),.35,9,.8);fill(b,p,'#837d6b');ink(b,p,1)}
// caminhos e praça
function road(pts,w){const p=wob(pts,10,false);for(let i=0;i<9;i++){b.strokeStyle=i<6?'rgba(166,140,96,.22)':'rgba(92,72,44,.1)';b.lineWidth=w*r(.55,1.2);b.lineCap=b.lineJoin='round';path(b,p.map(([x,y])=>[x+r(-4,4),y+r(-4,4)]),false);b.stroke()}p.forEach(([x,y])=>{for(let i=0;i<3;i++)fill(b,blob(x+r(-w/2,w/2),y+r(-w/2,w/2),r(1,2.6),.3,6),'rgba(70,56,36,.5)')})}
road([[0,640],[230,590],[420,600],[640,560]],52);road([[640,560],[900,520],[1125,500],[1320,520],[1420,640],[1610,700]],48);road([[640,560],[600,380],[470,250],[360,210]],40);road([[640,560],[690,760],[800,900],[930,930]],40);road([[1320,520],[1360,340],[1450,120],[1540,-10]],30);
wash(b,blob(650,560,150,.12,40,.82),'#8e8670',.3);
for(let y=455;y<670;y+=15)for(let x=520;x<790;x+=17){if(((x-650)/135)**2+((y-560)/108)**2>1)continue;const p=blob(x+r(-4,4)+(y%2)*6,y+r(-3,3),r(6,8.5),.22,9,.8);fill(b,p,`hsl(40,14%,${r(42,58)}%)`);ink(b,p,.8,'rgba(40,30,18,.6)')}
// ponte
const br=wob([[1050,472],[1215,466],[1218,532],[1052,538]],3);fill(b,br,'#76573a');
for(let x=1056;x<1214;x+=12)line(b,[x,470],[x+r(-2,4),535],r(.8,2));ink(b,br,3);
for(let x=1052;x<1220;x+=33)for(const y of[468,536]){const p=blob(x,y,6,.2,9);fill(b,p,'#4c3824');ink(b,p,1.2)}
// sombras da lua
function shadow(p,n=3){b.save();for(let i=1;i<=n;i++)fill(b,p.map(([x,y])=>[x+i*5,y+i*3.6]),'rgba(18,24,14,.18)');b.restore()}
function house(x,y,w,h,a,col){const c=Math.cos(a),s=Math.sin(a),T=(u,v)=>[x+u*c-v*s,y+u*s+v*c];
const q=[T(-w/2,-h/2),T(w/2,-h/2),T(w/2,h/2),T(-w/2,h/2)],p=wob(q,3);shadow(p);fill(b,p,col);
fill(b,wob([T(-w/2,0),T(w/2,0),q[2],q[3]],2),'rgba(14,8,4,.34)');
for(let v=-h/2+9;v<h/2-4;v+=9)for(let u=-w/2+r(3,9);u<w/2-8;u+=r(9,14)){ink(b,[T(u,v+r(-1,1)),T(u+4,v+3),T(u+9,v+r(-1,1))],.8,'rgba(30,18,8,.55)',false);if(R()<.3)line(b,T(u,v),T(u,v-7),.7,'rgba(245,225,180,.3)')}
ink(b,wob([T(-w/2+5,0),T(w/2-5,0)],3,false),3.2,undefined,false);ink(b,p,2.4);
const ch=blob(...T(w*.27,-h*.22),9,.18,9);shadow(ch);fill(b,ch,'#6f6a5e');ink(b,ch,1.8);fill(b,blob(...T(w*.27,-h*.22),3.5,.3,8),'#17120c');
fill(b,wob([T(-11,h/2),T(11,h/2),T(12,h/2+10),T(-12,h/2+10)],1),'#3b2713');
for(const u of[-.32,.3]){const[wx,wy]=T(w*u,h/2-6);halo(b,wx,wy+8,24,'rgba(255,170,60,.6)');const wn=wob([T(w*u-7,h/2-10),T(w*u+7,h/2-10),T(w*u+7,h/2),T(w*u-7,h/2)],.6);fill(b,wn,'#ffc86a');ink(b,wn,1.4);line(b,T(w*u,h/2-10),T(w*u,h/2),1,'#4a2a10')}occl(q);solids.push(q)}

// serraria: toras, tocos, raízes cortadas
for(let i=0;i<14;i++){const x=1180+(i%7)*26+r(-4,4),y=955+(i/7|0)*62,p=wob([[x,y],[x+19,y+2],[x+17,y+55],[x-2,y+53]],2);shadow(p);fill(b,p,'#7a5832');ink(b,p,1.6);line(b,[x+7,y+6],[x+6,y+48],.8);const e=blob(x+9,y+2,10,.1,12,.7);fill(b,e,'#c29c66');ink(b,e,1.3);ink(b,blob(x+9,y+2,5,.2,9,.7),.7)}
for(let i=0;i<26;i++){const x=r(1380,1580),y=r(960,1085),p=blob(x,y,r(8,15),.2,12);fill(b,p,'#a8834f');ink(b,p,1.8);ink(b,blob(x,y,4,.3,9),.8);if(i%5==0)ink(b,wob([[x,y],[x+r(-35,35),y+r(10,35)]],8,false),2.5,'rgba(232,170,60,.8)',false)}
// poço, barracas, barris, cercas, horta
let p=blob(650,560,30,.08,20);shadow(p);fill(b,p,'#8c877a');ink(b,p,3);fill(b,blob(650,560,18,.12),'#10161a');line(b,[618,556],[684,563],5,'#4a321c');occl(blob(650,560,22,.1,8));
for(const[x,y,c]of[[560,490,'#8e3b2e'],[735,495,'#3f5a66'],[745,630,'#9a7a2e'],[555,635,'#56683a']]){const q=wob([[x-32,y-20],[x+30,y-23],[x+34,y+18],[x-30,y+22]],4);shadow(q);fill(b,q,c);for(let u=-24;u<30;u+=13)line(b,[x+u,y-20],[x+u+2,y+20],5,'rgba(235,222,190,.45)');ink(b,q,2)}
for(let i=0;i<40;i++){const[x,y]=[[380,470],[565,385],[770,430],[330,750],[1170,800],[910,720]][i%6],p=blob(x+r(-22,22),y+r(-20,20),r(6,10),.12,11);shadow(p);fill(b,p,'#74502c');ink(b,p,1.6);ink(b,blob(p[0][0]-8,p[0][1],3,.2,8),.7)}
for(const[x,y,u,v]of[[180,770,330,800],[180,770,170,670],[370,810,500,790],[920,640,940,750],[1240,330,1300,300]]){line(b,[x,y],[u,v],2,'#3d2a16');for(let t=0;t<=1;t+=.12){const q=blob(x+(u-x)*t,y+(v-y)*t,4,.25,7);fill(b,q,'#5a4026');ink(b,q,1)}}
for(let y=830;y<900;y+=15){line(b,[215,y],[350,y+8],6,'rgba(80,56,32,.7)');for(let x=220;x<345;x+=14)fill(b,blob(x,y+(x-215)*.06-4,r(3,6),.4,9),'#4d6a2c')}
// santuário
p=blob(285,235,58,.1,30,.85);shadow(p);fill(b,p,'#8f897a');ink(b,p,3);for(let i=0;i<11;i++){const a=i/11*TAU,q=blob(285+Math.cos(a)*47,235+Math.sin(a)*39,9,.25,9);fill(b,q,'#aaa493');ink(b,q,1.4)}fill(b,blob(285,235,17,.15),'#2a2117');ink(b,blob(285,235,26,.1),1.2);
for(const[x,y,w,h,a,,col]of HS)house(x/VS,y/VS,w/VS,h/VS,a,col);
// árvores
function tree(x,y,s){if(inHouse(x,y,s*VS*.8))return;shadow(blob(x+6,y+6,s*.9,.2),1);fill(b,blob(x,y,s,.24,26),'#25341d');ink(b,blob(x,y,s,.24,30),1.4);
for(let i=0;i<s*1.1;i++){const a=r(0,TAU),d=Math.sqrt(R())*s*.8,px=x+Math.cos(a)*d,py=y+Math.sin(a)*d,lit=(x-px+y-py)/s;fill(b,blob(px,py,r(3,8),.4,9),`hsl(${r(75,105)},${r(24,40)}%,${22+lit*9+r(-4,7)}%)`);if(i%3==0)ink(b,[[px-4,py],[px,py+3],[px+5,py-1]],.8,'rgba(12,20,8,.7)',false)}
occl(blob(x,y,s*.38,.15,7));solids.push(blob(x,y,s*.3,0,8));crowns.push([x,y,s])}
const clear=(x,y)=>(x<135||x>1500||y<85||y>1030||(x<200&&y>850)||(x>330&&x<1040&&y<120))&&!(y>600&&y<690&&x<250)&&!(y>655&&y<760&&x>1450)&&!(x>1330&&y>940)&&!(x>1165&&x<1370&&y>930)&&!(x>1405&&y<250&&x<1580);
for(let y=15;y<H;y+=52)for(let x=15;x<W;x+=52){const px=x+r(-18,18),py=y+r(-18,18);if(clear(px,py)&&Math.abs(px-1170)>110)tree(px,py,r(26,40))}
[[395,330],[720,260],[760,780],[520,700],[160,330],[1460,520],[1270,190],[960,330],[955,830],[700,975],[520,975],[1420,770]].forEach(([x,y])=>tree(x,y,r(24,38)));
// Mãe-Salgueiro
shadow(blob(215,165,135,.2,40,.8));
for(let i=0;i<13;i++){const a=i/13*TAU+r(-.2,.2);let q=[[215,165]];for(let k=1;k<5;k++)q.push([215+Math.cos(a+r(-.2,.2))*k*29,165+Math.sin(a+r(-.2,.2))*k*26]);for(let k=0;k<4;k++)line(b,q[k],q[k+1],15-k*3.4,'#4b3522')}
p=blob(215,165,46,.22,26);fill(b,p,'#5d432b');ink(b,p,3);for(let i=0;i<60;i++){const x=215+r(-30,30),y=165+r(-30,30);line(b,[x,y],[x+r(-6,6),y+r(6,16)],1,'rgba(25,14,6,.8)')}
for(let i=0;i<620;i++){const a=r(0,TAU),d=r(35,115),x=215+Math.cos(a)*d,y=165+Math.sin(a)*d*.85,L=r(20,48),x2=x+Math.cos(a)*L*.7,y2=y+Math.sin(a)*L*.5+L*.45;b.strokeStyle=`hsla(${r(62,95)},35%,${r(25,52)}%,.72)`;b.lineWidth=r(.8,1.8);b.beginPath();b.moveTo(x,y);b.quadraticCurveTo(x+Math.cos(a)*L*.8,y+Math.sin(a)*L*.5,x2,y2);b.stroke();if(i%3==0)fill(b,blob(x2,y2,3,.5,7,1.6),'#76854a')}
occl(blob(215,165,40,.1,9));solids.push(blob(215,165,44,0,10));
house(1490,140,200,143,0,'#5a4a36');{const x=1372,y=150;fill(b,blob(x,y,24,.05,20),'#6d5a3c');ink(b,blob(x,y,24,.05,24),2.4);for(let i=0;i<8;i++){const a=i/8*TAU;line(b,[x,y],[x+Math.cos(a)*24,y+Math.sin(a)*24],1.6)}const cl=blob(1392,262,36,.12,18);fill(b,cl,'#5c4a30');ink(b,cl,2,'rgba(40,26,12,.7)')}
function sign(x,y){line(b,[x,y],[x,y+34],5,'#4a321c');const q=wob([[x-6,y+4],[x+32,y+4],[x+32,y+16],[x-6,y+16]],1);fill(b,q,'#8a6a3c');ink(b,q,1.4)}
road([[930,930],[945,985]],40);sign(70,606);sign(1540,666);sign(905,946);
// grão do papel
for(let i=0;i<60000;i++){b.fillStyle=R()<.5?'rgba(40,25,8,.13)':'rgba(255,240,205,.11)';b.fillRect(r(0,W),r(0,H),r(.5,2.2),r(.5,2))}
const lamps=[[545,540,1],[650,450,0],[760,545,1],[650,665,1],[470,500,1],[830,455,0],[410,590,0],[900,540,1],[1040,492,1],[1235,488,0],[470,265,0],[345,215,1],[760,860,1],[420,800,0],[1260,780,1],[1310,570,0]];
for(const[x,y,on]of lamps.filter(l=>!inHouse(l[0],l[1],30))){line(b,[x,y],[x+9,y+13],4,'#2d1e10');const q=blob(x,y,8,.14,10,1.25);fill(b,q,on?'#ffc457':'#3b3428');ink(b,q,1.8)}
function labels(g){g.textAlign='center';g.lineJoin='round';for(const[t,x,y,s]of[['Mãe-Salgueiro',230,52,30],['Santuário das Raízes',400,245,22],['O Javali Manco',470,345,27],['Praça das Lanternas',650,708,24],['Casa de Tomé',250,665,22],['Posto da Guarda',820,325,21],['Ponte Velha',1135,450,21],['Serraria de Gaspar',1270,765,26],['Trilha do Moinho Velho',1320,52,22],['Moinho Velho',1525,100,22],['Clareira dos lobos',1392,222,20],['Rio Turvo',1060,790,23],['Estrada do Oeste',100,590,19],['Campina do Rio',1495,656,19],['Bosque do Sul',930,1010,19],['Ferraria',420,698,18],['Padaria',590,808,18],['Curandeira',860,640,18],['Casa de Mira',235,438,18],['Pescador',1320,350,18],['Tecelões',1330,602,18],['Ancião',875,172,18],['Depósito',1405,848,18],['Capela',440,880,18],['Estábulo',1500,380,18]]){const ids={'O Javali Manco':'taverna','Casa de Tomé':'tome','Posto da Guarda':'posto','Serraria de Gaspar':'serraria','Ferraria':'ferraria','Padaria':'padaria','Curandeira':'curandeira','Casa de Mira':'miras','Pescador':'pescador','Tecelões':'tecelao','Ancião':'anciao','Depósito':'deposito','Capela':'capela','Estábulo':'estabulo'},q=HS.find(a=>a[5]===ids[t]),X=q?q[0]:x*VS,Y=q?q[1]-q[3]/2-14:y*VS;g.font=`italic ${s*(view.z<1?2.6:1.4)}px 'IM Fell English',Georgia,serif`;g.lineWidth=6;g.strokeStyle='rgba(222,206,164,.85)';g.strokeText(t,X,Y);g.fillStyle='#24180b';g.fillText(t,X,Y)}}

// visão
function los(x,y,max,n=360){const near=segs.filter(([a,c,d,e])=>Math.min(a,d)<x+max&&Math.max(a,d)>x-max&&Math.min(c,e)<y+max&&Math.max(c,e)>y-max),out=[];for(let i=0;i<n;i++){const a=i/n*TAU,dx=Math.cos(a),dy=Math.sin(a);let m=max;for(const[x1,y1,x2,y2]of near){const ex=x2-x1,ey=y2-y1,den=dx*ey-dy*ex;if(!den)continue;const t=((x1-x)*ey-(y1-y)*ex)/den,u=((x1-x)*dy-(y1-y)*dx)/den;if(t>0&&t<m&&u>=0&&u<=1)m=t}const d=Math.min(max,m+15);out.push([x+dx*d,y+dy*d])}return out}
function pointInPoly(x,y,q){if(!q||!q.length)return true;let c=false;for(let i=0,j=q.length-1;i<q.length;j=i++){const[a,b1]=q[i],[d,e]=q[j];if((b1>y)!==(e>y)&&x<(d-a)*(y-b1)/(e-b1)+a)c=!c}return c}
function getTorchLos(p){if(!p._tl||p._tl.sc!==cur||Math.hypot(p._tl.x-p.x,p._tl.y-p.y)>2){p._tl={sc:cur,x:p.x,y:p.y,p:los(p.x,p.y,120,140)}}return p._tl.p}
let _sightCache=null;
decorVila();
for(const q of segs)for(let i=0;i<4;i++)q[i]*=VS;for(const q of solids)for(const o of q){o[0]*=VS;o[1]*=VS}
let lit=lamps.filter(l=>l[2]&&!inHouse(l[0],l[1],30)).map(([x,y])=>({x:x*VS,y:y*VS,r:340,p:los(x*VS,y*VS,340,180)}));
let gray=null;
let P=[['Elowen',600,590,'#6b4fa0',1],['Faelar',690,600,'#3f7a3a',1],['Aldric',620,625,'#9a3328',0],['Lyra',700,520,'#2f4858',0]].map(([n,x,y,c,dv])=>({id:'init-'+n,n,x,y,c,dv,torch:false,goal:null}));
let sight=null,sel=0,gm=false,gmView=true,cam=null,pan=null,zm=1,dirty=true,view=null,VW=W,VH=H;
let cv=document.getElementById('c'),g=cv.getContext('2d'),fog=mk(W,H),f=fog.getContext('2d'),mem=mk(W,H),m=mem.getContext('2d');
function resizeCanvas(){
  const nw=Math.max(320,Math.round(cv.clientWidth||innerWidth)),nh=Math.max(240,Math.round(cv.clientHeight||innerHeight));
  if(nw===VW&&nh===VH&&cv.width===nw&&cv.height===nh)return;
  VW=cv.width=fog.width=nw;VH=cv.height=fog.height=nh;
  if(zm<minZ())zm=minZ();
  dirty=true;
}
addEventListener('resize',resizeCanvas);
function hole(c,x,y,rad,al){const gr=c.createRadialGradient(x,y,rad*.35,x,y,rad);gr.addColorStop(0,`rgba(255,255,255,${al})`);gr.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=gr;c.beginPath();c.arc(x,y,rad,0,TAU);c.fill()}
function clip(c,p){path(c,p);c.clip()}
const TK_R=42,tokenRad=p=>(p&&p.n==='Árvore Desperta')?58:(p&&p.n==='Lobo atroz')?50:TK_R;
function drawTokenImg(c,im,x,y,size){const iw=im.width||size,ih=im.height||size,r0=iw/ih,dw=r0>=1?size:size*r0,dh=r0>=1?size/r0:size;c.drawImage(im,x-dw/2,y-dh/2,dw,dh)}
function encodeTokenImage(im){const max=260,sc=Math.min(1,max/Math.max(im.width||1,im.height||1)),w=Math.max(1,Math.round(im.width*sc)),h=Math.max(1,Math.round(im.height*sc)),c=mk(w,h),x=c.getContext('2d');x.drawImage(im,0,0,w,h);let data=c.toDataURL('image/webp',.85);if(!data.startsWith('data:image/webp'))data=c.toDataURL('image/png');return{canvas:c,data}}
function token(p,i){const s=i===sel,Q=tokenRad(p);seed=900+i;
if(p.img&&p.img.complete!==false){
  if(!p.k){
    g.fillStyle=s?'rgba(255,211,107,.38)':'rgba(0,0,0,.32)';
    g.beginPath();g.ellipse(p.x+(s?0:2),p.y+Q*.72,Q*.64,Q*.22,0,0,TAU);g.fill();
    drawTokenImg(g,p.img,p.x,p.y,Q*2);
  }else{
    g.fillStyle='rgba(0,0,0,.34)';
    g.beginPath();g.ellipse(p.x+2,p.y+Q*.78,Q*.76,Q*.26,0,0,TAU);g.fill();
    g.save();g.beginPath();g.arc(p.x,p.y,Q,0,TAU);g.clip();g.drawImage(p.img,p.x-Q,p.y-Q,2*Q,2*Q);g.restore();
    if(s){g.strokeStyle='#ffd36b';g.lineWidth=2.8;g.beginPath();g.arc(p.x,p.y,Q+1,0,TAU);g.stroke()}
  }
}else{
  g.fillStyle='rgba(0,0,0,.34)';
  g.beginPath();g.ellipse(p.x+2,p.y+Q*.78,Q*.76,Q*.26,0,0,TAU);g.fill();
  g.fillStyle=p.c;g.beginPath();g.arc(p.x,p.y,Q,0,TAU);g.fill();
  g.strokeStyle=s?'#ffd36b':'rgba(29,19,10,.75)';g.lineWidth=s?2.8:1.8;g.beginPath();g.arc(p.x,p.y,Q,0,TAU);g.stroke();
  g.fillStyle='#f6ead0';g.font="24px 'IM Fell English',Georgia,serif";g.textAlign='center';g.fillText((p.n||'?')[0],p.x,p.y+8);
}
const showName=(p===hoverToken)||(drg&&drg.t===p);
if(showName){g.font="italic 17px 'IM Fell English',Georgia,serif";g.textAlign='center';g.lineWidth=4;g.strokeStyle='rgba(20,14,8,.9)';g.strokeText(p.n,p.x,p.y+Q+20);g.fillStyle='#f6ead0';g.fillText(p.n,p.x,p.y+Q+20)}
if(p.only&&gm){g.font='14px serif';g.fillText('👁️‍🗨️',p.x+20,p.y-18)}
if(seeHp(p)&&p.hm>0){const k=Math.min(1,(p.hp??p.hm)/p.hm);g.fillStyle='#1b130b';g.fillRect(p.x-25,p.y-Q-12,50,8);g.fillStyle=k>.5?'#6fae4a':k>.25?'#e8a030':'#d0402c';g.fillRect(p.x-23,p.y-Q-10,46*k,4)}
if(p.cd&&p.cd.length){g.font='18px serif';g.fillText(p.cd.map(c=>CD[c]).join(''),p.x,p.y-Q-17)}}
function poisOv(){
  const list=(tableState.pois||[]).filter(q=>q.sc===cur&&(isGM()||!q.hidden));
  if(!list.length)return;
  const pulse=.5+.5*Math.sin(T*3.2);
  for(const q of list){
    const hov=hoverPoi&&hoverPoi.id===q.id;
    const rad=hov?18:14+pulse*1.5;
    g.save();
    if(sight&&!isGM())clip(g,sight);
    g.beginPath();g.arc(q.x,q.y,rad+3,0,TAU);
    g.fillStyle=q.hidden?'rgba(180,55,45,.28)':'rgba(255,211,107,.24)';g.fill();
    g.beginPath();g.arc(q.x,q.y,rad,0,TAU);
    g.fillStyle=q.hidden?'#3a1919':'#1e1710';g.fill();
    g.lineWidth=hov?3:2;g.strokeStyle=q.hidden?'#e06a5a':'#ffd36b';g.stroke();
    g.font=`bold ${hov?20:17}px 'IM Fell English',Georgia,serif`;
    g.textAlign='center';g.textBaseline='middle';
    g.fillStyle=q.hidden?'#ffb3a7':'#ffd36b';
    g.fillText('?',q.x,q.y+1);
    if(hov){
      const label=isGM()?`❓ ${q.title}`:'❓ Ponto de interesse — pergunte ao Mestre';
      g.font="italic 16px 'IM Fell English',Georgia,serif";
      const tw=g.measureText(label).width+18,ly=q.y-rad-22;
      g.fillStyle='rgba(20,14,8,.94)';g.fillRect(q.x-tw/2,ly-13,tw,26);
      g.lineWidth=1.5;g.strokeStyle='#ffd36b';g.strokeRect(q.x-tw/2,ly-13,tw,26);
      g.fillStyle='#f6ead0';g.fillText(label,q.x,ly);
    }
    g.restore();
  }
}
function doorTipOv(){
  if(!hoverDoor)return;
  const o=hoverDoor,place=o.to==='v'?(o.n||'Saída'):SCN[o.to];
  const locked=isLocked(cur,o.to);
  const label=gm?(locked?`🔒 ${place} (Trancada · clique p/ destrancar)`:`🔓 ${place} (Aberta · clique p/ trancar)`):`🚪 ${place} — Clique p/ ver se está aberta`;
  g.save();
  g.font="italic 16px 'IM Fell English',Georgia,serif";
  g.textAlign='center';g.textBaseline='middle';
  const tw=g.measureText(label).width+20,ly=o.y-30;
  g.fillStyle='rgba(20,14,8,.94)';g.fillRect(o.x-tw/2,ly-13,tw,26);
  g.lineWidth=1.5;g.strokeStyle=(gm&&locked)?'#e0523a':'#ffd36b';g.strokeRect(o.x-tw/2,ly-13,tw,26);
  g.fillStyle='#f6ead0';g.fillText(label,o.x,ly);
  g.restore();
}
function pingOv(){const now=performance.now();for(let i=PINGS.length-1;i>=0;i--){const q=PINGS[i],el=(now-q.t0)/1000;if(el>2.4){PINGS.splice(i,1);continue}if(q.sc!==cur)continue;const rad=16+el*48,al=Math.max(0,1-el/2.4);g.save();g.globalAlpha=al;g.strokeStyle=q.c||'#ffd36b';g.lineWidth=4;g.beginPath();g.arc(q.x,q.y,rad,0,TAU);g.stroke();g.beginPath();g.arc(q.x,q.y,rad*.55,0,TAU);g.stroke();g.font="italic 16px 'IM Fell English',Georgia,serif";g.textAlign='center';g.lineWidth=3;g.strokeStyle='rgba(15,10,5,.9)';g.strokeText(q.n,q.x,q.y-rad-8);g.fillStyle=q.c||'#ffd36b';g.fillText(q.n,q.x,q.y-rad-8);g.restore()}}
function draw(){resizeCanvas();const realMe=(sel>=0&&P[sel])?P[sel]:null,me=realMe||{x:cur==='v'?650*VS:WW/2,y:cur==='v'?610*VS:HH/2,dv:0,torch:false,n:USER.name||''},eye=cam||me,z=Math.max(zm,minZ()),cx=Math.min(WW-VW/z/2,Math.max(VW/z/2,eye.x)),cy=Math.min(HH-VH/z/2,Math.max(VH/z/2,eye.y));view={z,ox:cx-VW/z/2,oy:cy-VH/z/2};
g.setTransform(z,0,0,z,-view.ox*z,-view.oy*z);g.drawImage(base,0,0);
const showFog=!gm&&tableState.fog_enabled,sMax=far?1500:1000;
if(showFog){if(!_sightCache||_sightCache.sc!==cur||_sightCache.max!==sMax||Math.hypot(_sightCache.x-me.x,_sightCache.y-me.y)>1.5){_sightCache={sc:cur,x:me.x,y:me.y,max:sMax,p:los(me.x,me.y,sMax,360)}}sight=_sightCache.p}else{sight=null}
if(showFog&&me.dv){g.save();clip(g,sight);g.beginPath();g.arc(me.x,me.y,18*MT,0,TAU);g.clip();g.globalCompositeOperation='saturation';g.fillStyle='#888';g.fillRect(me.x-18*MT,me.y-18*MT,36*MT,36*MT);g.globalCompositeOperation='source-over';for(const l of lit){g.save();clip(g,l.p);g.beginPath();g.arc(l.x,l.y,(l.r||125)-15,0,TAU);g.clip();g.drawImage(base,0,0);g.restore()}g.restore()}
if(cur==='v'){g.save();g.scale(VS,VS);nature(g);g.restore();fauna(g);labels(g)}portals(g);
if(showFog){if(dirty){f.globalCompositeOperation='source-over';f.setTransform(1,0,0,1,0,0);f.clearRect(0,0,VW,VH);f.fillStyle='rgba(5,8,18,.96)';f.fillRect(0,0,VW,VH);f.globalCompositeOperation='destination-out';f.globalAlpha=.2;f.setTransform(z,0,0,z,-view.ox*z,-view.oy*z);f.drawImage(mem,0,0,WW,HH);f.globalAlpha=1;
m.save();clip(m,sight);f.save();clip(f,sight);
for(const c of[f,m]){for(const l of lit){c.save();clip(c,l.p);hole(c,l.x,l.y,l.r||125,.98);c.restore()}if(me.dv)hole(c,me.x,me.y,18*MT+25,.8);for(const p of P)if(p.torch)c.save(),clip(c,p===me?sight:getTorchLos(p)),hole(c,p.x,p.y,120,.98),c.restore();hole(c,me.x,me.y,48,.7)}
f.restore();m.restore()}g.save();g.setTransform(1,0,0,1,0,0);g.drawImage(fog,0,0);g.restore()}
else if(gm){g.fillStyle='rgba(20,30,62,.16)';g.fillRect(0,0,WW,HH)}
g.save();if(sight)clip(g,sight);g.globalCompositeOperation='lighter';for(const l of[...lit,...P.filter(p=>p.torch).map(p=>({x:p.x,y:p.y,p:getTorchLos(p)}))]){g.save();clip(g,l.p);const q=(l.r||125)-15,gr=g.createRadialGradient(l.x,l.y,0,l.x,l.y,q);gr.addColorStop(0,l.c||'rgba(255,150,50,.3)');gr.addColorStop(1,l.c?'rgba(0,0,0,0)':'rgba(255,120,30,0)');g.fillStyle=gr;g.fillRect(l.x-q,l.y-q,2*q,2*q);g.restore()}g.restore();
poisOv();
P.forEach((p,i)=>{if(i===sel||(p.only&&!isGM()&&me.n!==p.only))return;g.save();if(sight)clip(g,sight);token(p,i);g.restore()});if(realMe)token(realMe,sel);doorTipOv();pingOv();dragOv();diceOv()}
function inRiver(x,y){x/=VS;y/=VS;if(x>1036&&x<1228&&y>466&&y<536)return false;return river.some(([a,b],i)=>{if(!i)return false;const[c,d]=river[i-1],u=a-c,v=b-d,t=Math.max(0,Math.min(1,((x-c)*u+(y-d)*v)/(u*u+v*v)));return Math.hypot(x-c-t*u,y-d-t*v)<55})}
const inside=(x,y)=>(cur==='v'&&inRiver(x,y))||(SB&&SB(x,y))||solids.some(q=>{let c=false;for(let i=0,j=q.length-1;i<q.length;j=i++){const[a,b1]=q[i],[d,e]=q[j];if((b1>y)!=(e>y)&&x<(d-a)*(y-b1)/(e-b1)+a)c=!c}return c});
function move(p,dx,dy){let ok=false;for(const[u,v]of[[dx,dy],[dx,0],[0,dy]]){const x=p.x+u,y=p.y+v;if((u||v)&&x>18&&x<WW-18&&y>18&&y<HH-18&&!inside(x,y)){p.x=x;p.y=y;ok=true;break}}if(ok)dirty=true;return ok}
const $=id=>document.getElementById(id);
function ui(){const p=P[sel]||null;gm=isGM()&&gmView;applyPermissions();renderWho();$('torch').disabled=!p||!canControl(p);$('torch').setAttribute('aria-pressed',!!(p&&p.torch));zoomState();renderLocks();renderPoisList();renderNpcSheets();$('gm').setAttribute('aria-pressed',gm);$('fogen').setAttribute('aria-pressed',!!tableState.fog_enabled);if($('mscene'))$('mscene').value=cur;if($('gmus'))$('gmus').value=tableState.music_override||'';fillEd();
$('info').textContent=(gm?'Modo mestre: tudo visível. ':'')+(p?`${SCN[cur]} · ${p.n}: ${p.dv?'visão no escuro de 18 m, em tons de cinza.':'sem visão no escuro. Depende das luzes ou da tocha.'}${p.torch?' A tocha ilumina em volta.':''}`:`${SCN[cur]} · Observando o mapa.`);dirty=true};
$('torch').onclick=()=>{const p=P[sel];if(!p||!canControl(p))return;p.torch=!p.torch;ui();syncTokenPatch(p,{torch:p.torch})};
$('zoom').onclick=()=>setZoom(zm>1?1:2.3);
$('gm').onclick=()=>{if(!isGM())return;gmView=!gmView;cam=null;ui()};
$('fogen').onclick=()=>{if(!isGM())return;tableState.fog_enabled=!tableState.fog_enabled;ui();saveTableState({fog_enabled:tableState.fog_enabled})};
$('center').onclick=()=>{cam=null;dirty=true};
$('forget').onclick=()=>{m.clearRect(0,0,9999,9999);dirty=true};
const minZ=()=>Math.max(VW/WW,VH/HH),zoomState=()=>{$('zoom').setAttribute('aria-pressed',zm>1);$('far').setAttribute('aria-pressed',far)};
function setZoom(z){zm=Math.min(4,Math.max(minZ(),z));far=zm<=minZ()+.02;dirty=true;zoomState()}
$('far').onclick=()=>setZoom(far?Math.max(1,minZ()):0);
cv.addEventListener('wheel',e=>{e.preventDefault();const d=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?400:1);setZoom((view?view.z:zm)*Math.exp(-d*.0015))},{passive:false});
const MT=32;let drg=null,hoverToken=null,hoverPoi=null,hoverDoor=null;
const wp=e=>{const k=cv.getBoundingClientRect();return[(e.clientX-k.left)/k.width*VW/view.z+view.ox,(e.clientY-k.top)/k.height*VH/view.z+view.oy]};
const tokVis=p=>!(p.only&&!isGM()&&(!P[sel]||P[sel].n!==p.only))&&(p===P[sel]||gm||!tableState.fog_enabled||ctxSees(p.x,p.y));
const poiVis=q=>q.sc===cur&&(isGM()||(!q.hidden&&(!tableState.fog_enabled||gm||ctxSees(q.x,q.y))));
const doorVis=o=>isGM()||gm||!tableState.fog_enabled||ctxSees(o.x,o.y);
cv.onpointerdown=e=>{if(e.button>0||!USER.role||!$('gm-offline-lock').hidden)return;const[x,y]=wp(e);
if(isGM()&&poiAddMode){
  poiAddMode=false;$('poi-add-mode').setAttribute('aria-pressed','false');cv.style.cursor='';
  const title=prompt('Nome curto do ponto (?):','Ponto de Interesse');
  if(title){
    const gmNote=prompt('Nota secreta para o Mestre (o que responder na call):','')||'';
    const np={id:'poi-'+Date.now(),sc:cur,x:Math.round(x),y:Math.round(y),title:title.trim(),gmNote:gmNote.trim(),hidden:false};
    tableState.pois=[...(tableState.pois||[]),np];
    renderPoisList();saveTableState({pois:tableState.pois});toast('Ponto (?) adicionado.');
  }
  return;
}
if(e.shiftKey){sendPing(x,y);return}
const vis=p=>!(p.only&&!isGM()&&(!P[sel]||P[sel].n!==p.only));
const i=(sel>=0&&P[sel]&&vis(P[sel])&&canControl(P[sel])&&Math.hypot(P[sel].x-x,P[sel].y-y)<tokenRad(P[sel])+6)?sel:P.findIndex(p=>vis(p)&&canControl(p)&&Math.hypot(p.x-x,p.y-y)<tokenRad(p)+6);
if(i>=0){if(i!==sel){sel=i;ui()}const t=P[i];t.goal=null;t.path=null;drg={t,x,y};hoverToken=t;try{cv.setPointerCapture(e.pointerId)}catch(_){}}
else{
  const poi=(tableState.pois||[]).find(q=>poiVis(q)&&Math.hypot(q.x-x,q.y-y)<22);
  if(poi){
    if(isGM()){toast(`${poi.title}: ${poi.gmNote||'Sem nota'}`);$('info').textContent=`❓ ${poi.title}: ${poi.gmNote||'Sem nota'}`}
    else{sendPing(poi.x,poi.y);toast('Ponto (?) marcado no mapa — pergunte ao Mestre em call!')}
  }else{
    const o=(PT[cur]||[]).find(o=>canLock(cur,o.to)&&doorVis(o)&&Math.hypot(o.x-x,o.y-y)<28);
    if(o){if(isGM()&&gm)toggleLock(cur,o.to);else inspectDoor(o)}
    else if(!poke(x,y)){pan={px:e.clientX,py:e.clientY,x:view.ox+VW/view.z/2,y:view.oy+VH/view.z/2};try{cv.setPointerCapture(e.pointerId)}catch(_){}}
  }
}cv.focus({preventScroll:true})};
cv.onpointermove=e=>{if(pan){hoverToken=null;hoverPoi=null;hoverDoor=null;cv.style.cursor='grabbing';const k=VW/cv.getBoundingClientRect().width/view.z;cam={x:pan.x-(e.clientX-pan.px)*k,y:pan.y-(e.clientY-pan.py)*k};dirty=true}else if(drg){const[x,y]=wp(e);drg.x=x;drg.y=y;hoverToken=drg.t;hoverPoi=null;hoverDoor=null;cv.style.cursor='grabbing'}else if(USER.role&&view){const[x,y]=wp(e);if(isGM()&&poiAddMode){cv.style.cursor='crosshair';return}hoverToken=(sel>=0&&P[sel]&&tokVis(P[sel])&&Math.hypot(P[sel].x-x,P[sel].y-y)<tokenRad(P[sel])+6)?P[sel]:[...P].reverse().find(p=>tokVis(p)&&Math.hypot(p.x-x,p.y-y)<tokenRad(p)+6)||null;hoverPoi=hoverToken?null:((tableState.pois||[]).find(q=>poiVis(q)&&Math.hypot(q.x-x,q.y-y)<22)||null);hoverDoor=(hoverToken||hoverPoi)?null:((PT[cur]||[]).find(o=>canLock(cur,o.to)&&doorVis(o)&&Math.hypot(o.x-x,o.y-y)<28)||null);cv.style.cursor=hoverToken?(canControl(hoverToken)?'grab':'pointer'):hoverPoi?'help':hoverDoor?'pointer':''}};
cv.onpointerleave=()=>{hoverToken=null;hoverPoi=null;hoverDoor=null;cv.style.cursor=''};
const okAt=(x,y)=>x>18&&x<WW-18&&y>18&&y<HH-18&&!inside(x,y);
cv.onpointerup=()=>{pan=null;if(!drg)return;const d=drg;drg=null;const[tx,ty]=snap(d.x,d.y);if(Math.hypot(tx-d.t.x,ty-d.t.y)>6&&okAt(tx,ty)){const w=findPath(d.t,tx,ty);if(w){d.t.goal=w.shift();d.t.path=w;markLocalMove(d.t)}}else if(Math.hypot(tx-d.t.x,ty-d.t.y)<=6){const o=(PT[cur]||[]).find(o=>Math.hypot(o.x-d.t.x,o.y-d.t.y)<45);if(o)askDoor(d.t,o)}};
cv.onpointercancel=()=>{pan=null;drg=null};
function dragOv(){if(!drg)return;const t=drg.t,[tx,ty]=snap(drg.x,drg.y);if(Math.hypot(tx-t.x,ty-t.y)<6)return;const key=(tx/CS|0)+','+(ty/CS|0);if(drg.key!==key){drg.key=key;drg.w=okAt(tx,ty)?findPath(t,tx,ty):null}
const way=drg.w,bad=!way,col=bad?'#e0523a':'#ffd36b',pts=[[t.x,t.y],...(way?way.slice(0,-1):[]),[tx,ty]];let len=0;for(let i=1;i<pts.length;i++)len+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);const m=len/MT;
g.save();g.setLineDash([10,8]);g.lineWidth=3;g.strokeStyle=col;g.beginPath();pts.forEach((q,i)=>i?g.lineTo(...q):g.moveTo(...q));g.stroke();g.setLineDash([]);
const Q=tokenRad(t);
if(t.img&&t.img.complete!==false){g.globalAlpha=.55;if(t.k){g.save();g.beginPath();g.arc(tx,ty,Q,0,TAU);g.clip();g.drawImage(t.img,tx-Q,ty-Q,Q*2,Q*2);g.restore()}else{drawTokenImg(g,t.img,tx,ty,Q*2)}g.globalAlpha=1}
else{g.beginPath();g.arc(tx,ty,Q,0,TAU);g.stroke()}
const txt=bad?'Sem caminho':m.toFixed(1).replace('.',',')+' m'+' · '+Math.round(m/1.5)+' quadrados';g.font="italic 20px 'IM Fell English',Georgia,serif";g.textAlign='center';const w=g.measureText(txt).width+20,mx=(t.x+tx)/2,my=(t.y+ty)/2-26;g.fillStyle='rgba(20,14,8,.9)';g.fillRect(mx-w/2,my-18,w,28);g.lineWidth=1.5;g.strokeStyle=col;g.strokeRect(mx-w/2,my-18,w,28);g.fillStyle=col;g.fillText(txt,mx,my+3);g.restore()}
const DC={4:'#3f6f8a',6:'#8a3a2c',8:'#4f7a3a',10:'#6f4f8a',12:'#a8803a',20:'#7a2e34',100:'#55565e'},ng=(k,a=-Math.PI/2)=>Array.from({length:k},(_,i)=>[Math.cos(a+i/k*TAU),Math.sin(a+i/k*TAU)]);
const DS={4:[[0,-1.05],[.95,.75],[-.95,.75]],6:[[-.8,-.8],[.8,-.8],[.8,.8],[-.8,.8]],8:[[0,-1.1],[.78,0],[0,1.1],[-.78,0]],10:[[0,-1.1],[.88,-.15],[0,1.05],[-.88,-.15]],12:ng(5),20:ng(6,0),100:ng(10)};
let DICE=[],DR=null;
function drawDie(n,x,y,R,rot,sq,txt,dim){const p=DS[n];g.save();g.translate(x,y);g.rotate(rot);g.scale(1,sq);g.globalAlpha*=dim;
const path=()=>{g.beginPath();p.forEach(([a,b],i)=>i?g.lineTo(a*R,b*R):g.moveTo(a*R,b*R));g.closePath()};
path();g.fillStyle=DC[n];g.fill();const gr=g.createLinearGradient(-R,-R,R,R);gr.addColorStop(0,'rgba(255,255,255,.32)');gr.addColorStop(1,'rgba(0,0,0,.3)');path();g.fillStyle=gr;g.fill();
g.lineJoin='round';g.lineWidth=3;g.strokeStyle='#1b130b';path();g.stroke();
g.lineWidth=1.4;g.strokeStyle='rgba(255,255,255,.28)';g.beginPath();
if(n===20){[[0,2],[2,4],[4,0]].forEach(([a,b])=>{g.moveTo(p[a][0]*R,p[a][1]*R);g.lineTo(p[b][0]*R,p[b][1]*R)})}
else if(n===12){const q=ng(5,-Math.PI/2+Math.PI/5).map(([a,b])=>[a*R*.5,b*R*.5]);q.forEach(([a,b],i)=>{const[c,d]=q[(i+1)%5];g.moveTo(a,b);g.lineTo(c,d);g.moveTo(a,b);g.lineTo(p[i][0]*R,p[i][1]*R);g.moveTo(a,b);g.lineTo(p[(i+1)%5][0]*R,p[(i+1)%5][1]*R)})}
else if(n===8){g.moveTo(0,-R*1.1);g.lineTo(0,R*1.1);g.moveTo(-R*.78,0);g.lineTo(R*.78,0)}
else if(n===6)g.rect(-R*.45,-R*.45,R*.9,R*.9);
else if(n===4||n===10)p.forEach(([a,b])=>{g.moveTo(0,0);g.lineTo(a*R,b*R)});
else g.arc(0,0,R*.62,0,TAU);
g.stroke();const L=String(txt).length;g.font=`bold ${Math.round(R*(L>2?.46:L>1?.6:.78))}px Georgia,serif`;g.textAlign='center';g.textBaseline='middle';g.lineWidth=4;g.strokeStyle='rgba(15,10,5,.85)';g.fillStyle='#f6ead0';const oy=n===4?R*.22:0;g.strokeText(txt,0,oy);g.fillText(txt,0,oy);g.restore()}
function clack(v){if(!AX||!SO||AX.state!=='running')return;const o=AX.createGain(),t=AX.currentTime;o.gain.value=v*.65;o.connect(SM);burst(o,t,.045,1.1,1400+Math.random()*500,1.4);tone(o,'triangle',520+Math.random()*220,t,.06,.3,240);setTimeout(()=>o.disconnect(),400)}
function playDiceAnim(row){const rs=row.results,keep=row.keep_mask,n=row.die_sides,cnt=rs.length,rows=Math.ceil(cnt/5),R=cnt>5?36:44,gap=cnt>5?110:130,rd=a=>Math.random()*a-a/2,cx=VW/2,cy=VH/2;
DICE=rs.map((v,i)=>{const r0=Math.min(cnt-Math.floor(i/5)*5,5),tx=cx+((i%5)-(r0-1)/2)*gap+rd(20),ty=cy+(Math.floor(i/5)-(rows-1)/2)*gap+rd(20);return{n,res:v,keep:keep[i],i,tx,ty,x0:tx+rd(500),y0:-100,lx:tx+(Math.random()<.5?-1:1)*(80+Math.random()*100),delay:i*.1,spin:(Math.random()<.5?-1:1)*(9+Math.random()*6),k:0,R}});
const prefix=row.is_secret?'🔒 ':'';DR={t0:performance.now(),text:`${prefix}${row.roller_name}: ${row.expr} = ${row.total}`,crit:row.crit||'',settle:cnt*.1+1.75,hold:cnt*.1+4.9,x:cx,y:cy+(rows-1)*gap/2+R+78}}
function appendRollHistory(row,prepend=true){if(row.is_secret&&!isGM())return;const li=document.createElement('li');if(row.is_secret)li.className='sec';const badge=row.is_secret?'🔒 [Só Mestre] ':'';li.textContent=`${badge}${row.roller_name}: ${row.expr} = ${row.total} (${row.results.join(', ')})`+(row.crit?' · '+row.crit:'');const h=$('dh');if(prepend){h.prepend(li);while(h.children.length>25)h.lastChild.remove()}else h.append(li)}
async function rollDice(n,q,mod,mode,customLabel){const cnt=mode?2:q,rs=Array.from({length:cnt},()=>1+Math.floor(Math.random()*n));let keep=rs.map(()=>true);if(mode){const k=mode==='adv'?(rs[0]>=rs[1]?0:1):(rs[0]<=rs[1]?0:1);keep=rs.map((_,i)=>i===k)}
const total=rs.reduce((a,v,i)=>a+(keep[i]?v:0),0)+mod,kept=rs.filter((_,i)=>keep[i]),expr=(mode?'d20 ('+(mode==='adv'?'vantagem':'desvantagem')+')':cnt+'d'+n)+(mod?(mod>0?'+':'')+mod:''),crit=n===20&&(cnt===1||mode)?(kept[0]===20?'Crítico!':kept[0]===1?'Falha crítica!':''):'';
const isSecret=$('dsec').getAttribute('aria-pressed')==='true';
const rollerName=customLabel||((isGM()&&P[sel])?`${USER.name} (${P[sel].n})`:(USER.name||'Jogador'));
const rowId=(crypto.randomUUID?crypto.randomUUID():'r-'+Date.now()+'-'+Math.random().toString(36).slice(2));
const row={id:rowId,roller_name:rollerName,roller_role:USER.role||'player',die_sides:n,quantity:cnt,modifier:mod,mode:mode||null,results:rs,keep_mask:keep,total,expr,crit,is_secret:isSecret};
seenRolls.add(rowId);
if(!isSecret||isGM()){playDiceAnim(row);appendRollHistory(row,true)}else{toast('Rolagem oculta enviada apenas para o Mestre.')}
if(supa){const{error}=await supa.from('rpg_dice_rolls').insert(row);if(error)console.error('Erro ao salvar dado:',error)}
if(matchMedia('(max-width:700px)').matches){$('pr').hidden=true;document.querySelector('[data-p=pr]').setAttribute('aria-expanded','false')}}
function diceOv(){if(!DR)return;const el=(performance.now()-DR.t0)/1000,fade=el>DR.hold?1-(el-DR.hold)/.6:1;if(fade<=0){DR=null;DICE=[];return}
const F=.5,RL=1.25,TH=[F,F+RL/3,F+RL*2/3,F+RL];g.save();g.setTransform(1,0,0,1,0,0);g.globalAlpha=fade;
for(const d of DICE){const T=el-d.delay;if(T<0)continue;let x,y,h=0;if(T<F){const p=T/F;x=d.x0+(d.lx-d.x0)*p;y=d.y0+(d.ty-d.y0)*p*p}else{const u=Math.min(1,(T-F)/RL),e=1-(1-u)**3;x=d.lx+(d.tx-d.lx)*e;y=d.ty;h=46*Math.abs(Math.sin(u*Math.PI*3))*(1-u)**1.6}
while(d.k<4&&T>=TH[d.k]){clack(d.k?.6/d.k:1);d.k++}
const pr=Math.min(1,T/(F+RL)),fin=pr>=1,rot=d.spin*(1-pr)**1.5,sq=1-(1-(.62+.38*Math.abs(Math.cos(T*13))))*(1-pr),val=fin?d.res:1+((T*12|0)*97+d.i*31)%d.n,air=Math.min(1,(Math.max(0,d.ty-y)+h)/420),sw=d.R*(1.05-air*.5);
g.fillStyle=`rgba(0,0,0,${.38-air*.2})`;g.beginPath();g.ellipse(x+6,d.ty+d.R*.8,sw,sw*.38,0,0,TAU);g.fill();
drawDie(d.n,x,y-h,d.R,rot,sq,val,fin&&!d.keep?.4:1);
if(fin&&d.keep){const k=.5+.5*Math.sin(el*5);g.strokeStyle=`rgba(255,215,110,${.35+.35*k})`;g.lineWidth=3;g.beginPath();g.arc(x,y,d.R*1.25,0,TAU);g.stroke()}}
if(el>DR.settle){const s=Math.min(1,(el-DR.settle)/.25),t=DR.text+(DR.crit?'  '+DR.crit:''),col=DR.crit==='Crítico!'?'#ffd36b':DR.crit?'#e0523a':'#f6ead0';g.translate(DR.x||VW/2,DR.y);g.scale(.8+.2*s,.8+.2*s);g.font="bold 32px 'IM Fell English',Georgia,serif";g.textAlign='center';g.textBaseline='middle';const w=g.measureText(t).width+40;g.fillStyle='rgba(20,14,8,.92)';g.fillRect(-w/2,-26,w,52);g.strokeStyle=col;g.lineWidth=2;g.strokeRect(-w/2,-26,w,52);g.fillStyle=col;g.fillText(t,0,2)}
g.restore()}
const dq=()=>Math.max(1,Math.min(10,Math.round(+$('dq').value)||1)),dm=()=>Math.round(+$('dm').value)||0;
document.querySelectorAll('#dd button').forEach(b=>b.onclick=()=>rollDice(+b.dataset.d,dq(),dm()));$('dadv').onclick=()=>rollDice(20,2,dm(),'adv');$('ddis').onclick=()=>rollDice(20,2,dm(),'dis');
$('dpub').onclick=()=>{$('dpub').setAttribute('aria-pressed','true');$('dsec').setAttribute('aria-pressed','false')};
$('dsec').onclick=()=>{$('dsec').setAttribute('aria-pressed','true');$('dpub').setAttribute('aria-pressed','false')};
const keys={};const K={arrowup:[0,-1],w:[0,-1],arrowdown:[0,1],s:[0,1],arrowleft:[-1,0],a:[-1,0],arrowright:[1,0],d:[1,0]};
addEventListener('keydown',e=>{if(!USER.role||!$('gm-offline-lock').hidden||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;const k=e.key.toLowerCase();if(K[k]&&P[sel]&&canControl(P[sel])){keys[k]=1;P[sel].goal=null;P[sel].path=null;e.preventDefault()}});
addEventListener('keyup',e=>{const k=e.key.toLowerCase();if(keys[k]){delete keys[k];if(!Object.keys(keys).length&&P[sel]&&canControl(P[sel]))flushTokenPos(P[sel])}});
addEventListener('blur',()=>{for(const k in keys)delete keys[k]});
addEventListener('pagehide',()=>{if(isGM()&&supaChannel){try{supaChannel.untrack()}catch(_){}}});
const still=matchMedia('(prefers-reduced-motion: reduce)').matches,rnd=(a,b)=>a+Math.random()*(b-a);
let T=0,gust=0;
function leaf(g,x,y,a,s,c){const dx=Math.cos(a)*s,dy=Math.sin(a)*s;g.fillStyle=c;g.beginPath();g.moveTo(x-dx,y-dy);g.quadraticCurveTo(x-dy*.8,y+dx*.8,x+dx,y+dy);g.quadraticCurveTo(x+dy*.8,y-dx*.8,x-dx,y-dy);g.fill()}
const tufts=crowns.flatMap(([x,y,s])=>Array.from({length:9},()=>{const a=rnd(0,TAU),d=rnd(.25,.95)*s;return[x+Math.cos(a)*d,y+Math.sin(a)*d,rnd(0,TAU),rnd(4,7),`hsl(${rnd(75,105)},32%,${rnd(24,42)}%)`]}));
const strands=Array.from({length:150},()=>{const a=rnd(0,TAU),d=rnd(45,115),x=215+Math.cos(a)*d,y=165+Math.sin(a)*d*.85;return[x,y,Math.cos(a)*18,rnd(20,42),rnd(0,TAU),`hsla(${rnd(65,95)},36%,${rnd(30,55)}%,.85)`]});
const falling=Array.from({length:110},()=>({x:rnd(0,W),y:rnd(0,H),a:rnd(0,TAU),s:rnd(3,6),c:['#7d8a3c','#a8842f','#8a5a28','#5f7430'][Math.random()*4|0]}));
const flow=Array.from({length:130},()=>({t:rnd(0,river.length-1),o:rnd(-42,42),v:rnd(.002,.006)}));
function nature(g){const v={ox:view.ox/VS,oy:view.oy/VS,z:view.z*VS},seen=(x,y)=>x>v.ox-50&&y>v.oy-50&&x<v.ox+VW/v.z+50&&y<v.oy+VH/v.z+50;
g.lineWidth=1.4;g.strokeStyle='rgba(175,205,198,.45)';g.beginPath();for(const w of flow){const k=w.t|0,u=w.t-k,[x,y]=river[k],[c,d]=river[k+1],px=x+(c-x)*u+w.o,py=y+(d-y)*u;if(px<1050||px>1220||py<466||py>538){g.moveTo(px,py);g.lineTo(px+(c-x)*.09,py+(d-y)*.09)}}g.stroke();
for(const[x,y,a,s,c]of tufts)if(seen(x,y)){const k=Math.sin(T*2.4+x*.03+y*.02);leaf(g,x+gust*3*k+gust*2,y+gust*k,a+gust*k*.5,s,c)}
g.lineWidth=1.6;if(seen(215,165)||seen(120,165)||seen(310,165)){for(const[x,y,dx,len,ph,c]of strands){const k=gust*9+Math.sin(T*1.6+ph)*4,ex=x+dx+k,ey=y+len;g.strokeStyle=c;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+dx+k*.3,y+len*.3,ex,ey);g.stroke();leaf(g,ex,ey,1.2+k*.03,5,c)}}
for(const l of falling)if(seen(l.x,l.y))leaf(g,l.x,l.y,l.a,l.s,l.c)}
const SOUND={galinha:'có, có!',gato:'miau',cachorro:'au au!',coelho:'!',cervo:'(fareja o ar)',corvo:'cróó!'};
const beasts=[['galinha',330,480],['galinha',355,505],['galinha',300,500],['galinha',320,770],['gato',545,385],['gato',330,690],['cachorro',760,610],['cachorro',1190,830],['coelho',420,330],['coelho',160,420],['coelho',700,940],['cervo',110,940],['cervo',1500,300],['corvo',640,600],['corvo',665,620],['corvo',370,230],['corvo',1240,900]].map(([k,x,y])=>[k,x*VS,y*VS]).map(([k,x,y])=>({k,x,y,hx:x,hy:y,tx:x,ty:y,a:rnd(0,TAU),alt:0,air:0,say:'',st:0,mv:0}));
for(const q of beasts){for(let i=0;i<30&&inside(q.x,q.y);i++)q.y+=30;q.hy=q.ty=q.y}
function say(q,t){q.say=t;q.st=100}
function tick(){if(!still){T+=.016;gust=.55+.45*Math.sin(T*.6)+.35*Math.sin(T*1.7);for(const l of falling){l.x+=.3+gust*1.3;l.y+=.25+Math.sin(T*3+l.s*9)*.5;l.a+=.02+gust*.04;if(l.x>W||l.y>H){const c=crowns[Math.random()*crowns.length|0];l.x=c[0];l.y=c[1]}}for(const w of flow)w.t=(w.t+w.v)%(river.length-1)}
for(const q of cur==='v'?beasts:[]){let near=P[0],d=1e9;if(!P.length){near={x:-9999,y:-9999,n:''}}else for(const p of P){const e=Math.hypot(p.x-q.x,p.y-q.y);if(e<d){d=e;near=p}}
let sp=0;const friend=near.n==='Faelar'&&d<130||q.k==='cachorro'&&d<120,fear={galinha:60,gato:65,coelho:95,cervo:140,corvo:75}[q.k]||0;
if(q.st)q.st--;
if(q.air){q.air--;q.alt=Math.min(40,q.alt+2);q.tx=q.x+Math.cos(q.a)*40;q.ty=q.y+Math.sin(q.a)*40;sp=3.5;if(!q.air){q.tx=q.hx;q.ty=q.hy}}
else if(friend){if(d>42){q.tx=near.x;q.ty=near.y;sp=1.6}else turn(q,Math.atan2(near.y-q.y,near.x-q.x));if(!q.st&&Math.random()<.01)say(q,q.k==='cachorro'?'au!':'..')}
else if(d<fear){const a=Math.atan2(q.y-near.y,q.x-near.x);if(q.k==='corvo'){q.air=110;q.a=a;say(q,'cróó!')}else{q.tx=q.x+Math.cos(a)*60;q.ty=q.y+Math.sin(a)*60;sp=q.k==='cervo'||q.k==='coelho'?4:2.6;if(q.k==='galinha'&&!q.st)say(q,'có!')}}
else{if(q.alt>0){q.alt--;q.tx=q.hx;q.ty=q.hy;sp=3}else{if(Math.random()<.006){q.tx=q.hx+rnd(-60,60);q.ty=q.hy+rnd(-60,60)}sp=.6}}
const dx=q.tx-q.x,dy=q.ty-q.y,l=Math.hypot(dx,dy);q.mv=0;if(l>3&&sp){const k=Math.min(sp,l)/l;for(const[u,v]of[[dx*k,dy*k],[dx*k,0],[0,dy*k]]){const x=q.x+u,y=q.y+v;if(Math.hypot(u,v)>.3&&(q.alt>0||inside(q.x,q.y)||!inside(x,y))&&x>10&&y>10&&x<WW-10&&y<HH-10){q.x=x;q.y=y;q.mv=sp;turn(q,Math.atan2(v,u));break}}if(!q.mv){q.tx=q.x;q.ty=q.y}}}}
function turn(q,a){const d=Math.atan2(Math.sin(a-q.a),Math.cos(a-q.a));q.a=(q.a||0)+Math.max(-.18,Math.min(.18,d))}
function oval(g,x,y,rx,ry,c){g.fillStyle=c;g.strokeStyle='#1d130a';g.lineWidth=1.2;g.beginPath();for(let i=0;i<=14;i++){const a=i/14*TAU,j=1+.09*Math.sin(i*5),px=x+Math.cos(a)*rx*j,py=y+Math.sin(a)*ry*j;i?g.lineTo(px,py):g.moveTo(px,py)}g.fill();g.stroke()}
const LOOK={galinha:['#e6dcc4',8,6],gato:['#4a4540',10,5],cachorro:['#8c5f34',14,7],coelho:['#b9a88c',8,6],cervo:['#9a6b3c',18,8],corvo:['#17181f',8,4]};
function fauna(g){for(const q of beasts){const[c,rx,ry]=LOOK[q.k],step=q.mv?Math.sin(T*18):0;g.fillStyle='rgba(8,8,14,.35)';g.beginPath();g.ellipse(q.x+4+q.alt,q.y+6+q.alt,rx,ry*.8,0,0,TAU);g.fill();g.save();g.translate(q.x,q.y-q.alt*.4);g.rotate(q.a);
if(q.alt>0){const w=10+Math.sin(T*25)*8;leaf(g,-2,-w,1.3,w,c);leaf(g,-2,w,-1.3,w,c)}
if(q.k!=='corvo'&&q.k!=='galinha'){const wag=Math.sin(T*(q.k==='cachorro'?14:3))*5;g.strokeStyle=c;g.lineWidth=q.k==='coelho'?5:3;g.beginPath();g.moveTo(-rx,0);g.quadraticCurveTo(-rx-6,wag,-rx-(q.k==='gato'?12:6),-wag);g.stroke()}
oval(g,0,0,rx,ry,c);oval(g,rx*.95+step,0,ry*.7,ry*.65,c);
if(q.k==='galinha'){leaf(g,rx+1,0,0,4,'#b4342a');leaf(g,rx+7,0,0,3,'#d99a2b')}else if(q.k==='corvo')leaf(g,rx+6,0,0,4,'#8a7c4a');else{const e=q.k==='coelho'?8:4;leaf(g,rx-1,-ry*.7,-2.4,e,c);leaf(g,rx-1,ry*.7,2.4,e,c)}
if(q.k==='cervo'){g.strokeStyle='#e0cda5';g.lineWidth=1.8;g.beginPath();for(const s of[-1,1]){g.moveTo(rx+2,s*4);g.lineTo(rx+6,s*13);g.lineTo(rx+13,s*16);g.moveTo(rx+6,s*13);g.lineTo(rx+3,s*19)}g.stroke()}
g.restore();if(q.st){g.font="19px 'IM Fell English',Georgia,serif";g.textAlign='center';g.lineWidth=4;g.strokeStyle='#eadcb6';g.strokeText(q.say,q.x,q.y-20-q.alt);g.fillStyle='#24180b';g.fillText(q.say,q.x,q.y-20-q.alt)}}}
function poke(x,y){const q=cur!=='v'?0:beasts.find(q=>Math.hypot(q.x-x,q.y-q.alt*.4-y)<22&&(gm||ctxSees(q.x,q.y)));if(!q)return false;say(q,SOUND[q.k]);if(q.k==='corvo'){q.air=110;q.a=rnd(0,TAU)}else if(q.k!=='cachorro'){q.tx=q.x+rnd(-70,70);q.ty=q.y+rnd(-70,70)}return true}
function ctxSees(x,y){
  if(!sight)return true;
  if(!pointInPoly(x,y,sight))return false;
  const me=(sel>=0&&P[sel])?P[sel]:null,mx=me?me.x:(cur==='v'?650*VS:WW/2),my=me?me.y:(cur==='v'?610*VS:HH/2),d=Math.hypot(x-mx,y-my);
  if(d<55||(me&&me.dv&&d<18*MT+25))return true;
  for(const l of lit)if(Math.hypot(x-l.x,y-l.y)<(l.r||125)&&pointInPoly(x,y,l.p))return true;
  for(const p of P)if(p.torch&&Math.hypot(x-p.x,y-p.y)<120&&pointInPoly(x,y,getTorchLos(p)))return true;
  return false;
}
const CS=16,GC=new WeakMap;
function findPath(t,tx,ty){const cw=Math.ceil(WW/CS),n=cw*Math.ceil(HH/CS);let gr=GC.get(solids);if(!gr)GC.set(solids,gr=new Int8Array(n));
const cell=(x,y)=>(y/CS|0)*cw+(x/CS|0),pos=i=>[(i%cw+.5)*CS,((i/cw|0)+.5)*CS],a=cell(t.x,t.y),z=cell(tx,ty),
ps=(PT[cur]||[]).filter(o=>Math.hypot(o.x-tx,o.y-ty)>30&&Math.hypot(o.x-t.x,o.y-t.y)>30),near=(x,y)=>ps.some(o=>Math.hypot(o.x-x,o.y-y)<30),
free=(x,y)=>x>18&&x<WW-18&&y>18&&y<HH-18&&!near(x,y),ok=i=>{if(i===z)return true;const[x,y]=pos(i);if(!free(x,y))return false;if(!gr[i])gr[i]=inside(x,y)?2:1;return gr[i]===1},
line=(p,q)=>{const d=Math.hypot(q[0]-p[0],q[1]-p[1]);for(let k=4;k<d;k+=4){const x=p[0]+(q[0]-p[0])*k/d,y=p[1]+(q[1]-p[1])*k/d;if(inside(x,y)||near(x,y))return false}return true};
if(line([t.x,t.y],[tx,ty]))return[[tx,ty]];
const G=new Float32Array(n).fill(Infinity),from=new Int32Array(n),done=new Uint8Array(n),H=[],h=i=>{const dx=Math.abs(i%cw-z%cw),dy=Math.abs((i/cw|0)-(z/cw|0));return Math.max(dx,dy)+.414*Math.min(dx,dy)},
push=(f,i)=>{let k=H.push([f,i])-1;while(k){const m=k-1>>1;if(H[m][0]<=f)break;H[k]=H[m];k=m}H[k]=[f,i]},
pop=()=>{const top=H[0],l=H.pop();if(H.length){let k=0;for(;;){let c=2*k+1;if(c>=H.length)break;if(c+1<H.length&&H[c+1][0]<H[c][0])c++;if(H[c][0]>=l[0])break;H[k]=H[c];k=c}H[k]=l}return top[1]};
G[a]=0;push(h(a),a);
while(H.length){const i=pop();if(i===z)break;if(done[i])continue;done[i]=1;const x=i%cw;
for(const[u,v]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const j=i+u+v*cw;if(x+u<0||x+u>=cw||j<0||j>=n||done[j]||!ok(j)||(u&&v&&(!ok(i+u)||!ok(i+v*cw))))continue;const g1=G[i]+(u&&v?1.414:1);if(g1<G[j]){G[j]=g1;from[j]=i;push(g1+h(j),j)}}}
if(G[z]===Infinity)return null;
const pts=[[tx,ty]];for(let i=from[z];i!==a&&z!==a;i=from[i])pts.unshift(pos(i));
const out=[];let cur0=[t.x,t.y],k=0;while(k<pts.length){let m=pts.length-1;while(m>k&&!line(cur0,pts[m]))m--;cur0=pts[m];out.push(cur0);k=m+1}return out}
function loop(){const p=(sel>=0&&P[sel])?P[sel]:null;
if(USER.role&&$('gm-offline-lock').hidden&&!dlg.open){
  if(p&&canControl(p)){
    let moved=false;
    for(const k in keys)if(move(p,K[k][0]*5.2,K[k][1]*5.2))moved=true;
    if(moved)queueMoveSync(p);
  }
  for(const q of P){
    if(q.goal&&canControl(q)){
      const dx=q.goal[0]-q.x,dy=q.goal[1]-q.y,d=Math.hypot(dx,dy);
      if(d<7){q.goal=(q.path&&q.path.shift())||null;if(q.goal)queueMoveSync(q);else flushTokenPos(q)}
      else if(!move(q,dx/d*Math.min(7,d),dy/d*Math.min(7,d))){q.goal=null;q.path=null;flushTokenPos(q)}
      else queueMoveSync(q);
    }else if(q.rx!=null&&!isLocalMoving(q)){
      const dx=q.rx-q.x,dy=q.ry-q.y;
      if(Math.hypot(dx,dy)<1.2){q.x=q.rx;q.y=q.ry;q.rx=q.ry=null}
      else{q.x+=dx*.38;q.y+=dy*.38}
      dirty=true;
    }
  }
  if(p&&canControl(p))door(p);
}
tick();sndTick();const s=seed;draw();seed=s;dirty=false;requestAnimationFrame(loop)}
const MUS={v:'festa',taverna:'taverna',santuario:'santuario',serraria:'serraria',tome:'casa',posto:'festa',moinho:'moinho',porao:'corvin',clareira:'trilha',capela:'santuario',cemiterio:'trilha',estabulo:'festa'},AUD={};
let started=false,mon=true,mvol=.45,mnow=null,mover='';
const mwant=()=>{const m0=tableState.music_override||mover;return m0==='off'?null:m0||MUS[cur]};
function fade(a,to,done){clearInterval(a.fi);a.fi=setInterval(()=>{const d=to-a.volume;if(Math.abs(d)<.03){a.volume=to;clearInterval(a.fi);done&&done()}else a.volume=Math.max(0,Math.min(1,a.volume+Math.sign(d)*.03))},60)}
function syncMus(){const k=started&&mon?mwant():null;if(k===mnow)return;const ok=mnow,old=ok&&AUD[ok];mnow=k;if(old)fade(old,0,()=>{if(mnow!==ok)old.pause()});if(k&&TRK[k]){const a=AUD[k]||(AUD[k]=Object.assign(new Audio(TRK[k]),{loop:true,volume:0}));const pr=a.play();if(pr&&pr.catch)pr.catch(()=>{});fade(a,mvol)}}
const kick=()=>{if(!USER.role)return;if(!started){started=true;ensureTracksLoaded();syncMus()}if(!AX&&ax())sndScene();if(AX&&AX.state==='suspended')AX.resume()};addEventListener('pointerdown',kick);addEventListener('keydown',kick);
$('mon').onclick=()=>{started=true;mon=!mon;$('mon').setAttribute('aria-pressed',mon);syncMus()};
$('mus').onchange=()=>{mover=$('mus').value==='auto'?'':$('mus').value;started=true;syncMus()};
$('son').onclick=()=>{SO=!SO;$('son').setAttribute('aria-pressed',SO);if(SM)SM.gain.value=SO?SV:0};$('fxv').oninput=()=>{SV=$('fxv').value/100;if(SM&&SO)SM.gain.value=SV};
$('vol').oninput=()=>{mvol=$('vol').value/100;if(mnow&&AUD[mnow]){clearInterval(AUD[mnow].fi);AUD[mnow].volume=mvol}};
let AX=null,SM=null,ML=null,NZ=null,SV=.6,SO=true,SRC=[];
function ax(){if(AX)return AX;try{AX=new(window.AudioContext||window.webkitAudioContext)();SM=AX.createGain();SM.gain.value=SO?SV:0;ML=fl('lowpass',2800,.7);SM.connect(ML);ML.connect(AX.destination);NZ=AX.createBuffer(1,AX.sampleRate*3,AX.sampleRate);const d=NZ.getChannelData(0);let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;for(let i=0;i<d.length;i++){const w=Math.random()*2-1;b0=.99886*b0+w*.0555179;b1=.99332*b1+w*.0750759;b2=.969*b2+w*.153852;b3=.8665*b3+w*.3104856;b4=.55*b4+w*.5329522;b5=-.7616*b5-w*.016898;d[i]=(b0+b1+b2+b3+b4+b5+b6+w*.5362)*.14;b6=w*.115926}}catch(e){AX=null}return AX}
const nz=()=>{const s=AX.createBufferSource();s.buffer=NZ;s.loop=true;s.start(0,Math.random()*2.5);return s},
lf=(p,f,d)=>{const o=AX.createOscillator(),y=AX.createGain();o.frequency.value=f;y.gain.value=d;o.connect(y);y.connect(p);o.start();return o},
fl=(t,f,q)=>{const b=AX.createBiquadFilter();b.type=t;b.frequency.value=f;if(q)b.Q.value=q;return b};
const CT={
wind:()=>{const n=nz(),b=fl('lowpass',340,.6),a=AX.createGain();a.gain.value=.34;n.connect(b);b.connect(a);return[a,[n,lf(b.frequency,.09,130),lf(a.gain,.17,.1)]]},
water:()=>{const n=nz(),b1=fl('bandpass',420,.7),b2=fl('bandpass',980,1.1),lp=fl('lowpass',1700),a=AX.createGain();a.gain.value=.32;n.connect(b1);n.connect(b2);b1.connect(lp);b2.connect(lp);lp.connect(a);return[a,[n,lf(b1.frequency,.23,110),lf(b2.frequency,.37,220)]]},
murmur:()=>{const n=nz(),b1=fl('bandpass',280,1.1),b2=fl('bandpass',540,1.3),a=AX.createGain();a.gain.value=.25;n.connect(b1);n.connect(b2);b1.connect(a);b2.connect(a);return[a,[n,lf(a.gain,.19,.08),lf(b2.frequency,.31,90)]]},
fire:()=>{const n=nz(),b=fl('lowpass',320),a=AX.createGain();a.gain.value=.36;n.connect(b);b.connect(a);return[a,[n,lf(b.frequency,.41,90)]]},
hum:()=>{const o1=AX.createOscillator(),o2=AX.createOscillator(),lp=fl('lowpass',210),y=AX.createGain();o1.frequency.value=82;o2.frequency.value=123;y.gain.value=.16;o1.connect(lp);o2.connect(lp);lp.connect(y);o1.start();o2.start();return[y,[o1,o2,lf(y.gain,.29,.06)]]}};
function tone(o,ty,f,t,d,v,f2,cut){const x=AX.createOscillator(),y=AX.createGain();x.type=ty;x.frequency.setValueAtTime(f,t);if(f2)x.frequency.exponentialRampToValueAtTime(Math.max(20,f2),t+d);y.gain.setValueAtTime(.0001,t);y.gain.linearRampToValueAtTime(v,t+Math.min(.04,d*.25));y.gain.exponentialRampToValueAtTime(.0001,t+d);if(cut){const lp=fl('lowpass',cut);x.connect(lp);lp.connect(y)}else x.connect(y);y.connect(o);x.start(t);x.stop(t+d+.06)}
function burst(o,t,d,v,f,q){const s=AX.createBufferSource(),b=fl('bandpass',f,q||1),y=AX.createGain();s.buffer=NZ;y.gain.setValueAtTime(.0001,t);y.gain.linearRampToValueAtTime(v,t+Math.min(.015,d*.2));y.gain.exponentialRampToValueAtTime(.0001,t+d);s.connect(b);b.connect(y);y.connect(o);s.start(t,Math.random()*2.5);s.stop(t+d+.06)}
const jit=(a=.12)=>1-a+Math.random()*2*a;
const EV={
cricket:(o,t)=>{const j=jit(.08),n=3+(Math.random()*3|0);for(let i=0;i<n;i++)tone(o,'sine',2850*j,t+i*.065,.032,.055,2650*j,3200);return 5+Math.random()*6},
drip:(o,t)=>{const j=jit(.16);tone(o,'sine',650*j,t,.055,.22,1250*j);return 2.5+Math.random()*4},
clink:(o,t)=>{const j=jit(.12);tone(o,'sine',1480*j,t,.14,.14);tone(o,'sine',2220*j,t+.025,.1,.09);return 4+Math.random()*5},
hoot:(o,t)=>{const j=jit(.1);tone(o,'sine',295*j,t,.42,.22,255*j,700);tone(o,'sine',285*j,t+.68,.55,.2,240*j,700);return 12+Math.random()*12},
bark:(o,t)=>{const j=jit(.14),c=Math.random()<.55?2:1;for(let i=0;i<c;i++){const dt=i*(.24+Math.random()*.12);tone(o,'triangle',205*j,t+dt,.15,.22,120*j,620);burst(o,t+dt,.1,.16,520*j,1.2)}return 10+Math.random()*12},
cluck:(o,t)=>{const j=jit(.14),c=2+(Math.random()*2|0);for(let i=0;i<c;i++)tone(o,'triangle',340*j,t+i*(.11+Math.random()*.04),.065,.13,240*j,750);return 8+Math.random()*9},
hammer:(o,t)=>{const j=jit(.1),c=1+(Math.random()*3|0);for(let i=0;i<c;i++){const dt=i*(.36+Math.random()*.14);burst(o,t+dt,.05,.24,1100*j,1.6);tone(o,'sine',580*j,t+dt,.28,.12,560*j);tone(o,'sine',890*j,t+dt,.2,.07,870*j)}return 7+Math.random()*9},
saw:(o,t)=>{const j=jit(.1);for(let i=0;i<2;i++)burst(o,t+i*.48,.36,.16,820*j,1.5);return 9+Math.random()*10},
creak:(o,t)=>{const j=jit(.15);tone(o,'triangle',78*j,t,.85,.11,106*j,280);return 8+Math.random()*10},
howl:(o,t)=>{const j=jit(.12);tone(o,'triangle',235*j,t,.9,.16,365*j,680);tone(o,'triangle',365*j,t+.9,1.1,.14,255*j,680);return 16+Math.random()*14},
crow:(o,t)=>{const j=jit(.12),c=Math.random()<.6?2:1;for(let i=0;i<c;i++){const dt=i*(.3+Math.random()*.1);tone(o,'triangle',420*j,t+dt,.2,.12,320*j,1100);burst(o,t+dt,.18,.14,880*j,1.4)}return 12+Math.random()*12},
crack:(o,t)=>{burst(o,t,.03,.18,1200*jit(.2),1.1);return 1.8+Math.random()*3.8}};
function sndScene(){for(const s of SRC){try{(s.st||[]).forEach(n=>n.stop());s.g.disconnect()}catch(e){}}SRC=[];if(!AX)return;for(const[t,x,y,q,v,rate]of SND[cur]||[]){const g=AX.createGain(),pn=AX.createStereoPanner?AX.createStereoPanner():null,s={t,x,y,r:q,v,rate,g,pn,k:0,next:AX.currentTime+Math.random()*4};g.gain.value=0;g.connect(pn||SM);pn&&pn.connect(SM);if(CT[t]){const[o,st]=CT[t]();o.connect(g);s.st=st}SRC.push(s)}}
function sndTick(){if(!AX||!SO||!P[sel])return;const me=P[sel],t=AX.currentTime;for(const s of SRC){const d=Math.hypot(s.x-me.x,s.y-me.y),k=Math.max(0,1-d/s.r),v=s.v*k*k*.75;s.k=v;s.g.gain.setTargetAtTime(v,t,.15);if(s.pn)s.pn.pan.setTargetAtTime(Math.max(-.9,Math.min(.9,(s.x-me.x)/(s.r*.6))),t,.15)}}
setInterval(()=>{if(!AX||!SO||AX.state!=='running')return;const now=AX.currentTime;for(const s of SRC)if(s.rate&&s.k>.01&&now>=(s.next||0)&&Math.random()<s.rate*.3){const cd=EV[s.t](s.g,now);s.next=now+(cd||4)}},350);
const SND={
v:[['wind',200,200,700,.3],['wind',1450,500,700,.3],['wind',700,980,600,.25],['water',1170,300,440,.42],['water',1130,560,440,.42],['water',1060,800,440,.42],['murmur',650,560,420,.45],['murmur',470,430,260,.38],['cricket',350,860,560,.55,.22],['cricket',1300,220,560,.55,.22],['hoot',700,250,820,.65,.08],['bark',760,610,480,.6,.08],['bark',1190,830,420,.55,.07],['cluck',320,490,360,.5,.16],['crow',640,600,520,.55,.07],['hammer',1225,860,420,.6,.14],['saw',1300,900,440,.5,.09]],
taverna:[['murmur',560,540,760,.7],['murmur',930,580,640,.6],['clink',700,560,640,.9,.45],['clink',400,520,520,.9,.35],['fire',660,226,420,.4],['crack',660,226,420,.8,.9]],
taverna2:[['murmur',800,520,1000,.25],['creak',800,540,520,.7,.12],['wind',800,500,900,.15]],
santuario:[['drip',800,560,640,.9,.5],['drip',620,450,480,.9,.3],['drip',1010,640,480,.9,.35],['wind',800,550,520,.18],['hum',800,550,420,.25]],
serraria:[['saw',710,440,640,.6,.14],['hammer',400,700,520,.9,.22],['wind',800,500,760,.2],['creak',1100,300,400,.5,.06]],
tome:[['fire',980,350,420,.35],['crack',980,350,420,.8,.6],['wind',800,500,500,.1]],
posto:[['clink',650,400,420,.7,.08],['creak',800,500,500,.5,.05],['wind',800,500,600,.1]],
moinho:[['water',1190,650,620,.45],['creak',1190,650,620,.8,.15],['drip',500,330,520,.9,.2],['wind',800,300,700,.15]],
moinho2:[['creak',800,540,700,.8,.15],['wind',800,400,800,.2],['drip',500,300,500,.8,.1]],
porao:[['drip',420,300,560,.9,.3],['drip',1100,600,560,.9,.3],['drip',700,760,560,.9,.25],['hum',800,510,680,.35],['water',800,520,760,.18]],
clareira:[['wind',800,500,1000,.3],['water',500,560,420,.4],['water',1100,560,420,.4],['cricket',300,800,560,.8,.5],['cricket',1300,300,560,.8,.5],['hoot',800,200,900,.8,.04],['howl',800,160,1100,.7,.03],['crow',1200,800,560,.5,.04]],
oeste:[['wind',800,500,1200,.4],['cricket',300,300,560,.9,.7],['cricket',1000,800,560,.9,.7],['bark',1250,820,600,.8,.05],['hoot',500,900,900,.8,.04],['crow',700,400,600,.6,.05]],
leste:[['wind',800,500,1200,.4],['water',560,300,380,.4],['cricket',300,800,560,.9,.7],['cricket',1300,300,560,.9,.7],['hoot',1100,380,900,.8,.04],['hum',1100,380,300,.15]],
sul:[['wind',800,500,1200,.35],['fire',860,690,480,.4],['crack',860,690,480,.8,1],['cricket',300,300,560,.9,.6],['cricket',1300,800,560,.9,.6],['hoot',400,700,900,.8,.05],['howl',1200,200,1200,.7,.03],['crow',1100,500,600,.6,.05]]};

const FL={wood:'#7b5b39',stone:'#7b786c',dirt:'#6b5838',grass:'#4d5e34'},SCN={v:'Vila de Salgueiral'},WALLC='#4a3320',MO='rgba(150,180,255,.14)';
const cir=(x,y,q,n=64)=>Array.from({length:n},(_,i)=>[x+Math.cos(i/n*TAU)*q,y+Math.sin(i/n*TAU)*q]),rc=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
const glow=(c,x,y,q,col)=>{const k=c.createRadialGradient(x,y,0,x,y,q);k.addColorStop(0,col);k.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=k;c.fillRect(x-q,y-q,2*q,2*q)};
const rr=(c,x,y,w,h,col,lw=2)=>{const q=wob(rc(x,y,w,h),1.5);fill(c,q,col);ink(c,q,lw)},
ov=(c,x,y,a,b,col,lw=1.6)=>{fill(c,blob(x,y,a,.03,18,b/a),col);ink(c,blob(x,y,a,.03,20,b/a),lw)},
sh=(c,x,y,w,h)=>fill(c,rc(x+5,y+6,w,h),'rgba(0,0,0,.3)'),
shc=(c,x,y,q)=>fill(c,blob(x+4,y+6,q,.03,16),'rgba(0,0,0,.3)'),
pl=(c,x,y,w,h)=>{if(w>=h)for(let u=y+10;u<y+h-3;u+=10)line(c,[x+2,u],[x+w-2,u+r(-.5,.5)],.7,'rgba(20,10,4,.35)');else for(let u=x+10;u<x+w-3;u+=10)line(c,[u,y+2],[u,y+h-2],.7,'rgba(20,10,4,.35)')},
mug=(c,x,y)=>{ov(c,x,y,4.5,4.5,'#c9a35a',1);ov(c,x,y,2.4,2.4,'#5a3a14',.5)},
dish=(c,x,y)=>{ov(c,x,y,7,7,'#e8dfc8',1);ov(c,x,y,3.5,3.5,['#b4533a','#c9a35a','#6f8a3a'][R()*3|0],.5)},
stool=(c,x,y)=>ov(c,x,y,9,9,'#6a4426',1.4),
gear=(c,x,y,q)=>{const p=[];for(let i=0;i<24;i++){const a=i/24*TAU,d=q+(i%2?0:10);p.push([x+Math.cos(a)*d,y+Math.sin(a)*d])}fill(c,p,'#6a5a40');ink(c,p,2);ov(c,x,y,q*.35,q*.35,'#2a2218',1.6)};
const OB={
table(c,x,y,w,h,o=''){sh(c,x,y,w,h);if(!o.includes('n'))for(let u=x+22;u<x+w-10;u+=44){stool(c,u,y-13);stool(c,u+10,y+h+13)}rr(c,x,y,w,h,'#7a5230');pl(c,x,y,w,h);if(!o.includes('n')){rr(c,x+8,y+h/2-6,w-16,12,'rgba(176,60,50,.55)',.8);for(let u=x+24;u<x+w-14;u+=46){dish(c,u,y+h*.3);mug(c,u+14,y+h*.7)}}},
round(c,x,y,w){const m=x+w/2,n=y+w/2;for(let i=0;i<6;i++){const a=i/6*TAU+.3;stool(c,m+Math.cos(a)*(w/2+14),n+Math.sin(a)*(w/2+14))}shc(c,m,n,w/2);ov(c,m,n,w/2,w/2,'#7a5230');ov(c,m,n,w/2-9,w/2-9,'rgba(176,60,50,.4)',.6);dish(c,m-10,n-6);mug(c,m+10,n+4);mug(c,m-2,n+12)},
bar(c,x,y,w,h){sh(c,x,y,w,h);rr(c,x,y,w,h,'#5a3a20');rr(c,x+3,y+3,w-6,h-6,'#7a5230',1);for(let u=x+20;u<x+w-10;u+=36)mug(c,u,y+h/2)},
barrel(c,x,y,w){const m=x+w/2,n=y+w/2;shc(c,m,n,w/2);ov(c,m,n,w/2,w/2,'#7a5232');ov(c,m,n,w/2-5,w/2-5,'#8a6238',1);ov(c,m,n,w/2-11,w/2-11,'#6a4426',.8)},
shelf(c,x,y,w,h){rr(c,x,y,w,h,'#4a2e18');for(let u=x+8;u<x+w-8;u+=11){const q=R();rr(c,u,y+3,7,h-6,q<.4?'#4f7f9a':q<.7?'#8a3a2c':'#b08a3c',.8)}},
fire(c,x,y,w,h){rr(c,x,y,w,h,'#5b5750',2.4);for(let u=x+8;u<x+w-8;u+=16)for(let v=y+6;v<y+h-4;v+=16)ink(c,rc(u,v,14,14),.7,'rgba(20,16,12,.6)');rr(c,x+w*.2,y+h*.3,w*.6,h*.55,'#1a120c',1.5);glow(c,x+w/2,y+h*.62,w*.55,'rgba(255,150,40,.85)');for(let i=0;i<3;i++){const fx=x+w*(.35+i*.15),fy=y+h*.7;fill(c,[[fx-6,fy],[fx,fy-18-i%2*6],[fx+6,fy]],'#ffb23a');fill(c,[[fx-3,fy],[fx,fy-9],[fx+3,fy]],'#fff0a0')}},
bed(c,x,y,w,h){sh(c,x,y,w,h);rr(c,x,y,w,h,'#5a3a20');rr(c,x+5,y+5,w-10,h-10,'#d8cdb0',1);rr(c,x+9,y+9,w-18,h*.2,'#f1ead6',1);const k=['#a8453a','#c9a35a','#6f7f4a','#4f6f8a'];for(let u=0;u<3;u++)for(let v=0;v<4;v++)rr(c,x+9+u*(w-18)/3,y+h*.34+v*h*.14,(w-18)/3,h*.14,k[(u+v)%4],.6)},
chest(c,x,y,w,h){sh(c,x,y,w,h);rr(c,x,y,w,h,'#6a4426');for(const u of[x+w*.2,x+w*.8])rr(c,u-3,y,6,h,'#58606a',.8);rr(c,x+w/2-5,y+h/2-5,10,10,'#d4af37',.8)},
desk(c,x,y,w,h){OB.table(c,x,y,w,h,'n');rr(c,x+10,y+8,34,26,'#efe6cc',.6);rr(c,x+50,y+10,28,22,'#e8dcc0',.6);ov(c,x+w-30,y+14,5,5,'#222',.8);line(c,[x+w-30,y+14],[x+w-14,y-2],1.4,'#e8e0d0');rr(c,x+w-70,y+h-24,26,16,'#7a2e2a',.8)},
stairs(c,x,y,w,h,o=''){const dn=o.includes('d');rr(c,x,y,w,h,'#5a4630',2);for(let u=y+8;u<y+h-4;u+=14)rr(c,x+6,u,w-12,10,dn?`hsl(30,20%,${26-(u-y)/h*14}%)`:'#8a7452',.8);rr(c,x,y,6,h,'#3a2a18',1);rr(c,x+w-6,y,6,h,'#3a2a18',1);const m=x+w/2,a=dn?y+h*.7:y+h*.62,b=dn?y+h*.35:y+h*.3;fill(c,[[m-10,dn?b:a],[m+10,dn?b:a],[m,dn?a:b]],'rgba(255,230,160,.6)')},
rug(c,x,y,w,h){rr(c,x,y,w,h,'#7a2e34',2);rr(c,x+8,y+8,w-16,h-16,'#a8845a',1);rr(c,x+16,y+16,w-32,h-32,'#6a2a34',1);ov(c,x+w/2,y+h/2,Math.min(w,h)*.22,Math.min(w,h)*.22,'#c9a35a',1)},
stove(c,x,y,w,h){rr(c,x,y,w,h,'#3a3836');for(let i=0;i<2;i++){ov(c,x+w*(.3+i*.4),y+h/2,14,14,'#1a1a1a');ov(c,x+w*(.3+i*.4),y+h/2,9,9,'#555')}glow(c,x+w/2,y+h/2,50,'rgba(255,120,30,.4)')},
cauldron(c,x,y,w){const m=x+w/2,n=y+w/2;glow(c,m,n,w*.9,'rgba(255,120,30,.35)');ov(c,m,n,w/2,w/2,'#1b1b1e',3);ov(c,m,n,w/2-7,w/2-7,'#3c7a45',1);for(let i=0;i<6;i++)ov(c,m+r(-18,18),n+r(-18,18),r(3,6),r(3,6),'#7fd68a',.6)},
anvil(c,x,y,w,h){sh(c,x,y,w,h);rr(c,x,y+h*.25,w,h*.5,'#3d4048',2);rr(c,x+w*.7,y+h*.3,w*.5,h*.2,'#4a4d56',1.5)},
forge(c,x,y,w,h){rr(c,x,y,w,h,'#4a4640',2.4);rr(c,x+10,y+10,w-20,h-20,'#241a14',1.5);for(let i=0;i<14;i++)ov(c,x+w/2+r(-w*.3,w*.3),y+h/2+r(-h*.25,h*.25),r(3,6),r(3,5),['#ff7a2a','#ffb23a','#d83a1a'][i%3],.4);glow(c,x+w/2,y+h/2,w*.7,'rgba(255,110,30,.7)')},
rack(c,x,y,w,h){rr(c,x,y,w,h,'#4a2e18');for(let u=x+10;u<x+w-6;u+=14)line(c,[u,y+2],[u,y+h-2],2.4,['#aab0b8','#8a6a3a','#aab0b8'][(u/14|0)%3])},
crate(c,x,y,w,h){sh(c,x,y,w,h);rr(c,x,y,w,h,'#8a6a3c');ink(c,rc(x+4,y+4,w-8,h-8),1,'#4a3220');line(c,[x+4,y+4],[x+w-4,y+h-4],1.2,'#4a3220');line(c,[x+w-4,y+4],[x+4,y+h-4],1.2,'#4a3220')},
planks(c,x,y,w,h){sh(c,x,y,w,h);rr(c,x,y,w,h,'#b08a52');for(let u=y+8;u<y+h-3;u+=9)line(c,[x+2,u],[x+w-2,u],1,'rgba(60,36,12,.6)')},
sack(c,x,y,w,h){fill(c,blob(x+w/2+3,y+h/2+4,w/2,.1,12,h/w),'rgba(0,0,0,.3)');ov(c,x+w/2,y+h/2,w/2,h/2,'#cbb88a');line(c,[x+w*.3,y+h*.3],[x+w*.7,y+h*.3],1.2,'#7a6a44')},
hay(c,x,y,w,h){sh(c,x,y,w,h);rr(c,x,y,w,h,'#d3b04a');for(let i=0;i<w*h/50;i++){const px=x+r(2,w-12),py=y+r(2,h-4);line(c,[px,py],[px+r(5,11),py+r(-2,2)],.8,'rgba(120,80,20,.5)')}},
logs(c,x,y,w,h){rr(c,x,y,w,h,'#5a4026');for(let j=0;j<h/38|0;j++)for(let i=0;i<w/38|0;i++){const px=x+19+i*38,py=y+19+j*38;ov(c,px,py,17,17,'#c29c66');ov(c,px,py,9,9,'#a8834f',.8);ov(c,px,py,3,3,'#7a5832',.6)}},
saw(c,x,y,w,h){rr(c,x,y,w,h,'#6a4a2c');pl(c,x,y,w,h);const m=x+w/2,n=y+h/2;for(let i=0;i<20;i++){const a=i/20*TAU;fill(c,[[m+Math.cos(a)*44,n+Math.sin(a)*44],[m+Math.cos(a+.1)*53,n+Math.sin(a+.1)*53],[m+Math.cos(a+.2)*44,n+Math.sin(a+.2)*44]],'#8a9098')}fill(c,cir(m,n,45,18),'#a9aeb6');ink(c,cir(m,n,45,18),2,'#4a4d54');ov(c,m,n,6,6,'#333',1)},
stage(c,x,y,w,h){rr(c,x,y,w,h,'#9a7446',2.4);pl(c,x,y,w,h);rr(c,x+6,y+h-14,w-12,8,'#7a5632',1)},
altar(c,x,y,w,h,o=''){const m=x+w/2,n=y+h/2;shc(c,m,n,w/2);ov(c,m,n,w/2,w/2,'#6f6c66',2.4);ov(c,m,n,w/2-8,w/2-8,'#58554f',1.2);for(let i=0;i<8;i++){const a=i/8*TAU;line(c,[m+Math.cos(a)*(w/2-14),n+Math.sin(a)*(w/2-14)],[m+Math.cos(a)*(w/2-6),n+Math.sin(a)*(w/2-6)],1.6,'rgba(235,170,60,.7)')}if(o==='g'){glow(c,m,n,70,'rgba(255,190,60,.8)');ov(c,m,n,16,19,'#ffb830',1.4);ov(c,m-4,n-5,5,6,'#fff0b0',.4)}else fill(c,blob(m,n,12,.2),'#0a0a0c')},
offer(c,x,y,w,h){OB.table(c,x,y,w,h,'n');for(let i=0;i<3;i++){const px=x+w*(.2+i*.3);ov(c,px,y+h*.5,4,4,'#f2e6c0',.8);glow(c,px,y+h*.5,18,'rgba(255,190,80,.7)')}ov(c,x+w*.5,y+h*.25,5,5,'#c04a6a',.6)},
deadtree(c,x,y,w){const m=x+w/2,n=y+w/2;fill(c,blob(m+6,n+8,w*.45,.2,14),'rgba(0,0,0,.35)');for(let i=0;i<9;i++){const a=i/9*TAU+r(-.2,.2),L=w*.55,b=a+r(-.4,.4);ink(c,wob([[m,n],[m+Math.cos(a)*L*.5,n+Math.sin(a)*L*.5],[m+Math.cos(b)*L,n+Math.sin(b)*L]],4,false),r(5,8),'#2f2218',false)}ov(c,m,n,w*.2,w*.2,'#3a2a1a',2.4)},
lever(c,x,y,w,h,o=''){const m=x+w/2,n=y+h/2;ov(c,m,n,w/2,w/2,'#4a4d56',2.2);ov(c,m,n,w/2-6,w/2-6,'#6a6e78',1);line(c,[m,n],[m+10,n-12],4,'#8a5a2c');ov(c,m+10,n-12,4,4,'#c0392b',1);ico(c,o,m,y+h+18)},
sword(c,x,y,w,h){line(c,[x+w/2,y],[x+w/2,y+h],5,'#b8bec6');line(c,[x-4,y+h*.8],[x+w+4,y+h*.8],4,'#8a6a3a');ov(c,x+w/2,y+h+4,4,4,'#8a6a3a',1)},
mill(c,x,y,w){const m=x+w/2,n=y+w/2;fill(c,blob(m+6,n+8,w/2,.03,24),'rgba(0,0,0,.35)');ov(c,m,n,w/2,w/2,'#8a867c',3);ov(c,m,n,w/2-14,w/2-14,'#a09c90',1.4);for(let i=0;i<12;i++){const a=i/12*TAU;line(c,[m+Math.cos(a)*14,n+Math.sin(a)*14],[m+Math.cos(a+.3)*(w/2-16),n+Math.sin(a+.3)*(w/2-16)],1.4,'rgba(50,46,40,.7)')}ov(c,m,n,10,10,'#4a3a2a',2);for(let i=0;i<30;i++)ov(c,m+r(-w/2,w/2)*.9,n+r(-w/2,w/2)*.9,2,2,'#e0cf9a',.3)},
rock(c,x,y,w,h){fill(c,blob(x+w/2+5,y+h/2+6,w/2,.2,12,h/w),'rgba(0,0,0,.3)');const p=blob(x+w/2,y+h/2,w/2,.18,12,h/w);fill(c,p,'#7a7a74');ink(c,p,2);fill(c,blob(x+w*.4,y+h*.4,w*.25,.2,9,.8),'#8e8e86')},
log(c,x,y,w,h){sh(c,x,y,w,h);rr(c,x,y,w,h,'#6a4a2c');for(let u=x+14;u<x+w-6;u+=22)line(c,[u,y+4],[u+r(-3,3),y+h-4],.8,'rgba(30,18,8,.5)');ov(c,x+w-8,y+h/2,h/2,h/2,'#c29c66',1.4)}};
const ico=(c,o,x,y)=>{const k='#e8d8b0';if(o==='inverno')for(let i=0;i<3;i++){const a=i*Math.PI/3;line(c,[x+Math.cos(a)*9,y+Math.sin(a)*9],[x-Math.cos(a)*9,y-Math.sin(a)*9],1.6,k)}else if(o==='primavera'){line(c,[x,y+9],[x,y-2],1.8,k);ov(c,x-5,y-4,5,3,'#8ab05a',.8);ov(c,x+5,y-6,5,3,'#8ab05a',.8)}else if(o==='verao'){ov(c,x,y,4.5,4.5,'#f0c850',.8);for(let i=0;i<8;i++){const a=i/8*TAU;line(c,[x+Math.cos(a)*7,y+Math.sin(a)*7],[x+Math.cos(a)*10,y+Math.sin(a)*10],1.4,'#f0c850')}}else{ov(c,x,y,7,4,'#b8641c',.8);line(c,[x-7,y],[x+7,y],1,'#5a3410')}};
const NS=['rug','stairs','bed','stage'];
const HM={
casa:{f:[['fire',520,336,120,50],['bed',950,340,110,160],['table',690,470,170,80],['rug',640,570,220,120],['shelf',700,326,160,24],['chest',520,660,70,50],['barrel',1050,700,40],['barrel',1010,710,34]],l:[[580,380,260],[950,520,240],[760,620,200]],s:[['fire',580,365,400,.3],['crack',580,365,400,.8,.5],['wind',800,500,500,.08]]},
ferraria:{f:[['forge',520,336,130,90],['anvil',700,430,60,40],['rack',900,330,160,28],['barrel',1040,420,46],['crate',540,640,70,60],['bed',960,570,110,160],['table',720,620,170,70],['crate',620,660,50,50]],l:[[585,385,330,'rgba(255,110,40,.35)'],[900,560,240],[760,640,200]],s:[['hammer',700,440,500,.9,.3],['crack',585,385,420,.8,.8],['fire',585,385,420,.35]]},
padaria:{f:[['fire',520,336,150,84],['table',720,430,260,90],['sack',540,640,52,52],['sack',600,660,48,48],['shelf',760,326,240,24],['table',900,620,170,80],['barrel',1040,350,40]],l:[[590,390,300,'rgba(255,130,50,.3)'],[820,500,260],[960,640,200]],s:[['fire',590,390,400,.35],['crack',590,390,400,.8,.7]]},
curandeira:{f:[['cauldron',700,450,90],['shelf',520,326,200,24],['shelf',820,326,230,24],['bed',960,540,110,160],['table',560,520,160,80],['chest',540,680,70,50],['rug',700,590,200,110]],l:[[745,495,300,'rgba(120,255,140,.2)'],[620,560,220],[1000,620,200]],s:[['water',745,495,320,.2],['wind',800,500,500,.08]],dr:c=>{for(let i=0;i<10;i++){const x=520+i*58;line(c,[x,330],[x+r(-4,4),352],1.4,'#4a3a1c');fill(c,blob(x,362,8,.3,8,1.6),['#4f7a3a','#7a9a4a','#a05a8a'][i%3])}}},
pescador:{f:[['fire',520,336,110,50],['bed',960,340,110,160],['table',680,470,180,80],['barrel',540,640,44],['barrel',590,660,40],['barrel',1040,690,44],['crate',900,660,60,60],['rug',620,580,200,100]],l:[[575,380,260],[950,520,240],[760,620,200]],s:[['fire',575,365,400,.3],['crack',575,365,400,.8,.5],['water',800,600,500,.12],['creak',800,500,500,.5,.04]],dr:c=>{c.strokeStyle='rgba(200,190,150,.55)';c.lineWidth=1.2;for(let i=0;i<14;i++){line(c,[520+i*16,326],[560+i*16,420],.9,'rgba(200,190,150,.5)');line(c,[610+i*16,326],[560+i*16,420],.9,'rgba(200,190,150,.5)')}}},
tecelao:{f:[['rug',540,340,180,140],['rug',760,560,200,140],['table',800,340,200,70,'n'],['bed',990,520,100,160],['chest',520,660,70,50],['shelf',520,326,200,24],['fire',900,326,120,40],['sack',700,680,50,50]],l:[[640,420,260],[880,420,240],[860,620,240]],s:[['fire',960,346,400,.25],['crack',960,346,400,.8,.5],['wind',800,500,500,.08]],dr:c=>{for(let i=0;i<8;i++)line(c,[810+i*22,350],[810+i*22,400],2,['#a8453a','#c9a35a','#4f6f8a','#6f7f4a'][i%4])}},
anciao:{f:[['desk',700,380,200,80],['shelf',520,326,150,24],['shelf',940,330,150,24],['bed',960,560,110,160],['fire',520,640,110,50],['rug',640,540,240,130],['chest',1030,420,60,50]],l:[[800,420,260],[580,660,240],[1000,620,200]],s:[['fire',575,660,400,.3],['crack',575,660,400,.8,.5],['wind',800,500,500,.08]]},
deposito:{f:[['crate',520,340,70,70],['crate',600,340,60,60],['sack',700,350,52,52],['sack',760,360,48,48],['logs',900,340,170,120],['barrel',540,640,46],['barrel',600,650,40],['planks',870,630,150,70],['crate',1010,720,60,60]],l:[[700,420,300],[900,640,260]],s:[['creak',800,500,500,.5,.05],['wind',800,500,500,.12]]},
celeiro:{f:[['hay',520,340,120,90],['hay',660,340,90,90],['hay',1000,340,90,120],['crate',540,640,70,60],['barrel',620,650,44],['hay',900,620,120,100],['sack',700,690,50,50],['planks',760,340,200,40]],l:[[600,420,300],[1020,420,260],[760,640,300]],s:[['cluck',650,420,500,.8,.2],['wind',800,500,600,.15],['creak',800,500,500,.5,.05]]}};
const SP={
taverna:{n:'O Javali Manco',box:[260,180,1080,720],fl:'wood',wc:WALLC,door:800,sp:[800,830],walls:[[1030,180,18,240],[1030,402,70,18],[1170,402,170,18]],pt:[{x:1240,y:770,to:'taverna2',tx:1240,ty:650,n:'Escada'}],
 f:[['stage',290,200,270,120],['fire',600,196,130,56],['shelf',760,200,250,26],['bar',760,296,250,34],['barrel',1010,205,44],['table',330,440,300,54],['table',330,580,300,54],['table',330,720,300,54],['round',760,480,80],['round',930,560,80],['round',780,680,80],['stairs',1170,690,140,170,'u'],['stove',1220,200,110,60],['table',1080,310,120,44,'n'],['barrel',1260,300,50]],
 l:[[680,270,280],[420,500,240],[430,740,240],[880,610,260],[1190,300,220],[1240,760,200],[800,820,200]]},
taverna2:{n:'O Javali Manco (2º andar)',box:[260,180,1080,720],fl:'wood',wc:WALLC,sp:[1240,650],pt:[{x:1240,y:770,to:'taverna',tx:1240,ty:650,n:'Escada'}],walls:[[527,180,16,262],[797,180,16,262],[1067,180,16,262],[260,432,103,16],[427,432,206,16],[697,432,206,16],[967,432,206,16],[1237,432,103,16]],
 f:[['bed',290,210,110,160],['chest',430,300,70,50],['bed',580,210,110,160],['table',715,230,70,50,'n'],['bed',850,210,110,160],['chest',990,300,60,50],['bed',1120,210,110,160],['shelf',1260,200,60,24],['rug',420,520,520,200],['round',560,600,80],['round',760,640,80],['stairs',1170,690,140,170,'d'],['shelf',300,850,300,26]],
 l:[[400,300,200],[665,300,200],[935,300,200],[1205,300,200],[560,640,300],[1000,640,260]]},
santuario:{n:'Santuário das Raízes',round:[800,550,330],fl:'stone',wc:'#3d352a',door:800,ret:['v',285,293],sp:[800,810],
 f:[['altar',764,514,72,72],['offer',540,440,100,44],['offer',960,440,100,44]],l:[[800,550,330,'rgba(120,230,140,.16)'],[560,430,200],[1040,430,200],[560,680,200],[1040,680,200]],
 dr0:c=>{for(let i=0;i<14;i++){const a=r(0,TAU),d=r(150,300);glow(c,800+Math.cos(a)*d,550+Math.sin(a)*d,r(25,45),'rgba(120,230,120,.35)')}for(let i=0;i<10;i++){const a=i/10*TAU;ink(c,wob([[800+Math.cos(a)*330,550+Math.sin(a)*330],[800+Math.cos(a+.1)*220,550+Math.sin(a+.1)*220]],10,false),3,'#4b3522',false)}for(let i=0;i<12;i++){const a=r(0,TAU),d=r(40,250);fill(c,blob(800+Math.cos(a)*d,550+Math.sin(a)*d,r(5,10),.3,9),'#0a0a0c')}fill(c,blob(800,600,55,.2),'#08080a')}},
serraria:{n:'Serraria de Gaspar',box:[200,200,1200,680],fl:'dirt',wc:WALLC,door:800,sp:[800,810],walls:[[1050,200,18,260],[1050,442,70,18],[1190,442,210,18]],
 f:[['logs',240,230,200,120],['logs',240,420,200,120],['saw',560,400,300,80],['planks',950,560,160,70],['desk',1180,250,160,60],['shelf',1074,215,80,34],['barrel',700,700,40],['crate',900,720,60,60],['crate',960,740,50,50]],l:[[700,330,300],[330,520,260],[1000,700,300],[1230,340,230],[640,820,260]],
 dr:c=>{for(const[x,y]of[[400,700],[520,780],[1100,740],[1250,790]]){fill(c,blob(x,y,22,.15,12),'#a8834f');ink(c,blob(x,y,22,.15,12),1.6);ink(c,blob(x,y,8,.3,9),.9);ink(c,wob([[x,y],[x+r(-50,50),y+r(15,45)]],8,false),3,'rgba(232,170,60,.85)',false)}}},
tome:{n:'Casa de Tomé',box:[450,300,700,500],fl:'wood',wc:WALLC,door:800,sp:[800,730],
 f:[['bed',480,330,120,200],['fire',900,318,160,56],['table',780,470,170,90,'n'],['rug',560,560,260,140],['bed',1000,560,120,70],['barrel',1070,690,40],['shelf',480,730,160,36]],l:[[540,520,200],[980,380,300],[860,520,200]],dr:c=>{for(let i=0;i<5;i++)rr(c,800+i*28,484+(i%2)*6,24,30,'#e8dcc0',.6)}},
posto:{n:'Posto da Guarda',box:[520,280,560,520],fl:'wood',wc:WALLC,door:800,sp:[800,730],walls:[[880,520,18,170],[880,730,18,70]],
 f:[['desk',640,320,200,60],['rack',540,296,90,26],['bed',540,540,70,160],['bed',620,540,70,160],['bed',930,560,100,170],['shelf',960,300,100,24],['chest',700,690,70,50],['barrel',1030,330,40]],l:[[740,350,260],[650,640,240],[980,640,200]]},
moinho:{n:'Moinho Velho (térreo)',box:[300,200,1000,680],fl:'wood',wc:'#3a2a1a',door:800,ret:['v',1525,212],sp:[800,810],trap:[700,430,240,160],pt:[{x:385,y:290,to:'porao',tx:380,ty:740,n:'Escada'},{x:1225,y:290,to:'moinho2',tx:1225,ty:360,n:'Escada'}],
 f:[['lever',540,230,40,40,'inverno'],['lever',660,230,40,40,'primavera'],['lever',780,230,40,40,'verao'],['lever',900,230,40,40,'outono'],['chest',330,790,80,50],['stairs',320,230,130,110,'d'],['stairs',1160,230,130,110,'u'],['sword',310,520,16,110],['crate',1100,780,60,60],['barrel',1170,790,44],['sack',600,780,50,50]],
 l:[[500,330,300,'rgba(255,130,40,.28)'],[1100,330,300,'rgba(255,130,40,.28)'],[800,680,260]],
 dr:c=>{c.fillStyle='rgba(20,10,4,.3)';c.fillRect(700,430,240,160);for(let i=0;i<9;i++)line(c,[r(700,940),r(430,590)],[r(700,940),r(430,590)],1,'rgba(10,5,2,.6)');const x=1190,y=650;ink(c,cir(x,y,85),4);ink(c,cir(x,y,22),3);for(let i=0;i<10;i++){const a=i/10*TAU+.2;line(c,[x+Math.cos(a)*22,y+Math.sin(a)*22],[x+Math.cos(a)*85,y+Math.sin(a)*85],4,'#5a3a20')}c.font="italic 17px 'IM Fell English',Georgia,serif";c.textAlign='center';c.fillStyle='#e8d8b0';c.fillText('Comece onde a semente dorme',720,330);c.fillText('e termine onde a folha cai',720,352)}},
moinho2:{n:'Moinho Velho (2º andar)',box:[300,200,1000,680],fl:'wood',wc:'#3a2a1a',sp:[1225,360],pt:[{x:1225,y:290,to:'moinho',tx:1225,ty:360,n:'Escada'}],
 f:[['stairs',1160,230,130,110,'d'],['mill',620,390,260],['sack',360,260,52,52],['sack',420,280,48,48],['sack',360,330,50,50],['crate',360,700,70,70],['barrel',1100,720,46],['barrel',1160,740,40],['planks',900,760,200,60]],l:[[760,520,360],[400,320,220],[1100,700,240]],
 dr0:c=>{gear(c,420,520,50);gear(c,470,600,38);gear(c,1150,500,60);for(let i=0;i<6;i++)line(c,[320+i*160,200],[320+i*160,880],5,'rgba(40,26,14,.55)')}},
porao:{n:'Porão do ritual',box:[300,180,1000,700],fl:'stone',wc:'#2e2a26',sp:[380,740],pt:[{x:390,y:800,to:'moinho',tx:400,ty:340,n:'Escada'}],
 f:[['altar',740,450,120,120,'g'],['deadtree',330,210,150],['desk',1040,250,220,70],['shelf',1000,200,200,24],['stairs',330,730,120,110,'u']],l:[[800,510,360,'rgba(255,190,60,.3)'],[1150,285,200]],
 dr0:c=>{for(let i=0;i<40;i++)wash(c,blob(r(330,1270),r(210,850),r(40,110),.4,10),'#1c3a46',.2,2);for(let i=0;i<60;i++){const x=r(330,1270),y=r(210,850);line(c,[x,y],[x+r(20,50),y],1.2,'rgba(160,200,210,.3)')}c.setLineDash([12,9]);for(const q of[190,150]){c.strokeStyle='rgba(235,170,60,.75)';c.lineWidth=3;c.beginPath();c.arc(800,510,q,0,TAU);c.stroke()}c.setLineDash([]);for(let i=0;i<20;i++){const t=R()<.5,sx=t?r(300,1300):R()<.5?300:1300,sy=t?R()<.5?180:880:r(180,880);ink(c,wob([[sx,sy],[sx+(800-sx)*.12,sy+(510-sy)*.12]],8,false),r(3,6),'#1a120c',false)}}},
clareira:{n:'Clareira dos lobos',box:[140,110,1320,880],fl:'grass',wc:'#16240f',door:800,ret:['v',1380,300],sp:[800,920],
 f:[['log',500,420,260,44],['rock',330,300,100,90],['rock',1150,330,110,100],['rock',1000,720,90,80],['rock',450,700,80,70]],l:[[800,500,520,'rgba(150,180,255,.2)'],[400,300,300,'rgba(150,180,255,.15)'],[1200,700,300,'rgba(150,180,255,.15)']],
 dr0:c=>{c.lineCap=c.lineJoin='round';for(const[w,col]of[[96,'#6e5a3c'],[70,'#7d6844']]){c.strokeStyle=col;c.lineWidth=w;path(c,wob([[800,990],[780,820],[830,640],[770,460],[820,280],[800,110]],14,false),false);c.stroke()}c.strokeStyle='#0c1418';c.lineWidth=58;path(c,wob([[140,610],[450,540],[800,600],[1100,540],[1460,600]],12,false),false);c.stroke();for(let i=0;i<40;i++){const x=r(160,1440),y=570+Math.sin(x/130)*30+r(-14,14);line(c,[x,y],[x+r(15,35),y],1.4,'rgba(150,180,190,.35)')}for(let x=140;x<1470;x+=44)for(const y of[110,990])if(!(y>900&&Math.abs(x-800)<80)){fill(c,blob(x,y,r(34,50),.2,16),'#1f2f19');ink(c,blob(x,y,r(34,50),.2,16),1.4)}for(let y=150;y<980;y+=44)for(const x of[140,1460]){fill(c,blob(x,y,r(34,50),.2,16),'#1f2f19');ink(c,blob(x,y,r(34,50),.2,16),1.4)}}}};
const home=(n,v,x)=>{const h=HM[v];SP[x]={n,box:[500,320,600,440],fl:'wood',wc:WALLC,door:800,sp:[800,690],f:h.f,l:h.l,dr:h.dr};SND[x]=h.s};
home('Ferraria','ferraria','ferraria');home('Padaria','padaria','padaria');home('Casa da Curandeira','curandeira','curandeira');home('Casa de Dona Mira','casa','miras');home('Casa do Pescador','pescador','pescador');home('Casa dos Tecelões','tecelao','tecelao');home('Casa do Ancião','anciao','anciao');home('Depósito de Gaspar','deposito','deposito');home('Celeiro','celeiro','celeiro');SP.celeiro.ret=['oeste',1300,352];
// regiões fora da vila
const dist=(p,x,y)=>{let m0=1e9;for(let i=0;i<p.length-1;i++){const[a,b]=p[i],[c,d]=p[i+1],l=(c-a)**2+(d-b)**2,t=Math.max(0,Math.min(1,((x-a)*(c-a)+(y-b)*(d-b))/l));m0=Math.min(m0,Math.hypot(x-a-t*(c-a),y-b-t*(d-b)))}return m0};
const trail=(c,pts,w)=>{c.lineCap=c.lineJoin='round';for(const[k,col]of[[1.2,'#6e5a3c'],[.9,'#7d6844'],[.6,'rgba(150,130,90,.5)']]){c.strokeStyle=col;c.lineWidth=w*k;path(c,wob(pts,10,false),false);c.stroke()}};
function tr(c,so,oc,x,y,s){c.save();c.globalCompositeOperation='darken';fill(c,blob(x+6,y+6,s*.9,.2),'rgba(30,36,24,.3)');c.restore();fill(c,blob(x,y,s,.24,26),'#25341d');ink(c,blob(x,y,s,.24,30),1.4);for(let i=0;i<s*.8;i++){const a=r(0,TAU),d=Math.sqrt(R())*s*.8;fill(c,blob(x+Math.cos(a)*d,y+Math.sin(a)*d,r(3,7),.4,8),`hsl(${r(75,105)},${r(24,40)}%,${22+r(-4,9)}%)`)}so.push(cir(x,y,s*.3,8));oc(cir(x,y,s*.38,5))}
function forest(c,so,oc,n,ok){for(let i=0;i<n;i++){const x=r(30,1570),y=r(30,1070);if(ok(x,y))tr(c,so,oc,x,y,r(24,40))}}
function bld(c,so,oc,x,y,w,h,col){const q=rc(x-w/2,y-h/2,w,h);fill(c,rc(x-w/2+8,y-h/2+9,w,h),'rgba(10,12,22,.3)');const p=wob(q,3);fill(c,p,col);for(let v=y-h/2+9;v<y+h/2-4;v+=9)for(let u=x-w/2+r(3,9);u<x+w/2-8;u+=r(9,14))ink(c,[[u,v+r(-1,1)],[u+4,v+3],[u+9,v+r(-1,1)]],.8,'rgba(30,18,8,.55)',false);line(c,[x-w/2+5,y],[x+w/2-5,y],3.2,'rgba(30,18,8,.85)');ink(c,p,2.4);fill(c,rc(x-11,y+h/2,22,10),'#3b2713');so.push(q);oc(q)}
function field(c,x,y,w,h){rr(c,x,y,w,h,'#b89a3c',2);for(let u=x+8;u<x+w-4;u+=9)line(c,[u,y+4],[u+r(-1,1),y+h-4],1.2,R()<.5?'#d2b552':'#8f7428');for(let i=0;i<w*h/500;i++){const px=r(x+4,x+w-4),py=r(y+4,y+h-4);line(c,[px,py],[px+1,py-5],1,'#e6cf72')}}
const post=(c,x,y)=>{line(c,[x,y],[x,y+34],5,'#4a321c');rr(c,x-6,y+4,38,12,'#8a6a3c',1.4);rr(c,x-30,y+18,36,11,'#7a5a30',1.4)},
stone=(c,so,x,y,s)=>{fill(c,blob(x+6,y+8,s,.2,10,1.4),'rgba(0,0,0,.3)');const p=blob(x,y,s,.16,10,1.3);fill(c,p,'#85847c');ink(c,p,2);fill(c,blob(x-s*.2,y-s*.2,s*.45,.2,8,1.2),'#9a998f');fill(c,blob(x+s*.2,y+s*.3,s*.3,.3,8),'rgba(80,110,60,.5)');so.push(cir(x,y,s*.8,8))},
tent=(c,so,x,y,w,h,col)=>{rr(c,x+6,y+8,w,h,'rgba(0,0,0,.3)',0);rr(c,x,y,w,h,col,2);fill(c,rc(x+w/2,y+1,w/2-1,h-2),'rgba(0,0,0,.18)');line(c,[x+w/2,y],[x+w/2,y+h],2.4,'#3a2a1a');rr(c,x+w/2-8,y+h-2,16,8,'#2a1a10',1);so.push(rc(x,y,w,h))};
const OF=[[120,110,520,260],[700,100,480,230],[130,770,470,230],[700,790,480,200]],OR=[[1560,620],[1200,610],[820,650],[400,570],[60,610]],LR=[[40,700],[400,730],[800,660],[1200,700],[1500,640]],SR=[[930,40],[900,260],[980,480],[820,700],[760,980]];
Object.assign(SP,{
oeste:{n:'Estrada do Oeste',out:1,fl:'grass',sp:[1470,620],pt:[{x:1545,y:620,to:'v',tx:90,ty:640,n:'Vila'},{x:1300,y:320,to:'celeiro',tx:800,ty:690,n:'Celeiro'}],l:[[300,300,620,MO],[1000,300,620,MO],[300,800,620,MO],[1000,800,620,MO],[1470,600,400,MO]],
 dr0:c=>{for(const f of OF)field(c,...f);trail(c,OR,64)},
 dr:(c,so,oc)=>{bld(c,so,oc,1300,250,200,130,'#6b4a2e');bld(c,so,oc,1250,860,150,100,'#5a4a36');line(c,[420,420],[420,470],4,'#5a3a1c');line(c,[395,438],[445,438],4,'#5a3a1c');ov(c,420,412,9,9,'#c9a35a',1.4);for(const[x,y]of[[900,730],[960,760],[1000,720]])ov(c,x,y,26,20,'#d3b04a',2);post(c,1480,560);forest(c,so,oc,260,(x,y)=>!OF.some(f=>x>f[0]-30&&x<f[0]+f[2]+30&&y>f[1]-30&&y<f[1]+f[3]+30)&&dist(OR,x,y)>70&&!(Math.abs(x-1300)<150&&Math.abs(y-250)<110)&&!(Math.abs(x-1250)<120&&Math.abs(y-860)<90)&&!(x>860&&x<1050&&y>690&&y<800))}},
leste:{n:'Campina do Rio',out:1,fl:'grass',sp:[130,700],pt:[{x:40,y:700,to:'v',tx:1500,ty:700,n:'Vila'}],l:[[300,300,620,MO],[1000,300,620,MO],[300,800,620,MO],[1000,800,620,MO]],
 dr0:c=>{for(let i=0;i<30;i++)wash(c,blob(r(100,1500),r(100,1000),r(60,160),.3,10),'#6a7c40',.1,2);trail(c,LR,60);const p=blob(560,300,100,.15,18,.7);fill(c,p,'#17323c');ink(c,p,2.4);for(let i=0;i<14;i++){const x=r(480,640),y=r(260,340);line(c,[x,y],[x+r(10,22),y],1.2,'rgba(160,200,210,.4)')}for(let i=0;i<260;i++){const x=r(40,1560),y=r(40,1060);if(dist(LR,x,y)>50)ov(c,x,y,2.4,2.4,['#e8d878','#d8a0c8','#f0f0e8','#a0b8e8'][i%4],.2)}},
 dr:(c,so,oc)=>{for(let i=0;i<8;i++){const a=i/8*TAU;stone(c,so,1100+Math.cos(a)*140,380+Math.sin(a)*140,22+r(0,8))}rr(c,1070,355,60,50,'#6f6e66',2);for(let i=0;i<4;i++)line(c,[1080+i*14,365],[1084+i*14,395],1.4,'rgba(235,170,60,.6)');tr(c,so,oc,300,420,56);post(c,120,650);forest(c,so,oc,120,(x,y)=>dist(LR,x,y)>80&&Math.hypot(x-1100,y-380)>220&&Math.hypot(x-560,y-300)>150&&Math.hypot(x-300,y-420)>90)}},
sul:{n:'Bosque do Sul',out:1,fl:'grass',sp:[930,130],pt:[{x:930,y:40,to:'v',tx:938,ty:915,n:'Vila'}],l:[[930,200,500,MO],[500,500,500,MO],[1200,500,500,MO],[800,900,500,MO],[860,690,380,'rgba(255,150,50,.3)']],
 dr0:c=>trail(c,SR,56),
 dr:(c,so,oc)=>{tent(c,so,690,610,100,76,'#8a7a58');tent(c,so,980,690,96,72,'#7a8a62');for(const[x,y,w]of[[790,760,70],[890,620,70],[900,770,60]])rr(c,x,y,w,16,'#6a4a2c',1.6);for(let i=0;i<9;i++){const a=i/9*TAU;ov(c,860+Math.cos(a)*24,690+Math.sin(a)*24,6,5,'#7a7a74',1.2)}glow(c,860,690,70,'rgba(255,170,60,.8)');for(let i=0;i<3;i++){const fx=850+i*10;fill(c,[[fx-6,696],[fx,676-i%2*6],[fx+6,696]],'#ffb23a');fill(c,[[fx-3,696],[fx,686],[fx+3,696]],'#fff0a0')}so.push(cir(860,690,26,8));for(const q of[[1150,250,230,30],[1150,250,30,170],[1300,340,90,30],[1180,470,150,26]]){rr(c,...q,'#7a776c',2.4);for(let u=q[0]+14;u<q[0]+q[2];u+=26)line(c,[u,q[1]+3],[u,q[1]+q[3]-3],.8,'rgba(30,26,20,.6)');so.push(rc(...q))}stone(c,so,1260,420,16);post(c,960,110);forest(c,so,oc,380,(x,y)=>dist(SR,x,y)>75&&Math.hypot(x-860,y-690)>200&&!(x>1100&&x<1420&&y>200&&y<520))}}});
Object.assign(HM,{
capela:{f:[['altar',760,340,80,80],['offer',560,350,100,44],['offer',940,350,100,44],['table',560,480,160,44,'n'],['table',880,480,160,44,'n'],['table',560,570,160,44,'n'],['table',880,570,160,44,'n'],['rug',730,430,140,250],['chest',1020,690,70,50]],l:[[800,400,320,'rgba(255,190,80,.3)'],[620,540,240],[980,540,240]],s:[['hum',800,400,420,.2],['wind',800,500,500,.08]]},
estabulo:{f:[['hay',520,340,120,90],['hay',660,340,100,90],['hay',1000,340,90,120],['planks',760,340,200,40],['crate',540,640,70,60],['barrel',620,650,44],['hay',900,620,120,100],['sack',700,690,50,50]],l:[[600,420,300],[1020,420,260],[760,640,300]],s:[['creak',800,500,500,.5,.05],['wind',800,500,600,.15]]}});
home('Capela de Salgueiral','capela','capela');home('Estábulo','estabulo','estabulo');
SP.capela.pt=[{x:1070,y:440,to:'cemiterio',tx:800,ty:960,n:'Cemitério'}];
const CP=[[800,1040],[800,860],[800,520],[800,330]];
SP.cemiterio={n:'Cemitério de Salgueiral',out:1,fl:'grass',sp:[800,960],pt:[{x:800,y:1030,to:'capela',tx:1020,ty:470,n:'Capela'}],l:[[300,300,620,MO],[1100,300,620,MO],[300,800,620,MO],[1100,800,620,MO]],
dr0:c=>{trail(c,CP,56)},
dr:(c,so,oc)=>{bld(c,so,oc,800,220,240,150,'#6d6a60');for(const y of[470,600,730,860])for(const x of[300,420,540,1060,1180,1300])stone(c,so,x+r(-12,12),y+r(-10,10),13+r(0,6));forest(c,so,oc,140,(x,y)=>(x<230||x>1370||y<120&&Math.abs(x-800)>180)&&dist(CP,x,y)>80)}};
SND.cemiterio=[['wind',800,500,900,.3],['hoot',800,250,900,.8,.06],['crow',400,300,600,.7,.06],['cricket',300,900,520,.8,.5]];
for(const k in SP)SCN[k]=SP[k].n;
function flo(c,s,X,Y,w,h){const t=s.fl;c.fillStyle=FL[t];c.fillRect(X,Y,w,h);
 if(t==='wood')for(let y=Y;y<Y+h;y+=26){line(c,[X,y],[X+w,y+r(-1,1)],1.1,'rgba(30,18,8,.5)');for(let x=X+r(0,90);x<X+w;x+=r(70,150))line(c,[x,y],[x+r(-1,1),y+26],1,'rgba(30,18,8,.4)')}
 else if(t==='stone')for(let y=Y;y<Y+h;y+=42)for(let x=X+(y/42%2)*21;x<X+w;x+=42){const p=blob(x+21,y+21,18,.12,8);fill(c,p,`hsl(40,6%,${r(40,50)}%)`);ink(c,p,.9,'rgba(30,26,20,.6)')}
 else{for(let i=0;i<w*h/2200;i++)wash(c,blob(r(X,X+w),r(Y,Y+h),r(14,50),.4,10),t==='grass'?['#3f5028','#5d6e3a','#4a5a30'][i%3]:['#5b4a2e','#7b6644','#4f3f26'][i%3],.1,2);if(t==='grass')for(let i=0;i<w*h/1100;i++){const x=r(X,X+w),y=r(Y,Y+h);line(c,[x,y],[x+r(-3,3),y-r(4,9)],.8,'rgba(30,45,18,.6)')}}}
function fur(c,a,so,oc){const[t,x,y,w,h=w,o='']=a;OB[t](c,x,y,w,h,o);if(!NS.includes(t))so.push(rc(x,y,w,h))}
// cenários redesenhados
const ART=(()=>{
const poly=(c,p,col,w=2,a=1.5)=>{const q=wob(p,a);fill(c,q,col);if(w)ink(c,q,w)},box=(c,x,y,w,h,col,l=2)=>{fill(c,rc(x+6,y+7,w,h),'rgba(0,0,0,.34)');poly(c,rc(x,y,w,h),col,l)},
disc=(c,x,y,q,col,l=1.8)=>{fill(c,blob(x+4,y+6,q,.04,18),'rgba(0,0,0,.34)');const p=blob(x,y,q,.06,22);fill(c,p,col);if(l)ink(c,p,l)},
hard=(so,x,y,w,h)=>so.push(rc(x,y,w,h)),wall=(c,so,oc,x,y,w,h,col)=>{const q=rc(x,y,w,h);box(c,x,y,w,h,col,2.4);so.push(q);oc(q)},
stroke=(c,p,w,col)=>{c.strokeStyle=col;c.lineWidth=w;c.lineCap=c.lineJoin='round';path(c,p,false);c.stroke()},
root=(c,a,b,w,col='#3f2f1f',j=34)=>{let p=[a];for(let i=1;i<=6;i++){const t=i/6;p.push([a[0]+(b[0]-a[0])*t+r(-j,j)*(i<6),a[1]+(b[1]-a[1])*t+r(-j,j)*(i<6)])}for(let i=0;i<6;i++){const k=w*(1-i*.14);stroke(c,[p[i],p[i+1]],k+4,'#0e0a06');stroke(c,[p[i],p[i+1]],k,col);stroke(c,[p[i],p[i+1]],k*.18,'rgba(190,160,110,.28)')}},
candle=(c,x,y,q=60)=>{glow(c,x,y,q,'rgba(255,170,60,.55)');disc(c,x,y,9,'#6a4a24',1.4);disc(c,x,y,4,'#ffe6a0',0)},
lantern=(c,x,y)=>{glow(c,x,y,95,'rgba(255,180,80,.5)');disc(c,x,y,17,'#ffdca0',1.6);for(const d of[-7,0,7])line(c,[x-14,y+d],[x+14,y+d],.8,'rgba(150,80,20,.7)')},
planks=(c,x,y,w,h,col,v)=>{poly(c,rc(x,y,w,h),col,2);if(v)for(let u=x+20;u<x+w;u+=22)line(c,[u,y+2],[u,y+h-2],1,'rgba(15,8,3,.6)');else for(let u=y+20;u<y+h;u+=22)line(c,[x+2,u],[x+w-2,u],1,'rgba(15,8,3,.6)')},
cup=(c,x,y)=>{disc(c,x,y,8,'#8a7a5a',1);disc(c,x,y,4,'#2a1a0c',0)},
table=(c,so,x,y,w,h)=>{box(c,x,y,w,h,'#5e3c20');planks(c,x+4,y+4,w-8,h-8,'#6b4524',h>w);for(let i=0;i<4;i++)cup(c,x+r(16,w-16),y+r(14,h-14));candle(c,x+w/2,y+h/2,48);hard(so,x,y,w,h)},
chair=(c,x,y)=>{box(c,x-14,y-14,28,28,'#4e321a',1.6);line(c,[x-10,y],[x+10,y],2,'#2c1a0c')},
barrel=(c,so,x,y,q=24)=>{disc(c,x,y,q,'#5a3a20');ink(c,blob(x,y,q*.62,.05,16),1.4);line(c,[x-q,y],[x+q,y],1.2);hard(so,x-q*.8,y-q*.8,q*1.6,q*1.6)},
bed=(c,so,x,y,w,h)=>{box(c,x,y,w,h,'#4a2f1a');poly(c,rc(x+10,y+10,w-20,38),'#cbb892');const C=['#3f5a48','#8a4a30','#a89a78','#4a5a6a'];for(let i=0;i<8;i++)poly(c,rc(x+6+(i%2)*(w/2-6),y+56+(i>>1)*(h-64)/4,w/2-6,(h-64)/4),C[(i*3)%4],1,.8);hard(so,x,y,w,h)},
rug=(c,x,y,w,h,col)=>{poly(c,rc(x,y,w,h),col,1.6);ink(c,rc(x+10,y+10,w-20,h-20),2,'rgba(220,180,110,.55)')},
stones=(c,x,y,w,h)=>{for(let v=y;v<y+h;v+=24)for(let u=x;u<x+w;u+=28)disc(c,u+14+r(-4,4),v+12+r(-3,3),r(13,17),['#57524a','#6a645a','#48443e'][R()*3|0],1.2)},
fire=(c,x,y)=>{glow(c,x,y,190,'rgba(255,130,30,.55)');for(let i=0;i<14;i++)disc(c,x+r(-22,22),y+r(-22,22),r(5,11),['#ff8a1e','#ffc040','#8a2a08'][i%3],0)},
crystal=(c,x,y)=>{glow(c,x,y,230,'rgba(255,180,50,.55)');poly(c,[[x,y-42],[x+22,y-18],[x+18,y+18],[x,y+30],[x-18,y+18],[x-22,y-18]],'#ffb62e',2.4,.6);line(c,[x,y-42],[x,y+30],1.4,'#fff0b0');line(c,[x-22,y-18],[x+18,y+18],1,'#fff0b0')},
shade=(c,x,y,q,a=.6)=>{const g=c.createRadialGradient(x,y,q*.45,x,y,q);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,`rgba(0,0,0,${a})`);c.fillStyle=g;c.fillRect(0,0,W,H)},
leaves=(c,x,y,q,n,col)=>{for(let i=0;i<n;i++)fill(c,blob(x+r(-q,q),y+r(-q,q),r(5,13),.5,8),col[i%col.length])};
return{
taverna(c,so,oc){const WC='#4a3320';planks(c,262,182,1076,716,'#6e4a2a',1);
 poly(c,rc(1008,182,330,234),'#585650');for(let y=190;y<400;y+=42)for(let x=1016;x<1320;x+=44)ink(c,rc(x,y,42,40),.8,'rgba(20,18,14,.6)');
 wall(c,so,oc,996,180,18,185,WC);wall(c,so,oc,1085,416,255,18,WC);
 box(c,1105,184,150,78,'#66605a');stones(c,1108,188,140,60);fire(c,1180,232);hard(so,1105,184,150,78);table(c,so,1085,310,180,56);
 box(c,520,186,330,44,'#3e2814');for(let x=535;x<840;x+=24)disc(c,x,208,8,['#8a6a3a','#5a7a5a','#8a3a2a'][x%3],1);hard(so,520,186,330,44);barrel(c,so,300,220);barrel(c,so,420,220,32);
 box(c,340,316,440,44,'#7a4e28');box(c,340,240,42,90,'#7a4e28');hard(so,340,316,440,44);hard(so,340,240,42,90);for(let x=390;x<780;x+=58)disc(c,x,392,15,'#8a5a2e');for(let x=400;x<760;x+=90)cup(c,x,336);
 rug(c,352,540,100,190,'#6a2a20');box(c,262,470,76,210,'#5a554e');stones(c,264,474,70,200);fire(c,326,575);hard(so,262,470,76,210);disc(c,405,500,30,'#5e3c20');chair(c,400,760);
 table(c,so,610,500,300,62);for(let x=640;x<900;x+=78){chair(c,x,476);chair(c,x,588)}
 for(const X of[630,890]){table(c,so,X,630,90,160);for(const d of[-30,120])box(c,X+d,638,22,144,'#4a2e18')}
 for(const X of[660,960]){disc(c,X,852,38,'#6b4524',2.4);candle(c,X,852,45);for(const[a,b]of[[-52,-18],[52,-18],[-48,30],[48,30]])chair(c,X+a,852+b);hard(so,X-28,824,56,56)}
 const st=[[1340,450]];for(let i=0;i<=10;i++){const a=-1.57-i/10*1.57;st.push([1250+Math.cos(a)*140,590+Math.sin(a)*140])}st.push([1110,640],[1150,700],[1340,700]);poly(c,st,'#7d5530',4);for(let x=1140;x<1330;x+=22)line(c,[x,480],[x,696],1,'rgba(30,16,6,.5)');rug(c,1240,510,84,160,'#5e2c24');
 for(const[x,y]of[[1290,520],[1275,580]]){disc(c,x,y,29,'#7a3a22');disc(c,x,y,22,'#d8c49a',1);hard(so,x-24,y-24,48,48)}disc(c,1300,645,17,'#a8702e');line(c,[1300,645],[1270,610],6,'#5a3a1a');
 planks(c,1185,728,112,162,'#3a2512');for(let y=740;y<885;y+=18)line(c,[1190,y],[1292,y],7,'#7a5632');wall(c,so,oc,1170,724,14,170,WC);wall(c,so,oc,1298,724,14,170,WC);
 for(const p of[[290,230],[290,420],[500,262],[800,262],[1092,462],[1312,462],[1315,705],[290,830]])lantern(c,...p);shade(c,800,540,820,.45)},
serraria(c,so,oc){const water=rc(200,200,175,680);poly(c,water,'#142430',3,4);for(let i=0;i<130;i++){const x=r(210,355),y=r(210,860);line(c,[x,y],[x+r(8,20),y+r(-4,4)],1.2,'rgba(140,180,200,.4)')}so.push(water);for(let y=215;y<880;y+=34)disc(c,378+r(-6,8),y,r(10,19),'#3a3c36');
 for(let i=0;i<22;i++)wash(c,blob(r(700,1250),r(450,840),r(25,70),.5,12),'#1c140c',.16,2);
 planks(c,385,440,200,230,'#4e3822');planks(c,420,210,340,235,'#3f2c1a',1);for(const x of[420,590,748]){box(c,x,210,14,235,'#2e1e10')}box(c,420,205,342,30,'#4a5038');
 planks(c,555,440,100,320,'#553c24',1);for(const x of[572,636])line(c,[x,440],[x,760],6,'#2a1c0e');
 disc(c,605,420,100,'#8a9096',3);for(let i=0;i<34;i++){const a=i/34*TAU;line(c,[605+Math.cos(a)*92,420+Math.sin(a)*92],[605+Math.cos(a+.2)*112,420+Math.sin(a+.2)*112],3,'#b8bec4')}disc(c,605,420,24,'#4a4038');ink(c,blob(605,420,60,.02,30),1.2);
 box(c,575,440,60,240,'#6a4524');disc(c,605,682,30,'#b88c56');ink(c,blob(605,682,16,.1,12),1);hard(so,505,330,200,180);hard(so,575,500,60,200);
 planks(c,1000,212,290,188,'#5e4228');wall(c,so,oc,986,198,318,16,'#4a3320');wall(c,so,oc,986,214,16,200,'#4a3320');wall(c,so,oc,1290,214,16,200,'#4a3320');wall(c,so,oc,986,398,120,16,'#4a3320');wall(c,so,oc,1184,398,122,16,'#4a3320');
 table(c,so,1090,262,110,56);for(let i=0;i<4;i++)poly(c,rc(1096+i*24,270+(i%2)*18,20,26),'#e0d2ac',1);barrel(c,so,1030,245);
 const pile=(x,y,w,n)=>{for(let i=0;i<n;i++){box(c,x,y+i*24,w,22,'#5c3e22',1.6);disc(c,x+w-4,y+i*24+11,11,'#b58a54',1.2)}hard(so,x,y,w,n*24)};pile(1310,205,78,8);pile(1215,470,160,4);pile(1190,740,180,5);pile(460,762,170,4);
 for(const[x,y,q]of[[1300,620,34],[900,500,24],[1040,650,30],[720,800,28],[960,815,32],[860,300,30]]){glow(c,x,y,q*3.2,'rgba(150,80,230,.3)');for(let i=0;i<7;i++){const a=i*.9+r(-.3,.3),e=[x+Math.cos(a)*q*2.3,y+Math.sin(a)*q*2.3];root(c,[x,y],e,q*.45,'#3a2440',9);line(c,[x,y],e,1.4,'rgba(190,130,255,.6)')}disc(c,x,y,q,'#b89058',2.4);ink(c,blob(x,y,q*.6,.08,16),1);ink(c,blob(x,y,q*.3,.1,10),1);hard(so,x-q*.7,y-q*.7,q*1.4,q*1.4)}
 lantern(c,450,455);shade(c,800,540,820,.5)},
tome(c,so,oc){const WC='#46301c';planks(c,452,302,696,496,'#5c3d22');
 wall(c,so,oc,690,300,16,140,WC);wall(c,so,oc,450,526,190,16,WC);bed(c,so,478,330,112,180);box(c,610,330,60,54,'#5a3a1e');candle(c,640,356,120);hard(so,610,330,60,54);rug(c,605,400,62,120,'#5a3a40');
 box(c,745,306,170,46,'#4a2e16');for(let x=765;x<900;x+=34)disc(c,x,328,13,['#8a5a32','#6a6a5a','#9a6a3a','#5a4a32'][(x/34|0)%4]);hard(so,745,306,170,46);barrel(c,so,955,340,26);
 disc(c,1055,362,46,'#5a3c20',3);disc(c,1055,362,34,'#2c4a58',1.4);hard(so,1015,322,80,80);chair(c,985,420);
 box(c,1070,440,78,180,'#57524a');stones(c,1072,444,72,170);stones(c,1040,440,30,48);stones(c,1040,580,30,44);fire(c,1052,532);hard(so,1040,440,108,184);
 table(c,so,815,520,105,165);for(const[x,y]of[[822,530],[860,570],[828,630]]){poly(c,rc(x,y,38,44),'#ddcb9e',1,2);ink(c,blob(x+19,y+18,11,.4,10),1);line(c,[x+6,y+34],[x+32,y+32],1)}chair(c,792,600);chair(c,942,600);chair(c,868,708);chair(c,868,496);
 box(c,458,590,66,140,'#5a3a1e');disc(c,490,618,20,'#7a5a2e');candle(c,490,690,110);hard(so,458,590,66,140);rug(c,560,605,66,120,'#4a3018');barrel(c,so,486,766);barrel(c,so,1100,690,28);box(c,1070,730,70,56,'#5a3a1e');hard(so,1070,730,70,56);shade(c,800,550,520,.55)},
moinho(c,so,oc){glow(c,200,540,420,'rgba(40,90,150,.35)');for(let i=0;i<90;i++){const x=r(40,250),y=r(150,950);line(c,[x,y],[x+r(-8,8),y+r(10,26)],1.2,'rgba(110,160,210,.35)')}
 for(const q of[190,160]){c.save();c.translate(235,540);c.scale(.42,1);ink(c,cir(0,0,q),9,'#3a2a18');c.restore()}for(let i=-6;i<=6;i++)line(c,[170,540+i*28],[292,540+i*28+8],9,'#4a3620');line(c,[235,540],[300,540],16,'#2a1e10');
 poly(c,rc(302,202,996,676),'#262c36');for(let y=212;y<870;y+=52)for(let x=312;x<1290;x+=60)ink(c,rc(x,y,58,50),.8,'rgba(8,10,16,.7)');
 for(const[x,y,w,h,v]of[[310,230,190,200],[330,470,130,330,1],[540,400,200,110],[880,330,230,130],[1150,400,90,260,1],[1040,560,240,90],[360,750,240,100],[1090,720,180,130],[640,240,300,80]]){planks(c,x,y,w,h,'#3d2e20',v);for(let i=0;i<3;i++)fill(c,blob(x+r(0,w),y+r(0,h),r(6,18),.6,9),'#0c0e14')}
 const hole=blob(820,510,52,.35,14);fill(c,hole,'#030406');ink(c,hole,3);for(let i=0;i<6;i++)root(c,[r(700,940),r(430,590)],[r(700,940),r(430,590)],11,'#46321e',8);
 let i=0;for(const[x,y,n]of[[520,340,'❄'],[1080,340,'🌱'],[520,700,'☀'],[1080,700,'🍂']]){box(c,x-34,y-34,68,68,'#5a5e66');disc(c,x,y,24,'#474b54');line(c,[x,y],[x+12,y-44],9,'#6a4a2a');disc(c,x+12,y-44,8,'#8a8e96');c.font='26px serif';c.textAlign='center';c.fillStyle='#e8ddc0';c.fillText(n,x,y+60);hard(so,x-28,y-28,56,56)}
 box(c,760,214,96,62,'#6a4220');for(const x of[780,836])line(c,[x,214],[x,276],5,'#8a8e90');candle(c,745,240,90);hard(so,760,214,96,62);line(c,[1010,222],[1130,222],8,'#c4ccd4');line(c,[1034,208],[1034,238],7,'#8a6a2a');
 planks(c,900,700,120,155,'#1a1208');for(let y=714;y<850;y+=20)line(c,[906,y],[1014,y],8,'#4a3622');glow(c,960,730,90,'rgba(120,200,150,.25)');wall(c,so,oc,884,696,14,166,'#33281a');wall(c,so,oc,1022,696,14,166,'#33281a');
 for(let y=215;y<335;y+=24)line(c,[1205,y],[1248,y],6,'#7a5a34');for(const x of[1205,1248])line(c,[x,205],[x,340],7,'#4a3620');
 for(const[x,y]of[[320,230],[300,860],[1285,640],[640,205],[1150,865]])leaves(c,x,y,34,30,['#1e3020','#2c4228','#3a4a24']);shade(c,800,540,800,.6)},
porao(c,so,oc){poly(c,rc(302,182,996,696),'#27302c');for(let y=192;y<870;y+=40)for(let x=310;x<1280;x+=48)ink(c,rc(x+(y%80?20:0),y,46,38),.8,'rgba(6,10,8,.7)');
 for(let i=0;i<38;i++)wash(c,blob(r(340,1260),r(230,830),r(30,90),.45,12),'#0f3430',.22,2);for(const[x,y]of[[520,500],[1120,330],[620,720],[1190,240]])glow(c,x,y,130,'rgba(90,230,140,.32)');
 for(const q of[210,190,130,112])ink(c,cir(800,510,q),1.6,'rgba(210,170,80,.55)');for(let i=0;i<12;i++){const a=i/12*TAU;line(c,[800+Math.cos(a)*112,510+Math.sin(a)*112],[800+Math.cos(a)*210,510+Math.sin(a)*210],1.4,'rgba(210,170,80,.45)')}
 for(const x of[470,800,1130]){poly(c,rc(x-34,184,68,54),'#12100c',4);if(x==800)candle(c,x,214,90)}
 for(let i=0;i<26;i++){const x=i%2?r(310,1290):i%4?305:1295,y=i%2?185:r(200,860);root(c,[x,y],[x+(800-x)*r(.08,.42),y+(510-y)*r(.08,.42)],r(5,12),'#0c0806',30)}
 for(const[x,y]of[[640,250],[650,330],[590,420],[470,470],[360,430],[540,210]])root(c,[430,300],[x,y],34,'#453424',24);for(let i=0;i<14;i++)root(c,[430,300],[430+r(-130,130),300+r(-120,120)],10,'#5a452e',22);disc(c,430,300,52,'#3a2a1c',3);hard(so,340,220,200,180);
 for(const q of[92,76])box(c,800-q,510-q,q*2,q*2,'#4a4c40');box(c,752,462,96,96,'#706650');disc(c,800,512,34,'#3a3226');hard(so,740,450,120,120);crystal(c,800,500);
 const desk=(x,y,w,h)=>{table(c,so,x,y,w,h);for(let i=0;i<3;i++)poly(c,rc(x+10+r(0,w-50),y+10+r(0,h-52),30,38),'#d8c494',1,2)};desk(1140,500,100,180);desk(1010,772,150,80);
 box(c,308,520,44,210,'#3e2a16');for(let y=535;y<720;y+=30)disc(c,330,y,11,'#7a5a34');hard(so,308,520,44,210);for(const[x,y]of[[390,770],[430,810]])barrel(c,so,x,y,20);
 planks(c,730,736,140,142,'#3a3c36');for(let y=750;y<875;y+=22)line(c,[736,y],[864,y],9,'#6a665a');for(const x of[708,892])candle(c,x,780,110);shade(c,800,520,740,.6)},
santuario(c,so){const X=800,Y=550;for(const q of[100,150,205])ink(c,cir(X,Y,q),2.4,'rgba(170,165,130,.5)');
 for(let i=0;i<11;i++){const a=i/11*TAU+.2;root(c,[X+Math.cos(a)*40,Y+Math.sin(a)*40],[X+Math.cos(a+r(-.3,.3))*r(220,320),Y+Math.sin(a+r(-.3,.3))*r(220,320)],9,'#07090a',26)}
 for(let i=0;i<44;i++){const a=i/44*TAU;if(Math.abs(a-Math.PI/2)<.3)continue;const q=r(322,360);root(c,[X+Math.cos(a-.25)*(q+90),Y+Math.sin(a-.25)*(q+90)],[X+Math.cos(a+.3)*(q-6),Y+Math.sin(a+.3)*(q-6)],r(28,54),['#4a3824','#3c3020','#54412a'][i%3],22)}
 for(const q of[68,54])disc(c,X,Y,q,'#6e6a5a',2.6);disc(c,X,Y,40,'#8a8470');for(let i=0;i<8;i++){const a=i/8*TAU;ink(c,blob(X+Math.cos(a)*18,Y+Math.sin(a)*18,11,.1,10),1.2)}so.push(cir(X,Y,56,12));
 poly(c,[[740,262],[800,175],[860,262]],'#120a06',5);for(const[x,y]of[[775,252],[800,232],[826,250]])candle(c,x,y,70);
 for(const[x,y]of[[625,330],[975,330],[525,500],[1075,520],[545,680],[1055,690],[710,845],[890,845]]){candle(c,x,y,100);leaves(c,x+r(-30,30),y+28,20,9,['#3a5a2a','#8a6aa0','#c8a84a'])}
 for(let i=0;i<3;i++)line(c,[735,830+i*22],[865,830+i*22],10,'#5a574c');for(let i=0;i<34;i++){const x=i%2?r(380,620):r(980,1220),L=r(70,260);stroke(c,[[x,80],[x+r(-14,14),80+L*.5],[x+r(-18,18),80+L]],2,'#4a5c28');for(let y=90;y<80+L;y+=14)fill(c,blob(x+r(-10,10),y,r(3,6),.4,7,1.8),'#62782e')}shade(c,X,Y,560,.65)},
clareira(c,so){poly(c,rc(142,112,1316,876),'#10170f',0);for(let i=0;i<220;i++)wash(c,blob(r(180,1420),r(150,950),r(20,60),.5,10),['#1c2a1a','#26301c','#141c16','#2a261c'][i%4],.22,2);
 const trail=[[690,1060],[740,900],[660,760],[690,620],[780,500],[745,360],[830,220],[860,60]];for(const[w,col]of[[120,'rgba(90,82,66,.35)'],[76,'rgba(122,112,90,.55)'],[34,'rgba(160,150,124,.25)']])stroke(c,wob(trail,9,false),w,col);for(let i=0;i<420;i++){const[x,y]=trail[i%7],[u,v]=trail[i%7+1],t=R();fill(c,blob(x+(u-x)*t+r(-40,40),y+(v-y)*t,r(2,5),.4,7),'rgba(170,165,145,.45)')}
 const br=[[1300,110],[1200,320],[1150,520],[1080,700],[900,880],[840,1040]];for(const[w,col]of[[170,'#0c141c'],[120,'#122232']])stroke(c,wob(br,8,false),w,col);for(let i=0;i<150;i++){const[x,y]=br[i%5],[u,v]=br[i%5+1],t=R(),px=x+(u-x)*t+r(-55,55),py=y+(v-y)*t;line(c,[px,py],[px+(u-x)*.08,py+(v-y)*.08],1.2,'rgba(130,170,210,.4)');if(i%4==0)disc(c,px+(i%8?72:-72),py,r(10,20),'#3c4850')}
 const rock=(x,y,q)=>{const p=blob(x,y,q,.22,9);fill(c,p.map(([a,b])=>[a+12,b+14]),'rgba(0,0,0,.5)');fill(c,p,'#4a545c');ink(c,p,2.6);fill(c,blob(x-q*.2,y-q*.25,q*.55,.3,7),'#66727c');for(let i=0;i<3;i++)line(c,[x,y],p[i*3],1.2);leaves(c,x-q*.5,y+q*.4,q*.3,8,['#33482c']);so.push(p)};
 rock(1000,290,70);rock(470,720,74);rock(440,420,34);rock(520,455,24);rock(960,840,30);
 const lg=[[760,615],[1050,760],[1028,806],[738,658]];box(c,0,0,0,0,'#000',0);fill(c,lg.map(([a,b])=>[a+10,b+14]),'rgba(0,0,0,.5)');poly(c,lg,'#4a3a28',3,3);for(let i=1;i<5;i++)line(c,[760-i*4,615+i*9],[1050-i*4,760+i*9],1.4,'#1e140a');disc(c,752,638,24,'#8a6c48');so.push(lg);
 for(const[a,b]of[[[150,200],[520,400]],[[150,860],[380,760]],[[1440,900],[1180,800]],[[560,120],[640,260]],[[1440,520],[1270,600]]])root(c,a,b,34,'#2e2418');
 for(let i=0;i<150;i++){const k=i%4,x=k<2?r(150,1450):k==2?r(150,340):r(1310,1450),y=k==0?r(110,220):k==1?r(920,985):r(110,985);if(Math.abs(x-760)<150)continue;leaves(c,x,y,44,14,['#0f1e18','#183026','#223c30','#2c4a36'])}
 glow(c,780,480,430,'rgba(140,170,230,.2)');shade(c,800,550,760,.7)}
}})();
// praça, lanternas, ponte e barco
function decorVila(){const cx=650,cy=560;
for(let y=360;y<760;y+=15)for(let x=450;x<850;x+=17){const X=x+(y%2)*6,d=Math.hypot(X-cx,(y-cy)*1.08);if(d>190||((X-cx)/135)**2+((y-cy)/108)**2<1||inHouse(X,y,12))continue;const p=blob(X+r(-4,4),y+r(-3,3),r(6,8.5),.22,9,.8);fill(b,p,`hsl(34,16%,${r(34,50)}%)`);ink(b,p,.8,'rgba(30,22,12,.6)')}
for(let i=0;i<10;i++){const a=i/10*TAU+.15,ex=cx+Math.cos(a)*190,ey=cy+Math.sin(a)*170;line(b,[cx,cy],[ex,ey],1,'#2a1c10');for(let k=1;k<4;k++){const x=cx+(ex-cx)*k/3.4,y=cy+(ey-cy)*k/3.4,on=(i+k)%2;if(on)halo(b,x,y,34,'rgba(255,170,60,.55)');const q=blob(x,y,7,.08,12);fill(b,q,on?'#ffc868':'#2c2a28');ink(b,q,1.4);line(b,[x-6,y],[x+6,y],.7,'rgba(90,40,10,.7)')}}
const top=[[1038,468],[1090,460],[1150,457],[1225,466]],p=wob([...top,[1225,534],[1150,545],[1090,542],[1038,532]],2);fill(b,p,'#77746c');ink(b,p,3);for(let y=470;y<532;y+=11)for(let x=1042+(y%2)*7;x<1218;x+=16){const q=blob(x+6,y+4,7,.15,8,.65);ink(b,q,.9,'rgba(30,28,24,.75)')}
for(const y of[461,539])for(const x of[1065,1130,1195]){halo(b,x,y,36,'rgba(255,180,80,.6)');const q=blob(x,y,8,.08,9);fill(b,q,'#ffd07a');ink(b,q,2.4)}
const boat=[[1062,780],[1085,800],[1090,850],[1076,872],[1062,848]];fill(b,wob(boat,1.5),'#5a3c22');ink(b,boat,2.4);for(const y of[808,826,844])line(b,[1064,y],[1088,y],3,'#2e1e10')}
function halo(c,x,y,q,col){const k=c.createRadialGradient(x,y,0,x,y,q);k.addColorStop(0,col);k.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=k;c.fillRect(x-q,y-q,2*q,2*q)}
function build(id){const s=SP[id];seed=id.length*131+7;const B=mk(W,H),c=B.getContext('2d'),sg=[],so=[],oc=p=>p.forEach((q,i)=>sg.push([...q,...p[(i+1)%p.length]])),wl=a=>{const q=rc(...a);oc(q);so.push(q);const k=wob(q,2);fill(c,k,s.wc);ink(c,k,2.2)},S={base:B,segs:sg,solids:so,bound:null};
 c.fillStyle='#0b0a08';c.fillRect(0,0,W,H);let tl,ex,ey;
 if(s.round){const[X,Y,Q]=s.round;c.fillStyle=s.wc;c.beginPath();c.arc(X,Y,Q+28,0,TAU);c.fill();c.save();c.beginPath();c.arc(X,Y,Q,0,TAU);c.clip();flo(c,s,X-Q,Y-Q,2*Q,2*Q);c.restore();ink(c,cir(X,Y,Q),3);ink(c,cir(X,Y,Q+28),3);c.fillStyle=FL[s.fl];c.fillRect(X-38,Y+Q-8,76,40);
  for(let i=0;i<56;i++){const a=i/56*TAU,e=(i+1)/56*TAU;if(Math.abs((a+e)/2-Math.PI/2)<.13)continue;sg.push([X+Math.cos(a)*Q,Y+Math.sin(a)*Q,X+Math.cos(e)*Q,Y+Math.sin(e)*Q])}
  S.bound=(x,y)=>Math.hypot(x-X,y-Y)>Q-20&&!(y>Y+Q-70&&Math.abs(x-X)<34);tl=Y-Q-44;ex=X;ey=Y+Q+14}
 else if(s.out){flo(c,s,0,0,W,H);S.bound=(x,y)=>(x<70||x>1530||y<60||y>1040)&&!(s.pt||[]).some(o=>Math.hypot(o.x-x,o.y-y)<70);tl=34}
 else{const[X,Y,w,h]=s.box,K=26,d=s.door;c.fillStyle=s.wc;c.fillRect(X-K,Y-K,w+2*K,h+2*K);flo(c,s,X,Y,w,h);ink(c,wob(rc(X,Y,w,h),2),2.6);ink(c,wob(rc(X-K,Y-K,w+2*K,h+2*K),3),3);
  const ws=[[X-K,Y-K,w+2*K,K],[X-K,Y-K,K,h+2*K],[X+w,Y-K,K,h+2*K]];if(d==null)ws.push([X-K,Y+h,w+2*K,K]);else{ws.push([X-K,Y+h,d-36-X+K,K],[d+36,Y+h,X+w+K-d-36,K]);c.fillStyle=FL[s.fl];c.fillRect(d-36,Y+h-2,72,K+4)}
  for(const a of ws){const q=rc(...a);oc(q);so.push(q)}tl=Y-K-14;ex=d;ey=Y+h+14}
 if(ART[id])ART[id](c,so,oc);else{(s.walls||[]).forEach(wl);s.dr0&&s.dr0(c,so,oc);(s.f||[]).forEach(a=>fur(c,a,so,oc));s.dr&&s.dr(c,so,oc)}
 for(const[x,y]of s.l||[]){c.fillStyle='rgba(255,220,140,.9)';c.beginPath();c.arc(x,y,3.5,0,TAU);c.fill()}
 c.font="italic 26px 'IM Fell English',Georgia,serif";c.textAlign='center';c.lineWidth=5;c.strokeStyle='rgba(10,8,6,.9)';c.strokeText(s.n,800,tl);c.fillStyle='#e8d8b0';c.fillText(s.n,800,tl);
 PT[id]=[...(s.pt||[])];if(s.round||s.door!=null)PT[id].push({x:ex,y:ey,to:s.ret[0],tx:s.ret[1],ty:s.ret[2],n:'Saída'});return S}
function ensure(id){if(SC[id])return;const S=SC[id]=build(id),s=SP[id];S.gray=null;S.mem=mk(W,H);S.m=S.mem.getContext('2d');const sv=segs;segs=S.segs;S.lit=(s.l||[]).map(([x,y,q,c])=>({x,y,r:q,c,p:los(x,y,q,180)}));segs=sv}
function setScene(id,t){cam=null;pan=null;hoverToken=null;hoverPoi=null;hoverDoor=null;_sightCache=null;ensure(id);const S=SC[id];cur=id;base=S.base;segs=S.segs;solids=S.solids;lit=S.lit;gray=S.gray;mem=S.mem;m=S.m;SB=S.bound;WW=S.w||W;HH=S.h||H;if(zm<minZ())zm=minZ();far=zm<=minZ()+.02;P=ALL.filter(a=>a.sc===id);sel=P.length?(t&&P.includes(t)?P.indexOf(t):0):-1;if(id!=='v')for(const q of P){let n=0;while(n<60&&inside(q.x,q.y)){q.x+=(800-q.x)*.06;q.y+=(560-q.y)*.06;n++}}dirty=true;syncMus();sndScene()}
function nearFree(t){const sp=TK_R*1.55,ok=(x,y)=>x>18&&x<WW-18&&y>18&&y<HH-18&&!inside(x,y)&&!P.some(o=>o!==t&&Math.hypot(o.x-x,o.y-y)<sp);if(ok(t.x,t.y))return false;for(let q=8;q<900;q+=8){const n=Math.max(8,q/5|0);for(let k=0;k<n;k++){const a=k/n*TAU,x=t.x+Math.cos(a)*q,y=t.y+Math.sin(a)*q;if(ok(x,y)){t.x=x;t.y=y;t.goal=null;dirty=true;return true}}}return false}
function enter(t,to,x,y){t.sc=to;t.x=x;t.y=y;t.rx=t.ry=null;t.goal=null;t.path=null;t.cool=1;markLocalMove(t);if(t===P[sel]||t.owner===USER.name){setScene(to,t);nearFree(t);ui()}else{P=ALL.filter(a=>a.sc===cur);if(sel>=P.length)sel=P.length-1;ui()}syncTokenPatch(t,{scene:t.sc,x:t.x,y:t.y})}
function door(p){let n=0;for(const o of PT[cur]||[]){const d=Math.hypot(p.x-o.x,p.y-o.y);if(d<45)n=1;if(d<22&&!p.cool){askDoor(p,o);return}}if(!n)p.cool=0}
const snap=(x,y)=>{const o=(PT[cur]||[]).find(o=>Math.hypot(o.x-x,o.y-y)<36);return o?[o.x,o.y]:[x,y]},spawn=id=>id==='v'?[650*VS,610*VS]:SP[id].sp;
function portals(g){for(const o of PT[cur]||[]){
  const isDoor=canLock(cur,o.to),hov=hoverDoor===o,locked=gm&&isLocked(cur,o.to);
  if(isDoor){
    const r0=hov?20:17;
    g.save();
    g.fillStyle='rgba(0,0,0,.38)';g.beginPath();g.arc(o.x+1.5,o.y+2.5,r0+2,0,TAU);g.fill();
    g.fillStyle=locked?'#3b1815':'#23160c';g.beginPath();g.arc(o.x,o.y,r0,0,TAU);g.fill();
    g.lineWidth=hov?3:2;g.strokeStyle=locked?'#e0523a':(hov?'#ffd36b':'#d8a44e');g.stroke();
    // folhinha da porta de madeira + maçaneta dourada
    g.fillStyle='#784822';g.strokeStyle='#241306';g.lineWidth=1.4;
    g.fillRect(o.x-7,o.y-10,14,20);g.strokeRect(o.x-7,o.y-10,14,20);
    g.beginPath();g.moveTo(o.x-2,o.y-10);g.lineTo(o.x-2,o.y+10);g.moveTo(o.x+2.5,o.y-10);g.lineTo(o.x+2.5,o.y+10);g.stroke();
    g.fillStyle='#ffd36b';g.beginPath();g.arc(o.x+4,o.y+1,2.2,0,TAU);g.fill();
    if(locked){g.font='15px serif';g.textAlign='center';g.fillText('🔒',o.x+13,o.y-10)}
    g.restore();
  }else{
    const k=.5+.5*Math.sin(T*3);g.strokeStyle=`rgba(255,205,100,${.45+.4*k})`;g.lineWidth=2.5;g.setLineDash([6,5]);g.beginPath();g.arc(o.x,o.y,17+k*3,0,TAU);g.stroke();g.setLineDash([]);
  }
  if(cur!=='v'){g.font="italic 15px 'IM Fell English',Georgia,serif";g.textAlign='center';g.fillStyle='#ffd98a';g.fillText(o.n||'Escada',o.x,o.y-26)}
}
 const t=SP[cur]&&SP[cur].trap;if(gm&&t){g.strokeStyle='#d33';g.setLineDash([8,6]);g.lineWidth=3;g.strokeRect(...t);g.setLineDash([]);g.fillStyle='#ff6a5a';g.font="italic 17px 'IM Fell English',Georgia,serif";g.textAlign='center';g.fillText('Armadilha: DES CD 13, 1d6',t[0]+t[2]/2,t[1]+t[3]/2)}}
async function ensureTracksLoaded(){
  if(tracksLoading||Object.keys(TRK).length)return;
  tracksLoading=true;
  try{const mod=await import('./data/tracks.js');Object.assign(TRK,mod.TRK);syncMus()}catch(e){console.error('Erro ao carregar trilhas:',e)}
}

const mkI=s=>{const i=new Image;i.onload=()=>dirty=true;i.src=s;return i};
function mkT(n,sc,x,y,c,k,only,pc,dv,cs,id,owner){
  const t={id:id||('tk-'+(crypto.randomUUID?crypto.randomUUID():Math.random().toString(36).slice(2))),n,sc,x,y,c,k:k||0,only:only||0,pc:!!pc,dv:!!dv,torch:false,goal:null,path:null,cs:cs||null,owner:owner||null,io:false,ini:'',cd:[]};
  if(k&&IMG[k])t.img=mkI(IMG[k]);else if(cs)t.img=mkI(cs);
  return t;
}
const lobo=(n,x,y,k='Lobo')=>[n,'clareira',x,y,'#55524c',k],cult=(n,sc,x,y)=>[n,sc,x,y,'#5a2f48','Cultista'];
const defs=()=>[['Elowen','v',600,590,'#6b4fa0','Elowen',0,1,1],['Faelar','v',690,600,'#3f7a3a','Faelar',0,1,1],['Aldric','v',620,625,'#9a3328','Aldric',0,1,0],['Lyra','v',700,520,'#2f4858','Lyra',0,1,0],
 ['Pardal','v',790,595,'#a07a2c','Pardal'],['Dona Berta','taverna',700,275,'#b4684a','Berta'],['Capitã Brenna','taverna',360,385,'#3f5f8a','Brenna'],['Gaspar Mourão','serraria',820,620,'#6b4a2a','Gaspar'],['Tomé','tome',720,620,'#6a5a3a','Tomé'],['Lili','tome',630,430,'#c08a6a','Lili'],['Salgueira','santuario',800,470,'#5f8a4a','Salgueira','Faelar'],['Irmão Corvin','porao',800,380,'#2a2a38','Corvin'],
 ['Guarda 1','posto',700,450,'#5a6a7a','Guarda'],['Guarda 2','posto',620,640,'#5a6a7a','Guarda'],cult('Cultista 1','moinho',740,760),cult('Cultista 2','moinho',860,760),cult('Cultista 3','porao',640,520),cult('Cultista 4','porao',960,520),cult('Cultista 5','porao',660,700),cult('Cultista 6','porao',940,700),
 lobo('Lobo atroz',800,300,'Lobo atroz'),lobo('Lobo 1',600,400),lobo('Lobo 2',1000,400),lobo('Lobo 3',620,620),lobo('Lobo 4',980,620),['Árvore Desperta','porao',500,330,'#3a2a1a','Árvore Desperta','Mestre'],['Dona Mira','miras',820,610,'#8a6a8a','Dona Mira'],['Osvaldo','ferraria',800,490,'#7a4a30','Osvaldo'],['Cora','padaria',720,590,'#c08a50','Cora'],['Ysolde','curandeira',860,540,'#4f7a5a','Ysolde'],['Teodor','anciao',780,540,'#7a7a8a','Teodor'],['Nando','pescador',800,610,'#4a6a7a','Nando'],['Iara','tecelao',700,560,'#a8453a','Iara'],['Joca','tecelao',760,580,'#4f6f8a','Joca'],['Rudo','serraria',900,500,'#6b4a2a','Rudo'],['Frei Anselmo','capela',800,500,'#c9c0a0','Frei Anselmo'],['Marta','posto',740,570,'#5a6a7a','Marta'],['Bartolo','taverna',880,520,'#9a7a4a','Bartolo'],['Zeca','estabulo',830,560,'#8a6a3a','Zeca'],['Abel','cemiterio',640,560,'#555a60','Abel'],['Esmeralda','sul',830,640,'#5a3a6a','Esmeralda'],['Menino das Lanternas','v',520,560,'#d0a050','Menino das Lanternas'],
 ].map((a,idx)=>{const t=mkT(...a,undefined,'def-'+idx,null);if(t.sc==='v'){t.x*=VS;t.y*=VS}const HP_MAP={'Irmão Corvin':65,'Salgueira':97,'Capitã Brenna':58,'Pardal':27,'Gaspar Mourão':27,'Dona Berta':11,'Tomé':9,'Lili':4,'Árvore Desperta':59,'Lobo atroz':37,'Marta':11};const h=HP_MAP[t.n]||(/^Lobo/.test(t.n)?11:/^Cultista/.test(t.n)?9:/^Guarda/.test(t.n)?11:0);if(h){t.hp=t.n==='Lobo atroz'?25:h;t.hm=h}return t});

function tokenToRow(t){return{id:t.id,name:t.n,scene:t.sc,x:Math.round(t.x*100)/100,y:Math.round(t.y*100)/100,color:t.c||'#6b4fa0',avatar_key:t.k||null,custom_image:t.cs||null,owner:t.owner||null,only_visible:t.only||null,is_pc:!!t.pc,darkvision:!!t.dv,torch:!!t.torch,in_initiative:!!t.io,initiative:t.ini!=null?String(t.ini):'',hp:t.hp!=null?t.hp:null,hp_max:t.hm!=null?t.hm:null,conditions:Array.isArray(t.cd)?t.cd:[],updated_at:new Date().toISOString()}}
function applyRowToToken(t,r,skipXY=false){
  const imgChanged=(t.k||null)!==(r.avatar_key||null)||(t.cs||null)!==(r.custom_image||null);
  t.n=r.name;t.sc=SCN[r.scene]?r.scene:'v';
  if(!skipXY){t.x=+r.x;t.y=+r.y}
  t.c=r.color||'#6b4fa0';t.k=r.avatar_key||0;t.cs=r.custom_image||null;
  t.owner=r.owner||null;t.only=r.only_visible||0;t.pc=!!r.is_pc;t.dv=!!r.darkvision;t.torch=!!r.torch;
  t.io=!!r.in_initiative;t.ini=r.initiative??'';t.hp=r.hp==null?undefined:r.hp;t.hm=r.hp_max==null?undefined:r.hp_max;
  t.cd=Array.isArray(r.conditions)?r.conditions:[];
  if(imgChanged){t.img=t.k&&IMG[t.k]?mkI(IMG[t.k]):(t.cs?mkI(t.cs):null)}
}
function rowToToken(r){const t=mkT(r.name,SCN[r.scene]?r.scene:'v',+r.x,+r.y,r.color,r.avatar_key,r.only_visible,r.is_pc,r.darkvision,r.custom_image,r.id,r.owner);applyRowToToken(t,r,false);return t}

function markLocalMove(t){if(t)localMoveGuard.set(t.id,performance.now())}
function isLocalMoving(t){const ts=localMoveGuard.get(t.id);return !!((drg&&drg.t===t)||(ts&&performance.now()-ts<700))}

let moveBroadcastAt=0,moveDbTimer=null,pendingMoveToken=null;
function queueMoveSync(t){
  if(!t||!canControl(t))return;
  markLocalMove(t);
  const now=performance.now();
  if(supaChannel&&syncReady&&now-moveBroadcastAt>55){
    moveBroadcastAt=now;
    supaChannel.send({type:'broadcast',event:'token_move',payload:{id:t.id,scene:t.sc,x:t.x,y:t.y,by:CLIENT_ID}});
  }
  pendingMoveToken=t;
  if(!moveDbTimer){
    moveDbTimer=setTimeout(()=>{
      moveDbTimer=null;
      if(pendingMoveToken){const q=pendingMoveToken;pendingMoveToken=null;syncTokenPatch(q,{x:Math.round(q.x*100)/100,y:Math.round(q.y*100)/100,scene:q.sc})}
    },450);
  }
}
function flushTokenPos(t){
  if(!t||!canControl(t))return;
  markLocalMove(t);
  if(moveDbTimer){clearTimeout(moveDbTimer);moveDbTimer=null}
  pendingMoveToken=null;
  if(supaChannel&&syncReady)supaChannel.send({type:'broadcast',event:'token_move',payload:{id:t.id,scene:t.sc,x:t.x,y:t.y,by:CLIENT_ID}});
  syncTokenPatch(t,{x:Math.round(t.x*100)/100,y:Math.round(t.y*100)/100,scene:t.sc});
}

async function syncTokenPatch(t,patch){
  if(!supa||!t)return;
  const payload={...patch,updated_at:new Date().toISOString()};
  const{error}=await supa.from('rpg_tokens').update(payload).eq('id',t.id);
  if(error)console.error('Erro ao atualizar token:',error);
}
async function upsertTokenFull(t){
  if(!supa||!t)return;
  const{error}=await supa.from('rpg_tokens').upsert(tokenToRow(t),{onConflict:'id'});
  if(error)console.error('Erro ao salvar token:',error);
}
async function deleteTokenRemote(id){
  if(!supa||!id)return;
  const{error}=await supa.from('rpg_tokens').delete().eq('id',id);
  if(error)console.error('Erro ao excluir token:',error);
}
async function saveTableState(patch){
  if(!supa)return;
  const payload={id:'salgueiral',...patch,updated_at:new Date().toISOString(),updated_by:USER.name};
  const{error}=await supa.from('rpg_state').upsert(payload,{onConflict:'id'});
  if(error){
    if(/pois|npc_sheets/i.test(error.message||'')){
      if(isGM()&&!schemaWarned){schemaWarned=true;toast('Rode o ALTER TABLE em supabase_setup.sql para salvar Pontos (?) e Fichas na nuvem.')}
      const fallback={...payload};delete fallback.pois;delete fallback.npc_sheets;
      if(Object.keys(fallback).length>3)await supa.from('rpg_state').upsert(fallback,{onConflict:'id'});
    }else console.error('Erro ao salvar estado da mesa:',error);
  }
}
function sendPing(x,y){
  const p={scene:cur,x,y,c:PLAYER_COLORS[USER.name]||'#ffd36b',n:USER.name||'Mestre',by:CLIENT_ID};
  PINGS.push({sc:p.scene,x:p.x,y:p.y,c:p.c,n:p.n,t0:performance.now()});
  if(supaChannel&&syncReady)supaChannel.send({type:'broadcast',event:'map_ping',payload:p});
}

function applyPermissions(){
  const g=isGM(),mt=myToken();
  const pwBtn=document.querySelector('[data-p=pw]');
  if(pwBtn)pwBtn.hidden=!g;
  if(!g&&!$('pw').hidden){$('pw').hidden=true;if(pwBtn)pwBtn.setAttribute('aria-expanded','false')}
  const pfBtn=document.querySelector('[data-p=pf]');
  if(pfBtn)pfBtn.hidden=!g;
  if(!g&&!$('pf').hidden){$('pf').hidden=true;if(pfBtn)pfBtn.setAttribute('aria-expanded','false')}
  $('tab-pt').textContent=g?'Tokens':'Meu Token';
  $('pt-title').textContent=g?'Tokens (Mestre)':'Meu Token';
  $('gmbox').hidden=!g;
  $('locks').hidden=!g;
  $('pois-box').hidden=!g;
  $('gmus-wrap').hidden=!g;
  $('dclear').hidden=!g;
  $('go').hidden=!g;
  $('del').hidden=!g;
  $('reset').hidden=!g;
  $('gm-token-opts').hidden=!g;
  $('cds').hidden=!g;
  $('cond-title').hidden=!g;
  $('pt-hint').hidden=!g;
  $('add').hidden=g?false:!!mt;
  $('inx').hidden=!g;
  $('inc').hidden=!g;
  const p=P[sel];
  const editable=!!p&&canControl(p);
  $('pt-empty').hidden=g||!!mt;
  $('pt-editor').hidden=!g&&!mt;
  $('nm').disabled=!editable;
  $('cl').disabled=!editable;
  $('hp').disabled=!editable;
  $('hm').disabled=!editable;
  $('fix').disabled=!editable;
}

function renderPoisList(){
  const box=$('poi-list');if(!box)return;
  if(!isGM()){box.textContent='';return}
  const items=(tableState.pois||[]).filter(q=>q.sc===cur);
  if(!items.length){box.innerHTML='<p style="opacity:.75;font-size:.88rem">Nenhum ponto (?) nesta cena.</p>';return}
  box.replaceChildren(...items.map(q=>{
    const row=document.createElement('div');row.className='poi-row';
    const lbl=document.createElement('span');lbl.textContent=`❓ ${q.title}`;lbl.title=q.gmNote||'';
    const vis=document.createElement('button');vis.type='button';vis.textContent=q.hidden?'🙈 Oculto':'👁️ Visível';
    vis.onclick=()=>{q.hidden=!q.hidden;renderPoisList();dirty=true;saveTableState({pois:tableState.pois})};
    const ed=document.createElement('button');ed.type='button';ed.textContent='✏️';ed.title='Editar título e nota';
    ed.onclick=()=>{
      const nt=prompt('Título do ponto (?):',q.title);if(nt===null)return;
      const nn=prompt('Nota secreta para o Mestre:',q.gmNote||'');if(nn===null)return;
      q.title=nt.trim()||q.title;q.gmNote=nn.trim();renderPoisList();saveTableState({pois:tableState.pois});
    };
    const rm=document.createElement('button');rm.type='button';rm.textContent='×';rm.title='Remover';
    rm.onclick=()=>{tableState.pois=(tableState.pois||[]).filter(x=>x.id!==q.id);renderPoisList();dirty=true;saveTableState({pois:tableState.pois})};
    row.append(lbl,vis,ed,rm);return row;
  }));
}
$('poi-add-mode').onclick=()=>{if(!isGM())return;poiAddMode=!poiAddMode;$('poi-add-mode').setAttribute('aria-pressed',poiAddMode);cv.style.cursor=poiAddMode?'crosshair':'';if(poiAddMode)toast('Clique no mapa onde deseja colocar o ponto (?).')};
$('poi-reset').onclick=()=>{if(!isGM())return;tableState.pois=structuredClone(DEFAULT_POIS);renderPoisList();dirty=true;saveTableState({pois:tableState.pois});toast('Pontos de interesse (?) restaurados.')};

function modStr(v){const m=Math.floor(((+v||10)-10)/2);return(m>=0?'+':'')+m}
function rollNpcExpr(exprStr,label){
  const m=String(exprStr).trim().match(/^(\d+)d(\d+)([+-]\d+)?$/i);
  if(!m)return;
  const q=+m[1],d=+m[2],mod=+(m[3]||0);
  rollDice(d,q,mod,null,label);
}
let sheetSaveTimer=null;
function queueSheetSave(){clearTimeout(sheetSaveTimer);sheetSaveTimer=setTimeout(()=>saveTableState({npc_sheets:tableState.npc_sheets}),350)}
function syncSheetHpToTokens(sh){
  if(!sh.tokenName)return;
  for(const t of ALL){
    if(t.n===sh.tokenName){t.hp=sh.hp;t.hm=sh.hpMax;dirty=true;syncTokenPatch(t,{hp:t.hp,hp_max:t.hm})}
  }
}
function renderNpcSheets(){
  if(!isGM())return;
  const sheets=Array.isArray(tableState.npc_sheets)&&tableState.npc_sheets.length?tableState.npc_sheets:(tableState.npc_sheets=structuredClone(DEFAULT_NPC_SHEETS));
  const selEl=$('npc-sel');if(!selEl)return;
  selEl.innerHTML=sheets.map(s=>`<option value="${s.id}">${s.name.replace(/</g,'&lt;')} (ND ${s.cr.split(' ')[0]})</option>`).join('');
  let sh=sheets.find(s=>s.id===selectedSheetId)||sheets[0];
  selectedSheetId=sh.id;selEl.value=sh.id;
  const body=$('npc-sheet-body');body.textContent='';

  const head=document.createElement('div');head.className='sheet-head';
  if(sh.avatarKey&&IMG[sh.avatarKey]){const im=document.createElement('img');im.src=IMG[sh.avatarKey];im.alt=sh.name;head.append(im)}
  const meta=document.createElement('div');meta.style.flex='1';
  const nmIn=document.createElement('input');nmIn.value=sh.name;nmIn.style.width='100%';nmIn.style.fontWeight='bold';
  nmIn.oninput=()=>{sh.name=nmIn.value||'NPC';queueSheetSave()};
  const sub=document.createElement('div');sub.className='sheet-meta';sub.textContent=`${sh.role||''} · ND ${sh.cr||'?'} · ${sh.type||''}`;
  meta.append(nmIn,sub);head.append(meta);
  const goBtn=document.createElement('button');goBtn.type='button';goBtn.textContent='📍 Mapa';goBtn.title='Ir para o token no mapa';
  goBtn.onclick=()=>{const t=ALL.find(x=>x.n===sh.tokenName||x.n===sh.name);if(t){setScene(t.sc,t);ui()}else toast('Token não encontrado no mapa.')};
  head.append(goBtn);body.append(head);

  const core=document.createElement('div');core.className='bar';
  const mkNum=(lbl,val,cb)=>{const l=document.createElement('label');l.className='b';l.textContent=lbl+' ';const i=document.createElement('input');i.type='number';i.value=val??0;i.style.width='56px';i.oninput=()=>{cb(+i.value||0)};l.append(i);return l};
  core.append(
    mkNum('CA',sh.ac,v=>{sh.ac=v;queueSheetSave()}),
    mkNum('PV',sh.hp,v=>{sh.hp=Math.max(0,v);syncSheetHpToTokens(sh);queueSheetSave()}),
    mkNum('Máx',sh.hpMax,v=>{sh.hpMax=Math.max(1,v);syncSheetHpToTokens(sh);queueSheetSave()}),
  );
  const spd=document.createElement('span');spd.style.fontSize='.86rem';spd.textContent=`Desl: ${sh.speed||'9 m'}${sh.acNote?' ('+sh.acNote+')':''}`;
  core.append(spd);body.append(core);

  const grid=document.createElement('div');grid.className='sheet-grid';
  for(const k of['FOR','DES','CON','INT','SAB','CAR']){
    const val=sh.stats?.[k]??10,m=modStr(val);
    const cell=document.createElement('button');cell.type='button';cell.className='sheet-stat';cell.title=`Rolar teste de ${k} (${m})`;
    cell.innerHTML=`<b>${k}</b><span>${val} (${m})</span>`;
    cell.onclick=()=>rollNpcExpr(`1d20${m}`,`${sh.name} (${k})`);
    grid.append(cell);
  }
  body.append(grid);

  const det=document.createElement('div');det.className='sheet-block';
  const lines=[
    sh.saves?`<p><strong>Salvaguardas:</strong> ${sh.saves}</p>`:'',
    sh.skills?`<p><strong>Perícias:</strong> ${sh.skills}</p>`:'',
    sh.vuln?`<p><strong>Vulnerável:</strong> ${sh.vuln}</p>`:'',
    sh.resist?`<p><strong>Resistente:</strong> ${sh.resist}</p>`:'',
    sh.immune?`<p><strong>Imune:</strong> ${sh.immune}</p>`:'',
    sh.senses?`<p><strong>Sentidos:</strong> ${sh.senses}</p>`:'',
    sh.languages?`<p><strong>Idiomas:</strong> ${sh.languages}</p>`:'',
  ].filter(Boolean).join('');
  if(lines){det.innerHTML=lines;body.append(det)}

  if(sh.traits&&sh.traits.length){
    const tb=document.createElement('div');tb.className='sheet-block';tb.innerHTML='<h4>Traços</h4>';
    for(const tr of sh.traits){const p=document.createElement('p');p.innerHTML=`<strong>${tr.name}.</strong> ${tr.text}`;tb.append(p)}
    body.append(tb);
  }

  if(sh.spells&&(sh.spells.cantrips||(sh.spells.slots&&sh.spells.slots.length))){
    const sb=document.createElement('div');sb.className='sheet-block';sb.innerHTML=`<h4>Conjuração</h4><p style="opacity:.85">${sh.spells.header||''}</p>`;
    if(sh.spells.cantrips){const p=document.createElement('p');p.textContent=sh.spells.cantrips;sb.append(p)}
    for(const sl of sh.spells.slots||[]){
      const row=document.createElement('div');row.style.marginTop='4px';
      const cap=document.createElement('div');cap.style.fontSize='.84rem';cap.textContent=sl.label+':';row.append(cap);
      for(let k=0;k<sl.max;k++){
        const b=document.createElement('button');b.type='button';b.className='slot-btn';
        const used=k<(sl.used||0);b.setAttribute('aria-pressed',used);b.textContent=used?'Gasto':'Livre';
        b.onclick=()=>{sl.used=(k+1===(sl.used||0))?k:k+1;renderNpcSheets();queueSheetSave()};
        row.append(b);
      }
      sb.append(row);
    }
    body.append(sb);
  }

  const addAct=(title,arr)=>{
    if(!arr||!arr.length)return;
    const ab=document.createElement('div');ab.className='sheet-block';ab.innerHTML=`<h4>${title}</h4>`;
    for(const a of arr){
      const p=document.createElement('p');p.innerHTML=`<strong>${a.name}.</strong> ${a.text}`;ab.append(p);
      if(a.roll){
        const bar=document.createElement('div');bar.className='bar';bar.style.margin='4px 0';
        const atk=document.createElement('button');atk.type='button';atk.className='slot-btn';atk.textContent=`🎲 Ataque (${a.roll.mod>=0?'+':''}${a.roll.mod})`;
        atk.onclick=()=>rollNpcExpr(`1d20${a.roll.mod>=0?'+':''}${a.roll.mod}`,`${sh.name}: ${a.name}`);
        const dmg=document.createElement('button');dmg.type='button';dmg.className='slot-btn';dmg.textContent=`💥 Dano (${a.roll.dmg})`;
        dmg.onclick=()=>rollNpcExpr(a.roll.dmg,`${sh.name}: Dano ${a.name}`);
        bar.append(atk,dmg);ab.append(bar);
      }
    }
    body.append(ab);
  };
  addAct('Ações',sh.actions);
  addAct('Reações',sh.reactions);

  const nb=document.createElement('div');nb.className='sheet-block';nb.innerHTML='<h4>Tática &amp; Notas Privadas do Mestre</h4>';
  if(sh.tactics){const p=document.createElement('p');p.textContent=sh.tactics;nb.append(p)}
  const ta=document.createElement('textarea');ta.placeholder='Anotações privadas desta sessão (só o Mestre vê)...';ta.value=sh.notes||'';
  ta.oninput=()=>{sh.notes=ta.value;queueSheetSave()};
  nb.append(ta);body.append(nb);
}
$('npc-sel').onchange=()=>{selectedSheetId=$('npc-sel').value;renderNpcSheets()};
$('npc-new').onclick=()=>{
  if(!isGM())return;
  const name=prompt('Nome do novo NPC / Criatura:','Novo NPC');
  if(!name)return;
  const sh={id:'sheet-'+Date.now(),name:name.trim(),avatarKey:null,tokenName:name.trim(),role:'NPC customizado',cr:'1',pb:'+2',type:'Humanoide Médio',ac:12,acNote:'',hp:15,hpMax:15,hpFormula:'3d8+2',speed:'9 m',stats:{FOR:10,DES:12,CON:12,INT:10,SAB:10,CAR:10},saves:'',skills:'',senses:'Percepção passiva 10',languages:'Comum',traits:[],spells:null,actions:[{name:'Ataque',text:'+3 para atingir, 1,5 m. Acerto: 1d6+1.',roll:{mod:3,dmg:'1d6+1'}}],reactions:[],tactics:'',notes:''};
  tableState.npc_sheets=[...(tableState.npc_sheets||[]),sh];
  selectedSheetId=sh.id;renderNpcSheets();saveTableState({npc_sheets:tableState.npc_sheets});
};
$('npc-reset').onclick=()=>{
  if(!isGM())return;
  tableState.npc_sheets=structuredClone(DEFAULT_NPC_SHEETS);
  selectedSheetId=DEFAULT_NPC_SHEETS[0].id;renderNpcSheets();saveTableState({npc_sheets:tableState.npc_sheets});
  toast('Fichas dos NPCs restauradas para o padrão do PDF.');
};

function renderWho(){
  const w=$('who');w.textContent='';
  if(!isGM())return;
  ALL.filter(t=>t.pc||t.owner).forEach(t=>{const e=document.createElement('button');e.textContent=t.n+(t.owner?` (${t.owner})`:'');e.className=t.sc===cur?'':'far';e.setAttribute('aria-pressed',t===P[sel]);e.onclick=()=>{setScene(t.sc,t);ui()};w.append(e)});
  const s=document.createElement('select');s.setAttribute('aria-label','Escolher token');s.innerHTML=ALL.map((t,i)=>`<option value="${i}">${t.n.replace(/</g,'&lt;')} (${SCN[t.sc]})${t.owner?' ['+t.owner+']':''}</option>`).join('');
  s.value=Math.max(0,ALL.indexOf(P[sel]));
  s.onchange=()=>{const t=ALL[s.value];if(t){setScene(t.sc,t);ui()}};
  w.append(s);
}
const CD={'Caído':'🤕','Envenenado':'🤢','Atordoado':'💫','Cego':'🙈','Amedrontado':'😱','Agarrado':'✊','Inconsciente':'💤'},seeHp=t=>gm||t.pc||(!!USER.name&&t.owner===USER.name);
function toggleCond(t,c){if(!isGM()||!t)return;const l=t.cd||[];t.cd=l.includes(c)?l.filter(x=>x!==c):[...l,c];dirty=true;fillEd();syncTokenPatch(t,{conditions:t.cd})}
function fillEd(){
  const p=P[sel];
  if(!p){$('nm').value='';$('hp').value='';$('hm').value='';return}
  $('hpb').hidden=!seeHp(p);$('hp').value=p.hp??'';$('hm').value=p.hm??'';
  $('cds').replaceChildren(...Object.keys(CD).map(c=>{const e=document.createElement('button');e.textContent=CD[c]+' '+c;e.setAttribute('aria-pressed',(p.cd||[]).includes(c));e.onclick=()=>toggleCond(p,c);return e}));
  $('nm').value=p.n;$('cl').value=p.c;$('go').value=cur;
  if(isGM()){
    $('own').value=p.owner||'';
    $('vis').setAttribute('aria-pressed',p.only==='Mestre');
    $('dvbtn').setAttribute('aria-pressed',!!p.dv);
  }
}
$('go').innerHTML=Object.keys(SCN).map(k=>`<option value="${k}">${SCN[k]}</option>`).join('');
$('mscene').innerHTML=Object.keys(SCN).map(k=>`<option value="${k}">${SCN[k]}</option>`).join('');
$('mscene').onchange=()=>{if(!isGM())return;const id=$('mscene').value;setScene(id,ALL.find(t=>t.sc===id)||null);ui();saveTableState({active_scene:id})};
$('pull').onclick=async()=>{
  if(!isGM())return;
  const targets=ALL.filter(t=>t.owner||t.pc);
  const [sx,sy]=spawn(cur);
  for(const t of targets){t.sc=cur;t.x=sx+(Math.random()-.5)*90;t.y=sy+(Math.random()-.5)*90;t.goal=null;t.path=null;nearFree(t);await syncTokenPatch(t,{scene:t.sc,x:t.x,y:t.y})}
  tableState.pull_nonce=(tableState.pull_nonce||0)+1;
  tableState.active_scene=cur;
  await saveTableState({active_scene:cur,pull_nonce:tableState.pull_nonce});
  P=ALL.filter(a=>a.sc===cur);if(sel<0&&P.length)sel=0;ui();
  toast('Todos os jogadores foram movidos para '+SCN[cur]+'.');
};
$('gmus').onchange=()=>{if(!isGM())return;tableState.music_override=$('gmus').value;syncMus();saveTableState({music_override:tableState.music_override})};
$('dclear').onclick=async()=>{if(!isGM()||!supa)return;await supa.from('rpg_dice_rolls').delete().neq('id','00000000-0000-0000-0000-000000000000');$('dh').textContent='';toast('Histórico de dados limpo.')};

let editDebounce=null;
const debouncedTokenSync=(t,patch)=>{clearTimeout(editDebounce);editDebounce=setTimeout(()=>syncTokenPatch(t,patch),300)};
for(const k of['hp','hm'])$(k).oninput=()=>{const p=P[sel];if(!p||!canControl(p))return;const v=$(k).value;p[k]=v===''?undefined:Math.max(0,+v);dirty=true;debouncedTokenSync(p,{hp:p.hp??null,hp_max:p.hm??null})};
$('nm').oninput=()=>{const p=P[sel];if(!p||!canControl(p))return;p.n=$('nm').value||'?';renderWho();dirty=true;debouncedTokenSync(p,{name:p.n})};
$('cl').oninput=()=>{const p=P[sel];if(!p||!canControl(p))return;p.c=$('cl').value;dirty=true;debouncedTokenSync(p,{color:p.c})};
$('own').onchange=()=>{if(!isGM())return;const p=P[sel];if(!p)return;p.owner=$('own').value||null;if(p.owner)p.pc=true;renderWho();dirty=true;syncTokenPatch(p,{owner:p.owner,is_pc:p.pc})};
$('vis').onclick=()=>{if(!isGM())return;const p=P[sel];if(!p)return;p.only=p.only==='Mestre'?0:'Mestre';dirty=true;fillEd();syncTokenPatch(p,{only_visible:p.only||null})};
$('dvbtn').onclick=()=>{if(!isGM())return;const p=P[sel];if(!p)return;p.dv=!p.dv;dirty=true;ui();syncTokenPatch(p,{darkvision:p.dv})};
$('go').onchange=()=>{if(!isGM())return;const p=P[sel];if(!p)return;const id=$('go').value,[x,y]=spawn(id);enter(p,id,x,y)};
$('ph').onchange=e=>{const t=P[sel];if(!t||!canControl(t))return;const fl=e.target.files[0];if(!fl)return;const rd=new FileReader;rd.onload=()=>{const im=new Image;im.onload=()=>{const res=encodeTokenImage(im);t.k=0;t.img=res.canvas;t.cs=res.data;dirty=true;syncTokenPatch(t,{avatar_key:null,custom_image:t.cs})};im.src=rd.result};rd.readAsDataURL(fl);e.target.value=''};
$('add').onclick=async()=>{
  if(!isGM()){if(myToken()){toast('Você já possui seu token (máx. 1).');return}$('create-modal').hidden=false;return}
  const [sx,sy]=spawn(cur),p=P[sel]||{x:sx,y:sy};let o=[50,0];for(const a of[[50,0],[-50,0],[0,50],[0,-50]])if(!inside(p.x+a[0],p.y+a[1])){o=a;break}
  const t=mkT('Novo token',cur,p.x+o[0],p.y+o[1],'#'+(Math.random()*0xffffff|0).toString(16).padStart(6,'0'),0,0,0,0);
  ALL.push(t);P=ALL.filter(a=>a.sc===cur);sel=P.indexOf(t);nearFree(t);ui();$('nm').select();
  await upsertTokenFull(t);
};
$('del').onclick=async()=>{
  if(!isGM()||ALL.length<2)return;const t=P[sel];if(!t)return;
  ALL.splice(ALL.indexOf(t),1);const n=ALL.find(a=>a.sc===cur)||ALL[0];setScene(n.sc,n);ui();
  await deleteTokenRemote(t.id);
};
$('reset').onclick=async()=>{
  if(!isGM())return;
  const fresh=defs();ALL=fresh;setScene('v',ALL[0]);ui();
  if(supa){
    await supa.from('rpg_tokens').delete().neq('id','__none__');
    await supa.from('rpg_tokens').upsert(fresh.map(tokenToRow),{onConflict:'id'});
    await saveTableState({locks:{},turn_token_id:null,music_override:'',fog_enabled:true,active_scene:'v'});
  }
  toast('Tokens e mesa redefinidos para o padrão de Salgueiral.');
};

for(const s of Object.values(SP)){if(s.ret&&s.ret[0]==='v')s.ret=['v',s.ret[1]*VS,s.ret[2]*VS];for(const o of s.pt||[])if(o.to==='v'){o.tx*=VS;o.ty*=VS}}
PT.v=[];for(const[x,y,w,h,a,id]of HS){const c=Math.cos(a),s=Math.sin(a),d=h/2+16,px=x-d*s,py=y+d*c;PT.v.push({x:px,y:py,to:id,tx:SP[id].sp[0],ty:SP[id].sp[1]});SP[id].ret=['v',px-70*s,py+70*c]}
PT.v.push({x:4172,y:610,to:'moinho',tx:800,ty:810});SP.moinho.ret=['v',4172,690];
for(const[x,y,to,tx,ty]of[[285,235,'santuario',800,810],[1392,262,'clareira',800,920],[40,640,'oeste',1470,620],[1565,700,'leste',130,700],[940,968,'sul',930,130]])PT.v.push({x:x*VS,y:y*VS,to,tx,ty});
mem=mk(W*VS/4,H*VS/4);m=mem.getContext('2d');m.scale(.25,.25);lit.push({x:650*VS,y:505*VS,r:560,p:los(650*VS,505*VS,560,240)});
for(const[id,l]of Object.entries({taverna:[[330,575,330],[500,270,280],[800,270,280],[1180,240,260],[1200,460,280],[800,700,420]],serraria:[[1145,300,260],[600,440,300],[900,650,420],[450,455,200]],tome:[[640,356,220],[1052,532,330],[868,600,260],[490,690,220]],moinho:[[800,240,300],[960,750,240],[700,560,480,'rgba(130,160,230,.14)'],[320,540,240,'rgba(110,150,230,.18)']],porao:[[800,610,380,'rgba(255,190,60,.25)'],[520,500,240,'rgba(90,230,140,.18)'],[1120,330,260,'rgba(90,230,140,.18)'],[800,800,220]],santuario:[[650,380,240],[950,380,240],[600,660,240],[1000,660,240],[800,240,200]]}))SP[id].l=l;
for(const o of SP.moinho.pt)if(o.to==='porao'){o.x=960;o.y=800;o.tx=800;o.ty=740}
SP.porao.pt=[{x:800,y:830,to:'moinho',tx:960,ty:650,n:'Escada'}];SP.porao.sp=[800,740];
SC.v={base,segs,solids,lit,gray,mem,m,bound:null,w:W*VS,h:H*VS};SND.v=SND.v.map(([t,x,y,q,v,rate])=>[t,x*VS,y*VS,q*VS,v,rate]);
ALL=defs();setScene('v',ALL[0]);
$('fix').onclick=()=>{const t=P[sel];if(!t||!canControl(t))return;const m0=nearFree(t);ui();if(m0)syncTokenPatch(t,{x:t.x,y:t.y});$('info').textContent=m0?t.n+' foi levado ao ponto livre mais próximo.':t.n+' já está num ponto livre.'};

const dlg=$('dlg'),OPEN=['oeste','leste','sul','clareira'];
let pend=null,tt=0;
const pair=(a,b)=>[a,b].sort().join('|'),canLock=(a,b)=>!((a==='v'&&OPEN.includes(b))||(b==='v'&&OPEN.includes(a))),isLocked=(a,b)=>!!tableState.locks[pair(a,b)];
const DOORS=new Map;for(const[a,l]of[['v',PT.v],...Object.entries(SP).map(([k,v])=>[k,v.pt||[]])])for(const o of l)if(canLock(a,o.to))DOORS.set(pair(a,o.to),a==='v'?[a,o.to]:o.to==='v'?[o.to,a]:[a,o.to]);
function toast(t){$('toast').textContent=t;clearTimeout(tt);tt=setTimeout(()=>$('toast').textContent='',3500)}
function toggleLock(a,b){if(!isGM())return;const k=pair(a,b);tableState.locks[k]=!tableState.locks[k];const[x,y]=DOORS.get(k);toast((x==='v'?SCN[y]:SCN[x]+' e '+SCN[y])+(tableState.locks[k]?': porta trancada.':': porta destrancada.'));renderLocks();dirty=true;saveTableState({locks:tableState.locks})}
function renderLocks(){$('locks').hidden=!isGM();const f=document.activeElement&&document.activeElement.dataset.k;$('lk').replaceChildren(...[...DOORS].map(([k,[a,b]])=>{const e=document.createElement('button');e.dataset.k=k;e.textContent=(tableState.locks[k]?'🔒 ':'🔓 ')+(a==='v'?SCN[b]:SCN[a]+' e '+SCN[b]);e.setAttribute('aria-pressed',!!tableState.locks[k]);e.onclick=()=>toggleLock(a,b);return e}));if(f){const e=$('lk').querySelector(`[data-k="${f}"]`);e&&e.focus()}}
function askDoor(t,o){t.cool=1;t.goal=null;t.path=null;drg=null;for(const k in keys)delete keys[k];pend={mode:'enter',t,o,from:cur};
$('dtx').textContent=t.n+', deseja '+(o.to==='v'?'sair para a ':cur!=='v'&&canLock(cur,o.to)?'ir para ':'entrar em ')+SCN[o.to]+'?';
$('dsim').textContent='Sim';$('dsim').hidden=false;$('dnao').textContent='Não';dlg.showModal()}
function inspectDoor(o){
  const place=o.to==='v'?(o.n||'Saída'):SCN[o.to],locked=isLocked(cur,o.to);
  if(locked){
    pend={mode:'locked'};
    $('dtx').textContent=`🔒 A porta de ${place} está TRANCADA.`;
    $('dsim').hidden=true;$('dnao').textContent='Fechar';dlg.showModal();
    toast(`🔒 Porta de ${place} está trancada.`);return;
  }
  const mt=(P[sel]&&canControl(P[sel]))?P[sel]:(myToken()&&myToken().sc===cur?myToken():null);
  if(!mt){
    pend={mode:'info'};
    $('dtx').textContent=`🚪 A porta de ${place} está ABERTA.`;
    $('dsim').hidden=true;$('dnao').textContent='Fechar';dlg.showModal();return;
  }
  if(Math.hypot(mt.x-o.x,mt.y-o.y)<72){askDoor(mt,o);return}
  pend={mode:'walk',t:mt,o};
  $('dtx').textContent=`🚪 A porta de ${place} está ABERTA! Deseja ir até ela?`;
  $('dsim').textContent='Ir até a porta';$('dsim').hidden=false;$('dnao').textContent='Fechar';dlg.showModal();
}
$('dnao').onclick=()=>dlg.close();
$('dsim').onclick=()=>{
  if(!pend){dlg.close();return}
  if(pend.mode==='walk'){
    const{t,o}=pend;dlg.close();
    const w=findPath(t,o.x,o.y);
    if(w&&w.length){t.cool=0;t.goal=w.shift();t.path=w;markLocalMove(t)}
    else toast('Não há caminho livre até a porta daqui.');
    return;
  }
  const{t,o,from}=pend;if(isLocked(from,o.to)){$('dtx').textContent='Trancado';$('dsim').hidden=true;$('dnao').textContent='Fechar';$('dnao').focus();return}
  dlg.close();enter(t,o.to,o.tx,o.ty);toast(canLock(from,o.to)?'A porta está destrancada. '+t.n+' passou.':t.n+' seguiu pelo caminho.');
};
dlg.addEventListener('close',()=>cv.focus({preventScroll:true}));

function refreshSupaStatusUI(){
  const cfg=getSupabaseConfig();
  $('supa-status-box').hidden=cfg.ok;
  if(!cfg.ok){$('supa-form').hidden=false}
}
$('supa-toggle').onclick=()=>{$('supa-form').hidden=!$('supa-form').hidden};
$('cfg-save').onclick=()=>{
  const u=$('cfg-url').value.trim(),k=$('cfg-key').value.trim();
  if(!u.startsWith('http')||k.length<25){toast('Informe uma Project URL e Anon Key válidas.');return}
  localStorage.setItem('salgueiral_supa_url',u);localStorage.setItem('salgueiral_supa_key',k);
  resetSupabaseClientCache();supa=null;refreshSupaStatusUI();initLobbyPresence();toast('Configuração salva! Agora escolha seu perfil.');
};
$('cfg-clear').onclick=()=>{localStorage.removeItem('salgueiral_supa_url');localStorage.removeItem('salgueiral_supa_key');$('cfg-url').value='';$('cfg-key').value='';resetSupabaseClientCache();supa=null;gmOnline=false;lobbyChecked=true;refreshSupaStatusUI();updateGmGateUI()};

function updateGmGateUI(){
  const cfg=getSupabaseConfig();
  const box=$('gm-gate-status');
  if(box){
    if(!cfg.ok){box.className='gm-gate offline';box.textContent='⚠️ Configure o Supabase para liberar o acesso.'}
    else if(!lobbyChecked){box.className='gm-gate offline';box.textContent='🟡 Verificando se o Mestre está online...'}
    else if(gmOnline){box.className='gm-gate online';box.textContent='🟢 Mestre online — escolha seu nome para entrar!'}
    else{box.className='gm-gate offline';box.textContent='🔴 Mestre offline — acesso liberado somente com o Mestre online.'}
  }
  document.querySelectorAll('#player-list button').forEach(b=>{b.disabled=!cfg.ok||!gmOnline});
  const lock=$('gm-offline-lock');
  if(!lock)return;
  if(USER.role==='player'){
    if(gmOnline){
      if(gmDropTimer){clearTimeout(gmDropTimer);gmDropTimer=null}
      lock.hidden=true;
    }else if(!gmDropTimer&&lock.hidden){
      gmDropTimer=setTimeout(()=>{
        gmDropTimer=null;
        if(USER.role==='player'&&!gmOnline){
          for(const k in keys)delete keys[k];
          drg=null;pan=null;
          lock.hidden=false;
        }
      },2500);
    }
  }else{
    if(gmDropTimer){clearTimeout(gmDropTimer);gmDropTimer=null}
    lock.hidden=true;
  }
}

function applyPresenceState(presenceMap){
  const entries=Object.values(presenceMap||{}).flat().filter(Boolean);
  gmOnline=entries.some(x=>x.role==='gm');
  lobbyChecked=true;
  while(lobbyWaiters.length){const fn=lobbyWaiters.shift();fn()}
  updateGmGateUI();
  if(USER.role){
    const names=[...new Set(entries.map(x=>x.name).filter(Boolean))];
    setHudStatus('ok',names);
  }
}

async function initLobbyPresence(){
  supa=getSupabaseClient();
  if(!supa){lobbyChecked=true;gmOnline=false;updateGmGateUI();return}
  if(lobbyChannel){await supa.removeChannel(lobbyChannel);lobbyChannel=null}
  lobbyChecked=false;updateGmGateUI();
  lobbyChannel=supa.channel('salgueiral-vtt',{config:{presence:{key:CLIENT_ID}}});
  lobbyChannel.on('presence',{event:'sync'},()=>{
    if(lobbyChannel)applyPresenceState(lobbyChannel.presenceState());
  });
  lobbyChannel.subscribe(status=>{
    if(status==='SUBSCRIBED'){
      setTimeout(()=>{
        if(!lobbyChecked&&lobbyChannel)applyPresenceState(lobbyChannel.presenceState());
      },700);
    }
  });
}

function waitForLobbyCheck(ms=2200){
  if(lobbyChecked)return Promise.resolve();
  return new Promise(res=>{
    const tm=setTimeout(()=>{lobbyChecked=true;updateGmGateUI();res()},ms);
    lobbyWaiters.push(()=>{clearTimeout(tm);res()});
  });
}

function setHudStatus(state,onlineNames=[]){
  const dot=$('hud-dot');dot.className=state==='ok'?'ok':state==='err'?'err':'';
  $('hud-user').textContent=(isGM()?'🎭 Mestre':'🛡️ '+USER.name);
  $('hud-online').textContent=onlineNames.length?`· Online (${onlineNames.length}): ${onlineNames.join(', ')}`:(state==='ok'?'· Ao vivo':'· Conectando...');
}

let ctPhotoData=null;
$('ct-photo').onchange=e=>{
  const fl=e.target.files[0];if(!fl)return;
  const rd=new FileReader;rd.onload=()=>{const im=new Image;im.onload=()=>{const res=encodeTokenImage(im);ctPhotoData=res.data;$('ct-photo-ok').textContent='Foto pronta ✓'};im.src=rd.result};rd.readAsDataURL(fl);e.target.value='';
};
$('ct-skip').onclick=()=>{$('create-modal').hidden=true};
$('open-create').onclick=()=>openCreateModal();
function openCreateModal(){
  ctPhotoData=null;$('ct-photo-ok').textContent='';
  $('ct-name').value=USER.name;$('ct-color').value=PLAYER_COLORS[USER.name]||'#3f7a3a';$('ct-dv').checked=false;
  $('create-modal').hidden=false;$('ct-name').focus();
}
$('ct-submit').onclick=async()=>{
  if(isGM())return;
  if(myToken()){$('create-modal').hidden=true;toast('Você já possui 1 token na mesa.');return}
  const name=$('ct-name').value.trim()||USER.name;
  const color=$('ct-color').value||'#3f7a3a';
  const dv=$('ct-dv').checked;
  const sc=SCN[tableState.active_scene]?tableState.active_scene:'v';
  const [sx,sy]=spawn(sc);
  const t=mkT(name,sc,sx,sy,color,0,0,1,dv?1:0,ctPhotoData,undefined,USER.name);
  ALL.push(t);setScene(sc,t);nearFree(t);
  $('create-modal').hidden=true;ui();
  await upsertTokenFull(t);
  toast('Token '+t.n+' criado na mesa!');
};

async function initSupabaseAndSync(){
  supa=getSupabaseClient();
  if(!supa){
    setHudStatus('err',[]);
    toast('Modo local sem Supabase: configure .env ou as chaves na tela inicial para sincronizar.');
    return;
  }
  setHudStatus('wait',[]);

  const {data:stRow}=await supa.from('rpg_state').select('*').eq('id','salgueiral').maybeSingle();
  if(stRow){
    tableState.locks=stRow.locks||{};
    tableState.turn_token_id=stRow.turn_token_id||null;
    tableState.music_override=stRow.music_override||'';
    tableState.fog_enabled=stRow.fog_enabled!==false;
    tableState.active_scene=SCN[stRow.active_scene]?stRow.active_scene:'v';
    tableState.pull_nonce=stRow.pull_nonce||0;
    tableState.pois=(Array.isArray(stRow.pois)&&stRow.pois.length)?stRow.pois:structuredClone(DEFAULT_POIS);
    tableState.npc_sheets=(Array.isArray(stRow.npc_sheets)&&stRow.npc_sheets.length)?stRow.npc_sheets:structuredClone(DEFAULT_NPC_SHEETS);
  }else{
    await saveTableState({locks:{},turn_token_id:null,music_override:'',fog_enabled:true,active_scene:'v',pull_nonce:0,pois:tableState.pois,npc_sheets:tableState.npc_sheets});
  }

  const {data:tokRows,error:tokErr}=await supa.from('rpg_tokens').select('*').order('id');
  if(!tokErr&&tokRows){
    if(tokRows.length===0){
      const seedTokens=defs();
      await supa.from('rpg_tokens').upsert(seedTokens.map(tokenToRow),{onConflict:'id',ignoreDuplicates:true});
      ALL=seedTokens;
    }else{
      ALL=tokRows.map(rowToToken);
      const defById=new Map(defs().map(d=>[d.id,d]));
      for(const t of ALL){
        const d=defById.get(t.id);
        if(!d)continue;
        const patch={};
        if(!t.k&&!t.cs&&d.k&&IMG[d.k]){t.k=d.k;t.img=mkI(IMG[t.k]);patch.avatar_key=t.k}
        if(t.hp==null&&t.hm==null&&d.hm>0){t.hp=d.hp;t.hm=d.hm;patch.hp=t.hp;patch.hp_max=t.hm}
        if(Object.keys(patch).length)syncTokenPatch(t,patch);
      }
    }
  }

  const {data:rollRows}=await supa.from('rpg_dice_rolls').select('*').order('created_at',{ascending:false}).limit(25);
  $('dh').textContent='';
  if(rollRows){
    for(const r of rollRows){
      seenRolls.add(r.id);
      appendRollHistory(r,false);
    }
  }

  if(isGM()){
    const sc=tableState.active_scene||'v';
    setScene(sc,ALL.find(t=>t.sc===sc)||ALL[0]||null);
  }else{
    const mt=myToken();
    if(mt){setScene(mt.sc,mt)}
    else{setScene(tableState.active_scene||'v',null);sel=-1;openCreateModal()}
  }
  ui();
  renderIni();

  if(lobbyChannel){await supa.removeChannel(lobbyChannel);lobbyChannel=null}
  if(supaChannel)await supa.removeChannel(supaChannel);
  supaChannel=supa.channel('salgueiral-vtt',{config:{presence:{key:CLIENT_ID}}});

  supaChannel.on('postgres_changes',{event:'*',schema:'public',table:'rpg_tokens'},payload=>{
    if(payload.eventType==='INSERT'){
      const r=payload.new;
      let t=ALL.find(x=>x.id===r.id);
      if(!t){t=rowToToken(r);ALL.push(t)}else{applyRowToToken(t,r,isLocalMoving(t))}
      if(!isGM()&&t.owner===USER.name){
        $('create-modal').hidden=true;
        if(cur!==t.sc||P[sel]!==t)setScene(t.sc,t);
      }else{
        const prev=P[sel];P=ALL.filter(a=>a.sc===cur);sel=prev&&P.includes(prev)?P.indexOf(prev):(P.length?0:-1);
      }
      dirty=true;ui();renderIni();
    }else if(payload.eventType==='UPDATE'){
      const r=payload.new;
      let t=ALL.find(x=>x.id===r.id),uiDirty=true;
      if(!t){t=rowToToken(r);ALL.push(t)}
      else{
        const oldSc=t.sc,nxtSc=SCN[r.scene]?r.scene:'v',movingLocal=isLocalMoving(t);
        const metaChanged=t.n!==r.name||oldSc!==nxtSc||t.c!==(r.color||'#6b4fa0')||(t.k||null)!==(r.avatar_key||null)||(t.cs||null)!==(r.custom_image||null)||(t.owner||null)!==(r.owner||null)||(t.only||null)!==(r.only_visible||null)||!!t.pc!==!!r.is_pc||!!t.dv!==!!r.darkvision||!!t.torch!==!!r.torch||!!t.io!==!!r.in_initiative||String(t.ini??'')!==String(r.initiative??'')||(t.hp??null)!==(r.hp??null)||(t.hm??null)!==(r.hp_max??null)||JSON.stringify(t.cd||[])!==JSON.stringify(r.conditions||[]);
        applyRowToToken(t,r,true);
        if(!movingLocal){
          const d=Math.hypot(+r.x-t.x,+r.y-t.y);
          if(oldSc!==t.sc||d>200){t.x=+r.x;t.y=+r.y;t.rx=t.ry=null}
          else if(d>1){t.rx=+r.x;t.ry=+r.y}
        }
        if(t.owner===USER.name&&!isGM()&&oldSc!==t.sc&&cur!==t.sc){setScene(t.sc,t)}
        uiDirty=metaChanged||oldSc!==t.sc;
      }
      if(uiDirty){
        const prev=P[sel];P=ALL.filter(a=>a.sc===cur);sel=prev&&P.includes(prev)?P.indexOf(prev):(isGM()&&P.length?0:-1);
        ui();renderIni();
      }
      dirty=true;
    }else if(payload.eventType==='DELETE'){
      const oldId=payload.old&&payload.old.id;
      if(!oldId)return;
      const idx=ALL.findIndex(x=>x.id===oldId);
      if(idx>=0)ALL.splice(idx,1);
      const prev=P[sel];P=ALL.filter(a=>a.sc===cur);
      if(prev&&prev.id===oldId)sel=isGM()&&P.length?0:-1;
      else sel=prev&&P.includes(prev)?P.indexOf(prev):-1;
      dirty=true;ui();renderIni();
    }
  });

  supaChannel.on('postgres_changes',{event:'*',schema:'public',table:'rpg_state',filter:'id=eq.salgueiral'},payload=>{
    const r=payload.new;if(!r)return;
    const prevPull=tableState.pull_nonce;
    tableState.locks=r.locks||{};
    tableState.turn_token_id=r.turn_token_id||null;
    tableState.music_override=r.music_override||'';
    tableState.fog_enabled=r.fog_enabled!==false;
    tableState.active_scene=SCN[r.active_scene]?r.active_scene:'v';
    tableState.pull_nonce=r.pull_nonce||0;
    if(Array.isArray(r.pois)&&r.pois.length)tableState.pois=r.pois;
    if(Array.isArray(r.npc_sheets)&&r.npc_sheets.length)tableState.npc_sheets=r.npc_sheets;
    if(tableState.pull_nonce>prevPull&&!isGM()){
      const mt=myToken();
      if(mt&&mt.sc!==cur)setScene(mt.sc,mt);
      else if(!mt&&tableState.active_scene!==cur)setScene(tableState.active_scene,null);
      toast('O Mestre moveu a mesa para '+SCN[cur]+'.');
    }
    syncMus();ui();renderIni();
  });

  supaChannel.on('postgres_changes',{event:'INSERT',schema:'public',table:'rpg_dice_rolls'},payload=>{
    const r=payload.new;if(!r||seenRolls.has(r.id))return;
    seenRolls.add(r.id);
    if(r.is_secret&&!isGM())return;
    playDiceAnim(r);appendRollHistory(r,true);
  });

  supaChannel.on('broadcast',{event:'token_move'},({payload})=>{
    if(!payload||payload.by===CLIENT_ID)return;
    const t=ALL.find(x=>x.id===payload.id);
    if(!t||isLocalMoving(t))return;
    if(payload.scene&&t.sc!==payload.scene){
      t.sc=payload.scene;t.x=payload.x;t.y=payload.y;t.rx=t.ry=null;
      const prev=P[sel];P=ALL.filter(a=>a.sc===cur);sel=prev&&P.includes(prev)?P.indexOf(prev):-1;
    }else{
      const d=Math.hypot(payload.x-t.x,payload.y-t.y);
      if(d>220){t.x=payload.x;t.y=payload.y;t.rx=t.ry=null}
      else{t.rx=payload.x;t.ry=payload.y}
    }
    dirty=true;
  });

  supaChannel.on('broadcast',{event:'map_ping'},({payload})=>{
    if(!payload||payload.by===CLIENT_ID)return;
    PINGS.push({sc:payload.scene,x:payload.x,y:payload.y,c:payload.c,n:payload.n,t0:performance.now()});
  });

  supaChannel.on('presence',{event:'sync'},()=>{
    if(supaChannel)applyPresenceState(supaChannel.presenceState());
  });

  supaChannel.subscribe(async status=>{
    if(status==='SUBSCRIBED'){
      syncReady=true;
      await supaChannel.track({name:USER.name,role:USER.role,at:Date.now()});
      applyPresenceState(supaChannel.presenceState());
    }else if(status==='CHANNEL_ERROR'||status==='TIMED_OUT'){
      syncReady=false;setHudStatus('err',[]);
    }
  });
}

async function enterSession(role,name){
  if(role==='player'){
    await waitForLobbyCheck();
    if(!gmOnline){
      toast('O Mestre está offline. Os jogadores só podem entrar quando o Mestre estiver online.');
      updateGmGateUI();
      return;
    }
  }
  USER.role=role;USER.name=name;
  gmView=(role==='gm');gm=isGM()&&gmView;
  if(role==='gm')gmOnline=true;
  sessionStorage.setItem('salgueiral_user',JSON.stringify(USER));
  $('login-screen').hidden=true;
  $('ui').hidden=false;
  $('hud').hidden=false;
  $('gm-offline-lock').hidden=true;
  setHudStatus('wait',[name]);
  kick();
  await initSupabaseAndSync();
  ui();
}

$('player-list').replaceChildren(...PLAYER_PROFILES.map(name=>{
  const btn=document.createElement('button');
  btn.type='button';
  btn.dataset.player=name;
  btn.textContent=name;
  btn.disabled=!gmOnline;
  btn.onclick=()=>enterSession('player',name);
  return btn;
}));
$('own').replaceChildren(new Option('Mestre / NPC',''),...PLAYER_PROFILES.map(name=>new Option(name,name)));
$('gm-form').onsubmit=e=>{
  e.preventDefault();
  const pass=$('gm-pass').value;
  if(pass!==GM_PASSWORD){$('login-err').textContent='Senha do Mestre incorreta.';$('gm-pass').focus();return}
  $('login-err').textContent='';
  enterSession('gm','Mestre');
};
async function logoutSession(){
  sessionStorage.removeItem('salgueiral_user');
  if(gmDropTimer){clearTimeout(gmDropTimer);gmDropTimer=null}
  if(supa&&supaChannel){
    try{await supaChannel.untrack()}catch(_){}
    await supa.removeChannel(supaChannel);
    supaChannel=null;syncReady=false;
  }
  USER.role=null;USER.name='';gm=false;gmView=false;poiAddMode=false;
  $('ui').hidden=true;$('hud').hidden=true;$('create-modal').hidden=true;$('ini').hidden=true;$('pf').hidden=true;$('gm-offline-lock').hidden=true;
  $('gm-pass').value='';$('login-err').textContent='';
  $('login-screen').hidden=false;
  initLobbyPresence();
}
$('logout-btn').onclick=logoutSession;
$('gm-wait-logout').onclick=logoutSession;

refreshSupaStatusUI();
(async()=>{
  let restored=false;
  try{
    const saved=JSON.parse(sessionStorage.getItem('salgueiral_user'));
    if(saved&&saved.role==='gm'){
      restored=true;
      await enterSession('gm','Mestre');
    }else if(saved&&saved.role==='player'&&PLAYER_PROFILES.includes(saved.name)){
      await initLobbyPresence();
      await waitForLobbyCheck();
      if(gmOnline){
        restored=true;
        await enterSession('player',saved.name);
      }else{
        sessionStorage.removeItem('salgueiral_user');
        toast('O Mestre está offline. Aguarde o Mestre entrar para acessar a mesa.');
      }
    }
  }catch(e){}
  if(!restored&&!USER.role)initLobbyPresence();
})();

document.fonts.ready.then(()=>dirty=true);loop();

{const TB=[...document.querySelectorAll('#tb button')],pn=id=>{for(const b of TB){const o=b.dataset.p===id&&b.getAttribute('aria-expanded')!=='true';b.setAttribute('aria-expanded',o);document.getElementById(b.dataset.p).hidden=!o}};TB.forEach(b=>b.onclick=()=>pn(b.dataset.p));addEventListener('keydown',e=>{if(e.key==='Escape')pn('')})}

const box=document.getElementById('ini'),ol=document.getElementById('inl'),cm=document.getElementById('cm'),cb=document.getElementById('cmb');
let sig='',hold=0;
const mb=document.getElementById('inm'),mini=v=>{box.classList.toggle('min',v);mb.textContent=v?'+':'–';mb.setAttribute('aria-expanded',!v);mb.setAttribute('aria-label',v?'Abrir iniciativa':'Minimizar iniciativa');try{localStorage.setItem('inimin',v?1:'')}catch(e){}};mb.onclick=()=>mini(!box.classList.contains('min'));try{mini(!!localStorage.getItem('inimin'))}catch(e){}
const list=()=>ALL.filter(t=>t.io).sort((a,b)=>(b.ini===''?-99:+b.ini)-(a.ini===''?-99:+a.ini));
const stamp=()=>[tableState.turn_token_id,isGM(),gm,...list().map(t=>[t.id,t.n,t.c,t.ini,t.cs&&t.cs.length,!!(t.img&&t.img.complete!==false),t.hp,t.hm,t.cd])].join('|');
function thumb(t){const c=document.createElement('canvas');c.width=c.height=72;const x=c.getContext('2d');
if(t.img&&t.img.complete!==false){if(!t.k)drawTokenImg(x,t.img,36,36,70);else{x.beginPath();x.arc(36,36,35,0,7);x.clip();x.drawImage(t.img,0,0,72,72)}}
else{x.beginPath();x.arc(36,36,35,0,7);x.clip();x.fillStyle=t.c;x.fillRect(0,0,72,72);x.fillStyle='#f6ead0';x.font='40px serif';x.textAlign='center';x.fillText((t.n||'?')[0],36,50)}return c}
function renderIni(){
  const l=list();box.hidden=!USER.role||!l.length;sig=stamp();
  const gMode=isGM();
  ol.replaceChildren(...l.map(t=>{
    const li=document.createElement('li'),s=document.createElement('span'),i=document.createElement('input'),x=document.createElement('button');
    if(t.id===tableState.turn_token_id)li.className='vez';
    s.textContent=s.title=t.n;i.type='number';i.value=t.ini;i.setAttribute('aria-label','Iniciativa de '+t.n);
    i.disabled=!gMode;
    i.oninput=()=>{if(!gMode)return;t.ini=i.value};
    i.onchange=()=>{if(!gMode)return;i.blur();syncTokenPatch(t,{initiative:t.ini});renderIni()};
    i.onkeydown=e=>{if(e.key==='Enter')i.blur()};
    x.textContent='×';x.setAttribute('aria-label','Tirar '+t.n+' da iniciativa');x.hidden=!gMode;
    x.onclick=()=>{if(!gMode)return;t.io=false;syncTokenPatch(t,{in_initiative:false});renderIni()};
    const row=document.createElement('div');row.className='st';
    if(seeHp(t)){
      row.append('Vida ');
      for(const k of['hp','hm']){
        const n=document.createElement('input');n.type='number';n.min=0;n.value=t[k]??'';
        n.setAttribute('aria-label',(k==='hp'?'Vida de ':'Vida máxima de ')+t.n);
        n.disabled=!canControl(t);
        n.onchange=()=>{if(!canControl(t))return;t[k]=n.value===''?undefined:Math.max(0,+n.value);dirty=true;syncTokenPatch(t,{hp:t.hp??null,hp_max:t.hm??null});fillEd();n.blur();renderIni()};
        row.append(n);if(k==='hp')row.append('/')
      }
    }
    if(gMode){
      const c=document.createElement('select');c.setAttribute('aria-label','Condição de '+t.n);c.add(new Option('+ condição',''));
      for(const k in CD)c.add(new Option(((t.cd||[]).includes(k)?'✓ ':'')+k,k));
      c.onchange=()=>{const v=c.value;c.blur();if(v)toggleCond(t,v);renderIni()};row.append(c);
    }
    if(t.cd&&t.cd.length){const d=document.createElement('div');d.textContent=t.cd.map(k=>CD[k]+' '+k).join(', ');row.append(d)}
    li.append(thumb(t),s,i,x,row);return li;
  }))
}
document.getElementById('inx').onclick=()=>{if(!isGM())return;const l=list();if(!l.length)return;const idx=l.findIndex(t=>t.id===tableState.turn_token_id);const next=l[(idx+1)%l.length];tableState.turn_token_id=next.id;saveTableState({turn_token_id:next.id});renderIni()};
document.getElementById('inc').onclick=async()=>{if(!isGM())return;const active=ALL.filter(t=>t.io||t.ini!=='');ALL.forEach(t=>{t.io=false;t.ini=''});tableState.turn_token_id=null;renderIni();await saveTableState({turn_token_id:null});for(const t of active)await syncTokenPatch(t,{in_initiative:false,initiative:''})};
function menu(cx,cy){
  if(!isGM()){cm.hidden=true;return}
  const[x,y]=wp({clientX:cx,clientY:cy}),t=P.find(p=>Math.hypot(p.x-x,p.y-y)<tokenRad(p)+6);
  cm.hidden=!t;if(!t)return;drg=null;
  cb.textContent=t.io?'Tirar '+t.n+' da iniciativa':'Adicionar '+t.n+' à iniciativa';
  cm.style.left=Math.max(4,Math.min(cx,innerWidth-290))+'px';cm.style.top=Math.min(cy,innerHeight-50)+'px';
  cb.onclick=()=>{cm.hidden=true;t.io=!t.io;if(t.io){t.ini='';mini(false)}syncTokenPatch(t,{in_initiative:t.io,initiative:t.ini});renderIni();if(t.io){const li=ol.children[list().indexOf(t)];const n=li&&li.querySelector('input[type=number]');if(n)n.focus()}}
}
cv.addEventListener('contextmenu',e=>{e.preventDefault();menu(e.clientX,e.clientY)});
let at=[0,0];const stop=()=>clearTimeout(hold);
cv.addEventListener('pointerdown',e=>{cm.hidden=true;stop();at=[e.clientX,e.clientY];if(e.pointerType==='touch'&&isGM())hold=setTimeout(()=>menu(...at),600)});
cv.addEventListener('pointermove',e=>{if(Math.hypot(e.clientX-at[0],e.clientY-at[1])>10)stop()});
cv.addEventListener('pointerup',stop);cv.addEventListener('pointercancel',stop);
addEventListener('keydown',e=>{if(e.key==='Escape')cm.hidden=true});
setInterval(()=>{if(!box.contains(document.activeElement)&&stamp()!==sig)renderIni()},400);renderIni();
