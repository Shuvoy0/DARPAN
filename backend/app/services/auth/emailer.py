import logging

log = logging.getLogger("darpan.email")


def send_email(to: str, subject: str, body: str) -> None:
    """Development mailer: prints the email to the backend console.
    Replace with SMTP / a transactional email provider before production."""
    log.warning("\n----- EMAIL (dev console) -----\nTo: %s\nSubject: %s\n\n%s\n-------------------------------", to, subject, body)
    print(f"\n----- EMAIL (dev console) -----\nTo: {to}\nSubject: {subject}\n\n{body}\n-------------------------------\n", flush=True)
