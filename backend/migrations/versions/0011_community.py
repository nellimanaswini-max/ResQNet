"""Allow concurrent responders and citizen closure."""
from alembic import op
import sqlalchemy as sa

revision = "0011"
down_revision = "0010"


def upgrade():
    op.add_column("incidents", sa.Column("community", sa.Boolean(), nullable=False, server_default="false"))
    op.alter_column("incidents", "community", server_default="true")
    op.drop_index("uq_active_incident_id", table_name="assignments")
    op.drop_constraint("assignment_status", "assignments", type_="check")
    op.create_check_constraint("assignment_status", "assignments",
        "status IN ('offered','accepted','in_progress','completed','declined','closed')")


def downgrade():
    op.drop_column("incidents", "community")
    op.create_index("uq_active_incident_id", "assignments", ["incident_id"], unique=True,
                    postgresql_where=sa.text("status IN ('offered','accepted','in_progress')"))
    op.drop_constraint("assignment_status", "assignments", type_="check")
    op.execute("UPDATE assignments SET status='declined' WHERE status='closed'")
    op.create_check_constraint("assignment_status", "assignments",
        "status IN ('offered','accepted','in_progress','completed','declined')")
