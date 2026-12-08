function notFoundHandler(req, res) {
  return res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found.`,
  });
}

function errorHandler(err, _req, res, _next) {
  console.error(`[ERROR] ${err.name || 'Error'}: ${err.message}`);

  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      success: false,
      message: messages.join('; '),
      errors: messages,
    });
  }

  if (err.code === 11000) {
    const dupField = Object.keys(err.keyPattern || err.keyValue || {})[0] || 'Record';
    const message =
      dupField === 'email'
        ? 'Email is already registered.'
        : `${dupField} already exists.`;
    return res.status(409).json({
      success: false,
      message,
    });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: `Invalid ${err.path || 'identifier'} format.`,
    });
  }

  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token.',
    });
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      message: 'Malformed JSON in request body.',
    });
  }

  const statusCode = err.statusCode || 500;
  return res.status(statusCode).json({
    success: false,
    message: statusCode >= 500 ? 'Internal server error.' : err.message || 'Request failed.',
  });
}

module.exports = { notFoundHandler, errorHandler };
