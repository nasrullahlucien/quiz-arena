import { PrismaClient, RoleCode } from '@prisma/client';

const prisma = new PrismaClient();

const PERMISSIONS = [
  { code: 'system:settings', module: 'system', description: 'Manage global system settings' },
  { code: 'users:manage', module: 'users', description: 'Manage admin, referee, and role assignments' },
  { code: 'events:manage', module: 'events', description: 'Create and edit events' },
  { code: 'competitions:manage', module: 'competitions', description: 'Create, configure rounds, scoring, mobile options, and teams' },
  { code: 'questions:manage', module: 'questions', description: 'Manage Question Bank and Question Sets' },
  { code: 'live:control', module: 'live', description: 'Control live competition flow, timers, and buzzer' },
  { code: 'score:adjust', module: 'scoring', description: 'Manually adjust team scores with mandatory reason' },
  { code: 'team:unlock', module: 'teams', description: 'Lock or unlock teams with mandatory reason' },
  { code: 'reports:read', module: 'reports', description: 'View competition results and score reports' },
  { code: 'audit:read', module: 'audit', description: 'Inspect append-only audit logs' },
] as const;

const ROLE_PERMISSION_MAP: Record<RoleCode, string[]> = {
  SUPER_ADMIN: PERMISSIONS.map((p) => p.code),
  ADMIN: [
    'events:manage',
    'competitions:manage',
    'questions:manage',
    'score:adjust',
    'team:unlock',
    'reports:read',
    'audit:read',
  ],
  REFEREE: ['live:control', 'team:unlock', 'reports:read'],
};

async function main() {
  for (const perm of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: perm.code },
      update: { module: perm.module, description: perm.description },
      create: perm,
    });
  }

  for (const roleCode of Object.values(RoleCode)) {
    const role = await prisma.role.upsert({
      where: { code: roleCode },
      update: {},
      create: {
        code: roleCode,
        name: roleCode.replace('_', ' '),
      },
    });

    for (const permCode of ROLE_PERMISSION_MAP[roleCode]) {
      const perm = await prisma.permission.findUniqueOrThrow({
        where: { code: permCode },
      });
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: perm.id } },
        update: {},
        create: { roleId: role.id, permissionId: perm.id },
      });
    }
  }

  console.log('Seeded QUIZ ARENA roles and permissions successfully.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
