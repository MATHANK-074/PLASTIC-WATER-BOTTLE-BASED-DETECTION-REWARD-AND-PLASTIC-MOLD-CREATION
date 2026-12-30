"""Payment Pydantic schemas."""

from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field


class PaymentResponse(BaseModel):
    """Masked payment record response for table views."""

    payment_id: str
    transaction_id: str
    user_id: str
    masked_mobile: str
    amount_inr: float
    status: str
    created_at: datetime | None = None
    processed_at: datetime | None = None


class PaymentDetailResponse(BaseModel):
    """Full payment details visible only to authenticated admins."""

    payment_id: str
    transaction_id: str
    user_id: str
    mobile_number: str
    verified_upi_id: str | None = None
    accepted_bottle_count: int
    reward_per_bottle_inr: float
    total_reward_amount_inr: float
    machine_id: str
    collected_at: datetime | None = None
    status: str
    provider_reference_id: str | None = None
    provider_transaction_id: str | None = None
    failure_reason: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None
    processed_at: datetime | None = None
    payout_configured: bool = False


class PayoutInitiateRequest(BaseModel):
    """Idempotent payout initiation request."""

    idempotency_key: str = Field(..., min_length=4, max_length=120)


class ProviderConfirmRequest(BaseModel):
    """Verified payment provider confirmation payload."""

    provider_status: Literal["processed", "failed"]
    provider_reference_id: str | None = Field(default=None, max_length=120)
    provider_transaction_id: str | None = Field(default=None, max_length=120)
    failure_reason: str | None = Field(default=None, max_length=500)


class ManualPaymentCompleteRequest(BaseModel):
    """Manual UPI transfer confirmation submitted by the admin."""

    utr_reference: str = Field(default="", max_length=120)


class ManualPaymentFailRequest(BaseModel):
    """Manual payment failure note submitted by the admin."""

    failure_reason: str = Field(default="Manual payout failed.", max_length=500)
