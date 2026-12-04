import winston, { Logger, LoggerOptions } from 'winston';
import 'winston-daily-rotate-file';

function lazyLogger(configFactory: () => LoggerOptions): Logger {
  let realLogger: Logger | null = null;

  return new Proxy({} as Logger, {
    get(_, prop: keyof Logger) {
      if (!realLogger) {
        realLogger = winston.createLogger(configFactory());
      }
      const value = (realLogger as any)[prop];
      return typeof value === 'function' ? value.bind(realLogger) : value;
    },
  });
}

const ERROR_LOG_FILE_MAX_BYTES = 20 * 1024 * 1024;
const ERROR_LOG_FILE_COUNT = 5;

function fieldsSuffix(fields: Record<string, unknown>): string {
  return Object.keys(fields).length ? ': ' + JSON.stringify(fields) : '';
}

const logger = lazyLogger(() => ({
  format: winston.format.combine(
    winston.format.errors({ stack: true }),
    winston.format.timestamp(),
    winston.format.printf(({ timestamp, level, message, stack }) =>
      stack
        ? `[${timestamp}][${level.toUpperCase()}] ${message}\n${stack}`
        : `[${timestamp}][${level.toUpperCase()}] ${message}`
    )
  ),
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.printf(({ timestamp, level, message, ...meta }) => {
          return `[${timestamp}][${level.toUpperCase()}] ${message}${fieldsSuffix(meta)}`;
        })
      ),
    }),
    new winston.transports.File({
      filename: 'logs/error.log',
      level: 'error',
      maxsize: ERROR_LOG_FILE_MAX_BYTES,
      maxFiles: ERROR_LOG_FILE_COUNT,
      tailable: true,
      format: winston.format.printf(({ timestamp, level, message, stack, ...fields }) => {
        const line = `[${timestamp}][${level.toUpperCase()}] ${message}${fieldsSuffix(fields)}`;
        return stack ? `${line}\n${stack}` : line;
      }),
    }),
  ],
}));

const kafkaLogger = lazyLogger(() => ({
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.printf(({ timestamp, level, message, ...meta }) => {
      return `[${timestamp}][${level.toUpperCase()}] ${message}${
        Object.keys(meta).length ? ': ' + JSON.stringify(meta) : ''
      }`;
    })
  ),
  transports: [
    new winston.transports.DailyRotateFile({
      filename: 'logs/kafka-%DATE%.log',
      datePattern: 'YYYY-MM-DD',
      zippedArchive: true,
      maxSize: '50m',
      maxFiles: '7d',
    }),
  ],
}));

const httpLogger = lazyLogger(() => ({
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.printf(({ timestamp, level, message, ...meta }) => {
      return `[${timestamp}][${level.toUpperCase()}] ${message}${
        Object.keys(meta).length ? ': ' + JSON.stringify(meta) : ''
      }`;
    })
  ),
  transports: [
    new winston.transports.DailyRotateFile({
      filename: 'logs/http-%DATE%.log',
      datePattern: 'YYYY-MM-DD',
      zippedArchive: true,
      maxSize: '100m',
      maxFiles: '5d',
    }),
  ],
}));

export { logger, kafkaLogger, httpLogger };
