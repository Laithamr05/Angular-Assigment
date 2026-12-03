"""Small AI service: suggests a product category from its name.

LangChain builds and runs the prompt; Langfuse records every call (input,
output, latency, tokens) so you can inspect it in the Langfuse dashboard.

Settings come from ai-service/.env:
    AI_MODEL=anthropic:claude-haiku-5-5   (or e.g. openai:gpt-4o-mini)
    ANTHROPIC_API_KEY=...                 (or OPENAI_API_KEY=...)
    LANGFUSE_PUBLIC_KEY=pk-lf-...
    LANGFUSE_SECRET_KEY=sk-lf-...
    LANGFUSE_BASE_URL=https://cloud.langfuse.com
"""

import logging
import os
from contextlib import asynccontextmanager

from dotenv import load_dotenv

# Load .env before creating the model or the Langfuse client: both read their keys from the environment.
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
    # Langfuse sends traces in the background; send whatever is left before the server stops.
    get_client().flush()


app = FastAPI(lifespan=lifespan)
logger = logging.getLogger("uvicorn.error")

# 1. The prompt: a template with two placeholders filled in per request.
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

# 2. The model. init_chat_model picks the provider from the "provider:model" string.
model = init_chat_model(os.getenv("AI_MODEL", "anthropic:claude-haiku-5-5"), temperature=0)

# 3. The chain: prompt -> model -> plain text.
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
            # The Langfuse handler traces this run; the run name is what you see in the dashboard.
            config={"callbacks": [CallbackHandler()], "run_name": "suggest-category"},
        )
    except Exception as error:
        # Print the real cause (bad API key, wrong model name...) in the terminal running uvicorn.
        logger.exception("Category suggestion failed")
        raise HTTPException(status_code=502, detail="The AI model did not respond.") from error

    # Models sometimes add punctuation or change case, so match the answer back to the real list.
    cleaned = answer.strip().strip(".\"'").lower()
    for category in request.categories:
        if category.lower() == cleaned:
            return SuggestCategoryResponse(category=category)

    raise HTTPException(status_code=502, detail="The AI model gave an unknown category.")
