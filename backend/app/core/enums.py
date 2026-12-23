import enum


class MediaType(str, enum.Enum):
    MOVIE = "movie"
    SERIES = "series"


class WatchingStatus(str, enum.Enum):
    PLANNED = "planned"
    WATCHED = "watched"