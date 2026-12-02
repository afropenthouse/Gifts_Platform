const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const prisma = require('../prismaClient');

const EMAIL = 'oluwaseunpaul98@gmail.com';

async function main() {
  const user = await prisma.user.findUnique({
    where: { email: EMAIL },
    select: { id: true, name: true, email: true },
  });

  if (!user) {
    console.log(`User not found: ${EMAIL}`);
    return;
  }

  console.log(`Clearing test payments for ${user.name} <${user.email}> (ID ${user.id})\n`);

  const giftIds = (await prisma.gift.findMany({
    where: { userId: user.id },
    select: { id: true },
  })).map((g) => g.id);

  const wishlistIds = (await prisma.wishlist.findMany({
    where: { userId: user.id },
    select: { id: true },
  })).map((w) => w.id);

  const result = await prisma.$transaction(async (tx) => {
    const contributions = await tx.contribution.deleteMany({
      where: { OR: [{ userId: user.id }, { giftId: { in: giftIds } }] },
    });
    const premium = await tx.premiumPayment.deleteMany({ where: { userId: user.id } });
    const templates = await tx.templatePurchase.deleteMany({ where: { userId: user.id } });
    const withdrawals = await tx.withdrawal.deleteMany({ where: { userId: user.id } });
    const referrals = await tx.referralTransaction.deleteMany({
      where: { OR: [{ referrerId: user.id }, { referredUserId: user.id }] },
    });
    const fundings = await tx.vendorPaymentFunding.deleteMany({ where: { userId: user.id } });

    const giftsReset = await tx.gift.updateMany({
      where: { userId: user.id },
      data: {
        tier: 'free',
        soldAsoebiBrideMenQty: 0,
        soldAsoebiBrideWomenQty: 0,
        soldAsoebiGroomMenQty: 0,
        soldAsoebiGroomWomenQty: 0,
        soldAsoebiQtyMen: 0,
        soldAsoebiQtyWomen: 0,
        soldAsoebiQuantity: 0,
      },
    });
    const invitationsReset = await tx.invitation.updateMany({
      where: { userId: user.id },
      data: { tier: 'free' },
    });
    const walletReset = await tx.user.update({
      where: { id: user.id },
      data: { wallet: 0 },
    });
    const guestsReset = await tx.guest.updateMany({
      where: { userId: user.id },
      data: { asoebiPaid: false },
    });
    const itemsReset = giftIds.length
      ? await tx.asoebiItem.updateMany({ where: { giftId: { in: giftIds } }, data: { sold: 0 } })
      : { count: 0 };
    const wishItemsReset = wishlistIds.length
      ? await tx.wishlistItem.updateMany({ where: { wishlistId: { in: wishlistIds } }, data: { purchased: 0 } })
      : { count: 0 };
    const vendorsReset = giftIds.length
      ? await tx.vendor.updateMany({
          where: { eventId: { in: giftIds } },
          data: { amountPaid: 0, scheduledAmount: 0, status: 'Not Scheduled' },
        })
      : { count: 0 };

    return {
      contributions,
      premium,
      templates,
      withdrawals,
      referrals,
      fundings,
      giftsReset,
      invitationsReset,
      walletReset,
      guestsReset,
      itemsReset,
      wishItemsReset,
      vendorsReset,
    };
  });

  console.log('Deleted records:');
  console.log(`- Contributions (cash gifts / Asoebi): ${result.contributions.count}`);
  console.log(`- Premium (VIP) payments:             ${result.premium.count}`);
  console.log(`- Template purchases:                 ${result.templates.count}`);
  console.log(`- Withdrawals:                        ${result.withdrawals.count}`);
  console.log(`- Referral transactions:              ${result.referrals.count}`);
  console.log(`- Vendor payment fundings:            ${result.fundings.count}`);
  console.log('\nReset state:');
  console.log(`- Gifts reset to free tier:           ${result.giftsReset.count}`);
  console.log(`- Invitations reset to free tier:     ${result.invitationsReset.count}`);
  console.log(`- Wallet balance:                     ${result.walletReset.wallet}`);
  console.log(`- Guests asoebiPaid -> false:         ${result.guestsReset.count}`);
  console.log(`- Asoebi item sold counters -> 0:     ${result.itemsReset.count}`);
  console.log(`- Wishlist item purchased -> 0:       ${result.wishItemsReset.count}`);
  console.log(`- Vendors amountPaid/scheduled -> 0:  ${result.vendorsReset.count}`);
  console.log('\nDone.');
}

main()
  .catch((e) => {
    console.error('Error clearing test payments:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
