import Expense from "../models/Expense.js";
import ExpenseSplit from "../models/ExpenseSplit.js";
import Trip from "../models/Trip.js";
import GroupTrip from "../models/GroupTrip.js";
import GroupMember from "../models/GroupMember.js";
import User from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";
import { HTTP_STATUS } from "../constants.js";
import { getUsdExchangeRates, convertCurrency } from "../utils/currencyHelper.js";
import { clearUserAnalyticsCache } from "./analyticsService.js";
import { assertTripAccess } from "../utils/access.js";

const toMinor = (amount) => Math.round(Number(amount || 0) * 100);
const fromMinor = (minor) => Math.round(Number(minor || 0)) / 100;

const getTripMemberIdSet = async (trip) => {
  const memberIds = new Set([trip.user.toString()]);
  const groupTrip = await GroupTrip.findOne({ trip: trip._id }).select("_id").lean();
  if (groupTrip) {
    const accepted = await GroupMember.find({ groupTrip: groupTrip._id, status: "ACCEPTED" })
      .select("user")
      .lean();
    accepted.forEach((m) => {
      if (m.user) memberIds.add(m.user.toString());
    });
  }
  return memberIds;
};

const convertToTripCurrency = async (amount, fromCurrency, tripCurrency) => {
  const from = String(fromCurrency || "USD").toUpperCase();
  const to = String(tripCurrency || "USD").toUpperCase();
  if (from === to) return fromMinor(toMinor(amount));
  const rates = await getUsdExchangeRates();
  return fromMinor(toMinor(convertCurrency(amount, from, to, rates)));
};

export const addExpense = async (userId, expenseData) => {
  const { tripId, amount, category, description, currency, date, paidBy } = expenseData;

  const trip = await assertTripAccess(tripId, userId);

  const amountNum = Number(amount);
  if (!Number.isFinite(amountNum) || amountNum <= 0) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Amount must be greater than 0");
  }

  const payerId = paidBy || userId;
  const memberIds = await getTripMemberIdSet(trip);
  if (!memberIds.has(payerId.toString())) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Payer must be a member of this trip");
  }

  let resolvedCurrency = currency;
  if (!resolvedCurrency) {
    const u = await User.findById(userId).select("preferredCurrency");
    resolvedCurrency = u?.preferredCurrency || "USD";
  }
  const expCurrency = String(resolvedCurrency).toUpperCase();
  const amountMinor = toMinor(amountNum);
  const exactAmount = fromMinor(amountMinor);

  const expense = await Expense.create({
    trip: tripId,
    paidBy: payerId,
    amount: exactAmount,
    amountMinor,
    category,
    description,
    currency: expCurrency,
    date: date || new Date(),
  });

  const tripCurrency = (trip.budget?.currency || "USD").toUpperCase();
  const convertedForTrip = await convertToTripCurrency(exactAmount, expCurrency, tripCurrency);
  await Trip.findByIdAndUpdate(tripId, { $inc: { "budget.spentAmount": convertedForTrip } });

  clearUserAnalyticsCache(userId);
  clearUserAnalyticsCache(payerId);

  return await Expense.findById(expense._id).populate("paidBy", "name email avatar");
};

export const deleteExpense = async (expenseId, userId) => {
  const expense = await Expense.findById(expenseId);
  if (!expense) throw new ApiError(HTTP_STATUS.NOT_FOUND, "Expense not found");

  const trip = await Trip.findById(expense.trip);
  const isPayer = expense.paidBy.toString() === userId.toString();
  const isTripOwner = trip && trip.user.toString() === userId.toString();

  if (!isPayer && !isTripOwner) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "You do not have permission to delete this expense");
  }

  if (trip) {
    const tripCurrency = (trip.budget?.currency || "USD").toUpperCase();
    const expAmount = typeof expense.amountMinor === "number" ? fromMinor(expense.amountMinor) : expense.amount;
    const convertedForTrip = await convertToTripCurrency(expAmount, expense.currency, tripCurrency);
    await Trip.findByIdAndUpdate(expense.trip, { $inc: { "budget.spentAmount": -convertedForTrip } });
  }

  await ExpenseSplit.deleteMany({ expense: expenseId });
  await expense.deleteOne();
  clearUserAnalyticsCache(userId);
  clearUserAnalyticsCache(expense.paidBy);

  return { message: "Expense deleted successfully" };
};

export const splitExpense = async (expenseId, splits = [], userId) => {
  const expense = await Expense.findById(expenseId);
  if (!expense) throw new ApiError(HTTP_STATUS.NOT_FOUND, "Expense not found");

  const trip = await assertTripAccess(expense.trip, userId);
  const memberIds = await getTripMemberIdSet(trip);

  for (const item of splits) {
    if (!memberIds.has(String(item.user))) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, "All split participants must be members of the trip");
    }
  }

  const splitRecords = [];
  for (const item of splits) {
    const splitAmountMinor = toMinor(item.splitAmount);
    const record = await ExpenseSplit.findOneAndUpdate(
      { expense: expenseId, user: item.user },
      {
        $set: {
          expense: expenseId,
          user: item.user,
          splitAmount: fromMinor(splitAmountMinor),
          splitAmountMinor,
          isSettled: false,
          settledAt: null,
        },
      },
      { upsert: true, new: true }
    );
    splitRecords.push(record);
  }

  return splitRecords;
};

export const settleExpenseSplit = async (splitId, userId) => {
  const existing = await ExpenseSplit.findById(splitId).populate("expense", "trip");
  if (!existing || !existing.expense) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, "Expense split record not found");
  }

  await assertTripAccess(existing.expense.trip, userId);

  existing.isSettled = true;
  existing.settledAt = new Date();
  await existing.save();
  return existing;
};

export const getTripExpenses = async (tripId, targetCurrency = "USD", userId) => {
  const trip = await assertTripAccess(tripId, userId);

  const displayCurrency = String(targetCurrency || "USD").toUpperCase();
  const rawExpenses = await Expense.find({ trip: tripId }).populate("paidBy", "name email avatar").sort({ date: -1 });

  const needsConversion = rawExpenses.some((e) => (e.currency || "USD").toUpperCase() !== displayCurrency);
  const rates = needsConversion ? await getUsdExchangeRates() : null;

  const expenses = rawExpenses.map((e) => {
    const obj = e.toObject();
    const expCurrency = (obj.currency || "USD").toUpperCase();
    const origMinor = typeof obj.amountMinor === "number" ? obj.amountMinor : toMinor(obj.amount);
    const origAmount = fromMinor(origMinor);
    const convertedMinor = toMinor(convertCurrency(origAmount, expCurrency, displayCurrency, rates));
    return {
      ...obj,
      originalAmount: origAmount,
      originalCurrency: expCurrency,
      amountMinor: convertedMinor,
      amount: fromMinor(convertedMinor),
      currency: displayCurrency,
    };
  });

  const totalSpentMinor = expenses.reduce((sum, item) => sum + item.amountMinor, 0);
  const totalSpent = fromMinor(totalSpentMinor);

  const groupTrip = await GroupTrip.findOne({ trip: tripId });
  let members = [];

  if (groupTrip) {
    const groupMembers = await GroupMember.find({ groupTrip: groupTrip._id, status: "ACCEPTED" }).populate("user", "name email avatar");
    members = groupMembers.map((m) => m.user).filter(Boolean);
  }

  if (members.length === 0) {
    const owner = await User.findById(trip.user).select("name email avatar");
    if (owner) members.push(owner);

    expenses.forEach((e) => {
      if (e.paidBy && !members.some((m) => m._id.toString() === e.paidBy._id.toString())) {
        members.push(e.paidBy);
      }
    });
  }

  const memberCount = members.length || 1;
  const averageShare = fromMinor(Math.round(totalSpentMinor / memberCount));

  const expenseIds = expenses.map((e) => e._id);
  const rawSplits = await ExpenseSplit.find({ expense: { $in: expenseIds } });
  const expenseCurrencyMap = new Map(expenses.map((e) => [e._id.toString(), e.originalCurrency || "USD"]));

  const splits = rawSplits.map((s) => {
    const obj = s.toObject();
    const origCur = expenseCurrencyMap.get(obj.expense.toString()) || "USD";
    const origSplit = typeof obj.splitAmountMinor === "number" ? fromMinor(obj.splitAmountMinor) : obj.splitAmount;
    const splitMinor = toMinor(convertCurrency(origSplit, origCur, displayCurrency, rates));
    return {
      ...obj,
      splitAmountMinor: splitMinor,
      splitAmount: fromMinor(splitMinor),
    };
  });

  // Compute exact zero-sum integer minor-unit paid/share maps
  const paidMinorMap = new Map(members.map((m) => [m._id.toString(), 0]));
  const shareMinorMap = new Map(members.map((m) => [m._id.toString(), 0]));

  for (const e of expenses) {
    const payerId = e.paidBy?._id?.toString();
    if (payerId && paidMinorMap.has(payerId)) {
      paidMinorMap.set(payerId, paidMinorMap.get(payerId) + e.amountMinor);
    }

    const customSplits = splits.filter((s) => s.expense.toString() === e._id.toString());
    if (customSplits.length > 0) {
      for (const s of customSplits) {
        const uid = s.user.toString();
        if (shareMinorMap.has(uid)) {
          shareMinorMap.set(uid, shareMinorMap.get(uid) + s.splitAmountMinor);
        }
        // Honor settled splits between debtor and payer so settling updates balances
        if (s.isSettled && payerId && uid !== payerId && paidMinorMap.has(uid) && paidMinorMap.has(payerId)) {
          paidMinorMap.set(uid, paidMinorMap.get(uid) + s.splitAmountMinor);
          paidMinorMap.set(payerId, paidMinorMap.get(payerId) - s.splitAmountMinor);
        }
      }
    } else {
      const baseMinor = Math.floor(e.amountMinor / memberCount);
      const remainder = e.amountMinor - baseMinor * memberCount;
      members.forEach((m, idx) => {
        const uid = m._id.toString();
        const extra = idx < remainder ? 1 : 0;
        shareMinorMap.set(uid, shareMinorMap.get(uid) + baseMinor + extra);
      });
    }
  }

  const memberBalances = members.map((member) => {
    const uid = member._id.toString();
    const userExpenses = expenses.filter((e) => e.paidBy && e.paidBy._id.toString() === uid);
    const totalPaidMinor = paidMinorMap.get(uid) || 0;
    const totalShareMinor = shareMinorMap.get(uid) || 0;
    const netBalanceMinor = totalPaidMinor - totalShareMinor;

    return {
      user: member,
      totalPaid: fromMinor(totalPaidMinor),
      shareAmount: fromMinor(totalShareMinor),
      netBalance: fromMinor(netBalanceMinor),
      netBalanceMinor,
      expenses: userExpenses,
    };
  });

  const categoryBreakdown = expenses.reduce((acc, item) => {
    const prevMinor = toMinor(acc[item.category] || 0);
    acc[item.category] = fromMinor(prevMinor + item.amountMinor);
    return acc;
  }, {});

  const debtors = memberBalances
    .filter((m) => m.netBalanceMinor < 0)
    .map((m) => ({ user: m.user, minor: Math.abs(m.netBalanceMinor) }));
  const creditors = memberBalances
    .filter((m) => m.netBalanceMinor > 0)
    .map((m) => ({ user: m.user, minor: m.netBalanceMinor }));

  const settlements = [];
  let d = 0;
  let c = 0;
  while (d < debtors.length && c < creditors.length) {
    const debtor = debtors[d];
    const creditor = creditors[c];
    const settledMinor = Math.min(debtor.minor, creditor.minor);

    if (settledMinor > 0) {
      settlements.push({
        from: debtor.user,
        to: creditor.user,
        amount: fromMinor(settledMinor),
      });
    }

    debtor.minor -= settledMinor;
    creditor.minor -= settledMinor;

    if (debtor.minor === 0) d++;
    if (creditor.minor === 0) c++;
  }

  return {
    currency: displayCurrency,
    expenses,
    splits: splits.map((s) => {
      const exp = expenses.find((e) => e._id.toString() === s.expense.toString());
      const member = members.find((m) => m._id.toString() === s.user.toString());
      return {
        ...s,
        userName: member?.name || "Member",
        expenseDescription: exp?.description || exp?.category || "Expense",
        paidById: exp?.paidBy?._id || exp?.paidBy || null,
        paidByName: exp?.paidBy?.name || "Member",
      };
    }),
    members,
    totalSpent,
    memberCount,
    perMemberShare: averageShare,
    memberBalances: memberBalances.map(({ netBalanceMinor, ...rest }) => rest),
    settlements,
    categoryBreakdown,
    isGroupTrip: !!groupTrip,
  };
};

export const getMyTripExpenses = async (tripId, userId) => {
  await assertTripAccess(tripId, userId);
  const expenses = await Expense.find({ trip: tripId, paidBy: userId }).sort({ date: -1 });
  const totalSpentMinor = expenses.reduce(
    (sum, item) => sum + (typeof item.amountMinor === "number" ? item.amountMinor : toMinor(item.amount)),
    0
  );
  return { expenses, totalSpent: fromMinor(totalSpentMinor) };
};
