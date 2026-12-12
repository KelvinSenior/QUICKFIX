"""
Service discovery: search, filters, distance and sorting over public offerings.

Text search combines PostgreSQL full-text search (stemmed, weighted: service and title
first, then category, professional and skills, then descriptions) with trigram word
similarity, so "plumbr" or "electrician" still find "Plumbing" and "Electrical".

Vectors are computed per query. That is fine at launch scale; when the catalogue grows,
store a generated tsvector with a GIN index (see docs/ARCHITECTURE.md).
"""

from dataclasses import dataclass
from decimal import Decimal

from django.contrib.postgres.search import (
    SearchQuery,
    SearchRank,
    SearchVector,
    TrigramWordSimilarity,
)
from django.db.models import CharField, Exists, F, Func, OuterRef, Q, QuerySet, Subquery, Value
from django.db.models.functions import Greatest

from apps.locations.geo import distance_km_expression
from apps.professionals.models import ServiceArea

from .models import ProfessionalService
from .selectors import public_offerings

SORTS = ("relevance", "distance", "rating", "price_low", "price_high", "newest")
FUZZY_THRESHOLD = 0.45
CONFIG = "english"


@dataclass(frozen=True)
class SearchParams:
    q: str = ""
    category: str = ""
    service: str = ""
    region: str = ""
    locality: str = ""
    min_price: Decimal | None = None
    max_price: Decimal | None = None
    pricing_model: str = ""
    min_rating: Decimal | None = None
    accepting_only: bool = False
    lat: float | None = None
    lng: float | None = None
    sort: str = ""

    @property
    def located(self) -> bool:
        return self.lat is not None and self.lng is not None


def _skills_text() -> Func:
    return Func(
        F("professional__skills"),
        Value(" "),
        function="array_to_string",
        output_field=CharField(),
    )


def _text_search(qs: QuerySet, text: str) -> QuerySet:
    """
    Full-text match requires every meaningful word ("fix my fridge" needs fix AND fridge).
    Single-word queries also get a typo-tolerant trigram fallback on service, category and
    professional names ("plumbr" -> Plumbing). Multi-word queries don't: a phrase partly
    resembling a name would otherwise turn the AND back into an OR.
    """
    vector = (
        SearchVector("service__name", "title", weight="A", config=CONFIG)
        + SearchVector("service__category__name", weight="B", config=CONFIG)
        + SearchVector(
            "professional__display_name",
            "professional__headline",
            "professional__base_locality",
            weight="B",
            config=CONFIG,
        )
        + SearchVector(_skills_text(), weight="B", config=CONFIG)
        + SearchVector("description", "professional__bio", weight="C", config=CONFIG)
    )
    query = SearchQuery(text, search_type="websearch", config=CONFIG)
    similarity = Greatest(
        TrigramWordSimilarity(text, "service__name"),
        TrigramWordSimilarity(text, "service__category__name"),
        TrigramWordSimilarity(text, "professional__display_name"),
    )
    match = Q(document=query)
    if len(text.split()) == 1:
        match |= Q(similarity__gte=FUZZY_THRESHOLD)
    return qs.annotate(
        document=vector, rank=SearchRank(vector, query), similarity=similarity
    ).filter(match)


def _ordering(params: SearchParams) -> list:
    sort = params.sort if params.sort in SORTS else ""
    if sort == "distance" and not params.located:
        sort = ""
    if not sort:
        sort = "relevance" if params.q else ("distance" if params.located else "rating")
    rating = [F("professional__rating_average").desc(), F("professional__rating_count").desc()]
    by_sort = {
        "relevance": [F("rank").desc(), F("similarity").desc(), *rating] if params.q else rating,
        "distance": [F("distance_km").asc(nulls_last=True), *rating],
        "rating": rating,
        "price_low": [F("price").asc(nulls_last=True), *rating],
        "price_high": [F("price").desc(nulls_last=True), *rating],
        "newest": [F("created_at").desc()],
    }
    return [*by_sort[sort], "id"]  # id last keeps pagination stable


def search_offerings(params: SearchParams) -> QuerySet[ProfessionalService]:
    qs = public_offerings()
    areas = ServiceArea.objects.filter(professional=OuterRef("professional"))

    if params.category:
        qs = qs.filter(service__category__slug=params.category)
    if params.service:
        qs = qs.filter(service__slug=params.service)
    if params.pricing_model:
        qs = qs.filter(pricing_model=params.pricing_model)
    # Price filters only match listed prices; quote-only offerings have none.
    if params.min_price is not None:
        qs = qs.filter(price__gte=params.min_price)
    if params.max_price is not None:
        qs = qs.filter(price__lte=params.max_price)
    if params.min_rating is not None:
        qs = qs.filter(professional__rating_average__gte=params.min_rating)
    if params.accepting_only:
        qs = qs.filter(professional__is_accepting_bookings=True)
    # Exists() rather than joins, so a professional with several matching areas isn't
    # listed several times.
    if params.region:
        qs = qs.filter(
            Exists(areas.filter(region=params.region)) | Q(professional__base_region=params.region)
        )
    if params.locality:
        qs = qs.filter(
            Exists(areas.filter(locality__icontains=params.locality))
            | Q(professional__base_locality__icontains=params.locality)
        )
    if params.located:
        located = areas.exclude(latitude=None).annotate(
            distance=distance_km_expression(params.lat, params.lng)
        )
        # The professional travels to the customer: keep those whose area covers the point.
        qs = qs.filter(Exists(located.filter(distance__lte=F("radius_km")))).annotate(
            distance_km=Subquery(located.order_by("distance").values("distance")[:1])
        )
    if params.q:
        qs = _text_search(qs, params.q)
    return qs.order_by(*_ordering(params))
