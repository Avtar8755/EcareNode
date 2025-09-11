function methodNotAllowed(allowedMethod) {
  return (req, res, next) => {
    if (req.method !== allowedMethod.toUpperCase()) {
      return res.status(405).json({
        status: "0",
        message: `Invalid request method. Use ${allowedMethod.toUpperCase()} instead of ${req.method}.`,
      });
    }
    next();
  };
}

module.exports={methodNotAllowed}