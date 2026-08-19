"""Request/response models for authentication."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(default="", max_length=120)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class OtpRequestIn(BaseModel):
    phone: str = Field(min_length=6, max_length=32)


class OtpVerifyIn(BaseModel):
    phone: str = Field(min_length=6, max_length=32)
    code: str = Field(min_length=6, max_length=6)


class OAuthIn(BaseModel):
    """An ID token from Google or Apple, to be verified server-side.

    The credential is never trusted as-is: see services/oauth.py. In demo mode
    it doubles as a handle so repeated sign-ins land on the same account.
    """

    provider: Literal["google", "apple"]
    credential: str = Field(default="", max_length=4096)


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str | None
    phone: str | None
    full_name: str
    is_guest: bool
    oauth_provider: str | None = None
