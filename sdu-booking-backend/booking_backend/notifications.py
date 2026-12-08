from abc import ABC, abstractmethod
import json, os, resend, jwt, time, uuid, logging
from django.conf import settings
from decouple import config

class ObserverEmail(ABC):
    @abstractmethod
    def update(self, notification):
        pass

class Subject(ABC):
    @abstractmethod
    def add_observer(self, observer):
        pass

    @abstractmethod
    def remove_observer(self, observer):
        pass

    @abstractmethod
    def notify_observers(self):
        pass


class NotificationMaster(Subject):
    def __init__(self):
        self.observers = []
        self.notification = ""

    def add_observer(self, observer):
        self.observers.append(observer)

    def remove_observer(self, observer):
        self.observers.remove(observer)

    def notify_observers(self):
        for observer in self.observers:
            observer.update(self.notification)

    def set_notifiation(self, new_notification):
        self.notification = new_notification
        self.notify_observers()

class EmailListener(ObserverEmail):
    def __init__(self,log):
        self.log = log
        self.key = config("RESEND_API_KEY", default="")
        if not self.key:
            return
        resend.api_key = self.key
        self.notification = ""

    def update(self, notification):
        try:
            resend.Emails.send({
                "from": "onboarding@resend.dev",
                "to": ["eralp@korisites.com"],
                "subject": f"Booking {notification[0]}",
                "text": notification[1],
            })
        except Exception:
            self.log.exception("notification failed for booking %s", booking.id)

class MobileListener(ObserverEmail):
    def __init__(self):
        pass
    def update(self, notification):
        pass