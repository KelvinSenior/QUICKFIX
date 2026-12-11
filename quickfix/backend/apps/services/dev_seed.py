"""Development catalogue: the trades and services Quickfix launches with in Ghana."""

from django.utils.text import slugify

from .models import Service, ServiceCategory

# (name, icon, description, [(service name, default minutes), ...])
CATALOGUE = [
    ("Electrical", "zap", "Wiring, sockets, lighting and electrical fault repair.", [
        ("Wiring and rewiring", 240),
        ("Socket and switch installation", 60),
        ("Electrical fault finding", 90),
        ("Lighting installation", 90),
        ("Ceiling fan installation", 60),
    ]),
    ("Plumbing", "droplets", "Leaks, fittings, water storage and drainage.", [
        ("Leak repair", 60),
        ("Toilet and sink installation", 120),
        ("Polytank and water pump installation", 180),
        ("Water heater installation", 120),
        ("Drain unblocking", 60),
    ]),
    ("Carpentry", "hammer", "Furniture, doors, cabinets and woodwork.", [
        ("Furniture repair", 90),
        ("Door and window fitting", 120),
        ("Kitchen cabinet installation", 240),
        ("Custom furniture", 240),
    ]),
    ("Painting", "paint-roller", "Interior and exterior painting and finishing.", [
        ("Interior painting", 300),
        ("Exterior painting", 480),
        ("Wallpaper installation", 180),
    ]),
    ("Auto mechanics", "car", "Diagnostics, servicing and repairs at your location.", [
        ("Car diagnostics", 60),
        ("Oil change and servicing", 90),
        ("Brake repair", 120),
        ("Car air-conditioning repair", 120),
    ]),
    ("Cleaning", "sparkles", "Homes, offices and post-construction cleaning.", [
        ("Home deep cleaning", 240),
        ("Office cleaning", 180),
        ("Post-construction cleaning", 360),
        ("Sofa and carpet cleaning", 120),
    ]),
    ("AC & cooling", "air-vent", "Air-conditioner installation, servicing and repair.", [
        ("AC installation", 180),
        ("AC servicing", 60),
        ("AC repair and gas refill", 90),
    ]),
    ("Appliance repair", "washing-machine", "Fridges, washing machines, TVs and cookers.", [
        ("Fridge and freezer repair", 90),
        ("Washing machine repair", 90),
        ("Television repair", 60),
        ("Cooker and oven repair", 90),
    ]),
    ("Handyman", "wrench", "Mounting, assembly and small jobs around the home.", [
        ("TV wall mounting", 60),
        ("Curtain rod installation", 60),
        ("Furniture assembly", 90),
        ("General home repairs", 120),
    ]),
]


def seed_catalogue() -> int:
    created = 0
    for order, (name, icon, description, services) in enumerate(CATALOGUE):
        category, made = ServiceCategory.objects.get_or_create(
            slug=slugify(name),
            defaults={"name": name, "icon": icon, "description": description, "sort_order": order},
        )
        created += made
        for service_order, (service_name, minutes) in enumerate(services):
            _, made = Service.objects.get_or_create(
                slug=slugify(service_name),
                defaults={
                    "category": category,
                    "name": service_name,
                    "default_duration_minutes": minutes,
                    "sort_order": service_order,
                },
            )
            created += made
    return created
