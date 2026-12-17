from typing import Annotated, Any, List, Literal, Optional

from pydantic import BaseModel, Field, StrictFloat

from recommendation.interactions import INTERACTION_WEIGHTS
from recommendation.preprocessing import MAX_BUDGET, PREFERENCE_ENCODINGS


Id = Annotated[str, Field(min_length=1, pattern=r"\S")]


def one_of(options):
    return Literal[tuple(options)]


class LivingPreferences(BaseModel):
    cleanliness: one_of(PREFERENCE_ENCODINGS["cleanliness"])
    sociability: one_of(PREFERENCE_ENCODINGS["sociability"])
    atmosphere: one_of(PREFERENCE_ENCODINGS["atmosphere"])
    smoking: one_of(PREFERENCE_ENCODINGS["smoking"])
    guests: one_of(PREFERENCE_ENCODINGS["guests"])
    pets: one_of(PREFERENCE_ENCODINGS["pets"])


class UserProfile(BaseModel):
    id: Id

    budget: Optional[StrictFloat] = Field(
        default=None,
        ge=0,
        le=MAX_BUDGET,
        allow_inf_nan=False
    )

    preferences: LivingPreferences


class HistoryItem(BaseModel):
    candidate: UserProfile
    actions: List[one_of(INTERACTION_WEIGHTS)]


class RecommendationRequest(BaseModel):
    user: UserProfile

    candidates: List[Any] = Field(
        description="UserProfile objects; invalid items are skipped."
    )
    history: List[Any] = Field(
        default_factory=list,
        description="HistoryItem objects; invalid items are skipped."
    )

    friend_ids: List[str] = Field(default_factory=list)
    pending_ids: List[str] = Field(default_factory=list)
    rejected_ids: List[Id] = Field(default_factory=list)


class RecommendationItem(BaseModel):
    id: str
    score: float = Field(ge=0, le=100)


class RecommendationResponse(BaseModel):
    recommendations: List[RecommendationItem]


class HealthResponse(BaseModel):
    status: Literal["ok"]
    service: str
    model_loaded: bool
