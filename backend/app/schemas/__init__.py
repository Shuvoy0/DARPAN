import re
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


def check_password(v: str) -> str:
    if len(v) < 10 or not re.search(r"[A-Za-z]", v) or not re.search(r"\d", v):
        raise ValueError("Password must be at least 10 characters and include letters and a number.")
    if len(v) > 128:
        raise ValueError("Password is too long.")
    return v


class RegisterIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str
    consent: bool

    _pw = field_validator("password")(check_password)


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(max_length=128)
    remember: bool = False


class TokenIn(BaseModel):
    token: str = Field(min_length=10, max_length=200)


class ForgotIn(BaseModel):
    email: EmailStr


class ResetIn(BaseModel):
    token: str = Field(min_length=10, max_length=200)
    password: str

    _pw = field_validator("password")(check_password)


class ChangePasswordIn(BaseModel):
    current_password: str
    new_password: str

    _pw = field_validator("new_password")(check_password)


class ProfileIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)


class DeleteAccountIn(BaseModel):
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    full_name: str
    email: str
    email_verified: bool
    role: str
    consent_version: str | None
    consent_accepted_at: datetime | None
    created_at: datetime


class CaseIn(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    body_location: str | None = Field(default=None, max_length=120)
    description: str | None = Field(default=None, max_length=2000)


class CasePatch(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=120)
    body_location: str | None = Field(default=None, max_length=120)
    description: str | None = Field(default=None, max_length=2000)
    status: str | None = Field(default=None, pattern="^(active|archived)$")


class AnalysisStart(BaseModel):
    observation_id: str
