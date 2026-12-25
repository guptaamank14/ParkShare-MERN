# Booking concurrency integration test

The regular Vitest suite skips the concurrency integration test unless explicitly enabled. It requires a disposable MongoDB replica set (transactions are not supported by a standalone server) and will refuse to connect unless the database name includes `test`.

Set `RUN_BOOKING_CONCURRENCY_INTEGRATION=1` and `PARKSHARE_BOOKING_TEST_MONGO_URI` to a dedicated test-only database URI, for example `mongodb://127.0.0.1:27017/parkshare_booking_test?replicaSet=rs0`, then run:

```powershell
npm.cmd test -- bookingConcurrency.integration.test.js
```

The URI must not point to a development or production database. The test only removes records it created and disconnects its Mongoose connection. Its assertion is based on two simultaneous HTTP requests and expects exactly one HTTP 201 and one HTTP 409. Unit tests use mocks and do not establish this concurrency guarantee.
