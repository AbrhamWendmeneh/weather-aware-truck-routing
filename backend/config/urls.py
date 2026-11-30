from django.urls import path

from routing import views

urlpatterns = [
    path("api/v1/locations/", views.locations),
    path("api/v1/route-analyses/", views.route_analyses),
]
handler404 = "routing.errors.not_found"
handler500 = "routing.errors.server_error"
