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