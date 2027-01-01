// Маленькие драйверы MicroPython: вставляются в main.py целиком, ставить ничего не нужно (кроме ssd1306).
export const PY = {
core: { s: `class Box:
    def __init__(self, **k):
        for a in k: setattr(self, a, k[a])
_t = {}
def every(k, ms):
    n = ticks_ms()
    if k in _t and ticks_diff(n, _t[k]) < ms: return False
    _t[k] = n
    return True
_e = {}
def edge(k, v):
    w = _e.get(k, False); _e[k] = bool(v)
    return bool(v) and not w
def limit(x, a, b): return min(b, max(a, x))
def mapf(x, a, b, c, d): return c if a == b else c + (x - a) * (d - c) / (b - a)
def mod(a, b): return a - b * int(a / b) if b else 0
def num(s):
    try: return float(s)
    except ValueError: return 0
def f1(v, d=None):
    if isinstance(v, str): return v
    if d is not None: return ('%.' + str(d) + 'f') % v
    return str(int(v)) if v == int(v) else '%.2f' % v` },
Btn: { s: `class Btn:
    down = press = release = 0; t = t1 = 0
    def read(self, v):
        self.press = self.release = 0
        if bool(v) != bool(self.down) and ticks_diff(ticks_ms(), self.t) > 25:
            self.down = 1 if v else 0; self.t = ticks_ms()
            if v: self.press = 1; self.t1 = self.t
            else: self.release = 1
    def held(self): return ticks_diff(ticks_ms(), self.t1) if self.down else 0` },
Analog: { s: `class Analog:
    def __init__(self, p):
        self.a = ADC(Pin(p))
        try: self.a.atten(ADC.ATTN_11DB)
        except AttributeError: pass
        self.raw = self.a.read_u16() / 64.06
    def read(self): self.raw = self.raw * .7 + self.a.read_u16() / 64.06 * .3` },
axis: { s: `def axis(r):
    v = r / 511.5 - 1
    return 0 if abs(v) < .08 else v` },
Enc: { s: `class Enc:
    def __init__(self, a, b):
        self.n = 0; self.t = 0; self.a = Pin(a, Pin.IN, Pin.PULL_UP); self.b = Pin(b, Pin.IN, Pin.PULL_UP)
        self.a.irq(self.i, Pin.IRQ_FALLING)
    def i(self, p):
        if ticks_diff(ticks_ms(), self.t) > 2: self.n += 1 if self.b.value() else -1
        self.t = ticks_ms()` },
Pulses: { s: `class Pulses:
    def __init__(self, p):
        self.n = self.o = 0; self.hz = 0; self.p = Pin(p, Pin.IN, Pin.PULL_UP); self.p.irq(self.i, Pin.IRQ_FALLING)
    def i(self, p): self.n += 1
    def read(self): self.hz = (self.n - self.o) * 2; self.o = self.n` },
Keys: { s: `class Keys:
    def __init__(self, r, c, k):
        self.r = [Pin(x, Pin.OUT, value=1) for x in r]; self.c = [Pin(x, Pin.IN, Pin.PULL_UP) for x in c]
        self.k = k; self.key = ''; self.w = ''; self.t = 0
    def read(self):
        f = ''
        for i, r in enumerate(self.r):
            r.value(0)
            for j, c in enumerate(self.c):
                if not c.value(): f = self.k[i * len(self.c) + j]
            r.value(1)
        self.key = ''
        if f != self.w and ticks_diff(ticks_ms(), self.t) > 30:
            self.w = f; self.t = ticks_ms(); self.key = f` },
Pixels: { s: `class Pixels:
    def __init__(self, p, n, k):
        import neopixel
        self.n = n; self.k = k; self.b = [(0, 0, 0)] * n; self.np = neopixel.NeoPixel(Pin(p), n); self.d = True
    def set(self, i, r, g, b):
        i = int(i)
        if 0 <= i < self.n: self.b[i] = (r, g, b); self.d = True
    def fill(self, r, g, b): self.b = [(r, g, b)] * self.n; self.d = True
    def hue(self, i, h):
        h = (h % 360) / 60; x = int(255 * (1 - abs(h % 2 - 1)))
        self.set(i, *((255, x, 0), (x, 255, 0), (0, 255, x), (0, x, 255), (x, 0, 255), (255, 0, x))[int(h)])
    def show(self):
        if not self.d: return
        self.d = False
        for i, c in enumerate(self.b): self.np[i] = tuple(int(limit(v, 0, 255) * self.k) for v in c)
        self.np.write()` },
DS18: { s: `class DS18:
    def __init__(self, p):
        import onewire, ds18x20
        self.d = ds18x20.DS18X20(onewire.OneWire(Pin(p))); self.a = self.d.scan(); self.t = 0
        if self.a: self.d.convert_temp()
    def read(self):
        if self.a: self.t = self.d.read_temp(self.a[0]); self.d.convert_temp()` },
AHT20: { s: `class AHT20:
    t = h = 0
    def __init__(self, i): self.i = i; self.w = False; sleep_ms(40); i.writeto(0x38, b'\\xBE\\x08\\x00')
    def read(self):
        if self.w:
            d = self.i.readfrom(0x38, 6)
            if not d[0] & 0x80:
                self.h = (d[1] << 12 | d[2] << 4 | d[3] >> 4) * 100 / 1048576
                self.t = ((d[3] & 15) << 16 | d[4] << 8 | d[5]) * 200 / 1048576 - 50
        self.i.writeto(0x38, b'\\xAC\\x33\\x00'); self.w = True` },
BME280: { s: `class BME280:
    t = h = p = 0
    def __init__(self, i):
        import struct
        self.i = i; self.a = 0x76 if 0x76 in i.scan() else 0x77
        d = i.readfrom_mem(self.a, 0x88, 26); e = i.readfrom_mem(self.a, 0xE1, 7)
        self.T = struct.unpack('<Hhh', d[0:6]); self.P = struct.unpack('<Hhhhhhhhh', d[6:24]); self.h1 = d[25]
        self.h2, self.h3 = struct.unpack('<hB', e[0:3])
        self.h4 = struct.unpack('b', e[3:4])[0] * 16 + (e[4] & 15); self.h5 = struct.unpack('b', e[5:6])[0] * 16 + (e[4] >> 4); self.h6 = struct.unpack('b', e[6:7])[0]
        i.writeto_mem(self.a, 0xF2, b'\\x01'); i.writeto_mem(self.a, 0xF4, b'\\x27'); i.writeto_mem(self.a, 0xF5, b'\\xA0')
    def read(self):
        d = self.i.readfrom_mem(self.a, 0xF7, 8); rp = d[0] << 12 | d[1] << 4 | d[2] >> 4; rt = d[3] << 12 | d[4] << 4 | d[5] >> 4; rh = d[6] << 8 | d[7]
        T = self.T; f = (rt / 16384 - T[0] / 1024) * T[1] + (rt / 131072 - T[0] / 8192) ** 2 * T[2]; self.t = f / 5120
        P = self.P; a = f / 2 - 64000; b = a * a * P[5] / 32768; b += a * P[4] * 2; b = b / 4 + P[3] * 65536
        a2 = (P[2] * a * a / 524288 + P[1] * a) / 524288; a2 = (1 + a2 / 32768) * P[0]
        if a2:
            x = (1048576 - rp - b / 4096) * 6250 / a2
            self.p = (x + (P[8] * x * x / 2147483648 + x * P[7] / 32768 + P[6]) / 16) / 100
        h = f - 76800
        h = (rh - (self.h4 * 64 + self.h5 / 16384 * h)) * (self.h2 / 65536 * (1 + self.h6 / 67108864 * h * (1 + self.h3 / 67108864 * h)))
        self.h = limit(h * (1 - self.h1 * h / 524288), 0, 100)` },
BH1750: { s: `class BH1750:
    lux = 0
    def __init__(self, i): self.i = i; i.writeto(0x23, b'\\x10')
    def read(self): d = self.i.readfrom(0x23, 2); self.lux = (d[0] << 8 | d[1]) / 1.2` },
SCD41: { s: `class SCD41:
    co2 = t = h = 0
    def __init__(self, i): self.i = i; i.writeto(0x62, b'\\x3f\\x86'); sleep_ms(500); i.writeto(0x62, b'\\x21\\xb1')
    def read(self):
        try:
            self.i.writeto(0x62, b'\\xec\\x05'); sleep_ms(2); d = self.i.readfrom(0x62, 9)
            self.co2 = d[0] << 8 | d[1]; self.t = -45 + 175 * (d[3] << 8 | d[4]) / 65535; self.h = 100 * (d[6] << 8 | d[7]) / 65535
        except OSError: pass` },
MLX: { s: `class MLX:
    t = ta = 0
    def __init__(self, i): self.i = i
    def read(self):
        f = lambda r: int.from_bytes(self.i.readfrom_mem(0x5A, r, 2), 'little') * .02 - 273.15
        self.t = f(7); self.ta = f(6)` },
MAX6675: { s: `class MAX6675:
    t = 0
    def __init__(self, k, c, o): self.k = Pin(k, Pin.OUT, value=0); self.c = Pin(c, Pin.OUT, value=1); self.o = Pin(o, Pin.IN)
    def read(self):
        v = 0; self.c.value(0)
        for i in range(16): self.k.value(1); v = v << 1 | self.o.value(); self.k.value(0)
        self.c.value(1)
        if not v & 4: self.t = (v >> 3) * .25` },
Sonar: { s: `class Sonar:
    cm = 400
    def __init__(self, t, e): self.t = Pin(t, Pin.OUT, value=0); self.e = Pin(e, Pin.IN)
    def read(self):
        self.t.value(1); sleep_us(10); self.t.value(0); u = time_pulse_us(self.e, 1, 24000); self.cm = u / 58 if u > 0 else 400` },
MPU: { s: `class MPU:
    roll = pitch = ax = ay = gx = gy = gz = 0; az = 1
    def __init__(self, i): self.i = i; i.writeto_mem(0x68, 0x6B, b'\\x00'); self.u = ticks_us()
    def read(self):
        import struct
        a = struct.unpack('>7h', self.i.readfrom_mem(0x68, 0x3B, 14)); n = ticks_us(); dt = min(.5, ticks_diff(n, self.u) / 1e6); self.u = n
        self.ax, self.ay, self.az = [v / 16384 for v in a[0:3]]; self.gx, self.gy, self.gz = [v / 131 for v in a[4:7]]
        self.roll = .98 * (self.roll + self.gx * dt) + .02 * math.degrees(math.atan2(self.ay, self.az))
        self.pitch = .98 * (self.pitch + self.gy * dt) + .02 * math.degrees(math.atan2(-self.ax, math.sqrt(self.ay ** 2 + self.az ** 2)))` },
HX711: { s: `class HX711:
    g = 0
    def __init__(self, d, k, s): self.d = Pin(d, Pin.IN); self.k = Pin(k, Pin.OUT, value=0); self.s = s; self.z = None
    def read(self):
        if self.d.value(): return
        v = 0
        for i in range(24): self.k.value(1); v = v << 1 | self.d.value(); self.k.value(0)
        self.k.value(1); self.k.value(0)
        if v & 0x800000: v -= 0x1000000
        if self.z is None: self.z = v
        self.g = self.g * .6 + (v - self.z) / self.s * .4
    def tare(self): self.z = None` },
INA219: { s: `class INA219:
    v = ma = w = 0
    def __init__(self, i): self.i = i; i.writeto_mem(0x40, 5, b'\\x10\\x00')
    def read(self):
        import struct
        s = struct.unpack('>h', self.i.readfrom_mem(0x40, 1, 2))[0]; self.v = (int.from_bytes(self.i.readfrom_mem(0x40, 2, 2), 'big') >> 3) * .004
        self.ma = s * .01 / .1; self.w = self.v * self.ma / 1000` },
DS3231: { s: `class DS3231:
    h = m = s = dow = t = 0; day = month = 1; year = 2027
    def __init__(self, i): self.i = i; self.read()
    def read(self):
        b = lambda x: (x >> 4) * 10 + (x & 15); d = self.i.readfrom_mem(0x68, 0, 7)
        self.s = b(d[0]); self.m = b(d[1]); self.h = b(d[2] & 0x3F); self.dow = d[3] % 7; self.day = b(d[4]); self.month = b(d[5] & 0x1F); self.year = 2000 + b(d[6])
        self.t = self.i.readfrom_mem(0x68, 0x11, 1)[0]
    def set(self, y, mo, d, h, m, s):
        c = lambda x: int(x) // 10 << 4 | int(x) % 10
        import time
        w = (time.localtime(time.mktime((int(y), int(mo), int(d), 0, 0, 0, 0, 0)))[6] + 1) % 7
        self.i.writeto_mem(0x68, 0, bytes([c(s), c(m), c(h), w or 7, c(d), c(mo), c(y - 2000)])); self.read()` },
Servo: { s: `class Servo:
    def __init__(self, p, a): self.p = PWM(Pin(p), freq=50); self.go(a)
    def go(self, a): self.a = limit(a, 0, 180); self.p.duty_ns(int(500000 + self.a * 10555))` },
Esc: { s: `class Esc:
    def __init__(self, p): self.p = PWM(Pin(p), freq=50); self.go(0); sleep_ms(3000)
    def go(self, v): self.v = limit(v, 0, 1); self.p.duty_ns(int(1000000 + self.v * 1000000))` },
Motor: { s: `class Motor:
    def __init__(self, a, b, p): self.a = Pin(a, Pin.OUT, value=0); self.b = Pin(b, Pin.OUT, value=0); self.p = PWM(Pin(p), freq=1000, duty_u16=0); self.v = 0
    def go(self, v): self.v = v = limit(v, -1, 1); self.a.value(1 if v > 0 else 0); self.b.value(1 if v < 0 else 0); self.p.duty_u16(int(abs(v) * 65535))` },
Motor2: { s: `class Motor2:
    def __init__(self, a, b): self.a = PWM(Pin(a), freq=1000, duty_u16=0); self.b = PWM(Pin(b), freq=1000, duty_u16=0); self.v = 0
    def go(self, v): self.v = v = limit(v, -1, 1); self.a.duty_u16(int(max(0, v) * 65535)); self.b.duty_u16(int(max(0, -v) * 65535))` },
Step: { s: `class Step:
    def __init__(self, s, d, e, n, r):
        if s is not None: self.s = Pin(s, Pin.OUT, value=0); self.d = Pin(d, Pin.OUT)
        if e not in (None, 'None'): Pin(e, Pin.OUT, value=0)
        self.n = n; self.x = 0; self.z = 0; self.u = 0; self.rpm(r)
    def rpm(self, r): self.w = int(60e6 / (self.n * max(.1, r)))
    def go(self, a): self.z = int(a * self.n / 360)
    def by(self, a): self.z = self.x + int(a * self.n / 360)
    def stop(self): self.z = self.x
    def pos(self): return self.x * 360 / self.n
    def moving(self): return 1 if self.x != self.z else 0
    def one(self, k): self.d.value(1 if k > 0 else 0); self.s.value(1); sleep_us(3); self.s.value(0)
    def run(self):
        if self.x == self.z or ticks_diff(ticks_us(), self.u) < self.w: return
        self.u = ticks_us(); k = 1 if self.z > self.x else -1; self.x += k; self.one(k)` },
Step4: { need: ['Step'], s: `class Step4(Step):
    def __init__(self, p, n, r): super().__init__(None, None, None, n, r); self.p = [Pin(x, Pin.OUT, value=0) for x in p]
    def one(self, k):
        q = (1, 3, 2, 6, 4, 12, 8, 9)[self.x % 8]
        for i in range(4): self.p[i].value(q >> i & 1)` },
Buzz: { s: `class Buzz:
    def __init__(self, p): self.p = PWM(Pin(p), freq=1000, duty_u16=0); self.e = None
    def tone(self, f, ms): self.p.freq(int(max(20, f))); self.p.duty_u16(32768); self.e = ticks_ms() + int(ms)
    def off(self): self.p.duty_u16(0); self.e = None
    def run(self):
        if self.e is not None and ticks_diff(ticks_ms(), self.e) >= 0: self.off()` },
Player: { s: `class Player:
    busy = 0
    def __init__(self, t, r, v): self.u = UART(1, 9600, tx=Pin(t), rx=Pin(r)); sleep_ms(1000); self.cmd(6, v)
    def cmd(self, c, a=0):
        b = bytearray([0x7E, 0xFF, 6, c, 0, a >> 8, a & 255]); s = -sum(b[1:7]) & 0xFFFF; self.u.write(b + bytes([s >> 8, s & 255, 0xEF])); sleep_ms(30)
    def play(self, n): self.cmd(0x12, int(n)); self.busy = 1
    def stop(self): self.cmd(0x16); self.busy = 0
    def read(self):
        d = self.u.read() if self.u.any() else None
        if d and b'\\x06\\x3D' in d: self.busy = 0` },
Lcd: { s: `class Lcd:
    def __init__(self, i, a, c, r):
        self.i = i; self.a = a; self.c = c; self.l = 8; self.o = (0, 64, c, 64 + c); self.b = [None] * r; sleep_ms(50)
        for x in (3, 3, 3, 2): self.n(x << 4, 0); sleep_ms(5)
        for x in (0x28, 0x0C, 6, 1): self.w(x, 0)
        sleep_ms(3)
    def n(self, x, rs): x |= self.l | rs; self.i.writeto(self.a, bytes([x | 4])); self.i.writeto(self.a, bytes([x]))
    def w(self, x, rs): self.n(x & 0xF0, rs); self.n(x << 4 & 0xF0, rs); sleep_us(50)
    def row(self, r, s):
        r = int(r); s = (s + ' ' * self.c)[:self.c]
        if self.b[r] == s: return
        self.b[r] = s; self.w(0x80 | self.o[r], 0)
        for ch in s: self.w(ord(ch) & 255, 1)
    def light(self, v): self.l = 8 if v else 0; self.i.writeto(self.a, bytes([self.l]))
    def wipe(self): self.w(1, 0); sleep_ms(3); self.b = [None] * len(self.b)` },
Oled: { s: `class Oled:
    def __init__(self, i): self.d = ssd1306.SSD1306_I2C(128, 64, i); self.r = [''] * 4; self.b = ''; self.v = None; self.w = True
    def row(self, i, s):
        if self.r[int(i)] != s: self.r[int(i)] = s; self.w = True
    def big(self, s):
        if self.b != s: self.b = s; self.w = True
    def bar(self, r, v):
        if self.v != (r, v): self.v = (r, v); self.w = True
    def wipe(self): self.r = [''] * 4; self.b = ''; self.v = None; self.w = True
    def draw(self):
        if not self.w: return
        import framebuf
        self.w = False; d = self.d; d.fill(0)
        if self.b:
            n = len(self.b) * 8; f = framebuf.FrameBuffer(bytearray(max(1, n)), max(8, n), 8, framebuf.MONO_HLSB); f.text(self.b, 0, 0); k = max(1, min(3, 128 // max(8, n))); x0 = (128 - n * k) // 2
            for y in range(8):
                for x in range(n):
                    if f.pixel(x, y): d.fill_rect(x0 + x * k, 4 + y * k, k, k, 1)
        for i, s in enumerate(self.r):
            if s: d.text(s, 0, 4 + i * 16)
        if self.v: y = int(self.v[0]) * 16 + 3; d.rect(0, y, 128, 11, 1); d.fill_rect(2, y + 2, int(124 * limit(self.v[1], 0, 1)), 7, 1)
        d.show()` },
Seg: { s: `class Seg:
    M = {' ': 0, '-': 64, 'C': 57, 'E': 121, 'H': 118, 'L': 56, 'P': 115, 'o': 92, 'r': 80, 'n': 84, 'A': 119, 'F': 113}
    def __init__(self, c, d): self.c = Pin(c, Pin.OUT, value=1); self.d = Pin(d, Pin.OUT, value=1); self.b = 4; self.o = None
    def by(self, x):
        for i in range(8): self.c.value(0); self.d.value(x >> i & 1); sleep_us(5); self.c.value(1); sleep_us(5)
        self.c.value(0); self.d.value(1); sleep_us(5); self.c.value(1); sleep_us(5); self.c.value(0); self.d.value(0)
    def snd(self, L):
        self.d.value(0); sleep_us(5)
        for x in L: self.by(x)
        self.c.value(1); sleep_us(5); self.d.value(1); sleep_us(5)
    def put(self, L):
        if self.o != (L, self.b): self.o = (L, self.b); self.snd([0x40]); self.snd([0xC0] + L); self.snd([0x88 | self.b])
    def text(self, s, dot=0):
        L = [(63, 6, 91, 79, 102, 109, 125, 7, 127, 111)[int(c)] if c in '0123456789' else self.M.get(c, 0) for c in (s + '    ')[:4]]
        if dot: L[1] |= 128
        self.put(L)
    def num(self, x): s = str(int(x)); self.text(' ' * (4 - len(s)) + s)
    def time(self, h, m): self.text('%02d%02d' % (h, m), ticks_ms() // 500 % 2)` },
wifi: { s: `import network, socket
SSID, PASS = 'ИМЯ_СЕТИ', 'ПАРОЛЬ'  # впишите свой Wi-Fi
wlan = network.WLAN(network.STA_IF); wlan.active(True); wlan.connect(SSID, PASS)
for _ in range(40):
    if wlan.isconnected(): break
    sleep_ms(250)
print('Откройте в браузере телефона:', wlan.ifconfig()[0])
def serve():
    s = socket.socket(); s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1); s.bind(('', 80)); s.listen(2); s.setblocking(False)
    return s
def answer(s):
    try: c, _ = s.accept()
    except OSError: return
    try:
        c.settimeout(1); r = c.recv(600).decode().split(' ')[1]
        if '?' in r:
            a = dict(x.split('=') for x in r.split('?')[1].split('&'))
            if any(p[0] == a.get('k') for p in panel): setattr(V, a['k'], num(a.get('v', '0')))
        h = '<!DOCTYPE html><meta charset=utf-8><meta name=viewport content="width=device-width"><body style="font:18px system-ui;max-width:460px;margin:24px auto">'
        for k, n, t, lo, hi in panel:
            v = getattr(V, k)
            if t == 'switch': h += '<p>%s: %s <a href="/?k=%s&v=%d">переключить</a></p>' % (n, 'вкл' if v else 'выкл', k, 0 if v else 1)
            elif t == 'show': h += '<p>%s: <b>%s</b></p>' % (n, f1(v))
            else: h += '<form><p>%s<br><input type=hidden name=k value=%s><input type=range name=v min=%s max=%s value=%s onchange="this.form.submit()"></p></form>' % (n, k, lo, hi, v)
        c.send('HTTP/1.0 200 OK\\r\\nContent-Type: text/html\\r\\n\\r\\n'); c.sendall(h.encode())
    except (OSError, IndexError, ValueError): pass
    c.close()` },
};
