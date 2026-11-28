// Original stylised showroom studies. Vertex colours are sRGB; Y is up, +X is the nose.
const designs = {
  x5: {length:4.92,width:2.0,belt:1.03,roof:1.82,rear:-1.38,front:0.82,paint:[0.48,0.57,0.64],suv:true,bmw:true},
  cls63: {length:4.94,width:1.91,belt:0.94,roof:1.43,rear:-1.35,front:0.72,paint:[0.78,0.8,0.82],coupe:true},
  s600: {length:5.18,width:1.94,belt:1.02,roof:1.53,rear:-1.33,front:0.82,paint:[0.12,0.16,0.21],luxury:true},
  m3: {length:4.79,width:1.94,belt:0.93,roof:1.44,rear:-1.13,front:0.72,paint:[0.09,0.43,0.35],bmw:true,sport:true}
};
const glass=[0.06,0.13,0.19],rubber=[0.055,0.063,0.073],chrome=[0.65,0.71,0.76],dark=[0.04,0.055,0.075];

export function buildShowroomMesh(id) {
  const car=designs[id]||designs.x5;
  const positions=[],normals=[],colors=[];
  const shade=(color,factor)=>color.map(value=>Math.min(1,value*factor));
  function triangle(a,b,c,color) {
    const u=b.map((value,index)=>value-a[index]),v=c.map((value,index)=>value-a[index]);
    const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    const length=Math.hypot(...n)||1;
    for(const point of [a,b,c]){positions.push(...point);normals.push(...n.map(value=>value/length));colors.push(...color);}
  }
  function quad(a,b,c,d,color){triangle(a,b,c,color);triangle(a,c,d,color);}
  function box(x,y,z,l,h,w,color) {
    const a=[x-l/2,y-h/2,z-w/2],b=[x+l/2,y-h/2,z-w/2],c=[x+l/2,y+h/2,z-w/2],d=[x-l/2,y+h/2,z-w/2];
    const e=[a[0],a[1],z+w/2],f=[b[0],b[1],z+w/2],g=[c[0],c[1],z+w/2],j=[d[0],d[1],z+w/2];
    quad(a,d,c,b,color);quad(e,f,g,j,color);quad(a,b,f,e,color);quad(d,j,g,c,color);quad(b,c,g,f,color);quad(a,e,j,d,color);
  }
  function loft(sections,color) {
    const rings=sections.map(section=>section.points.map(([y,z])=>[section.x,y,z]));
    for(let index=0;index<rings.length-1;index++)for(let side=0;side<rings[index].length;side++){
      const next=(side+1)%rings[index].length;
      quad(rings[index][side],rings[index+1][side],rings[index+1][next],rings[index][next],color);
    }
    for(const [ring,reverse] of [[rings[0],true],[rings.at(-1),false]]){
      const centre=[ring[0][0],ring.reduce((sum,p)=>sum+p[1],0)/ring.length,0];
      for(let i=0;i<ring.length;i++){
        const next=(i+1)%ring.length;
        if(reverse)triangle(centre,ring[next],ring[i],color);else triangle(centre,ring[i],ring[next],color);
      }
    }
  }
  function cylinder(x,y,z,radius,depth,color,segments=32) {
    for(let index=0;index<segments;index++){
      const a=index*Math.PI*2/segments,b=(index+1)*Math.PI*2/segments;
      const p=[x+Math.cos(a)*radius,y+Math.sin(a)*radius,z-depth/2],q=[x+Math.cos(b)*radius,y+Math.sin(b)*radius,z-depth/2];
      const r=[q[0],q[1],z+depth/2],s=[p[0],p[1],z+depth/2];
      quad(p,q,r,s,color);triangle([x,y,z-depth/2],q,p,color);triangle([x,y,z+depth/2],s,r,color);
    }
  }
  function wheel(x,side) {
    const radius=car.suv?0.46:0.41,y=radius,z=side*(car.width/2-0.02);
    const major=radius-0.09,minor=0.095;
    const point=(angle,tube)=>[x+(major+minor*Math.cos(tube))*Math.cos(angle),y+(major+minor*Math.cos(tube))*Math.sin(angle),z+minor*Math.sin(tube)];
    for(let around=0;around<36;around++)for(let band=0;band<10;band++){
      const a=around*Math.PI/18,b=(around+1)*Math.PI/18,c=band*Math.PI/5,d=(band+1)*Math.PI/5;
      quad(point(a,c),point(b,c),point(b,d),point(a,d),band%3?rubber:shade(rubber,1.18));
    }
    const face=z+side*0.09,rim=radius*0.73;
    cylinder(x,y,face,rim,0.035,dark);
    cylinder(x,y,face+side*0.008,rim*0.83,0.008,[0.31,0.33,0.35]);
    box(x+0.19,y,face+side*0.022,0.11,0.24,0.035,car.sport?[0.85,0.18,0.12]:[0.31,0.34,0.37]);
    for(let spoke=0;spoke<10;spoke++){
      const angle=spoke*Math.PI/5+(spoke%2?0.065:0),width=0.023;
      const p=(r,t)=>[x+Math.cos(angle)*r-Math.sin(angle)*t,y+Math.sin(angle)*r+Math.cos(angle)*t,face+side*0.038];
      quad(p(0.075,-width),p(rim*0.97,-width*0.6),p(rim*0.97,width*0.6),p(0.075,width),chrome);
    }
    cylinder(x,y,face+side*0.043,0.085,0.022,chrome,20);
    cylinder(x,y,face+side*0.058,0.043,0.009,dark,16);
  }

  const half=car.length/2,w=car.width/2,belt=car.belt;
  const body=[[-1,0.83,0.85],[-0.94,0.97,0.96],[-0.62,1,1],[0.45,1,1],[0.89,0.97,0.94],[1,0.82,0.83]];
  loft(body.map(([x,width,height])=>({x:x*half,points:[[0.27,width*w*0.9],[0.44,width*w],[belt*height-0.08,width*w],[belt*height,width*w*0.87],[belt*height,-width*w*0.87],[belt*height-0.08,-width*w],[0.44,-width*w],[0.27,-width*w*0.9]]})),car.paint);
  box(0,0.29,0,car.length*0.86,0.11,car.width*0.9,dark);
  const roofWidth=w*(car.suv?0.78:0.73),baseWidth=w*0.89;
  const roofRear=car.rear+(car.coupe?0.55:0.32),roofFront=car.front-(car.suv?0.42:0.54);
  const cabin=[{x:car.rear,y:belt+0.04,z:baseWidth},{x:roofRear,y:car.roof-0.04,z:roofWidth},{x:roofFront,y:car.roof,z:roofWidth},{x:car.front,y:belt+0.05,z:baseWidth}];
  // Each glazed side has a sculpted roof line and visible pillars.
  for(const side of [-1,1]){
    const bottomRear=[car.rear,belt+0.04,side*baseWidth],bottomFront=[car.front,belt+0.05,side*baseWidth];
    const topRear=[roofRear,car.roof-0.04,side*roofWidth],topFront=[roofFront,car.roof,side*roofWidth];
    quad(bottomRear,bottomFront,topFront,topRear,glass);
    const pillarX=car.suv?-0.36:-0.28;
    box(pillarX,(car.roof+belt)/2,side*(roofWidth+baseWidth)/2,0.068,car.roof-belt,0.065,dark);
    box(-0.65,belt-0.08,side*(w+0.004),0.20,0.025,0.012,car.luxury?chrome:shade(car.paint,0.75));
    box(0.41,belt-0.08,side*(w+0.004),0.20,0.025,0.012,car.luxury?chrome:shade(car.paint,0.75));
    // The long sill and window trim make the silhouette read as a car from either side.
    box(-0.1,0.34,side*(w+0.008),car.length*0.64,0.055,0.025,car.luxury?chrome:dark);
    box(0.64,belt+0.12,side*(w+0.105),0.23,0.12,0.19,car.paint);
  }
  quad([car.front,belt+0.05,-baseWidth],[car.front,belt+0.05,baseWidth],[roofFront,car.roof,roofWidth],[roofFront,car.roof,-roofWidth],glass);
  quad([car.rear,belt+0.04,baseWidth],[car.rear,belt+0.04,-baseWidth],[roofRear,car.roof-0.04,-roofWidth],[roofRear,car.roof-0.04,roofWidth],glass);
  quad([roofRear,car.roof-0.04,-roofWidth],[roofRear,car.roof-0.04,roofWidth],[roofFront,car.roof,roofWidth],[roofFront,car.roof,-roofWidth],shade(car.paint,car.sport?0.45:1));
  // Thin roof rails distinguish the upright SUV from the three lower body styles.
  if(car.suv)for(const side of [-1,1])box((roofRear+roofFront)/2,car.roof+0.035,side*roofWidth*0.91,roofFront-roofRear,0.034,0.034,chrome);
  const nose=half*0.985,tail=-half*0.985;
  box(nose,0.54,0,0.035,0.21,car.width*0.75,dark);
  if(car.bmw){
    const grilleHeight=car.sport?0.38:0.23;
    for(const side of [-1,1]){
      box(nose+0.019,belt-0.22,side*0.19,0.04,grilleHeight,0.31,dark);
      for(let bar=0;bar<5;bar++)box(nose+0.045,belt-0.22,side*0.19+(bar-2)*0.048,0.015,grilleHeight*0.88,0.012,chrome);
    }
  }else{
    box(nose+0.02,belt-0.20,0,0.04,car.luxury?0.29:0.22,0.85,dark);
    const bars=car.luxury?4:2;
    for(let bar=0;bar<bars;bar++)box(nose+0.049,belt-0.20+(bar-(bars-1)/2)*0.058,0,0.012,0.014,0.81,chrome);
    cylinder(nose+0.06,belt-0.2,0,0.01,0.01,chrome);
  }
  for(const side of [-1,1]){
    box(nose,belt-0.06,side*0.64,0.045,0.095,0.39,[0.76,0.9,1]);
    box(nose+0.025,belt-0.024,side*0.64,0.008,0.018,0.33,[0.95,0.99,1]);
    box(tail,belt-0.08,side*0.65,0.05,0.105,0.42,[0.65,0.035,0.055]);
    box(tail-0.028,belt-0.043,side*0.65,0.008,0.018,0.34,[0.99,0.11,0.12]);
    box(tail,0.37,side*0.63,0.07,0.095,car.sport||car.coupe?0.18:0.12,chrome);
  }
  if(car.sport||car.coupe)box(tail+0.08,belt+0.04,0,0.11,0.035,car.width*0.76,dark);
  box(nose+0.05,0.52,0,0.012,0.07,0.30,[0.78,0.82,0.85]);
  box(tail-0.05,0.63,0,0.012,0.08,0.32,[0.78,0.82,0.85]);
  const wheelbase=car.length*(car.suv?0.62:0.64);
  for(const x of [-wheelbase/2,wheelbase/2])for(const side of [-1,1])wheel(x,side);
  return {positions:new Float32Array(positions),normals:new Float32Array(normals),colors:new Float32Array(colors)};
}
