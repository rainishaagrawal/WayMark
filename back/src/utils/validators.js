import Joi from "joi";
import { USER_ROLES } from "../constants.js";

/**
 * Joi Validation Schemas for Authentication & User Requests.
 */

export const registerSchema = Joi.object({
  name: Joi.string().trim().min(2).max(50).required().messages({
    "string.empty": "Name is required",
    "string.min": "Name must be at least 2 characters long",
  }),
  email: Joi.string().trim().email().required().messages({
    "string.empty": "Email is required",
    "string.email": "Please enter a valid email address",
  }),
  password: Joi.string().min(6).max(100).required().messages({
    "string.empty": "Password is required",
    "string.min": "Password must be at least 6 characters long",
  }),
  preferredLanguage: Joi.string().optional(),
  preferredCurrency: Joi.string().trim().uppercase().min(3).max(5).optional(),
  budgetPreference: Joi.string().valid("BUDGET", "MODERATE", "LUXURY", "ULTRA_LUXURY").optional(),
  travelInterests: Joi.array().items(Joi.string()).optional(),
  foodPreference: Joi.string().valid("VEGETARIAN", "VEGAN", "HALAL", "KOSHER", "ANYTHING").optional(),
  travelStyle: Joi.string().valid("SOLO", "COUPLE", "FAMILY", "FRIENDS", "BUSINESS").optional(),
  travelBio: Joi.string().max(500).allow("").optional(),
});

export const loginSchema = Joi.object({
  email: Joi.string().trim().email().required().messages({
    "string.empty": "Email is required",
    "string.email": "Please enter a valid email address",
  }),
  password: Joi.string().required().messages({
    "string.empty": "Password is required",
  }),
});

export const changePasswordSchema = Joi.object({
  oldPassword: Joi.string().required().messages({
    "string.empty": "Current password is required",
  }),
  newPassword: Joi.string().min(6).max(100).required().messages({
    "string.empty": "New password is required",
    "string.min": "New password must be at least 6 characters long",
  }),
});

export const forgotPasswordSchema = Joi.object({
  email: Joi.string().trim().email().required().messages({
    "string.empty": "Email is required",
    "string.email": "Please enter a valid email address",
  }),
});

export const resetPasswordSchema = Joi.object({
  token: Joi.string().required().messages({
    "string.empty": "Reset token is required",
  }),
  newPassword: Joi.string().min(6).max(100).required().messages({
    "string.empty": "New password is required",
    "string.min": "New password must be at least 6 characters long",
  }),
});

export const updateProfileSchema = Joi.object({
  name: Joi.string().trim().min(2).max(50).optional(),
  preferredLanguage: Joi.string().optional(),
  preferredCurrency: Joi.string().trim().uppercase().min(3).max(5).optional(),
  budgetPreference: Joi.string().valid("BUDGET", "MODERATE", "LUXURY", "ULTRA_LUXURY").optional(),
  travelInterests: Joi.array().items(Joi.string()).optional(),
  foodPreference: Joi.string().valid("VEGETARIAN", "VEGAN", "HALAL", "KOSHER", "ANYTHING").optional(),
  travelStyle: Joi.string().valid("SOLO", "COUPLE", "FAMILY", "FRIENDS", "BUSINESS").optional(),
  avatar: Joi.string().uri().optional(),
  travelBio: Joi.string().max(500).allow("").optional(),
});

export const createTripSchema = Joi.object({
  title: Joi.string().trim().min(2).max(150).optional(),
  destinationName: Joi.string().trim().min(1).max(150).required(),
  startDate: Joi.date().required(),
  endDate: Joi.date().min(Joi.ref("startDate")).required(),
  budgetAmount: Joi.number().min(0).optional(),
  notes: Joi.string().allow("").optional(),
  bannerImage: Joi.string().uri().allow("").optional(),
});

export const adminUpdateStatusSchema = Joi.object({
  isActive: Joi.boolean().required(),
});

export const adminUpdateRoleSchema = Joi.object({
  role: Joi.string().valid(USER_ROLES.USER, USER_ROLES.ADMIN).required(),
});

export const deleteAccountSchema = Joi.object({
  password: Joi.string().required().messages({
    "string.empty": "Password is required to delete your account",
  }),
});

export const addExpenseSchema = Joi.object({
  tripId: Joi.string().hex().length(24).required(),
  amount: Joi.number().positive().max(10000000).required(),
  category: Joi.string()
    .valid("flights", "hotels", "food", "shopping", "transport", "activities", "miscellaneous")
    .required(),
  description: Joi.string().trim().max(300).allow("").optional(),
  currency: Joi.string().trim().length(3).uppercase().optional(),
  date: Joi.date().optional(),
  paidBy: Joi.string().hex().length(24).optional(),
});

export const splitExpenseSchema = Joi.object({
  expenseId: Joi.string().hex().length(24).required(),
  splits: Joi.array()
    .items(
      Joi.object({
        user: Joi.string().hex().length(24).required(),
        splitAmount: Joi.number().min(0).max(10000000).required(),
      })
    )
    .min(1)
    .max(50)
    .required(),
});

export const settleExpenseSchema = Joi.object({
  splitId: Joi.string().hex().length(24).required(),
});

export const planTripSchema = Joi.object({
  destinationName: Joi.string().trim().min(1).max(150).required(),
  originCity: Joi.string().trim().max(120).allow("").optional(),
  startDate: Joi.date().required(),
  endDate: Joi.date().min(Joi.ref("startDate")).required(),
  budget: Joi.string().valid("BUDGET", "MODERATE", "LUXURY", "ULTRA_LUXURY").optional(),
  budgetAmount: Joi.number().positive().max(100000000).optional(),
  currency: Joi.string().trim().length(3).uppercase().optional(),
  interests: Joi.alternatives()
    .try(Joi.array().items(Joi.string().trim().max(60)).max(20), Joi.string().trim().max(60))
    .optional(),
  foodPref: Joi.string().valid("VEGETARIAN", "VEGAN", "HALAL", "KOSHER", "ANYTHING").optional(),
  travelStyle: Joi.string().valid("SOLO", "COUPLE", "FAMILY", "FRIENDS", "BUSINESS").optional(),
});

export const generateJournalSchema = Joi.object({
  tripId: Joi.string().hex().length(24).required(),
});

export const aiChatSchema = Joi.object({
  message: Joi.string().trim().min(1).max(500).required(),
  context: Joi.object().unknown(true).optional(),
});

export const updateBannerSchema = Joi.object({
  bannerImage: Joi.string()
    .trim()
    .uri({ scheme: ["https"] })
    .max(2048)
    .required()
    .messages({
      "string.uriCustomScheme": "Banner image must be a valid https:// URL",
    }),
});

export const updateTripDaysSchema = Joi.object({
  tripDays: Joi.array()
    .items(
      Joi.object({
        date: Joi.date().optional(),
        morning: Joi.array().max(20).optional(),
        afternoon: Joi.array().max(20).optional(),
        evening: Joi.array().max(20).optional(),
      }).unknown(true)
    )
    .min(1)
    .max(14)
    .required(),
});
