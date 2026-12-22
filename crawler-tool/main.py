from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from parser import ProductUnavailableError, parse_product


app = FastAPI(title="Web Oder Trung Crawler")


class ParseRequest(BaseModel):
    url: str = Field(min_length=1, max_length=2048)
    category: str | None = None


@app.post("/parse-url")
def parse_url(request: ParseRequest) -> dict:
    try:
        return parse_product(request.url, request.category)
    except ProductUnavailableError as error:
        raise HTTPException(status_code=502, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
