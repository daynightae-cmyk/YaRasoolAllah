"""يولّد مخططات تركيب مرجعية 390x844 (بلا نصوص ولا أشخاص). التشغيل: python3 build.py"""
import math, pathlib, cairosvg
W,H=390,844
N9,N8,N7,D4,D5,T,P='#0b1230','#121c45','#1b2a63','#ffc46b','#ffab3d','#3fd1c4','#fff9ee'
def r(x,y,w,h,f=N8,rx=18,s='none',o=1): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{f}" stroke="{s}" opacity="{o}"/>'
def c(x,y,rad,f=D4,s='none',sw=3,o=1): return f'<circle cx="{x}" cy="{y}" r="{rad}" fill="{f}" stroke="{s}" stroke-width="{sw}" opacity="{o}"/>'
def path(d,s=D4,f='none',sw=3,o=1): return f'<path d="{d}" stroke="{s}" fill="{f}" stroke-width="{sw}" opacity="{o}"/>'
def star(x,y,R,f=D4,o=1):
    pts=' '.join(f'{x+(R if i%2==0 else R*.6)*math.cos(i*math.pi/8):.1f},{y+(R if i%2==0 else R*.6)*math.sin(i*math.pi/8):.1f}' for i in range(16))
    return f'<polygon points="{pts}" fill="{f}" opacity="{o}"/>'
def arch(x,y,w,h,f=N8): return path(f'M{x} {y+h}V{y+w/2}a{w/2} {w/2} 0 0 1 {w} 0V{y+h}z',D5,f,2)
def bar(y,n=4): return ''.join(c(390*(i+.5)/n,y,22,N7) for i in range(n))
def rows(y,n,h=64,gap=12): return ''.join(r(20,y+i*(h+gap),350,h)+c(52,y+i*(h+gap)+h/2,16,T,o=.8)+r(84,y+i*(h+gap)+h/2-6,200,12,N7,6) for i in range(n))
def head(): return r(20,28,44,44,N7,22)+r(120,42,150,16,N7,8)+r(326,28,44,44,N7,22)

S={}
S['splash']=star(195,300,80)+c(195,300,108,'none',T,2)+r(75,460,240,56,'none',12,D4,.5)+path('M0 640Q195 560 390 640V844H0z',D5,D5,o=.35)+arch(-60,520,120,324,N7)+arch(330,520,120,324,N7)
S['loader']=arch(75,200,240,300)+''.join(c(195+110*math.cos(i*.8),330+110*math.sin(i*.8),4,P,o=.7) for i in range(8))+c(195,340,38,P)+r(70,600,250,10,N7,5)+r(70,600,150,10,D4,5)+r(50,660,290,90)
S['b01-mihrab']=head()+arch(45,110,300,430)+''.join(path(f'M{x} 140V{y}')+r(x-28,y,56,80,D5,20,o=op) for x,y,op in((115,270,1),(195,220,.75),(275,300,.45)))+''.join(c(45+i*50,600,16,D4,o=1 if i<4 else .25) for i in range(7))+r(20,650,350,70,D5)+bar(790)
S['b02-fortress']=head()+''.join(r(45+col*31,430-row*24,27,19,D4,3,o=.95 if row*10+col<34 else .18) for row in range(6) for col in range(10))+arch(30,180,70,285,N7)+arch(290,180,70,285,N7)+arch(140,150,110,160,N7)+path('M110 370l14 18-8 14 16 20',P,o=.6)+''.join(r(20+i%4*90,500+i//4*70,80,58,N8,14,T if i<5 else 'none') for i in range(12))+r(60,740,270,56,D5,28)
S['b03-river']=head()+r(20,100,350,220)+path('M-10 470C90 400 190 540 400 440',T,sw=90,o=.35)+''.join(c(40+i*48,470+22*math.sin(i*1.1),11,P) for i in range(5))+path('M250 600q55 -90 110 0z',D4,D5)+''.join(c(x,720,34 if x==195 else 26,D5 if x==195 else N7) for x in(95,195,295))
pts=[(70,150),(150,110),(260,160),(320,260),(230,300),(120,270),(60,370),(200,420),(310,390)]
S['b04-atlas']=head()+''.join(path(f'M{a[0]} {a[1]}L{b[0]} {b[1]}',D4,sw=1.5,o=.6) for a,b in zip(pts,pts[1:]))+''.join(c(x,y,9,P) for x,y in pts)+c(230,300,28,'none',D4)+r(20,480,350,130)+r(20,625,350,130)+r(130,530,90,28,D5,8,o=.7)+r(190,675,90,28,D5,8,o=.7)
S['b05-lab']=head()+r(20,100,350,260)+''.join(r(40,130+i*50,310,12,N7,6)+r(80+i*37,126+i*50,70,20,col,6,o=.55) for i,col in enumerate([T,D4,'#a8b8ff','#ffcf7a']))+''.join(r(24+i*9,470-(12+40*abs(math.sin(i*.6))),5,2*(12+40*abs(math.sin(i*.6))),T,2) for i in range(38))+path('M120 400V545M270 400V545',D4)+''.join(c(70+i*62,640,24,N7,D4,2) for i in range(5))+r(20,700,350,100)
S['b06-meaning']=head()+r(20,100,350,190)+r(150,170,90,32,D5,8,o=.7)+path('M195 204l-20 46h40z',P,P)+r(40,250,310,200,P,24,o=.95)+c(310,290,20,T)+r(70,300,170,14,N7,7)+r(70,340,250,12,N7,6,o=.4)+r(70,370,220,12,N7,6,o=.4)+''.join(r(20+i*118,500,106,130)+c(73+i*118,550,24,T) for i in range(3))+rows(660,2)
S['b07-orbit']=head()+''.join(c(195+(30+i*5)*math.cos(i*.62),360+(30+i*5)*math.sin(i*.62),9,D4,o=1 if i<9 else .22) for i in range(30))+path('M205 340a22 22 0 1 0 8 40a18 18 0 1 1 -8 -40z',P,P)+r(0,600,390,244,N8,32)+rows(625,2)
S['b08-circle']=head()+''.join(r(20+i%2*180,100+i//2*140,170,126)+c(105+i%2*180,145+i//2*140,26,N7,T)+r(55+i%2*180,190+i//2*140,100,10,N7,5) for i in range(4))+''.join(r(29+i%6*57,410+i//6*52,46,42,D4,10,o=1 if i<11 else .2) for i in range(30))+rows(690,2,58)
S['b09-shield']=head()+''.join(c(195,300,50+i*30,'none',D4 if i<3 else N7,7) for i in range(5))+star(195,300,36,P)+''.join(c(55+i*70,540,28,N8,D4 if i<3 else N7) for i in range(5))+r(20,600,350,120)+c(195,780,40,D5)+path('M182 760l34 20-34 20z',N9,N9)
S['b10-ruqyah']=head()+path('M95 120q55 -25 100 10q45 -35 100 -10v110q-55 -20 -100 10q-45 -30 -100 -10z',D4,N8)+''.join(r(20,270+i*72,350,60)+r(36,286+i*72,28,28,'none',6,T)+r(80,294+i*72,240,12,N7,6) for i in range(5))+r(20,650,350,90,N7,18,D4)+c(60,695,24,'none',D4)+r(20,760,350,54,D5,27)
S['ruqyah-player']=head()+c(195,200,90,'none',N7,10)+path('M195 110a90 90 0 0 1 86 116',D4,sw=10)+''.join(c(155+i*20,200,6,D4 if i<2 else N7) for i in range(5))+r(20,340,350,240,P,24,o=.95)+r(50,390,290,16,N7,8)+r(70,430,250,16,N7,8)+r(100,540,190,10,N7,5,o=.4)+r(20,600,350,56)+''.join(c(x,740,44 if x==195 else 30,D5 if x==195 else N7) for x in(85,195,305))
S['audio-library']=head()+r(20,96,350,52,N8,26)+''.join(r(20+i*90,164,80,34,N7,17) for i in range(4))+rows(220,6,62)+r(0,740,390,104,N7,28)+c(52,792,24,T)+r(96,772,190,10,P,5)+r(96,800,250,6,N8,3)+r(96,800,90,6,D5,3)+c(344,780,22,D5)
S['b11-prayer']=head()+c(195,290,150,'none',D4,2)+c(195,290,124,'none',T,1)+star(195,290,44,N7)+path('M195 290L268 184',D5,sw=9)+r(270,150,30,30,D4,4)+''.join(r(14+i*74,500,66,120,N8,14,D4 if i==2 else 'none')+c(47+i*74,535,14,D5) for i in range(5))+rows(660,2)
S['b12-salah']=head()+r(70,110,250,430,'#14968c',12,D4,.8)+arch(100,140,190,370,N8)+path('M195 500C120 440 270 340 195 210',D4,sw=5)+''.join(c(x,y,18,P) for x,y in((195,500),(166,405),(226,315),(195,210)))+r(20,570,350,180)+c(195,705,28,D5)+''.join(c(160+i*24,790,6,D4 if i==1 else N7) for i in range(4))
S['b13-fasting']=head()+path('M230 110a85 85 0 1 0 30 160a70 70 0 1 1 -30 -160z',D4,D4)+''.join(r(20+i%7*51,320+i//7*52,44,44,D5 if i in(11,12,13) else N8,8) for i in range(35))+rows(600,3,62)
S['b14-zakat']=head()+path('M195 110V270M75 140H315M75 140l-40 80h80zM315 140l-40 80h80z',D4)+''.join(r(20,310+i*68,350,54,N8,14)+r(36,330+i*68,110,12,N7,6) for i in range(4))+r(20,600,350,130,P,22,o=.95)+r(60,640,190,22,N9,8)+r(20,750,350,56,D5,28)
S['b15-library']=head()+arch(20,100,350,220)+''.join(r(50+i*26,200+(i%3)*10,18,100-(i%3)*10,[D4,T,P][i%3],4,o=.8) for i in range(11))+r(20,340,350,54,N7,27)+rows(415,4,84)
S['b16-night']='<rect width="390" height="844" fill="#050818"/>'+''.join(c((i*97)%370+10,(i*53)%330+30,1.6,P,o=.5) for i in range(40))+c(195,330,100,'none',N7,5)+path('M195 230a100 100 0 0 1 86 150',D5,sw=5)+r(172,300,46,64,D5,18,o=.85)+c(195,620,56,D5,o=.8)+path('M180 594l44 26-44 26z','#050818','#050818')+r(70,730,250,40,N8,20)
S['b17-access']=head()+r(12,100,366,360,N9,24,D4)+''.join(r(40,160+i*80,310,26,P,8) for i in range(4))+''.join(c(x,y,72,D4) for x,y in((100,570),(290,570),(100,735),(290,735)))
S['b18-journey']=head()+arch(135,100,120,130,N7)+path('M195 780C60 690 330 600 195 510S60 340 195 240',D4,sw=4,o=.5)+''.join(c(x,y,30,D5 if i<2 else N8,D4)+star(x,y,11,P) for i,(x,y) in enumerate(((195,760),(132,640),(235,555),(195,455),(128,350),(195,260))))
S['b19-cards']=head()+r(45,100,300,375,N8,20,D4)+star(80,135,20,o=.7)+star(310,440,20,o=.7)+r(85,230,220,16,P,8)+r(105,270,180,16,P,8)+r(140,420,110,10,D4,5)+''.join(r(20+i*92,500,80,100,[N7,'#14968c',N8,D5][i],14) for i in range(4))+r(20,640,350,56,D5,28)+r(20,712,350,56,N7,28)

out=pathlib.Path(__file__).parent
for k,body in S.items():
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><rect width="{W}" height="{H}" fill="{N9}"/>{body}</svg>'
    (out/f'{k}.svg').write_text(svg)
    cairosvg.svg2png(bytestring=svg.encode(),write_to=str(out/f'{k}.png'),output_width=1080,output_height=round(844*1080/390))
print(len(S))
