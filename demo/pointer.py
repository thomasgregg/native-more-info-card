import ctypes as c, sys
x=c.CDLL('libX11.so.6')
t=c.CDLL('libXtst.so.6')
x.XOpenDisplay.restype=c.c_void_p
display=c.c_void_p(x.XOpenDisplay(None))
assert display
for line in sys.stdin:
    a,b,btn=map(int,line.split())
    t.XTestFakeMotionEvent(display,-1,a,b,0)
    if btn: t.XTestFakeButtonEvent(display,1,int(btn>0),0)
    x.XFlush(display)
