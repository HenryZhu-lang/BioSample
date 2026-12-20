import os, random, secrets
from datetime import datetime,timedelta
from database import init, transaction, CST
from service import create,KINDS

def setup():
    init()
    with transaction() as db:
        if db.rows('SELECT 1 FROM users'):
            return
        pw=os.getenv('ADMIN_PASSWORD') or secrets.token_urlsafe(13)
        create(db,'admin',pw,'admin')
        if not os.getenv('ADMIN_PASSWORD'):
            print('本地管理员 admin，首次密码请保存：',pw,flush=True)
        rng=random.Random(28)
        for days in range(29,-1,-1):
            for i in range(rng.randint(3,13)):
                k=rng.choices(range(5),[35,24,19,14,8])[0]
                name=['模拟血浆','组织切片','细胞悬液','核酸标准品','质控液'][k]+f' {days:02}-{i+1:02}'
                ts=(datetime.now(CST)-timedelta(days=days,minutes=15-i)).strftime('%Y-%m-%d %H:%M:%S')
                loc=f'冷柜 {chr(65+k)} / {days+1:02}-{i+1:02}'
                sid=db.run('INSERT INTO samples(name,kind,location,project,state,created) VALUES(?,?,?,?,?,?)',
                    (name,KINDS[k],loc,rng.choice(['稳定性评价','方法学验证','质控对照']),'在库',ts)).lastrowid
                db.run('INSERT INTO events(sample,actor,action,note,created) VALUES(?,?,?,?,?)',(sid,'demo','登记',name,ts))
                if rng.random()<.17:
                    db.run('UPDATE samples SET state=? WHERE id=?',('已领用',sid))
                    db.run('INSERT INTO events(sample,actor,action,note,created) VALUES(?,?,?,?,?)',(sid,'demo','领用',name,ts))
if __name__=='__main__':
    setup()
