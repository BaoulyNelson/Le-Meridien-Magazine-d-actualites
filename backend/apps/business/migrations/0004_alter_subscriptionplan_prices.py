# Generated manually to align SubscriptionPlan price fields with HTG bounds

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("business", "0003_adinquiry_jobopening_keyfigure_and_more"),
    ]

    operations = [
        migrations.AlterField(
            model_name="subscriptionplan",
            name="monthly_price",
            field=models.DecimalField(decimal_places=2, max_digits=10),
        ),
        migrations.AlterField(
            model_name="subscriptionplan",
            name="annual_price",
            field=models.DecimalField(decimal_places=2, max_digits=10),
        ),
    ]
