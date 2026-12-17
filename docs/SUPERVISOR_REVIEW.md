# Supervisor review — ExamGuru 0.1

## Included

- Approved brand name and black/blue/silver visual direction
- PostgreSQL-ready persistence layer
- Windows-hosted Docker deployment approach
- No biometric fields or biometric verification
- Candidate profile with institution, programme and examination period
- Initial administrator login API
- Dashboard summary API
- Institution creation/list API
- React login and dashboard visual prototype

## Known prototype limitations

- Not compiled in the source-generation environment because .NET SDK was unavailable
- Entity Framework migration still needs to be generated
- Login UI currently demonstrates navigation and is not yet connected to the API
- Password-change, refresh-token and account-lockout workflows are pending
- Programme, subject and candidate CRUD endpoints are pending
