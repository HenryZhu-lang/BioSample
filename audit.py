"""Emit structured outcomes after transaction completion, never request bodies."""
import json
import logging
import os
from logging.handlers import WatchedFileHandler
from pathlib import Path
from database import now

log = logging.getLogger('biosample.audit')
log.propagate = False
log.setLevel(logging.INFO)
folder = os.getenv('BIO_LOG')
if folder:
    handler = WatchedFileHandler(Path(folder)/'actions.log', encoding='utf-8')
else:
    handler = logging.NullHandler()
log.addHandler(handler)

def record(action, status):
    allowed = {'login','logout','register','add','edit','note','back','out','remove','data'}
    if action != 'data' or not status.startswith('2'):
        log.info(json.dumps(dict(time=now(), action=action if action in allowed else 'unknown',
                                 status=int(status[:3]))))
