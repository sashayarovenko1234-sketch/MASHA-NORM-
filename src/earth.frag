precision highp float;
varying vec2 view;
uniform vec2 centre;
uniform float zoom, dusk, cloudAmount, feather;
uniform sampler2D surfaceMap, cityMap, materialMap, vapourMap;
const float pi=3.14159265359;

// The orthographic ray through the projected disc hits the unit sphere at n.
// Inverse rotation puts the sample in the same geographic frame as d3-geo.
vec2 geographic(vec3 n){
  float c=cos(centre.y),s=sin(centre.y);
  float lat=asin(clamp(n.y*c+n.z*s,-1.,1.));
  float lon=centre.x+atan(n.x,n.z*c-n.y*s);
  return vec2(.5+lon/(2.*pi),.5-lat/pi);
}
void main(){
  vec2 xy=vec2(view.x*450.,view.y*320.-5.)/(270.*zoom);
  float r=length(xy);
  if(r>1.17)discard;
  float z=sqrt(max(0.,1.-r*r));
  vec3 n=normalize(vec3(xy,z));
  // Studio sunlight, independent of clock time. Night brings the sun behind Earth.
  vec3 sun=normalize(mix(vec3(-.86,.52,.53),vec3(-.27,.3,-1.),dusk));
  float incidence=dot(n,sun);
  float edgeLight=smoothstep(-.46,.86,incidence);
  float altitude=max(0.,r-1.);
  vec3 blue=mix(vec3(.045,.23,.65),vec3(.29,.77,1.),edgeLight);
  float halo=(.25+.75*edgeLight)*(.68*exp(-altitude*125.)+.27*exp(-altitude*29.));
  vec4 sky=vec4(blue*halo,halo);
  if(r>1.+feather){gl_FragColor=sky;return;}

  vec2 uv=geographic(n);
  vec3 day=texture2D(surfaceMap,uv).rgb;
  vec3 material=texture2D(materialMap,uv).rgb;
  float water=smoothstep(.15,.86,material.b);
  vec3 north=vec3(0.,cos(centre.y),sin(centre.y));
  vec3 east=cross(north,n);
  east/=max(length(east),.001);
  vec2 slope=(material.rg-.5)*3.2;
  vec3 relief=normalize(n+(east*slope.x+cross(n,east)*slope.y)*(1.-water));
  float direct=max(dot(relief,sun),0.);
  float daylight=smoothstep(-.13,.14,incidence);

  vec3 ocean=day*vec3(.35,.76,.82)+vec3(.003,.035,.075);
  vec3 ground=mix(day*vec3(1.11,1.03,.96),ocean,water);
  vec3 reflection=normalize(sun+vec3(0.,0.,1.));
  float glint=max(dot(n,reflection),0.);
  ground+=water*vec3(.89,.93,1.)*(.44*pow(glint,130.)+.16*pow(glint,22.));

  // Sample a second, slightly larger shell. Its shadow is offset away from the sun.
  vec3 shell=normalize(vec3(xy,sqrt(max(0.,1.009-r*r))));
  vec2 cloudUV=geographic(shell);
  float cloud=texture2D(vapourMap,cloudUV).r*cloudAmount;
  float shade=texture2D(vapourMap,geographic(normalize(n+sun*.005))).r*cloudAmount;
  vec3 lit=ground*(.46+.76*sqrt(direct))*(1.-.46*shade);
  vec3 cloudColor=vec3(.97,.988,1.)*(.45+.65*sqrt(max(0.,incidence)));
  lit=mix(lit,cloudColor,smoothstep(.015,.94,cloud)*.94);
  vec3 night=texture2D(cityMap,uv).rgb;
  float cities=smoothstep(.12,.75,night.r);
  vec3 dark=night*vec3(.88,.96,1.13)+vec3(.006,.026,.067);
  dark+=cities*vec3(.72,.39,.11);
  dark=mix(dark,vec3(.12,.18,.28),cloud*.24);
  vec3 col=mix(dark,lit,daylight);
  float grazing=1.-z;
  float twilight=exp(-abs(incidence)*11.)*(1.-dusk);
  col+=vec3(.23,.092,.03)*twilight*(.25+cloud);
  col=mix(col,blue,pow(grazing,2.4)*(.38+.55*edgeLight));
  col+=vec3(.36,.64,.82)*pow(grazing,7.)*(.18+.82*edgeLight);
  gl_FragColor=mix(vec4(col,1.),sky,smoothstep(1.-feather,1.+feather,r));
}
