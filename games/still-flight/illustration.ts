// Shared by the flight worlds and the standalone lighting study.
export const brushGLSL=`float sat(float a){return clamp(a,0.,1.);}
float stroke(float x,float t){
  float a=max(.002,fwidth(x)*.68);
  return smoothstep(t-a,t+a,x);
}
`;

export const oceanGLSL=`vec3 weather(vec3 n){
  // Paint strata in the spinning planet's local frame. Stretch the wisps
  // along lines of latitude and break their edges into small brush marks.
  const vec3 sea=vec3(.035,.27,.43);
  vec3 swirl=field(n*.68);
  vec3 land=field(n*1.44+swirl*.17);
  vec3 q=n*vec3(1.,3.8,1.)+swirl*.24+land*.055;
  vec3 bands=field(q*1.34);
  vec3 streak=field(q*vec3(4.,7.,4.)+bands*.18);
  vec3 dust=field(q*15.+streak*.07);
  float h=.44*swirl.g+.58*land.r+.11*bands.g+.05*streak.r;
  vec3 paint=mix(vec3(.025,.125,.24),sea,stroke(h,-.12));
  paint=mix(paint,vec3(.05,.44,.54),stroke(h,.08));
  paint=mix(paint,vec3(.22,.64,.67),stroke(h,.205));
  float wool=swirl.b*.4+bands.r*.65+streak.r*.35+dust.r*.14+land.g*.49;
  paint=mix(paint,vec3(.26,.49,.64),stroke(wool,.055)*.82);
  paint=mix(paint,vec3(.68,.81,.83),stroke(wool,.126));
  paint=mix(paint,vec3(1.,.948,.806),stroke(wool,.196));
  return paint*(1.+dust.r*.18);
}
`;

export const daylightGLSL=`
vec3 daylight(vec3 paint,float light,float edge,vec3 haze,float grain){
  vec3 nightside=vec3(.027,.044,.097)+paint*.064;
  float shade=light+.025*grain;
  vec3 dim=mix(nightside,vec3(.07,.18,.32)+paint*.23,smoothstep(-.072,-.02,shade));
  vec3 day=paint*vec3(1.,.94,.91)*(.7+.32*light)+vec3(.04,.087,.107);
  vec3 color=mix(dim,day,smoothstep(-.002,.028,shade));
  color+=haze*vec3(.11,.29,.365)*exp(-edge*16.)*smoothstep(-.4,.09,light);
  color+=haze*vec3(.42,.624,.57)*exp(-edge*110.);
  color=mix(color,mix(vec3(1.),haze,.15),1.-smoothstep(.001,.004,edge));
  return color;
}`;

export const cosmosGLSL=`
vec3 interstellarDust(vec3 d){
  vec3 a=field(d*.76), b=field(d*2.3+a*.125);
  vec3 grit=field(d*7.+b*.095);
  float cloud=dot(d,normalize(vec3(.39,1.,-.14)))+.13*a.g+.044*b.r;
  float band=exp(-abs(cloud)*7.);
  vec3 night=vec3(.012,.025,.054)+vec3(.015,.024,.032)*(a.r+.48);
  night+=mix(vec3(.038,.099,.17),vec3(.197,.112,.094),sat(.39+a.b+d.x*.61))
    *band*sat(.56+a.g+b.b+grit.g*.48)*(1.-.8*stroke(b.g+.32*grit.g,.054));
  return night;
}
vec3 starLight(vec3 d){
  vec3 D=d-sun;
  float r=length(D);
  // Deliberately uneven star rays, with a fine white core.
  vec2 p=vec2(dot(D,normalize(vec3(sun.z,0.,-sun.x))),D.y);
  p=mat2(.992,.127,-.127,.992)*p;
  float spike=exp(-abs(p.y)*820.)*exp(-r*7.)+.87*exp(-abs(p.x)*700.)*exp(-r*14.);
  float shards=pow(abs(cos(atan(p.y,p.x)*3.+.63)),51.)*exp(-r*34.);
  vec3 flare=vec3(1.,.56,.25)*(.28*exp(-r*6.)+.42*exp(-r*20.)+1.4*exp(-r*62.)+shards);
  flare+=vec3(1.,.89,.67)*(1.48*spike+1.5*(1.-smoothstep(.012,.014,r)));
  return flare*smoothstep(.6,.97,dot(d,sun));
}`;
