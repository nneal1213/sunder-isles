// Ink drawings, shared by the map and the 3D view (units = world units, feet at 0,0). Same as Classic.
export const INK='#38230f',PAPER='#ead9b0',LAND='#d8bd80',COL=['#a8261c','#1d4a80'];
export function ink(c,w=.45){c.strokeStyle=INK;c.lineWidth=w;c.lineJoin=c.lineCap='round'}
export function shape(c,fill,pts,close=true){c.beginPath();pts.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));if(close)c.closePath();if(fill){c.fillStyle=fill;c.fill()}c.stroke()}
export function drawKeep(c,p,look){
  ink(c);const st='#f3e4bd',dk='#c9ab6c',col=COL[p];
  const tower=(x,w,h)=>{shape(c,st,[[x-w,0],[x-w,-h],[x+w,-h],[x+w,0]]);c.fillStyle=dk;c.fillRect(x+w*.35,-h+.2,w*.65-.2,h-.4);
    const q=w*2.4/5;for(let i=0;i<5;i+=2)shape(c,st,[[x-w*1.2+i*q,-h],[x-w*1.2+i*q,-h-1.5],[x-w*1.2+(i+1)*q,-h-1.5],[x-w*1.2+(i+1)*q,-h]]);
    shape(c,st,[[x-w*1.2,-h-.1],[x+w*1.2,-h-.1],[x+w*1.2,-h+.7],[x-w*1.2,-h+.7]])};
  if(look>2){shape(c,dk,[[-7,0],[-6,-3],[-4,-2],[-3,-5],[-1,-3],[1,-4],[3,-1.6],[5,-3],[7,0]]);shape(c,st,[[-2,0],[-1,-2],[2,-1.6],[3,0]]);return}
  if(look>1)shape(c,dk,[[-6.6,0],[-6.6,-2.6],[-5.6,-3.8],[-4.8,-2.4],[-4,-4.4],[-3,-3],[-3,0]]);else tower(-4.8,1.7,8);if(look)shape(c,dk,[[3,0],[3,-4],[4,-3],[4.6,-5],[5.4,-2.6],[6.6,-3.4],[6.6,0]]);else tower(4.8,1.7,8);
  tower(0,3,11);
  shape(c,col,[[-3.2,-12.6],[0,-17.4],[3.2,-12.6]]);
  shape(c,null,[[0,-17.4],[0,-21]]);shape(c,col,[[0,-21],[4.2,-20],[0,-18.7]]);
  c.beginPath();c.moveTo(-1.2,0);c.lineTo(-1.2,-2.6);c.arc(0,-2.6,1.2,Math.PI,0);c.lineTo(1.2,0);c.closePath();c.fillStyle=INK;c.fill();
  c.fillRect(-.4,-8.4,.8,1.8);
  if(look)shape(c,null,[[-1.6,-11],[-.6,-8.6],[-1.8,-6.8],[-.4,-4.6]],false);
  if(look>1)shape(c,null,[[2.2,-10.4],[1.2,-7.6],[2.4,-5.4],[1.6,-2]],false);
}
export function drawCat(c,p,dead){
  ink(c);const w='#a9793f',s=p?-1:1;c.save();c.scale(s,1);
  if(dead){shape(c,w,[[-5,0],[-4.4,-1],[3,-2.4],[3,-1.4]]);shape(c,w,[[-1,0],[2.4,-4],[3.2,-3.4],[.6,0]]);c.restore();return}
  shape(c,w,[[-5,-1.6],[5,-1.6],[5,-2.8],[-5,-2.8]]);shape(c,w,[[.2,-2.8],[1.5,-7],[2.5,-7],[3.4,-2.8]]);
  shape(c,'#8a5e2c',[[-6.4,-7.6],[-6,-8.5],[3.4,-3.4],[2.8,-2.8]]);
  c.beginPath();c.arc(-6.4,-9.3,1.5,0,7);c.fillStyle='#6a5b49';c.fill();c.stroke();
  for(const x of[-3.2,3.2]){c.beginPath();c.arc(x,-1.6,1.6,0,7);c.fillStyle='#d8bd80';c.fill();c.stroke();c.beginPath();c.moveTo(x-1.6,-1.6);c.lineTo(x+1.6,-1.6);c.moveTo(x,-3.2);c.lineTo(x,0);c.stroke()}
  shape(c,null,[[2,-7],[2,-12.4]]);shape(c,COL[p],[[2,-12.4],[6.4,-11.2],[2,-9.8]]);c.restore();
}
export function drawCatFront(c,p){     // head-on, for the 3D view: loaded, and pointed at you
  ink(c);const w='#a9793f',dk='#8a5e2c';
  shape(c,null,[[3.4,-9],[3.4,-14.2]]);shape(c,COL[p],[[3.4,-14.2],[7.8,-13],[3.4,-11.6]]);
  shape(c,dk,[[-.7,-1.8],[-.5,-6],[.5,-6],[.7,-1.8]]);
  c.beginPath();c.arc(0,-6.2,2.3,0,7);c.fillStyle='#6a5b49';c.fill();c.stroke();c.beginPath();c.arc(-.7,-6.9,.75,0,7);c.fillStyle='#a08f76';c.fill();
  shape(c,dk,[[-2.5,-5.1],[2.5,-5.1],[1.7,-3.5],[-1.7,-3.5]]);
  for(const x of[-1,1]){shape(c,w,[[x*2.8,-1.2],[x*2.8,-9.4],[x*4,-9.4],[x*4,-1.2]]);
    c.beginPath();c.ellipse(x*5.1,-2,.85,2,0,0,7);c.fillStyle='#d8bd80';c.fill();c.stroke();c.beginPath();c.moveTo(x*5.1,-3.6);c.lineTo(x*5.1,-.4);c.stroke()}
  shape(c,w,[[-4.7,-10.4],[4.7,-10.4],[4.7,-9.1],[-4.7,-9.1]]);shape(c,dk,[[-4.7,-2.6],[4.7,-2.6],[4.7,-1.4],[-4.7,-1.4]]);
}
export function drawTree(c){ink(c,.35);shape(c,null,[[0,0],[0,-2]]);shape(c,'#8f9a5c',[[-2.3,-1.6],[0,-7.4],[2.3,-1.6]]);shape(c,null,[[-1.2,-3],[.8,-2.6]]);shape(c,null,[[-.8,-4.4],[.6,-4]])}
export function waveMark(c,x,y,s){c.beginPath();c.moveTo(x-s,y);c.quadraticCurveTo(x-s*.5,y-s*.7,x,y);c.quadraticCurveTo(x+s*.5,y-s*.7,x+s,y);c.stroke()}
