from django.db import models


class Region(models.TextChoices):
    """Ghana's 16 administrative regions."""

    AHAFO = "ahafo", "Ahafo"
    ASHANTI = "ashanti", "Ashanti"
    BONO = "bono", "Bono"
    BONO_EAST = "bono_east", "Bono East"
    CENTRAL = "central", "Central"
    EASTERN = "eastern", "Eastern"
    GREATER_ACCRA = "greater_accra", "Greater Accra"
    NORTH_EAST = "north_east", "North East"
    NORTHERN = "northern", "Northern"
    OTI = "oti", "Oti"
    SAVANNAH = "savannah", "Savannah"
    UPPER_EAST = "upper_east", "Upper East"
    UPPER_WEST = "upper_west", "Upper West"
    VOLTA = "volta", "Volta"
    WESTERN = "western", "Western"
    WESTERN_NORTH = "western_north", "Western North"


# Regional capitals (approximate centres), used to place a customer in a region from
# their device location when no finer data is available.
REGION_CENTRES: dict[str, tuple[float, float]] = {
    Region.AHAFO: (6.8036, -2.5172),  # Goaso
    Region.ASHANTI: (6.6885, -1.6244),  # Kumasi
    Region.BONO: (7.3349, -2.3123),  # Sunyani
    Region.BONO_EAST: (7.5862, -1.9381),  # Techiman
    Region.CENTRAL: (5.1053, -1.2466),  # Cape Coast
    Region.EASTERN: (6.0941, -0.2591),  # Koforidua
    Region.GREATER_ACCRA: (5.6037, -0.1870),  # Accra
    Region.NORTH_EAST: (10.5273, -0.3698),  # Nalerigu
    Region.NORTHERN: (9.4008, -0.8393),  # Tamale
    Region.OTI: (8.0703, 0.1790),  # Dambai
    Region.SAVANNAH: (9.0833, -1.8167),  # Damongo
    Region.UPPER_EAST: (10.7856, -0.8514),  # Bolgatanga
    Region.UPPER_WEST: (10.0601, -2.5099),  # Wa
    Region.VOLTA: (6.6008, 0.4713),  # Ho
    Region.WESTERN: (4.9340, -1.7137),  # Sekondi-Takoradi
    Region.WESTERN_NORTH: (6.2058, -2.4895),  # Sefwi Wiawso
}
