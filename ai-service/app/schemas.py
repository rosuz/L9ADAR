from typing import Annotated, List, Literal, Optional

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
    user_id: Id
    city: Optional[str] = Field(default=None, max_length=100)


class PublicPreferences(BaseModel):
    cleanliness: str
    sociability: str
    atmosphere: str
    smoking: str
    guests: str
    pets: str


class PublicProfile(BaseModel):
    id: str
    name: str
    avatar: Optional[str]
    role: str
    age: Optional[int]
    city: Optional[str]
    profession: Optional[str]
    bio: Optional[str]
    languages: List[str]
    hasPlace: bool
    rent: Optional[int]
    budget: Optional[int]
    moveInDate: Optional[str]
    preferences: PublicPreferences
    saved: bool
    score: float = Field(ge=0, le=100)


class RecommendationResponse(BaseModel):
    recommendations: List[PublicProfile]


class HealthResponse(BaseModel):
    status: Literal["ok"]
    service: str
    model_loaded: bool
