# common-loggers-pkg

Package which provides access to most commonly used logger instances.

---

## Loggers

### logger

Default logger. Logs everything to console, and errors also to `logs/error.log`.

The error file is rotated when it reaches 20MB, keeping 5 files: `error.log` always holds the newest lines, `error1.log` to `error4.log` the older ones. Its lines carry the fields passed with the message, as the console's do:

```
[2026-12-04T10:23:44.867Z][ERROR] Charge failed: {"orderId":"order-1","attempt":2}
```

An error's stack follows its line.

### kafkaLogger

Kafka events logger. Logs to a rotation file. File is rotated every 7 days or when 50MB size is reached.

### httpLogger

HTTP requests logger. Logs to a rotation file. File is rotated every 5 days or when 100MB size is reached.

---

## Tests

```bash
pnpm test
```

---

## Imports

```ts
import {
  logger,
  kafkaLogger,
  httpLogger
} from 'common-loggers-pkg';
```
