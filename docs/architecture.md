#Architecture structure
The architecture structure is still Layered modular monolith.
Front-end(sdu-booking-webapp), a singular application - communicates with backend(sdu-booking-backend), which is also a singular application by REST API

Front-end is responsible for appearance of the application, fetches all data from the backend

Backend is responsible for storing data in the database, containing important information, handling bookings, login, logout.

## Components
Login/Logout
Rooms
Bookings
Requests
Staff

## Diagram
[Diagram](diagrams/ArchitectureDiagram.png)

## What changed in architecture from Milestone 3

Bookings moved from browser's localStorage to the database. Booking and status changes go through `POST /api/bookings` and `PATCH /api/bookings/{id}`. The frontend stores nothing about bookings. Browser-only bookings were not shared between users, which meant two people could book the same slot. Requirement: a slot can have at most one active booking.

Authentication. Signed JWT plus a server-side Session table. Now Logout and role decisions must be enforced by the server and not trusted from the token alone. Security; requirement: students cannot approve bookings.

Transactional booking creation `transaction.atomic()` with `select_for_update()`, then a 409 if an active booking exists. Two users submitting the same slot at once must not both succeed. The only problem is that for it to work as best as possible, SQLite has to change to PostgreSQL.