## Security Plan

# Anonymous user creates or changes bookings (POST /bookings, PATCH /bookings/:id)
`currentUser()` requires a valid Bearer JWT AND an existing `Session`; otherwise 401. 
There are two tests that check it: test_08, test_07.
It is implemented.

# Student approves/rejects bookings (privilege escalation) or cancels another student's booking
Server-side role from `Session`; students may only cancel own bookings (403 otherwise). 
There are also two Tests: test_13, test_14
It is implemented.

# Forged, expired, or logged-out token reused
`HS256 signature`, `exp`, `jti` row required. Logging out deletes the row. 
Test_07 checks it.
It is implemented.

# Other users' logins and booking reasons leak through GET /bookings 
`userLogin`/`requestReason` returned only to staff or the owner. 
Test_12 checks it.
It is implemented.