## Required software
Node.js
Python 3.12

##Configuration steps
in the root folder of the project, run:

```bash
pip install -r sdu-booking-backend/requirements.txt
npm install --prefix sdu-booking-webapp
cp sdu-booking-webapp/.env.example sdu-booking-webapp/.env
```

or in the separate command lines, 
where you are on sdu-booking-backend:
```bash
pip install -r requirements.txt
```
and where you are on sdu-booking-webapp:
```bash
npm install
cp .env.example .env
```
if cp command doesn't work, use `copy .env.example .env`

## Database setup
Database setup was automated using sdu-booking-backend/booking_backend/management/commands/seed.py
You don't have to run anything.

## Test command

in the root folder of the project, run:

```bash
python sdu-booking-backend/manage.py test
npm test --prefix sdu-booking-webapp
```

or in the separate command lines, 
where you are on sdu-booking-backend:
```bash
python manage.py test
```
and where you are on sdu-booking-webapp:
```bash
npm test
```

## Start command
Open two separate command lines/terminals, IT'S IMPORTANT!

for sdu-booking-backend:
```bash
python manage.py runserver
```
this will serve on http://localhost:8000/api or http://127.0.0.1:8000/api

for sdu-booking-webapp:
```bash
npm run dev
```
this will appear on http://localhost:5173/
THIS IS THE WEB-SITE ITSELF.

## Deployment Diagram
[Diagram](diagrams/DeploymentDiagram.png)