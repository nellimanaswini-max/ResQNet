import sys,os,subprocess,uuid
sys.path.insert(0,os.getcwd())
from core.config import settings
from models.identity import users
from models.assignment import assignments
from models.incident import incidents, events
from sqlalchemy import create_engine,select
from passlib.hash import bcrypt
from pathlib import Path
engine=create_engine(settings.database_url)
if engine.url.host not in ("localhost","127.0.0.1","::1"):
    raise RuntimeError("Use a local demo database")
tag=uuid.uuid4().hex[:12]
password=uuid.uuid4().hex
emails=[f'{r}-{tag}@example.com' for r in ['operations','volunteer','citizen','volunteer-second']]
try:
    with engine.begin() as db:
        for email in emails:
            db.execute(users.insert().values(email=email,role=email.split('-')[0],display_name=tag,password_hash=bcrypt.hash(password)))
    subprocess.run(['node',str(Path(__file__).with_name('flow.cjs')),tag],env=dict(os.environ,DEMO_PW=password),check=True)
finally:
    with engine.begin() as db:
        ids=select(users.c.id).where(users.c.email.in_(emails))
        reports=select(incidents.c.id).where(incidents.c.citizen_id.in_(ids))
        db.execute(assignments.delete().where(assignments.c.incident_id.in_(reports)))
        db.execute(events.delete().where(events.c.incident_id.in_(reports)))
        db.execute(incidents.delete().where(incidents.c.citizen_id.in_(ids)))
        db.execute(users.delete().where(users.c.email.in_(emails)))
