from django.test import TestCase
from .models import Booking, Room, Slot, Session

import uuid

class BookingApiTests(TestCase):

    def setUp(self):
        self.room = Room.objects.create(name = "J102", building = "Main Building", floor = 1, capacity = 143, equipment = ["Projector"], description = "Standard classroom.", bookable = True)


        
    #success
    def test_01_RoomsListReturnsBookableRoom(self):
        response = self.client.get("/api/rooms")
        
        print("\n\n\n")
        
        print("Test 1 Rooms list returns a bookable room:\n")
        
        self.assertEqual(response.status_code, 200)
        print(f"response status code: {response.status_code} and supposed correct status code 200")
        
        data = response.json()
        self.assertEqual(len(data), 1)
        print(f"amount of rooms in the response: {len(data)} and supposed amount 1")
        
        self.assertEqual(data[0]["name"], "J102")
        print(f"name of the room: {data[0]["name"]} and supposed name J102")
        
        self.assertEqual(data[0]["floor"], 1)
        print(f"floor of the room: {data[0]["floor"]} and supposed floor 1")
        
        self.assertEqual(data[0]["capacity"], 143)
        print(f"capacity of the room: {data[0]["capacity"]} and supposed capacity 143")
        
        self.assertEqual(data[0]["equipment"], ["Projector"])
        print(f"equipment of the room: {data[0]["equipment"]} and supposed equipment: ", str(["Projector"]))
        
        

    #failure unkown room
    def test_02_UnknownRoomReturns404(self):
        print("\n\n\n")
        print("Test 2 Unknown room returns 404:\n")
        
        response = self.client.get("/api/rooms/9999")
        self.assertEqual(response.status_code, 404)
        print(f"response status code: {response.status_code} and supposed correct status code 404")
        
        self.assertEqual(response.json(), {"error": "Room not found"})
        print(f"response: {response.json()} and supposed response: ", str({"error": "Room not found"}))

    #success
    def test_03_Login(self):
        print("\n\n\n")
        print("Test 3 Login:\n")
        response = self.client.post("/api/login", {"login": "240107002", "password": "student123","role": "student"})
        data = response.json()
        self.assertEqual(data["result"], 0)
        print("Result is equal to 0 meaning the password and role is correct in a given login")
        self.assertEqual(data["name"],"Student 240107002")
        print("Name is equal to what is expected for given POST request")
    
    #failure for login (username or password)
    def test_04_LoginFailureUsername(self):
        print("\n\n\n")
        print("Test 4 Login failure username:\n")
        response = self.client.post("/api/login", {"login": "240161002", "password": "student123","role": "student"})
        data = response.json()
        self.assertEqual(data["result"], 1)
        print("Result for incorrect username gives 1 meaning it is correctly returning wrong password or username error code")
    
    #failure for login (role)
    def test_05_LoginFailureRole(self):
        print("\n\n\n")
        print("Test 5 Login failure role:\n")
        response = self.client.post("/api/login", {"login": "240107002", "password": "student123","role": "staff"})
        data = response.json()
        self.assertEqual(data["result"], 2)
        print("Result for incorrect role gives 2 meaning it is correctly returning wrong role error code")


class BookingFlowTests(TestCase):
    def setUp(self):
        self.room = Room.objects.create(name = "J102", building = "Main Building", floor = 1, capacity = 30, bookable = True)
        self.slot = Slot.objects.create(id = f"{self.room.id}-1", room = self.room, start = "2026-11-02T09:30:00Z", end = "2026-11-02T10:20:00Z")
        self.student = self.loginAs("240107001", "student123", "student")
        self.other = self.loginAs("240107002", "student123", "student")
        self.staff = self.loginAs("staff01", "staff123", "staff")

    def loginAs(self, login, password, role):
        response = self.client.post("/api/login", {"login": login, "password": password, "role": role})
        return {"HTTP_AUTHORIZATION": "Bearer " + response.json()["token"]}

    def book(self, who, slotId = None):
        return self.client.post("/api/bookings", {"roomId": self.room.id, "slotId": slotId or self.slot.id, "requestReason": "study"}, content_type = "application/json", **who)

    def patch(self, bookingId, status, who):
        return self.client.patch(f"/api/bookings/{bookingId}", {"status": status}, content_type = "application/json", **who)

    def test_06LoginGivesTokenOnlyOnSuccess(self):
        print("\n\n\n")
        print("Test 6 Login gives token only on success:\n")
        ok = self.client.post("/api/login", {"login": "240107001", "password": "student123", "role": "student"}).json()
        bad = self.client.post("/api/login", {"login": "240107001", "password": "nope", "role": "student"}).json()
        self.assertTrue(ok["token"])
        print(f"successful login token: {ok["token"]} and supposed non-empty token")
        self.assertIsNone(bad["token"])
        print(f"failed login token: {bad["token"]} and supposed token None")

    def test_07_LogoutForgetsToken(self):
        print("\n\n\n")
        print("Test 7 Logout forgets the token:\n")
        logoutResult = self.client.post("/api/logout", **self.student).json()
        self.assertEqual(logoutResult, {"Result ": 1})
        print(f"logout response: {logoutResult} and supposed response: ", str({"Result ": 1}))
        bookResponse = self.book(self.student)
        self.assertEqual(bookResponse.status_code, 401)
        print(f"booking status code after logout: {bookResponse.status_code} and supposed status code 401")

    def test_08_BookingNeedsLogin(self):
        print("\n\n\n")
        print("Test 8 Booking needs login:\n")
        response = self.client.post("/api/bookings", {"roomId": self.room.id, "slotId": self.slot.id}, content_type = "application/json")
        self.assertEqual(response.status_code, 401)
        print(f"unauthenticated booking status code: {response.status_code} and supposed status code 401")

    def test_09_StudentRequestIsPendingAndStaffBookingIsConfirmed(self):
        print("\n\n\n")
        print("Test 9 Student request is Pending and Staff booking is Confirmed:\n")
        studentStatus = self.book(self.student).json()["status"]
        self.assertEqual(studentStatus, "pending")
        print(f"student booking status: {studentStatus} and supposed status pending")
        Booking.objects.all().delete()
        staffStatus = self.book(self.staff).json()["status"]
        self.assertEqual(staffStatus, "confirmed")
        print(f"staff booking status: {staffStatus} and supposed status confirmed")

    def test_10_TakenSlotIs409AndNotAvailable(self):
        print("\n\n\n")
        print("Test 10 Taken slot is 409 and not available:\n")
        firstStatus = self.book(self.student).status_code
        self.assertEqual(firstStatus, 201)
        print(f"first booking status code: {firstStatus} and supposed status code 201")
        secondStatus = self.book(self.other).status_code
        self.assertEqual(secondStatus, 409)
        print(f"second booking status code: {secondStatus} and supposed status code 409")
        slots = self.client.get(f"/api/rooms/{self.room.id}/slots").json()
        self.assertFalse(slots[0]["available"])
        print(f"slot availability: {slots[0]["available"]} and supposed availability False")

    def test_11_CancelledSlotIsAvailableAgain(self):
        print("\n\n\n")
        print("Test 11 Cancelled slot is available again:\n")
        bookingId = self.book(self.student).json()["id"]
        self.patch(bookingId, "cancelled", self.student)
        available = self.client.get(f"/api/rooms/{self.room.id}/slots").json()[0]["available"]
        self.assertTrue(available)
        print(f"slot availability after cancellation: {available} and supposed availability True")

    def test_12_UserLoginHiddenFromOthersAndMineFilter(self):
        print("\n\n\n")
        print("Test 12 User login hidden from other and mine filter:\n")
        self.book(self.student)
        public = self.client.get("/api/bookings").json()[0]
        self.assertIsNone(public["userLogin"])
        print(f"public userLogin: {public["userLogin"]} and supposed userLogin None")
        staffViewLogin = self.client.get("/api/bookings", **self.staff).json()[0]["userLogin"]
        self.assertEqual(staffViewLogin, "240107001")
        print(f"staff view userLogin: {staffViewLogin} and supposed userLogin 240107001")
        mineStudent = len(self.client.get("/api/bookings?mine=true", **self.student).json())
        self.assertEqual(mineStudent, 1)
        print(f"student's own bookings count: {mineStudent} and supposed count 1")
        mineOther = len(self.client.get("/api/bookings?mine=true", **self.other).json())
        self.assertEqual(mineOther, 0)
        print(f"other student's own bookings count: {mineOther} and supposed count 0")
        anonStatus = self.client.get("/api/bookings?mine=true").status_code
        self.assertEqual(anonStatus, 401)
        print(f"anonymous mine filter status code: {anonStatus} and supposed status code 401")

    def test_13_StaffApprovesStudentCannot(self):
        print("\n\n\n")
        print("Test 13 Staff approves and student cannot:\n")
        bookingId = self.book(self.student).json()["id"]
        studentStatus = self.patch(bookingId, "confirmed", self.student).status_code
        self.assertEqual(studentStatus, 403)
        print(f"student confirm attempt status code: {studentStatus} and supposed status code 403")
        staffResult = self.patch(bookingId, "confirmed", self.staff).json()["status"]
        self.assertEqual(staffResult, "confirmed")
        print(f"staff confirm result status: {staffResult} and supposed status confirmed")

    def test_14_StudentCancelsOnlyOwn(self):
        print("\n\n\n")
        print("Test 14 Student cancels only own booking:\n")
        bookingId = self.book(self.student).json()["id"]
        otherStatus = self.patch(bookingId, "cancelled", self.other).status_code
        self.assertEqual(otherStatus, 403)
        print(f"other student cancel status code: {otherStatus} and supposed status code 403")
        ownResult = self.patch(bookingId, "cancelled", self.student).json()["status"]
        self.assertEqual(ownResult, "cancelled")
        print(f"owner cancel result status: {ownResult} and supposed status cancelled")
        staffStatus = self.patch(bookingId, "confirmed", self.staff).status_code
        self.assertEqual(staffStatus, 409)
        print(f"staff confirm after cancellation status code: {staffStatus} and supposed status code 409")

    def test_15_BadRequests(self):
        print("\n\n\n")
        print("Test 15 Bad requests:\n")
        notFoundStatus = self.patch(9999, "cancelled", self.staff).status_code
        self.assertEqual(notFoundStatus, 404)
        print(f"patch unknown booking status code: {notFoundStatus} and supposed status code 404")
        bookingId = self.book(self.student).json()["id"]
        pendingStatus = self.patch(bookingId, "pending", self.staff).status_code
        self.assertEqual(pendingStatus, 400)
        print(f"patch with invalid status code: {pendingStatus} and supposed status code 400")
        badSlotStatus = self.book(self.student, "999-9").status_code
        self.assertEqual(badSlotStatus, 404)
        print(f"book with unknown slot status code: {badSlotStatus} and supposed status code 404")  