const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const prisma = require('../prismaClient');

const EMAIL = 'oluwaseunpaul98@gmail.com';
const TIER = process.argv[2] === 'free' ? 'free' : 'vip';

async function main() {
  const user = await prisma.user.findUnique({
    where: { email: EMAIL },
    select: { id: true, name: true, email: true },
  });

  if (!user) {
    console.log(`User not found: ${EMAIL}`);
    return;
  }

  console.log(`Setting tier "${TIER}" for ${user.name} <${user.email}> (ID ${user.id})\n`);

  const gifts = await prisma.gift.updateMany({
    where: { userId: user.id },
    data: { tier: TIER },
  });

  const invitations = await prisma.invitation.updateMany({
    where: { userId: user.id },
    data: { tier: TIER },
  });

  console.log(`Gifts set to ${TIER}:        ${gifts.count}`);
  console.log(`Invitations set to ${TIER}:  ${invitations.count}`);
  console.log('\nDone.');
}

main()
  .catch((e) => {
    console.error('Error setting tier:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
