"""Generate a disposable offline demo from an isolated, synthetic database."""
import os,tempfile,json
from pathlib import Path
from unittest.mock import patch
from setup_db import setup
from service import dispatch

def generate():
    with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ,
        BIO_DB=tmp+'/preview.db',DB_HOST='',ADMIN_PASSWORD='preview-local-only'):
        setup()
        _,token=dispatch('login',dict(username='admin',password=os.environ['ADMIN_PASSWORD']),'')
        data,_=dispatch('data',{},token)
        data['events']=[x for x in data['events'] if x['sample']]
    html=Path('web/index.html').read_text()
    js='window.fixture='+json.dumps(data,ensure_ascii=False)+';\n'+Path('preview.js').read_text()+'\n'+Path('web/main.js').read_text()
    html=html.replace('<link rel="stylesheet" href="style.css">','<style>'+Path('web/style.css').read_text()+'</style>')
    Path('BioSample.html').write_text(html.replace('<script src="main.js"></script>','<script>'+js+'</script>'))
if __name__=='__main__':
    generate()
