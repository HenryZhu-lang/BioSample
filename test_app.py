import io,json,os,tempfile,unittest
from unittest.mock import patch
from app import setup,application

class Workflow(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        env=patch.dict(os.environ,BIO_DB=tmp.name+'/test.db',ADMIN_PASSWORD='local-test-123',DB_HOST='',PRODUCTION='1')
        env.start()
        self.addCleanup(env.stop)
        setup()
        self.cookie=''
        self.admin={'username':'admin','password':os.environ['ADMIN_PASSWORD']}
        self.fields=dict(name="A' OR 1=1 --",kind='组织',location='B1',project='示例')

    def call(self,action,data=None,status=200):
        buf=json.dumps(data or {}).encode()
        def start(s,h):
            self.assertEqual(int(s[:3]),status,action)
            if 'Set-Cookie' in dict(h):
                c=dict(h)['Set-Cookie']
                for flag in ['HttpOnly','SameSite=Strict','Secure']:
                    self.assertIn(flag,c)
                self.cookie=c.split(';')[0]
        return json.loads(application({'PATH_INFO':'/api/'+action,'REQUEST_METHOD':'POST',
           'CONTENT_TYPE':'application/json','CONTENT_LENGTH':str(len(buf)),'wsgi.input':io.BytesIO(buf),
           'HTTP_COOKIE':self.cookie},start)[0])

    def test_session(self):
        self.call('data',status=401)
        self.call('login',dict(self.admin,password='wrong'),400)
        self.call('login',self.admin)
        self.assertEqual(self.call('data')['role'],'admin')
        old=self.cookie
        self.call('logout')
        self.cookie=old
        self.call('data',status=401)

    def test_reader(self):
        self.call('register',dict(self.admin,username='visitor'))
        self.assertEqual(self.call('data')['role'],'viewer')
        self.call('add',self.fields,400)

    def test_workflow(self):
        self.call('login',self.admin)
        def first():
            return self.call('data')['samples'][0]
        self.call('add',self.fields)
        s=first()
        self.assertEqual(s['name'],self.fields['name'])
        self.call('edit',dict(s,name='模拟材料'))
        self.call('edit',s,400)
        self.call('out',first())
        self.call('out',first(),400)
        self.call('remove',first(),400)
        self.call('back',first())
        self.call('note',dict(id=s['id'],note='已核对'))
        self.assertEqual(self.call('data')['events'][0]['note'],'已核对')
        self.call('remove',first())
        self.assertNotEqual(s['id'],first()['id'])

    def test_audit(self):
        with self.assertLogs('biosample.audit',level='INFO') as logs:
            self.call('login',self.admin)
            self.call('add',self.fields)
            self.call('out',{},400)
        self.assertEqual([json.loads(r.getMessage())['status'] for r in logs.records],[200,200,400])
        for secret in (self.admin['password'],self.fields['name'],self.cookie):
            self.assertNotIn(secret,str(logs.output))

    def test_case_and_bounds(self):
        self.call('login',dict(self.admin,username='ADMIN'),400)
        self.call('login',self.admin)
        self.call('add',dict(self.fields,name='测'*81),400)
        self.call('add',dict(self.fields,kind='未定义'),400)
        self.call('note',dict(id=True,note='无效编号'),400)
        self.call('add',dict(self.fields,name='x'*8200),400)
