"""
Development professionals in different states of onboarding, so every screen has data:
approved pros with full profiles, one still onboarding, one waiting for review.
Only used by the seed_dev command (DEBUG only).
"""

import io
import zlib
from datetime import timedelta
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
    "nana.agyeman@example.com": dict(
        first="Nana",
        last="Agyeman",
        phone="+233244000106",
        business="Agyeman Woodworks",
        headline="Furniture maker and carpenter, 12 years",
        bio=(
            "Doors, windows, wardrobes and made-to-measure furniture in hardwood. I visit, "
            "measure and quote, then build in my Achimota workshop."
        ),
        years=12,
        skills=["Hardwood furniture", "Door fitting", "Wardrobes", "Repairs"],
        locality="Achimota",
        region="greater_accra",
        colour="#b45309",
        areas=[("Achimota", "greater_accra", 15), ("Dansoman", "greater_accra", 10)],
        offerings=[
            ("furniture-repair", "fixed", "250.00", 90),
            ("door-and-window-fitting", "fixed", "350.00", 120),
            ("custom-furniture", "quote", None, 240),
        ],
        state="approved",
        rating="4.85",
        reviews=63,
        jobs=118,
    ),
    "abena.ofori@example.com": dict(
        first="Abena",
        last="Ofori",
        phone="+233244000107",
        business="Fresh & Clean Ghana",
        headline="Reliable home and office cleaning teams",
        bio=(
            "Vetted, uniformed cleaners for homes and small offices. Weekly, monthly or "
            "one-off deep cleans, with our own equipment."
        ),
        years=8,
        skills=["Deep cleaning", "Office cleaning", "Upholstery"],
        locality="Dansoman",
        region="greater_accra",
        colour="#0f766e",
        areas=[("Dansoman", "greater_accra", 12), ("Kasoa", "central", 10)],
        offerings=[
            ("home-deep-cleaning", "fixed", "300.00", 240),
            ("office-cleaning", "hourly", "80.00", 180),
            ("sofa-and-carpet-cleaning", "fixed", "220.00", 120),
        ],
        state="approved",
        rating="4.60",
        reviews=41,
        jobs=77,
    ),
    "kojo.bonsu@example.com": dict(
        first="Kojo",
        last="Bonsu",
        phone="+233244000108",
        business="Bonsu Auto Care",
        headline="Mobile mechanic in Takoradi",
        bio=(
            "I come to you for diagnostics, servicing and brake work on most makes. "
            "Genuine parts and a clear quote before any repair."
        ),
        years=10,
        skills=["Diagnostics", "Servicing", "Brakes", "Toyota", "Hyundai"],
        locality="Takoradi",
        region="western",
        colour="#334155",
        areas=[("Takoradi", "western", 15)],
        offerings=[
            ("car-diagnostics", "fixed", "150.00", 60),
            ("oil-change-and-servicing", "fixed", "280.00", 90),
            ("brake-repair", "quote", None, 120),
        ],
        state="approved",
        rating="4.75",
        reviews=38,
        jobs=65,
    ),
    "selorm.kpodo@example.com": dict(
        first="Selorm",
        last="Kpodo",
        phone="+233244000109",
        business="Kpodo Appliance Repairs",
        headline="Fridges, washing machines and TVs repaired in Ho",
        bio=(
            "Repairs for all major brands. Most fridge and washing machine faults fixed on "
            "the first visit; I carry common spare parts."
        ),
        years=6,
        skills=["Refrigeration", "Washing machines", "TV repair"],
        locality="Ho",
        region="volta",
        colour="#7c3aed",
        areas=[("Ho", "volta", 20)],
        offerings=[
            ("fridge-and-freezer-repair", "hourly", "90.00", 90),
            ("washing-machine-repair", "hourly", "90.00", 90),
            ("television-repair", "fixed", "120.00", 60),
        ],
        state="approved",
        rating="4.50",
        reviews=22,
        jobs=40,
    ),
    "fiifi.quansah@example.com": dict(
        first="Fiifi",
        last="Quansah",
        phone="+233244000110",
        business="HandyFix by Fiifi",
        headline="Handyman for the small jobs that pile up",
        bio=(
            "TV mounting, curtain rails, flat-pack assembly and general repairs around "
            "the home. Tidy, punctual and fully equipped."
        ),
        years=4,
        skills=["TV mounting", "Assembly", "Drilling", "Small repairs"],
        locality="Labone",
        region="greater_accra",
        colour="#be185d",
        areas=[("Labone", "greater_accra", 8), ("Cantonments", "greater_accra", 8)],
        offerings=[
            ("tv-wall-mounting", "fixed", "180.00", 60),
            ("curtain-rod-installation", "fixed", "120.00", 60),
            ("furniture-assembly", "hourly", "70.00", 90),
            ("general-home-repairs", "hourly", "75.00", 120),
        ],
        state="approved",
        rating="0",
        reviews=0,
        jobs=0,
    ),
    # akosua.adjei@example.com stays a fresh "draft" account to exercise onboarding.
}

FEATURED = {"kofi.djan@example.com", "kwabena.asare@example.com", "nana.agyeman@example.com"}

# Approximate coordinates for seeded localities, so distance search works in development
# without a Maps key. Real areas are geocoded by the geocode_service_area task.
LOCALITY_COORDS = {
    "East Legon": (5.6352, -0.1612),
    "Madina": (5.6833, -0.1667),
    "Osu": (5.5560, -0.1820),
    "Bantama": (6.7020, -1.6330),
    "Adum": (6.6930, -1.6240),
    "Asokwa": (6.6600, -1.6100),
    "Spintex": (5.6430, -0.1080),
    "Tema": (5.6698, -0.0166),
    "Tema Community 11": (5.6640, -0.0190),
    "Achimota": (5.6110, -0.2290),
    "Dansoman": (5.5500, -0.2650),
    "Kasoa": (5.5340, -0.4170),
    "Takoradi": (4.8980, -1.7600),
    "Ho": (6.6008, 0.4713),
    "Labone": (5.5650, -0.1700),
    "Cantonments": (5.5800, -0.1700),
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
    _apply_locations_and_features()
    return seeded


def _apply_locations_and_features() -> None:
    """Idempotent touch-ups that also apply to profiles seeded by earlier versions."""
    for area in ServiceArea.objects.filter(latitude__isnull=True, locality__in=LOCALITY_COORDS):
        area.latitude, area.longitude = LOCALITY_COORDS[area.locality]
        area.save(update_fields=["latitude", "longitude"])
    ProfessionalProfile.objects.filter(
        user__email__in=FEATURED, featured_until__isnull=True
    ).update(featured_until=timezone.now() + timedelta(days=90))
