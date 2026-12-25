"""Single owner and volunteer review state."""
from alembic import op
import sqlalchemy as sa

revision = "0009"
down_revision = "0008"


def upgrade():
    op.add_column("users", sa.Column("owner", sa.Boolean(), nullable=True))
    op.create_unique_constraint("one_owner", "users", ["owner"])
    op.create_check_constraint("owner_role", "users", "owner IS NULL OR (owner AND role='operations')")
    op.add_column("users", sa.Column("application", sa.String(10)))
    op.create_check_constraint("review_state", "users",
        "application IS NULL OR (role='volunteer' AND NOT active AND application IN ('pending','rejected'))")


def downgrade():
    op.drop_constraint("review_state", "users", type_="check")
    op.drop_constraint("owner_role", "users", type_="check")
    op.drop_constraint("one_owner", "users", type_="unique")
    op.drop_column("users", "application")
    op.drop_column("users", "owner")
