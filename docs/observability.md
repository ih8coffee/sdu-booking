# Observability plan

# For now, implemented.
Django console request log and tracebacks (runserver).
Web Developer tools in the browser to track logs.

# Logs:
login_failed (result 1 or 2, login id, IP). WARNING. In the `login` view, in the backend.

# Metrics:
Failed login attempts per hour

# Failure:
ERROR-level logs go to a log file. Administrator checks it. But manual logging is to be implemented.
