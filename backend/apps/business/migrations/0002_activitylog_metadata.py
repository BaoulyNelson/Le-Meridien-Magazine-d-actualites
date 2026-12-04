"""Ajout des champs ip_address et user_agent sur ActivityLog."""
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("business", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="activitylog",
            name="ip_address",
            field=models.GenericIPAddressField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="activitylog",
            name="user_agent",
            field=models.CharField(blank=True, default="", max_length=300),
        ),
    ]
