import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/shared/services/password.service';

const prisma = new PrismaClient();

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? 'admin@admin.com';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;

  if (!adminPassword) {
    throw new Error('SEED_ADMIN_PASSWORD must be set before running the seed.');
  }

  const hashedPassword = await hashPassword(adminPassword);

  await prisma.$transaction(async (tx) => {
    const adminRole = await tx.rol.upsert({
      where: { cNombreRol: 'ADMINISTRADOR' },
      update: { cAbrevRol: 'ADMIN', lActivo: true, lVigente: true },
      create: {
        cNombreRol: 'ADMINISTRADOR',
        cAbrevRol: 'ADMIN',
        lActivo: true,
        lVigente: true,
      },
    });

    const globalAccessPermission = await tx.permiso.upsert({
      where: { cNombrePermiso: 'ADM_SYS_PRINCIPAL' },
      update: { lActivo: true, lVigente: true },
      create: {
        cNombrePermiso: 'ADM_SYS_PRINCIPAL',
        cAbrevPermiso: 'ADM_SYS_PRINCIPAL',
        lActivo: true,
        lVigente: true,
      },
    });

    await tx.detallePermiso.upsert({
      where: {
        unique_detalle_permiso: {
          idRol: adminRole.idRol,
          idPermiso: globalAccessPermission.idPermiso,
        },
      },
      update: { lActivo: true, lVigente: true },
      create: {
        idRol: adminRole.idRol,
        idPermiso: globalAccessPermission.idPermiso,
        lActivo: true,
        lVigente: true,
      },
    });

    const adminUser = await tx.user.upsert({
      where: { cEmail: adminEmail },
      update: {
        cPassword: hashedPassword,
        lActivo: true,
        lVigente: true,
      },
      create: {
        cEmail: adminEmail,
        cPassword: hashedPassword,
        cNombre: 'Administrador',
        cAPaterno: 'Root',
        cAMaterno: 'Genseg',
        cLoginMethod: 'LOCAL',
        lActivo: true,
        lVigente: true,
      },
    });

    const existingAssignment = await tx.userRoleAssignment.findFirst({
      where: {
        idUser: adminUser.idUser,
        idRol: adminRole.idRol,
        idOficina: null,
      },
    });

    if (existingAssignment) {
      await tx.userRoleAssignment.update({
        where: { idUserRoleAssignment: existingAssignment.idUserRoleAssignment },
        data: { lActivo: true, lVigente: true, dExpiresAt: null },
      });
    } else {
      await tx.userRoleAssignment.create({
        data: {
          idUser: adminUser.idUser,
          idRol: adminRole.idRol,
          idOficina: null,
          lActivo: true,
          lVigente: true,
        },
      });
    }
  });

  console.log(`Seed completed for ${adminEmail}: administrator role, global permission, and assignment are ready.`);
}

main()
  .catch((e) => {
    console.error(' Error ejecutando el seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
