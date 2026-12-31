/**
 * An in-memory stand-in for the Session table, for tests that mock Prisma.
 * `findUser(id)` returns the stored person, so a session can answer with its owner's session version.
 */
function sessionTable(findUser) {
  const rows = [];
  let next = 0;
  const matches = (row, where = {}) => Object.entries(where).every(([field, value]) => {
    if (field === 'OR') return value.some(option => matches(row, option));
    if (value && typeof value === 'object' && !(value instanceof Date)) {
      if ('not' in value) return row[field] !== value.not;
      if ('gt' in value) return row[field] > value.gt;
      return true;
    }
    return row[field] === value;
  });
  const withOwner = row => row && { ...row, user: findUser(row.userId) ?? null };
  return {
    rows,
    clear: () => { rows.length = 0; },
    /** A signed-in session for a stored person, as if they had signed in before the test began. */
    open: (userId, fields = {}) => {
      const row = {
        id: 'session-' + (++next), userId, tokenHash: 'hash-' + next, previousHash: null, rotatedAt: null, device: 'Test browser',
        createdAt: new Date(), lastUsedAt: new Date(), expiresAt: new Date(Date.now() + 86_400_000), revokedAt: null, ...fields,
      };
      rows.push(row);
      return row;
    },
    count: async ({ where } = {}) => rows.filter(row => matches(row, where)).length,
    create: async ({ data }) => {
      const row = { id: 'session-' + (++next), previousHash: null, rotatedAt: null, revokedAt: null, createdAt: new Date(), lastUsedAt: new Date(), ...data };
      rows.push(row);
      return row;
    },
    findUnique: async ({ where }) => withOwner(rows.find(row => matches(row, where))) ?? null,
    findMany: async ({ where } = {}) => rows.filter(row => matches(row, where)).sort((a, b) => b.lastUsedAt - a.lastUsedAt),
    updateMany: async ({ where, data }) => {
      const found = rows.filter(row => matches(row, where));
      found.forEach(row => Object.assign(row, data));
      return { count: found.length };
    },
    deleteMany: async ({ where } = {}) => {
      const found = rows.filter(row => matches(row, where));
      found.forEach(row => rows.splice(rows.indexOf(row), 1));
      return { count: found.length };
    },
  };
}

/** Background work (emails) runs after the response. Tests wait for it here. */
const settle = () => new Promise(resolve => setTimeout(resolve, 40));

module.exports = { sessionTable, settle };
