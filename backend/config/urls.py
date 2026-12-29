from django.contrib import admin
from django.urls import path, include
from invoices.views import InvoiceFileView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),
    path("api/invoices/", include("invoices.urls")),
    # Uploaded files are only served to the user who uploaded them.
    path("media/<path:path>", InvoiceFileView.as_view(), name="invoice-file"),
]

