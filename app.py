import os,json,logging,sys
from pathlib import Path
from http.cookies import SimpleCookie
from service import dispatch
from audit import record
from setup_db import setup

ROOT=Path(__file__).resolve().parent/'web'
FILES={'/':('index.html','text/html'),'/style.css':('style.css','text/css'),'/main.js':('main.js','text/javascript')}

def application(env,start):
    path=env['PATH_INFO']
    headers=[('Cache-Control','no-store'),('X-Content-Type-Options','nosniff')]
    status='200 OK'
    mime='application/json'
    try:
        if path in FILES and env['REQUEST_METHOD']=='GET':
            file,mime=FILES[path]
            body=(ROOT/file).read_bytes()
        elif path.startswith('/api/') and env['REQUEST_METHOD']=='POST':
            if env.get('CONTENT_TYPE','').split(';')[0]!='application/json':
                raise ValueError('请求格式错误')
            size=int(env.get('CONTENT_LENGTH') or 0)
            if not 0<size<=8192:
                raise ValueError('请求长度错误')
            data=json.loads(env['wsgi.input'].read(size))
            if not isinstance(data,dict):
                raise ValueError('参数错误')
            cookie=SimpleCookie(env.get('HTTP_COOKIE',''))
            token=cookie['sid'].value if 'sid' in cookie else ''
            obj,new=dispatch(path[5:],data,token)
            if new is not None:
                secure='; Secure' if os.getenv('PRODUCTION') else ''
                headers.append(('Set-Cookie',f'sid={new}; HttpOnly; Path=/; SameSite=Strict; Max-Age={28800 if new else 0}'+secure))
            body=json.dumps(obj,ensure_ascii=False).encode()
        else:
            status,body='404 Not Found',b'{}'
    except (ValueError,PermissionError) as exc:
        status='401 Unauthorized' if isinstance(exc,PermissionError) else '400 Bad Request'
        body=json.dumps({'error':str(exc)}).encode()
    except Exception:
        logging.exception('request failed')
        status,body='500 Internal Server Error',b'{"error":"Server error"}'
    if path.startswith('/api/'):
        record(path[5:],status)
    start(status,headers+[('Content-Type',mime+'; charset=utf-8')])
    return [body]

if __name__=='__main__':
    from wsgiref.simple_server import make_server
    import webbrowser
    os.chdir(ROOT.parent)
    with make_server('127.0.0.1',8765,application) as server:
        setup()
        print('http://127.0.0.1:8765',flush=True)
        if '--open' in sys.argv:
            webbrowser.open('http://127.0.0.1:8765')
        server.serve_forever()
