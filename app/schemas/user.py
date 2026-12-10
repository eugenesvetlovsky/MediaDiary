from pydantic import BaseModel, ConfigDict
from datetime import datetime

class PublicUserResponseS(BaseModel):
    id: int
    username: str
    bio: str | None = None
    is_library_public: bool

    model_config = ConfigDict(from_attributes=True)

class UserResponseS(PublicUserResponseS):
    email: str
    default_share_reviews: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class UserUpdateS(BaseModel):
    username: str | None = None
    bio: str | None = None
    is_library_public: bool | None = None
    default_share_reviews: bool | None = None

