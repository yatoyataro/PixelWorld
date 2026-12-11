#!/usr/bin/env python3
"""Password-protect the CV before it ships to public/.

The plain CV lives in references/ (gitignored). This script writes an
AES-256 encrypted copy to public/assets/cv.pdf with neutral metadata,
so the public file is unreadable without the key.

Usage:
  python scripts/protect-cv.py                     # generates a strong key, prints it once
  CV_PASSWORD="..." python scripts/protect-cv.py   # re-locks with a chosen key

Requires: pip install pikepdf
"""

import os
import secrets
import string
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "references", "certifications", "Dwight_Jairo_Pingul_CV.pdf")
DST = os.path.join(ROOT, "public", "assets", "cv.pdf")

try:
    import pikepdf
except ImportError:
    sys.exit("[protect-cv] pikepdf is required: pip install pikepdf")


def main() -> None:
    if not os.path.exists(SRC):
        sys.exit(f"[protect-cv] Missing source CV: {SRC}")

    password = os.environ.get("CV_PASSWORD", "")
    generated = False
    if not password:
        alphabet = string.ascii_letters + string.digits
        password = "".join(secrets.choice(alphabet) for _ in range(20))
        generated = True

    os.makedirs(os.path.dirname(DST), exist_ok=True)
    with pikepdf.open(SRC) as pdf:
        # Neutral metadata: the shipped file carries no real name.
        with pdf.open_metadata() as meta:
            meta["dc:title"] = "Curriculum Vitae"
            meta["dc:creator"] = ["Yato"]
        pdf.save(
            DST,
            encryption=pikepdf.Encryption(user=password, owner=password, R=6),
        )

    # Numeric self-check: the copy must open with the key and refuse without it.
    with pikepdf.open(DST, password=password) as check:
        pages = len(check.pages)
    try:
        pikepdf.open(DST)
        sys.exit("[protect-cv] FAIL: copy opened without a password")
    except pikepdf.PasswordError:
        pass

    print(f"[protect-cv] Wrote {os.path.relpath(DST, ROOT)} ({pages} pages, AES-256)")
    print("[protect-cv] Verified: opens with key, locked without it")
    if generated:
        print("[protect-cv] KEY (shown once — store it in your password manager):")
        print(password)


if __name__ == "__main__":
    main()
