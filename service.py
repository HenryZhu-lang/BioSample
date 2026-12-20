import secrets, hashlib, time, re, os
from database import now, transaction

KINDS=['血液','组织','细胞','核酸','其他']

def check(ok,msg):
    if not ok:
        raise ValueError(msg)

def string(d,k,size=80):
    v=d.get(k)
    check(isinstance(v,str) and 0<len(v.strip())<=size,'请检查必填项与长度')
    return v.strip()

def digest(password,salt=None):
    salt=salt or secrets.token_hex(16)
    return salt+':'+hashlib.pbkdf2_hmac('sha256',password.encode(),bytes.fromhex(salt),600000).hex()

def event(db,user,action,sid=0,note=''):
    db.run('INSERT INTO events(sample,actor,action,note,created) VALUES(?,?,?,?,?)',
           (sid,user,action,note,now()))

def create(db,user,password,role):
    check(re.fullmatch(r'[a-z0-9_]{3,32}',user),'用户名需为 3–32 位小写字母、数字或下划线')
    check(10<=len(password)<=128,'密码长度为 10–128 位')
    check(not db.rows('SELECT 1 FROM users WHERE username=?',(user,)),'用户已存在')
    db.run('INSERT INTO users VALUES(?,?,?)',(user,digest(password),role))
    event(db,user,'创建账号')

def identity(db,token):
    rows=db.rows('SELECT u.username,u.role FROM sessions s JOIN users u ON s.username=u.username WHERE token=? AND expiry>?',(token,time.time()))
    if not rows:
        raise PermissionError('请登录')
    return rows[0]

def login(db,d,register):
    u=string(d,'username',32)
    pw=string(d,'password',128)
    if register:
        create(db,u,pw,'viewer')
    rows=db.rows('SELECT digest FROM users WHERE username=?',(u,))
    h=rows[0]['digest'] if rows else '0'*32+':'
    check(secrets.compare_digest(h,digest(pw,h.split(':')[0])),'用户名或密码错误')
    t=secrets.token_urlsafe(32)
    db.run('DELETE FROM sessions WHERE expiry<=?',(time.time(),))
    db.run('INSERT INTO sessions VALUES(?,?,?)',(t,u,int(time.time())+28800))
    event(db,u,'登录')
    return t
