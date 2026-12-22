function authorize() {
  const allowedRoles = [];

  for (let i = 0; i < arguments.length; i++) {
    allowedRoles.push(arguments[i]);
  }

  return function (req, res, next) {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    let allowed = false;
    for (let i = 0; i < allowedRoles.length; i++) {
      if (allowedRoles[i] === req.user.role) {
        allowed = true;
        break;
      }
    }

    if (!allowed) {
      return res.status(403).json({ error: 'Insufficient permissions for this action' });
    }

    return next();
  };
}

module.exports = { authorize };
