from django.contrib.auth.models import User
from django.core.management.base import BaseCommand, CommandError

from invoices.models import Invoice


class Command(BaseCommand):
    help = "Give invoices uploaded before accounts existed to one user."

    def add_arguments(self, parser):
        parser.add_argument("email")

    def handle(self, *args, email, **options):
        user = User.objects.filter(username=email.strip().lower()).first()
        if user is None:
            raise CommandError("No account with that email. Sign up first.")
        count = Invoice.objects.filter(uploaded_by=None).update(uploaded_by=user)
        self.stdout.write(f"Assigned {count} invoice(s).")
