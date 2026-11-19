"""add owner-scoped career roadmaps

Revision ID: c6a9f3d71b42
Revises: 8e2f5a61c3b4
Create Date: 2026-11-19
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "c6a9f3d71b42"
down_revision: Union[str, None] = "8e2f5a61c3b4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "career_roadmaps",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("target_role", sa.String(length=160), nullable=False),
        sa.Column("content", sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), "postgresql"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_career_roadmaps_user_id"), "career_roadmaps", ["user_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_career_roadmaps_user_id"), table_name="career_roadmaps")
    op.drop_table("career_roadmaps")