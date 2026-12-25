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
    parser.add_argument("role", choices=["owner"])
    parser.parse_args()
    try:
        data = Registration(display_name=input("Name: "), email=input("Email: "),
                            password=getpass("Password: "))
        await register(data, "operations", owner=True)
        print("Owner account created.")
    except ValidationError:
        raise SystemExit("Check name, email and password length.") from None
    except HTTPException:
        raise SystemExit("An owner already exists or the email is taken.") from None
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(create(), loop_factory=asyncio.SelectorEventLoop)
