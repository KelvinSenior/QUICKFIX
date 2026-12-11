"""The verification workflow: submission by professionals, decisions by administrators."""

from pathlib import Path

import pytest
from django.conf import settings
from django.core import mail

from apps.accounts.tests.factories import AdminFactory, ProfessionalFactory
from apps.core.models import AuditLog
from apps.core.tests.files import image_upload, pdf_upload
from apps.professionals.models import ProfessionalVerification
from apps.services.tests.factories import OfferingFactory, ServiceAreaFactory

pytestmark = pytest.mark.django_db

SUBMIT = "/api/v1/pro/verification/"
QUEUE = "/api/v1/admin/verifications/"


def make_ready(user):
    """Give a professional a complete profile, one service and one area."""
    profile = user.professional_profile
    profile.photo.save("p.jpg", image_upload(), save=False)
    profile.headline = "Electrician in Accra"
    profile.bio = "Nine years of wiring, fault finding and lighting work across Accra."
    profile.base_locality = "Osu"
    profile.base_region = "greater_accra"
    profile.save()
    OfferingFactory(professional=profile)
    ServiceAreaFactory(professional=profile)
    return profile


def submission(**overrides):
    data = {
        "id_type": "ghana_card",
        "id_number": "gha-123456789-0",
        "id_front": pdf_upload(),
        "selfie": image_upload("selfie.jpg"),
    }
    data.update(overrides)
    return {k: v for k, v in data.items() if v is not None}


@pytest.fixture
def ready_pro():
    user = ProfessionalFactory()
    make_ready(user)
    return user


@pytest.fixture
def pending(auth_client, ready_pro):
    response = auth_client(ready_pro).post(SUBMIT, submission(), format="multipart")
    assert response.status_code == 201, response.json()
    return ProfessionalVerification.objects.get(professional__user=ready_pro)


# ------------------------------------------------------------------- submission
def test_incomplete_profiles_cannot_submit(auth_client, professional):
    response = auth_client(professional).post(SUBMIT, submission(), format="multipart")
    assert response.status_code == 400
    assert response.json()["code"] == "profile_incomplete"


def test_submission_masks_the_id_number_and_stores_documents_privately(auth_client, ready_pro):
    response = auth_client(ready_pro).post(SUBMIT, submission(), format="multipart")

    assert response.status_code == 201, response.json()
    body = response.json()
    assert body["status"] == "pending"
    assert body["id_number"].endswith("89-0") and "123456" not in body["id_number"]
    assert {d["kind"] for d in body["documents"]} == {"id_front", "selfie"}
    assert "url" not in str(body)

    ready_pro.professional_profile.refresh_from_db()
    assert ready_pro.professional_profile.verification_status == "submitted"

    verification = ProfessionalVerification.objects.get()
    assert verification.id_number == "GHA-123456789-0"  # normalised
    for document in verification.documents.all():
        path = Path(document.file.path).resolve()
        assert path.is_relative_to(Path(settings.PRIVATE_MEDIA_ROOT).resolve())
        assert not path.is_relative_to(Path(settings.MEDIA_ROOT).resolve())
        with pytest.raises(ValueError):
            document.file.url  # noqa: B018 - private files must never get a public URL


@pytest.mark.parametrize("number", ["12345", "GHA-12345-0", "GHA-1234567890-12"])
def test_ghana_card_numbers_must_match_the_format(auth_client, ready_pro, number):
    response = auth_client(ready_pro).post(SUBMIT, submission(id_number=number), format="multipart")
    assert response.status_code == 400
    assert "id_number" in response.json()["errors"]


def test_selfie_is_required(auth_client, ready_pro):
    response = auth_client(ready_pro).post(SUBMIT, submission(selfie=None), format="multipart")
    assert response.status_code == 400
    assert "selfie" in response.json()["errors"]


def test_cannot_resubmit_while_pending(auth_client, ready_pro, pending):
    response = auth_client(ready_pro).post(SUBMIT, submission(), format="multipart")
    assert response.status_code == 409


# ------------------------------------------------------------------------ review
def test_only_admins_can_see_the_queue(auth_client, ready_pro, customer, pending):
    assert auth_client(ready_pro).get(QUEUE).status_code == 403
    assert auth_client(customer).get(QUEUE).status_code == 403
    assert auth_client(ready_pro).post(f"{QUEUE}{pending.id}/approve/").status_code == 403


def test_admin_sees_full_details_and_can_open_documents(auth_client, pending):
    client = auth_client(AdminFactory())

    listing = client.get(f"{QUEUE}?status=pending").json()
    assert listing["count"] == 1

    detail = client.get(f"{QUEUE}{pending.id}/").json()
    assert detail["id_number"] == "GHA-123456789-0"
    assert detail["profile"]["headline"] == "Electrician in Accra"

    document = next(d for d in detail["documents"] if d["kind"] == "id_front")
    response = client.get(document["url"])  # reverse() gives the full /api/v1/... path
    assert response.status_code == 200
    assert response["Content-Type"] == "application/pdf"
    assert response["Cache-Control"] == "private, no-store"
    assert b"".join(response.streaming_content).startswith(b"%PDF-")


def test_documents_are_not_reachable_by_professionals(auth_client, ready_pro, pending):
    document = pending.documents.first()
    url = f"{QUEUE}{pending.id}/documents/{document.id}/"
    assert auth_client(ready_pro).get(url).status_code == 403


def test_approval_publishes_the_profile_and_is_audited(
    auth_client, api_client, ready_pro, pending, django_capture_on_commit_callbacks
):
    admin = AdminFactory()
    with django_capture_on_commit_callbacks(execute=True):
        response = auth_client(admin).post(f"{QUEUE}{pending.id}/approve/")

    assert response.status_code == 200
    profile = ready_pro.professional_profile
    profile.refresh_from_db()
    assert profile.verification_status == "approved"
    assert profile.verified_at is not None

    entry = AuditLog.objects.get(action="professional.verification_approved")
    assert entry.actor == admin
    assert entry.target_id == str(profile.pk)

    assert len(mail.outbox) == 1
    assert "verified" in mail.outbox[0].subject

    api_client.force_authenticate(None)
    assert api_client.get(f"/api/v1/professionals/{profile.slug}/").status_code == 200


def test_a_submission_can_only_be_decided_once(auth_client, pending):
    client = auth_client(AdminFactory())
    assert client.post(f"{QUEUE}{pending.id}/approve/").status_code == 200
    assert (
        client.post(
            f"{QUEUE}{pending.id}/reject/", {"reason": "Changed my mind about this."}
        ).status_code
        == 409
    )


def test_rejection_needs_a_reason_and_allows_resubmission(
    auth_client, ready_pro, pending, django_capture_on_commit_callbacks
):
    admin_client = auth_client(AdminFactory())
    assert (
        admin_client.post(f"{QUEUE}{pending.id}/reject/", {"reason": "blurry"}).status_code == 400
    )

    reason = "The ID photo is blurry. Please upload a clearer picture of the front."
    with django_capture_on_commit_callbacks(execute=True):
        response = admin_client.post(f"{QUEUE}{pending.id}/reject/", {"reason": reason})
    assert response.status_code == 200
    assert reason in mail.outbox[0].body

    pro_client = auth_client(ready_pro)
    latest = pro_client.get(SUBMIT).json()
    assert latest["status"] == "rejected" and latest["rejection_reason"] == reason

    resubmitted = pro_client.post(SUBMIT, submission(), format="multipart")
    assert resubmitted.status_code == 201
    assert ProfessionalVerification.objects.filter(professional__user=ready_pro).count() == 2
