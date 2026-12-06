import json, os, resend, jwt, time, uuid, logging

from django.conf import settings
from django.db import transaction
from django.http import JsonResponse, QueryDict
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

from resend.exceptions import ResendError
from decouple import config

from .models import Booking, Room, Slot, Session
from .sdu_api import *
from .notifications import *

log = logging.getLogger(__name__)

def error(errorMessage, statusCode):
    return JsonResponse({"error": errorMessage}, status = statusCode)

def readBody(request):
    if request.content_type == "application/json":
        try:
            body = request.body
            if not body:
                body = b"{}"
            parsed = json.loads(body)
        except ValueError:
            return None
        if not isinstance(parsed, dict):
            return None
        
        return parsed
    
    if request.method == "POST":
        return request.POST.dict()
    
    #for PATCH
    return QueryDict(request.body, encoding = request.encoding).dict()

def decodeToken(token):
    try:
        claims = jwt.decode(token, settings.SECRET_KEY, algorithms = ["HS256"])
    except jwt.InvalidTokenError:
        return None
    return claims

def currentUser(request):
    header = request.headers.get("Authorization")
    if header == None:
        return None

    prefix = "Bearer "
    if not header.startswith(prefix):
        return None
        
    token = header[7:].strip()
    claims = decodeToken(token)
    if claims == None:
        return None
    
    return Session.objects.filter(jti = claims.get("jti")).first()
    
    
#results: integer returning status of SDU response
#0: login and password is found, role is correct
#1: login or password is not correct
#2: role is not correct
@csrf_exempt
def login(request):
    if request.method == "POST":
        username = request.POST.get("login")
        password = request.POST.get("password")
        role = request.POST.get("role")
        result = TEST_API().RequestPassword((username,password,role)) #this abominocity must be fixed later, TODO: remove magic numbers and mayyyybe use ENUMs here
        token = None
        
        response = {
                    "result": result[0],
                    "login": username,
                    "role": role,
                    "name": result[1],
                    "token": token,
                }
        
        if result[0] == 0:
            session = Session.objects.create(jti = uuid.uuid4().hex, login = username, role = role, name = result[1])
            now = int(time.time())
            claims = {"sub": username, "role": role, "name": result[1], "jti": session.jti, "iat": now, "exp": (now + (60 * 60 * 12))} #remove magic numbers here too
            token = jwt.encode(claims, settings.SECRET_KEY, algorithm = "HS256")
            response["token"] = token
            
        return JsonResponse(response)
        
    return error("Incorrect method, login awaits POST request", 405)

@csrf_exempt
def logout(request):
    if request.method == "POST":
        session = currentUser(request)
        if session is not None:
            session.delete()
            return JsonResponse({"Result ": 1})
        else:
            return JsonResponse({"Result ": 0})
    return error("Incorrect method, logout awaits POST request", 405)


def rooms(request):
    bookableRooms = Room.objects.filter(bookable = True)
    data = []
    
    for room in bookableRooms:
        data.append(room.toJSON())
        
    return JsonResponse(data, safe = False)

def roomDetail(request, room_id):
    room = Room.objects.filter(id = room_id, bookable = True).first()
    
    if room == None:
       return error("Room not found", 404)
    
    return JsonResponse(room.toJSON())
    
def roomSlots(request, room_id):
    if Room.objects.filter(id = room_id, bookable = True).exists() != True:
        return error("Room not found", 404)
    
    slots = Slot.objects.filter(room_id = room_id).select_related("room").prefetch_related("bookings")
    
    response = []
    for s in slots:
        response.append(s.toJSON())
    
    return JsonResponse(response, safe = False)

@csrf_exempt
def bookings(request):
    if request.method == "GET":
        return getBookings(request)
    
    if request.method == "POST":
        return createBooking(request)
    
    return error("Incorrect method, bookings awaits GET/POST request", 405)
        
def getBookings(request):
    user = currentUser(request)
    qs = Booking.objects.select_related("room", "slot")

    if request.GET.get("mine") == "true":
        if user == None:
            return error("Login required", 401)
        qs = qs.filter(userLogin = user.login)

    response = []
    for booking in qs:
        canSeeDetails = False
        if user != None and (user.isStaff() or user.login == booking.userLogin):
            canSeeDetails = True
                
        response.append(booking.toJSON(canSeeDetails))
    
    return JsonResponse(response, safe = False)

def createBooking(request):
    user = currentUser(request)
    if user is None:
        return error("Login required", 401)

    data = readBody(request)
    roomId = data.get("roomId")
    slotId = data.get("slotId")
    reason = data.get("requestReason")
    if reason is None:
        reason = ""

    if roomId in (None, ""):
        return error("roomId is required", 400)
    if slotId in (None, ""):
        return error("slotId is required", 400)
    if not isinstance(reason, str) or len(reason) > 500:
        return error("requestReason must be text up to 500 characters", 400)

    with transaction.atomic():
        slot = Slot.objects.select_for_update().select_related("room").filter(id = slotId, room_id = int(roomId), room__bookable = True).first()
        if slot is None:
            return error("Room or slot not found", 404)
        
        bookingTaken = Booking.objects.filter(room = slot.room, slot__start = slot.start, slot__end = slot.end, status__in = Booking.ACTIVE)
        if bookingTaken.exists():
            return error("Sorry, that slot was just taken.", 409)
        
        if user.isStaff():
            status = Booking.CONFIRMED
        else:
            status = Booking.PENDING
            
        bookingCreated = Booking.objects.create(room = slot.room, slot = slot, status = status, requestReason = reason, userLogin = user.login)
    notify(bookingCreated)
    return JsonResponse(bookingCreated.toJSON(True), status = 201)
    

def notify(booking):
    notifMaster = NotificationMaster()
    email = EmailListener(log)
    notifMaster.add_observer(email)
    notifMaster.set_notifiation([booking.status,f"Your booking of {booking.room.name} at {booking.slot.start.strftime("%Y-%m-%dT%H:%M")} - {booking.slot.end.strftime("%Y-%m-%dT%H:%M")} is now {booking.status}."])

@csrf_exempt
def bookingDetail(request, booking_id):
    if request.method != "PATCH":
        return error("Incorrect method, bookingDetail awaits PATCH request", 405)

    user = currentUser(request)
    if user is None:
        return error("Login required", 401)

    booking = Booking.objects.select_related("room", "slot").filter(id = booking_id).first()
    if booking is None:
        return error("Booking not found", 404)

    status = readBody(request).get("status")
    if status not in (Booking.CONFIRMED, Booking.REJECTED, Booking.CANCELLED):
        return error("status must be confirmed, rejected or cancelled", 400)

    if not user.isStaff():
        if booking.userLogin != user.login:
            return error("Not allowed", 403)
        if status != Booking.CANCELLED:
            return error("Only staff can approve or reject", 403)

    if booking.status not in Booking.ACTIVE:
        return error(f"Booking is already {booking.status}", 409)
    
    if booking.status == Booking.CONFIRMED and status != Booking.CANCELLED:
        return error("Booking is already confirmed", 409)

    booking.status = status
    booking.save()
    notify(booking)
    return JsonResponse(booking.toJSON(True))