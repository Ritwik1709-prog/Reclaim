import rateLimit from 'express-rate-limit';

const isTest = () => process.env.NODE_ENV === 'test';

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isTest() ? 500 : 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many authentication attempts. Please try again in 15 minutes.'
    }
  }
});

export const sensitiveActionRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: isTest() ? 500 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many verification or recovery attempts. Please wait before retrying.'
    }
  }
});

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: isTest() ? 2000 : 180,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Rate limit exceeded. Please slow down requests.'
    }
  }
});
