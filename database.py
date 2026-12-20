import os, sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone, timedelta

CST = timezone(timedelta(hours=8))
def now():
    return datetime.now(CST).strftime('%Y-%m-%d %H:%M:%S')

class Store:
    def __init__(self):
        self.mysql = os.getenv('DB_HOST')
        if self.mysql:
            import pymysql
            self.conn = pymysql.connect(host=self.mysql, port=int(os.getenv('DB_PORT','13306')), user='bio',
                unix_socket=os.getenv('DB_SOCKET'), connect_timeout=5, read_timeout=15, write_timeout=15,
                password=os.environ['DB_PASSWORD'], database=os.getenv('DB_NAME','biosample'),
                charset='utf8mb4', binary_prefix=True, cursorclass=pymysql.cursors.DictCursor)
        else:
            self.conn = sqlite3.connect(os.getenv('BIO_DB','bio.db'),timeout=10)
            self.conn.row_factory = sqlite3.Row
            self.conn.execute('BEGIN IMMEDIATE')

    def run(self,sql,args=()):
        c=self.conn.cursor()
        c.execute(sql.replace('?','%s') if self.mysql else sql,args)
        return c

    def rows(self,*args):
        return [dict(row) for row in self.run(*args).fetchall()]

@contextmanager
def transaction():
    db=Store()
    try:
        yield db
        db.conn.commit()
    finally:
        db.conn.close()

def init():
    with transaction() as db:
        pk='INTEGER PRIMARY KEY '+('AUTO_INCREMENT' if db.mysql else 'AUTOINCREMENT')
        for table,cols in {
          'users':'username VARCHAR(40) PRIMARY KEY, digest VARCHAR(150), role VARCHAR(20)',
          'sessions':'token VARBINARY(80) PRIMARY KEY, username VARCHAR(40), expiry BIGINT',
          'samples':f'id {pk}, name VARCHAR(80), kind VARCHAR(20), location VARCHAR(80), project VARCHAR(80), state VARCHAR(20), created VARCHAR(20), rev INTEGER DEFAULT 0',
          'events':f'id {pk}, sample INTEGER, actor VARCHAR(40), action VARCHAR(30), note VARCHAR(500), created VARCHAR(20)'
        }.items():
            db.run(f'CREATE TABLE IF NOT EXISTS {table} ({cols})')
