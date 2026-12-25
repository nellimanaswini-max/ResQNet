from alembic import context
from sqlalchemy import create_engine

from core.config import settings
from core.database import Base
from models import identity, incident, assignment, shelter, resource, analysis, notification

options = dict(target_metadata=Base.metadata)
if context.is_offline_mode():
    context.configure(url=settings.database_url, literal_binds=True, **options)
    with context.begin_transaction():
        context.run_migrations()
else:
    with create_engine(settings.database_url).connect() as connection:
        context.configure(connection=connection, **options)
        with context.begin_transaction():
            context.run_migrations()
