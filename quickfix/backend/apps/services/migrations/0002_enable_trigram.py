from django.contrib.postgres.operations import TrigramExtension
from django.db import migrations


class Migration(migrations.Migration):
    """pg_trgm powers typo-tolerant search (apps/services/search.py)."""

    dependencies = [("services", "0001_initial")]

    operations = [TrigramExtension()]
