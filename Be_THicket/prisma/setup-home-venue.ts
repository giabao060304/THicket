const { PrismaService } = require('../dist/database/prisma.service');
const { loadEnvironment } = require('../dist/config/environment');
const { homeVenue } = require('../dist/config/home-venue.config');
const { lockStadium, validateVenueCapacity } = require('../dist/common/utils/venue-layout');

const standPlan = [
  { code: 'A', position: 'Nam', sections: ['A1', 'A2', 'A3', 'A4', 'VIP'] },
  { code: 'B', position: 'Bắc', sections: ['B'] },
  { code: 'C', position: 'Tây', sections: ['C'] },
  { code: 'D', position: 'Đông', sections: ['D'] },
];

async function configureHomeVenue() {
  loadEnvironment();
  const { homeTeamId, stadiumId } = homeVenue();
  const prisma = new PrismaService();
  try {
    await prisma.$transaction(async (tx) => {
      await lockStadium(tx, stadiumId);
      await tx.team.update({ where: { id: homeTeamId }, data: { homeStadiumId: stadiumId } });
      for (const plan of standPlan) {
        const stand = await tx.stand.findFirst({
          where: { stadiumId, code: { in: [plan.code, 'KD' + plan.code] } },
          orderBy: { code: 'asc' },
          select: { id: true, position: true, capacity: true, kind: true, _count: { select: { sectionsByStand: true } } },
        });
        if (!stand) throw new Error('Thiếu khán đài ' + plan.code + ' ở sân đã cấu hình.');
        if (!stand.position) await tx.stand.update({ where: { id: stand.id }, data: { position: plan.position } });
        for (const code of plan.sections) {
          const key = { standId: stand.id, code };
          await tx.section.upsert({
            where: { standId_code: key }, update: {},
            create: { ...key, audience: stand.kind === 'AWAY' ? 'AWAY' : 'HOME',
              capacity: plan.sections.length === 1 && stand._count.sectionsByStand === 0 ? stand.capacity : null },
          });
        }
      }
      await validateVenueCapacity(tx, stadiumId);
    }, { timeout: 20000 });
    console.log('Đã cấu hình sân nhà và các khu vực trên sơ đồ.');
  } finally {
    await prisma.$disconnect();
  }
}

void configureHomeVenue().catch(() => {
  console.error('Không thể cấu hình sân. Kiểm tra đội nhà, sân và các khán đài A–D.');
  process.exitCode = 1;
});
