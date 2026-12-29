from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.urls import re_path
from django.views.static import serve

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/invoices/", include("invoices.urls")),
]

# The frontend previews uploaded files, also when DEBUG is off. Like the rest
# of the API, these files are not protected by a login.
urlpatterns += [
    re_path(r"^media/(?P<path>.*)$", serve, {"document_root": settings.MEDIA_ROOT}),
]
