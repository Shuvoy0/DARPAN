from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class Questionnaire(BaseModel):
    model_config = ConfigDict(extra="forbid")

    location: Literal["Face or neck", "Arms or hands", "Chest or back", "Legs or feet", "Multiple areas", "Other"] | None = None
    appearance: Literal["Raised bumps", "Flat patches", "Dry or flaky patches", "Fluid-filled bumps", "Raised welts", "Something else"] | None = None
    sensations: list[Literal["Itchy", "Painful or tender", "Burning or stinging", "No discomfort"]] = Field(default_factory=list, max_length=4)
    change: Literal["Stayed about the same", "Spread or grown", "Improved", "Comes and goes"] | None = None
    trigger: Literal["Possible insect bite", "New product or material", "Sweating or exercise", "Nothing I noticed", "Something else"] | None = None

    @model_validator(mode="after")
    def validate_sensations(self):
        if len(set(self.sensations)) != len(self.sensations):
            raise ValueError("Duplicate sensations")
        if "No discomfort" in self.sensations and len(self.sensations) > 1:
            raise ValueError("Conflicting sensations")
        return self
