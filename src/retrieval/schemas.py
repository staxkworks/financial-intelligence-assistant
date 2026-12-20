from pydantic import BaseModel,Field
from typing import Optional

class SearchQuery(BaseModel):
    user_query: str = Field(min_length=3)
    top_k: int = Field(default=5,gt=0,le=20)
    financial_year : Optional[int]=None
    financial_years : Optional[list[str]] = Field(
        default=None,
        min_length=1
    )