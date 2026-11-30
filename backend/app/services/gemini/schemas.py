"""Schemas for the Gemini integration.

GeminiPayload is what we ask the model to return (kept simple for the API's schema support).
AnalysisResult is the stable, validated structure stored in the DB and returned to the frontend.
Nothing here asks for a diagnosis, a numeric confidence, lesion depth or severity."""
from datetime import datetime

from pydantic import BaseModel, Field


class GPossibleCondition(BaseModel):
    name: str = Field(description="A tentative visual category, not a diagnosis")
    supporting_observations: list[str] = Field(default_factory=list)
    uncertainty: str = Field(default="", description="Why this is uncertain")


class GRegion(BaseModel):
    x: float
    y: float
    width: float
    height: float
    description: str = ""


class GeminiPayload(BaseModel):
    inconclusive: bool = False
    image_quality: str = Field(description="One of: good, acceptable, poor, unclear")
    image_quality_notes: list[str] = Field(default_factory=list)
    image_description: str
    visible_features: list[str] = Field(default_factory=list)
    possible_conditions: list[GPossibleCondition] = Field(default_factory=list)
    alternative_explanations: list[str] = Field(default_factory=list)
    symptoms_information: str | None = None
    recommendations: list[str] = Field(default_factory=list)
    limitations: list[str] = Field(default_factory=list)
    affected_region: GRegion | None = None


class ImageQualityOut(BaseModel):
    overall: str
    notes: list[str] = []


class ConditionOut(BaseModel):
    name: str
    supporting_observations: list[str] = []
    uncertainty: str = ""


class RegionOut(BaseModel):
    x: float
    y: float
    width: float
    height: float
    description: str = ""


class AnalysisResult(BaseModel):
    inconclusive: bool
    image_quality: ImageQualityOut
    image_description: str
    visible_features: list[str]
    possible_conditions: list[ConditionOut]
    alternative_explanations: list[str]
    symptoms_information: str | None
    recommendations: list[str]
    limitations: list[str]
    disclaimer: str
    affected_region: RegionOut | None = None  # only if returned AND valid; never invented
    severity_assessment: None = None  # intentionally unavailable
    confidence_information: None = None  # intentionally unavailable
    provider: str
    model_version: str
    created_at: datetime
