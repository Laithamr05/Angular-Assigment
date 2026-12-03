import logging
import os
from contextlib import asynccontextmanager

from dotenv import load_dotenv

load_dotenv()

from fastapi import FastAPI, HTTPException
from langchain.chat_models import init_chat_model
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langfuse import get_client
from langfuse.langchain import CallbackHandler
from pydantic import BaseModel, Field


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    get_client().flush()


app = FastAPI(lifespan=lifespan)
logger = logging.getLogger("uvicorn.error")

prompt = ChatPromptTemplate.from_messages(
    [
        (
            "system",
            "You sort products into categories for an online shop. "
            "Reply with exactly one category from this list and nothing else: {categories}",
        ),
        ("human", "Product name: {name}"),
    ]
)

model = init_chat_model(os.getenv("AI_MODEL", "anthropic:claude-haiku-5-5"))

chain = prompt | model | StrOutputParser()


class SuggestCategoryRequest(BaseModel):
    name: str = Field(min_length=2, max_length=255)
    categories: list[str] = Field(min_length=1, max_length=50)


class SuggestCategoryResponse(BaseModel):
    category: str


@app.post("/ai/suggest-category")
def suggest_category(request: SuggestCategoryRequest) -> SuggestCategoryResponse:
    try:
        answer = chain.invoke(
            {"name": request.name.strip(), "categories": ", ".join(request.categories)},
            config={"callbacks": [CallbackHandler()], "run_name": "suggest-category"},
        )
    except Exception as error:
        logger.exception("Category suggestion failed")
        raise HTTPException(status_code=502, detail="The AI model did not respond.") from error

    cleaned = answer.strip().strip(".\"'").lower()
    for category in request.categories:
        if category.lower() == cleaned:
            return SuggestCategoryResponse(category=category)

    raise HTTPException(status_code=502, detail="The AI model gave an unknown category.")
