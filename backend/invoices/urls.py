from django.urls import path

from .views import (
    InvoiceDetailView,
    InvoiceListView,
    InvoiceRetryView,
    InvoiceReviewView,
    InvoiceUploadView,
)

urlpatterns = [
    path("", InvoiceListView.as_view(), name="invoice-list"),
    path("upload/", InvoiceUploadView.as_view(), name="invoice-upload"),
    path("<int:pk>/", InvoiceDetailView.as_view(), name="invoice-detail"),
    path("<int:pk>/retry/", InvoiceRetryView.as_view(), name="invoice-retry"),
    path("<int:pk>/review/", InvoiceReviewView.as_view(), name="invoice-review"),
]
