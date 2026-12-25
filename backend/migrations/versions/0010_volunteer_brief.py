"""Admin-approved opportunities."""
from alembic import op
import sqlalchemy as sa

revision = "0010"
down_revision = "0009"


def upgrade():
    op.add_column("incidents", sa.Column("volunteer_brief", sa.String(250)))


def downgrade():
    op.drop_column("incidents", "volunteer_brief")
