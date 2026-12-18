import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const openedUrls = [];
const shownAlerts = [];

// Register module hooks so Node 24 can import TypeScript modules with `@/` aliases
// and lightweight stubs for `react-native` / `./notify`.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'react-native') {
      return { shortCircuit: true, url: 'crm-test://react-native' };
    }
    if (
      specifier === './notify' &&
      context.parentURL?.includes('/src/utils/sanitizeUrl')
    ) {
      return { shortCircuit: true, url: 'crm-test://notify' };
    }
    if (specifier.startsWith('@/')) {
      const targetBase = path.join(ROOT_DIR, specifier.slice(2));
      for (const ext of ['.ts', '.tsx', '.js', '.mjs']) {
        const candidate = `${targetBase}${ext}`;
        if (fs.existsSync(candidate)) {
          return { shortCircuit: true, url: pathToFileURL(candidate).href };
        }
      }
    }
    if (
      specifier.startsWith('.') &&
      !path.extname(specifier) &&
      context.parentURL?.startsWith('file:')
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      for (const ext of ['.ts', '.tsx', '.js', '.mjs']) {
        const candidate = path.resolve(parentDir, `${specifier}${ext}`);
        if (fs.existsSync(candidate)) {
          return { shortCircuit: true, url: pathToFileURL(candidate).href };
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === 'crm-test://react-native') {
      return {
        shortCircuit: true,
        format: 'module',
        source: `
          export const Linking = {
            openURL: async (target) => {
              globalThis.__crmTestOpenedUrls.push(target);
            },
          };
        `,
      };
    }
    if (url === 'crm-test://notify') {
      return {
        shortCircuit: true,
        format: 'module',
        source: `
          export const showAlert = (title, message) => {
            globalThis.__crmTestAlerts.push({ title, message });
          };
        `,
      };
    }
    return nextLoad(url, context);
  },
});

globalThis.__crmTestOpenedUrls = openedUrls;
globalThis.__crmTestAlerts = shownAlerts;

const permissions = await import(
  pathToFileURL(path.join(ROOT_DIR, 'src/utils/permissions.ts')).href
);
const sanitizeMod = await import(
  pathToFileURL(path.join(ROOT_DIR, 'src/utils/sanitizeUrl.ts')).href
);
const crmConstants = await import(
  pathToFileURL(path.join(ROOT_DIR, 'src/constants/crm.ts')).href
);

afterEach(() => {
  openedUrls.length = 0;
  shownAlerts.length = 0;
});

describe('RBAC & Account Approval Guards', () => {
  it('normalizes roles and preserves hierarchy levels', () => {
    assert.equal(permissions.normalizeRole('Owner'), 'owner');
    assert.equal(permissions.normalizeRole(' ADMIN '), 'admin');
    assert.equal(permissions.normalizeRole('manager'), 'manager');
    assert.equal(permissions.normalizeRole('telecaller'), 'member');
    assert.equal(permissions.normalizeRole(undefined), 'member');

    assert.equal(permissions.getRoleLevel('owner'), 4);
    assert.equal(permissions.getRoleLevel('admin'), 3);
    assert.equal(permissions.getRoleLevel('manager'), 2);
    assert.equal(permissions.getRoleLevel('member'), 1);
  });

  it('enforces route access strictly by role', () => {
    const member = { _id: 'm1', role: 'member', status: 'active', isApproved: true };
    const manager = { _id: 'mg1', role: 'manager', status: 'active', isApproved: true };
    const admin = { _id: 'a1', role: 'admin', status: 'active', isApproved: true };

    assert.equal(permissions.canAccessRoute(null, '/(tabs)'), false);
    assert.equal(permissions.canAccessRoute(member, '/wallet'), false);
    assert.equal(permissions.canAccessRoute(member, '/admin-system'), false);
    assert.equal(permissions.canAccessRoute(member, '/automations'), false);
    assert.equal(permissions.canAccessRoute(member, '/admin-users'), false);
    assert.equal(permissions.canAccessRoute(member, '/teams'), false);
    assert.equal(permissions.canAccessRoute(member, '/broadcast'), false);
    assert.equal(permissions.canAccessRoute(member, '/emails'), true);

    assert.equal(permissions.canAccessRoute(manager, '/teams'), true);
    assert.equal(permissions.canAccessRoute(manager, '/admin-users'), true);
    assert.equal(permissions.canAccessRoute(manager, '/broadcast'), true);
    assert.equal(permissions.canAccessRoute(manager, '/wallet'), false);
    assert.equal(permissions.canAccessRoute(manager, '/admin-system'), false);

    assert.equal(permissions.canAccessRoute(admin, '/wallet'), true);
    assert.equal(permissions.canAccessRoute(admin, '/admin-system'), true);
    assert.equal(permissions.canAccessRoute(admin, '/automations'), true);
  });

  it('prevents self-modification and owner-modification by non-owners', () => {
    const admin = { _id: 'a1', role: 'admin' };
    const owner = { _id: 'o1', role: 'owner' };
    const member = { _id: 'm1', role: 'member' };

    assert.equal(permissions.canManageTargetUser(admin, admin), false);
    assert.equal(permissions.canManageTargetUser(admin, owner), false);
    assert.equal(permissions.canManageTargetUser(admin, member), true);
    assert.equal(permissions.canManageTargetUser(owner, admin), true);
    assert.equal(permissions.canManageTargetUser(member, member), false);
  });

  it('blocks unapproved, pending, rejected, and inactive non-admin accounts', () => {
    assert.equal(permissions.isAccountApproved(null), false);
    assert.match(
      permissions.getAccountAccessError({ role: 'member', status: 'pending', isApproved: false }) || '',
      /pending administrator approval/i
    );
    assert.match(
      permissions.getAccountAccessError({ role: 'member', status: 'rejected', isApproved: false }) || '',
      /rejected/i
    );
    assert.match(
      permissions.getAccountAccessError({ role: 'member', status: 'inactive', isApproved: true }) || '',
      /inactive/i
    );
    assert.equal(
      permissions.isAccountApproved({ role: 'member', status: 'active', isApproved: true }),
      true
    );
    assert.equal(
      permissions.isAccountApproved({ role: 'admin', status: 'active', isApproved: false }),
      true
    );
  });
});

describe('Delegated Lead Handling Access', () => {
  it('grants full lead access to admin/owner regardless of explicit flags', () => {
    const admin = { _id: 'a1', role: 'admin' };
    assert.deepEqual(permissions.getEffectiveLeadAccess(admin), permissions.FULL_LEAD_ACCESS);
    assert.equal(permissions.hasLeadAccess(admin, 'canDeleteLeads'), true);
    assert.deepEqual(permissions.formatLeadAccessBadges(admin), []);
  });

  it('respects explicit delegated permissions for managers and members', () => {
    const baseManager = { _id: 'mg1', role: 'manager' };
    assert.deepEqual(permissions.getEffectiveLeadAccess(baseManager), permissions.DEFAULT_LEAD_ACCESS);
    assert.equal(permissions.hasLeadAccess(baseManager), false);

    const delegatedManager = {
      _id: 'mg2',
      role: 'manager',
      leadAccess: {
        canManageAllLeads: true,
        canAssignLeads: true,
        canBulkImportLeads: false,
        canDeleteLeads: false,
      },
    };
    assert.equal(permissions.hasLeadAccess(delegatedManager), true);
    assert.equal(permissions.hasLeadAccess(delegatedManager, 'canManageAllLeads'), true);
    assert.equal(permissions.hasLeadAccess(delegatedManager, 'canAssignLeads'), true);
    assert.equal(permissions.hasLeadAccess(delegatedManager, 'canDeleteLeads'), false);
    assert.deepEqual(permissions.formatLeadAccessBadges(delegatedManager), ['Manage All', 'Assign']);
  });
});

describe('URL Sanitization & Safe External Opening', () => {
  it('blocks XSS and local file URI schemes', () => {
    assert.equal(sanitizeMod.sanitizeUrl('javascript:alert(1)'), null);
    assert.equal(sanitizeMod.sanitizeUrl('  DaTa:text/html,<script>alert(1)</script>'), null);
    assert.equal(sanitizeMod.sanitizeUrl('vbscript:msgbox(1)'), null);
    assert.equal(sanitizeMod.sanitizeUrl('file:///etc/passwd'), null);
    assert.equal(sanitizeMod.sanitizeUrl('   '), null);
  });

  it('normalizes safe web, mailto, tel, and protocol-relative URLs', () => {
    assert.equal(sanitizeMod.sanitizeUrl('https://example.com/path?q=a b'), 'https://example.com/path?q=a%20b');
    assert.equal(sanitizeMod.sanitizeUrl('//cdn.example.com/a.png'), 'https://cdn.example.com/a.png');
    assert.equal(sanitizeMod.sanitizeUrl('example.com'), 'https://example.com');
    assert.equal(sanitizeMod.sanitizeUrl('mailto:team@example.com'), 'mailto:team@example.com');
    assert.equal(sanitizeMod.sanitizeUrl('tel:+919876543210'), 'tel:+919876543210');
  });

  it('opens http/https links and strips unsafe phone characters before dialing', async () => {
    const blocked = await sanitizeMod.safeOpenExternalUrl('javascript:alert(1)');
    assert.equal(blocked, false);
    assert.equal(openedUrls.length, 0);
    assert.equal(shownAlerts.length, 1);

    const opened = await sanitizeMod.safeOpenExternalUrl('https://example.com/docs');
    assert.equal(opened, true);
    assert.deepEqual(openedUrls, ['https://example.com/docs']);

    const dialed = await sanitizeMod.safeDialPhone('+91 (987) 654-3210;open');
    assert.equal(dialed, true);
    assert.equal(openedUrls[1], 'tel:+91987654-3210');
  });
});

describe('Theme, Leads Copy, Secret Hygiene & Route Integrity', () => {
  it('defines distinct light and dark palettes and defaults API URL without hardcoded Render hosts', () => {
    assert.equal(crmConstants.LIGHT_THEME.isDark, false);
    assert.equal(crmConstants.DARK_THEME.isDark, true);
    assert.notEqual(crmConstants.LIGHT_THEME.bg, crmConstants.DARK_THEME.bg);
    assert.notEqual(crmConstants.LIGHT_THEME.surface, crmConstants.DARK_THEME.surface);
    assert.doesNotMatch(crmConstants.PRODUCTION_API_URL, /onrender\.com/i);
  });

  it('configures render.yaml for Render Static Site SPA deployment without hardcoded hosts', () => {
    const renderYaml = fs.readFileSync(path.join(ROOT_DIR, 'render.yaml'), 'utf8');
    assert.match(renderYaml, /runtime:\s*static/);
    assert.match(renderYaml, /staticPublishPath:\s*\.\/dist/);
    assert.match(renderYaml, /destination:\s*\/index\.html/);
    assert.match(renderYaml, /key:\s*EXPO_PUBLIC_API_URL[\s\S]*sync:\s*false/);
    assert.doesNotMatch(renderYaml, /onrender\.com/i);
  });

  it('keeps .env, keys, .claude, and .vscode ignored and absent from workspace root', () => {
    const gitignore = fs.readFileSync(path.join(ROOT_DIR, '.gitignore'), 'utf8');
    for (const pattern of ['.env', '*.key', '.claude/', '.vscode/']) {
      assert.ok(gitignore.includes(pattern), `.gitignore missing ${pattern}`);
    }
    assert.equal(fs.existsSync(path.join(ROOT_DIR, '.claude')), false);
    assert.equal(fs.existsSync(path.join(ROOT_DIR, '.vscode')), false);
  });

  it('maps every route in AppSidebar.tsx to an existing file in app/', () => {
    const sidebarSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/AppSidebar.tsx'),
      'utf8'
    );
    const matches = [...sidebarSrc.matchAll(/route:\s*'([^']+)'/g)].map((m) => m[1]);
    assert.ok(matches.length >= 10, 'Expected sidebar routes to be extracted');

    for (const route of matches) {
      const normalized = route === '/(tabs)' ? '/(tabs)/index' : route;
      const tsxPath = path.join(ROOT_DIR, 'app', `${normalized.slice(1)}.tsx`);
      assert.ok(fs.existsSync(tsxPath), `Missing route screen for sidebar item: ${route} -> ${tsxPath}`);
    }
  });

  it('preserves navigation back arrows, profile link in tabs, and no hardcoded onrender URLs in source', () => {
    const rootLayout = fs.readFileSync(path.join(ROOT_DIR, 'app/_layout.tsx'), 'utf8');
    assert.match(rootLayout, /BackNavButton/);
    assert.match(rootLayout, /SidebarToggleButton/);

    const tabsLayout = fs.readFileSync(path.join(ROOT_DIR, 'app/(tabs)/_layout.tsx'), 'utf8');
    assert.match(tabsLayout, /router\.push\(['"]\/profile['"]\)/);

    const filesToScan = [];
    for (const dir of ['app', 'src']) {
      const walk = (curr) => {
        for (const entry of fs.readdirSync(curr, { withFileTypes: true })) {
          const full = path.join(curr, entry.name);
          if (entry.isDirectory()) walk(full);
          else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) filesToScan.push(full);
        }
      };
      walk(path.join(ROOT_DIR, dir));
    }

    for (const file of filesToScan) {
      const text = fs.readFileSync(file, 'utf8');
      assert.doesNotMatch(
        text,
        /smart-crm-backend-[a-z0-9-]+\.onrender\.com/i,
        `Hardcoded Render URL found in ${path.relative(ROOT_DIR, file)}`
      );
      const fabMatches = text.match(/styles\.fab\b/g) || [];
      assert.ok(
        fabMatches.length <= 2,
        `Duplicate FAB instances detected (${fabMatches.length}) in ${path.relative(ROOT_DIR, file)}`
      );
    }
  });
});
