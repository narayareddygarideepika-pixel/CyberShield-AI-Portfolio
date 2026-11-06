from datetime import datetime

from pydantic import BaseModel, ConfigDict


class AlertResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    alert_type: str
    title: str
    message: str
    risk_level: str
    is_read: bool
    created_at: datetime


class AlertListResponse(BaseModel):
    alerts: list[AlertResponse]
    unread_count: int


class AlertReadUpdate(BaseModel):
    is_read: bool