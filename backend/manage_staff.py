import argparse
import asyncio
from getpass import getpass

from fastapi import HTTPException
from pydantic import ValidationError

from core.database import engine
from schemas.auth import Registration
from services.auth import register


async def create():
    parser = argparse.ArgumentParser()
    parser.add_argument("role", choices=["volunteer", "operations"])
    args = parser.parse_args()
    try:
        data = Registration(display_name=input("Name: "), email=input("Email: "),
                            password=getpass("Password: "))
        await register(data, args.role)
        print("Staff account created.")
    except ValidationError:
        raise SystemExit("Check name, email and password length.") from None
    except HTTPException as error:
        raise SystemExit(error.detail) from None
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(create(), loop_factory=asyncio.SelectorEventLoop)
