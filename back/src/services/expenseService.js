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

export const addExpense = async (userId, expenseData) => {
  const { tripId, amount, category, description, currency, date, paidBy } = expenseData;

  const trip = await Trip.findById(tripId);
  if (!trip) throw new ApiError(HTTP_STATUS.NOT_FOUND, "Trip not found");

  // Check permission: user is trip owner OR group member
  let isAuthorized = trip.user.toString() === userId.toString();
  if (!isAuthorized) {
    const groupTrip = await GroupTrip.findOne({ trip: tripId });
    if (groupTrip) {
      const membership = await GroupMember.findOne({ groupTrip: groupTrip._id, user: userId, status: "ACCEPTED" });
      if (membership) isAuthorized = true;
    }
  }

  if (!isAuthorized) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "You are not authorized to add expenses to this trip");
  }

  // Payer can be specified (e.g. logging an expense paid by another member), defaulting to current user
  const payerId = paidBy || userId;
  let resolvedCurrency = currency;
  if (!resolvedCurrency) {
    const u = await User.findById(userId).select("preferredCurrency");
    resolvedCurrency = u?.preferredCurrency || "USD";
  }

  const expense = await Expense.create({
    trip: tripId,
    paidBy: payerId,
    amount,
    category,
    description,
    currency: String(resolvedCurrency).toUpperCase(),
    date: date || new Date(),
  });

  await Trip.findByIdAndUpdate(tripId, { $inc: { "budget.spentAmount": amount } });
  clearUserAnalyticsCache(userId);
  clearUserAnalyticsCache(payerId);

  const populatedExpense = await Expense.findById(expense._id).populate("paidBy", "name email avatar");
  return populatedExpense;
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

  await Trip.findByIdAndUpdate(expense.trip, { $inc: { "budget.spentAmount": -expense.amount } });
  await ExpenseSplit.deleteMany({ expense: expenseId });
  await expense.deleteOne();
  clearUserAnalyticsCache(userId);
  clearUserAnalyticsCache(expense.paidBy);

  return { message: "Expense deleted successfully" };
};

export const splitExpense = async (expenseId, splits = []) => {
  const expense = await Expense.findById(expenseId);
  if (!expense) throw new ApiError(HTTP_STATUS.NOT_FOUND, "Expense not found");

  const splitRecords = [];
  for (const item of splits) {
    const record = await ExpenseSplit.findOneAndUpdate(
      { expense: expenseId, user: item.user },
      { $set: { expense: expenseId, user: item.user, splitAmount: item.splitAmount, isSettled: false } },
      { upsert: true, new: true }
    );
    splitRecords.push(record);
  }

  return splitRecords;
};

export const settleExpenseSplit = async (splitId) => {
  const split = await ExpenseSplit.findByIdAndUpdate(
    splitId,
    { $set: { isSettled: true, settledAt: new Date() } },
    { new: true }
  );
  if (!split) throw new ApiError(HTTP_STATUS.NOT_FOUND, "Expense split record not found");
  return split;
};

export const getTripExpenses = async (tripId, targetCurrency = "USD") => {
  const trip = await Trip.findById(tripId);
  if (!trip) throw new ApiError(HTTP_STATUS.NOT_FOUND, "Trip not found");

  const displayCurrency = String(targetCurrency || "USD").toUpperCase();
  const rawExpenses = await Expense.find({ trip: tripId }).populate("paidBy", "name email avatar").sort({ date: -1 });

  const needsConversion = rawExpenses.some((e) => (e.currency || "USD").toUpperCase() !== displayCurrency);
  const rates = needsConversion ? await getUsdExchangeRates() : null;

  const round2 = (n) => Math.round(n * 100) / 100;
  const expenses = rawExpenses.map((e) => {
    const obj = e.toObject();
    const expCurrency = (obj.currency || "USD").toUpperCase();
    const convertedAmount = round2(convertCurrency(obj.amount, expCurrency, displayCurrency, rates));
    return {
      ...obj,
      originalAmount: obj.amount,
      originalCurrency: expCurrency,
      amount: convertedAmount,
      currency: displayCurrency,
    };
  });

  const totalSpent = round2(expenses.reduce((sum, item) => sum + item.amount, 0));

  // Determine group members for this trip
  const groupTrip = await GroupTrip.findOne({ trip: tripId });
  let members = [];

  if (groupTrip) {
    const groupMembers = await GroupMember.find({ groupTrip: groupTrip._id, status: "ACCEPTED" }).populate("user", "name email avatar");
    members = groupMembers.map((m) => m.user).filter(Boolean);
  }

  // Fallback: if no group trip or empty members, include trip owner and any expense payers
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
  const averageShare = Math.round((totalSpent / memberCount) * 100) / 100;

  // Fetch all custom splits for these expenses
  const expenseIds = expenses.map(e => e._id);
  const rawSplits = await ExpenseSplit.find({ expense: { $in: expenseIds } });
  const expenseCurrencyMap = new Map(expenses.map((e) => [e._id.toString(), e.originalCurrency || "USD"]));
  const splits = rawSplits.map((s) => {
    const obj = s.toObject();
    const origCur = expenseCurrencyMap.get(obj.expense.toString()) || "USD";
    return {
      ...obj,
      splitAmount: round2(convertCurrency(obj.splitAmount, origCur, displayCurrency, rates)),
    };
  });

  // Group expenses by member
  const memberExpenses = members.map((member) => {
    const userExpenses = expenses.filter((e) => e.paidBy && e.paidBy._id.toString() === member._id.toString());
    const totalPaid = round2(userExpenses.reduce((sum, e) => sum + e.amount, 0));
    
    let totalShare = 0;
    expenses.forEach(e => {
        const customSplits = splits.filter(s => s.expense.toString() === e._id.toString());
        if (customSplits.length > 0) {
            const memberSplit = customSplits.find(s => s.user.toString() === member._id.toString());
            if (memberSplit) {
                totalShare += memberSplit.splitAmount;
            }
        } else {
            totalShare += (e.amount / memberCount);
        }
    });
    
    totalShare = Math.round(totalShare * 100) / 100;
    const netBalance = Math.round((totalPaid - totalShare) * 100) / 100;
    
    return {
      user: member,
      totalPaid,
      shareAmount: totalShare,
      netBalance, // >0: gets back money, <0: owes money, ==0: settled
      expenses: userExpenses,
    };
  });

  const categoryBreakdown = expenses.reduce((acc, item) => {
    acc[item.category] = round2((acc[item.category] || 0) + item.amount);
    return acc;
  }, {});

  // Calculate pairwise settlements
  const debtors = memberExpenses.filter(m => m.netBalance < 0).map(m => ({ user: m.user, amount: Math.abs(m.netBalance) }));
  const creditors = memberExpenses.filter(m => m.netBalance > 0).map(m => ({ user: m.user, amount: m.netBalance }));
  
  const settlements = [];
  let d = 0, c = 0;
  while(d < debtors.length && c < creditors.length) {
    const debtor = debtors[d];
    const creditor = creditors[c];
    const amount = Math.min(debtor.amount, creditor.amount);
    
    if (amount > 0.01) {
       settlements.push({
         from: debtor.user,
         to: creditor.user,
         amount: Math.round(amount * 100) / 100
       });
    }
    
    debtor.amount -= amount;
    creditor.amount -= amount;
    
    if (debtor.amount < 0.01) d++;
    if (creditor.amount < 0.01) c++;
  }

  return {
    currency: displayCurrency,
    expenses,
    members,
    totalSpent,
    memberCount,
    perMemberShare: averageShare,
    memberBalances: memberExpenses,
    settlements,
    categoryBreakdown,
    isGroupTrip: !!groupTrip,
  };
};

export const getMyTripExpenses = async (tripId, userId) => {
  const expenses = await Expense.find({ trip: tripId, paidBy: userId }).sort({ date: -1 });
  const totalSpent = expenses.reduce((sum, item) => sum + item.amount, 0);
  return { expenses, totalSpent };
};
