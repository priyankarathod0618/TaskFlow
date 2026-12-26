
import mongoose from 'mongoose';
import { ZodError } from 'zod';

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  // Request validation
  if (err instanceof ZodError) {
    return res.status(400).json({
      message: 'Request validation failed.',
      errors: err.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message
      }))
    });
  }

  // Multer upload errors
  if (err.name === 'MulterError') {
    const uploadErrors = {
      LIMIT_FILE_SIZE: {
        status: 413,
        message: 'Each image must be 5 MB or smaller.'
      },
      LIMIT_FILE_COUNT: {
        status: 400,
        message: 'You can upload a maximum of 5 images.'
      },
      LIMIT_UNEXPECTED_FILE: {
        status: 400,
        message: 'Unexpected upload field or too many files.'
      },
      LIMIT_PART_COUNT: {
        status: 400,
        message: 'Too many form fields.'
      }
    };

    const uploadError = uploadErrors[err.code] || {
      status: 400,
      message: 'Image upload failed. Please check your files.'
    };

    return res.status(uploadError.status).json({
      message: uploadError.message
    });
  }

  let status = Number(err.statusCode || err.status || 500);

  if (!Number.isInteger(status) || status < 400 || status > 599) {
    status = 500;
  }

  let message = 'Something went wrong on the server.';

  if (err instanceof mongoose.Error.ValidationError) {
    status = 400;
    message = 'The submitted data is invalid.';
  } else if (err instanceof mongoose.Error.CastError) {
    status = 400;
    message = 'A supplied identifier or value is invalid.';
  } else if (err.code === 11000) {
    status = 409;
    message = 'A record with these details already exists.';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'Request payload is too large.';
  } else if (
    err.type === 'entity.parse.failed' ||
    (err instanceof SyntaxError && 'body' in err)
  ) {
    status = 400;
    message = 'Request body contains invalid JSON.';
  } else if (status < 500 && err.message) {
    message = err.message;
  }

  if (status >= 500) {
    console.error('Unhandled API error:', {
      method: req.method,
      path: req.path,
      name: err.name || 'Error',
      message: err.message || 'Unknown error'
    });
  }

  return res.status(status).json({ message });
}
