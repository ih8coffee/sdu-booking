from django.urls import path
from . import views

urlpatterns = [
    path("rooms", views.rooms),
    path("rooms/<int:room_id>", views.roomDetail),
    path("rooms/<int:room_id>/slots", views.roomSlots),
    path("bookings", views.bookings),
    path("bookings/<int:booking_id>", views.bookingDetail),
    path("login", views.login),
    path("logout", views.logout),
]