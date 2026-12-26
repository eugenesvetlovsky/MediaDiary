import enum


class MediaType(str, enum.Enum):
    MOVIE = "movie"
    SERIES = "series"


class WatchingStatus(str, enum.Enum):
    PLANNED = "planned"
    WATCHED = "watched"


class UserRole(str, enum.Enum):
    USER = "user"
    ADMIN = "admin"


class CatalogStatus(str, enum.Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"