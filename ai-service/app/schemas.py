from typing import Annotated, List, Literal, Optional

from pydantic import BaseModel, Field, StrictFloat

from recommendation.preprocessing import MAX_BUDGET


Id = Annotated[str, Field(min_length=1, pattern=r"\S")]
InteractionAction = Literal["save_roommate", "friend_request", "friend_accept"]


class LivingPreferences(BaseModel):
    cleanliness: Literal["Relaxed about tidiness", "Mostly tidy", "Very tidy"]
    sociability: Literal[
        "I mostly keep to myself",
        "I enjoy a mix of both",
        "I like spending time together"
    ]
    atmosphere: Literal[
        "Quiet most of the time",
        "Quiet during the week",
        "A lively home is fine"
    ]
    smoking: Literal["Smoke-free home", "Outside only", "Smoking is fine"]
    guests: Literal[
        "Rarely have guests",
        "Occasional guests with a heads-up",
        "Regular guests are fine"
    ]
    pets: Literal["No pets", "Open to pets", "I have a pet"]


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
    actions: List[InteractionAction]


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
    availableSpots: Optional[int] = None
    budget: Optional[int]
    moveInDate: Optional[str]
    preferences: PublicPreferences
    saved: bool
    score: float = Field(ge=0, le=100)


class HealthResponse(BaseModel):
    status: Literal["ok"]
    service: str
    model_loaded: bool
