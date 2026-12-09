"""Give exports the names of the Driving Parameters whose Sweep a GIF plays.

Revision ID: 0006
Revises: 0005
Create Date: 2026-12-08

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0006"
down_revision: str | Sequence[str] | None = "0005"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
	"""Add the swept parameter names of an export, empty for the exports made so far."""
	with op.batch_alter_table("exports") as batch_op:
		batch_op.add_column(
			sa.Column("swept_parameter_names", sa.JSON(), nullable=False, server_default="[]")
		)


def downgrade() -> None:
	"""Drop the swept parameter names of an export."""
	with op.batch_alter_table("exports") as batch_op:
		batch_op.drop_column("swept_parameter_names")
