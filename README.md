# SDU Booking

> A solution for students and staff looking to book rooms in SDU for self-study/club activities/study groups.

## Main functionality

- Log in as student or staff (JWT, server-side session, logout)
- Browse rooms and their time slots with availability
- Request a booking with a reason.
- See 'My bookings' and cancel your own booking
- Staff 'Manage' page: approve, reject or cancel bookings
- Slot conflicts are refused with 409 and the page refreshes the slot list
- Light/dark theme; offline banner and mock data for read requests when the API is down

## Technologies

- Frontend: React, Vite
- Backend: Python 3.12+, Django, PyJWT, python-decouple, django-cors-headers
- Database: SQLite (file `db.sqlite3`)

## How to run

Open one terminal and run:

```
cd sdu-booking-backend
pip install -r requirements.txt
python manage.py runserver
```

For the next one, BE SURE TO HAVE NODE.JS INSTALLED WITH NPM!!!
And open another terminal and run:

```
cd sdu-booking-webapp
npm install
copy .env.example .env
npm run dev
```

For more detailed deployment, see:
[deployment.md](docs/deployment.md)

## COMMON BUG:
If you see that backend is not responding, while running, you may have selected some text on the terminal with the backend running.
Press CTRL + C to deselect it and django will continue working.

## Automated tests
In the backend directory:  `python manage.py test`
In the frontend directory:  `npm test`

## Architecture documentation

[architecture.md](docs/architecture.md)
[deployment.md](docs/deployment.md)
[observability.md](docs/observability.md)
[security.md](docs/security.md)

[Architecture Diagram](docs/diagrams/ArchitectureDiagram.png)
[Deployment Diagram](docs/diagrams/DeploymentDiagram.png)
[Container Diagram](docs/diagrams/ContainerDiagram.png)
[Context Diagram](docs/diagrams/ContextDiagram.png)

## Meaningful contributions

| Name | Contribution |
|------|--------------|
| Abdrakhpan Dinmukhamed | Backend booking functionality and tests|
| Myrzatayev Nuraly | Session token system and login tests |
| Eralp Sengoz | Frontend UI and logic part |
| Orynbassar Nurpeiis | Milestone 4 documentation |

## Known limitations

Backend logging and metrics are planned, not implemented.

## AI disclaimer
AI assistance was used by Eralp in the frontend to clean up duplicate/redundant files/functions/scripts/stylesheets, and to write tests.