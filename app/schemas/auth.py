from pydantic import BaseModel


class LoginRequestS(BaseModel):
    email: str
    password: str

class RegisterRequestS(LoginRequestS):
    username: str

class TokenResponseS(BaseModel):
    access_token: str
    token_type: str = 'bearer'

