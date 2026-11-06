from typing import Literal

from pydantic import BaseModel, ConfigDict, StrictBool, model_validator


class UserPreferences(BaseModel):
    model_config = ConfigDict(extra="forbid")

    default_dashboard: Literal["command_center", "security_center"] = "command_center"
    compact_mode: bool = False
    show_dashboard_alerts: bool = True


class UserPreferencesUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    default_dashboard: Literal["command_center", "security_center"] | None = None
    compact_mode: StrictBool | None = None
    show_dashboard_alerts: StrictBool | None = None

    @model_validator(mode="after")
    def require_preference(self):
        if not self.model_fields_set:
            raise ValueError("Provide at least one preference to update")
        if any(getattr(self, field) is None for field in self.model_fields_set):
            raise ValueError("Preference values cannot be null")
        return self