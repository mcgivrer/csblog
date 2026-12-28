// Basse-Lumière — l'allure de chaque ambiance : lampes de rue, façades, fenêtres, enseignes, sol, arbres, et toits en pente des petites villes et des quartiers anciens.
// Style cyberpunk, ambiance 0 (mélangée) : rien n'est ajouté, les shaders sont au caractère près ceux de la ville d'origine. Les autres styles (STY) ont leurs façades, leurs enseignes et leurs lampadaires ; l'ambiance y garde ses couleurs et sa lumière. Les morceaux de GLSL se glissent dans ceux de world.js.
import * as THREE from 'three';
import { AMB, STY, VILLE } from './ville.js';
import { toit, enPente } from './aeros.js';
import { rabat, NACRE } from './architecture.js';
import { boxes, mesh, inst, mat, FS_BOITE, SOMMETS } from './world.js';
import { PARC } from './quartiers.js';

const v3 = c => `vec3(${c.map(v => Number(v).toFixed(3)).join(',')})`;
// ───────── Lampes de rue : une couleur par rue. [seuil, lumière, ampoule]
const LAMPES = AMB === 0 && STY !== 2 ? [[[.6, [1, .64, .32], [1, .74, .44]], [1, [1, .72, .42], [1, .80, .54]]], [[.7, [1, .84, .64], [1, .90, .76]], [1, [.92, .95, 1], [.96, .98, 1]]], null, [[.52, [.34, .74, 1], [.56, .86, 1]], [.93, [.60, .48, 1], [.78, .68, 1]], [1, [.40, 1, .84], [.62, 1, .90]]]][STY]
  : AMB === 3 && STY === 0 ? [[.5, [1, .52, .20], [1, .62, .30]], [.8, [1, .72, .40], [1, .80, .52]], [1, [1, .34, .20], [1, .46, .32]]] : [null,
  [[.55, [.70, .87, 1], [.80, .92, 1]], [.85, [.86, .94, 1], [.92, .97, 1]], [1, [.50, .78, 1], [.62, .86, 1]]],
  [[.6, [1, .58, .24], [1, .66, .32]], [.9, [1, .68, .36], [1, .74, .44]], [1, [1, .50, .17], [1, .58, .24]]],
  [[.36, [1, .13, .50], [1, .25, .58]], [.70, [.10, .78, 1], [.25, .88, 1]], [.92, [.50, .22, 1], [.62, .38, 1]], [1, [.15, 1, .55], [.35, 1, .65]]],
  [[.7, [1, .78, .54], [1, .84, .64]], [1, [1, .86, .68], [1, .90, .76]]]][AMB];
export const LAMPE = LAMPES && `vec3 lampCol(float k){float r=h11(k*3.7+1.3);return ${LAMPES.map(([s, c], i) => i === LAMPES.length - 1 ? v3(c) : `r<${s.toFixed(2)}?${v3(c)}:`).join('')};}`;
export const ampoule = r => LAMPES.find(l => r < l[0])?.[2] || LAMPES.at(-1)[2];

// ───────── Enseignes, lanternes et distributeurs : la palette commune
export const NEONS = STY === 0 ? [[1, .74, .42], [1, .66, .34], [.98, .80, .54], [1, .60, .30], [.92, .72, .44], [1, .84, .62]] : STY === 1 ? [[1, .93, .82], [.90, .95, 1], [1, .88, .70], [.96, .97, 1], [1, .82, .62], [.86, 1, .94]] : STY === 3 && AMB !== 3 ? [[.62, .92, 1], [.84, .80, 1], [1, .94, .84], [.70, 1, .92], [1, .84, .90], [.90, .96, 1]].map(c => AMB === 2 ? [1, .72 + c[1] * .16, .30 + c[2] * .30] : c) : [null,
  [[.72, .90, 1], [.30, .72, 1], [.95, .97, 1], [.45, .85, 1], [.55, .66, 1], [1, .95, .86]], [[1, .60, .25], [1, .74, .42], [1, .52, .18], [1, .80, .55], [.96, .64, .34], [1, .86, .62]],
  [[1, .08, .40], [.05, .90, 1], [.74, .18, 1], [.20, 1, .50], [.40, .28, 1], [1, .32, .78]], [[1, .78, .50], [.80, .95, .70], [1, .86, .66], [.68, .90, .86], [1, .70, .48], [1, .92, .78]]][AMB];
const PAR_STYLE = STY === 2 ? null : { verticales: [.0, 0, 0, .0][STY], ecrans: [0, .12, 0, .3][STY], ecranH: [999, 40, 0, 40][STY], cables: STY === 0 && (AMB === 2 || AMB === 3) ? (z, k) => k === 1 : () => false, reflets: ['.05', '.12', '', '.30'][STY] };
export const STYLE = { // facteurs d'enseignes verticales, part des façades à grand écran et hauteur qu'il leur faut, lanternes en travers des rues, arbres de rue, reflets de néon dans les vitres
  verticales: [1, .45, .25, 2.3, .12][AMB], ecrans: [.5, .4, 0, .85, 0][AMB], ecranH: [34, 44, 999, 15, 999][AMB], cables: AMB === 2 ? (z, k) => k === 1 : AMB === 3 ? () => true : AMB ? () => false : null, arbres: [null, [.75, .5, .6, .08, .3], [.55, .4, .55, .1, .3], [.25, .1, .2, .03, .08], [.95, .8, .95, .4, .7]][AMB] || (VILLE.relief < 1 ? [.85, .6, .85, .25, .55] : null), reflets: ['.55', '.16', '.06', '.95', '.05'][AMB], ...PAR_STYLE,
  entrees: [[[1, .72, .42], [1, .78, .52], [1, .70, .40], [1, .56, .28], [1, .62, .30]], [[1, .88, .70], [.95, .97, 1], [1, .86, .66], [1, .80, .58], [1, .74, .44]], null, [NEONS?.[0], NEONS?.[1], NEONS?.[2], NEONS?.[4], NEONS?.[3]]][STY], // lumière au-dessus des portes, par usage
};
// Lampadaires : la crosse et sa lanterne, le mât fin à plateau, l'arc blanc. pied : les boîtes ; y, taille : l'ampoule
export const REVERBERE = [
  { y: 5.52, taille: [.30, .44, .30], pied(x, z, ax, s) { const n = [.045, .055, .050, 0], d = o => ax ? [x, z - s * o] : [x - s * o, z], B = (o, y, l, h, e) => { const [X, Z] = d(o); return [X, y, Z, ax ? e : l, h, ax ? l : e, ...n]; }; return [B(0, 0, .36, .16, .36), B(0, .16, .24, .75, .24), B(0, .9, .12, 5.0, .12), B(0, 5.85, .20, .14, .20), B(.18, 5.98, .34, .08, .07), B(.55, 6.14, .50, .07, .07), B(.98, 6.10, .42, .07, .07), B(1.24, 5.98, .16, .16, .07), B(1.3, 5.96, .46, .07, .46), B(1.3, 6.03, .22, .12, .22), B(1.3, 5.46, .22, .06, .22), B(.30, 5.62, .40, .05, .05)]; } },
  { y: 6.30, taille: [.86, .035, .26], pied(x, z, ax, s) { const n = [.055, .058, .062, 0], d = o => ax ? [x, z - s * o] : [x - s * o, z], B = (o, y, l, h, e) => { const [X, Z] = d(o); return [X, y, Z, ax ? e : l, h, ax ? l : e, ...n]; }; return [B(0, 0, .09, 6.40, .16), B(.80, 6.335, 1.7, .065, .34)]; }, ax: true },
  null,
  { y: 6.37, taille: [.40, .03, .32], pied(x, z, ax, s) { const n = [.30, .315, .335, 0], c = NACRE.l[0], d = o => ax ? [x, z - s * o] : [x - s * o, z], B = (o, y, l, h, e, k = n) => { const [X, Z] = d(o); return [X, y, Z, ax ? e : l, h, ax ? l : e, ...k]; }; return [B(0, 0, .26, .22, .26), B(0, .22, .15, 4.0, .15), B(0, 4.22, .10, 2.30, .10), B(.86, 6.46, 1.9, .05, .16), B(1.30, 6.40, .56, .06, .42), B(-.085, .6, .015, 3.2, .05, [...c, 2.4])]; } }][STY];
export const ECRAN = ['.75', '.6', '', '.5'][STY]; // affiches et écrans : des teintes pâles éblouissent plus vite que des néons
export const LISERE = [.05, .9, 1.8, 1.5][STY]; // filet lumineux au bord des auvents
// Enseignes : planche peinte et lettres crème éclairées par la rue ; lettres blanches rétroéclairées sur un fond mat ; fines lettres de lumière sur un verre fumé
// De grandes lettres au-dessus du seuil du halo (0,7) feraient une tache où le nom ne se lit plus : elles restent dessous, même quand le joueur pousse la lumière et le halo
export const ENSEIGNE = ['float zk=s*4.;vec3 bo=zk<1.?vec3(.030,.070,.050):zk<2.?vec3(.140,.026,.022):zk<3.?vec3(.028,.045,.095):vec3(.045,.036,.030);c=mix(bo*(.85+.3*vn(vQ*vec2(3.,40.))),vec3(.62,.52,.34),smoothstep(.35,.6,t));c=c*(amb(vec3(0.,1.,0.))*1.5+lamps(vW)*1.1)+c*vec3(1.,.74,.44)*uLamp*(.35+1.1*exp(-3.*(1.-vQ.y)));fl=1./max(.02,mix(.03,1.,pw(vW.xz))*(1.-uDay*.45));',
  'vec3 bo=s<.5?vec3(.055,.058,.062):vec3(.30,.20,.12);float zt=smoothstep(.45,.65,t)*step(.17,vQ.y)*step(vQ.y,.83)*step(.07,vQ.x)*step(vQ.x,.93);c=bo*(amb(vec3(0.,1.,0.))*1.5+lamps(vW)*1.);c=mix(c,mix(vec3(1.),vC,.45)*(.55-.03*uLamp),zt)+vC*g*.06*uLamp;fl=1.;', '',
  'float zt=smoothstep(.40,.70,t);c=mix(vec3(.010,.013,.017)+vC*.022,mix(vec3(1.),vC,.7)*.54,zt)+vC*g*.10;fl=1.;'][STY];
export const HERBE = AMB === 4 || VILLE.relief < .2 || STY === 1 || STY === 3; // un bas-côté d'herbe entre la chaussée et le trottoir

// ───────── Façades. k : la famille de matériau ; chaque morceau garde les noms du shader (sd graine, ty usage, ru et rv mètres sur la façade, f place dans la baie)
const F_ORIGINE = () => [null,
  { // affaires : murs-rideaux, lumière froide
    base: `if(ty<3.5)base=zk<.42?vec3(.030,.044,.056):zk<.72?vec3(.030,.052,.050):zk<.88?vec3(.115,.128,.138):vec3(.165,.165,.16);`,
    mat: `if(ty<3.5)wt=zk<.72?9.:1.;`, fen: `if(ty<3.5){if(zk<.72){hw=.478;hh=.46;}else{hw=.43;hh=.33;}}`,
    lum: `wc=mix(mix(vec3(.62,.82,1.),vec3(.94,.97,1.),hue),wc,step(.88,h21(c+9.))*.8);`, shop: `sc=ty>2.5?mix(vec3(.40,.66,1.),vec3(1.,.80,.56),step(.5,sd)):mix(vec3(.80,.92,1.),vec3(1.,.88,.70),step(.6,sd));`,
    decor: `if(ty<3.5){if(zk>=.72)base=mix(base,base*1.35,step(f.y,.10)*in0*(1.-far));if(!mais)base=mix(base,sd<.5?vec3(.098,.100,.106):vec3(.205,.200,.190),step(vW.y,4.1));}`,
    bords: `if(vB<.5&&ty>.5&&ty<1.5&&vW.y>.2&&vW.y<4.1){float zg=fract(vF.x/3.4),zf=smoothstep(.0,.015,zg-.02)*smoothstep(.0,.015,.98-zg)*step(.05,abs(vW.y-2.95)),zd=max(dn,.05);vec2 zb=vec2(vF.x+tg/zd*5.,vW.y+vd.y/zd*5.);float zi=(.20+.15*step(.62,fract(zb.x*.21+sd))+.10*step(abs(zb.y-.6),.5)*step(.8,fract(zb.x*.11+sd*3.)))*step(zb.y,3.6)*(1.-.5*step(zb.y,.05))+step(3.6,zb.y)*(.10+1.1*step(.72,fract(zb.x*.42)));
     base=mix(base,vec3(.03),zf);em+=mix(vec3(.74,.87,1.),vec3(1.,.85,.64),step(.5,fract(sd*23.)))*zi*zf*on*(1.-.72*uDay);em=mix(em,ville(reflect(vd,n),vW),(.2+.6*pow(clamp(1.-dn,0.,1.),3.))*zf*(1.-far));} // hall vitré des bureaux
     {float zj=(1.-uDay*.6)*on;em+=vec3(.68,.87,1.)*smoothstep(.42,.05,vTop-vW.y)*step(.25,h11(sd*13.))*1.5*zj;if(sd>.78&&vW.y>4.6&&ty<3.5)em+=vec3(.55,.80,1.)*smoothstep(.17,.06,ed)*1.8*zj;}` },
  { // vieille ville : brique, pierre, ocre ; fenêtres hautes, encadrements et volets
    base: `if(ty<3.5)base=zk<.30?vec3(.215,.092,.058):zk<.56?vec3(.330,.280,.205):zk<.74?vec3(.350,.232,.115):zk<.90?vec3(.300,.158,.105):vec3(.225,.215,.195);else base=vec3(.175,.088,.060);`,
    mat: `wt=zk<.30||ty>3.5?0.:9.;if(wt>8.&&nr>.01)base*=mix(1.,mix(.70,1.,smoothstep(.0,.05,fract(rv/.62))*mix(1.,smoothstep(.0,.03,fract(ru/1.24+step(.5,fract(rv/1.24))*.5)),step(rv,4.4))),nr*(rv<4.4?1.:.35));`,
    fen: `if(ty<3.5){hw=.205;hh=.335;}`, lum: `wc=mix(vec3(1.,.60,.26),vec3(1.,.77,.48),hue)*mix(1.,2.4,far);`, shop: `sc=mix(vec3(1.,.60,.28),vec3(1.,.78,.50),step(.5,sd));`,
    decor: `if(ty<3.5){vec2 ze=abs(f-.5)-vec2(hw,hh);float za=step(max(ze.x*cw,ze.y*ch),.17)*(1.-step(max(ze.x,ze.y),0.))*in0*(1.-far);base=mix(base,vec3(.40,.36,.285),za*.85);if(fract(sd*7.3)<.55&&ty<.5){float zv=step(abs(ze.x*cw-.42),.25)*step(ze.y,.0)*in0*(1.-far);vec3 zc=fract(sd*19.)<.34?vec3(.075,.150,.105):fract(sd*19.)<.67?vec3(.085,.135,.185):vec3(.270,.235,.185);base=mix(base,zc*mix(1.,.72,nr*step(.5,fract(rv/.11))),zv);}}base=mix(base,vec3(.375,.335,.265),step(4.05,vW.y)*step(vW.y,4.4)*step(ty,3.5)*.8);`,
    bords: `base=mix(base,vec3(.390,.350,.280),smoothstep(.62,.50,vTop-vW.y)*step(ty,3.5));base*=1.-.5*smoothstep(.20,.05,abs(vTop-vW.y-.72));em+=vec3(1.,.58,.24)*base*1.5*exp(-vW.y*.16)*step(.45,h11(sd*13.))*step(ty,3.5)*uLamp*on;` },
  { // néon : façades noires, tubes, bandeaux et chenillards
    base: `if(ty<3.5)base=zk<.5?vec3(.020,.023,.032):zk<.8?vec3(.034,.026,.042):vec3(.018,.032,.036);else base*=.55;`,
    mat: `wt=zk<.5?1.:2.;`, fen: `if(ty<3.5){hw=.41;hh=.25;}`, lum: `wc=hue<.28?vec3(1.,.16,.50):hue<.56?vec3(.12,.80,1.):hue<.74?vec3(.58,.32,1.):wc;`, shop: `sc=ty>2.5?sc:mix(vec3(.16,.92,1.),vec3(1.,.30,.72),step(.5,sd));`, decor: '',
    bords: `{float zq=fract(sd*43.);vec3 zn=zq<.32?vec3(1.,.06,.38):zq<.62?vec3(.04,.86,1.):zq<.82?vec3(.62,.14,1.):zq<.93?vec3(.12,1.,.46):vec3(1.,.42,.06),zm=zn.gbr;float zj=(1.-uDay*.55)*on,zt=mix(1.,.35+.65*smoothstep(.1,.9,sin(vW.y*.33-uT*2.1+sd*30.)),step(.5,fract(sd*11.))*uFlick);
     if(vW.y>4.6){if(sd>.16)em+=zn*smoothstep(.30,.11,ed)*2.9*zj*zt;if(fract(sd*7.)<.62)em+=zm*smoothstep(.19,.07,abs(mod(vW.y-4.4,ch*(3.+floor(fract(sd*17.)*4.)))-.2))*2.3*zj;if(fract(sd*29.)>.66&&vF.y>9.)em+=zn*smoothstep(.16,.05,abs(abs(vF.x-vF.y*.5)-vF.y*.17))*2.*zj*zt;}
     em+=zn*(smoothstep(.55,.12,abs(vTop-vW.y-.3))*2.2+.05*exp(-ed*.7))*zj;em+=zm*smoothstep(.10,.03,abs(vW.y-4.12))*2.*zj*step(ty,3.5);}` },
  { // résidentielle : enduits clairs, encadrements blancs, lumière douce
    base: `if(ty<3.5)base=zk<.20?vec3(.435,.375,.285):zk<.38?vec3(.300,.365,.290):zk<.55?vec3(.450,.305,.235):zk<.70?vec3(.285,.355,.420):zk<.86?vec3(.470,.450,.405):vec3(.420,.335,.215);`,
    mat: `if(ty<3.5)wt=9.;`, fen: `if(ty<3.5){hw=.255;hh=.325;}`, lum: `wc=mix(vec3(1.,.68,.36),vec3(1.,.82,.58),hue)*mix(1.,2.2,far);`, shop: `sc=mix(vec3(1.,.76,.48),vec3(.78,.95,.72),step(.62,sd));`,
    decor: `if(ty<3.5){vec2 ze=abs(f-.5)-vec2(hw,hh);float za=step(max(ze.x*cw,ze.y*ch),.13)*(1.-step(max(ze.x,ze.y),0.))*in0*(1.-far);base=mix(base,vec3(.52,.51,.48),za*.9);base=mix(base,vec3(.50,.49,.46),step(f.y,.06)*in0*(1.-far)*.75);base*=1.-.35*smoothstep(.13,.06,f.y)*step(.06,f.y)*in0*(1.-far);}base*=mix(.55,1.,smoothstep(.7,.8,vW.y));`,
    bords: `base=mix(base,vec3(.50,.49,.455),smoothstep(.50,.40,vTop-vW.y)*step(ty,3.5));` },
][AMB];
const pal = (L, S = [.30, .56, .74, .90]) => L.map((c, i) => i < L.length - 1 ? `zk<${S[i].toFixed(2)}?${v3(c)}:` : v3(c)).join('');
// Classique : brique, pierre de taille et enduit, fenêtres hautes à petits carreaux, volets, corniches ; les tons suivent l'ambiance
function classique() {
  const T = [[[.215, .092, .058], [.330, .285, .210], [.350, .240, .125], [.365, .345, .290], [.165, .080, .055]], [[.200, .095, .068], [.300, .295, .280], [.365, .345, .300], [.150, .150, .152], [.390, .380, .350]], [[.215, .092, .058], [.330, .280, .205], [.350, .232, .115], [.300, .158, .105], [.225, .215, .195]], [[.190, .050, .045], [.052, .100, .080], [.360, .300, .200], [.050, .066, .120], [.120, .075, .050]], [[.300, .150, .100], [.435, .375, .285], [.300, .365, .290], [.450, .305, .235], [.440, .430, .390]]][AMB], sombre = AMB === 3;
  return { garage: true, base: `if(ty<3.5)base=${pal(T)};else base=vec3(.175,.088,.060);`,
    mat: `wt=zk<.30||ty>3.5?0.:9.;if(wt>8.&&nr>.01)base*=mix(1.,mix(.70,1.,smoothstep(.0,.05,fract(rv/.62))*mix(1.,smoothstep(.0,.03,fract(ru/1.24+step(.5,fract(rv/1.24))*.5)),step(rv,4.4))),nr*(rv<4.4?1.:.30));`,
    fen: `if(ty<3.5){hw=ty>.5&&ty<1.5?.30:.22;hh=.345;}`, lum: `wc=mix(${AMB === 1 ? 'vec3(1.,.80,.58),vec3(1.,.90,.76)' : sombre ? 'vec3(1.,.48,.20),vec3(1.,.70,.40)' : 'vec3(1.,.60,.26),vec3(1.,.77,.48)'},hue)*mix(.7,2.,far);`, shop: `sc=mix(vec3(1.,.62,.30),vec3(1.,.80,.54),step(.5,sd));sc*=.62;`,
    decor: `if(ty<3.5){vec2 ze=abs(f-.5)-vec2(hw,hh);float za=step(max(ze.x*cw,ze.y*ch),.17)*(1.-step(max(ze.x,ze.y),0.))*in0*(1.-far);base=mix(base,${v3(sombre ? [.42, .30, .14] : [.42, .39, .32])},za*.85);
      vec2 zf=(f-.5)/vec2(hw,hh);frm=max(frm,win*nr*max(smoothstep(.040,.030,abs(abs(fract(zf.x)-.5)-.5)*hw*cw),smoothstep(.040,.030,abs(abs(fract(zf.y*2.)-.5)-.5)*hh*ch*.5)));
      if(fract(sd*7.3)<.5&&ty<.5){float zv=step(abs(ze.x*cw-.42),.25)*step(ze.y,.0)*in0*(1.-far);vec3 zc=fract(sd*19.)<.34?vec3(.075,.150,.105):fract(sd*19.)<.67?vec3(.085,.135,.185):vec3(.270,.235,.185);base=mix(base,zc*mix(1.,.72,nr*step(.5,fract(rv/.11))),zv);}
      float zb=step(abs(f.y-.04),.028)*in0*(1.-far);base=mix(base,base*1.35,zb);}base=mix(base,${v3(sombre ? [.36, .26, .13] : [.385, .350, .285])},step(4.05,vW.y)*step(vW.y,4.42)*step(ty,3.5)*.85);`,
    bords: `if(vB<.5&&ty<1.5&&!mais&&vW.y<3.9&&vTop>6.){ // rez-de-chaussée : baies en plein cintre, à distance de la porte et du garage
      float za=abs(vN.x)>.5?vW.z:vW.x,zn=max(1.,floor((vF.y-1.6)/4.4)),zw=(vF.y-1.6)/zn,zi=(vF.x-.8)/zw,zc=(fract(zi)-.5)*zw,zm=za-zc,libre=abs(vI.z-vO.x)<.5&&abs(zm-vO.y)<2.6||abs(vI.z-vG.x)<.5&&abs(zm-vG.y)<3.9?0.:1.;libre*=step(0.,zi)*step(zi,zn);
      float zr=length(vec2(zc,max(0.,vW.y-2.45))),zo=smoothstep(.95,.93,zr)*step(.95,vW.y),ze=smoothstep(1.24,1.22,zr)*step(.80,vW.y)*(1.-zo);base=mix(base,${v3([.42, .39, .32])},ze*libre*.85);
      float zq=max(step(abs(zc),.035),step(abs(vW.y-2.45),.035))*nr,zv=zo*libre*(1.-zq),zl=step(.45,h21(vec2(floor(zi),sd*77.)))*(1.-uDay*.8);base=mix(base,vec3(.030,.032,.036),zo*libre);em=mix(em,ville(reflect(vd,n),vW)*(.22+.6*pow(clamp(1.-dn,0.,1.),3.)),zv*(1.-far));em+=vec3(1.,.70,.38)*zv*zl*on*.42*(.6+.4*smoothstep(3.4,1.,vW.y));}
      {float zt=vTop-vW.y;vec3 zp=${v3(sombre ? [.38, .28, .14] : [.400, .365, .300])};base=mix(base,zp,smoothstep(.95,.85,zt)*step(ty,3.5));base*=1.-.45*smoothstep(.10,.02,abs(zt-.98))-.30*smoothstep(.05,.01,abs(zt-.45))*nr;base*=1.-.35*step(.5,fract(vF.x/.42))*step(abs(zt-.72),.12)*nr;base=mix(base,zp,smoothstep(.62,.54,min(vF.x,vF.y-vF.x))*step(.35,h11(sd*17.))*step(ty,3.5)*(.55+.45*step(.5,fract(rv/1.24)))*.8);
      em+=vec3(1.,.62,.30)*base*1.5*exp(-vW.y*.15)*step(.35,h11(sd*13.))*step(ty,3.5)*uLamp*on;}` };
}
// Contemporain : béton clair, lames de bois, métal sombre et terre cuite ; grandes baies, lumière douce et rare
function contemporaine() {
  const T = [[[.255, .160, .088], [.375, .372, .358], [.470, .465, .450], [.080, .086, .092], [.300, .175, .115]], [[.120, .135, .150], [.350, .360, .370], [.465, .470, .475], [.065, .075, .088], [.240, .250, .260]], [[.300, .165, .100], [.370, .335, .285], [.440, .410, .350], [.250, .160, .095], [.330, .210, .140]], [[.070, .062, .070], [.190, .190, .200], [.330, .325, .330], [.045, .050, .060], [.150, .080, .070]], [[.330, .215, .125], [.470, .455, .420], [.520, .515, .500], [.260, .290, .250], [.420, .330, .235]]][AMB], bois = `(zk<.30?1.:0.)`;
  return { base: `if(ty<3.5)base=${pal(T)};else base=vec3(.20,.205,.21);`,
    mat: `wt=9.;if(nr>.01){float zl=${bois};base*=mix(1.,zl>.5?mix(.55,1.,smoothstep(.06,.16,fract(ru/.17)))*(.82+.34*h11(floor(ru/.17)+sd*90.)):mix(.72,1.,smoothstep(.0,.012,min(fract(ru/2.6),fract((rv-4.6)/3.3))))*(.95+.1*h21(floor(vec2(ru/2.6,(rv-4.6)/3.3))+sd*7.)),nr);}`,
    fen: `if(ty<3.5){float zf=h11(sd*67.);if(zf<.36){hw=.462;hh=.395;}else if(zf<.68){hw=.27;hh=.42;}else{hw=.44;hh=.29;}}`,
    lum: `wc=mix(${AMB === 1 ? 'vec3(.90,.95,1.),vec3(1.,.94,.84)' : AMB === 3 ? 'vec3(1.,.62,.40),vec3(.72,.86,1.)' : 'vec3(1.,.80,.56),vec3(1.,.92,.78)'},hue)*mix(.7,1.,far);`, shop: `sc=mix(vec3(1.,.90,.74),vec3(.94,.97,1.),step(.6,sd));sc*=.52;`,
    decor: `if(ty<3.5){float zd=step(abs(f.y-.03),.024)*in0*(1.-far);base=mix(base,vec3(.10,.105,.11),zd*.8);}`,
    toit: `{float zv=smoothstep(.42,.52,vn(vW.xz*.31+sd*40.)),zd=step(.5,fract(sd*23.));vec3 zg=mix(vec3(.030,.070,.020),vec3(.075,.125,.034),vn(vW.xz*3.1));base=mix(zd>.5?vec3(.21,.15,.095)*(.75+.35*step(.08,fract(vW.x/.16))):vec3(.20,.20,.19)*(.8+.4*vn(vW.xz*9.)),zg,zv*.85);}`,
    bords: `if(vB<.5&&ty>.5&&ty<1.5&&vW.y>.12&&vW.y<4.1){float zg=fract(vF.x/3.0),zf=smoothstep(.0,.018,zg-.025)*smoothstep(.0,.018,.975-zg);float zd=max(dn,.05);vec2 zb=vec2(vF.x+tg/zd*4.5,vW.y+vd.y/zd*4.5);float zi=(.17+.13*step(.6,fract(zb.x*.21+sd))+.12*step(abs(zb.y-.55),.5)*step(.75,fract(zb.x*.13+sd*3.)))*step(zb.y,3.7)*(1.-.4*step(zb.y,.05))+step(3.7,zb.y)*(.10+.5*step(abs(fract(zb.x*.38)-.5),.09));base=mix(base,vec3(.028),zf);em+=vec3(1.,.86,.66)*zi*zf*on*(1.-.72*uDay);em=mix(em,ville(reflect(vd,n),vW),(.2+.6*pow(clamp(1.-dn,0.,1.),3.))*zf*(1.-far));} // hall vitré des bureaux
      if(!mais&&ty<3.5){float zt=vTop-vW.y;base=mix(base,vec3(.30,.30,.295),smoothstep(.34,.30,zt)*.7);em+=${AMB === 3 ? '(h11(sd*41.)<.5?vec3(1.,.30,.46):vec3(.20,.72,1.))' : 'vec3(1.,.86,.64)'}*smoothstep(.10,.04,abs(zt-.42))*(1.-uJour)*${AMB === 3 ? '.9' : '.42'}*on*step(.35,h11(sd*13.));}` };
}
// Futuriste : les socles, les services et les usines reprennent la nacre et les lignes fines des volumes courbes (formes.js) ; rez-de-chaussée vitré
function futuriste() {
  const Q = NACRE, L = Q.l;
  return { base: `if(ty<3.5)base=zk<.40?${v3(Q.n[0][0])}:zk<.72?${v3(Q.n[1][0])}:${v3(Q.n[2][0])};else base=${v3(Q.n[1][0].map(v => v * .7))};`,
    mat: `wt=9.;{float zn=pow(1.-dn,2.2);base=mix(base,zk<.40?${v3(Q.n[0][1])}:zk<.72?${v3(Q.n[1][1])}:${v3(Q.n[2][1])},zn);base*=mix(1.,smoothstep(.0,.012,fract(ru/4.2+step(4.6,rv)*.5*floor((rv-4.6)/3.3))),nr*.35);}`,
    fen: `if(ty<3.5){hw=.497;hh=.27;}`, lum: `wc=mix(${v3(Q.p[0])},${v3(Q.p[1])},step(.62,hue))*mix(.6,1.,far);`, shop: `sc=mix(${v3(Q.p[0])},${v3(Q.p[1])},step(.5,sd));sc*=.45;`,
    decor: `if(ty<3.5){float zd=smoothstep(.03,.0,abs(f.y-(.5-hh)))*in0*(1.-far)*nr;base*=1.-.3*zd;}`,
    toit: `{float zv=smoothstep(.40,.50,vn(vW.xz*.27+sd*40.));base=mix(vec3(.27,.28,.29)*(.85+.25*vn(vW.xz*4.)),mix(vec3(.030,.075,.020),vec3(.085,.145,.035),vn(vW.xz*3.3)),zv*.9);}`,
    bords: `if(vB<.5&&ty<1.5&&!mais&&vW.y>.15&&vW.y<4.0){float zg=fract(vF.x/3.6),zf=smoothstep(.0,.014,zg-.02)*smoothstep(.0,.014,.98-zg);float zd=max(dn,.05);vec2 zb=vec2(vF.x+tg/zd*4.5,vW.y+vd.y/zd*4.5);float zi=(.20+.14*step(.62,fract(zb.x*.19+sd)))*step(zb.y,3.6)*(1.-.5*step(zb.y,.05))+step(3.6,zb.y)*(.10+.6*step(abs(fract(zb.x*.30)-.5),.05));base=mix(base,vec3(.03),zf);em+=.72*mix(${v3(Q.p[0])},${v3(Q.p[1])},step(.5,fract(sd*23.)))*zi*zf*on*(1.-.72*uDay);em=mix(em,ville(reflect(vd,n),vW),(.2+.6*pow(clamp(1.-dn,0.,1.),3.))*zf*(1.-far));}
      if(!mais){vec3 zl=h11(sd*71.)<.34?${v3(L[0])}:h11(sd*71.)<.67?${v3(L[1])}:${v3(L[2])};float zt=vTop-vW.y,zw=max(.05,vdist*.0009);em+=zl*(smoothstep(zw,zw*.3,abs(zt-.22))+.35*smoothstep(zw,zw*.3,abs(vW.y-4.28))*step(ty,3.5))*${(Q.f * .55).toFixed(2)}*(1.-uDay*.55)*on;}` };
}
const F = [classique, contemporaine, F_ORIGINE, futuriste][STY]();
export const FACADE = F ? { base: `float zk=h11(sd*91.);${F.base}`, mat: F.mat, toit: F.toit || '', garage: F.garage, fen: F.fen, lum: F.lum, shop: F.shop, decor: F.decor, bords: `if(!mais){${F.bords}}` } : null;

// ───────── Sol : pavés de la vieille ville, bas-côtés d'herbe
export const PAVES = AMB === 2 && STY === 2 || STY === 0 ? `{vec2 zg=p/vec2(.24,.17);zg.x+=.5*mod(floor(zg.y),2.);vec2 zf=abs(fract(zg)-.5);float zl=smoothstep(55.,12.,dist),zj=smoothstep(.5,.38,max(zf.x,zf.y));if(rx||rz)base=mix(base*vec3(1.55,1.38,1.18),base*vec3(1.75,1.52,1.28)*mix(.42,1.,zj)*(.72+.6*h21(floor(zg))),zl);else if(pk<0)base*=vec3(1.28,1.16,1.);}` : '';
export const BAS_COTE = HERBE ? `if(!(rx||rz)&&pk<0&&ru<0){float zu=min(a.x,a.y),zv=max(a.x,a.y),zw=smoothstep(7.42,7.5,zu)*smoothstep(8.42,8.34,zu)*smoothstep(12.6,12.9,zv)*step(bay,.5);vec2 zo=floor(p/P)*P;if(zw>.01){base=mix(base,herbe(p,n1,n2,dist),zw);wet=mix(wet,.12*uWet,zw);}}` : '';


// ───────── Toits en pente et combles : un seul volume, dont les pans rentrent de e mètres. e égal à la demi-largeur : un toit à quatre pans ; e d'un mètre : un comble autour d'un toit plat
function pans(L) { // [x, y, z, largeur, hauteur, profondeur, e, r, v, b]
  const p = [], n = [], k = [], S = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; S.forEach(([x, z], i) => { const [X, Z] = S[(i + 1) % 4], d = [(x + X) / 2, (z + Z) / 2], v = (a, b, y, q, s) => { p.push(a / 2, y, b / 2); n.push(d[0] * s, 0, d[1] * s); k.push(q); }; for (const [a, b, y, q, s] of [[X, Z, 0, 0, 1], [x, z, 0, 0, 1], [x, z, 1, 1, 1], [X, Z, 0, 0, 1], [x, z, 1, 1, 1], [X, Z, 1, 1, 1], [x, z, 0, 1, -1], [X, Z, 0, 1, -1], [X, Z, 1, 1, -1], [x, z, 0, 1, -1], [X, Z, 1, 1, -1], [x, z, 1, 1, -1]]) v(a, b, y, q, s); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aE', new THREE.Float32BufferAttribute(k, 1)); const t = [[3, q => q.slice(0, 3)], [4, q => q.slice(3, 7)], [4, q => [...q.slice(7), 0]]].map(([m, f]) => [m, new Float32Array(L.flatMap(f))]);
  return mesh(inst(g, { aP: t[0], aS: t[1], aC: t[2] }, L.length), mat('attribute vec3 aP;attribute vec4 aS,aC;attribute float aE;varying vec3 vW,vN;varying vec4 vC;void main(){vec2 q=position.xz*(aS.xz-2.*aE*min(vec2(aS.w),aS.xz*.5));vW=vec3(q.x,position.y*aS.y,q.y)+aP;float d=dot(normal,vec3(position.x,0.,position.z));vN=d>0.?normalize(vec3(normal.x*aS.y,aS.w,normal.z*aS.y)):normal;vC=aC;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}',
    FS_BOITE(true).replace('vec3 B=snowOn(vC.rgb,', 'vec2 tq=vec2(abs(n.x)>abs(n.z)?vW.z:vW.x,vW.y*3.1);float tu=mix(.96,(.66+.42*smoothstep(.05,.30,fract(tq.y)))*(.84+.32*h21(floor(tq*vec2(2.8,1.)))),smoothstep(95.,30.,length(vW-cameraPosition)));vec3 B=snowOn(vC.rgb*tu,')));
}
export function toitures(city) {
  if (STY === 1 || STY === 3) return []; // terrasses et volumes courbes : voir formes.js
  const T = [], L = [], COUL = STY === 0 && AMB === 1 ? [[.115, .125, .135], [.150, .155, .160], [.095, .100, .110], [.120, .200, .180]] : AMB === 2 || STY === 0 ? [[.215, .085, .050], [.185, .075, .045], [.115, .120, .130], [.135, .140, .150]] : [[.200, .078, .046], [.090, .096, .108], [.150, .098, .062], [.070, .100, .096]], h = v => { v = Math.sin(v * 78.233) * 43758.5453; return v - Math.floor(v); }, pierre = [.36, .325, .26, 0];
  for (const b of city.B) {
    if (b.type === PARC || b.maison || b.type > 3) continue; const c = COUL[h(b.seed + 3) * 4 | 0].map(v => v * (.85 + .3 * h(b.seed + 9))), s = Math.min(b.w, b.d);
    if (enPente(b)) { const y = Math.max(2.2, Math.min(4.8, s * .21)); T.push([b.x, b.h, b.z, b.w + .9, y, b.d + .9, s < 26 ? s / 2 + .45 : 9, ...c]); if (s >= 26) L.push([b.x, b.h + y - .12, b.z, b.w - 17, .14, b.d - 17, .10, .105, .115, 0]); L.push([b.x, b.h - .16, b.z, b.w + 1, .2, b.d + 1, .30, .29, .27, 0]); for (let k = 0; k < 2; k++) L.push([b.x + (h(b.id + k * 7) - .5) * b.w * .5, b.h + y * .3, b.z + (h(b.id + 3 + k * 5) - .5) * b.d * .5, .7, y * .7 + .9, .9, .16, .085, .06, 0]); }
    else if ((AMB === 2 && STY === 2 || STY === 0 && b.h <= 60 && !(b.h > 26 && b.seed > .4)) && toit(b) && s > 13) { // comble à la Mansart : le toit reste plat au milieu, le hangar des aérotaxis y garde sa place
      const y = STY === 0 ? 3.3 : 2.6, e0 = STY === 0 ? 1.7 : 1.15; T.push([b.x, b.h, b.z, b.w + .3, y, b.d + .3, e0, ...c]); for (const e of [-1, 1]) L.push([b.x, b.h - .2, b.z + e * (b.d / 2 + .12), b.w + .7, .34, .34, ...pierre], [b.x + e * (b.w / 2 + .12), b.h - .2, b.z, .34, .34, b.d + .7, ...pierre], [b.x, b.h + y - .06, b.z + e * (b.d / 2 - e0 + .2), b.w - e0 * 2 + .6, .12, .22, .10, .105, .11, 0], [b.x + e * (b.w / 2 - e0 + .2), b.h + y - .06, b.z, .22, .12, b.d - e0 * 2 + .6, .10, .105, .11, 0]);
      for (let q = 0; q < 4; q++) { const hz = q < 2, l = hz ? b.w : b.d, n = Math.max(1, Math.floor((l - 4) / 4.4)); for (let k = 0; k < n; k++) { const o = (k - (n - 1) / 2) * 4.4, e = q & 1 ? 1 : -1, x = b.x + (hz ? o : e * (b.w / 2 - .52)), z = b.z + (hz ? e * (b.d / 2 - .52) : o), u = h(b.id * 3 + q * 17 + k * 5); L.push([x, b.h + .3, z, hz ? 1.25 : 1.0, 1.7, hz ? 1.0 : 1.25, ...pierre], [x + (hz ? 0 : e * .49), b.h + .6, z + (hz ? e * .49 : 0), hz ? .8 : .06, 1.1, hz ? .06 : .8, 1, .66, .32, u < .55 ? -1.15 - u * .9 : -.5]); } }
    }
  }
  if (STY === 0) { // ville classique : corniches et balustrades de chaque retrait, pinacles des tours, combles d'ardoise ou de cuivre, toits de tuile des immeubles bas
    const bal = (b, y, w, d, e, hz) => { const l = (hz ? w : d) + .3, X = b.x + (hz ? 0 : e * (w / 2 - .12)), Z = b.z + (hz ? e * (d / 2 - .12) : 0), n = Math.max(2, Math.round(l / 6.5)); L.push([X, y + .82, Z, hz ? l : .26, .16, hz ? .26 : l, ...pierre], [X, y, Z, hz ? l : .18, .56, hz ? .18 : l, ...pierre]); for (let k = 0; k <= n; k++) { const o = (k / n - .5) * (l - .4); L.push([X + (hz ? o : 0), y + .1, Z + (hz ? 0 : o), .34, .98, .34, ...pierre]); } };
    // tourelle d'angle et sa flèche. Au sommet, seulement au nord-est et au sud-ouest : les taxis et les drones arrivent par les deux autres coins ; rien de haut près des quais des porteurs
    const quais = city.B.filter(b => b.fil === 'log'), CU = [[.090, .185, .160], [.105, .112, .125], [.120, .125, .135], [.080, .160, .145]], tour = (b, w, d, e, f, y, t, h1, h2, c, cle) => { const x = b.x + e * (w / 2 - t / 2 + .1), z = b.z + f * (d / 2 - t / 2 + .1), v = u => h(b.id * 5 + cle + u) < .55 ? -1.15 - h(b.id + cle * 3 + u) * .8 : -.5; L.push([x, y - 1, z, t, h1 + 1, t, ...pierre], [x, y + h1, z, t + .5, .28, t + .5, ...pierre], [x + e * (t / 2), y + h1 * .30, z, .08, h1 * .52, t * .34, 1, .68, .36, v(1)], [x, y + h1 * .30, z + f * (t / 2), t * .34, h1 * .52, .08, 1, .68, .36, v(2)], [x, y + h1 + h2, z, .12, 1.5, .12, ...c, 0]); T.push([x, y + h1 + .28, z, t + .5, h2, t + .5, (t + .5) / 2, ...c]); };
    SOMMETS.forEach(([b, y, w, d, k, n], rg) => { if (b.type > 3 || b.maison || b.sub === 'caserne') return; const yr = rabat(b), s = Math.min(w, d), c = COUL[h(b.seed + 3) * 4 | 0].map(v => v * (.85 + .3 * h(b.seed + 9))), haut = k === n - 1;
      if (yr) { const y1 = b.h + .55 - y; T.push([b.x, y, b.z, w + .8, y1, d + .8, s < 24 ? s / 2 + .4 : 9, ...c]); L.push([b.x, y - .2, b.z, w + 1, .24, d + 1, .33, .31, .28, 0]); for (let q = 0; q < 2; q++) L.push([b.x + (h(b.id + q * 7) - .5) * w * .5, y + y1 * .35, b.z + (h(b.id + 3 + q * 5) - .5) * d * .5, .7, y1 * .65 + .9, .9, .17, .085, .06, 0]); return; }
      if (enPente(b)) return; const corn = e => { L.push([b.x, y - .34, b.z + e * (d / 2 + .13), w + .8, .46, .40, ...pierre], [b.x + e * (w / 2 + .13), y - .34, b.z, .40, .46, d + .8, ...pierre]); }; corn(-1); corn(1); const cu = CU[h(b.seed + 5) * 4 | 0]; if (toit(b) && n === 1 && s > 13) { const t = Math.min(2.9, .35 * s - 2.8), e = h(b.seed + 11) < .5 ? 1 : -1; if (t > 1.7 && h(b.seed + 13) < .62 && quais.every(q => Math.hypot(q.x - b.x, q.z - b.z) > 60)) { tour(b, w, d, e, -e, y, t, 4.6, t * 2.3, cu, 1); if (s > 19 && h(b.seed + 17) < .4) tour(b, w, d, -e, e, y, t, 4.6, t * 2.3, cu, 4); } return; } // un comble, et souvent une tourelle
      for (const e of [-1, 1]) { bal(b, y, w, d, e, 1); bal(b, y, w, d, e, 0); } const nx = haut ? null : SOMMETS[rg + 1], ta = haut ? Math.min(2.1, w / 2 - .15 * b.w - 2.8, d / 2 - .15 * b.d - 2.8) : Math.min(2.9, (w - nx[2]) / 2 - .1, (d - nx[3]) / 2 - .1);
      if (n > 1) for (const e of [-1, 1]) for (const f of [-1, 1]) { if (haut ? ta > 1.2 && e !== f && toit(b) : ta > 1.5) { tour(b, w, d, e, f, y, ta, haut ? 3 : ta * 1.35, ta * 2.4, cu, e + 2 * f + k * 7); continue; } const X = b.x + e * (w / 2 - .35), Z = b.z + f * (d / 2 - .35), t = haut ? 1 : 1.25; L.push([X, y, Z, .95, 1.5 * t, .95, ...pierre], [X, y + 1.5 * t, Z, 1.15, .2, 1.15, ...pierre], [X, y + 1.5 * t + .2, Z, .62, 1.3 * t, .62, ...(haut ? [.10, .20, .175, 0] : pierre)], [X, y + 2.8 * t + .2, Z, .28, .9 * t, .28, ...(haut ? [.10, .20, .175, 0] : pierre)]); }
      if (haut && n > 1 && s > 17) { T.push([b.x, y, b.z, w + .1, 2.7, d + .1, .85, ...cu]); } });
  }
  return [...(T.length ? [pans(T)] : []), ...(L.length ? [boxes(L)] : [])];
}
