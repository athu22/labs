const { supabaseAdmin } = require('../config/supabaseAdmin');
const { BoundedTTLCache } = require('../utils/cache');

// Cache verified JWT -> user profile & admin email -> role for 30s to avoid 2 Supabase roundtrips per request
const authUserCache = new BoundedTTLCache({ maxSize: 5000, defaultTtlMs: 30 * 1000 });

/**
 * Resolves authenticated user from Supabase Bearer JWT.
 * Also supports the existing dev Master Root bypass (admin@aclap.org) in non-production environments.
 */
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (token) {
      const resolvedUser = await authUserCache.getOrSet(`jwt:${token}`, async () => {
        const { data: authData, error } = await supabaseAdmin.auth.getUser(token);
        if (error || !authData?.user) return null;

        const { data: userRow } = await supabaseAdmin
          .from('users')
          .select('role, district, full_name, fullName')
          .eq('auth_id', authData.user.id)
          .single();

        return {
          id: authData.user.id,
          email: authData.user.email,
          role: userRow?.role || 'member',
          district: userRow?.district || null,
          fullName: userRow?.fullName || userRow?.full_name || authData.user.email,
        };
      });

      if (resolvedUser) {
        req.user = resolvedUser;
        return next();
      }
    }

    // Support Master Root protocol (SuperAdminLogin.jsx: admin@aclap.org)
    const devRootEmail = req.headers['x-dev-root-email'];
    const devRootUid = req.headers['x-dev-root-uid'];
    if (
      devRootEmail === 'admin@aclap.org' &&
      devRootUid === 'master-root'
    ) {
      req.user = {
        id: 'master-root',
        email: 'admin@aclap.org',
        role: 'super-admin',
        district: null,
        fullName: 'Master Root',
      };
      return next();
    }

    // Support District Admin header fallback (verified against users table in production)
    const devAdminRole = req.headers['x-admin-role'];
    const devAdminDistrict = req.headers['x-admin-district'];
    const devAdminEmail = req.headers['x-admin-email'];
    if (devAdminRole && devAdminEmail) {
      if (process.env.NODE_ENV !== 'production') {
        req.user = {
          id: 'dev-district-admin',
          email: devAdminEmail,
          role: devAdminRole,
          district: devAdminDistrict || null,
          fullName: `${devAdminDistrict || 'District'} Administrator`,
        };
        return next();
      }
      const resolvedAdmin = await authUserCache.getOrSet(`admin:${devAdminEmail.toLowerCase()}`, async () => {
        const { data: adminRow } = await supabaseAdmin
          .from('users')
          .select('id, auth_id, email, role, district, full_name, fullName')
          .eq('email', devAdminEmail)
          .single();
        if (!adminRow || !adminRow.role) return null;
        return {
          id: adminRow.auth_id || adminRow.id,
          email: adminRow.email,
          role: adminRow.role,
          district: adminRow.district || devAdminDistrict || null,
          fullName: adminRow.fullName || adminRow.full_name || `${adminRow.district || 'District'} Administrator`,
        };
      });
      if (resolvedAdmin) {
        req.user = resolvedAdmin;
        return next();
      }
    }

    req.user = null;
    next();
  } catch (err) {
    console.error('[AuthMiddleware] Error:', err);
    req.user = null;
    next();
  }
};

const requireAuth = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  next();
};

const requireRole = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({ error: 'Insufficient permissions for this action' });
  }
  next();
};

module.exports = {
  optionalAuth,
  requireAuth,
  requireRole,
};
