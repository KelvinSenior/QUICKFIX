"""
Development professionals in different states of onboarding, so every screen has data:
approved pros with full profiles, one still onboarding, one waiting for review.
Only used by the seed_dev command (DEBUG only).
"""

import io
import zlib
from decimal import Decimal

from django.core.files.base import ContentFile
from django.utils import timezone
from PIL import Image, ImageDraw, ImageFont

from apps.accounts import services as account_services
from apps.accounts.models import User
from apps.services.models import ProfessionalService, Service

from . import verification
from .models import DocumentKind, IdType, ProfessionalProfile, ServiceArea, VerificationStatus

# email: (first, last, phone, business, profile fields, areas, offerings, state)
PROFESSIONALS = {
    "kofi.djan@example.com": dict(
        first="Kofi",
        last="Djan",
        phone="+233244000101",
        business="Djan Electricals",
        headline="Certified electrician serving Accra for 9 years",
        bio=(
            "I handle everything from new wiring to tracing tricky faults. Licensed by the "
            "Energy Commission, I work tidily, explain what I find and quote before starting."
        ),
        years=9,
        skills=["House wiring", "Fault finding", "Energy Commission certified", "Lighting"],
        locality="East Legon",
        region="greater_accra",
        colour="#1f57d6",
        areas=[
            ("East Legon", "greater_accra", 10),
            ("Madina", "greater_accra", 8),
            ("Osu", "greater_accra", 12),
        ],
        offerings=[
            ("wiring-and-rewiring", "quote", None, 240),
            ("socket-and-switch-installation", "fixed", "150.00", 60),
            ("electrical-fault-finding", "hourly", "120.00", 90),
            ("lighting-installation", "fixed", "200.00", 90),
        ],
        state="approved",
        rating="4.90",
        reviews=128,
        jobs=214,
    ),
    "yaw.boateng@example.com": dict(
        first="Yaw",
        last="Boateng",
        phone="+233244000102",
        business="Boateng Plumbing Works",
        headline="Plumbing, polytanks and pumps across Kumasi",
        bio=(
            "Fifteen years fixing leaks, fitting bathrooms and installing water storage. I "
            "bring my own tools and fittings, and I stand by my work for 90 days."
        ),
        years=15,
        skills=["Pipe fitting", "Polytank installation", "Water pumps", "Bathrooms"],
        locality="Bantama",
        region="ashanti",
        colour="#0f766e",
        areas=[("Bantama", "ashanti", 10), ("Adum", "ashanti", 8), ("Asokwa", "ashanti", 10)],
        offerings=[
            ("leak-repair", "hourly", "100.00", 60),
            ("polytank-and-water-pump-installation", "fixed", "450.00", 180),
            ("toilet-and-sink-installation", "fixed", "300.00", 120),
            ("drain-unblocking", "fixed", "180.00", 60),
        ],
        state="approved",
        rating="4.80",
        reviews=86,
        jobs=152,
    ),
    "kwabena.asare@example.com": dict(
        first="Kwabena",
        last="Asare",
        phone="+233244000104",
        business="CoolBreeze AC Services",
        headline="Split and standing AC specialist",
        bio=(
            "Installation, servicing and gas refills for all major AC brands. Regular "
            "servicing keeps your unit efficient and your power bills down."
        ),
        years=7,
        skills=["Split AC", "Gas refill", "Servicing", "Installation"],
        locality="Spintex",
        region="greater_accra",
        colour="#7c3aed",
        areas=[("Spintex", "greater_accra", 12), ("Tema", "greater_accra", 15)],
        offerings=[
            ("ac-installation", "fixed", "650.00", 180),
            ("ac-servicing", "fixed", "180.00", 60),
            ("ac-repair-and-gas-refill", "quote", None, 90),
        ],
        state="approved",
        rating="4.70",
        reviews=54,
        jobs=97,
    ),
    "esi.tetteh@example.com": dict(
        first="Esi",
        last="Tetteh",
        phone="+233244000105",
        business="Sparkle Home Cleaning",
        headline="Thorough home and post-construction cleaning",
        bio=(
            "A team of three trained cleaners. We bring eco-friendly products and leave "
            "every room spotless, from weekly cleans to end-of-build clear-ups."
        ),
        years=5,
        skills=["Deep cleaning", "Post-construction", "Eco-friendly products"],
        locality="Community 11",
        region="greater_accra",
        colour="#be185d",
        areas=[("Tema Community 11", "greater_accra", 10)],
        offerings=[
            ("home-deep-cleaning", "fixed", "350.00", 240),
            ("post-construction-cleaning", "quote", None, 360),
        ],
        state="submitted",
        rating="0",
        reviews=0,
        jobs=0,
    ),
    # akosua.adjei@example.com stays a fresh "draft" account to exercise onboarding.
}


def _initials_image(text: str, colour: str, size: int = 480) -> ContentFile:
    image = Image.new("RGB", (size, size), colour)
    draw = ImageDraw.Draw(image)
    font = ImageFont.load_default(size=size // 3)
    draw.text((size / 2, size / 2), text, fill="white", font=font, anchor="mm")
    buffer = io.BytesIO()
    image.save(buffer, format="JPEG", quality=88)
    return ContentFile(buffer.getvalue(), name="seed.jpg")


def _sample_document(label: str) -> ContentFile:
    image = Image.new("RGB", (900, 560), "#e2e8f0")
    draw = ImageDraw.Draw(image)
    draw.rectangle((20, 20, 880, 540), outline="#64748b", width=4)
    draw.text(
        (450, 230),
        "SAMPLE DOCUMENT",
        fill="#334155",
        anchor="mm",
        font=ImageFont.load_default(size=56),
    )
    draw.text(
        (450, 320),
        f"{label} - development data only",
        fill="#475569",
        anchor="mm",
        font=ImageFont.load_default(size=28),
    )
    buffer = io.BytesIO()
    image.save(buffer, format="JPEG", quality=85)
    return ContentFile(buffer.getvalue(), name="sample.jpg")


def _ensure_user(email: str, spec: dict, password: str) -> User:
    user = User.objects.filter(email=email).first()
    if user is None:
        user = account_services.register_professional(
            email=email,
            password=password,
            first_name=spec["first"],
            last_name=spec["last"],
            phone_number=spec["phone"],
            business_name=spec["business"],
        )
    return user


def seed_professionals(password: str) -> int:
    seeded = 0
    for email, spec in PROFESSIONALS.items():
        user = _ensure_user(email, spec, password)
        profile: ProfessionalProfile = user.professional_profile
        if profile.headline:  # already seeded
            continue

        profile.headline = spec["headline"]
        profile.bio = spec["bio"]
        profile.years_experience = spec["years"]
        profile.skills = spec["skills"]
        profile.base_locality = spec["locality"]
        profile.base_region = spec["region"]
        initials = spec["first"][0] + spec["last"][0]
        profile.photo.save("seed.jpg", _initials_image(initials, spec["colour"]), save=False)
        profile.rating_average = Decimal(spec["rating"])
        profile.rating_count = spec["reviews"]
        profile.completed_jobs_count = spec["jobs"]
        profile.save()

        for locality, region, radius in spec["areas"]:
            ServiceArea.objects.get_or_create(
                professional=profile,
                locality=locality,
                region=region,
                defaults={"radius_km": radius},
            )
        for slug, model, price, minutes in spec["offerings"]:
            ProfessionalService.objects.get_or_create(
                professional=profile,
                service=Service.objects.get(slug=slug),
                defaults={
                    "pricing_model": model,
                    "price": Decimal(price) if price else None,
                    "duration_minutes": minutes,
                },
            )

        if spec["state"] in ("approved", "submitted"):
            verification.submit_verification(
                profile=profile,
                id_type=IdType.GHANA_CARD,
                id_number=f"GHA-7{zlib.crc32(email.encode()) % 10**8:08d}-1",
                documents={
                    DocumentKind.ID_FRONT: _sample_document("Ghana Card"),
                    DocumentKind.SELFIE: _sample_document("Selfie with ID"),
                },
            )
        if spec["state"] == "approved":
            # Development shortcut: mark approved directly. Real approvals go through
            # verification.approve_verification, which is audited.
            submission = profile.verifications.get(status="pending")
            submission.status = "approved"
            submission.reviewed_at = timezone.now()
            submission.save()
            profile.verification_status = VerificationStatus.APPROVED
            profile.verified_at = timezone.now()
            profile.save(update_fields=["verification_status", "verified_at"])
        seeded += 1
    return seeded
