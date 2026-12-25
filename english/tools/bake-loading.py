# Menggambar ulang layar loading 2D: menulis boot.css dan bagian <div id="boot"> di index.html. Jalankan dari folder english: python tools/bake-loading.py
import re, math, urllib.parse, random
L = '#0b1436'
def svg(cls, x, y, w, h, body, vb=None, style=''):
    return f'<svg class="{cls}" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;{style}" viewBox="{vb or f"0 0 {w} {h}"}">{body}</svg>'
def wheel(cx, r, spokes, delay=0):
    d = 2*r+6; c = r+3
    sp = ''.join(f'<path d="M{c} {c}L{c+(r-4)*math.cos(a):.1f} {c+(r-4)*math.sin(a):.1f}"/>' for a in [i*2*math.pi/spokes for i in range(spokes)])
    pin = f'<circle cx="{c+r*0.45:.1f}" cy="{c}" r="{r*0.14:.1f}" fill="#ffd75e" stroke="{L}" stroke-width="2"/>' if r > 22 else ''
    weight = f'<path d="M{c-r*0.62:.1f} {c-r*0.5:.1f}A{r*0.8:.1f} {r*0.8:.1f} 0 0 0 {c-r*0.62:.1f} {c+r*0.5:.1f}Z" fill="#c8322b"/>' if r > 22 else ''
    body = f'<circle cx="{c}" cy="{c}" r="{r}" fill="#8d96a8" stroke="{L}" stroke-width="4"/><circle cx="{c}" cy="{c}" r="{r-5}" fill="#4a1216" /><g stroke="#e2473d" stroke-width="{4 if r>22 else 3}" stroke-linecap="round">{sp}</g>{weight}<circle cx="{c}" cy="{c}" r="{r-5}" fill="none" stroke="#e2473d" stroke-width="3"/><circle cx="{c}" cy="{c}" r="{r*0.24:.1f}" fill="#ffc93c" stroke="{L}" stroke-width="2.5"/>{pin}'
    return svg('bt-wheel', cx-c, 262-r-c, d, d, body, style=f'animation-duration:{round(r*0.02,2)}s')

# Gerbong 280 x 190, tender 140, lokomotif 330
windows = ''.join(f'<rect x="{x}" y="40" width="34" height="36" rx="6" fill="#ffe9a8" stroke="{L}" stroke-width="3.5"/><path d="M{x+5} 62L{x+18} 44h9L{x+5} 71z" fill="#fff" opacity=".7"/>' for x in (22, 66, 184, 228))
def bogie(x, y, w): return f'<path d="M{x} {y}h{w}l-9 20h-{w-18}z" fill="#3a1418" stroke="{L}" stroke-width="4" stroke-linejoin="round"/>'
car = bogie(12,140,94)+bogie(160,140,94)+f'''<g stroke="{L}" stroke-width="4" stroke-linejoin="round"><path d="M10 128h264v14H10z" fill="#8f2b22"/><path class="tc" d="M12 26h260v104H12z"/><path class="tb" d="M12 86h260v44H12z"/><path d="M60 8q0-9 9-9h20q9 0 9 9zM186 8q0-9 9-9h20q9 0 9 9z" fill="#2b3347"/><path class="tb" d="M4 28Q8 6 34 6h216q26 0 30 22z"/><path class="tb" d="M116 34h52v94h-52z"/><rect x="126" y="44" width="32" height="34" rx="6" fill="#ffe9a8"/></g><path d="M22 14h226" stroke="#fff" stroke-opacity=".28" stroke-width="5" stroke-linecap="round"/><path class="tt" d="M14 88h100M170 88h100M14 122h100M170 122h100M154 92v12" fill="none" stroke-width="4" stroke-linecap="round"/><path d="M26 98h76v14H26zM182 98h76v14h-76z" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2.500"/>{windows}'''
coal = ''.join(f'<path d="M{x} {y}l{a} -{b} {c} 2 {d} {e}-6 9z" fill="{f}"/>' for x,y,a,b,c,d,e,f in [(14,40,7,16,16,9,12,'#2a3146'),(38,38,9,22,17,10,17,'#39425c'),(66,38,8,17,18,9,13,'#2a3146'),(90,40,8,14,15,9,10,'#39425c'),(28,40,10,12,16,8,9,'#1b2133'),(56,40,9,11,16,9,8,'#1b2133')])
tender = bogie(20,114,98)+f'''<g stroke="{L}" stroke-width="3" stroke-linejoin="round">{coal}</g><g stroke="{L}" stroke-width="4" stroke-linejoin="round"><path d="M8 102h118v14H8z" fill="#5a1a1e"/><path class="tb" d="M6 36h122l-5 68H11z"/><path class="tf" d="M2 32h130v11H2z"/></g><path class="tt" d="M22 56h90l-3 34H25z" fill="none" stroke-width="3.5" stroke-linejoin="round"/><path d="M14 50h104" stroke="#fff" stroke-opacity=".28" stroke-width="4" stroke-linecap="round"/>'''
loco = f'''<g stroke="{L}" stroke-width="4" stroke-linejoin="round">
<path d="M290 152l44 48h-56z" fill="#c8322b"/><path d="M298 170l-6 28M308 178l2 20" stroke="#ffc93c" stroke-width="4" fill="none"/>
<path d="M8 148h284v16H8z" fill="#c8322b"/>
<path class="tb" d="M112 78h146v72H112z"/><path d="M252 74h30q14 0 14 14v62h-44z" fill="#2b3347"/>
<path d="M150 78q0-6 4-8 2-20 20-20t20 20q4 2 4 8z" class="tf"/><path d="M216 78v-14h14v14z" fill="#ffc93c"/><path d="M212 64h22v-7h-22z" fill="#ffc93c"/>
<path d="M262 76l-4-40h30l-4 40z" fill="#2b3347"/><path class="tf" d="M258 38q-3-9-12-15h54q-9 6-12 15z"/><path class="tf" d="M243 23h60v-7h-60z"/>
<path class="tb" d="M12 150V46Q63 14 114 46v104z"/><rect x="30" y="64" width="62" height="42" rx="8" fill="#a9defa"/>
<path d="M-4 50Q63 8 130 50v-12Q63-8-4 38z" fill="#d93a30"/>
<circle cx="302" cy="96" r="13" fill="#fff3b8"/><path d="M288 84h8v24h-8z" fill="#ffc93c"/>
<path d="M232 158h48v26h-48z" fill="#8d96a8"/></g>
<path d="M118 88h130" stroke="#fff" stroke-opacity=".32" stroke-width="7" stroke-linecap="round"/><path class="tt" d="M136 80v68M206 80v68" stroke-width="6"/><path class="tt" d="M24 118h76v22H24z" fill="none" stroke-width="3.5"/><path d="M36 100l20-32h12L44 102z" fill="#fff" opacity=".65"/><path d="M20 34Q63 14 106 34" fill="none" stroke="#ff8a7a" stroke-width="5" stroke-linecap="round"/><path d="M160 66q2-9 10-10" stroke="#fff6c9" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M268 66l-2-22" stroke="#5d6884" stroke-width="6" stroke-linecap="round"/><path d="M16 154h270" stroke="#ff7a6e" stroke-width="3.5" stroke-linecap="round"/><path d="M238 164h34" stroke="#d5dbe8" stroke-width="4" stroke-linecap="round"/>'''
rod = f'<path d="M7 10h124" stroke="{L}" stroke-width="14" stroke-linecap="round"/><path d="M7 10h124" stroke="#cfd6e4" stroke-width="7" stroke-linecap="round"/><g fill="#ffc93c" stroke="{L}" stroke-width="2.500"><circle cx="8" cy="10" r="5"/><circle cx="69" cy="10" r="5"/><circle cx="130" cy="10" r="5"/></g>'

# Rubah: bentuk maskot yang sama, wajah sedikit menoleh ke arah jalan
O = f'stroke="{L}" stroke-width="6" stroke-linejoin="round"'
tail = f'<path d="M84 186C40 206 0 176 14 128c8-24 26-34 34-52 14 26 10 48 4 62 8 12 22 22 38 24z" fill="#e0572f" {O}/><path d="M14 128c8-24 26-34 34-52 14 26 10 48 4 62-6-8-12-10-20-8 2 6 0 10-4 14-4-8-8-12-14-16z" fill="#fff3dc" {O}/>'
body = f'<path d="M58 200c-4-50 12-84 42-84s46 34 42 84z" fill="#e0572f" {O}/><path d="M92 198c-6-38 2-62 18-62s22 26 18 62z" fill="#fff3dc"/><g fill="none" stroke-linecap="round"><path d="M78 154q-10 18 0 36M130 154q12 16 6 34" stroke="{L}" stroke-width="20"/><path d="M78 154q-10 18 0 36M130 154q12 16 6 34" stroke="#4a2c24" stroke-width="11"/></g><g fill="#4a2c24" stroke="{L}" stroke-width="5"><ellipse cx="80" cy="198" rx="19" ry="10"/><ellipse cx="128" cy="198" rx="19" ry="10"/></g>'
flap = f'<path d="M92 8C70 0 58 22 38 12 26 6 16 12 6 20c8 10 6 16 4 24 14-10 26-4 38-2 18 4 28-8 46-6z" fill="#2f8fd8" {O}/><path d="M24 20l-2 20M36 20l-2 20" stroke="#fff" stroke-width="4"/>'
scarf = f'<path d="M62 124q38 22 80 0l5 17q-45 24-89 0z" fill="#3fa6f0" {O}/>'
head = f'<path d="M48 72L38 10q30 6 52 34zM152 72l12-62q-30 6-52 34z" fill="#e0572f" {O}/><path d="M56 56l-7-31q16 6 26 18zM145 56l8-31q-16 6-27 18z" fill="#4a2c24"/><path d="M100 32c39 0 66 25 66 54 0 28-37 45-66 55-29-10-66-27-66-55 0-29 27-54 66-54z" fill="#ef6c3c" {O}/><path d="M38 90c20-6 48 0 60 20 5 9 7 18 8 28-28-9-64-24-68-48zM163 88c-16-6-34 2-44 18-5 9-7 20-7 32 26-9 50-24 51-50z" fill="#fff3dc"/><path d="M92 116q18-12 34 0l-8 21-10 3-9-3z" fill="#fff3dc"/><path d="M62 48q18-10 36-10" stroke="#ffa277" stroke-width="6" stroke-linecap="round" fill="none"/><g fill="#241a2b"><path d="M98 104q12-7 22 0-2 11-11 13-9-2-11-13z"/></g><path d="M99 123q5 9 11 1 6 8 13-1" fill="none" stroke="#241a2b" stroke-width="4" stroke-linecap="round"/><g fill="#ff9c8a" opacity=".75"><ellipse cx="66" cy="108" rx="9" ry="5"/><ellipse cx="146" cy="108" rx="7" ry="5"/></g>'
eyes = '<g fill="#241a2b"><ellipse cx="82" cy="84" rx="8.500" ry="11"/><ellipse cx="136" cy="84" rx="8" ry="11"/></g><g fill="#fff"><circle cx="86" cy="79" r="3.600"/><circle cx="140" cy="79" r="3.600"/></g>'
F = '0 0 200 210'
fox = f'<div class="bt-fox">{svg("bt-tail",0,0,116,122,tail,F)}{svg("bt-body",0,0,116,122,body,F)}{svg("bt-flap",-8,68,58,32,flap,"0 0 96 52")}<div class="bt-head">{svg("",0,0,116,122,head,F)}{svg("bt-eyes",0,0,116,122,eyes,F)}</div>{svg("",0,0,116,122,scarf,F)}</div>'

puffs = ''.join(f'<b class="bt-puff" style="animation-delay:-{i*0.5:.2f}s"><i></i></b>' for i in range(5))
train = f'''<div class="bt-train"><div class="bt-car">{svg("",0,72,280,146,car)}</div>{"".join(wheel(x,19,6) for x in (46,92,194,240))}
<div class="bt-tender">{svg("",292,100,136,120,tender)}</div>{"".join(wheel(x,19,6) for x in (326,394))}
{svg("",266,206,190,14,f'<path d="M6 7h22M158 7h22" stroke="{L}" stroke-width="9" stroke-linecap="round"/>')}
{puffs}<i class="bt-beam"></i><div class="bt-loco">{fox}{svg("bt-over",438,54,340,204,loco,"-6 0 340 204")}</div>
{"".join(wheel(x,27,10) for x in (478,540,602))}{"".join(wheel(x,17,6) for x in (668,710))}
<div class="bt-crank"><div>{svg("",0,0,138,20,rod)}</div></div></div>'''
markup = f'''<div class="boot" id="boot" role="status"><div class="bt-scene" aria-hidden="true"><i class="bt-sun"></i><i class="bt-cloud"></i><i class="bt-far"></i><i class="bt-near"></i><i class="bt-land"></i><i class="bt-ties"></i><i class="bt-rail"></i><i class="bt-front"></i><i class="bt-night"></i>{train}</div><p>Menyiapkan kereta<span aria-hidden="true"><i></i><i></i><i></i></span></p></div>'''
markup = re.sub(r'\n', '', markup)

def uri(w, h, body): return "url(\"data:image/svg+xml," + urllib.parse.quote(f"<svg xmlns='http://www.w3.org/2000/svg' width='{w}' height='{h}' viewBox='0 0 {w} {h}'>{body}</svg>".replace('"', "'"), safe="<>=':/ ,.()-") .replace('<','%3C').replace('>','%3E') + "\")"
random.seed(7)
def ridge(w, h, base, amps, step=20):
    pts=[(x, base - sum(a*math.sin(2*math.pi*k*x/w+p) for a,k,p in amps)) for x in range(0,w+1,step)]
    return "M0 %d"%h + "".join(f"L{x} {y:.0f}" for x,y in pts) + f"L{w} {h}Z", (lambda x: base - sum(a*math.sin(2*math.pi*k*x/w+p) for a,k,p in amps))
p1,_=ridge(1400,240,120,[(44,2,0.4),(26,5,1.7)]); p2,_=ridge(1400,240,165,[(30,3,2.1),(18,7,0.3)])
far=uri(1400,240,f'<path d="{p1}" fill="#8cc7e8"/><path d="{p2}" fill="#69b7c4"/>')
g,gy=ridge(1200,260,170,[(24,2,1.0),(12,5,2.2)])
def tree(x,s,c,d): y=gy(x)+6; return f'<path d="M{x-4*s} {y}h{8*s}v-{30*s}h-{8*s}z" fill="#7a4a2c" stroke="{L}" stroke-width="3"/><path d="M{x-26*s} {y-26*s}q-{8*s}-{26*s} {16*s}-{30*s} {10*s}-{22*s} {28*s}-{8*s} {24*s} {4*s} {12*s} {38*s}z" fill="{c}" stroke="{L}" stroke-width="3" stroke-linejoin="round"/><path d="M{x-14*s} {y-46*s}q{6*s}-{12*s} {16*s}-{10*s}" fill="none" stroke="{d}" stroke-width="4" stroke-linecap="round"/>'
def house(x,c): y=gy(x)+10; return f'<g stroke="{L}" stroke-width="3" stroke-linejoin="round"><path d="M{x-28} {y}v-40h56v40z" fill="#fff0cf"/><path d="M{x+10} {y-58}h12v-22h-12z" fill="#b9654a"/><path d="M{x-38} {y-36}L{x} {y-76}l38 40z" fill="{c}"/><path d="M{x-8} {y}v-24h16v24z" fill="#8a4a2a"/><path d="M{x-23} {y-30}h11v12h-11zM{x+12} {y-30}h11v12h-11z" fill="#ffd75e"/></g>'
near=uri(1200,260,f'<path d="{g}" fill="#5fc25a"/><path d="{g[g.index("L"):g.rindex("L")].replace("L","M",1)}" fill="none" stroke="{L}" stroke-width="3"/>'+house(180,'#d9483b')+tree(80,1.1,'#2f9a4c','#7ddc84')+tree(290,.8,'#3aa957','#7ddc84')+tree(470,1.25,'#f08fb0','#ffd0df')+house(620,'#3b7fd1')+tree(720,.9,'#2f9a4c','#7ddc84')+tree(880,1.15,'#3aa957','#7ddc84')+house(1010,'#e0942c')+tree(1110,.95,'#f08fb0','#ffd0df'))
ties=uri(48,30,f'<path d="M6 8h30v14H6z" fill="#9a6238" stroke="{L}" stroke-width="3" stroke-linejoin="round"/>')
def bush(x,k,c): return f'<path d="M{x} 92q-{22*k}-2-{16*k}-{20*k} 2-{16*k} {18*k}-{12*k} {6*k}-{20*k} {24*k}-{12*k} {18*k}-{4*k} {18*k} {14*k} {18*k} 0 {14*k} {18*k} -2 {12*k}-{14*k} {12*k}z" fill="{c}" stroke="{L}" stroke-width="3" stroke-linejoin="round"/><path d="M{x+2*k} {92-26*k}q{4*k}-{10*k} {14*k}-{8*k}" fill="none" stroke="#a6ee9b" stroke-width="4" stroke-linecap="round"/>'
def flower(x,h,c): return f'<path d="M{x} 92q3-{h/2} 0-{h}M{x} 86q10-2 12-12M{x} 88q-9-2-11-10" fill="none" stroke="#1f7a35" stroke-width="4" stroke-linecap="round"/><g fill="{c}" stroke="{L}" stroke-width="2">'+''.join(f'<circle cx="{x+8*math.cos(a):.1f}" cy="{92-h+8*math.sin(a):.1f}" r="6"/>' for a in [k*2*math.pi/5 for k in range(5)])+f'</g><circle cx="{x}" cy="{92-h}" r="5" fill="#ffd93b" stroke="{L}" stroke-width="2"/>'
front=uri(900,96,bush(110,1.3,'#3cae4c')+flower(196,34,'#ff7fa8')+flower(222,26,'#fff')+f'<path d="M330 92q-6-28 20-32 28-4 38 13 14 2 10 19z" fill="#a9b3c6" stroke="{L}" stroke-width="3"/><path d="M340 76q4-9 14-9" fill="none" stroke="#dbe2ee" stroke-width="4" stroke-linecap="round"/>'+bush(500,1.6,'#34a045')+flower(620,30,'#ffb84d')+flower(700,36,'#ff7fa8')+flower(726,27,'#8fc4ff')+bush(800,1,'#3cae4c'))
smoke=uri(64,52,'<path d="M14 44C2 44 0 30 10 26 8 14 22 8 29 14 34 2 52 6 50 19 63 20 63 38 51 40 46 50 34 49 30 44 25 49 18 48 14 44z" fill="#fff" stroke="#b9cbe6" stroke-width="2.500"/><path d="M14 42q8 4 15-1 6 6 16 1 9-1 12-8-14 6-24 1-12 6-23 0z" fill="#d8e4f5"/>')
cloud=uri(1100,170,''.join(f'<path d="M{x} {y}q-{26*s}-2-{22*s}-{22*s} 4-{18*s} {24*s}-{14*s} 8-{24*s} {34*s}-{18*s} {20*s} 4 {20*s} {20*s} {24*s}-2 {24*s} {18*s} 0 {16*s}-{20*s} {16*s}z" fill="#fff"/>' for x,y,s in [(120,90,1.4),(480,60,1),(800,120,1.7)]))
css=f'''/* Layar pembuka: kereta dan rubah versi 2D. Setiap bagian yang bergerak hanya memakai transform dan opacity di lapisannya sendiri,
   jadi tetap mulus saat perangkat sibuk menyiapkan dunia 3D. */
.boot{{position:fixed;inset:0;z-index:2147483647;overflow:hidden;--s:1.05;--k:1;--rel:63%;background:linear-gradient(#5cc0f5,#c9efff 62%);transition:opacity .24s ease .42s}}
.bt-scene,.bt-scene i,.bt-train,.bt-train *{{position:absolute;display:block}}.bt-scene{{inset:0}}.bt-scene svg{{overflow:visible}}.bt-scene svg *{{position:static;display:inline}}
.boot{{--tb:#17604a;--tt:#ffc93c;--tc:#f4e7c5}}[data-cat=merah] .boot{{--tb:#b32a23;--tt:#f1d9a0;--tc:#f0e8d6}}[data-cat=biru] .boot{{--tb:#1d5c96;--tt:#e6eff3;--tc:#eef3f4}}[data-cat=malam] .boot{{--tb:#2a3163;--tt:#b9acff;--tc:#46509a}}[data-cat=emas] .boot{{--tb:#d39d2e;--tt:#5a3d14;--tc:#f3dc9a}}
.tb{{fill:var(--tb)}}.tc{{fill:var(--tc)}}.tf{{fill:var(--tt)}}.tt{{stroke:var(--tt)}}
.bt-scene .bt-beam{{display:none;left:742px;top:20px;width:420px;height:270px;background:linear-gradient(90deg,#fff3b8cc,#fff3b800);clip-path:polygon(0 47%,100% 0,100% 100%,0 54%)}}[data-theme=dark] .bt-scene .bt-beam{{display:block}}
.bt-sun{{width:110px;height:110px;right:12%;top:12%;border-radius:50%;background:#ffe45c;box-shadow:0 0 0 16px #ffe45c44,0 0 0 36px #ffe45c22}}
.bt-cloud{{left:0;top:8%;width:calc(100% + 1100px*var(--k));height:calc(170px*var(--k));background:{cloud} 0 0/calc(1100px*var(--k)) 100% repeat-x;animation:bt-c 60s linear infinite;will-change:transform}}
.bt-far{{left:0;top:calc(var(--rel) - 224px*var(--k));width:calc(100% + 1400px*var(--k));height:calc(240px*var(--k));background:{far} 0 0/calc(1400px*var(--k)) 100% repeat-x;animation:bt-f 30s linear infinite;will-change:transform}}
.bt-near{{left:0;top:calc(var(--rel) - 224px*var(--k));width:calc(100% + 1200px*var(--k));height:calc(260px*var(--k));background:{near} 0 0/calc(1200px*var(--k)) 100% repeat-x;animation:bt-n 9s linear infinite;will-change:transform}}
.bt-land{{left:0;right:0;top:calc(var(--rel) + 6px);bottom:0;background:linear-gradient(#caa56d 0 34px,#0b1436 34px 37px,#4db450 37px,#2f8f45)}}
.bt-ties{{left:0;top:calc(var(--rel) + 4px);width:calc(100% + 48px);height:30px;background:{ties} repeat-x;animation:bt-t .16s linear infinite;will-change:transform}}
.bt-rail{{left:0;right:0;top:var(--rel);height:11px;background:linear-gradient(#e8edf6 0 4px,#8d96a8 4px);border:solid {L};border-width:3px 0}}
.bt-front{{left:0;top:calc(var(--rel) + 22px);width:calc(100% + 900px*var(--k));height:calc(96px*var(--k));background:{front} 0 0/calc(900px*var(--k)) 100% repeat-x;animation:bt-g 1.7s linear infinite;will-change:transform}}
.bt-train{{left:50%;top:var(--rel);width:780px;height:262px;margin:-262px 0 0 -420px;transform-origin:420px 100%;transform:scale(var(--s));transition:transform .6s cubic-bezier(.45,0,.75,.45)}}
.bt-car{{animation:bt-b .42s ease-in-out infinite alternate}}.bt-tender{{animation:bt-b .36s ease-in-out -.2s infinite alternate}}.bt-loco{{inset:0;animation:bt-b .3s ease-in-out infinite alternate}}
.bt-car,.bt-tender,.bt-loco{{inset:0;will-change:transform}}.bt-wheel{{animation:bt-w .5s linear infinite;will-change:transform}}
.bt-crank{{left:478px;top:235px;width:0;height:0;animation:bt-w .54s linear infinite;will-change:transform}}.bt-crank>div{{left:12px;top:0;width:0;height:0;animation:bt-w .54s linear infinite reverse;will-change:transform}}.bt-crank svg{{left:-8px!important;top:-10px!important}}
.bt-puff{{left:711px;top:66px;width:0;height:0;opacity:0;animation:bt-p 2.5s linear infinite;will-change:transform,opacity}}.bt-puff i{{left:-32px;top:-26px;width:64px;height:52px;background:{smoke} center/100% 100%}}.bt-puff:nth-of-type(even) i{{transform:scaleX(-1) rotate(24deg)}}
.bt-fox{{left:450px;top:-46px;width:116px;height:122px;transform-origin:50% 100%;animation:bt-s 1.1s ease-in-out infinite alternate;will-change:transform}}
.bt-tail{{transform-origin:42% 86%;animation:bt-tail .5s ease-in-out infinite alternate;will-change:transform}}.bt-flap{{transform-origin:96% 40%;animation:bt-flap .24s ease-in-out infinite alternate;will-change:transform}}
.bt-head{{inset:0;transform-origin:52% 66%;animation:bt-head .62s ease-in-out infinite alternate;will-change:transform}}.bt-eyes{{transform-origin:50% 40%;animation:bt-eyes 2.6s linear infinite;will-change:transform}}
.boot p{{position:absolute;left:50%;top:calc(var(--rel) + 104px);translate:-50% 0;display:flex;align-items:center;gap:12px;padding:12px 24px 17px;white-space:nowrap;font:400 24px/1 var(--face);color:#fff;text-shadow:var(--out-s);box-sizing:border-box;background:var(--frame);border:4px solid var(--line);border-radius:20px;box-shadow:inset 0 3px 0 #ffffff66,inset 0 -5px 0 var(--p3),0 6px 0 #0b143640}}
.boot p span{{display:flex;gap:5px}}.boot p i{{width:9px;height:9px;border-radius:50%;background:#ffd93b;border:2px solid var(--line);box-sizing:content-box;animation:bt-dot .5s ease-in-out infinite alternate}}.boot p i:nth-child(2){{animation-delay:-.33s}}.boot p i:nth-child(3){{animation-delay:-.16s}}
.boot.go{{opacity:0;pointer-events:none}}.boot.go .bt-train{{transform:translateX(115vw) scale(var(--s))}}
[data-theme=paper] .boot{{background:linear-gradient(#f2a66a,#ffe3b0 62%)}}.bt-scene .bt-night{{display:none;left:0;right:0;top:calc(var(--rel) - 224px*var(--k));bottom:0}}[data-theme=paper] .bt-scene .bt-night{{display:block;background:linear-gradient(#ff9d4a00,#ff9d4a40 70px)}}[data-theme=paper] .bt-sun{{background:#ffd07a}}
[data-theme=dark] .boot{{background:radial-gradient(2px 2px at 12% 14%,#fff,#0000),radial-gradient(2px 2px at 32% 26%,#fff,#0000),radial-gradient(3px 3px at 52% 9%,#fff,#0000),radial-gradient(2px 2px at 68% 30%,#fff,#0000),radial-gradient(2px 2px at 90% 38%,#fff,#0000),radial-gradient(2px 2px at 22% 38%,#cfe0ff,#0000),linear-gradient(#0a1238,#28458f 62%)}}[data-theme=dark] .bt-sun{{background:#f4f1d8;box-shadow:0 0 0 16px #f4f1d822,0 0 0 36px #f4f1d811}}[data-theme=dark] .bt-cloud{{opacity:.22}}[data-theme=dark] .bt-scene .bt-night{{display:block;background:linear-gradient(#0b153f00,#0b153f99 90px,#0b153f8c)}}
@media(max-width:560px){{.bt-car+.bt-wheel,.bt-car+.bt-wheel+.bt-wheel{{display:none!important}}}}
@media(max-width:760px){{.boot{{--s:.64;--k:.66;--rel:58%}}.bt-train{{margin-left:-500px;transform-origin:500px 100%}}.boot p{{top:calc(var(--rel) + 92px);font-size:21px}}.bt-sun{{width:76px;height:76px}}}}
@media(max-height:480px){{.boot{{--s:.62;--k:.66;--rel:60%}}.boot p{{top:auto;bottom:10px}}}}
@keyframes bt-c{{to{{transform:translateX(calc(-1100px*var(--k)))}}}}@keyframes bt-f{{to{{transform:translateX(calc(-1400px*var(--k)))}}}}@keyframes bt-n{{to{{transform:translateX(calc(-1200px*var(--k)))}}}}@keyframes bt-t{{to{{transform:translateX(-48px)}}}}@keyframes bt-g{{to{{transform:translateX(calc(-900px*var(--k)))}}}}
@keyframes bt-b{{from{{transform:translateY(1px)}}to{{transform:translateY(-3px)}}}}@keyframes bt-w{{to{{transform:rotate(360deg)}}}}
@keyframes bt-p{{0%{{opacity:0;transform:translate(0,6px) scale(.4)}}8%{{opacity:1}}60%{{opacity:.95}}100%{{opacity:0;transform:translate(-430px,-150px) scale(2.5)}}}}
@keyframes bt-s{{from{{transform:rotate(-2deg)}}to{{transform:rotate(3deg)}}}}@keyframes bt-tail{{from{{transform:rotate(-9deg)}}to{{transform:rotate(13deg)}}}}@keyframes bt-flap{{from{{transform:rotate(-8deg) scaleY(.92)}}to{{transform:rotate(10deg) scaleY(1.08)}}}}
@keyframes bt-head{{from{{transform:translateY(0) rotate(-2.5deg)}}to{{transform:translateY(-3px) rotate(3deg)}}}}@keyframes bt-eyes{{0%,91%,100%{{transform:none}}95%{{transform:scaleY(.08)}}}}@keyframes bt-dot{{from{{transform:translateY(3px)}}to{{transform:translateY(-4px)}}}}
'''
open('boot.css','w',encoding='utf8',newline='\n').write(css)
h=open('index.html',encoding='utf8').read()
if 'id="boot"' in h: h=re.sub(r'<div class="boot" id="boot".*?</p></div>\n', markup.replace('\\','\\\\')+'\n', h, flags=re.S)
else:
    a=h.index('<div id="app">'); b=h.index('\n',a); h=h[:a]+markup+'\n<div id="app"></div>'+h[b:]
    h=h.replace('<link rel="stylesheet" href="./app.css">','<link rel="stylesheet" href="./app.css">\n<link rel="stylesheet" href="./boot.css">')
open('index.html','w',encoding='utf8',newline='\n').write(h)
print(len(markup),len(css))
