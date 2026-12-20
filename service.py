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
    check(re.fullmatch(r'[a-z0-9_]{3,32}',u),'用户名格式错误')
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

def write(db,user,action,d):
    if action in ('add','edit'):
        fields=[string(d,k) for k in ('name','kind','location','project')]
        check(fields[1] in KINDS,'类别无效')
    if action=='add':
        sid=db.run('INSERT INTO samples(name,kind,location,project,state,created) VALUES(?,?,?,?,?,?)',
                   (*fields,'在库',now())).lastrowid
        event(db,user,'登记',sid,fields[0])
        return
    sid=d.get('id')
    check(type(sid)==int and type(d.get('rev'))==int,'缺少版本号')
    rows=db.rows('SELECT * FROM samples WHERE id=?',(sid,))
    check(rows and rows[0]['state']!='已删除','样本不存在')
    s=rows[0]
    where=' WHERE id=? AND rev=?'
    args=(sid,d['rev'])
    if action=='edit':
        c=db.run('UPDATE samples SET name=?,kind=?,location=?,project=?,rev=rev+1'+where,(*fields,*args))
        label,note='编辑',fields[0]
    else:
        transitions={'out':('在库','已领用','领用'),'back':('已领用','在库','归还'),
                     'remove':('在库','已删除','删除')}
        check(action in transitions,'操作不存在')
        before,after,label=transitions[action]
        check(s['state']==before,'当前状态不支持此操作')
        note=s['name']
        c=db.run('UPDATE samples SET state=?,rev=rev+1'+where,(after,*args))
    check(c.rowcount==1,'记录已有变化，请刷新')
    event(db,user,label,sid,note)

def dispatch(action,d,token):
    with transaction() as db:
        if action in ('login','register'):
            return {},login(db,d,action=='register')
        who=identity(db,token)
        user=who['username']
        if action=='logout':
            db.run('DELETE FROM sessions WHERE token=?',(token,))
            event(db,user,'退出')
            return {},''
        if action=='data':
            return dict(**who,kinds=KINDS,today=now()[:10],
                samples=db.rows('SELECT * FROM samples WHERE state<>? ORDER BY id DESC',('已删除',)),
                events=db.rows('SELECT * FROM events ORDER BY id DESC')),None
        check(who['role']=='admin','仅管理员可写入')
        if action=='note':
            sid=d.get('id')
            check(type(sid)==int and db.rows('SELECT id FROM samples WHERE id=? AND state<>?',(sid,'已删除')),'无效样本')
            event(db,user,'实验记录',sid,string(d,'note',500))
        else:
            write(db,user,action,d)
        return {},None
