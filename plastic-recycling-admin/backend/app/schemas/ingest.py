"""Machine-to-Admin ingestion schemas."""

from datetime import datetime
import re
from typing import Literal
from pydantic import BaseModel, Field, field_validator

MOBILE_REGEX = re.compile(r"^\d{10}$")


class UserRegisterRequest(BaseModel):
    """Mobile number registration/lookup payload from a vending machine."""

    mobile_number: str = Field(..., min_length=10, max_length=10)

    @field_validator("mobile_number")
    @classmethod
    def validate_mobile(cls, value: str) -> str:
        if not MOBILE_REGEX.match(value):
            raise ValueError("Mobile number must be exactly 10 digits.")
        return value


class CollectionIngestRequest(BaseModel):
    """Verified collection payload sent from a vending machine backend."""

    user_id: str | None = Field(default=None, max_length=64)
    mobile_number: str = Field(..., min_length=10, max_length=10)
    machine_id: str = Field(..., min_length=2, max_length=64)
    transaction_id: str = Field(..., min_length=3, max_length=64)
    bottle_count: int = Field(..., ge=1, le=1000)
    weight_grams: float | None = Field(default=None, ge=0.0, le=100000.0)
    collected_at: datetime
    collection_status: Literal["Completed", "Pending", "Failed"] = "Completed"
    reward_amount_paise: int = Field(..., ge=0)
    payment_status: Literal["Pending", "Completed", "Failed"] = "Pending"
    payment_reference_id: str | None = Field(default=None, max_length=64)

    @field_validator("mobile_number")
    @classmethod
    def validate_mobile(cls, value: str) -> str:
        if not MOBILE_REGEX.match(value):
            raise ValueError("Mobile number must be exactly 10 digits.")
        return value

    @field_validator("machine_id", "transaction_id")
    @classmethod
    def validate_non_blank(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Identifier cannot be blank.")
        return cleaned


class PaymentStatusUpdateRequest(BaseModel):
    """Verified payment status update payload."""

    status: Literal["Pending", "Completed", "Failed"]
    payment_reference_id: str | None = Field(default=None, max_length=64)
